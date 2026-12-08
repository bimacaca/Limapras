import React, { useState, useEffect, useRef } from 'react';
import {
  Menu,
  Bell,
  User as UserIcon,
  LogOut,
  ChevronDown,
  Sparkles,
  CheckCheck,
  ExternalLink,
  Shield,
  Layers,
  Radio,
  Wifi,
  WifiOff
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useRealtime } from '../../context/RealtimeContext';
import { UserRole, Notification } from '../../types';
import { api } from '../../api/client';

interface NavbarProps {
  currentTabTitle: string;
  onOpenMobileMenu: () => void;
  onOpenProfile: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTabTitle,
  onOpenMobileMenu,
  onOpenProfile
}) => {
  const { user, logout, switchQuickRole, unreadNotifications, refreshUser } = useAuth();
  const { showToast } = useToast();
  const { isConnected, activeClients, subscribe } = useRealtime();

  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);

  const roleMenuRef = useRef<HTMLDivElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);

  // Subscribe to real-time notifications
  useEffect(() => {
    const unsub = subscribe('notifications', () => {
      refreshUser();
      if (notifDropdownOpen) {
        loadNotifications();
      }
    });
    return unsub;
  }, [subscribe, notifDropdownOpen, refreshUser]);

  // Close dropdowns on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (roleMenuRef.current && !roleMenuRef.current.contains(event.target as Node)) {
        setRoleDropdownOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(event.target as Node)) {
        setNotifDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadNotifications = async () => {
    try {
      setLoadingNotifs(true);
      const res = await api.get<{ data: Notification[]; unreadCount: number }>('/notifications');
      setNotifications(res.data);
    } catch (e) {
      // ignore
    } finally {
      setLoadingNotifs(false);
    }
  };

  const handleToggleNotif = () => {
    if (!notifDropdownOpen) {
      loadNotifications();
    }
    setNotifDropdownOpen(!notifDropdownOpen);
  };

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
      refreshUser();
      showToast('Semua notifikasi ditandai dibaca.', 'success');
    } catch (e) {
      showToast('Gagal memperbarui notifikasi.', 'error');
    }
  };

  const handleSwitchRole = async (role: UserRole) => {
    try {
      setRoleDropdownOpen(false);
      await switchQuickRole(role);
      showToast(`Beralih peran ke: ${role}`, 'info');
    } catch (e: any) {
      showToast('Gagal beralih peran.', 'error');
    }
  };

  const rolesList: Array<{ role: UserRole; name: string; desc: string }> = [
    { role: 'ADMIN', name: 'Administrator', desc: 'Hak akses penuh dan konfigurasi sistem' },
    { role: 'OPERATOR', name: 'Operator Sarpras', desc: 'Kelola aset, pengadaan, dan approval' },
    { role: 'GURU', name: 'Guru (Budi Santoso)', desc: 'Pengajuan pinjam barang & ruangan' },
    { role: 'KEPALA_SEKOLAH', name: 'Kepala Sekolah', desc: 'Dashboard eksekutif & monitoring' },
    { role: 'WAKIL_KEPALA_SEKOLAH', name: 'Wakasek Sarpras', desc: 'Laporan & disposisi peminjaman' },
    { role: 'TENAGA_TEKNIS_TU', name: 'Teknisi / TU', desc: 'Tiket perbaikan & maintenance aset' }
  ];

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between transition-colors print:hidden">
      {/* Left section: Hamburger & Title */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileMenu}
          className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl lg:hidden transition-colors"
          aria-label="Buka menu navigasi"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-base sm:text-lg font-bold text-slate-800 tracking-tight">
            {currentTabTitle}
          </h1>
          <p className="text-[11px] text-slate-400 hidden sm:block">
            SMKN 5 Kabupaten Tangerang &bull; Sarana & Prasarana
          </p>
        </div>
      </div>

      {/* Right Section */}
      <div className="flex items-center gap-2 sm:gap-3">

        {/* Quick Role Switcher Dropdown */}
        <div className="relative" ref={roleMenuRef}>

          {roleDropdownOpen && (
            <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="px-4 py-2 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-800">Simulasi Akun (Quick Switch)</p>
                <p className="text-[11px] text-slate-500">Uji coba akses instan tanpa relogin</p>
              </div>
              <div className="max-h-72 overflow-y-auto py-1">
                {rolesList.map(r => (
                  <button
                    key={r.role}
                    onClick={() => handleSwitchRole(r.role)}
                    className={`w-full text-left px-4 py-2.5 hover:bg-slate-50 flex items-start gap-3 transition-colors ${
                      user?.role_name === r.role ? 'bg-indigo-50/60 font-semibold' : ''
                    }`}
                  >
                    <div className="p-1 rounded bg-slate-100 text-slate-600 mt-0.5">
                      <Shield className="w-3.5 h-3.5 text-indigo-600" />
                    </div>
                    <div>
                      <div className="text-xs text-slate-800 font-medium">{r.name}</div>
                      <div className="text-[10px] text-slate-400 leading-tight">{r.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Notifications Popover */}
        <div className="relative" ref={notifMenuRef}>
          <button
            onClick={handleToggleNotif}
            className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors relative"
            aria-label="Lihat notifikasi"
          >
            <Bell className="w-5 h-5" />
            {unreadNotifications > 0 && (
              <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-rose-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
          </button>

          {notifDropdownOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-slate-600" />
                  <span className="text-xs font-bold text-slate-800">Notifikasi</span>
                  {unreadNotifications > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                      {unreadNotifications} baru
                    </span>
                  )}
                </div>
                {notifications.length > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="text-[11px] text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Tandai dibaca
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {loadingNotifs ? (
                  <div className="p-4 text-center text-xs text-slate-400">Memuat notifikasi...</div>
                ) : notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">Tidak ada notifikasi baru</div>
                ) : (
                  notifications.map(notif => (
                    <div
                      key={notif.id}
                      className={`p-3.5 hover:bg-slate-50 transition-colors ${
                        notif.is_read === 0 ? 'bg-indigo-50/30' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-semibold text-slate-800">{notif.title}</div>
                        <span className="text-[10px] text-slate-400 whitespace-nowrap">
                          {new Date(notif.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{notif.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Avatar & Profile */}
        <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
          <button
            onClick={onOpenProfile}
            className="flex items-center gap-2.5 p-1 rounded-xl hover:bg-slate-100 transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold shadow-xs">
              {user?.full_name?.charAt(0) || 'U'}
            </div>
            <div className="text-left hidden xl:block">
              <div className="text-xs font-semibold text-slate-800 leading-tight truncate max-w-[120px]">
                {user?.full_name}
              </div>
              <div className="text-[10px] text-slate-400">{user?.role_name}</div>
            </div>
          </button>

          <button
            onClick={logout}
            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
            title="Keluar / Logout"
            aria-label="Keluar sistem"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
