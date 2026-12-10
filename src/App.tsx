import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { RealtimeProvider } from './context/RealtimeContext';
import { LoginPage } from './components/auth/LoginPage';
import { MainLayout } from './components/layout/MainLayout';
import { NavItemKey } from './components/layout/Sidebar';
import { UserRole } from './types';
import { ShieldAlert } from 'lucide-react';

// Views
import { DashboardView } from './components/dashboard/DashboardView';
import { InventarisView } from './components/inventaris/InventarisView';
import { PengadaanView } from './components/pengadaan/PengadaanView';
import { PeminjamanView } from './components/peminjaman/PeminjamanView';
import { RuanganView } from './components/ruangan/RuanganView';
import { MaintenanceView } from './components/maintenance/MaintenanceView';
import { LaporanView } from './components/laporan/LaporanView';
import { AuditLogView } from './components/audit/AuditLogView';
import { KantinView } from './components/kantin/KantinView';
import { UsersView } from './components/users/UsersView';
import { MasterDataView } from './components/master/MasterDataView';
import { PenempatanKelasView } from './components/penempatan/PenempatanKelasView';
import { KelistrikanWifiView } from './components/kelistrikan-wifi/KelistrikanWifiView';
import { TrashView } from './components/trash/TrashView';

const ALLOWED_LOAN_ROOM_ROLES: UserRole[] = [
  'ADMIN',
  'OPERATOR',
  'GURU',
  'KEPALA_SEKOLAH',
  'WAKIL_KEPALA_SEKOLAH',
  'TENAGA_TEKNIS_TU'
];

const UnauthorizedCard: React.FC<{ feature: string }> = ({ feature }) => (
  <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 shadow-sm max-w-lg mx-auto my-12">
    <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4 border border-rose-100">
      <ShieldAlert className="w-8 h-8" />
    </div>
    <h2 className="text-lg font-bold text-slate-900">Akses Terbatas</h2>
    <p className="text-xs text-slate-600 mt-2 leading-relaxed">
      Sistem {feature} hanya dapat diakses oleh Guru, Kepala Sekolah, Wakil Kepala Sekolah, dan Staf Tata Usaha (TU).
    </p>
  </div>
);

const AppContent: React.FC = () => {
  const { user, loading, hasRole } = useAuth();
  const [currentTab, setCurrentTab] = useState<NavItemKey>('dashboard');

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <div>
            <h3 className="text-white font-bold text-base tracking-wide">LIMAPRAS SMKN 5 TANGERANG</h3>
            <p className="text-slate-400 text-xs mt-1">Memuat sesi pengguna dan otorisasi...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const canAccessLoanAndRoom = hasRole(ALLOWED_LOAN_ROOM_ROLES);

  const renderActiveView = () => {
    switch (currentTab) {
      case 'dashboard':
        return <DashboardView onNavigate={setCurrentTab} />;
      case 'inventaris':
        return <InventarisView />;
      case 'pengadaan':
        return <PengadaanView />;
      case 'peminjaman':
        return canAccessLoanAndRoom ? <PeminjamanView /> : <UnauthorizedCard feature="Peminjaman Barang" />;
      case 'ruangan':
        return canAccessLoanAndRoom ? <RuanganView /> : <UnauthorizedCard feature="Peminjaman & Reservasi Ruangan" />;
      case 'penempatan_kelas':
        return <PenempatanKelasView />;
      case 'kelistrikan_wifi':
        return <KelistrikanWifiView />;
      case 'kantin':
        return <KantinView />;
      case 'maintenance':
        return <MaintenanceView />;
      case 'laporan':
        return <LaporanView />;
      case 'audit':
        return <AuditLogView />;
      case 'users':
        return <UsersView />;
      case 'recycle_bin':
        return hasRole(['ADMIN']) ? <TrashView /> : <UnauthorizedCard feature="Sampah & Pemulihan Data" />;
      case 'pengaturan':
        return <MasterDataView />;
      default:
        return <DashboardView onNavigate={setCurrentTab} />;
    }
  };

  return (
    <MainLayout currentTab={currentTab} onSelectTab={setCurrentTab}>
      {renderActiveView()}
    </MainLayout>
  );
};

const AuthenticatedApp: React.FC = () => {
  const { user } = useAuth();
  return (
    <RealtimeProvider currentUser={user}>
      <AppContent />
    </RealtimeProvider>
  );
};

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AuthenticatedApp />
      </AuthProvider>
    </ToastProvider>
  );
}
