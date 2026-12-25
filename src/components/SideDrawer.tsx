import React from 'react';
import {
  PackagePlus,
  PlaneTakeoff,
  ShieldAlert,
  Archive,
  Settings,
  X,
  Heart,
  Sparkles,
  Palette,
  ShieldCheck,
} from 'lucide-react';
import { AppTheme, NavSection, THEME_OPTIONS } from '../types/widut';
import { WidutLogo } from './WidutLogo';

interface SideDrawerProps {
  open: boolean;
  activeSection: NavSection;
  operatorName: string;
  currentTheme: AppTheme;
  counts: {
    masuk: number;
    keluar: number;
    ditolak: number;
    arsip: number;
  };
  onSelect: (section: NavSection) => void;
  onSelectTheme: (theme: AppTheme) => void;
  onClose: () => void;
}

export const SideDrawer: React.FC<SideDrawerProps> = ({
  open,
  activeSection,
  operatorName,
  currentTheme,
  counts,
  onSelect,
  onSelectTheme,
  onClose,
}) => {
  const navItems: {
    id: NavSection;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
    badge?: number;
    badgeTone?: 'purple' | 'pink' | 'danger' | 'neutral';
  }[] = [
    {
      id: 'masuk',
      label: 'Alur Masuk',
      subtitle: 'Pendataan barang baru masuk',
      icon: <PackagePlus size={20} />,
      badge: counts.masuk,
      badgeTone: 'purple',
    },
    {
      id: 'keluar',
      label: 'Alur Keluar Hari Ini',
      subtitle: 'Jadwal kirim & serah terima',
      icon: <PlaneTakeoff size={20} />,
      badge: counts.keluar,
      badgeTone: 'pink',
    },
    {
      id: 'ditolak',
      label: 'Tidak Bisa Dikirim',
      subtitle: 'Barang ditolak / dilarang',
      icon: <ShieldAlert size={20} />,
      badge: counts.ditolak,
      badgeTone: 'danger',
    },
    {
      id: 'arsip',
      label: 'Riwayat & Arsip',
      subtitle: 'Terkirim & jejak audit aman',
      icon: <Archive size={20} />,
      badge: counts.arsip,
      badgeTone: 'neutral',
    },
    {
      id: 'pengaturan',
      label: 'Pengaturan & Backup',
      subtitle: 'Tema, AI BYOK, CSV & JSON',
      icon: <Settings size={20} />,
    },
  ];

  return (
    <>
      <div
        className={`drawer-backdrop ${open ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden={!open}
      />
      <aside className={`side-drawer ${open ? 'open' : ''}`} aria-label="Navigasi Widut">
        <div className="drawer-header">
          <button className="drawer-close-btn" onClick={onClose} aria-label="Tutup menu">
            <X size={20} />
          </button>
          <div className="drawer-brand">
            <WidutLogo size={54} />
            <div>
              <h2 className="drawer-title">
                Widut <Heart size={15} fill="#F472B6" color="#F472B6" />
              </h2>
              <p className="drawer-subtitle">Widiya Gendut • Pendataan Barang</p>
            </div>
          </div>
          <div className="drawer-operator-pill">
            <Sparkles size={13} />
            <span>Operator: <strong>{operatorName || 'Widiya'}</strong></span>
          </div>
        </div>

        <nav className="drawer-nav">
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                className={`drawer-nav-item ${isActive ? 'active' : ''}`}
                onClick={() => {
                  onSelect(item.id);
                  onClose();
                }}
              >
                <span className="drawer-nav-icon">{item.icon}</span>
                <span className="drawer-nav-text">
                  <span className="drawer-nav-label">{item.label}</span>
                  <span className="drawer-nav-sub">{item.subtitle}</span>
                </span>
                {typeof item.badge === 'number' && (
                  <span className={`drawer-badge tone-${item.badgeTone || 'purple'}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quick Theme Switcher Strip */}
        <div className="drawer-theme-bar">
          <div className="drawer-theme-label">
            <Palette size={14} />
            <span>Ganti Tema Cepat</span>
          </div>
          <div className="drawer-theme-dots">
            {THEME_OPTIONS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`theme-dot-btn ${currentTheme === t.id ? 'active' : ''}`}
                onClick={() => onSelectTheme(t.id)}
                title={t.label}
                aria-label={`Tema ${t.label}`}
                style={{
                  background: `linear-gradient(135deg, ${t.swatches[1]}, ${t.swatches[2]})`,
                }}
              >
                <span>{t.emoji}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="drawer-footer">
          <ShieldCheck size={14} color="var(--purple-main)" />
          <p>Semua data tersimpan lokal & aman di HP (Anti-Hapus)</p>
        </div>
      </aside>
    </>
  );
};
