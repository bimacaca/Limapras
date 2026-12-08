import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRealtime } from '../../context/RealtimeContext';
import { api } from '../../api/client';
import {
  Package,
  ArrowLeftRight,
  DoorClosed,
  Wrench,
  AlertTriangle,
  Coins,
  TrendingUp,
  Clock,
  CheckCircle2,
  Calendar,
  AlertCircle,
  FileText,
  Plus,
  GraduationCap
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { KondisiBadge, StatusOperasionalBadge, LoanStatusBadge, ComplianceBadge } from '../common/Badge';
import { NavItemKey } from '../layout/Sidebar';

interface DashboardData {
  role: string;
  metrics: {
    totalAssets: number;
    totalAssetValuation: number;
    totalRooms: number;
    totalLoans: number;
    activeLoans: number;
    overdueLoans: number;
    waitingLoans: number;
    activeMaintenance: number;
    damagedAssets: number;
  };
  conditionStats: Array<{ kondisi: string; count: number; total_nilai: number }>;
  operationalStats: Array<{ status_operasional: string; count: number }>;
  categoryStats: Array<{ kategori_nama: string; count: number; total_nilai: number }>;
  locationStats: Array<{ gedung_nama: string; count: number }>;
  todayReservations: any[];
  recentLoans: any[];
  recentMaintenance: any[];
  myStats?: {
    activeLoans: any[];
    violations: any[];
  };
}

const CONDITION_COLORS: Record<string, string> = {
  B: '#10b981', // Emerald
  KB: '#f59e0b', // Amber
  RB: '#f43f5e', // Rose
};

const CONDITION_LABELS: Record<string, string> = {
  B: 'Baik',
  KB: 'Kurang Baik',
  RB: 'Rusak Berat',
};

export const DashboardView: React.FC<{ onNavigate: (tab: NavItemKey) => void }> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { subscribe } = useRealtime();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const res = await api.get<DashboardData>('/reports/dashboard');
      setData(res);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [user]);

  // Real-time synchronization for dashboard metrics & activities
  useEffect(() => {
    const unsub = subscribe('all', () => {
      loadDashboard();
    });
    return unsub;
  }, [subscribe]);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-28 bg-white rounded-2xl animate-pulse border border-slate-200" />
          ))}
        </div>
        <div className="h-72 bg-white rounded-2xl animate-pulse border border-slate-200" />
      </div>
    );
  }

  const pieConditionData = data.conditionStats.map(c => ({
    name: CONDITION_LABELS[c.kondisi] || c.kondisi,
    value: c.count,
    color: CONDITION_COLORS[c.kondisi] || '#64748b'
  }));

  const isGuru = user?.role_name === 'GURU';
  const isKepsekOrWakasek = user?.role_name === 'KEPALA_SEKOLAH' || user?.role_name === 'WAKIL_KEPALA_SEKOLAH';

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-slate-800">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-indigo-200 text-xs font-semibold backdrop-blur-xs mb-2">
            <span>Sistem Sarana & Prasarana</span>
            <span>&bull;</span>
            <span>{user?.role_display_name}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            Selamat Datang, {user?.full_name}
          </h2>
          <p className="text-xs text-slate-300 mt-1 max-w-xl">
            {isGuru
              ? 'Kelola pengajuan peminjaman barang dan reservasi ruangan pembelajaran dengan mudah.'
              : isKepsekOrWakasek
              ? 'Pantau total aset sarpras, valuasi nilai perolehan, rasio kelayakan, dan utilisasi fasilitas sekolah.'
              : 'Pantau inventaris barang per unit, persetujuan peminjaman, perbaikan aset, dan jadwal ruangan.'}
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {isGuru ? (
            <>
              <button
                onClick={() => onNavigate('peminjaman')}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl transition-all shadow-md flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Pinjam Barang
              </button>
              <button
                onClick={() => onNavigate('ruangan')}
                className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl transition-all border border-white/20 flex items-center gap-2"
              >
                <Calendar className="w-4 h-4" />
                Pesan Ruangan
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => onNavigate('inventaris')}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl transition-all shadow-md flex items-center gap-2"
              >
                <Package className="w-4 h-4" />
                Daftar Barang
              </button>
              {['ADMIN', 'OPERATOR', 'KEPALA_SEKOLAH', 'WAKIL_KEPALA_SEKOLAH', 'TENAGA_TEKNIS_TU'].includes(user?.role_name || '') ? (
                <button
                  onClick={() => onNavigate('peminjaman')}
                  className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl transition-all border border-white/20 flex items-center gap-2"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                  Peminjaman
                </button>
              ) : null}
              <button
                onClick={() => onNavigate('penempatan_kelas')}
                className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl transition-all border border-white/20 flex items-center gap-2 cursor-pointer"
              >
                <GraduationCap className="w-4 h-4 text-emerald-400" />
                Penempatan Kelas
              </button>
            </>
          )}
        </div>
      </div>

      {/* GURU SPECIFIC NOTICE / STATUS */}
      {isGuru && data.myStats && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600" />
                Peminjaman Aktif Saya
              </h3>
              <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold">
                {data.myStats.activeLoans.length} Transaksi
              </span>
            </div>
            {data.myStats.activeLoans.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">Anda tidak memiliki peminjaman barang aktif saat ini.</p>
            ) : (
              <div className="space-y-2.5">
                {data.myStats.activeLoans.map((l: any) => (
                  <div key={l.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-800">{l.nomor_transaksi}</div>
                      <div className="text-[11px] text-slate-500">Tenggat: {l.batas_pengembalian} ({l.total_barang} item)</div>
                    </div>
                    <LoanStatusBadge status={l.status} size="sm" />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-emerald-600" />
                Kepatuhan & Riwayat Penalti
              </h3>
              <ComplianceBadge status={user?.compliance_status || 'NORMAL'} />
            </div>
            <p className="text-xs text-slate-600 mb-3">
              Skor Pelanggaran: <span className="font-bold text-slate-800">{user?.violation_score || 0} Poin</span> (Kepatuhan teratur menjaga akses peminjaman Anda tetap lancar tanpa pembatasan).
            </p>
            {data.myStats.violations.length === 0 ? (
              <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Catatan bersih! Tidak ada riwayat pelanggaran atau denda.
              </div>
            ) : (
              <div className="space-y-2">
                {data.myStats.violations.map((v: any) => (
                  <div key={v.id} className="p-2.5 rounded-lg bg-rose-50 border border-rose-100 text-xs text-rose-800">
                    <div className="font-bold">{v.jenis_pelanggaran} (+{v.poin_penalti} poin)</div>
                    <div className="text-[11px] text-rose-600">{v.deskripsi} - {v.tanggal_kejadian}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOP KPI METRICS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Aset */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-indigo-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Aset Aktif</span>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-800">
              {data.metrics.totalAssets.toLocaleString('id-ID')}
            </span>
            <span className="text-xs text-slate-500">Unit Barang</span>
          </div>
          <div className="mt-2 text-xs text-slate-500 flex items-center gap-1">
            <span className="font-semibold text-slate-700">{data.metrics.totalRooms}</span> Ruangan terdaftar
          </div>
        </div>

        {/* Valuasi Aset */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-emerald-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Valuasi Nilai Perolehan</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <Coins className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1">
            <span className="text-lg sm:text-xl font-bold text-emerald-700 truncate">
              Rp {Number(data.metrics.totalAssetValuation).toLocaleString('id-ID')}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 flex items-center gap-1">
            <span className="text-emerald-600 font-semibold">Total Nilai Tercatat</span> di inventaris
          </div>
        </div>

        {/* Peminjaman Aktif */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-blue-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Peminjaman Aktif</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-blue-700">
              {data.metrics.activeLoans}
            </span>
            <span className="text-xs text-slate-500">Transaksi</span>
          </div>
          <div className="mt-2 text-xs text-slate-500 flex items-center justify-between">
            <span>Menunggu Approval: <strong className="text-amber-600">{data.metrics.waitingLoans}</strong></span>
            {data.metrics.overdueLoans > 0 && (
              <span className="text-rose-600 font-bold">Terlambat: {data.metrics.overdueLoans}</span>
            )}
          </div>
        </div>

        {/* Maintenance / Kerusakan */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-amber-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Perbaikan & Tiket</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <Wrench className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-amber-700">
              {data.metrics.activeMaintenance}
            </span>
            <span className="text-xs text-slate-500">Tiket Aktif</span>
          </div>
          <div className="mt-2 text-xs text-slate-500 flex items-center gap-1">
            <span>Aset Rusak Berat: <strong className="text-rose-600">{data.metrics.damagedAssets}</strong> unit</span>
          </div>
        </div>
      </div>

      {/* CHARTS SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Condition Pie Chart */}
        <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-800 mb-1">Kondisi Fisik Barang</h3>
            <p className="text-xs text-slate-500 mb-4">Rasio kelayakan operasional sarana sekolah</p>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieConditionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {pieConditionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: any) => [`${val} Unit`, 'Jumlah']}
                    contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-center">
            {data.conditionStats.map(c => (
              <div key={c.kondisi} className="p-2 rounded-xl bg-slate-50">
                <div className="text-[11px] font-semibold text-slate-500">{CONDITION_LABELS[c.kondisi]}</div>
                <div className="text-sm font-bold text-slate-800">{c.count}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Category Breakdown Bar Chart */}
        <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Distribusi Kategori Inventaris</h3>
              <p className="text-xs text-slate-500">Jumlah unit barang berdasarkan klasifikasi</p>
            </div>
            <button
              onClick={() => onNavigate('inventaris')}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold"
            >
              Lihat Semua &rarr;
            </button>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.categoryStats} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="kategori_nama"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  angle={-15}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                  formatter={(val: any) => [`${val} Unit`, 'Jumlah Aset']}
                />
                <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* BOTTOM SECTION: RECENT LOANS & TODAY'S ROOM SCHEDULE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Loans */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Transaksi Peminjaman Terkini</h3>
              <p className="text-xs text-slate-500">Aktivitas peminjaman multi-barang</p>
            </div>
            <button
              onClick={() => onNavigate('peminjaman')}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold"
            >
              Kelola &rarr;
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {data.recentLoans.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">Belum ada data peminjaman.</p>
            ) : (
              data.recentLoans.map(loan => (
                <div key={loan.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-800">{loan.nomor_transaksi}</div>
                    <div className="text-[11px] text-slate-500">
                      Peminjam: <strong className="text-slate-700">{loan.peminjam_nama}</strong> &bull; {loan.total_barang} item
                    </div>
                    <div className="text-[10px] text-slate-400">Tenggat: {loan.batas_pengembalian}</div>
                  </div>
                  <LoanStatusBadge status={loan.status} size="sm" />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Today's Room Reservations */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Jadwal Ruangan Hari Ini</h3>
              <p className="text-xs text-slate-500">Anti-bentrok jadwal laboratorium & aula</p>
            </div>
            <button
              onClick={() => onNavigate('ruangan')}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold"
            >
              Buka Kalender &rarr;
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {data.todayReservations.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-1 opacity-80" />
                Tidak ada reservasi ruangan aktif hari ini. Semua ruangan tersedia.
              </div>
            ) : (
              data.todayReservations.map(resv => (
                <div key={resv.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-indigo-700">{resv.ruangan_nama}</div>
                    <div className="text-xs font-medium text-slate-800">{resv.tujuan}</div>
                    <div className="text-[11px] text-slate-500">Pemohon: {resv.pemohon_nama}</div>
                  </div>
                  <div className="text-right">
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold font-mono">
                      {resv.jam_mulai} - {resv.jam_selesai}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
