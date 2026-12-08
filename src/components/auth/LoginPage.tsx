import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ShieldCheck, LogIn, Sparkles, Building2, KeyRound, UserCheck } from 'lucide-react';
import { UserRole } from '../../types';

export const LoginPage: React.FC = () => {
  const { login, switchQuickRole } = useAuth();
  const { showToast } = useToast();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      showToast('Harap masukkan username dan password.', 'warning');
      return;
    }

    try {
      setLoading(true);
      await login(username, password);
      showToast(`Selamat datang di LIMAPRAS!`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Username atau password salah.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = async (role: UserRole) => {
    try {
      setLoading(true);
      await switchQuickRole(role);
      showToast(`Masuk sebagai ${role} (Simulasi)`, 'success');
    } catch (err: any) {
      showToast('Gagal melakukan login cepat.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const demoAccounts: Array<{ role: UserRole; title: string; desc: string; user: string }> = [
    { role: 'ADMIN', title: 'Administrator', desc: 'Akses penuh, audit log, RBAC', user: 'admin' },
    { role: 'OPERATOR', title: 'Operator Sarpras', desc: 'Inventaris, pengadaan, approval', user: 'operator' },
    { role: 'GURU', title: 'Guru Pengajar', desc: 'Peminjaman alat & reservasi lab', user: 'guru_budi' },
    { role: 'KEPALA_SEKOLAH', title: 'Kepala Sekolah', desc: 'Dashboard eksekutif & valuasi', user: 'kepsek' },
    { role: 'WAKIL_KEPALA_SEKOLAH', title: 'Wakasek Sarpras', desc: 'Disposisi & rekapitulasi', user: 'wakasek' },
    { role: 'TENAGA_TEKNIS_TU', title: 'Teknisi / TU', desc: 'Tiket perbaikan & maintenance', user: 'teknisi' },
  ];

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8 relative overflow-hidden">
      {/* Background Decorative Gradient Blobs */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-5xl z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Card: School Brand & Overview */}
        <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 to-slate-950 p-8 rounded-3xl border border-slate-800 shadow-2xl flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3.5 mb-6">
              <img
                src="http://smkn5kabtangerangmauk.sch.id/wp-content/uploads/2025/05/cropped-LOGO-LOGO-1-1.png"
                alt="SMKN 5 Kabupaten Tangerang"
                className="w-14 h-14 object-contain bg-white/10 rounded-2xl p-2 border border-white/10 shadow-md"
                onError={e => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
              <div>
                <h1 className="text-xl font-bold text-white tracking-tight">LIMAPRAS</h1>
                <p className="text-xs text-indigo-400 font-semibold">SMKN 5 Kabupaten Tangerang</p>
              </div>
            </div>

            <h2 className="text-2xl font-bold text-slate-100 mb-3 tracking-tight leading-snug">
              Sistem Informasi Sarana & Prasarana v2.0
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed mb-6">
              Platform terintegrasi pelacakan individual aset (ID Barang), pengadaan batch, peminjaman multi-barang, reservasi ruangan anti-bentrok, dan audit trail tak dapat dimanipulasi.
            </p>

            <div className="space-y-2.5 text-xs text-slate-300">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Pelacakan Aset Individual Terstandarisasi</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Validasi Anti-Bentrok Jadwal Ruangan Real-time</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Jejak Audit Immutable Berbasis Hash SHA-256</span>
              </div>
            </div>
          </div>

          <div className="pt-8 mt-6 border-t border-slate-800/80 text-[11px] text-slate-500 flex items-center justify-between">
            <span>&copy; {new Date().getFullYear()} SMKN 5 Kabupaten Tangerang</span>
            {/* <span className="text-slate-600">Enterprise Edition</span> */}
          </div>
        </div>

        {/* Right Card: Login Form & One-Click Demo Access */}
        <div className="lg:col-span-7 bg-white p-8 rounded-3xl shadow-2xl border border-slate-100 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-bold text-slate-900">Masuk ke Akun</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Masukkan kredensial pengguna Anda untuk melanjutkan
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                Portal Resmi
              </span>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="Masukan Username"
                  className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Kata Sandi
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Masukan Kata Sandi"
                  className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-md shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <LogIn className="w-4 h-4" />
                {loading ? 'Memverifikasi...' : 'Masuk'}
              </button>
            </form>
          </div>

          <div className="mt-6 text-center text-[11px] text-slate-400">
            Kerahasiaan data terjamin &bull; Seluruh aktivitas sistem dicatat pada log audit
          </div>
        </div>
      </div>
    </div>
  );
};
