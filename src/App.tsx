import React, { useEffect, useMemo, useState } from 'react';
import {
  Menu,
  Plus,
  Search,
  Send,
  Camera,
  Package,
  PlaneTakeoff,
  ShieldAlert,
  Archive,
  Download,
  Upload,
  Sparkles,
  Heart,
  FileSpreadsheet,
  UserCheck,
  Bot,
  Trash2,
  Check,
  Palette,
  Calendar,
  CheckCircle2,
  XCircle,
  ChevronRight,
  X,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import {
  AppSettings,
  AppTheme,
  BYOK_PROVIDERS,
  BoxRecord,
  BoxStatus,
  ByokProvider,
  ChecklistItem,
  DEFAULT_BYOK,
  NavSection,
  PhotoItem,
  STATUS_LABELS,
  THEME_OPTIONS,
} from './types/widut';
import {
  loadAllBoxes,
  loadSettings,
  saveBoxRecord,
  saveManyBoxes,
  saveSettings,
} from './services/storage';
import { isByokActive } from './services/byokAi';
import {
  buildWhatsAppBatchReport,
  createAudit,
  exportBoxesToCsv,
  formatDateShort,
  generateBoxCode,
  getChecklistStats,
  openWhatsAppDirect,
  todayIsoDate,
  uid,
} from './utils/helpers';
import { SideDrawer } from './components/SideDrawer';
import { BoxFormModal } from './components/BoxFormModal';
import { BoxDetailModal } from './components/BoxDetailModal';
import { WidutLogo } from './components/WidutLogo';

const SECTION_META: Record<
  NavSection,
  { title: string; subtitle: string; emptyHint: string }
> = {
  masuk: {
    title: 'Alur Masuk',
    subtitle: 'Daftar barang & boks baru masuk',
    emptyHint: 'Belum ada data barang masuk. Tekan tombol + untuk mencatat cepat!',
  },
  keluar: {
    title: 'Alur Keluar Hari Ini',
    subtitle: 'Barang siap kirim & serah terima',
    emptyHint: 'Belum ada barang terjadwal keluar hari ini.',
  },
  ditolak: {
    title: 'Tidak Bisa Dikirim',
    subtitle: 'Daftar barang ditolak / dilarang / kendala',
    emptyHint: 'Aman! Tidak ada barang bermasalah saat ini 💜',
  },
  arsip: {
    title: 'Riwayat & Arsip',
    subtitle: 'Data terkirim & arsip anti-hapus',
    emptyHint: 'Riwayat serah terima dan arsip akan tampil di sini.',
  },
  pengaturan: {
    title: 'Pengaturan & Backup',
    subtitle: 'Identitas operator, AI BYOK & cadangan data lokal',
    emptyHint: '',
  },
};

export const App: React.FC = () => {
  const [boxes, setBoxes] = useState<BoxRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    operatorName: 'Widiya',
    defaultWaNumber: '',
    theme: 'widut_purple',
    byok: { ...DEFAULT_BYOK },
  });
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<NavSection>('masuk');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingBox, setEditingBox] = useState<BoxRecord | null>(null);
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);
  const [globalToast, setGlobalToast] = useState('');

  const notify = (msg: string) => {
    setGlobalToast(msg);
    setTimeout(() => setGlobalToast(''), 3000);
  };

  useEffect(() => {
    const activeTheme = settings.theme || 'widut_purple';
    document.documentElement.setAttribute('data-theme', activeTheme);
    const metaOpt =
      THEME_OPTIONS.find((t) => t.id === activeTheme) || THEME_OPTIONS[1];
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', metaOpt.statusBarColor);
    }
    if (Capacitor.isNativePlatform()) {
      StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
      StatusBar.setBackgroundColor({ color: metaOpt.statusBarColor }).catch(
        () => {}
      );
    }
  }, [settings.theme]);

  useEffect(() => {
    (async () => {
      const [loadedBoxes, loadedSettings] = await Promise.all([
        loadAllBoxes(),
        loadSettings(),
      ]);
      setBoxes(loadedBoxes);
      setSettings(loadedSettings);
      setLoading(false);
    })();
  }, []);

  const today = todayIsoDate();

  const counts = useMemo(() => {
    let masuk = 0;
    let keluar = 0;
    let ditolak = 0;
    let arsip = 0;
    for (const b of boxes) {
      if (b.isArchived || b.status === 'terkirim') {
        arsip++;
      } else if (b.status === 'tidak_bisa_dikirim') {
        ditolak++;
      } else if (b.status === 'keluar_hari_ini' || (b.scheduledOutDate === today && b.status === 'masuk')) {
        if (b.status === 'keluar_hari_ini') keluar++;
        else masuk++;
      } else {
        masuk++;
      }
    }
    return { masuk, keluar, ditolak, arsip };
  }, [boxes, today]);

  const filteredBoxes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return boxes.filter((b) => {
      if (activeSection === 'masuk') {
        if (b.isArchived || b.status !== 'masuk') return false;
      } else if (activeSection === 'keluar') {
        if (b.isArchived || b.status !== 'keluar_hari_ini') return false;
      } else if (activeSection === 'ditolak') {
        if (b.isArchived || b.status !== 'tidak_bisa_dikirim') return false;
      } else if (activeSection === 'arsip') {
        if (!b.isArchived && b.status !== 'terkirim') return false;
      } else {
        return false;
      }

      if (!q) return true;
      const inChecklist = (b.items || []).some((it) =>
        it.name.toLowerCase().includes(q)
      );
      return (
        b.boxCode.toLowerCase().includes(q) ||
        b.senderName.toLowerCase().includes(q) ||
        b.itemsDescription.toLowerCase().includes(q) ||
        inChecklist ||
        b.destinationFlight.toLowerCase().includes(q) ||
        (b.rejectReason || '').toLowerCase().includes(q)
      );
    });
  }, [boxes, activeSection, searchQuery]);

  const selectedBox = useMemo(
    () => boxes.find((b) => b.id === selectedBoxId) || null,
    [boxes, selectedBoxId]
  );

  const persistBox = async (updated: BoxRecord) => {
    await saveBoxRecord(updated);
    setBoxes((prev) => {
      const idx = prev.findIndex((x) => x.id === updated.id);
      const next = idx >= 0 ? [...prev] : [updated, ...prev];
      if (idx >= 0) next[idx] = updated;
      next.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return next;
    });
  };

  const handleSaveForm = async (data: {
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
  }) => {
    const now = new Date().toISOString();
    if (editingBox) {
      const changes: string[] = [];
      if (editingBox.status !== data.status) {
        changes.push(`Status: ${STATUS_LABELS[editingBox.status]} → ${STATUS_LABELS[data.status]}`);
      }
      if (editingBox.koliCount !== data.koliCount) {
        changes.push(`Koli: ${editingBox.koliCount} → ${data.koliCount}`);
      }
      if (editingBox.itemsDescription !== data.itemsDescription) {
        changes.push('Rincian barang diperbarui');
      }
      if ((editingBox.items?.length || 0) !== data.items.length) {
        changes.push(`Ceklis: ${data.items.length} item`);
      }
      if (editingBox.photos.length !== data.photos.length) {
        changes.push(`Foto: ${editingBox.photos.length} → ${data.photos.length}`);
      }

      const updated: BoxRecord = {
        ...editingBox,
        ...data,
        updatedAt: now,
        auditTrail: [
          ...editingBox.auditTrail,
          createAudit(
            settings.operatorName,
            'Pembaruan Data',
            changes.length > 0 ? changes.join('; ') : 'Detail boks diperbarui'
          ),
        ],
      };
      await persistBox(updated);
      notify(`Data ${updated.boxCode} diperbarui 💜`);
    } else {
      const checklistNote =
        data.items.length > 0 ? `, ${data.items.length} item ceklis` : '';
      const created: BoxRecord = {
        id: uid('box'),
        ...data,
        createdAt: now,
        updatedAt: now,
        isArchived: false,
        auditTrail: [
          createAudit(
            settings.operatorName,
            'Barang Dicatat',
            `Masuk ke "${STATUS_LABELS[data.status]}" (${data.koliCount} koli, ${data.photos.length} foto${checklistNote})`
          ),
        ],
      };
      await persistBox(created);
      notify(`Boks ${created.boxCode} tersimpan! ✨`);
    }
    setFormOpen(false);
    setEditingBox(null);
  };

  const handleUpdateChecklist = async (
    box: BoxRecord,
    items: ChecklistItem[],
    auditNote?: string
  ) => {
    const now = new Date().toISOString();
    const updated: BoxRecord = {
      ...box,
      items,
      updatedAt: now,
      auditTrail: auditNote
        ? [
            ...box.auditTrail,
            createAudit(settings.operatorName, 'Ceklis Barang', auditNote),
          ]
        : box.auditTrail,
    };
    await persistBox(updated);
  };

  const handleMoveToOutToday = async (box: BoxRecord) => {
    const now = new Date().toISOString();
    const updated: BoxRecord = {
      ...box,
      status: 'keluar_hari_ini',
      scheduledOutDate: todayIsoDate(),
      updatedAt: now,
      auditTrail: [
        ...box.auditTrail,
        createAudit(
          settings.operatorName,
          'Dijadwalkan Keluar Hari Ini',
          `Dipindahkan dari ${STATUS_LABELS[box.status]} ke Alur Keluar Hari Ini`
        ),
      ],
    };
    await persistBox(updated);
    notify(`${box.boxCode} dipindahkan ke Alur Keluar Hari Ini ✈️`);
  };

  const handleMarkRejected = async (box: BoxRecord, reason: string) => {
    const now = new Date().toISOString();
    const updated: BoxRecord = {
      ...box,
      status: 'tidak_bisa_dikirim',
      rejectReason: reason,
      updatedAt: now,
      auditTrail: [
        ...box.auditTrail,
        createAudit(
          settings.operatorName,
          'Ditandai Tidak Bisa Dikirim',
          `Alasan: ${reason}`
        ),
      ],
    };
    await persistBox(updated);
    notify(`${box.boxCode} ditandai Tidak Bisa Dikirim ⚠️`);
  };

  const handleCompleteHandover = async (
    box: BoxRecord,
    recipient: string,
    notes: string,
    extraPhotos: PhotoItem[]
  ) => {
    const now = new Date().toISOString();
    const allPhotos = [...box.photos, ...extraPhotos];
    const photoNote =
      extraPhotos.length > 0
        ? `dengan ${extraPhotos.length} foto bukti baru`
        : 'tanpa lampiran foto tambahan (opsional)';
    const updated: BoxRecord = {
      ...box,
      status: 'terkirim',
      photos: allPhotos,
      handoverRecipient: recipient,
      handoverAt: now,
      handoverNotes: notes,
      updatedAt: now,
      auditTrail: [
        ...box.auditTrail,
        createAudit(
          settings.operatorName,
          'Serah Terima Selesai',
          `Diterima oleh ${recipient} (${photoNote}). Data dikunci ke Riwayat & Arsip.`
        ),
      ],
    };
    await persistBox(updated);
    notify(`Serah terima ${box.boxCode} selesai! 💜`);
  };

  const handleToggleArchive = async (box: BoxRecord) => {
    const now = new Date().toISOString();
    const nextArchived = !box.isArchived;
    const updated: BoxRecord = {
      ...box,
      isArchived: nextArchived,
      archivedAt: nextArchived ? now : undefined,
      archivedBy: nextArchived ? settings.operatorName : undefined,
      updatedAt: now,
      auditTrail: [
        ...box.auditTrail,
        createAudit(
          settings.operatorName,
          nextArchived ? 'Diarsipkan (Soft Delete)' : 'Dipulihkan dari Arsip',
          nextArchived
            ? 'Data dipindahkan ke arsip tanpa dihapus permanen'
            : 'Data dikembalikan ke daftar aktif'
        ),
      ],
    };
    await persistBox(updated);
    notify(
      nextArchived
        ? `${box.boxCode} dipindahkan ke Arsip (Anti-Hapus)`
        : `${box.boxCode} dipulihkan dari Arsip ✨`
    );
  };

  const handleLogExport = async (box: BoxRecord, channel: string) => {
    const updated: BoxRecord = {
      ...box,
      auditTrail: [
        ...box.auditTrail,
        createAudit(
          settings.operatorName,
          'Ekspor Laporan',
          `Laporan dibagikan melalui ${channel}`
        ),
      ],
    };
    await persistBox(updated);
  };

  const handleBatchWaSend = () => {
    if (filteredBoxes.length === 0) {
      notify('Belum ada data pada tab ini untuk dikirim ke WA');
      return;
    }
    const text = buildWhatsAppBatchReport(
      filteredBoxes,
      SECTION_META[activeSection].title,
      settings.operatorName
    );
    openWhatsAppDirect(text, settings.defaultWaNumber);
    notify('Membuka WhatsApp dengan rekap siap kirim 💜');
  };

  const handleExportBackupJson = () => {
    const payload = {
      app: 'Widut',
      exportedAt: new Date().toISOString(),
      settings,
      boxes,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `widut-backup-${todayIsoDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup JSON berhasil diunduh 💾');
  };

  const handleImportBackupJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed.boxes)) {
        await saveManyBoxes(parsed.boxes);
        const reloaded = await loadAllBoxes();
        setBoxes(reloaded);
        if (parsed.settings) {
          const mergedSettings: AppSettings = {
            operatorName: parsed.settings.operatorName || 'Widiya',
            defaultWaNumber: parsed.settings.defaultWaNumber || '',
            theme: parsed.settings.theme || 'widut_purple',
            byok: { ...DEFAULT_BYOK, ...(parsed.settings.byok || {}) },
          };
          await saveSettings(mergedSettings);
          setSettings(mergedSettings);
        }
        notify(`Berhasil memulihkan ${parsed.boxes.length} data dari backup ✨`);
      } else {
        notify('Format file backup tidak valid');
      }
    } catch {
      notify('Gagal membaca file backup JSON');
    } finally {
      e.target.value = '';
    }
  };

  const handleSelectTheme = async (theme: AppTheme) => {
    const next: AppSettings = { ...settings, theme };
    setSettings(next);
    await saveSettings(next);
    const label = THEME_OPTIONS.find((t) => t.id === theme)?.label || theme;
    notify(`Tema diganti ke ${label} ✨`);
  };

  const handleByokProviderChange = (provider: ByokProvider) => {
    const preset = BYOK_PROVIDERS[provider];
    setSettings((s) => ({
      ...s,
      byok: {
        ...s.byok,
        provider,
        baseUrl: provider === 'custom' ? s.byok.baseUrl : preset.baseUrl,
        model: provider === 'custom' ? s.byok.model : preset.defaultModel,
      },
    }));
  };

  const handleSaveByok = async () => {
    await saveSettings(settings);
    notify(
      isByokActive(settings.byok)
        ? 'AI BYOK berhasil disimpan & aktif 🤖💜'
        : 'Pengaturan AI BYOK disimpan (API Key masih kosong)'
    );
  };

  const handleClearByok = async () => {
    const next: AppSettings = {
      ...settings,
      byok: { ...settings.byok, apiKey: '' },
    };
    setSettings(next);
    await saveSettings(next);
    notify('API Key AI BYOK dihapus');
  };

  const defaultFormStatus: BoxStatus =
    activeSection === 'keluar'
      ? 'keluar_hari_ini'
      : activeSection === 'ditolak'
        ? 'tidak_bisa_dikirim'
        : 'masuk';

  return (
    <div className="app-shell">
      {/* Top App Bar */}
      <header className="top-bar">
        <button
          className="menu-btn"
          onClick={() => setDrawerOpen(true)}
          aria-label="Buka navigasi samping"
        >
          <Menu size={23} />
        </button>

        <div className="top-brand">
          <WidutLogo size={34} />
          <div>
            <h1>
              Widut <Heart size={13} fill="#F9A8D4" color="#F9A8D4" />
            </h1>
            <span>{SECTION_META[activeSection].title}</span>
          </div>
        </div>

        {activeSection !== 'pengaturan' && (
          <button
            className="top-wa-btn"
            onClick={handleBatchWaSend}
            title="Kirim rekap tab ini ke WhatsApp"
          >
            <Send size={17} />
            <span>WA</span>
          </button>
        )}
      </header>

      {globalToast && <div className="global-toast">{globalToast}</div>}

      {/* Main Content */}
      <main className="main-content">
        {activeSection !== 'pengaturan' ? (
          <>
            {/* Cute BTS Summary Banner */}
            <section className="hero-strip">
              <div className="hero-text">
                <span className="hero-chip">
                  <Sparkles size={12} /> Halo, {settings.operatorName || 'Widiya'}!
                </span>
                <h2>{SECTION_META[activeSection].title}</h2>
                <p>{SECTION_META[activeSection].subtitle}</p>
              </div>
              <div className="hero-stats">
                <button
                  className={`mini-stat ${activeSection === 'masuk' ? 'active' : ''}`}
                  onClick={() => setActiveSection('masuk')}
                >
                  <strong>{counts.masuk}</strong>
                  <span>Masuk</span>
                </button>
                <button
                  className={`mini-stat pink ${activeSection === 'keluar' ? 'active' : ''}`}
                  onClick={() => setActiveSection('keluar')}
                >
                  <strong>{counts.keluar}</strong>
                  <span>Keluar</span>
                </button>
                <button
                  className={`mini-stat danger ${activeSection === 'ditolak' ? 'active' : ''}`}
                  onClick={() => setActiveSection('ditolak')}
                >
                  <strong>{counts.ditolak}</strong>
                  <span>Ditolak</span>
                </button>
              </div>
            </section>

            {/* Search Bar */}
            <div className="search-wrap">
              <Search size={18} color="var(--purple-main)" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode boks, pengirim, barang, atau flight..."
                aria-label="Cari data barang"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setSearchQuery('')}
                  aria-label="Bersihkan pencarian"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Box Cards List */}
            {loading ? (
              <div className="empty-state">
                <p>Memuat data Widut...</p>
              </div>
            ) : filteredBoxes.length === 0 ? (
              <div className="empty-state">
                <WidutLogo size={72} />
                <h3>Belum ada data di sini</h3>
                <p>{SECTION_META[activeSection].emptyHint}</p>
                {activeSection !== 'arsip' && (
                  <button
                    className="btn-primary"
                    onClick={() => {
                      setEditingBox(null);
                      setFormOpen(true);
                    }}
                  >
                    <Plus size={18} /> Catat Barang Baru
                  </button>
                )}
              </div>
            ) : (
              <div className="box-list">
                {filteredBoxes.map((b) => {
                  const chkStats = getChecklistStats(b.items);
                  const okPct =
                    chkStats.total > 0
                      ? Math.round((chkStats.available / chkStats.total) * 100)
                      : 0;
                  const badPct =
                    chkStats.total > 0
                      ? Math.round((chkStats.unavailable / chkStats.total) * 100)
                      : 0;
                  return (
                    <article
                      key={b.id}
                      className={`box-card card-status-${b.status}`}
                      onClick={() => setSelectedBoxId(b.id)}
                    >
                      <div className="box-card-top">
                        <span className="box-code-pill">
                          <Package size={13} /> {b.boxCode}
                        </span>
                        <span className={`status-pill status-${b.status}`}>
                          {STATUS_LABELS[b.status]}
                        </span>
                      </div>

                      <div className="box-card-body">
                        {b.photos.length > 0 && (
                          <div className="box-card-thumb">
                            <img src={b.photos[0].dataUrl} alt={b.boxCode} />
                            {b.photos.length > 1 && (
                              <span className="thumb-more">+{b.photos.length - 1}</span>
                            )}
                          </div>
                        )}
                        <div className="box-card-info">
                          <h3>{b.senderName}</h3>
                          <p className="box-items-preview">{b.itemsDescription}</p>
                          <div className="box-meta-row">
                            <span className="meta-pill">
                              <Package size={12} /> {b.koliCount} koli
                            </span>
                            {chkStats.total > 0 && (
                              <span
                                className={`box-chk-chip ${chkStats.unavailable > 0 ? 'has-issues' : ''}`}
                              >
                                <CheckCircle2 size={12} />
                                {chkStats.available}/{chkStats.total}
                                {chkStats.unavailable > 0 && (
                                  <>
                                    {' · '}
                                    <XCircle size={12} />
                                    {chkStats.unavailable}
                                  </>
                                )}
                              </span>
                            )}
                            {b.destinationFlight && (
                              <span className="meta-pill">
                                <PlaneTakeoff size={12} /> {b.destinationFlight}
                              </span>
                            )}
                            <span className="meta-pill">
                              <Calendar size={12} /> {formatDateShort(b.scheduledOutDate)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {chkStats.total > 0 && (
                        <div
                          className="chk-progress-track"
                          aria-label={`Progres ceklis: ${chkStats.available} dari ${chkStats.total} barang ada`}
                        >
                          <div
                            className="chk-progress-ok"
                            style={{ width: `${okPct}%` }}
                          />
                          <div
                            className="chk-progress-bad"
                            style={{ width: `${badPct}%` }}
                          />
                        </div>
                      )}

                      {b.status === 'tidak_bisa_dikirim' && b.rejectReason && (
                        <div className="box-reject-strip">
                          <ShieldAlert size={14} /> {b.rejectReason}
                        </div>
                      )}

                      <div className="box-card-foot">
                        <span className="photo-indicator">
                          <Camera size={13} />{' '}
                          {b.photos.length > 0
                            ? `${b.photos.length} foto`
                            : 'Tanpa foto'}
                        </span>
                        <span className="tap-hint">
                          Ceklis & kirim WA <ChevronRight size={14} />
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          /* Settings & Backup Page */
          <section className="settings-page">
            {/* Theme Picker Card */}
            <div className="settings-card">
              <div className="settings-card-head">
                <Palette size={20} color="var(--purple-main)" />
                <h3>Tema & Tampilan Aplikasi</h3>
              </div>
              <p className="muted-text">
                Pilih warna favoritmu — langsung berubah dan tersimpan otomatis.
              </p>
              <div className="theme-grid">
                {THEME_OPTIONS.map((opt) => {
                  const isActive = settings.theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`theme-card ${isActive ? 'active' : ''}`}
                      onClick={() => handleSelectTheme(opt.id)}
                    >
                      <div
                        className="theme-card-preview"
                        style={{
                          background: `linear-gradient(135deg, ${opt.swatches[0]} 0%, ${opt.swatches[1]} 55%, ${opt.swatches[2]} 100%)`,
                        }}
                      >
                        <span className="theme-card-emoji">{opt.emoji}</span>
                        {isActive && (
                          <span className="theme-active-check">
                            <Check size={12} />
                          </span>
                        )}
                      </div>
                      <div className="theme-card-meta">
                        <strong>{opt.label}</strong>
                        <span>{opt.desc}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="settings-card">
              <div className="settings-card-head">
                <UserCheck size={20} color="var(--purple-main)" />
                <h3>Profil Operator & WhatsApp</h3>
              </div>
              <label className="field">
                <span>Nama Operator (Tercatat di Audit & Laporan WA)</span>
                <input
                  type="text"
                  value={settings.operatorName}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, operatorName: e.target.value }))
                  }
                  placeholder="Misal: Widiya"
                />
              </label>
              <label className="field">
                <span>Nomor WA Tujuan Default (Opsional)</span>
                <input
                  type="tel"
                  value={settings.defaultWaNumber}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, defaultWaNumber: e.target.value }))
                  }
                  placeholder="Kosongkan agar bisa pilih kontak/grup WA bebas"
                />
              </label>
              <button
                className="btn-primary full"
                onClick={async () => {
                  await saveSettings(settings);
                  notify('Pengaturan berhasil disimpan 💜');
                }}
              >
                Simpan Pengaturan
              </button>
            </div>

            {/* AI BYOK Settings Card */}
            <div className="settings-card">
              <div className="settings-card-head between">
                <div className="settings-card-head-left">
                  <Bot size={20} color="var(--purple-main)" />
                  <h3>AI (BYOK) — Input Otomatis</h3>
                </div>
                <span
                  className={`byok-badge-head ${isByokActive(settings.byok) ? 'on' : 'off'}`}
                >
                  {isByokActive(settings.byok) ? 'Aktif' : 'Nonaktif'}
                </span>
              </div>
              <p className="muted-text">
                Aktifkan agar AI otomatis membaca & menyusun daftar barang dari
                copy-paste chat WA menjadi ceklis ✅ / ❌ siap klik. API Key hanya
                disimpan lokal di HP kamu.
              </p>

              <div className="form-grid-2">
                <label className="field">
                  <span>Provider AI</span>
                  <select
                    value={settings.byok.provider}
                    onChange={(e) =>
                      handleByokProviderChange(e.target.value as ByokProvider)
                    }
                  >
                    {(Object.keys(BYOK_PROVIDERS) as ByokProvider[]).map((key) => (
                      <option key={key} value={key}>
                        {BYOK_PROVIDERS[key].label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Model</span>
                  <input
                    type="text"
                    value={settings.byok.model}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        byok: { ...s.byok, model: e.target.value },
                      }))
                    }
                    placeholder="mis. deepseek/deepseek-chat"
                  />
                </label>
              </div>

              {settings.byok.provider === 'custom' && (
                <label className="field">
                  <span>Base URL (OpenAI-compatible)</span>
                  <input
                    type="url"
                    value={settings.byok.baseUrl}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        byok: { ...s.byok, baseUrl: e.target.value },
                      }))
                    }
                    placeholder="https://api.example.com/v1"
                  />
                </label>
              )}

              <label className="field">
                <span>API Key</span>
                <input
                  type="password"
                  value={settings.byok.apiKey}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      byok: { ...s.byok, apiKey: e.target.value },
                    }))
                  }
                  placeholder="sk-..."
                  autoComplete="off"
                />
              </label>

              <div className="settings-btn-row">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleClearByok}
                >
                  <Trash2 size={15} /> Hapus Key
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleSaveByok}
                >
                  <Check size={16} /> Simpan AI BYOK
                </button>
              </div>
            </div>

            <div className="settings-card">
              <div className="settings-card-head">
                <FileSpreadsheet size={20} color="var(--pink-main)" />
                <h3>Ekspor & Cadangan Data Lokal</h3>
              </div>
              <p className="muted-text">
                Total data tersimpan aman di HP: <strong>{boxes.length}</strong> boks.
                Gunakan ekspor CSV untuk rekap Excel, atau Backup JSON untuk pindah HP.
              </p>
              <div className="settings-actions">
                <button
                  className="btn-pink full"
                  onClick={() => {
                    exportBoxesToCsv(boxes);
                    notify('File CSV berhasil diekspor 📊');
                  }}
                >
                  <FileSpreadsheet size={16} /> Ekspor Semua Data ke CSV (Excel)
                </button>
                <button
                  className="btn-secondary full"
                  onClick={handleExportBackupJson}
                >
                  <Download size={16} /> Unduh Backup Lengkap (JSON + Foto)
                </button>
                <label className="btn-secondary full file-btn-label">
                  <Upload size={16} /> Pulihkan Data dari Backup JSON
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportBackupJson}
                    hidden
                  />
                </label>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Bottom Quick Navigation Bar */}
      <nav className="bottom-nav" aria-label="Navigasi cepat">
        <button
          className={activeSection === 'masuk' ? 'active' : ''}
          onClick={() => setActiveSection('masuk')}
        >
          <span className="nav-icon-pill">
            <Package size={20} />
          </span>
          <span>Masuk</span>
        </button>
        <button
          className={activeSection === 'keluar' ? 'active' : ''}
          onClick={() => setActiveSection('keluar')}
        >
          <span className="nav-icon-pill">
            <PlaneTakeoff size={20} />
          </span>
          <span>Keluar</span>
        </button>
        <button
          className="fab-center"
          onClick={() => {
            setEditingBox(null);
            setFormOpen(true);
          }}
          aria-label="Catat barang baru"
        >
          <Plus size={26} />
        </button>
        <button
          className={activeSection === 'ditolak' ? 'active' : ''}
          onClick={() => setActiveSection('ditolak')}
        >
          <span className="nav-icon-pill">
            <ShieldAlert size={20} />
          </span>
          <span>Ditolak</span>
        </button>
        <button
          className={activeSection === 'arsip' ? 'active' : ''}
          onClick={() => setActiveSection('arsip')}
        >
          <span className="nav-icon-pill">
            <Archive size={20} />
          </span>
          <span>Arsip</span>
        </button>
      </nav>

      {/* Side Navigation Drawer */}
      <SideDrawer
        open={drawerOpen}
        activeSection={activeSection}
        operatorName={settings.operatorName}
        currentTheme={settings.theme}
        counts={counts}
        onSelect={setActiveSection}
        onSelectTheme={handleSelectTheme}
        onClose={() => setDrawerOpen(false)}
      />

      {/* Add / Edit Modal */}
      {formOpen && (
        <BoxFormModal
          initialBox={editingBox}
          defaultStatus={defaultFormStatus}
          suggestedCode={generateBoxCode(boxes)}
          operatorName={settings.operatorName}
          byok={settings.byok}
          onOpenSettings={() => setActiveSection('pengaturan')}
          onSave={handleSaveForm}
          onClose={() => {
            setFormOpen(false);
            setEditingBox(null);
          }}
        />
      )}

      {/* Detail Modal */}
      {selectedBox && (
        <BoxDetailModal
          box={selectedBox}
          operatorName={settings.operatorName}
          defaultWaNumber={settings.defaultWaNumber}
          byok={settings.byok}
          onClose={() => setSelectedBoxId(null)}
          onEdit={(b) => {
            setSelectedBoxId(null);
            setEditingBox(b);
            setFormOpen(true);
          }}
          onUpdateChecklist={handleUpdateChecklist}
          onMoveToOutToday={handleMoveToOutToday}
          onMarkRejected={handleMarkRejected}
          onCompleteHandover={handleCompleteHandover}
          onToggleArchive={handleToggleArchive}
          onLogExport={handleLogExport}
        />
      )}
    </div>
  );
};

export default App;
