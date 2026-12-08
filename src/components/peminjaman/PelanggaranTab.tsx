import React, { useState, useEffect } from 'react';
import { Pelanggaran, ComplianceStatus } from '../../types';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DataTable, Column } from '../common/DataTable';
import { ComplianceBadge } from '../common/Badge';
import { ShieldAlert, CheckCircle2, AlertTriangle, User, Calendar } from 'lucide-react';

export const PelanggaranTab: React.FC = () => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const [violations, setViolations] = useState<Pelanggaran[]>([]);
  const [loading, setLoading] = useState(true);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const canManage = hasRole(['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU', 'KEPALA_SEKOLAH']);

  const loadViolations = async () => {
    try {
      setLoading(true);
      const res = await api.get<{ data: Pelanggaran[] }>('/peminjaman/violations/list');
      setViolations(res.data || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat catatan pelanggaran.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadViolations();
  }, []);

  const handleResolve = async (v: Pelanggaran) => {
    try {
      setResolvingId(v.id);
      await api.post(`/peminjaman/violations/resolve/${v.id}`, {
        catatan: 'Denda/ganti rugi telah diselesaikan atau dimaafkan oleh Kepala Sarpras'
      });
      showToast(`Pelanggaran untuk ${v.peminjam_nama} telah diselesaikan! Poin penalti dikurangi.`, 'success');
      loadViolations();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyelesaikan status pelanggaran.', 'error');
    } finally {
      setResolvingId(null);
    }
  };

  const columns: Column<Pelanggaran>[] = [
    {
      key: 'peminjam_nama',
      header: 'Nama Peminjam & Unit',
      sortable: true,
      render: item => (
        <div>
          <div className="font-bold text-xs text-slate-800">{item.peminjam_nama}</div>
          <div className="text-[11px] text-slate-500">{item.peminjam_nip || '-'} &bull; {item.peminjam_unit || 'Guru/Staf'}</div>
        </div>
      )
    },
    {
      key: 'jenis_pelanggaran',
      header: 'Jenis Pelanggaran',
      sortable: true,
      render: item => (
        <div>
          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-50 border border-rose-200 text-rose-700">
            {item.jenis_pelanggaran}
          </span>
          {item.hari_keterlambatan > 0 && (
            <span className="text-[10px] text-rose-600 block mt-0.5">
              Terlambat: {item.hari_keterlambatan} Hari
            </span>
          )}
        </div>
      )
    },
    {
      key: 'deskripsi',
      header: 'Keterangan & Transaksi',
      render: item => (
        <div className="max-w-xs">
          <div className="text-xs text-slate-700">{item.deskripsi}</div>
          {item.nomor_transaksi && (
            <div className="text-[10px] text-indigo-600 font-mono mt-0.5">
              Ref: #{item.nomor_transaksi}
            </div>
          )}
        </div>
      )
    },
    {
      key: 'poin_penalti',
      header: 'Poin Penalti',
      sortable: true,
      align: 'center',
      render: item => (
        <div className="text-center">
          <span className="font-bold text-sm text-rose-600">+{item.poin_penalti}</span>
          <span className="text-[10px] text-slate-400 block">Poin</span>
        </div>
      )
    },
    {
      key: 'tanggal_kejadian',
      header: 'Tanggal',
      sortable: true,
      render: item => (
        <div className="text-xs text-slate-600 font-mono">
          {item.tanggal_kejadian?.split(' ')[0] || item.created_at?.split(' ')[0]}
        </div>
      )
    },
    {
      key: 'status_penyelesaian',
      header: 'Status',
      sortable: true,
      render: item => {
        const isPending = item.status_penyelesaian === 'PENDING';
        return (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
              isPending
                ? 'bg-amber-50 border border-amber-200 text-amber-800'
                : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
            }`}
          >
            {isPending ? 'Belum Selesai' : 'Terselesaikan'}
          </span>
        );
      }
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: item => {
        if (!canManage || item.status_penyelesaian !== 'PENDING') return null;
        return (
          <button
            onClick={() => handleResolve(item)}
            disabled={resolvingId === item.id}
            className="px-3 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-lg border border-emerald-200 transition-colors disabled:opacity-50 flex items-center gap-1"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {resolvingId === item.id ? 'Memproses...' : 'Selesaikan Denda'}
          </button>
        );
      }
    }
  ];

  return (
    <div className="space-y-4">
      {/* Alert Ribbon */}
      <div className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-rose-600 text-white rounded-xl">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold">Kebijakan Kepatuhan & Penalti Sarpras</h4>
            <p className="text-xs text-slate-300">
              Sistem mencatat keterlambatan pengembalian dan kerusakan barang untuk menjaga integritas aset sekolah.
            </p>
          </div>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={violations}
        loading={loading}
        pageSize={10}
        keyExtractor={v => v.id}
        searchPlaceholder="Cari nama peminjam, jenis pelanggaran..."
        emptyTitle="Tidak Ada Catatan Pelanggaran"
        emptyDescription="Seluruh peminjaman barang berjalan dengan tertib dan mematuhi batas waktu."
      />
    </div>
  );
};
