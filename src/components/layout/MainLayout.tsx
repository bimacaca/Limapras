import React, { useState } from 'react';
import { Sidebar, NavItemKey } from './Sidebar';
import { Navbar } from './Navbar';
import { Modal } from '../common/Modal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ComplianceBadge } from '../common/Badge';
import { Shield, KeyRound, User, Mail, Phone, Building, CheckCircle2 } from 'lucide-react';
import { api } from '../../api/client';

interface MainLayoutProps {
  children: React.ReactNode;
  currentTab: NavItemKey;
  onSelectTab: (tab: NavItemKey) => void;
}

export const MainLayout: React.FC<MainLayoutProps> = ({
  children,
  currentTab,
  onSelectTab
}) => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  // Change password state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submittingPassword, setSubmittingPassword] = useState(false);

  const tabTitles: Record<NavItemKey, string> = {
    dashboard: 'Dashboard Utama',
    inventaris: 'Kelola Barang & Aset',
    pengadaan: 'Pengadaan & Registrasi Batch',
    peminjaman: 'Peminjaman & Pengembalian',
    ruangan: 'Ruangan & Kalender Jadwal',
    penempatan_kelas: 'Penempatan Ruangan Kelas',
    kelistrikan_wifi: 'Manajemen Kelistrikan & Wi-Fi',
    kantin: 'Kantin & Pujasera',
    maintenance: 'Pemeliharaan & Perbaikan',
    laporan: 'Laporan & Rekapitulasi',
    audit: 'Jejak Audit & Integritas Data',
    users: 'Manajemen Pengguna & RBAC',
    recycle_bin: 'Sampah & Pemulihan Data',
    pengaturan: 'Pengaturan Sistem & Sekolah'
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast('Konfirmasi password baru tidak cocok.', 'error');
      return;
    }
    if (newPassword.length < 6) {
      showToast('Password minimal harus 6 karakter.', 'error');
      return;
    }

    try {
      setSubmittingPassword(true);
      await api.put('/auth/change-password', {
        old_password: oldPassword,
        new_password: newPassword
      });
      showToast('Password berhasil diperbarui!', 'success');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setProfileModalOpen(false);
    } catch (err: any) {
      showToast(err.message || 'Gagal mengubah password.', 'error');
    } finally {
      setSubmittingPassword(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-800 flex print:bg-white print:min-h-0">
      {/* Sidebar Navigation */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={onSelectTab}
        isOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Container */}
      <div className="flex-1 lg:pl-72 flex flex-col min-w-0 print:pl-0 print:m-0 print:w-full">
        <Navbar
          currentTabTitle={tabTitles[currentTab] || 'LIMAPRAS'}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenProfile={() => setProfileModalOpen(true)}
        />

        {/* Content Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-in fade-in duration-200 print:p-0 print:m-0 print:max-w-none print:w-full">
          {children}
        </main>
      </div>

      {/* User Profile Modal */}
      {user && (
        <Modal
          isOpen={profileModalOpen}
          onClose={() => setProfileModalOpen(false)}
          title="Profil Pengguna & Keamanan"
          subtitle="Informasi akun dan pengaturan kata sandi"
          maxWidth="lg"
        >
          <div className="space-y-6">
            {/* User Details */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-200/60">
                <div className="w-12 h-12 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-lg">
                  {user.full_name.charAt(0)}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">{user.full_name}</h4>
                  <p className="text-xs text-indigo-600 font-semibold">{user.role_display_name}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block font-medium">Username:</span>
                  <span className="font-semibold text-slate-700">{user.username}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">NIP / NIS:</span>
                  <span className="font-semibold text-slate-700">{user.nip_nis || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">Unit / Jurusan:</span>
                  <span className="font-semibold text-slate-700">{user.department || 'SMKN 5 Tangerang'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">Status Kepatuhan:</span>
                  <div className="mt-0.5">
                    <ComplianceBadge status={user.compliance_status} />
                  </div>
                </div>
              </div>
            </div>

            {/* Change Password Form */}
            <form onSubmit={handleChangePassword} className="space-y-4 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
                <KeyRound className="w-4 h-4 text-indigo-600" />
                <span>Ubah Kata Sandi</span>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password Saat Ini <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="password"
                    required
                    value={oldPassword}
                    onChange={e => setOldPassword(e.target.value)}
                    placeholder="Masukkan password saat ini"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Password Baru <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      placeholder="Min. 6 karakter"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Konfirmasi Password <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi password baru"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={submittingPassword}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  {submittingPassword ? 'Menyimpan...' : 'Simpan Password Baru'}
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
};
