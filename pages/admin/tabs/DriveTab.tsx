import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Cloud,
  Folder,
  FolderOpen,
  FolderPlus,
  Upload,
  Search,
  RefreshCw,
  Download,
  ExternalLink,
  Trash2,
  RotateCcw,
  Edit3,
  Star,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  Film,
  File as FileIcon,
  ChevronRight,
  HardDrive,
  Users,
  Clock,
  AlertTriangle,
  CheckCircle2,
  X,
  LogOut,
  LayoutGrid,
  List,
  Megaphone,
  Tag,
  Gamepad,
  History,
  Camera,
  Presentation,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { cn } from '../../../lib/utils';
import { GoogleSignInButton } from '../../../components/GoogleSignInButton';
import {
  DriveAbout,
  DriveAuthError,
  DriveFile,
  DriveMimeFilter,
  DriveViewMode,
  createDriveFolder,
  deleteDriveFilePermanently,
  downloadDriveFile,
  formatBytes,
  getDriveAbout,
  getDriveAccessToken,
  googleDriveSignIn,
  initDriveAuth,
  isDriveFolder,
  listDriveFiles,
  logoutGoogleDrive,
  renameDriveFile,
  trashDriveFile,
  updateDriveFileStarred,
  uploadDriveFile,
} from '../../../services/googleDriveService';

export interface LoboDriveShortcut {
  id: string;
  name: string;
  shortName: string;
  link: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  bg: string;
}

export const LOBO_DRIVE_FOLDERS: LoboDriveShortcut[] = [
  {
    id: '1zs49o7pf-xjI4RfhnGpqf4UGXcEEAYRL',
    name: 'Geral (Minha Unidade)',
    shortName: 'Geral',
    icon: FolderOpen,
    color: 'text-zinc-600',
    bg: 'bg-zinc-100',
    link: 'https://drive.google.com/drive/folders/1zs49o7pf-xjI4RfhnGpqf4UGXcEEAYRL?usp=sharing',
  },
  {
    id: '1ktlXSzMT-ZdgNA3b3onIlBeLQyM4KbPd',
    name: 'Marketing / Comunicação',
    shortName: 'Marketing',
    icon: Megaphone,
    color: 'text-lobo-primary',
    bg: 'bg-lobo-light',
    link: 'https://drive.google.com/drive/folders/1ktlXSzMT-ZdgNA3b3onIlBeLQyM4KbPd?usp=sharing',
  },
  {
    id: '1yKJq2iMJx6htQlFT3-k3c-UGXQFhbUW1',
    name: 'Produtos / Comercial',
    shortName: 'Comercial',
    icon: Tag,
    color: 'text-emerald-600',
    bg: 'bg-emerald-50',
    link: 'https://drive.google.com/drive/folders/1yKJq2iMJx6htQlFT3-k3c-UGXQFhbUW1?usp=sharing',
  },
  {
    id: '1e8ye8kdNDrx6Nq2WbZLwOBbl99nWjW0t',
    name: 'Diretoria de Esportes',
    shortName: 'Esportes',
    icon: Gamepad,
    color: 'text-blue-600',
    bg: 'bg-blue-50',
    link: 'https://drive.google.com/drive/folders/1e8ye8kdNDrx6Nq2WbZLwOBbl99nWjW0t?usp=sharing',
  },
  {
    id: '1P8WuOtIXnhFNi2ixVHTvs1KMSwol_FMM',
    name: 'Secretaria / Atas',
    shortName: 'Secretaria',
    icon: History,
    color: 'text-purple-600',
    bg: 'bg-purple-50',
    link: 'https://drive.google.com/drive/folders/1P8WuOtIXnhFNi2ixVHTvs1KMSwol_FMM?usp=sharing',
  },
  {
    id: '1-wCB-5XloAGaP6gB666et0rqJtRnvsCw',
    name: 'Fotos / Cobertura',
    shortName: 'Fotos',
    icon: Camera,
    color: 'text-pink-600',
    bg: 'bg-pink-50',
    link: 'https://drive.google.com/drive/folders/1-wCB-5XloAGaP6gB666et0rqJtRnvsCw?usp=sharing',
  },
];

interface BreadcrumbItem {
  id: string;
  name: string;
}

type ConfirmAction =
  | { type: 'trash'; file: DriveFile }
  | { type: 'restore'; file: DriveFile }
  | { type: 'delete_permanent'; file: DriveFile }
  | { type: 'star'; file: DriveFile; nextStarred: boolean }
  | { type: 'rename'; file: DriveFile; newName: string }
  | { type: 'create_folder'; name: string; parentId: string | null; parentName: string }
  | { type: 'upload'; files: File[]; parentId: string | null; parentName: string };

interface DriveTabProps {
  initialFolder?: { id: string; name: string } | null;
  onInitialFolderConsumed?: () => void;
}

export const DriveTab: React.FC<DriveTabProps> = ({
  initialFolder,
  onInitialFolderConsumed,
}) => {
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getDriveAccessToken());
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [about, setAbout] = useState<DriveAbout | null>(null);

  const [viewMode, setViewMode] = useState<DriveViewMode>('my_drive');
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [mimeFilter, setMimeFilter] = useState<DriveMimeFilter>('all');
  const [layoutMode, setLayoutMode] = useState<'list' | 'grid'>('list');

  const [files, setFiles] = useState<DriveFile[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Input modals (collect input, then require explicit confirmation before mutating Drive)
  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renameTarget, setRenameTarget] = useState<DriveFile | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Explicit confirmation dialog state for all mutating/destructive operations
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  useEffect(() => {
    const unsubscribe = initDriveAuth(
      (user) => {
        setGoogleUser(user);
        setNeedsAuth(false);
        setAuthChecking(false);
      },
      () => {
        setGoogleUser(null);
        setAbout(null);
        setNeedsAuth(true);
        setAuthChecking(false);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (initialFolder) {
      setViewMode('folder');
      setBreadcrumbs([{ id: initialFolder.id, name: initialFolder.name }]);
      setSearchInput('');
      setActiveSearch('');
      setMimeFilter('all');
      onInitialFolderConsumed?.();
    }
  }, [initialFolder, onInitialFolderConsumed]);

  const currentFolderId =
    viewMode === 'folder' && breadcrumbs.length > 0
      ? breadcrumbs[breadcrumbs.length - 1].id
      : null;

  const currentDestinationName =
    viewMode === 'folder' && breadcrumbs.length > 0
      ? breadcrumbs[breadcrumbs.length - 1].name
      : 'Meu Drive (Raiz)';

  const fetchAboutInfo = useCallback(async () => {
    try {
      const data = await getDriveAbout();
      setAbout(data);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setNeedsAuth(true);
      }
    }
  }, []);

  const fetchFiles = useCallback(
    async (pageToken?: string) => {
      if (!getDriveAccessToken()) {
        setNeedsAuth(true);
        return;
      }

      if (pageToken) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setErrorMessage(null);
      }

      try {
        const res = await listDriveFiles({
          view: viewMode,
          folderId: currentFolderId,
          searchQuery: activeSearch,
          mimeFilter,
          pageToken,
        });

        if (pageToken) {
          setFiles((prev) => [...prev, ...res.files]);
        } else {
          setFiles(res.files);
        }
        setNextPageToken(res.nextPageToken);
      } catch (err: any) {
        if (err instanceof DriveAuthError) {
          setNeedsAuth(true);
          setFiles([]);
        } else {
          setErrorMessage(err?.message || 'Não foi possível carregar os arquivos do Google Drive.');
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [viewMode, currentFolderId, activeSearch, mimeFilter]
  );

  useEffect(() => {
    if (!needsAuth && !authChecking) {
      fetchAboutInfo();
      fetchFiles();
    }
  }, [needsAuth, authChecking, fetchAboutInfo, fetchFiles]);

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setErrorMessage(null);
    try {
      const result = await googleDriveSignIn();
      setGoogleUser(result.user);
      setNeedsAuth(false);
      showToast('success', 'Google Drive conectado com sucesso.');
    } catch (err: any) {
      const message =
        err?.code === 'auth/popup-closed-by-user'
          ? 'Login cancelado antes da conclusão.'
          : err?.message || 'Falha ao conectar com o Google Drive.';
      setErrorMessage(message);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDisconnect = async () => {
    await logoutGoogleDrive(true);
    setGoogleUser(null);
    setAbout(null);
    setFiles([]);
    setNeedsAuth(true);
    showToast('success', 'Conta do Google Drive desconectada.');
  };

  const handleSelectView = (mode: DriveViewMode) => {
    setViewMode(mode);
    setBreadcrumbs([]);
    setActiveSearch('');
    setSearchInput('');
  };

  const handleOpenFolder = (folder: { id: string; name: string }, resetTrail = false) => {
    setViewMode('folder');
    setActiveSearch('');
    setSearchInput('');
    if (resetTrail) {
      setBreadcrumbs([{ id: folder.id, name: folder.name }]);
    } else {
      setBreadcrumbs((prev) => {
        const existingIndex = prev.findIndex((b) => b.id === folder.id);
        if (existingIndex >= 0) {
          return prev.slice(0, existingIndex + 1);
        }
        return [...prev, { id: folder.id, name: folder.name }];
      });
    }
  };

  const handleBreadcrumbClick = (index: number) => {
    if (index < 0) {
      handleSelectView('my_drive');
      return;
    }
    setBreadcrumbs((prev) => prev.slice(0, index + 1));
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (selected.length === 0) return;

    setConfirmAction({
      type: 'upload',
      files: selected,
      parentId: currentFolderId,
      parentName: currentDestinationName,
    });
  };

  const handleStartCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    setShowNewFolderModal(false);
    setNewFolderName('');
    setConfirmAction({
      type: 'create_folder',
      name: trimmed,
      parentId: currentFolderId,
      parentName: currentDestinationName,
    });
  };

  const handleStartRename = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = renameValue.trim();
    if (!renameTarget || !trimmed || trimmed === renameTarget.name) return;
    const target = renameTarget;
    setRenameTarget(null);
    setRenameValue('');
    setConfirmAction({
      type: 'rename',
      file: target,
      newName: trimmed,
    });
  };

  const handleDownload = async (file: DriveFile) => {
    setDownloadingId(file.id);
    try {
      await downloadDriveFile(file);
      showToast('success', `Download de "${file.name}" iniciado.`);
    } catch (err: any) {
      if (err instanceof DriveAuthError) {
        setNeedsAuth(true);
      } else {
        showToast('error', err?.message || 'Erro ao baixar arquivo.');
      }
    } finally {
      setDownloadingId(null);
    }
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    setIsMutating(true);
    try {
      switch (confirmAction.type) {
        case 'create_folder':
          await createDriveFolder(confirmAction.name, confirmAction.parentId);
          showToast('success', `Pasta "${confirmAction.name}" criada no Google Drive.`);
          break;
        case 'upload':
          for (const file of confirmAction.files) {
            await uploadDriveFile(file, confirmAction.parentId);
          }
          showToast(
            'success',
            confirmAction.files.length === 1
              ? `Arquivo "${confirmAction.files[0].name}" enviado para o Drive.`
              : `${confirmAction.files.length} arquivos enviados para o Drive.`
          );
          break;
        case 'rename':
          await renameDriveFile(confirmAction.file.id, confirmAction.newName);
          showToast('success', `Arquivo renomeado para "${confirmAction.newName}".`);
          break;
        case 'star':
          await updateDriveFileStarred(confirmAction.file.id, confirmAction.nextStarred);
          showToast(
            'success',
            confirmAction.nextStarred
              ? `"${confirmAction.file.name}" adicionado aos favoritos.`
              : `"${confirmAction.file.name}" removido dos favoritos.`
          );
          break;
        case 'trash':
          await trashDriveFile(confirmAction.file.id, true);
          showToast('success', `"${confirmAction.file.name}" movido para a lixeira.`);
          break;
        case 'restore':
          await trashDriveFile(confirmAction.file.id, false);
          showToast('success', `"${confirmAction.file.name}" restaurado com sucesso.`);
          break;
        case 'delete_permanent':
          await deleteDriveFilePermanently(confirmAction.file.id);
          showToast('success', `"${confirmAction.file.name}" excluído permanentemente.`);
          break;
      }

      setConfirmAction(null);
      await fetchFiles();
      fetchAboutInfo();
    } catch (err: any) {
      if (err instanceof DriveAuthError) {
        setConfirmAction(null);
        setNeedsAuth(true);
      } else {
        showToast('error', err?.message || 'Não foi possível concluir a operação no Google Drive.');
      }
    } finally {
      setIsMutating(false);
    }
  };

  const getFileVisual = (mimeType: string) => {
    if (mimeType === 'application/vnd.google-apps.folder') {
      return {
        icon: Folder,
        color: 'text-lobo-secondary',
        bg: 'bg-amber-50 border-amber-100',
        label: 'Pasta',
      };
    }
    if (
      mimeType === 'application/vnd.google-apps.spreadsheet' ||
      mimeType.includes('spreadsheet') ||
      mimeType === 'text/csv'
    ) {
      return {
        icon: FileSpreadsheet,
        color: 'text-emerald-600',
        bg: 'bg-emerald-50 border-emerald-100',
        label: 'Planilha',
      };
    }
    if (mimeType === 'application/vnd.google-apps.presentation' || mimeType.includes('presentation')) {
      return {
        icon: Presentation,
        color: 'text-orange-600',
        bg: 'bg-orange-50 border-orange-100',
        label: 'Apresentação',
      };
    }
    if (
      mimeType === 'application/vnd.google-apps.document' ||
      mimeType === 'application/pdf' ||
      mimeType.includes('wordprocessingml')
    ) {
      return {
        icon: FileText,
        color: 'text-blue-600',
        bg: 'bg-blue-50 border-blue-100',
        label: mimeType === 'application/pdf' ? 'PDF' : 'Documento',
      };
    }
    if (mimeType.startsWith('image/')) {
      return {
        icon: ImageIcon,
        color: 'text-pink-600',
        bg: 'bg-pink-50 border-pink-100',
        label: 'Imagem',
      };
    }
    if (mimeType.startsWith('video/')) {
      return {
        icon: Film,
        color: 'text-purple-600',
        bg: 'bg-purple-50 border-purple-100',
        label: 'Vídeo',
      };
    }
    return {
      icon: FileIcon,
      color: 'text-zinc-500',
      bg: 'bg-zinc-100 border-zinc-200',
      label: 'Arquivo',
    };
  };

  const usageNum = about?.storageQuota?.usage ? parseInt(about.storageQuota.usage, 10) : 0;
  const limitNum = about?.storageQuota?.limit ? parseInt(about.storageQuota.limit, 10) : 0;
  const usagePercent = limitNum > 0 ? Math.min(100, Math.round((usageNum / limitNum) * 100)) : 0;

  const getConfirmModalCopy = (action: ConfirmAction) => {
    switch (action.type) {
      case 'create_folder':
        return {
          title: 'Criar Nova Pasta',
          subtitle: 'Confirmação de Criação',
          description: `Deseja criar a pasta "${action.name}" dentro de ${action.parentName} no seu Google Drive?`,
          confirmLabel: 'Confirmar Criação',
          danger: false,
        };
      case 'upload':
        return {
          title: 'Enviar Arquivos',
          subtitle: 'Upload para o Google Drive',
          description:
            action.files.length === 1
              ? `Deseja enviar "${action.files[0].name}" (${formatBytes(action.files[0].size)}) para ${action.parentName}?`
              : `Deseja enviar ${action.files.length} arquivos para ${action.parentName}?`,
          confirmLabel: 'Confirmar Envio',
          danger: false,
        };
      case 'rename':
        return {
          title: 'Renomear Item',
          subtitle: 'Alteração no Google Drive',
          description: `Confirmar alteração do nome de "${action.file.name}" para "${action.newName}" no Google Drive?`,
          confirmLabel: 'Confirmar Alteração',
          danger: false,
        };
      case 'star':
        return {
          title: action.nextStarred ? 'Adicionar aos Favoritos' : 'Remover dos Favoritos',
          subtitle: 'Atualizar Marcador',
          description: action.nextStarred
            ? `Deseja marcar "${action.file.name}" com estrela no seu Google Drive?`
            : `Deseja remover a estrela de "${action.file.name}" no seu Google Drive?`,
          confirmLabel: 'Confirmar',
          danger: false,
        };
      case 'trash':
        return {
          title: 'Mover para a Lixeira',
          subtitle: 'Confirmar Remoção',
          description: `Tem certeza que deseja mover "${action.file.name}" para a lixeira do Google Drive? Você poderá restaurá-lo posteriormente.`,
          confirmLabel: 'Mover para Lixeira',
          danger: true,
        };
      case 'restore':
        return {
          title: 'Restaurar Arquivo',
          subtitle: 'Recuperar da Lixeira',
          description: `Deseja restaurar "${action.file.name}" da lixeira do Google Drive?`,
          confirmLabel: 'Restaurar',
          danger: false,
        };
      case 'delete_permanent':
        return {
          title: 'Excluir Permanentemente',
          subtitle: 'Ação Irreversível',
          description: `Tem certeza absoluta que deseja excluir permanentemente "${action.file.name}" do seu Google Drive? Esta ação não pode ser desfeita.`,
          confirmLabel: 'Excluir Definitivamente',
          danger: true,
        };
    }
  };

  if (authChecking) {
    return (
      <div className="space-y-6">
        <div className="h-44 rounded-[2.5rem] bg-zinc-200/70 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-28 rounded-3xl bg-zinc-200/60 animate-pulse" />
          <div className="h-28 rounded-3xl bg-zinc-200/60 animate-pulse" />
          <div className="h-28 rounded-3xl bg-zinc-200/60 animate-pulse" />
        </div>
        <div className="h-72 rounded-[2rem] bg-zinc-200/50 animate-pulse" />
      </div>
    );
  }

  if (needsAuth) {
    return (
      <div className="max-w-3xl mx-auto py-6 space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-lobo-dark rounded-[2.5rem] p-8 md:p-14 text-white shadow-2xl shadow-lobo-dark/30 relative overflow-hidden"
        >
          <div className="absolute -right-12 -top-12 w-64 h-64 bg-lobo-primary/40 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -left-12 -bottom-12 w-64 h-64 bg-lobo-secondary/20 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-3xl bg-lobo-primary border border-white/10 flex items-center justify-center shadow-xl shadow-lobo-primary/30 mb-6">
              <Cloud className="w-10 h-10 text-lobo-secondary" />
            </div>

            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-lobo-secondary mb-3">
              Integração Google Workspace
            </span>
            <h2 className="text-3xl md:text-4xl font-black tracking-tighter leading-none text-white">
              Google Drive Atlética Lobo
            </h2>
            <p className="text-sm text-white/70 max-w-lg mt-4 leading-relaxed font-medium">
              Conecte sua conta Google para navegar pelas pastas da diretoria, pesquisar documentos,
              enviar arquivos, criar pastas e gerenciar o acervo direto pelo painel.
            </p>

            {errorMessage && (
              <div className="mt-6 w-full max-w-md bg-red-500/15 border border-red-400/30 rounded-2xl p-4 flex items-center gap-3 text-left">
                <AlertTriangle className="w-5 h-5 text-red-300 shrink-0" />
                <p className="text-xs font-bold text-red-100">{errorMessage}</p>
              </div>
            )}

            <div className="mt-8">
              <GoogleSignInButton
                onClick={handleGoogleSignIn}
                loading={isLoggingIn}
                label="Sign in with Google"
                className="px-7 py-3.5 text-sm shadow-xl"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-10 w-full">
              {LOBO_DRIVE_FOLDERS.map((folder) => {
                const Icon = folder.icon;
                return (
                  <div
                    key={folder.id}
                    className="bg-white/5 border border-white/10 rounded-2xl p-3.5 flex items-center gap-3 text-left"
                  >
                    <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-lobo-secondary" />
                    </div>
                    <span className="text-[11px] font-bold text-white/80 truncate">
                      {folder.shortName}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  const navViews: { id: DriveViewMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'my_drive', label: 'Meu Drive', icon: HardDrive },
    { id: 'shared', label: 'Compartilhados', icon: Users },
    { id: 'recent', label: 'Recentes', icon: Clock },
    { id: 'starred', label: 'Favoritos', icon: Star },
    { id: 'trash', label: 'Lixeira', icon: Trash2 },
  ];

  const mimeFilters: { id: DriveMimeFilter; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'folders', label: 'Pastas' },
    { id: 'documents', label: 'Docs & PDF' },
    { id: 'spreadsheets', label: 'Planilhas' },
    { id: 'images', label: 'Fotos & Vídeos' },
  ];

  const modalCopy = confirmAction ? getConfirmModalCopy(confirmAction) : null;

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Toast Notification */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className={cn(
              'fixed top-6 right-6 z-[95] flex items-center gap-3 px-5 py-4 rounded-2xl shadow-2xl border max-w-md',
              feedback.type === 'success'
                ? 'bg-lobo-dark text-white border-lobo-secondary/30'
                : 'bg-red-600 text-white border-red-400'
            )}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-lobo-secondary shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-white shrink-0" />
            )}
            <span className="text-xs font-bold leading-snug">{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="ml-2 p-1 rounded-lg hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Hero / Account & Storage Summary */}
      <div className="bg-lobo-dark rounded-[2.5rem] p-6 md:p-8 text-white shadow-2xl shadow-lobo-dark/25 relative overflow-hidden">
        <div className="absolute right-0 top-0 w-72 h-72 bg-lobo-primary/40 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-lobo-primary flex items-center justify-center shadow-lg shadow-lobo-primary/30 shrink-0 overflow-hidden border border-white/10">
              {about?.user?.photoLink || googleUser?.photoURL ? (
                <img
                  src={about?.user?.photoLink || googleUser?.photoURL || ''}
                  alt={about?.user?.displayName || 'Google User'}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <Cloud className="w-7 h-7 text-lobo-secondary" />
              )}
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-lobo-secondary block mb-1">
                Google Drive Conectado
              </span>
              <h3 className="text-xl md:text-2xl font-black tracking-tighter leading-none">
                {about?.user?.displayName || googleUser?.displayName || 'Conta Google'}
              </h3>
              <p className="text-xs text-white/60 font-medium mt-1">
                {about?.user?.emailAddress || googleUser?.email || ''}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 min-w-0">
            {about?.storageQuota && (
              <div className="bg-white/5 border border-white/10 rounded-2xl px-5 py-3.5 min-w-0 sm:min-w-[230px]">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/60">
                    Armazenamento
                  </span>
                  <span className="text-xs font-black text-lobo-secondary shrink-0">
                    {formatBytes(about.storageQuota.usage)}
                    {limitNum > 0 ? ` / ${formatBytes(about.storageQuota.limit)}` : ''}
                  </span>
                </div>
                <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-lobo-secondary rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(usagePercent, 4)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={viewMode === 'trash'}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-lobo-secondary text-lobo-dark px-5 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl hover:brightness-110 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Upload className="w-4 h-4" />
                <span>Enviar</span>
              </button>
              <button
                type="button"
                onClick={() => setShowNewFolderModal(true)}
                disabled={viewMode === 'trash'}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-lobo-primary text-white border border-white/10 px-5 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl hover:bg-lobo-primary/90 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <FolderPlus className="w-4 h-4 text-lobo-secondary" />
                <span>Nova Pasta</span>
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                title="Desconectar conta Google"
                className="w-11 h-11 sm:w-auto sm:h-auto flex items-center justify-center p-3.5 rounded-2xl bg-white/5 hover:bg-red-500/80 text-white/70 hover:text-white border border-white/10 active:scale-95 transition-all"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Atlética Lobo Quick Folders */}
      <div className="bg-white rounded-[2rem] border border-zinc-100 shadow-xl shadow-zinc-200/40 p-5 md:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">
              Atalhos Oficiais
            </span>
            <h4 className="text-sm font-black text-zinc-900 uppercase tracking-tight mt-0.5">
              Pastas da Atlética Lobo
            </h4>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
          {LOBO_DRIVE_FOLDERS.map((folder) => {
            const Icon = folder.icon;
            const isActiveFolder =
              viewMode === 'folder' && breadcrumbs[0]?.id === folder.id;
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => handleOpenFolder({ id: folder.id, name: folder.name }, true)}
                className={cn(
                  'flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all duration-300 active:scale-95 group',
                  isActiveFolder
                    ? 'bg-lobo-primary text-white border-lobo-primary shadow-lg shadow-lobo-primary/20'
                    : 'bg-zinc-50 hover:bg-white border-zinc-100 hover:border-zinc-200 hover:shadow-md text-zinc-800'
                )}
              >
                <div
                  className={cn(
                    'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105',
                    isActiveFolder ? 'bg-white/15' : folder.bg
                  )}
                >
                  <Icon
                    className={cn(
                      'w-5 h-5',
                      isActiveFolder ? 'text-lobo-secondary' : folder.color
                    )}
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black tracking-tight truncate">
                    {folder.shortName}
                  </p>
                  <p
                    className={cn(
                      'text-[9px] font-bold uppercase tracking-wider truncate mt-0.5',
                      isActiveFolder ? 'text-white/70' : 'text-zinc-400'
                    )}
                  >
                    Abrir pasta
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Explorer Area */}
      <div className="bg-white rounded-[2rem] md:rounded-[2.5rem] border border-zinc-100 shadow-xl shadow-zinc-200/40 overflow-hidden min-w-0">
        {/* Explorer Toolbar */}
        <div className="p-5 md:p-7 border-b border-zinc-100 space-y-5">
          {/* Navigation Tabs & Search */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {navViews.map((item) => {
                const Icon = item.icon;
                const active = viewMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectView(item.id)}
                    className={cn(
                      'flex items-center gap-2 px-4 py-2.5 rounded-2xl text-[11px] font-black uppercase tracking-wider transition-all active:scale-95',
                      active
                        ? 'bg-lobo-dark text-white shadow-lg shadow-lobo-dark/20'
                        : 'bg-zinc-50 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
                    )}
                  >
                    <Icon className={cn('w-4 h-4', active ? 'text-lobo-secondary' : 'text-zinc-400')} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5 w-full xl:w-auto min-w-0">
              <form onSubmit={handleSearchSubmit} className="relative flex-grow min-w-0 sm:w-72">
                <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Buscar arquivos no Drive..."
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-2xl pl-11 pr-11 py-3 sm:py-2.5 text-xs font-bold text-zinc-900 focus:ring-2 focus:ring-lobo-primary focus:bg-white outline-none transition-all"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput('');
                      setActiveSearch('');
                    }}
                    className="absolute right-0 md:right-3 top-1/2 -translate-y-1/2 w-11 h-11 md:w-auto md:h-auto flex items-center justify-center text-zinc-400 hover:text-zinc-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </form>

              <button
                type="button"
                onClick={() => fetchFiles()}
                disabled={loading}
                title="Atualizar lista"
                className="w-11 h-11 md:w-auto md:h-auto flex items-center justify-center p-2.5 rounded-2xl bg-zinc-50 border border-zinc-200 text-zinc-600 hover:bg-zinc-100 active:scale-95 transition-all shrink-0"
              >
                <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin text-lobo-primary')} />
              </button>

              <div className="hidden sm:flex items-center bg-zinc-100 p-1 rounded-2xl border border-zinc-200">
                <button
                  type="button"
                  onClick={() => setLayoutMode('list')}
                  className={cn(
                    'p-2 rounded-xl transition-all',
                    layoutMode === 'list' ? 'bg-white text-lobo-primary shadow-sm' : 'text-zinc-400'
                  )}
                  title="Visualização em lista"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('grid')}
                  className={cn(
                    'p-2 rounded-xl transition-all',
                    layoutMode === 'grid' ? 'bg-white text-lobo-primary shadow-sm' : 'text-zinc-400'
                  )}
                  title="Visualização em grade"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Breadcrumbs & Type Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
            <div className="flex items-center flex-wrap gap-1.5 text-xs font-bold text-zinc-500">
              <button
                type="button"
                onClick={() => handleBreadcrumbClick(-1)}
                className="px-3 py-1.5 rounded-xl bg-zinc-50 hover:bg-zinc-100 text-zinc-700 font-black uppercase text-[10px] tracking-wider transition-colors"
              >
                {viewMode === 'my_drive'
                  ? 'Meu Drive'
                  : viewMode === 'shared'
                  ? 'Compartilhados'
                  : viewMode === 'recent'
                  ? 'Recentes'
                  : viewMode === 'starred'
                  ? 'Favoritos'
                  : viewMode === 'trash'
                  ? 'Lixeira'
                  : 'Drive'}
              </button>
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.id}>
                  <ChevronRight className="w-4 h-4 text-zinc-300" />
                  <button
                    type="button"
                    onClick={() => handleBreadcrumbClick(idx)}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-[11px] font-black transition-colors truncate max-w-[200px]',
                      idx === breadcrumbs.length - 1
                        ? 'bg-lobo-light text-lobo-primary'
                        : 'hover:bg-zinc-100 text-zinc-600'
                    )}
                  >
                    {crumb.name}
                  </button>
                </React.Fragment>
              ))}
              {activeSearch && (
                <span className="ml-2 px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-black uppercase tracking-wider">
                  Busca: "{activeSearch}"
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {mimeFilters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setMimeFilter(f.id)}
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all active:scale-95',
                    mimeFilter === f.id
                      ? 'bg-lobo-primary text-white shadow-md shadow-lobo-primary/20'
                      : 'bg-zinc-50 text-zinc-500 hover:bg-zinc-100'
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Error Banner */}
        {errorMessage && (
          <div className="mx-6 mt-6 p-4 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-red-500 shrink-0" />
              <p className="text-xs font-bold text-red-800">{errorMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => fetchFiles()}
              className="px-4 py-2 rounded-xl bg-red-600 text-white text-[10px] font-black uppercase tracking-widest active:scale-95 transition-all"
            >
              Tentar Novamente
            </button>
          </div>
        )}

        {/* File Listing Content */}
        <div className="p-5 md:p-7">
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-16 rounded-2xl bg-zinc-100/80 animate-pulse flex items-center px-4 gap-4"
                >
                  <div className="w-10 h-10 rounded-xl bg-zinc-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-1/3 bg-zinc-200 rounded" />
                    <div className="h-2 w-1/5 bg-zinc-200 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : files.length === 0 ? (
            <div className="py-20 text-center flex flex-col items-center">
              <div className="w-16 h-16 rounded-3xl bg-zinc-100 flex items-center justify-center text-zinc-400 mb-4">
                <FolderOpen className="w-8 h-8" />
              </div>
              <h4 className="text-lg font-black text-zinc-900 tracking-tight uppercase">
                Nenhum arquivo encontrado
              </h4>
              <p className="text-xs font-medium text-zinc-500 max-w-sm mt-2">
                {activeSearch
                  ? 'Nenhum item corresponde à sua pesquisa neste local.'
                  : viewMode === 'trash'
                  ? 'A lixeira do seu Google Drive está vazia.'
                  : 'Esta pasta está vazia ou sua conta não possui acesso a ela.'}
              </p>
            </div>
          ) : layoutMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {files.map((file) => {
                const visual = getFileVisual(file.mimeType);
                const Icon = visual.icon;
                const folder = isDriveFolder(file);

                return (
                  <div
                    key={file.id}
                    className="group bg-zinc-50/70 hover:bg-white border border-zinc-100 hover:border-zinc-200 rounded-3xl p-4 transition-all duration-300 hover:shadow-xl hover:-translate-y-0.5 flex flex-col justify-between gap-4"
                  >
                    <div
                      onClick={() => folder && handleOpenFolder({ id: file.id, name: file.name })}
                      className={cn('space-y-3', folder && 'cursor-pointer')}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className={cn(
                            'w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0',
                            visual.bg
                          )}
                        >
                          <Icon className={cn('w-6 h-6', visual.color)} />
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmAction({
                              type: 'star',
                              file,
                              nextStarred: !file.starred,
                            });
                          }}
                          className={cn(
                            'p-2 rounded-xl transition-all active:scale-90',
                            file.starred
                              ? 'text-lobo-secondary bg-amber-50'
                              : 'text-zinc-300 hover:text-zinc-500 hover:bg-zinc-100'
                          )}
                          title={file.starred ? 'Remover dos favoritos' : 'Favoritar'}
                        >
                          <Star className={cn('w-4 h-4', file.starred && 'fill-current')} />
                        </button>
                      </div>

                      {file.thumbnailLink && !folder && (
                        <div className="w-full h-28 rounded-2xl overflow-hidden bg-zinc-100 border border-zinc-200/60">
                          <img
                            src={file.thumbnailLink}
                            alt={file.name}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      )}

                      <div>
                        <p
                          className="text-sm font-black text-zinc-900 tracking-tight truncate"
                          title={file.name}
                        >
                          {file.name}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                          <span>{visual.label}</span>
                          <span>•</span>
                          <span>{folder ? 'Pasta' : formatBytes(file.size)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-100">
                      <span className="text-[10px] font-bold text-zinc-400">
                        {file.modifiedTime
                          ? format(new Date(file.modifiedTime), 'dd/MM/yyyy', { locale: ptBR })
                          : '—'}
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        {viewMode === 'trash' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: 'restore', file })}
                              className="w-11 h-11 md:w-auto md:h-auto flex items-center justify-center p-2 rounded-xl bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white active:scale-90 transition-all"
                              title="Restaurar"
                            >
                              <RotateCcw className="w-4 h-4 md:w-3.5 md:h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: 'delete_permanent', file })}
                              className="w-11 h-11 md:w-auto md:h-auto flex items-center justify-center p-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-600 hover:text-white active:scale-90 transition-all"
                              title="Excluir permanentemente"
                            >
                              <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            {!folder && (
                              <button
                                type="button"
                                onClick={() => handleDownload(file)}
                                disabled={downloadingId === file.id}
                                className="w-11 h-11 md:w-auto md:h-auto flex items-center justify-center p-2 rounded-xl bg-zinc-100 text-zinc-600 hover:bg-lobo-primary hover:text-white active:scale-90 transition-all"
                                title="Baixar"
                              >
                                <Download className="w-4 h-4 md:w-3.5 md:h-3.5" />
                              </button>
                            )}
                            {file.webViewLink && (
                              <a
                                href={file.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-11 h-11 md:w-auto md:h-auto flex items-center justify-center p-2 rounded-xl bg-zinc-100 text-zinc-600 hover:bg-lobo-dark hover:text-lobo-secondary active:scale-90 transition-all"
                                title="Abrir no Google Drive"
                              >
                                <ExternalLink className="w-4 h-4 md:w-3.5 md:h-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setRenameTarget(file);
                                setRenameValue(file.name);
                              }}
                              className="w-11 h-11 md:w-auto md:h-auto flex items-center justify-center p-2 rounded-xl bg-zinc-100 text-zinc-600 hover:bg-blue-600 hover:text-white active:scale-90 transition-all"
                              title="Renomear"
                            >
                              <Edit3 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: 'trash', file })}
                              className="w-11 h-11 md:w-auto md:h-auto flex items-center justify-center p-2 rounded-xl bg-zinc-100 text-zinc-500 hover:bg-red-500 hover:text-white active:scale-90 transition-all"
                              title="Mover para a lixeira"
                            >
                              <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {files.map((file) => {
                const visual = getFileVisual(file.mimeType);
                const Icon = visual.icon;
                const folder = isDriveFolder(file);

                return (
                  <div
                    key={file.id}
                    className="py-3.5 px-3 rounded-2xl hover:bg-zinc-50 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                  >
                    <div
                      onClick={() => folder && handleOpenFolder({ id: file.id, name: file.name })}
                      className={cn(
                        'flex items-center gap-4 min-w-0 flex-1',
                        folder && 'cursor-pointer'
                      )}
                    >
                      <div
                        className={cn(
                          'w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0',
                          visual.bg
                        )}
                      >
                        <Icon className={cn('w-5 h-5', visual.color)} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p
                            className="text-sm font-black text-zinc-900 tracking-tight truncate group-hover:text-lobo-primary transition-colors"
                            title={file.name}
                          >
                            {file.name}
                          </p>
                          {file.starred && (
                            <Star className="w-3.5 h-3.5 text-lobo-secondary fill-current shrink-0" />
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                          <span>{visual.label}</span>
                          {!folder && file.size && (
                            <>
                              <span>•</span>
                              <span>{formatBytes(file.size)}</span>
                            </>
                          )}
                          {file.modifiedTime && (
                            <>
                              <span>•</span>
                              <span>
                                {format(new Date(file.modifiedTime), "dd 'de' MMM, HH:mm", {
                                  locale: ptBR,
                                })}
                              </span>
                            </>
                          )}
                          {file.owners?.[0]?.displayName && (
                            <>
                              <span className="hidden md:inline">•</span>
                              <span className="hidden md:inline truncate max-w-[160px]">
                                {file.owners[0].displayName}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-center shrink-0">
                      {viewMode === 'trash' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ type: 'restore', file })}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white text-[10px] font-black uppercase tracking-wider active:scale-95 transition-all"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restaurar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ type: 'delete_permanent', file })}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-600 hover:text-white text-[10px] font-black uppercase tracking-wider active:scale-95 transition-all"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Excluir</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmAction({
                                type: 'star',
                                file,
                                nextStarred: !file.starred,
                              })
                            }
                            className={cn(
                              'w-11 h-11 md:w-auto md:h-auto flex items-center justify-center p-2.5 rounded-xl transition-all active:scale-90',
                              file.starred
                                ? 'bg-amber-50 text-lobo-secondary'
                                : 'bg-zinc-100 text-zinc-400 hover:text-lobo-secondary'
                            )}
                            title={file.starred ? 'Remover dos favoritos' : 'Favoritar'}
                          >
                            <Star className={cn('w-4 h-4', file.starred && 'fill-current')} />
                          </button>
                          {!folder && (
                            <button
                              type="button"
                              onClick={() => handleDownload(file)}
                              disabled={downloadingId === file.id}
                              className="w-11 h-11 md:w-auto md:h-auto flex items-center justify-center p-2.5 rounded-xl bg-zinc-100 text-zinc-600 hover:bg-lobo-primary hover:text-white active:scale-90 transition-all disabled:opacity-50"
                              title="Baixar arquivo"
                            >
                              <Download
                                className={cn(
                                  'w-4 h-4',
                                  downloadingId === file.id && 'animate-bounce'
                                )}
                              />
                            </button>
                          )}
                          {file.webViewLink && (
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-11 h-11 md:w-auto md:h-auto flex items-center justify-center p-2.5 rounded-xl bg-zinc-100 text-zinc-600 hover:bg-lobo-dark hover:text-lobo-secondary active:scale-90 transition-all"
                              title="Abrir no Google Drive"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setRenameTarget(file);
                              setRenameValue(file.name);
                            }}
                            className="w-11 h-11 md:w-auto md:h-auto flex items-center justify-center p-2.5 rounded-xl bg-zinc-100 text-zinc-600 hover:bg-blue-600 hover:text-white active:scale-90 transition-all"
                            title="Renomear"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ type: 'trash', file })}
                            className="w-11 h-11 md:w-auto md:h-auto flex items-center justify-center p-2.5 rounded-xl bg-zinc-100 text-zinc-500 hover:bg-red-500 hover:text-white active:scale-90 transition-all"
                            title="Mover para a lixeira"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {nextPageToken && !loading && (
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => fetchFiles(nextPageToken)}
                disabled={loadingMore}
                className="px-8 py-3.5 rounded-2xl bg-lobo-dark text-white font-black text-xs uppercase tracking-widest shadow-xl hover:bg-lobo-primary active:scale-95 transition-all disabled:opacity-60"
              >
                {loadingMore ? 'Carregando...' : 'Carregar Mais Arquivos'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Nova Pasta */}
      <AnimatePresence>
        {showNewFolderModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowNewFolderModal(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[92%] max-w-md bg-white rounded-[2.5rem] shadow-2xl z-[101] overflow-hidden border border-zinc-100"
            >
              <div className="p-7 pb-4 flex items-center justify-between border-b border-zinc-100">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-lobo-primary flex items-center justify-center text-lobo-secondary">
                    <FolderPlus className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black tracking-tight text-zinc-900 leading-none">
                      Nova Pasta
                    </h3>
                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                      Destino: {currentDestinationName}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewFolderModal(false)}
                  className="w-11 h-11 md:w-9 md:h-9 rounded-full hover:bg-zinc-100 flex items-center justify-center text-zinc-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleStartCreateFolder} className="p-7 space-y-5">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2">
                    Nome da Pasta
                  </label>
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Ex: Atas 2026"
                    autoFocus
                    required
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-2xl px-4 py-3.5 text-sm font-bold text-zinc-900 focus:ring-2 focus:ring-lobo-primary focus:bg-white outline-none"
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowNewFolderModal(false)}
                    className="flex-1 py-3.5 bg-zinc-100 text-zinc-600 font-black text-xs uppercase tracking-widest rounded-2xl hover:bg-zinc-200 active:scale-95 transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3.5 bg-lobo-primary text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-lg shadow-lobo-primary/20 hover:brightness-110 active:scale-95 transition-all"
                  >
                    Continuar
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Modal: Renomear */}
      <AnimatePresence>
        {renameTarget && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setRenameTarget(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[92%] max-w-md bg-white rounded-[2.5rem] shadow-2xl z-[101] overflow-hidden border border-zinc-100"
            >
              <div className="p-7 pb-4 flex items-center justify-between border-b border-zinc-100">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-lobo-dark flex items-center justify-center text-lobo-secondary">
                    <Edit3 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black tracking-tight text-zinc-900 leading-none">
                      Renomear Arquivo
                    </h3>
                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                      Google Drive
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRenameTarget(null)}
                  className="w-11 h-11 md:w-9 md:h-9 rounded-full hover:bg-zinc-100 flex items-center justify-center text-zinc-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleStartRename} className="p-7 space-y-5">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2">
                    Novo Nome
                  </label>
                  <input
                    type="text"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    autoFocus
                    required
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-2xl px-4 py-3.5 text-sm font-bold text-zinc-900 focus:ring-2 focus:ring-lobo-primary focus:bg-white outline-none"
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setRenameTarget(null)}
                    className="flex-1 py-3.5 bg-zinc-100 text-zinc-600 font-black text-xs uppercase tracking-widest rounded-2xl hover:bg-zinc-200 active:scale-95 transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3.5 bg-lobo-primary text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-lg shadow-lobo-primary/20 hover:brightness-110 active:scale-95 transition-all"
                  >
                    Continuar
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Modal: Confirmação Explícita para Operações Mutáveis/Destrutivas no Drive */}
      <AnimatePresence>
        {confirmAction && modalCopy && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isMutating && setConfirmAction(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[92%] max-w-md bg-white rounded-[2.5rem] shadow-2xl z-[111] overflow-hidden border border-zinc-100"
            >
              <div className="p-7 pb-4 flex items-center justify-between border-b border-zinc-100">
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'w-12 h-12 rounded-2xl flex items-center justify-center',
                      modalCopy.danger
                        ? 'bg-red-50 text-red-600'
                        : 'bg-lobo-primary text-lobo-secondary'
                    )}
                  >
                    {modalCopy.danger ? (
                      <AlertTriangle className="w-6 h-6" />
                    ) : (
                      <Cloud className="w-6 h-6" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-lg font-black tracking-tight text-zinc-900 leading-none">
                      {modalCopy.title}
                    </h3>
                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                      {modalCopy.subtitle}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => setConfirmAction(null)}
                  className="w-11 h-11 md:w-9 md:h-9 rounded-full hover:bg-zinc-100 flex items-center justify-center text-zinc-400 disabled:opacity-40"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-7 space-y-6">
                <p className="text-xs font-semibold text-zinc-600 leading-relaxed">
                  {modalCopy.description}
                </p>

                {confirmAction.type === 'upload' && confirmAction.files.length > 1 && (
                  <div className="max-h-36 overflow-y-auto custom-scrollbar bg-zinc-50 rounded-2xl p-3 border border-zinc-100 space-y-1.5">
                    {confirmAction.files.map((f, idx) => (
                      <div
                        key={`${f.name}-${idx}`}
                        className="flex items-center justify-between text-[11px] font-bold text-zinc-700"
                      >
                        <span className="truncate pr-3">{f.name}</span>
                        <span className="text-zinc-400 shrink-0">{formatBytes(f.size)}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => setConfirmAction(null)}
                    className="flex-1 py-3.5 bg-zinc-100 text-zinc-600 font-black text-xs uppercase tracking-widest rounded-2xl hover:bg-zinc-200 active:scale-95 transition-all disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={executeConfirmedAction}
                    className={cn(
                      'flex-1 py-3.5 text-white font-black text-xs uppercase tracking-widest rounded-2xl active:scale-95 transition-all shadow-lg disabled:opacity-60',
                      modalCopy.danger
                        ? 'bg-red-600 hover:bg-red-700 shadow-red-600/20'
                        : 'bg-lobo-primary hover:brightness-110 shadow-lobo-primary/20'
                    )}
                  >
                    {isMutating ? 'Processando...' : modalCopy.confirmLabel}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
