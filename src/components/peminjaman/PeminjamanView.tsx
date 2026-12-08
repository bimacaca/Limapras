import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useRealtime } from '../../context/RealtimeContext';
import { api } from '../../api/client';
import { Peminjaman, LoanStatus } from '../../types';
import { DataTable, Column } from '../common/DataTable';
import { LoanStatusBadge } from '../common/Badge';
import { PeminjamanFormModal } from './PeminjamanFormModal';
import { PeminjamanDetailModal } from './PeminjamanDetailModal';
import { PengembalianModal } from './PengembalianModal';
import { PerpanjanganModal } from './PerpanjanganModal';
import { PelanggaranTab } from './PelanggaranTab';
import {
  ArrowLeftRight,
  Plus,
  Clock,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  ShieldAlert,
  Calendar,
  Eye,
  FileCheck,
  RotateCcw
} from 'lucide-react';
import * as XLSX from 'xlsx';

export const PeminjamanView: React.FC = () => {
  const { user, hasRole } = useAuth();
  const { showToast } = useToast();
  const { subscribe } = useRealtime();

  const [activeMainTab, setActiveMainTab] = useState<'loans' | 'violations'>('loans');
  const [loans, setLoans] = useState<Peminjaman[]>([]);
  const [loading, setLoading] = useState(true);

  // Status Filter
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [filterType, setFilterType] = useState<'all' | 'active' | 'overdue'>('all');

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedLoanDetail, setSelectedLoanDetail] = useState<Peminjaman | null>(null);

  const [pengembalianModalOpen, setPengembalianModalOpen] = useState(false);
  const [loanForReturn, setLoanForReturn] = useState<Peminjaman | null>(null);

  const [perpanjanganModalOpen, setPerpanjanganModalOpen] = useState(false);
  const [loanForExtension, setLoanForExtension] = useState<Peminjaman | null>(null);

  const canApprove = hasRole(['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU', 'KEPALA_SEKOLAH']);

  const loadLoans = async () => {
    try {
      setLoading(true);
      const params: any = {};
      if (statusFilter) params.status = statusFilter;
      if (filterType !== 'all') params.filter_type = filterType;

      const res = await api.get<{ data: Peminjaman[] }>('/peminjaman', params);
      setLoans(res.data || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat data peminjaman.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeMainTab === 'loans') {
      loadLoans();
    }
  }, [statusFilter, filterType, activeMainTab]);

  // Real-time synchronization
  useEffect(() => {
    const unsub = subscribe('peminjaman', (event) => {
      loadLoans();
    });
    return unsub;
  }, [subscribe, statusFilter, filterType]);

  const exportExcel = () => {
    if (loans.length === 0) {
      showToast('Tidak ada data peminjaman untuk diekspor.', 'error');
      return;
    }

    const rows = loans.map((l, i) => ({
      No: i + 1,
      'No. Transaksi': l.nomor_transaksi,
      'Nama Peminjam': l.peminjam_nama,
      'Unit / Bagian': l.peminjam_unit || '-',
      'Tujuan Pinjam': l.tujuan,
      'Jumlah Barang': l.total_barang || l.items?.length || 0,
      'Tanggal Pengajuan': l.tanggal_pengajuan,
      'Tanggal Mulai': l.tanggal_mulai,
      'Batas Pengembalian': l.batas_pengembalian,
      'Status Peminjaman': l.status,
      'Disetujui Oleh': l.disetujui_oleh_nama || '-'
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Peminjaman SMKN 5');
    XLSX.writeFile(workbook, `Peminjaman_SMKN5_${new Date().toISOString().split('T')[0]}.xlsx`);
    showToast('Laporan peminjaman berhasil diunduh dalam format Excel!', 'success');
  };

  const overdueLoans = loans.filter(l => {
    if (l.status === 'OVERDUE') return true;
    if (l.status === 'BORROWED' && l.batas_pengembalian) {
      const deadline = new Date(l.batas_pengembalian.length === 10 ? `${l.batas_pengembalian}T23:59:59` : l.batas_pengembalian);
      return Date.now() > deadline.getTime();
    }
    return false;
  });

  const getLateDaysText = (batas: string) => {
    if (!batas) return null;
    const deadline = new Date(batas.length === 10 ? `${batas}T23:59:59` : batas);
    const diffMs = Date.now() - deadline.getTime();
    if (diffMs <= 0) return null;
    const days = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    return `${days} hari`;
  };

  // Table Columns
  const columns: Column<Peminjaman>[] = [
    {
      key: 'nomor_transaksi',
      header: 'No. Transaksi',
      sortable: true,
      render: item => (
        <div>
          <div className="font-mono font-bold text-xs text-indigo-700">{item.nomor_transaksi}</div>
          <div className="text-[10px] text-slate-400 font-mono">{item.tanggal_pengajuan?.split(' ')[0]}</div>
        </div>
      )
    },
    {
      key: 'peminjam_nama',
      header: 'Peminjam',
      sortable: true,
      render: item => (
        <div>
          <div className="font-bold text-xs text-slate-800">{item.peminjam_nama}</div>
          <div className="text-[11px] text-slate-500">{item.peminjam_unit || 'Guru/Staf'}</div>
        </div>
      )
    },
    {
      key: 'tujuan',
      header: 'Keperluan & Barang',
      render: item => (
        <div>
          <div className="font-medium text-xs text-slate-800 truncate max-w-xs">{item.tujuan}</div>
          <div className="text-[11px] text-indigo-600 font-semibold">
            {item.total_barang || item.items?.length || 0} Unit Barang Dipinjam
          </div>
        </div>
      )
    },
    {
      key: 'batas_pengembalian',
      header: 'Jadwal & Deadline',
      sortable: true,
      render: item => {
        const isOverdue = item.status === 'OVERDUE' || (item.status === 'BORROWED' && getLateDaysText(item.batas_pengembalian) !== null);
        const lateDays = getLateDaysText(item.batas_pengembalian);

        return (
          <div className="space-y-0.5">
            <div className="text-xs text-slate-700">Mulai: {item.tanggal_mulai}</div>
            <div className={`text-xs font-bold ${isOverdue ? 'text-rose-600 font-extrabold' : 'text-slate-900'}`}>
              Batas: {item.batas_pengembalian}
            </div>
            {isOverdue && (
              <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                <span>Terlambat {lateDays || '1 hari'}</span>
              </div>
            )}
          </div>
        );
      }
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: item => <LoanStatusBadge status={item.status} size="sm" />
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: item => (
        <div className="flex items-center justify-end gap-1.5" onClick={e => e.stopPropagation()}>
          <button
            title="Lihat Detail"
            onClick={() => {
              setSelectedLoanDetail(item);
              setDetailModalOpen(true);
            }}
            className="p-1.5 rounded-lg hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>

          {/* Quick Return button if borrowed */}
          {canApprove && (item.status === 'BORROWED' || item.status === 'OVERDUE' || item.status === 'RETURN_REQUESTED') && (
            <button
              title="Proses Pengembalian"
              onClick={() => {
                setLoanForReturn(item);
                setPengembalianModalOpen(true);
              }}
              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-lg border border-emerald-200 transition-colors flex items-center gap-1"
            >
              <FileCheck className="w-3.5 h-3.5" />
              Kembalikan
            </button>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-600 text-white rounded-xl shadow-xs">
            <ArrowLeftRight className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">Sirkulasi & Peminjaman Barang</h2>
            <p className="text-xs text-slate-500">
              Peminjaman multi-barang, tracking tenggat waktu, verifikasi pengembalian, dan penegakan kepatuhan
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={exportExcel}
            className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-xl border border-emerald-200 shadow-xs transition-colors flex items-center gap-2"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            Ekspor Excel
          </button>

          <button
            onClick={() => setFormModalOpen(true)}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Ajukan Peminjaman
          </button>
        </div>
      </div>

      {/* Main Mode Toggle Tabs */}
      <div className="flex border-b border-slate-200 text-xs font-bold gap-6">
        <button
          onClick={() => setActiveMainTab('loans')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 ${
            activeMainTab === 'loans'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ArrowLeftRight className="w-4 h-4" />
          Daftar Peminjaman Aktif & Riwayat
          {overdueLoans.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-600 text-white animate-pulse">
              {overdueLoans.length} Terlambat
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveMainTab('violations')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 ${
            activeMainTab === 'violations'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShieldAlert className="w-4 h-4 text-rose-600" />
          Catatan Kepatuhan & Pelanggaran
        </button>
      </div>

      {activeMainTab === 'loans' ? (
        <div className="space-y-4">
          {/* Overdue Warning Alert Banner */}
          {overdueLoans.length > 0 && (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-900 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-rose-600 text-white rounded-xl shadow-xs shrink-0 mt-0.5 sm:mt-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-rose-950">
                    Peringatan Keterlambatan Pengembalian Aset ({overdueLoans.length} Transaksi)
                  </h4>
                  <p className="text-xs text-rose-700 mt-0.5">
                    Terdapat peminjaman yang telah melampaui batas tanggal pengembalian dan belum diserahkan kembali. Harap segera lakukan follow up atau proses pengembalian.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setFilterType('overdue');
                  setStatusFilter('');
                }}
                className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors shrink-0 shadow-xs"
              >
                Lihat Transaksi Terlambat
              </button>
            </div>
          )}

          {/* Quick Filter Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => {
                  setFilterType('all');
                  setStatusFilter('');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  filterType === 'all' && !statusFilter
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Semua Transaksi
              </button>
              <button
                onClick={() => {
                  setFilterType('active');
                  setStatusFilter('');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  filterType === 'active'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Peminjaman Aktif
              </button>
              <button
                onClick={() => {
                  setFilterType('overdue');
                  setStatusFilter('');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  filterType === 'overdue'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>Terlambat (Overdue)</span>
                {overdueLoans.length > 0 && (
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                    filterType === 'overdue' ? 'bg-white text-rose-700' : 'bg-rose-600 text-white'
                  }`}>
                    {overdueLoans.length}
                  </span>
                )}
              </button>
            </div>

            {/* Status Dropdown Filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Status Spesifik:</span>
              <select
                value={statusFilter}
                onChange={e => {
                  setStatusFilter(e.target.value);
                  setFilterType('all');
                }}
                className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
              >
                <option value="">Semua Status</option>
                <option value="WAITING_APPROVAL">Menunggu Persetujuan</option>
                <option value="APPROVED">Disetujui (Siap Ambil)</option>
                <option value="BORROWED">Sedang Dipinjam</option>
                <option value="RETURN_REQUESTED">Menunggu Pengembalian</option>
                <option value="RETURNED">Selesai Dikembalikan</option>
                <option value="OVERDUE">Terlambat</option>
                <option value="REJECTED">Ditolak</option>
              </select>
            </div>
          </div>

          {/* Loans DataTable */}
          <DataTable
            columns={columns}
            data={loans}
            loading={loading}
            pageSize={10}
            keyExtractor={l => l.id}
            searchPlaceholder="Cari nomor transaksi, nama peminjam, keperluan..."
            onRowClick={item => {
              setSelectedLoanDetail(item);
              setDetailModalOpen(true);
            }}
          />
        </div>
      ) : (
        <PelanggaranTab />
      )}

      {/* Modals */}
      <PeminjamanFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        onSuccess={loadLoans}
      />

      <PeminjamanDetailModal
        isOpen={detailModalOpen}
        onClose={() => {
          setDetailModalOpen(false);
          setSelectedLoanDetail(null);
        }}
        loan={selectedLoanDetail}
        onStatusUpdated={loadLoans}
        onOpenPengembalian={l => {
          setLoanForReturn(l);
          setPengembalianModalOpen(true);
        }}
        onOpenPerpanjangan={l => {
          setLoanForExtension(l);
          setPerpanjanganModalOpen(true);
        }}
      />

      <PengembalianModal
        isOpen={pengembalianModalOpen}
        onClose={() => {
          setPengembalianModalOpen(false);
          setLoanForReturn(null);
        }}
        onSuccess={loadLoans}
        loan={loanForReturn}
      />

      <PerpanjanganModal
        isOpen={perpanjanganModalOpen}
        onClose={() => {
          setPerpanjanganModalOpen(false);
          setLoanForExtension(null);
        }}
        onSuccess={loadLoans}
        loan={loanForExtension}
      />
    </div>
  );
};
