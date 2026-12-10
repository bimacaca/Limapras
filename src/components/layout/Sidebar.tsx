import React from 'react';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  ArrowLeftRight,
  DoorClosed,
  Wrench,
  FileBarChart,
  History,
  Users,
  Settings,
  ShieldCheck,
  GraduationCap,
  Zap,
  UtensilsCrossed,
  Trash2,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';

export type NavItemKey =
  | 'dashboard'
  | 'inventaris'
  | 'pengadaan'
  | 'peminjaman'
  | 'ruangan'
  | 'penempatan_kelas'
  | 'kelistrikan_wifi'
  | 'kantin'
  | 'maintenance'
  | 'laporan'
  | 'audit'
  | 'users'
  | 'recycle_bin'
  | 'pengaturan';

interface SidebarProps {
  currentTab: NavItemKey;
  onSelectTab: (tab: NavItemKey) => void;
  isOpen: boolean;
  onCloseMobile: () => void;
}

const ALLOWED_LOAN_ROOM_ROLES: UserRole[] = [
  'ADMIN',
  'OPERATOR',
  'GURU',
  'KEPALA_SEKOLAH',
  'WAKIL_KEPALA_SEKOLAH',
  'TENAGA_TEKNIS_TU'
];

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isOpen,
  onCloseMobile
}) => {
  const { user, hasPermission, hasRole } = useAuth();

  const navigationItems: Array<{
    key: NavItemKey;
    label: string;
    icon: any;
    permission: string | null;
    roles?: UserRole[];
  }> = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: null },
    { key: 'inventaris', label: 'Kelola Barang', icon: Package, permission: 'barang.view' },
    { key: 'pengadaan', label: 'Pengadaan', icon: ShoppingCart, permission: 'pengadaan.view' },
    { key: 'peminjaman', label: 'Peminjaman', icon: ArrowLeftRight, permission: 'peminjaman.view', roles: ALLOWED_LOAN_ROOM_ROLES },
    { key: 'ruangan', label: 'Ruangan & Kalender', icon: DoorClosed, permission: 'ruangan.view', roles: ALLOWED_LOAN_ROOM_ROLES },
    { key: 'penempatan_kelas', label: 'Penempatan Kelas', icon: GraduationCap, permission: null },
    { key: 'kelistrikan_wifi', label: 'Kelistrikan & Wifi', icon: Zap, permission: null },
    { key: 'kantin', label: 'Kantin & Tenant', icon: UtensilsCrossed, permission: null },
    { key: 'maintenance', label: 'Pemeliharaan', icon: Wrench, permission: 'maintenance.view' },
    { key: 'laporan', label: 'Laporan & Rekap', icon: FileBarChart, permission: 'laporan.view' },
    { key: 'audit', label: 'Audit Log', icon: History, permission: 'audit.view' },
    { key: 'users', label: 'Hak Akses & Pengguna', icon: Users, permission: 'user.manage' },
    { key: 'recycle_bin', label: 'Sampah & Pemulihan', icon: Trash2, permission: null, roles: ['ADMIN'] },
    { key: 'pengaturan', label: 'Pengaturan', icon: Settings, permission: null },
  ];

  const visibleNavs = navigationItems.filter(item => {
    if (item.roles && !hasRole(item.roles)) return false;
    if (!item.permission) return true;
    return hasPermission(item.permission);
  });

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden print:hidden"
        />
      )}

      {/* Sidebar Drawer */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 w-72 bg-slate-900 text-slate-300 flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } border-r border-slate-800 shadow-2xl lg:shadow-none print:hidden`}
      >
        {/* Brand Header */}
        <div className="p-5 flex items-center justify-between border-b border-slate-800/80 bg-slate-950/40">
          <div className="flex items-center gap-3">
            <img
              src="http://smkn5kabtangerangmauk.sch.id/wp-content/uploads/2025/05/cropped-LOGO-LOGO-1-1.png"
              alt="SMKN 5 Kab Tangerang Logo"
              className="w-10 h-10 object-contain drop-shadow-sm rounded-lg bg-white/5 p-1"
              onError={e => {
                // Fallback icon if image offline
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-white tracking-wide text-lg">LIMAPRAS</span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                  v2.0
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium truncate max-w-[170px]">
                SMKN 5 Kab. Tangerang
              </p>
            </div>
          </div>
          <button
            onClick={onCloseMobile}
            className="p-1 text-slate-400 hover:text-white lg:hidden rounded-lg hover:bg-slate-800"
            aria-label="Tutup navigasi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Identity Chip */}
        {user && (
          <div className="mx-4 my-3.5 p-3 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-indigo-600 to-indigo-400 text-white flex items-center justify-center font-bold text-xs uppercase shadow-sm">
              {user.full_name.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user.full_name}</div>
              <div className="text-[11px] text-indigo-400 font-medium truncate">
                {user.role_display_name}
              </div>
            </div>
          </div>
        )}

        {/* Navigation List */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1 custom-scrollbar">
          <div className="px-3 py-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            Menu Utama
          </div>
          {visibleNavs.map(item => {
            const Icon = item.icon;
            const isActive = currentTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => {
                  onSelectTab(item.key as NavItemKey);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20 font-semibold'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span className="flex-1 text-left truncate">{item.label}</span>
                {item.key === 'peminjaman' && (
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                )}
              </button>
            );
          })}
        </div>
      </aside>
    </>
  );
};
