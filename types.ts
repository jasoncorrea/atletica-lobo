
export interface Competition {
  id: string;
  name: string;
  year: number;
  isActive: boolean;
  createdAt: number;
  division?: '1' | '2';
}

export interface Athletic {
  id: string;
  name: string;
  logoUrl: string | null;
  competitionId?: string; // Opcional para retrocompatibilidade
}

export interface Modality {
  id: string;
  competitionId: string;
  name: string;
  gender: 'M' | 'F' | 'Misto';
  status: 'pending' | 'finished';
}

export const DEFAULT_SCORE_RULE: number[] = [12, 9, 7, 5, 4, 3, 2, 1];

export interface Result {
  id: string;
  modalityId: string;
  competitionId: string;
  ranking: { [rank: number]: string };
  bracketState?: {
    oitavas: BracketMatch[];
    quarters: BracketMatch[];
    semis: BracketMatch[];
    final: BracketMatch;
  };
  inputMode?: 'manual' | 'bracket';
}

export interface BracketMatch {
  p1: string | null;
  p2: string | null;
  winner: string | null;
}

export interface Penalty {
  id: string;
  competitionId: string;
  athleticId: string;
  points: number;
  reason: string;
  date: number;
}

export interface LeaderboardEntry {
  athleticId: string;
  name: string;
  logoUrl: string | null;
  totalPoints: number;
  penalties: number;
  rawPoints: number;
  position: number;
}

export interface AppConfig {
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string | null;
  publicEventCategories?: string[];
  customEventCategories?: Record<string, string>;
  deletedDefaultCategories?: string[];
  homeAnnouncementTitle?: string;
  homeAnnouncementBody?: string;
  homeAnnouncementMediaUrl?: string | null;
  homeAnnouncementMediaType?: 'image' | 'video' | null;
}

// --- TIPOS FINANCEIROS E RBAC ---

export type Role = 'DIRETORIA' | 'SUPER_ADMIN';

export type TransactionType = 'income' | 'expense';
export type PaymentAccount = 'Mercado Pago' | 'PagBank';

export interface FinanceCategory {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  date: number; // timestamp
  description: string;
  categoryId: string; // ID da categoria
  account: PaymentAccount;
  createdAt: number;
}

// --- NOVO TIPO: ESTOQUE (PRODUTOS) ---

export interface Product {
  id: string;
  name: string;
  imageUrl: string | null;
  quantity: number;
  priceMember: number;     // Preço Sócio
  priceNonMember: number;  // Preço Não Sócio
  costPrice?: number;      // Preço de Custo (Opcional)
  size?: string;           // Tamanho (PP, P, M, etc.)
}

export interface BirthdayMember {
  id: string;
  name: string;
  role: string;
  birthDate: string; // ISO format YYYY-MM-DD
}

export interface Socio {
  id: string;
  name: string;
  status: string;
  expiryDate?: string;
  email?: string;
  phone?: string;
  plan?: string;
  document?: string;
  ra?: string;
  cpf?: string;
  rg?: string;
  expiryYear?: number;
}

export interface PlannerEvent {
  id: string;
  title: string;
  date: number; // timestamp
  endDate?: number;
  allDay?: boolean;
  category: string;
  description?: string;
  location?: string;
}

export interface ShareMember {
  id: string;
  name: string;
}

export interface SharePost {
  id: string;
  title: string;
  link: string | null;
  date: number;
}

export interface ShareRecord {
  id: string; // memberId_postId
  memberId: string;
  postId: string;
  shared: boolean;
}

export interface Declaration {
  id: string;
  fullName: string;
  course: string;
  document: string;
  issueDate: string;
  pdfUrl?: string;
  extractedAt: number;
}

export interface Task {
  id: string;
  title: string;
  assignee: string;
  dueDate: string; // ISO format YYYY-MM-DD
  completed: boolean;
  createdAt?: number;
}

