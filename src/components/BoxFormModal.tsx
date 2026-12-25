import React, { useEffect, useState } from 'react';
import {
  X,
  Camera,
  Image as ImageIcon,
  ClipboardPaste,
  Sparkles,
  Trash2,
  Save,
  Package,
  Bot,
  Check,
  Plus,
  ListChecks,
  Loader2,
  CheckCircle2,
  XCircle,
  Circle,
} from 'lucide-react';
import {
  BoxRecord,
  BoxStatus,
  ByokConfig,
  ChecklistItem,
  ChecklistItemStatus,
  PhotoItem,
  PhotoKind,
  REJECT_REASONS,
} from '../types/widut';
import {
  compressImageFile,
  formatChecklistToDescription,
  getChecklistStats,
  parseChecklistFromText,
  parseWhatsAppText,
  todayIsoDate,
  uid,
} from '../utils/helpers';
import { isByokActive, parseWidutTextWithByokAi } from '../services/byokAi';

interface BoxFormModalProps {
  initialBox?: BoxRecord | null;
  defaultStatus?: BoxStatus;
  suggestedCode: string;
  operatorName: string;
  byok: ByokConfig;
  onOpenSettings?: () => void;
  onSave: (data: {
    boxCode: string;
    senderName: string;
    senderPhone: string;
    itemsDescription: string;
    items: ChecklistItem[];
    koliCount: number;
    weightKg: string;
    destinationFlight: string;
    scheduledOutDate: string;
    notes: string;
    status: BoxStatus;
    rejectReason?: string;
    photos: PhotoItem[];
  }) => void;
  onClose: () => void;
}

export const BoxFormModal: React.FC<BoxFormModalProps> = ({
  initialBox,
  defaultStatus = 'masuk',
  suggestedCode,
  operatorName,
  byok,
  onOpenSettings,
  onSave,
  onClose,
}) => {
  const [boxCode, setBoxCode] = useState(initialBox?.boxCode || suggestedCode);
  const [senderName, setSenderName] = useState(initialBox?.senderName || '');
  const [senderPhone, setSenderPhone] = useState(initialBox?.senderPhone || '');
  const [itemsDescription, setItemsDescription] = useState(
    initialBox?.itemsDescription || ''
  );
  const [items, setItems] = useState<ChecklistItem[]>(initialBox?.items || []);
  const [koliCount, setKoliCount] = useState<number>(initialBox?.koliCount || 1);
  const [weightKg, setWeightKg] = useState(initialBox?.weightKg || '');
  const [destinationFlight, setDestinationFlight] = useState(
    initialBox?.destinationFlight || ''
  );
  const [scheduledOutDate, setScheduledOutDate] = useState(
    initialBox?.scheduledOutDate || todayIsoDate()
  );
  const [notes, setNotes] = useState(initialBox?.notes || '');
  const [status, setStatus] = useState<BoxStatus>(
    initialBox?.status || defaultStatus
  );
  const [rejectReason, setRejectReason] = useState(
    initialBox?.rejectReason || REJECT_REASONS[0]
  );
  const [customReject, setCustomReject] = useState('');
  const [photos, setPhotos] = useState<PhotoItem[]>(initialBox?.photos || []);
  const [photoKind, setPhotoKind] = useState<PhotoKind>('boks');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [showWaPaste, setShowWaPaste] = useState(!initialBox);
  const [waRawText, setWaRawText] = useState('');
  const [aiParsing, setAiParsing] = useState(false);
  const [parseFeedback, setParseFeedback] = useState('');
  const [parseError, setParseError] = useState('');
  const [formError, setFormError] = useState('');

  const byokReady = isByokActive(byok);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleParseWaOffline = () => {
    if (!waRawText.trim()) return;
    setParseError('');
    const parsed = parseWhatsAppText(waRawText);
    if (parsed.senderName) setSenderName(parsed.senderName);
    if (parsed.senderPhone) setSenderPhone(parsed.senderPhone);
    if (parsed.itemsDescription) setItemsDescription(parsed.itemsDescription);
    if (parsed.items && parsed.items.length > 0) setItems(parsed.items);
    if (parsed.koliCount) setKoliCount(parsed.koliCount);
    if (parsed.weightKg) setWeightKg(parsed.weightKg);
    if (parsed.destinationFlight) setDestinationFlight(parsed.destinationFlight);
    if (parsed.notes) setNotes(parsed.notes);
    const countMsg =
      parsed.items && parsed.items.length > 0
        ? ` (${parsed.items.length} item masuk ke ceklis!)`
        : '';
    setParseFeedback(`✨ Data WA berhasil diisi otomatis (Offline)${countMsg}`);
    setTimeout(() => setParseFeedback(''), 4500);
  };

  const handleParseWaAi = async (sourceText?: string) => {
    const textToParse = (sourceText ?? waRawText).trim();
    if (!textToParse) {
      setParseError('Tempel teks WhatsApp atau rincian barang terlebih dahulu.');
      return;
    }
    if (!byokReady) {
      setParseError(
        'AI BYOK belum aktif. Isi API Key (OpenRouter / DeepSeek / Gemini) di menu Pengaturan dulu ya.'
      );
      return;
    }
    setAiParsing(true);
    setParseError('');
    setParseFeedback('');
    try {
      const parsed = await parseWidutTextWithByokAi(textToParse, byok);
      if (parsed.senderName) setSenderName(parsed.senderName);
      if (parsed.senderPhone) setSenderPhone(parsed.senderPhone);
      if (parsed.koliCount) setKoliCount(parsed.koliCount);
      if (parsed.weightKg) setWeightKg(parsed.weightKg);
      if (parsed.destinationFlight) setDestinationFlight(parsed.destinationFlight);
      if (parsed.scheduledOutDate) setScheduledOutDate(parsed.scheduledOutDate);
      if (parsed.notes) setNotes(parsed.notes);
      if (parsed.items.length > 0) {
        setItems(parsed.items);
      }
      if (parsed.itemsDescription) {
        setItemsDescription(parsed.itemsDescription);
      }
      setParseFeedback(
        `🤖 AI berhasil menyusun ${parsed.items.length} barang ke daftar ceklis! Cek kembali ya 💜`
      );
      setTimeout(() => setParseFeedback(''), 5000);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'Gagal menyusun data dengan AI.'
      );
    } finally {
      setAiParsing(false);
    }
  };

  const handleConvertDescToChecklist = () => {
    const extracted = parseChecklistFromText(itemsDescription);
    if (extracted.length === 0) {
      setFormError('Tulis rincian barang dulu di atas untuk dijadikan ceklis.');
      return;
    }
    setFormError('');
    setItems(extracted);
  };

  const handleAddChecklistItem = () => {
    setItems((prev) => [...prev, { id: uid('itm'), name: '', status: 'pending' }]);
  };

  const handleUpdateChecklistItem = (
    itemId: string,
    patch: Partial<ChecklistItem>
  ) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, ...patch } : it))
    );
  };

  const handleToggleChecklistStatus = (
    itemId: string,
    target: ChecklistItemStatus
  ) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const nextStatus: ChecklistItemStatus =
          it.status === target ? 'pending' : target;
        return {
          ...it,
          status: nextStatus,
          unavailableReason:
            nextStatus === 'unavailable' ? it.unavailableReason : undefined,
        };
      })
    );
  };

  const handleRemoveChecklistItem = (itemId: string) => {
    setItems((prev) => prev.filter((it) => it.id !== itemId));
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingPhoto(true);
    try {
      const added: PhotoItem[] = [];
      for (const file of Array.from(files)) {
        const { dataUrl, sizeKb } = await compressImageFile(file);
        added.push({
          id: uid('img'),
          dataUrl,
          kind: photoKind,
          caption: photoKind === 'boks' ? 'Foto Boks' : 'Foto Barang',
          timestamp: new Date().toISOString(),
          operator: operatorName,
          sizeKb,
        });
      }
      setPhotos((prev) => [...prev, ...added]);
    } catch {
      setFormError('Gagal memproses foto. Coba pilih gambar lain.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const removePhoto = (photoId: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedItems = items
      .map((it) => ({
        ...it,
        name: it.name.trim(),
        qty: it.qty?.trim() || undefined,
        note: it.note?.trim() || undefined,
        unavailableReason:
          it.status === 'unavailable'
            ? it.unavailableReason?.trim() || undefined
            : undefined,
      }))
      .filter((it) => it.name.length > 0);

    const finalDescription =
      itemsDescription.trim() ||
      (cleanedItems.length > 0 ? formatChecklistToDescription(cleanedItems) : '');

    if (!senderName.trim()) {
      setFormError('Nama pengirim wajib diisi ya 💜');
      return;
    }
    if (!finalDescription) {
      setFormError('Rincian barang atau daftar ceklis wajib diisi ya 💜');
      return;
    }

    const finalReject =
      status === 'tidak_bisa_dikirim'
        ? rejectReason === 'Lainnya'
          ? customReject.trim() || 'Tidak memenuhi syarat kirim'
          : rejectReason
        : undefined;

    onSave({
      boxCode: boxCode.trim() || suggestedCode,
      senderName: senderName.trim(),
      senderPhone: senderPhone.trim(),
      itemsDescription: finalDescription,
      items: cleanedItems,
      koliCount: Math.max(1, Number(koliCount) || 1),
      weightKg: weightKg.trim(),
      destinationFlight: destinationFlight.trim(),
      scheduledOutDate: scheduledOutDate || todayIsoDate(),
      notes: notes.trim(),
      status,
      rejectReason: finalReject,
      photos,
    });
  };

  const checklistStats = getChecklistStats(items);

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-drag-handle" aria-hidden="true" />
        <div className="modal-header">
          <div className="modal-title-wrap">
            <Package size={20} color="var(--purple-main)" />
            <h3>{initialBox ? 'Edit Data Barang' : 'Catat Barang Baru'}</h3>
          </div>
          <button className="icon-btn-soft" onClick={onClose} aria-label="Tutup">
            <X size={20} />
          </button>
        </div>

        <form className="modal-form-wrap" onSubmit={handleSubmit}>
          <div className="modal-body">
          {/* Quick Paste from WhatsApp (AI + Offline) */}
          <div className="wa-paste-card">
            <button
              type="button"
              className="wa-paste-toggle"
              onClick={() => setShowWaPaste((s) => !s)}
            >
              <span className="wa-paste-toggle-left">
                <ClipboardPaste size={17} />
                <span>Input Otomatis AI / Tempel Chat WA</span>
              </span>
              <span className={`byok-pill ${byokReady ? 'on' : 'off'}`}>
                <Bot size={12} /> {byokReady ? 'AI Aktif' : 'AI Off'}
              </span>
            </button>
            {showWaPaste && (
              <div className="wa-paste-body">
                <textarea
                  rows={4}
                  value={waRawText}
                  onChange={(e) => setWaRawText(e.target.value)}
                  placeholder={`Tempel chat WA / daftar jastip di sini...\nContoh:\n*JASTIP NAWANGSARI*\n1. Uniqlo 1 paket\n2. Makaroni Ngehe 2 pcs\n3. PETKIT (3 barang)`}
                />
                <div className="wa-paste-actions">
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={() => {
                      setWaRawText('');
                      setParseError('');
                      setParseFeedback('');
                    }}
                  >
                    Bersihkan
                  </button>
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={handleParseWaOffline}
                    disabled={aiParsing || !waRawText.trim()}
                  >
                    Isi Offline
                  </button>
                  <button
                    type="button"
                    className="btn-ai-sm"
                    onClick={() => handleParseWaAi()}
                    disabled={aiParsing || !waRawText.trim()}
                  >
                    {aiParsing ? (
                      <>
                        <Loader2 size={14} className="spin" /> Menyusun AI...
                      </>
                    ) : (
                      <>
                        <Sparkles size={14} /> Susun Pakai AI
                      </>
                    )}
                  </button>
                </div>
                {parseFeedback && <p className="feedback-ok">{parseFeedback}</p>}
                {parseError && (
                  <div className="parse-err-box">
                    <span>{parseError}</span>
                    {!byokReady && onOpenSettings && (
                      <button
                        type="button"
                        className="link-btn-sm"
                        onClick={() => {
                          onClose();
                          onOpenSettings();
                        }}
                      >
                        Buka Pengaturan AI →
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {formError && <div className="form-error">{formError}</div>}

          <div className="form-grid-2">
            <label className="field">
              <span>Kode Boks</span>
              <input
                type="text"
                value={boxCode}
                onChange={(e) => setBoxCode(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Alur / Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as BoxStatus)}
              >
                <option value="masuk">📦 Alur Masuk</option>
                <option value="keluar_hari_ini">✈️ Keluar Hari Ini</option>
                <option value="tidak_bisa_dikirim">⚠️ Tidak Bisa Dikirim</option>
              </select>
            </label>
          </div>

          <div className="form-grid-2">
            <label className="field">
              <span>Nama Pengirim *</span>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Misal: Kak Rina"
                required
              />
            </label>
            <label className="field">
              <span>No. WA / HP</span>
              <input
                type="tel"
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
              />
            </label>
          </div>

          <label className="field">
            <span>Rincian Barang *</span>
            <textarea
              rows={3}
              value={itemsDescription}
              onChange={(e) => setItemsDescription(e.target.value)}
              placeholder="Contoh: 1. Uniqlo 1 paket&#10;2. Makaroni Ngehe 2 pcs"
              required={items.length === 0}
            />
          </label>

          {/* Structured Checklist Builder */}
          <div className="checklist-editor-card">
            <div className="checklist-editor-head">
              <div className="checklist-editor-title">
                <ListChecks size={16} color="var(--purple-main)" />
                <strong>Daftar Ceklis Barang ({items.length})</strong>
              </div>
              <div className="checklist-editor-tools">
                {itemsDescription.trim() && (
                  <button
                    type="button"
                    className="mini-chip-btn"
                    onClick={handleConvertDescToChecklist}
                    title="Pecah teks Rincian Barang menjadi baris ceklis"
                  >
                    Pecah Teks
                  </button>
                )}
                {byokReady && itemsDescription.trim() && (
                  <button
                    type="button"
                    className="mini-chip-btn ai"
                    onClick={() => handleParseWaAi(itemsDescription)}
                    disabled={aiParsing}
                  >
                    <Sparkles size={11} /> AI
                  </button>
                )}
                <button
                  type="button"
                  className="mini-chip-btn primary"
                  onClick={handleAddChecklistItem}
                >
                  <Plus size={12} /> Item
                </button>
              </div>
            </div>

            {items.length === 0 ? (
              <p className="muted-text" style={{ margin: 0, fontSize: 12 }}>
                Gunakan <b>Susun Pakai AI</b>, <b>Pecah Teks</b>, atau <b>+ Item</b> agar tiap barang bisa diceklis ✅ (Ada) / ❌ (Tidak ada / tidak bisa dikirim).
              </p>
            ) : (
              <>
                <div className="checklist-stats-bar compact">
                  <span className="stat-badge ok">
                    <CheckCircle2 size={12} /> {checklistStats.available} Ada
                  </span>
                  <span className="stat-badge bad">
                    <XCircle size={12} /> {checklistStats.unavailable} X
                  </span>
                  <span className="stat-badge wait">
                    <Circle size={12} /> {checklistStats.pending} Belum
                  </span>
                </div>
                <div className="checklist-form-list">
                  {items.map((it, idx) => (
                    <div
                      key={it.id}
                      className={`checklist-form-row status-${it.status}`}
                    >
                      <span className="checklist-num">{idx + 1}.</span>
                      <div className="checklist-form-inputs">
                        <input
                          type="text"
                          value={it.name}
                          onChange={(e) =>
                            handleUpdateChecklistItem(it.id, { name: e.target.value })
                          }
                          placeholder="Nama barang..."
                        />
                        {(it.qty || it.note) && (
                          <div className="checklist-submeta">
                            {it.qty && <span className="qty-chip">{it.qty}</span>}
                            {it.note && <span className="note-chip">{it.note}</span>}
                          </div>
                        )}
                      </div>
                      <div className="checklist-toggle-pair">
                        <button
                          type="button"
                          className={`chk-btn ok ${it.status === 'available' ? 'active' : ''}`}
                          onClick={() => handleToggleChecklistStatus(it.id, 'available')}
                          title="Barang Ada"
                        >
                          <Check size={14} />
                        </button>
                        <button
                          type="button"
                          className={`chk-btn bad ${it.status === 'unavailable' ? 'active' : ''}`}
                          onClick={() => handleToggleChecklistStatus(it.id, 'unavailable')}
                          title="Tidak Ada / Tidak Bisa Dikirim"
                        >
                          <X size={14} />
                        </button>
                        <button
                          type="button"
                          className="chk-btn del"
                          onClick={() => handleRemoveChecklistItem(it.id)}
                          title="Hapus baris"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="form-grid-2">
            <label className="field">
              <span>Jumlah Koli / Boks</span>
              <input
                type="number"
                min={1}
                value={koliCount}
                onChange={(e) => setKoliCount(Math.max(1, Number(e.target.value) || 1))}
              />
            </label>
            <label className="field">
              <span>Berat (Kg) — Opsional</span>
              <input
                type="text"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                placeholder="Misal: 12.5"
              />
            </label>
          </div>

          <div className="form-grid-2">
            <label className="field">
              <span>Tujuan / Jadwal Flight</span>
              <input
                type="text"
                value={destinationFlight}
                onChange={(e) => setDestinationFlight(e.target.value)}
                placeholder="Misal: CGK / GA-402 14:30"
              />
            </label>
            <label className="field">
              <span>Tanggal Keluar</span>
              <input
                type="date"
                value={scheduledOutDate}
                onChange={(e) => setScheduledOutDate(e.target.value)}
              />
            </label>
          </div>

          {status === 'tidak_bisa_dikirim' && (
            <div className="reject-box">
              <label className="field">
                <span>Alasan Tidak Bisa Dikirim</span>
                <select
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                >
                  {REJECT_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              {rejectReason === 'Lainnya' && (
                <label className="field">
                  <span>Tulis Alasan Spesifik</span>
                  <input
                    type="text"
                    value={customReject}
                    onChange={(e) => setCustomReject(e.target.value)}
                    placeholder="Jelaskan kendala barang..."
                  />
                </label>
              )}
            </div>
          )}

          <label className="field">
            <span>Catatan Khusus (Opsional)</span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Misal: Fragile, kardus dibuang biar ga berat"
            />
          </label>

          {/* Optional Photo Section */}
          <div className="photo-upload-card">
            <div className="photo-upload-head">
              <div className="photo-upload-title">
                <Camera size={16} color="var(--pink-main)" />
                <strong>Foto Boks / Barang</strong>
                <span className="optional-chip">Opsional</span>
              </div>
              <div className="photo-kind-tabs">
                <button
                  type="button"
                  className={photoKind === 'boks' ? 'active' : ''}
                  onClick={() => setPhotoKind('boks')}
                >
                  Foto Boks
                </button>
                <button
                  type="button"
                  className={photoKind === 'barang' ? 'active' : ''}
                  onClick={() => setPhotoKind('barang')}
                >
                  Foto Barang
                </button>
              </div>
            </div>

            <div className="photo-btn-row">
              <label className="photo-action-btn">
                <Camera size={16} />
                <span>{uploadingPhoto ? 'Memproses...' : 'Ambil Foto'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoChange}
                  hidden
                />
              </label>
              <label className="photo-action-btn secondary">
                <ImageIcon size={16} />
                <span>Pilih Galeri</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoChange}
                  hidden
                />
              </label>
            </div>

            {photos.length > 0 && (
              <div className="photo-thumb-grid">
                {photos.map((p) => (
                  <div key={p.id} className="photo-thumb-item">
                    <img src={p.dataUrl} alt={p.caption} />
                    <span className="photo-thumb-tag">{p.caption}</span>
                    <button
                      type="button"
                      className="photo-remove-btn"
                      onClick={() => removePhoto(p.id)}
                      aria-label="Hapus foto"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          </div>

          <div className="modal-sticky-footer">
            <button type="button" className="btn-ghost" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="btn-primary">
              <Save size={17} />
              <span>{initialBox ? 'Simpan Perubahan' : 'Simpan Data'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
