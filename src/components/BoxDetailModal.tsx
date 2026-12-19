import React, { useState } from 'react';
import {
  X,
  Camera,
  Image as ImageIcon,
  CheckCircle2,
  Send,
  Share2,
  Edit3,
  Archive,
  Clock,
  ShieldAlert,
  PlaneTakeoff,
  Package,
  Copy,
  RotateCcw,
} from 'lucide-react';
import {
  BoxRecord,
  PhotoItem,
  REJECT_REASONS,
  STATUS_LABELS,
} from '../types/widut';
import {
  buildWhatsAppSingleReport,
  compressImageFile,
  formatDateShort,
  formatDateTime,
  openWhatsAppDirect,
  shareReportNativeOrFallback,
  uid,
} from '../utils/helpers';

interface BoxDetailModalProps {
  box: BoxRecord;
  operatorName: string;
  defaultWaNumber: string;
  onClose: () => void;
  onEdit: (box: BoxRecord) => void;
  onMoveToOutToday: (box: BoxRecord) => void;
  onMarkRejected: (box: BoxRecord, reason: string) => void;
  onCompleteHandover: (
    box: BoxRecord,
    recipient: string,
    notes: string,
    extraPhotos: PhotoItem[]
  ) => void;
  onToggleArchive: (box: BoxRecord) => void;
  onLogExport: (box: BoxRecord, channel: string) => void;
}

export const BoxDetailModal: React.FC<BoxDetailModalProps> = ({
  box,
  operatorName,
  defaultWaNumber,
  onClose,
  onEdit,
  onMoveToOutToday,
  onMarkRejected,
  onCompleteHandover,
  onToggleArchive,
  onLogExport,
}) => {
  const [showHandoverForm, setShowHandoverForm] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [handoverPhotos, setHandoverPhotos] = useState<PhotoItem[]>([]);
  const [uploading, setUploading] = useState(false);

  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectReason, setRejectReason] = useState(REJECT_REASONS[0]);
  const [customReject, setCustomReject] = useState('');

  const [zoomPhoto, setZoomPhoto] = useState<PhotoItem | null>(null);
  const [toast, setToast] = useState('');

  const showTempToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const handleHandoverPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const added: PhotoItem[] = [];
      for (const file of Array.from(files)) {
        const { dataUrl, sizeKb } = await compressImageFile(file);
        added.push({
          id: uid('img'),
          dataUrl,
          kind: 'serah_terima',
          caption: 'Bukti Serah Terima',
          timestamp: new Date().toISOString(),
          operator: operatorName,
          sizeKb,
        });
      }
      setHandoverPhotos((prev) => [...prev, ...added]);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSendWa = () => {
    const text = buildWhatsAppSingleReport(box, operatorName);
    openWhatsAppDirect(text, defaultWaNumber);
    onLogExport(box, 'WhatsApp (wa.me)');
    showTempToast('Membuka WhatsApp dengan laporan siap kirim 💜');
  };

  const handleShare = async () => {
    const text = buildWhatsAppSingleReport(box, operatorName);
    const res = await shareReportNativeOrFallback(`Laporan Widut ${box.boxCode}`, text);
    onLogExport(box, res === 'shared' ? 'Bagikan Sistem' : 'Salin Teks');
    showTempToast(
      res === 'shared'
        ? 'Menu bagikan dibuka ✨'
        : 'Laporan disalin ke clipboard! Tinggal tempel di WA 📋'
    );
  };

  const handleCopy = async () => {
    const text = buildWhatsAppSingleReport(box, operatorName);
    try {
      await navigator.clipboard.writeText(text);
      onLogExport(box, 'Salin Teks WA');
      showTempToast('Teks laporan tersalin 📋');
    } catch {
      showTempToast('Gagal menyalin teks');
    }
  };

  const isCompleted = box.status === 'terkirim';

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-sheet modal-detail">
        <div className="modal-header">
          <div className="modal-title-wrap">
            <Package size={20} color="#7C3AED" />
            <div>
              <h3>{box.boxCode}</h3>
              <span className={`status-pill status-${box.status}`}>
                {STATUS_LABELS[box.status]}
              </span>
            </div>
          </div>
          <button className="icon-btn-soft" onClick={onClose} aria-label="Tutup">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {toast && <div className="inline-toast">{toast}</div>}

          {/* Core Info */}
          <div className="detail-card">
            <div className="detail-row">
              <span>Pengirim</span>
              <strong>{box.senderName}</strong>
            </div>
            {box.senderPhone && (
              <div className="detail-row">
                <span>No. WA / HP</span>
                <strong>{box.senderPhone}</strong>
              </div>
            )}
            <div className="detail-row">
              <span>Jumlah & Berat</span>
              <strong>
                {box.koliCount} Koli {box.weightKg ? `• ${box.weightKg} kg` : ''}
              </strong>
            </div>
            <div className="detail-row">
              <span>Tujuan / Flight</span>
              <strong>{box.destinationFlight || '-'}</strong>
            </div>
            <div className="detail-row">
              <span>Jadwal Keluar</span>
              <strong>{formatDateShort(box.scheduledOutDate)}</strong>
            </div>
            <div className="detail-block">
              <span>Rincian Barang</span>
              <p>{box.itemsDescription}</p>
            </div>
            {box.notes && (
              <div className="detail-block">
                <span>Catatan</span>
                <p>{box.notes}</p>
              </div>
            )}
            {box.status === 'tidak_bisa_dikirim' && box.rejectReason && (
              <div className="detail-alert">
                <ShieldAlert size={16} />
                <div>
                  <strong>Alasan Tidak Bisa Dikirim:</strong>
                  <p>{box.rejectReason}</p>
                </div>
              </div>
            )}
            {isCompleted && (
              <div className="detail-success">
                <CheckCircle2 size={16} />
                <div>
                  <strong>Serah Terima Selesai (Arsip Terkunci)</strong>
                  <p>
                    Penerima/Kurir: <b>{box.handoverRecipient || '-'}</b> •{' '}
                    {box.handoverAt ? formatDateTime(box.handoverAt) : '-'}
                  </p>
                  {box.handoverNotes && <p>Catatan: {box.handoverNotes}</p>}
                </div>
              </div>
            )}
          </div>

          {/* Photo Gallery */}
          <div className="detail-section">
            <h4>📷 Dokumentasi Foto ({box.photos.length})</h4>
            {box.photos.length === 0 ? (
              <p className="muted-text">
                Belum ada foto dilampirkan (opsional).
              </p>
            ) : (
              <div className="photo-thumb-grid">
                {box.photos.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="photo-thumb-item clickable"
                    onClick={() => setZoomPhoto(p)}
                  >
                    <img src={p.dataUrl} alt={p.caption} />
                    <span className="photo-thumb-tag">{p.caption}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* WhatsApp & Export Actions */}
          <div className="detail-section">
            <h4>💬 Kirim Laporan ke WhatsApp</h4>
            <div className="action-row-wrap">
              <button className="btn-wa" onClick={handleSendWa}>
                <Send size={16} /> Kirim ke WA
              </button>
              <button className="btn-secondary" onClick={handleShare}>
                <Share2 size={16} /> Bagikan
              </button>
              <button className="btn-secondary" onClick={handleCopy}>
                <Copy size={16} /> Salin
              </button>
            </div>
          </div>

          {/* Workflow Actions (when not yet completed) */}
          {!isCompleted && !box.isArchived && (
            <div className="detail-section">
              <h4>✨ Aksi Alur Barang</h4>
              <div className="action-row-wrap">
                {box.status !== 'keluar_hari_ini' && (
                  <button
                    className="btn-pink"
                    onClick={() => onMoveToOutToday(box)}
                  >
                    <PlaneTakeoff size={16} /> Jadwalkan Keluar Hari Ini
                  </button>
                )}
                <button
                  className="btn-primary"
                  onClick={() => {
                    setShowHandoverForm((v) => !v);
                    setShowRejectForm(false);
                  }}
                >
                  <CheckCircle2 size={16} /> Selesaikan Serah Terima
                </button>
                {box.status !== 'tidak_bisa_dikirim' && (
                  <button
                    className="btn-danger-soft"
                    onClick={() => {
                      setShowRejectForm((v) => !v);
                      setShowHandoverForm(false);
                    }}
                  >
                    <ShieldAlert size={16} /> Tidak Bisa Dikirim
                  </button>
                )}
              </div>

              {/* Optional-photo Handover Form */}
              {showHandoverForm && (
                <div className="subform-card">
                  <h5>✅ Konfirmasi Serah Terima (Foto Opsional)</h5>
                  <label className="field">
                    <span>Nama Penerima / Kurir Bandara</span>
                    <input
                      type="text"
                      value={recipient}
                      onChange={(e) => setRecipient(e.target.value)}
                      placeholder="Misal: Mas Budi (Kurir)"
                    />
                  </label>
                  <label className="field">
                    <span>Catatan Kondisi Akhir (Opsional)</span>
                    <input
                      type="text"
                      value={handoverNotes}
                      onChange={(e) => setHandoverNotes(e.target.value)}
                      placeholder="Misal: Segel aman, boks rapi"
                    />
                  </label>
                  <div className="photo-btn-row">
                    <label className="photo-action-btn">
                      <Camera size={15} />
                      <span>
                        {uploading ? 'Memproses...' : 'Foto Bukti (Opsional)'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleHandoverPhoto}
                        hidden
                      />
                    </label>
                    <label className="photo-action-btn secondary">
                      <ImageIcon size={15} />
                      <span>Galeri</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleHandoverPhoto}
                        hidden
                      />
                    </label>
                  </div>
                  {handoverPhotos.length > 0 && (
                    <div className="photo-thumb-grid">
                      {handoverPhotos.map((p) => (
                        <div key={p.id} className="photo-thumb-item">
                          <img src={p.dataUrl} alt={p.caption} />
                          <span className="photo-thumb-tag">{p.caption}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="hint-text">
                    💡 Tombol selesai selalu aktif — Anda tetap bisa menyelesaikan serah terima meskipun tanpa mengunggah foto.
                  </p>
                  <button
                    className="btn-primary full"
                    onClick={() => {
                      onCompleteHandover(
                        box,
                        recipient.trim() || 'Penerima / Kurir',
                        handoverNotes.trim(),
                        handoverPhotos
                      );
                      setShowHandoverForm(false);
                    }}
                  >
                    <CheckCircle2 size={17} /> Konfirmasi Selesai & Terkirim
                  </button>
                </div>
              )}

              {/* Reject Form */}
              {showRejectForm && (
                <div className="subform-card danger">
                  <h5>⚠️ Tandai Tidak Bisa Dikirim</h5>
                  <label className="field">
                    <span>Pilih Alasan</span>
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
                      <span>Alasan Lainnya</span>
                      <input
                        type="text"
                        value={customReject}
                        onChange={(e) => setCustomReject(e.target.value)}
                        placeholder="Tuliskan alasan..."
                      />
                    </label>
                  )}
                  <button
                    className="btn-danger full"
                    onClick={() => {
                      const finalReason =
                        rejectReason === 'Lainnya'
                          ? customReject.trim() || 'Tidak bisa dikirim'
                          : rejectReason;
                      onMarkRejected(box, finalReason);
                      setShowRejectForm(false);
                    }}
                  >
                    Simpan ke Daftar Tidak Bisa Dikirim
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Edit & Soft-Delete Archive Controls */}
          <div className="detail-section">
            <div className="action-row-wrap">
              {!isCompleted && (
                <button className="btn-secondary" onClick={() => onEdit(box)}>
                  <Edit3 size={15} /> Edit Data
                </button>
              )}
              <button
                className="btn-secondary"
                onClick={() => onToggleArchive(box)}
              >
                {box.isArchived ? (
                  <>
                    <RotateCcw size={15} /> Pulihkan dari Arsip
                  </>
                ) : (
                  <>
                    <Archive size={15} /> Arsipkan (Anti-Hapus)
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Audit Trail */}
          <div className="detail-section">
            <h4>
              <Clock size={16} /> Jejak Audit ({box.auditTrail.length})
            </h4>
            <div className="audit-list">
              {[...box.auditTrail].reverse().map((a) => (
                <div key={a.id} className="audit-item">
                  <div className="audit-dot" />
                  <div className="audit-content">
                    <div className="audit-top">
                      <strong>{a.action}</strong>
                      <span>{formatDateTime(a.timestamp)}</span>
                    </div>
                    <p>{a.detail}</p>
                    <small>Operator: {a.operator}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Photo Lightbox */}
      {zoomPhoto && (
        <div
          className="lightbox-overlay"
          onClick={() => setZoomPhoto(null)}
        >
          <img src={zoomPhoto.dataUrl} alt={zoomPhoto.caption} />
          <div className="lightbox-meta">
            <strong>{zoomPhoto.caption}</strong> • {formatDateTime(zoomPhoto.timestamp)} • {zoomPhoto.sizeKb} KB
          </div>
        </div>
      )}
    </div>
  );
};
