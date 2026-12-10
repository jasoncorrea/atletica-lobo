import {
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signInAnonymously,
  User,
} from 'firebase/auth';
import { auth } from './storageService';

export const GOOGLE_DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
];

const provider = new GoogleAuthProvider();
GOOGLE_DRIVE_SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

// In-memory access token cache only (never stored in localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  webContentLink?: string;
  iconLink?: string;
  thumbnailLink?: string;
  parents?: string[];
  owners?: { displayName?: string; emailAddress?: string; photoLink?: string }[];
  starred?: boolean;
  trashed?: boolean;
}

export interface DriveAbout {
  user?: {
    displayName?: string;
    emailAddress?: string;
    photoLink?: string;
  };
  storageQuota?: {
    limit?: string;
    usage?: string;
    usageInDrive?: string;
    usageInDriveTrash?: string;
  };
}

export type DriveViewMode = 'my_drive' | 'shared' | 'recent' | 'starred' | 'trash' | 'folder';
export type DriveMimeFilter = 'all' | 'folders' | 'documents' | 'spreadsheets' | 'images';

export class DriveAuthError extends Error {
  constructor(message = 'Sessão do Google Drive expirada. Conecte novamente.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export const initDriveAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && !user.isAnonymous) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    }
  });
};

export const googleDriveSignIn = async (): Promise<{ user: User; accessToken: string }> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Não foi possível obter o token de acesso do Google Drive.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getDriveAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const logoutGoogleDrive = async (restoreAdminSession = true): Promise<void> => {
  cachedAccessToken = null;
  await auth.signOut();
  if (restoreAdminSession && localStorage.getItem('lobo_auth') === 'true') {
    try {
      await signInAnonymously(auth);
    } catch (err) {
      console.warn('Could not restore anonymous admin session:', err);
    }
  }
};

const driveFetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
  const token = getDriveAccessToken();
  if (!token) {
    throw new DriveAuthError();
  }

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(url, { ...init, headers });

  if (response.status === 401) {
    cachedAccessToken = null;
    throw new DriveAuthError();
  }

  if (!response.ok) {
    let message = `Erro na API do Google Drive (${response.status})`;
    try {
      const errData = await response.json();
      if (errData?.error?.message) {
        message = errData.error.message;
      }
    } catch {
      // ignore JSON parse failure
    }
    throw new Error(message);
  }

  return response;
};

export const getDriveAbout = async (): Promise<DriveAbout> => {
  const url =
    'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink),storageQuota(limit,usage,usageInDrive,usageInDriveTrash)';
  const res = await driveFetch(url);
  return res.json();
};

export const getDriveFolderMetadata = async (folderId: string): Promise<DriveFile> => {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
    folderId
  )}?fields=id,name,mimeType,parents,webViewLink&supportsAllDrives=true`;
  const res = await driveFetch(url);
  return res.json();
};

const escapeDriveQuery = (value: string) => value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

const buildMimeFilterClause = (filter: DriveMimeFilter): string | null => {
  switch (filter) {
    case 'folders':
      return "mimeType = 'application/vnd.google-apps.folder'";
    case 'documents':
      return "(mimeType = 'application/vnd.google-apps.document' or mimeType = 'application/pdf' or mimeType contains 'wordprocessingml')";
    case 'spreadsheets':
      return "(mimeType = 'application/vnd.google-apps.spreadsheet' or mimeType contains 'spreadsheetml' or mimeType = 'text/csv')";
    case 'images':
      return "(mimeType contains 'image/' or mimeType contains 'video/')";
    default:
      return null;
  }
};

export const listDriveFiles = async (options: {
  view: DriveViewMode;
  folderId?: string | null;
  searchQuery?: string;
  mimeFilter?: DriveMimeFilter;
  pageToken?: string;
  pageSize?: number;
}): Promise<{ files: DriveFile[]; nextPageToken?: string }> => {
  const {
    view,
    folderId,
    searchQuery = '',
    mimeFilter = 'all',
    pageToken,
    pageSize = 30,
  } = options;

  const clauses: string[] = [];

  if (view === 'trash') {
    clauses.push('trashed = true');
  } else {
    clauses.push('trashed = false');
  }

  const trimmedSearch = searchQuery.trim();
  if (trimmedSearch) {
    clauses.push(`name contains '${escapeDriveQuery(trimmedSearch)}'`);
    if (view === 'folder' && folderId) {
      clauses.push(`'${escapeDriveQuery(folderId)}' in parents`);
    }
  } else {
    if (view === 'folder' && folderId) {
      clauses.push(`'${escapeDriveQuery(folderId)}' in parents`);
    } else if (view === 'my_drive') {
      clauses.push("'root' in parents");
    } else if (view === 'shared') {
      clauses.push('sharedWithMe = true');
    } else if (view === 'starred') {
      clauses.push('starred = true');
    }
  }

  const mimeClause = buildMimeFilterClause(mimeFilter);
  if (mimeClause) {
    clauses.push(mimeClause);
  }

  const orderBy =
    view === 'recent' ? 'viewedByMeTime desc,modifiedTime desc' : 'folder,modifiedTime desc';

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    pageSize: String(pageSize),
    orderBy,
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
    fields:
      'nextPageToken,files(id,name,mimeType,size,modifiedTime,webViewLink,webContentLink,iconLink,thumbnailLink,parents,owners(displayName,emailAddress,photoLink),starred,trashed)',
  });

  if (pageToken) {
    params.set('pageToken', pageToken);
  }

  const res = await driveFetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`);
  const data = await res.json();
  return {
    files: data.files || [],
    nextPageToken: data.nextPageToken,
  };
};

export const createDriveFolder = async (name: string, parentId?: string | null): Promise<DriveFile> => {
  const metadata: Record<string, any> = {
    name: name.trim(),
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const res = await driveFetch(
    'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name,mimeType,modifiedTime,webViewLink,starred',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(metadata),
    }
  );
  return res.json();
};

export const uploadDriveFile = async (file: File, parentId?: string | null): Promise<DriveFile> => {
  const metadata: Record<string, any> = {
    name: file.name,
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', file);

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,size,modifiedTime,webViewLink,iconLink,thumbnailLink,starred',
    {
      method: 'POST',
      body: form,
    }
  );
  return res.json();
};

export const renameDriveFile = async (fileId: string, newName: string): Promise<DriveFile> => {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?supportsAllDrives=true&fields=id,name,modifiedTime`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim() }),
    }
  );
  return res.json();
};

export const updateDriveFileStarred = async (
  fileId: string,
  starred: boolean
): Promise<DriveFile> => {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?supportsAllDrives=true&fields=id,starred`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ starred }),
    }
  );
  return res.json();
};

export const trashDriveFile = async (fileId: string, trashed: boolean): Promise<DriveFile> => {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?supportsAllDrives=true&fields=id,trashed`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed }),
    }
  );
  return res.json();
};

export const deleteDriveFilePermanently = async (fileId: string): Promise<void> => {
  await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: 'DELETE',
    }
  );
};

const GOOGLE_EXPORT_MAP: Record<string, { mimeType: string; ext: string }> = {
  'application/vnd.google-apps.document': { mimeType: 'application/pdf', ext: '.pdf' },
  'application/vnd.google-apps.spreadsheet': {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ext: '.xlsx',
  },
  'application/vnd.google-apps.presentation': {
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ext: '.pptx',
  },
  'application/vnd.google-apps.drawing': { mimeType: 'image/png', ext: '.png' },
};

export const downloadDriveFile = async (file: DriveFile): Promise<void> => {
  const exportInfo = GOOGLE_EXPORT_MAP[file.mimeType];
  let url: string;
  let filename = file.name;

  if (exportInfo) {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id
    )}/export?mimeType=${encodeURIComponent(exportInfo.mimeType)}`;
    if (!filename.toLowerCase().endsWith(exportInfo.ext)) {
      filename += exportInfo.ext;
    }
  } else {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id
    )}?alt=media&supportsAllDrives=true`;
  }

  const res = await driveFetch(url);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
};

export const formatBytes = (bytes?: string | number): string => {
  if (bytes === undefined || bytes === null || bytes === '') return '—';
  const num = typeof bytes === 'string' ? parseInt(bytes, 10) : bytes;
  if (Number.isNaN(num) || num === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(num) / Math.log(1024)), units.length - 1);
  return `${(num / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
};

export const isDriveFolder = (file: DriveFile): boolean => {
  return file.mimeType === 'application/vnd.google-apps.folder';
};
