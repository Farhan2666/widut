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

export type PhotoKind = 'boks' | 'barang' | 'serah_terima';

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
