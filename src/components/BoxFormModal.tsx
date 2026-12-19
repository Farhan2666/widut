import React, { useState } from 'react';
import {
  X,
  Camera,
  Image as ImageIcon,
  ClipboardPaste,
  Sparkles,
  Trash2,
  Save,
  Package,
} from 'lucide-react';
import {
  BoxRecord,
  BoxStatus,
  PhotoItem,
  PhotoKind,
  REJECT_REASONS,
} from '../types/widut';
import {
  compressImageFile,
  parseWhatsAppText,
  todayIsoDate,
  uid,
} from '../utils/helpers';

interface BoxFormModalProps {
  initialBox?: BoxRecord | null;
  defaultStatus?: BoxStatus;
  suggestedCode: string;
  operatorName: string;
  onSave: (data: {
    boxCode: string;
    senderName: string;
    senderPhone: string;
    itemsDescription: string;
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
  onSave,
  onClose,
}) => {
  const [boxCode, setBoxCode] = useState(initialBox?.boxCode || suggestedCode);
  const [senderName, setSenderName] = useState(initialBox?.senderName || '');
  const [senderPhone, setSenderPhone] = useState(initialBox?.senderPhone || '');
  const [itemsDescription, setItemsDescription] = useState(
    initialBox?.itemsDescription || ''
  );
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

  const [showWaPaste, setShowWaPaste] = useState(false);
  const [waRawText, setWaRawText] = useState('');
  const [parseFeedback, setParseFeedback] = useState('');
  const [formError, setFormError] = useState('');

  const handleParseWa = () => {
    if (!waRawText.trim()) return;
    const parsed = parseWhatsAppText(waRawText);
    if (parsed.senderName) setSenderName(parsed.senderName);
    if (parsed.senderPhone) setSenderPhone(parsed.senderPhone);
    if (parsed.itemsDescription) setItemsDescription(parsed.itemsDescription);
    if (parsed.koliCount) setKoliCount(parsed.koliCount);
    if (parsed.weightKg) setWeightKg(parsed.weightKg);
    if (parsed.destinationFlight) setDestinationFlight(parsed.destinationFlight);
    if (parsed.notes) setNotes(parsed.notes);
    setParseFeedback('✨ Data dari WhatsApp berhasil diisikan otomatis! Cek kembali ya.');
    setTimeout(() => setParseFeedback(''), 4000);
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
    if (!senderName.trim()) {
      setFormError('Nama pengirim wajib diisi ya 💜');
      return;
    }
    if (!itemsDescription.trim()) {
      setFormError('Rincian barang wajib diisi ya 💜');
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
      itemsDescription: itemsDescription.trim(),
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

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-sheet">
        <div className="modal-header">
          <div className="modal-title-wrap">
            <Package size={20} color="#7C3AED" />
            <h3>{initialBox ? 'Edit Data Barang' : 'Catat Barang Baru'}</h3>
          </div>
          <button className="icon-btn-soft" onClick={onClose} aria-label="Tutup">
            <X size={20} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          {/* Quick Paste from WhatsApp */}
          {!initialBox && (
            <div className="wa-paste-card">
              <button
                type="button"
                className="wa-paste-toggle"
                onClick={() => setShowWaPaste((s) => !s)}
              >
                <ClipboardPaste size={17} />
                <span>Tempel Data dari Pesan WhatsApp (Input Cepat)</span>
                <Sparkles size={15} />
              </button>
              {showWaPaste && (
                <div className="wa-paste-body">
                  <textarea
                    rows={4}
                    value={waRawText}
                    onChange={(e) => setWaRawText(e.target.value)}
                    placeholder={`Contoh:\nNama: Sinta Dewi\nHP: 081234567890\nBarang: Baju & oleh-oleh 2 dus\nKoli: 2\nTujuan: CGK - GA 123\nCatatan: Jangan dibanting`}
                  />
                  <div className="wa-paste-actions">
                    <button
                      type="button"
                      className="btn-secondary-sm"
                      onClick={() => setWaRawText('')}
                    >
                      Bersihkan
                    </button>
                    <button
                      type="button"
                      className="btn-primary-sm"
                      onClick={handleParseWa}
                    >
                      <Sparkles size={14} /> Isi Otomatis
                    </button>
                  </div>
                  {parseFeedback && <p className="feedback-ok">{parseFeedback}</p>}
                </div>
              )}
            </div>
          )}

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
              placeholder="Contoh: 1 koper pakaian, 1 boks makanan kering, kosmetik"
              required
            />
          </label>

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
              placeholder="Misal: Fragile, titip ke mas kurir jam 2"
            />
          </label>

          {/* Optional Photo Section */}
          <div className="photo-upload-card">
            <div className="photo-upload-head">
              <div>
                <strong>📷 Foto Boks / Barang</strong>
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

          <div className="modal-footer">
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
