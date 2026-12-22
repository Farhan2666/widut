export type BoxStatus =
  | 'masuk'
  | 'keluar_hari_ini'
  | 'tidak_bisa_dikirim'
  | 'terkirim';

export type NavSection =
  | 'masuk'
  | 'keluar'
  | 'ditolak'
  | 'arsip'
  | 'pengaturan';

export type AppTheme =
  | 'widut_purple'
  | 'pink_pastel'
  | 'dark'
  | 'dark_pink'
  | 'mint_fresh'
  | 'peach_cream';

export interface ThemeOption {
  id: AppTheme;
  label: string;
  emoji: string;
  desc: string;
  statusBarColor: string;
  isDark: boolean;
  swatches: [string, string, string];
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'pink_pastel',
    label: 'Pink Pastel',
    emoji: '🌸',
    desc: 'Pink muda manis & lembut',
    statusBarColor: '#F472B6',
    isDark: false,
    swatches: ['#FFF0F6', '#F9A8D4', '#EC4899'],
  },
  {
    id: 'widut_purple',
    label: 'Ungu Widut',
    emoji: '💜',
    desc: 'Tema BTS ungu-pink asli',
    statusBarColor: '#5B21B6',
    isDark: false,
    swatches: ['#EDE9FE', '#8B5CF6', '#EC4899'],
  },
  {
    id: 'dark',
    label: 'Gelap Elegan',
    emoji: '🌙',
    desc: 'Nyaman di mata saat malam',
    statusBarColor: '#130D24',
    isDark: true,
    swatches: ['#130D24', '#261B45', '#A78BFA'],
  },
  {
    id: 'dark_pink',
    label: 'Pink Gelap',
    emoji: '🖤',
    desc: 'Dark mode aksen pink rose',
    statusBarColor: '#1B0D18',
    isDark: true,
    swatches: ['#1B0D18', '#33172D', '#F472B6'],
  },
  {
    id: 'mint_fresh',
    label: 'Mint Segar',
    emoji: '🌿',
    desc: 'Hijau pastel adem & bersih',
    statusBarColor: '#0D9488',
    isDark: false,
    swatches: ['#ECFDF5', '#5EEAD4', '#0D9488'],
  },
  {
    id: 'peach_cream',
    label: 'Peach Hangat',
    emoji: '🍑',
    desc: 'Krem peach ceria & lembut',
    statusBarColor: '#FB7185',
    isDark: false,
    swatches: ['#FFF7ED', '#FDBA74', '#FB7185'],
  },
];

export type PhotoKind = 'boks' | 'barang' | 'serah_terima';

export type ByokProvider = 'openrouter' | 'deepseek' | 'gemini' | 'custom';

export interface ByokConfig {
  provider: ByokProvider;
  baseUrl: string;
  model: string;
  apiKey: string;
}

export const BYOK_PROVIDERS: Record<
  ByokProvider,
  { label: string; baseUrl: string; defaultModel: string }
> = {
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'deepseek/deepseek-chat',
  },
  deepseek: {
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
  },
  gemini: {
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-2.5-flash',
  },
  custom: {
    label: 'Custom (OpenAI-compatible)',
    baseUrl: '',
    defaultModel: '',
  },
};

export const DEFAULT_BYOK: ByokConfig = {
  provider: 'openrouter',
  baseUrl: BYOK_PROVIDERS.openrouter.baseUrl,
  model: BYOK_PROVIDERS.openrouter.defaultModel,
  apiKey: '',
};

export type ChecklistItemStatus = 'pending' | 'available' | 'unavailable';

export interface ChecklistItem {
  id: string;
  name: string;
  qty?: string;
  note?: string;
  status: ChecklistItemStatus;
  unavailableReason?: string;
}

export const ITEM_UNAVAILABLE_REASONS = [
  'Barang tidak ada / kosong',
  'Tidak bisa dikirim',
  'Dilarang penerbangan (cairan/baterai/tajam)',
  'Batal / ditunda',
];

export interface PhotoItem {
  id: string;
  dataUrl: string;
  kind: PhotoKind;
  caption: string;
  timestamp: string;
  operator: string;
  sizeKb: number;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  operator: string;
  action: string;
  detail: string;
  oldValue?: string;
  newValue?: string;
}

export interface BoxRecord {
  id: string;
  boxCode: string;
  senderName: string;
  senderPhone: string;
  itemsDescription: string;
  items?: ChecklistItem[];
  koliCount: number;
  weightKg: string;
  destinationFlight: string;
  scheduledOutDate: string; // YYYY-MM-DD
  notes: string;
  status: BoxStatus;
  rejectReason?: string;
  photos: PhotoItem[];
  handoverRecipient?: string;
  handoverAt?: string;
  handoverNotes?: string;
  auditTrail: AuditEntry[];
  createdAt: string;
  updatedAt: string;
  isArchived: boolean; // Soft delete / arsip anti-hapus
  archivedAt?: string;
  archivedBy?: string;
}

export interface AppSettings {
  operatorName: string;
  defaultWaNumber: string;
  theme: AppTheme;
  byok: ByokConfig;
}

export const STATUS_LABELS: Record<BoxStatus, string> = {
  masuk: 'Barang Masuk',
  keluar_hari_ini: 'Keluar Hari Ini',
  tidak_bisa_dikirim: 'Tidak Bisa Dikirim',
  terkirim: 'Terkirim / Selesai',
};

export const REJECT_REASONS = [
  'Barang dilarang penerbangan (cairan/baterai/tajam)',
  'Kemasan / boks rusak & perlu repack',
  'Data penerima / jadwal penerbangan belum lengkap',
  'Melebihi batas berat / dimensi',
  'Ditunda atas permintaan pengirim',
  'Lainnya',
];
