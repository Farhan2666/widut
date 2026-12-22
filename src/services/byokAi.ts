import {
  BYOK_PROVIDERS,
  ByokConfig,
  ChecklistItem,
  ChecklistItemStatus,
} from '../types/widut';
import { uid } from '../utils/helpers';

export interface ParsedWidutAiResult {
  senderName?: string;
  senderPhone?: string;
  itemsDescription?: string;
  items: ChecklistItem[];
  koliCount?: number;
  weightKg?: string;
  destinationFlight?: string;
  scheduledOutDate?: string;
  notes?: string;
}

export function isByokActive(cfg?: ByokConfig): boolean {
  if (!cfg) return false;
  const base =
    cfg.provider === 'custom'
      ? cfg.baseUrl.trim()
      : BYOK_PROVIDERS[cfg.provider]?.baseUrl || cfg.baseUrl.trim();
  const model =
    cfg.model.trim() || BYOK_PROVIDERS[cfg.provider]?.defaultModel || '';
  return Boolean(cfg.apiKey.trim() && base && model);
}

function resolveEndpoint(cfg: ByokConfig): { url: string; model: string } {
  const baseRaw =
    cfg.provider === 'custom'
      ? cfg.baseUrl.trim()
      : BYOK_PROVIDERS[cfg.provider]?.baseUrl || cfg.baseUrl.trim();
  const base = baseRaw.replace(/\/+$/, '');
  const url = base.endsWith('/chat/completions')
    ? base
    : `${base}/chat/completions`;
  const model =
    cfg.model.trim() ||
    BYOK_PROVIDERS[cfg.provider]?.defaultModel ||
    'deepseek/deepseek-chat';
  return { url, model };
}

function extractJsonPayload(text: string): unknown {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    const startObj = candidate.indexOf('{');
    const endObj = candidate.lastIndexOf('}');
    if (startObj !== -1 && endObj > startObj) {
      try {
        return JSON.parse(candidate.slice(startObj, endObj + 1));
      } catch {
        // continue
      }
    }
    const startArr = candidate.indexOf('[');
    const endArr = candidate.lastIndexOf(']');
    if (startArr !== -1 && endArr > startArr) {
      return JSON.parse(candidate.slice(startArr, endArr + 1));
    }
    throw new Error('Respons AI tidak berformat JSON yang valid.');
  }
}

function normalizeStatus(raw: unknown): ChecklistItemStatus {
  const s = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (
    s === 'available' ||
    s === 'ada' ||
    s === 'ok' ||
    s === 'checked' ||
    s === 'true' ||
    s.includes('✅') ||
    s.includes('✔')
  ) {
    return 'available';
  }
  if (
    s === 'unavailable' ||
    s === 'kosong' ||
    s === 'gaada' ||
    s === 'tidak_ada' ||
    s === 'tidak_bisa_dikirim' ||
    s === 'batal' ||
    s === 'rejected' ||
    s === 'false' ||
    s.includes('❌')
  ) {
    return 'unavailable';
  }
  return 'pending';
}

function normalizeItems(rawList: unknown): ChecklistItem[] {
  if (!Array.isArray(rawList)) return [];
  const items: ChecklistItem[] = [];
  for (const entry of rawList) {
    if (typeof entry === 'string') {
      const name = entry.trim();
      if (name) {
        items.push({ id: uid('itm'), name, status: 'pending' });
      }
      continue;
    }
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const name = String(obj.name ?? obj.nama ?? obj.item ?? obj.barang ?? '').trim();
    if (!name) continue;
    const qty = String(obj.qty ?? obj.jumlah ?? obj.quantity ?? '').trim();
    const note = String(obj.note ?? obj.catatan ?? obj.keterangan ?? '').trim();
    const status = normalizeStatus(obj.status);
    const unavailableReason = String(
      obj.unavailableReason ?? obj.alasan ?? obj.reason ?? ''
    ).trim();

    items.push({
      id: uid('itm'),
      name,
      qty: qty || undefined,
      note: note || undefined,
      status,
      unavailableReason:
        status === 'unavailable' && unavailableReason
          ? unavailableReason
          : undefined,
    });
  }
  return items;
}

export async function parseWidutTextWithByokAi(
  rawText: string,
  cfg: ByokConfig
): Promise<ParsedWidutAiResult> {
  if (!isByokActive(cfg)) {
    throw new Error(
      'AI BYOK belum aktif. Isi API Key di menu Pengaturan terlebih dahulu.'
    );
  }

  const { url, model } = resolveEndpoint(cfg);
  const lineCount = rawText.split('\n').filter((l) => l.trim()).length;
  const maxTokens = Math.min(4096, Math.max(1200, lineCount * 95 + 500));

  const systemPrompt = `Kamu adalah asisten ekstraksi data paket/jastip untuk aplikasi Widut (Indonesia).
Tugasmu: membaca teks copy-paste dari WhatsApp (daftar jastip, resi, rincian barang, instruksi packing, pengirim, flight, dll) lalu menyusunnya menjadi JSON terstruktur agar operator bisa langsung menceklis tiap barang.

Aturan ketat:
1. Balas HANYA dengan JSON object valid tanpa penjelasan tambahan di luar JSON.
2. Schema JSON:
{
  "senderName": "Nama pengirim / pemilik jastip (string, '' jika tidak ada)",
  "senderPhone": "No WA/HP pengirim (string, '' jika tidak ada)",
  "koliCount": 1,
  "weightKg": "Berat kg angka saja misal '12.5' (string, '' jika tidak ada)",
  "destinationFlight": "Tujuan / jadwal flight / bandara (string, '' jika tidak ada)",
  "scheduledOutDate": "YYYY-MM-DD jika ada tanggal keluar jelas, selain itu ''",
  "notes": "Instruksi umum / catatan packing (misal 'Minta tolong buka semua paket dijadikan satu, kardusnya dibuangin biar ga berat')",
  "items": [
    {
      "name": "Nama barang jelas tanpa nomor urut & tanpa emoji ✅/❌",
      "qty": "Jumlah/satuan jika disebut (misal '2 pcs', '1 paket', '6 bungkus', '' jika tidak ada)",
      "note": "Catatan khusus barang itu saja (misal 'tolong difrozen', 'filternya aja ga ada baterai', '' jika tidak ada)",
      "status": "available | unavailable | pending",
      "unavailableReason": "Alasan jika status unavailable, selain itu ''"
    }
  ]
}
3. Untuk field "status" per barang:
   - "available" jika di teks sudah ditandai ✅, ✔, ada, ready, atau sudah masuk.
   - "unavailable" jika di teks ditandai ❌, kosong, gaada, tidak ada, batal, atau tidak bisa dikirim.
   - "pending" jika belum ada tanda apa-apa.
4. EKSTRAK SEMUA BARANG satu per satu tanpa melewatkan satu nomor pun! Jangan menggabungkan banyak nomor jadi satu item.
5. Jangan mengarang data yang tidak ada di teks. Abaikan basa-basi atau timestamp WA.`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${cfg.apiKey.trim()}`,
  };
  if (cfg.provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://github.com/Farhan2666/widut';
    headers['X-Title'] = 'Widut Android';
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      temperature: 0.1,
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: rawText.trim() },
      ],
    }),
  });

  if (!res.ok) {
    let errText = `HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      errText = errJson?.error?.message || errJson?.message || errText;
    } catch {
      // ignore
    }
    throw new Error(`AI gagal (${errText})`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content || typeof content !== 'string') {
    throw new Error('Respons AI kosong.');
  }

  const parsed = extractJsonPayload(content);
  const obj =
    parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : { items: Array.isArray(parsed) ? parsed : [] };

  const items = normalizeItems(obj.items ?? obj.barang ?? obj.list);
  const koliRaw = Number(String(obj.koliCount ?? obj.koli ?? '').replace(/[^\d]/g, ''));
  const koliCount = Number.isFinite(koliRaw) && koliRaw > 0 ? koliRaw : undefined;

  const senderName = String(obj.senderName ?? obj.pengirim ?? '').trim() || undefined;
  const senderPhone = String(obj.senderPhone ?? obj.phone ?? obj.wa ?? '').trim() || undefined;
  const weightKg = String(obj.weightKg ?? obj.berat ?? '').replace(/kg/gi, '').trim() || undefined;
  const destinationFlight = String(obj.destinationFlight ?? obj.tujuan ?? obj.flight ?? '').trim() || undefined;
  const scheduledOutDateRaw = String(obj.scheduledOutDate ?? '').trim();
  const scheduledOutDate = /^\d{4}-\d{2}-\d{2}$/.test(scheduledOutDateRaw)
    ? scheduledOutDateRaw
    : undefined;
  const notes = String(obj.notes ?? obj.catatan ?? '').trim() || undefined;

  const itemsDescription =
    items.length > 0
      ? items
          .map((it, idx) => {
            const qtyPart = it.qty ? ` (${it.qty})` : '';
            const notePart = it.note ? ` — ${it.note}` : '';
            return `${idx + 1}. ${it.name}${qtyPart}${notePart}`;
          })
          .join('\n')
      : rawText.trim();

  return {
    senderName,
    senderPhone,
    itemsDescription,
    items,
    koliCount,
    weightKg,
    destinationFlight,
    scheduledOutDate,
    notes,
  };
}
