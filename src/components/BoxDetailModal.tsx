import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Camera,
  Image as ImageIcon,
  CheckCircle2,
  XCircle,
  Circle,
  MessageCircle,
  Info,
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
  Check,
  Sparkles,
  ListChecks,
  Loader2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  BoxRecord,
  ByokConfig,
  ChecklistItem,
  ChecklistItemStatus,
  ITEM_UNAVAILABLE_REASONS,
  PhotoItem,
  REJECT_REASONS,
  STATUS_LABELS,
} from '../types/widut';
import {
  buildWhatsAppSingleReport,
  compressImageFile,
  formatDateShort,
  formatDateTime,
  getChecklistStats,
  openWhatsAppDirect,
  parseChecklistFromText,
  shareReportNativeOrFallback,
  uid,
} from '../utils/helpers';
import { isByokActive, parseWidutTextWithByokAi } from '../services/byokAi';

interface BoxDetailModalProps {
  box: BoxRecord;
  operatorName: string;
  defaultWaNumber: string;
  byok: ByokConfig;
  onClose: () => void;
  onEdit: (box: BoxRecord) => void;
  onUpdateChecklist: (
    box: BoxRecord,
    items: ChecklistItem[],
    auditNote?: string
  ) => void;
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
  byok,
  onClose,
  onEdit,
  onUpdateChecklist,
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

  const [checklistFilter, setChecklistFilter] = useState<
    'all' | ChecklistItemStatus
  >('all');
  const [showRawText, setShowRawText] = useState(false);
  const [convertingAi, setConvertingAi] = useState(false);
  const [expandedReasonId, setExpandedReasonId] = useState<string | null>(null);

  const [zoomPhoto, setZoomPhoto] = useState<PhotoItem | null>(null);
  const [toast, setToast] = useState('');

  const showTempToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const isCompleted = box.status === 'terkirim';
  const canEditChecklist = !isCompleted && !box.isArchived;
  const byokReady = isByokActive(byok);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (zoomPhoto) setZoomPhoto(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, zoomPhoto]);

  const checklistItems = box.items || [];
  const stats = useMemo(() => getChecklistStats(checklistItems), [checklistItems]);

  const visibleChecklist = useMemo(() => {
    if (checklistFilter === 'all') return checklistItems;
    return checklistItems.filter((it) => it.status === checklistFilter);
  }, [checklistItems, checklistFilter]);

  const handleToggleItemStatus = (
    itemId: string,
    target: ChecklistItemStatus
  ) => {
    if (!canEditChecklist) return;
    const next = checklistItems.map((it) => {
      if (it.id !== itemId) return it;
      const nextStatus: ChecklistItemStatus =
        it.status === target ? 'pending' : target;
      if (nextStatus === 'unavailable') {
        setExpandedReasonId(itemId);
      } else if (expandedReasonId === itemId) {
        setExpandedReasonId(null);
      }
      return {
        ...it,
        status: nextStatus,
        unavailableReason:
          nextStatus === 'unavailable' ? it.unavailableReason : undefined,
      };
    });
    onUpdateChecklist(box, next);
  };

  const handleSetUnavailableReason = (itemId: string, reason: string) => {
    if (!canEditChecklist) return;
    const next = checklistItems.map((it) =>
      it.id === itemId ? { ...it, unavailableReason: reason } : it
    );
    onUpdateChecklist(box, next);
  };

  const handleMarkAllStatus = (target: ChecklistItemStatus) => {
    if (!canEditChecklist || checklistItems.length === 0) return;
    const next = checklistItems.map((it) => ({
      ...it,
      status: target,
      unavailableReason: target === 'unavailable' ? it.unavailableReason : undefined,
    }));
    const label =
      target === 'available'
        ? 'Semua barang ditandai Ada (✅)'
        : 'Status ceklis barang direset';
    onUpdateChecklist(box, next, label);
    showTempToast(label);
  };

  const handleConvertRawOffline = () => {
    const extracted = parseChecklistFromText(box.itemsDescription);
    if (extracted.length === 0) {
      showTempToast('Tidak ada baris barang yang bisa dipisahkan.');
      return;
    }
    onUpdateChecklist(
      box,
      extracted,
      `Rincian barang diubah menjadi ${extracted.length} item ceklis (Offline)`
    );
    showTempToast(`📋 ${extracted.length} barang siap diceklis!`);
  };

  const handleConvertRawWithAi = async () => {
    if (!byokReady) {
      showTempToast('Aktifkan AI BYOK di menu Pengaturan dulu ya 💜');
      return;
    }
    setConvertingAi(true);
    try {
      const parsed = await parseWidutTextWithByokAi(box.itemsDescription, byok);
      if (parsed.items.length === 0) {
        showTempToast('AI tidak menemukan daftar barang pada teks tersebut.');
        return;
      }
      onUpdateChecklist(
        box,
        parsed.items,
        `AI menyusun ${parsed.items.length} item ceklis dari rincian barang`
      );
      showTempToast(`🤖 AI menyusun ${parsed.items.length} barang siap diceklis!`);
    } catch (err) {
      showTempToast(
        err instanceof Error ? err.message : 'Gagal menyusun dengan AI'
      );
    } finally {
      setConvertingAi(false);
    }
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

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet modal-detail">
        <div className="modal-drag-handle" aria-hidden="true" />
        <div className="modal-header">
          <div className="modal-title-wrap">
            <Package size={20} color="var(--purple-main)" />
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

            {/* Interactive Checklist OR Raw Rincian Barang */}
            {checklistItems.length > 0 ? (
              <div className="detail-checklist-wrap">
                <div className="detail-checklist-head">
                  <div className="detail-checklist-title">
                    <ListChecks size={16} color="var(--purple-main)" />
                    <span>Ceklis Barang ({stats.total})</span>
                  </div>
                  {canEditChecklist && (
                    <div className="detail-checklist-quick">
                      <button
                        type="button"
                        className="mini-chip-btn ok"
                        onClick={() => handleMarkAllStatus('available')}
                      >
                        <Check size={12} /> Semua
                      </button>
                      <button
                        type="button"
                        className="mini-chip-btn"
                        onClick={() => handleMarkAllStatus('pending')}
                      >
                        Reset
                      </button>
                    </div>
                  )}
                </div>

                <div
                  className="chk-progress-track"
                  aria-label={`Progres ceklis: ${stats.available} dari ${stats.total} barang ada`}
                >
                  <div
                    className="chk-progress-ok"
                    style={{
                      width: `${Math.round((stats.available / stats.total) * 100)}%`,
                    }}
                  />
                  <div
                    className="chk-progress-bad"
                    style={{
                      width: `${Math.round((stats.unavailable / stats.total) * 100)}%`,
                    }}
                  />
                </div>

                {/* Live Summary Counters */}
                <div className="checklist-stats-bar">
                  <button
                    type="button"
                    className={`stat-badge all ${checklistFilter === 'all' ? 'selected' : ''}`}
                    onClick={() => setChecklistFilter('all')}
                  >
                    Semua ({stats.total})
                  </button>
                  <button
                    type="button"
                    className={`stat-badge ok ${checklistFilter === 'available' ? 'selected' : ''}`}
                    onClick={() =>
                      setChecklistFilter((f) =>
                        f === 'available' ? 'all' : 'available'
                      )
                    }
                  >
                    <CheckCircle2 size={12} /> Ada ({stats.available})
                  </button>
                  <button
                    type="button"
                    className={`stat-badge bad ${checklistFilter === 'unavailable' ? 'selected' : ''}`}
                    onClick={() =>
                      setChecklistFilter((f) =>
                        f === 'unavailable' ? 'all' : 'unavailable'
                      )
                    }
                  >
                    <XCircle size={12} /> X ({stats.unavailable})
                  </button>
                  {stats.pending > 0 && (
                    <button
                      type="button"
                      className={`stat-badge wait ${checklistFilter === 'pending' ? 'selected' : ''}`}
                      onClick={() =>
                        setChecklistFilter((f) =>
                          f === 'pending' ? 'all' : 'pending'
                        )
                      }
                    >
                      <Circle size={12} /> Belum ({stats.pending})
                    </button>
                  )}
                </div>

                {/* Checklist Rows */}
                <div className="detail-checklist-list">
                  {visibleChecklist.map((it) => {
                    const origIndex = checklistItems.findIndex((x) => x.id === it.id);
                    const isUnavail = it.status === 'unavailable';
                    return (
                      <div
                        key={it.id}
                        className={`detail-chk-item status-${it.status}`}
                      >
                        <div className="detail-chk-main">
                          <span className="detail-chk-num">{origIndex + 1}.</span>
                          <div className="detail-chk-text">
                            <strong className={isUnavail ? 'strike-text' : ''}>
                              {it.name}
                            </strong>
                            {(it.qty || it.note) && (
                              <div className="checklist-submeta">
                                {it.qty && <span className="qty-chip">{it.qty}</span>}
                                {it.note && <span className="note-chip">{it.note}</span>}
                              </div>
                            )}
                            {isUnavail && it.unavailableReason && (
                              <span className="unavail-reason-pill">
                                <XCircle size={11} /> {it.unavailableReason}
                              </span>
                            )}
                          </div>
                          <div className="detail-chk-actions">
                            <button
                              type="button"
                              disabled={!canEditChecklist}
                              className={`chk-btn lg ok ${it.status === 'available' ? 'active' : ''}`}
                              onClick={() => handleToggleItemStatus(it.id, 'available')}
                              aria-label="Barang ada"
                              title="Ada / Siap Kirim"
                            >
                              <Check size={16} />
                            </button>
                            <button
                              type="button"
                              disabled={!canEditChecklist}
                              className={`chk-btn lg bad ${isUnavail ? 'active' : ''}`}
                              onClick={() => handleToggleItemStatus(it.id, 'unavailable')}
                              aria-label="Barang tidak ada atau tidak bisa dikirim"
                              title="Tidak Ada / Tidak Bisa Dikirim"
                            >
                              <X size={16} />
                            </button>
                          </div>
                        </div>

                        {/* Quick reason chips when marked X */}
                        {isUnavail &&
                          canEditChecklist &&
                          (expandedReasonId === it.id || !it.unavailableReason) && (
                            <div className="unavail-reason-picker">
                              <div className="reason-chips-row">
                                {ITEM_UNAVAILABLE_REASONS.map((r) => (
                                  <button
                                    key={r}
                                    type="button"
                                    className={`reason-chip ${it.unavailableReason === r ? 'active' : ''}`}
                                    onClick={() => {
                                      handleSetUnavailableReason(it.id, r);
                                      setExpandedReasonId(null);
                                    }}
                                  >
                                    {r}
                                  </button>
                                ))}
                              </div>
                              <input
                                type="text"
                                className="reason-custom-input"
                                value={it.unavailableReason || ''}
                                onChange={(e) =>
                                  handleSetUnavailableReason(it.id, e.target.value)
                                }
                                placeholder="Atau ketik alasan singkat (opsional)..."
                              />
                            </div>
                          )}
                      </div>
                    );
                  })}
                </div>

                {/* Collapsible raw text reference */}
                {box.itemsDescription && (
                  <button
                    type="button"
                    className="raw-text-toggle"
                    onClick={() => setShowRawText((v) => !v)}
                  >
                    {showRawText ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    <span>{showRawText ? 'Sembunyikan teks asli' : 'Lihat teks rincian asli'}</span>
                  </button>
                )}
                {showRawText && (
                  <p className="raw-text-preview">{box.itemsDescription}</p>
                )}
              </div>
            ) : (
              <div className="detail-block">
                <div className="detail-block-head">
                  <span>Rincian Barang</span>
                  {canEditChecklist && box.itemsDescription.trim() && (
                    <div className="convert-chk-btns">
                      <button
                        type="button"
                        className="mini-chip-btn"
                        onClick={handleConvertRawOffline}
                      >
                        <ListChecks size={12} /> Buat Ceklis
                      </button>
                      <button
                        type="button"
                        className="mini-chip-btn ai"
                        onClick={handleConvertRawWithAi}
                        disabled={convertingAi}
                      >
                        {convertingAi ? (
                          <>
                            <Loader2 size={12} className="spin" /> AI...
                          </>
                        ) : (
                          <>
                            <Sparkles size={12} /> Susun AI
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
                <p>{box.itemsDescription}</p>
              </div>
            )}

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
            <h4>
              <Camera size={16} color="var(--pink-main)" /> Dokumentasi Foto ({box.photos.length})
            </h4>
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
            <h4>
              <MessageCircle size={16} color="#16a34a" /> Kirim Laporan ke WhatsApp
            </h4>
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
              <h4>
                <Sparkles size={16} color="var(--purple-main)" /> Aksi Alur Barang
              </h4>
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
                  <h5>
                    <CheckCircle2 size={15} color="var(--success)" /> Konfirmasi Serah Terima (Foto Opsional)
                  </h5>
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
                    <Info size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>
                      Tombol selesai selalu aktif — Anda tetap bisa menyelesaikan serah terima meskipun tanpa mengunggah foto.
                    </span>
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
                  <h5>
                    <ShieldAlert size={15} color="var(--danger)" /> Tandai Tidak Bisa Dikirim
                  </h5>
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
