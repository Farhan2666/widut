import { Share } from '@capacitor/share';
import { Capacitor } from '@capacitor/core';
import {
  AuditEntry,
  BoxRecord,
  ChecklistItem,
  ChecklistItemStatus,
  STATUS_LABELS,
} from '../types/widut';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateTime(iso: string): string {
  try {
    const dt = new Date(iso);
    return dt.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function formatDateShort(yyyyMmDd: string): string {
  if (!yyyyMmDd) return '-';
  const parts = yyyyMmDd.split('-');
  if (parts.length !== 3) return yyyyMmDd;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const mIdx = Math.max(0, Math.min(11, parseInt(parts[1], 10) - 1));
  return `${parts[2]} ${months[mIdx]} ${parts[0]}`;
}

export function generateBoxCode(existing: BoxRecord[]): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const prefix = `WDT-${dd}${mm}-`;
  let maxNum = 0;
  for (const b of existing) {
    if (b.boxCode.startsWith(prefix)) {
      const tail = parseInt(b.boxCode.slice(prefix.length), 10);
      if (!Number.isNaN(tail) && tail > maxNum) maxNum = tail;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

export function createAudit(
  operator: string,
  action: string,
  detail: string,
  oldValue?: string,
  newValue?: string
): AuditEntry {
  return {
    id: uid('aud'),
    timestamp: new Date().toISOString(),
    operator: operator.trim() || 'Operator',
    action,
    detail,
    oldValue,
    newValue,
  };
}

export async function compressImageFile(
  file: File,
  maxDim = 1024,
  quality = 0.72
): Promise<{ dataUrl: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const sizeKb = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
        resolve({ dataUrl, sizeKb });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function parseChecklistFromText(raw: string): ChecklistItem[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const numberedOrBulleted = lines.filter((l) => /^(\d+[.)]|[-•▪︎*]\s+)/.test(l));
  const candidateLines =
    numberedOrBulleted.length >= 2
      ? numberedOrBulleted
      : lines.filter((l) => {
          // Skip obvious WA bold headers or italic greeting/instruction lines when parsing loose lines
          if (/^\*[^*]+\*$/.test(l) && lines.length > 2) return false;
          if (/^[*_]{2,}/.test(l) && lines.length > 2) return false;
          return true;
        });

  const items: ChecklistItem[] = [];
  for (const line of candidateLines) {
    let status: ChecklistItemStatus = 'pending';
    if (/[✅✔☑]/.test(line)) {
      status = 'available';
    } else if (/[❌✖❎]|(\bgaada\b|\btidak ada\b|\bkosong\b|\btidak bisa dikirim\b|\bbatal\b)/i.test(line)) {
      status = 'unavailable';
    }

    const cleaned = line
      .replace(/^\d+\s*[.)]\s*/, '')
      .replace(/^[-•▪︎*👉💜🌸]+\s*/, '')
      .replace(/[✅✔☑❌✖❎]/g, '')
      .trim();

    if (!cleaned) continue;

    items.push({
      id: uid('itm'),
      name: cleaned,
      status,
    });
  }

  return items;
}

export function getChecklistStats(items?: ChecklistItem[]) {
  const list = items || [];
  let available = 0;
  let unavailable = 0;
  let pending = 0;
  for (const it of list) {
    if (it.status === 'available') available++;
    else if (it.status === 'unavailable') unavailable++;
    else pending++;
  }
  return {
    total: list.length,
    available,
    unavailable,
    pending,
  };
}

export function formatChecklistToDescription(items: ChecklistItem[]): string {
  return items
    .map((it, idx) => {
      const qtyPart = it.qty ? ` (${it.qty})` : '';
      const notePart = it.note ? ` — ${it.note}` : '';
      return `${idx + 1}. ${it.name}${qtyPart}${notePart}`;
    })
    .join('\n');
}

export interface ParsedWhatsApp {
  senderName?: string;
  senderPhone?: string;
  itemsDescription?: string;
  items?: ChecklistItem[];
  koliCount?: number;
  weightKg?: string;
  destinationFlight?: string;
  notes?: string;
}

export function parseWhatsAppText(raw: string): ParsedWhatsApp {
  const result: ParsedWhatsApp = {};
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const unmatched: string[] = [];

  for (const line of lines) {
    // Keep numbered item lines intact for checklist extraction
    if (/^\d+\s*[.)]\s*/.test(line)) {
      unmatched.push(line);
      continue;
    }

    const clean = line.replace(/^[-•*▪︎👉💜🌸]+\s*/, '');
    const sepMatch = clean.match(/^([^:=]+)\s*[:=]\s*(.+)$/);
    if (sepMatch) {
      const key = sepMatch[1].trim().toLowerCase();
      const val = sepMatch[2].trim();
      if (/nama|pengirim|sender|dari|atas nama/.test(key)) {
        result.senderName = val;
      } else if (/hp|wa|telp|telepon|kontak|nomor|no\.?\s*(hp|wa)/.test(key)) {
        result.senderPhone = val;
      } else if (/barang|isi|item|paket|deskripsi|rincian/.test(key)) {
        result.itemsDescription = result.itemsDescription
          ? `${result.itemsDescription}\n${val}`
          : val;
      } else if (/koli|jumlah|qty|boks|box|dus/.test(key)) {
        const n = parseInt(val.replace(/[^\d]/g, ''), 10);
        if (!Number.isNaN(n) && n > 0) result.koliCount = n;
      } else if (/berat|kg|bobot/.test(key)) {
        result.weightKg = val.replace(/kg/gi, '').trim();
      } else if (/tujuan|flight|penerbangan|bandara|pesawat|maskapai|jadwal/.test(key)) {
        result.destinationFlight = result.destinationFlight
          ? `${result.destinationFlight} - ${val}`
          : val;
      } else if (/catatan|note|ket|keterangan/.test(key)) {
        result.notes = result.notes ? `${result.notes}; ${val}` : val;
      } else {
        unmatched.push(line);
      }
    } else {
      const phoneMatch = clean.match(/(\+62|62|08)[0-9\-\s]{8,14}/);
      if (phoneMatch && !result.senderPhone) {
        result.senderPhone = phoneMatch[0].replace(/\s+/g, '');
      }
      unmatched.push(line);
    }
  }

  const checklistCandidates = parseChecklistFromText(
    unmatched.length > 0 ? unmatched.join('\n') : raw
  );
  if (checklistCandidates.length > 0) {
    result.items = checklistCandidates;
  }

  if (!result.itemsDescription && unmatched.length > 0) {
    result.itemsDescription = unmatched.join('\n');
  } else if (unmatched.length > 0 && !result.notes) {
    result.notes = unmatched.join(' | ');
  }

  return result;
}

export function buildWhatsAppSingleReport(box: BoxRecord, operator: string): string {
  const photoCount = box.photos.length;
  const photoStatus =
    photoCount > 0 ? `Dilampirkan (${photoCount} foto tersimpan di Widut)` : 'Tidak ada lampiran foto (opsional)';

  const lines: string[] = [
    `💜 *LAPORAN DATA BARANG — WIDUT* 💜`,
    `━━━━━━━━━━━━━━━━━━`,
    `📦 *Kode Boks:* ${box.boxCode}`,
    `🏷️ *Status:* ${STATUS_LABELS[box.status]}`,
    `👤 *Pengirim:* ${box.senderName || '-'}${box.senderPhone ? ` (${box.senderPhone})` : ''}`,
    `🔢 *Jumlah Koli:* ${box.koliCount} boks${box.weightKg ? ` (${box.weightKg} kg)` : ''}`,
    `✈️ *Tujuan / Flight:* ${box.destinationFlight || '-'}`,
    `📅 *Jadwal Keluar:* ${formatDateShort(box.scheduledOutDate)}`,
  ];

  if (box.items && box.items.length > 0) {
    const stats = getChecklistStats(box.items);
    lines.push(
      `📋 *Ceklis Barang (${stats.total} item):* ✅ ${stats.available} Ada • ❌ ${stats.unavailable} Tidak Ada/Tidak Bisa Kirim${stats.pending > 0 ? ` • ⬜ ${stats.pending} Belum Dicek` : ''}`
    );
    box.items.forEach((it, idx) => {
      const mark =
        it.status === 'available'
          ? '✅'
          : it.status === 'unavailable'
          ? '❌'
          : '⬜';
      const qtyPart = it.qty ? ` (${it.qty})` : '';
      const notePart = it.note ? ` — _${it.note}_` : '';
      const reasonPart =
        it.status === 'unavailable' && it.unavailableReason
          ? ` [${it.unavailableReason}]`
          : '';
      lines.push(`${idx + 1}. ${mark} ${it.name}${qtyPart}${notePart}${reasonPart}`);
    });
  } else {
    lines.push(`📝 *Rincian Barang:* ${box.itemsDescription || '-'}`);
  }

  if (box.status === 'tidak_bisa_dikirim' && box.rejectReason) {
    lines.push(`⚠️ *Alasan Tidak Bisa Dikirim:* ${box.rejectReason}`);
  }
  if (box.status === 'terkirim') {
    lines.push(`✅ *Penerima / Kurir:* ${box.handoverRecipient || '-'}`);
    lines.push(`🕒 *Waktu Serah Terima:* ${box.handoverAt ? formatDateTime(box.handoverAt) : '-'}`);
    if (box.handoverNotes) {
      lines.push(`💬 *Catatan Serah Terima:* ${box.handoverNotes}`);
    }
  }
  if (box.notes) {
    lines.push(`📌 *Catatan:* ${box.notes}`);
  }
  lines.push(`📷 *Bukti Foto:* ${photoStatus}`);
  lines.push(`👩‍💼 *Operator:* ${operator}`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`_Dikirim via Aplikasi Widut_ ✨`);

  return lines.join('\n');
}

export function buildWhatsAppBatchReport(
  boxes: BoxRecord[],
  sectionTitle: string,
  operator: string
): string {
  const totalKoli = boxes.reduce((sum, b) => sum + (b.koliCount || 1), 0);
  const lines: string[] = [
    `💜 *REKAP ${sectionTitle.toUpperCase()} — WIDUT* 💜`,
    `📅 Waktu: ${formatDateTime(new Date().toISOString())}`,
    `👩‍💼 Operator: ${operator}`,
    `📦 Total Data: ${boxes.length} entri (${totalKoli} koli)`,
    `━━━━━━━━━━━━━━━━━━`,
  ];

  boxes.forEach((b, i) => {
    const fotoLabel = b.photos.length > 0 ? `📷 ${b.photos.length} foto` : 'tanpa foto';
    const checklistTag =
      b.items && b.items.length > 0
        ? (() => {
            const st = getChecklistStats(b.items);
            return ` | Ceklis: ✅${st.available} ❌${st.unavailable}/${st.total}`;
          })()
        : '';
    lines.push(
      `${i + 1}. *${b.boxCode}* | ${b.senderName || 'Tanpa Nama'} (${b.koliCount} koli)`,
      `   • Isi: ${b.itemsDescription.replace(/\n/g, ', ').slice(0, 140)}`,
      `   • Tujuan: ${b.destinationFlight || '-'} | Status: ${STATUS_LABELS[b.status]} (${fotoLabel})${checklistTag}`
    );
    if (b.rejectReason && b.status === 'tidak_bisa_dikirim') {
      lines.push(`   • ⚠️ Alasan: ${b.rejectReason}`);
    }
  });

  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`_Rekap otomatis dari Aplikasi Widut_ ✨`);
  return lines.join('\n');
}

export function openWhatsAppDirect(text: string, phoneNumber?: string): void {
  const cleanPhone = (phoneNumber || '').replace(/[^\d]/g, '');
  const normalizedPhone = cleanPhone.startsWith('0')
    ? `62${cleanPhone.slice(1)}`
    : cleanPhone;
  const base = normalizedPhone ? `https://wa.me/${normalizedPhone}` : 'https://wa.me/';
  const url = `${base}?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function shareReportNativeOrFallback(title: string, text: string): Promise<'shared' | 'copied'> {
  if (Capacitor.isNativePlatform()) {
    try {
      await Share.share({
        title,
        text,
        dialogTitle: 'Bagikan Laporan Widut',
      });
      return 'shared';
    } catch {
      // fallback to clipboard
    }
  } else if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch {
      // fallback to clipboard
    }
  }
  await navigator.clipboard.writeText(text);
  return 'copied';
}

export function exportBoxesToCsv(boxes: BoxRecord[]): void {
  const headers = [
    'Kode Boks',
    'Status',
    'Nama Pengirim',
    'No HP/WA',
    'Rincian Barang',
    'Ceklis Ada',
    'Ceklis Tidak Ada / Ditolak',
    'Jumlah Koli',
    'Berat (Kg)',
    'Tujuan / Flight',
    'Jadwal Keluar',
    'Alasan Ditolak',
    'Penerima Serah Terima',
    'Waktu Serah Terima',
    'Jumlah Foto',
    'Catatan',
    'Dibuat Pada',
    'Diarsipkan',
  ];

  const escapeCsv = (v: unknown) => {
    const s = String(v ?? '').replace(/"/g, '""');
    return `"${s}"`;
  };

  const rows = boxes.map((b) => {
    const st = getChecklistStats(b.items);
    return [
      b.boxCode,
      STATUS_LABELS[b.status],
      b.senderName,
      b.senderPhone,
      b.itemsDescription.replace(/\n/g, ' '),
      st.total > 0 ? st.available : '',
      st.total > 0 ? st.unavailable : '',
      b.koliCount,
      b.weightKg,
      b.destinationFlight,
      b.scheduledOutDate,
      b.rejectReason || '',
      b.handoverRecipient || '',
      b.handoverAt ? formatDateTime(b.handoverAt) : '',
      b.photos.length,
      b.notes,
      formatDateTime(b.createdAt),
      b.isArchived ? 'Ya' : 'Tidak',
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `widut-rekap-${todayIsoDate()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
