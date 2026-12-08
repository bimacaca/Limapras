import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useRealtime } from '../../context/RealtimeContext';
import { api } from '../../api/client';
import { Maintenance } from '../../types';
import { DataTable, Column } from '../common/DataTable';
import { MaintenanceStatusBadge } from '../common/Badge';
import { MaintenanceFormModal } from './MaintenanceFormModal';
import { MaintenanceDetailModal } from './MaintenanceDetailModal';
import {
  Wrench,
  Plus,
  Filter,
  DollarSign,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Eye,
  FileSpreadsheet
} from 'lucide-react';
import * as XLSX from 'xlsx';

export const MaintenanceView: React.FC = () => {
  const { user, hasRole } = useAuth();
  const { showToast } = useToast();
  const { subscribe } = useRealtime();

  const [maintenanceList, setMaintenanceList] = useState<Maintenance[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [tingkatFilter, setTingkatFilter] = useState('');

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Maintenance | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await api.get<{ data: Maintenance[] }>('/maintenance', {
        status: statusFilter,
        tingkat_kerusakan: tingkatFilter
      });
      setMaintenanceList(res.data || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat data pemeliharaan.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, tingkatFilter]);

  // Real-time synchronization
  useEffect(() => {
    const unsub = subscribe('maintenance', () => {
      loadData();
    });
    return unsub;
  }, [subscribe, statusFilter, tingkatFilter]);

  const exportExcel = () => {
    if (maintenanceList.length === 0) {
      showToast('Tidak ada data pemeliharaan untuk diekspor.', 'error');
      return;
    }

    const rows = maintenanceList.map((m, i) => ({
      No: i + 1,
      'No. Laporan': m.nomor_laporan,
      'Nama Barang': m.nama_barang,
      'ID Barang': m.id_barang,
      'Ruangan': m.ruangan_nama || '-',
      'Jenis Kerusakan': m.jenis_kerusakan,
      'Tingkat': m.tingkat_kerusakan,
      'Teknisi': m.teknisi || m.vendor || '-',
      'Status': m.status,
      'Estimasi Biaya': m.estimasi_biaya || 0,
      'Biaya Aktual': m.biaya_aktual || 0,
      'Pelapor': m.pelapor_nama
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Pemeliharaan Aset');
    XLSX.writeFile(wb, `Laporan_Pemeliharaan_SMKN5_${new Date().toISOString().split('T')[0]}.xlsx`);
    showToast('Data pemeliharaan berhasil diekspor!', 'success');
  };

  const columns: Column<Maintenance>[] = [
    {
      key: 'nomor_laporan',
      header: 'No. Laporan',
      sortable: true,
      render: item => (
        <div>
          <div className="font-mono font-bold text-xs text-indigo-700">{item.nomor_laporan}</div>
          <div className="text-[10px] text-slate-400">{item.tanggal_laporan}</div>
        </div>
      )
    },
    {
      key: 'nama_barang',
      header: 'Aset & Ruangan',
      sortable: true,
      render: item => (
        <div>
          <div className="font-bold text-xs text-slate-800">{item.nama_barang}</div>
          <div className="text-[11px] text-slate-500 font-mono">
            {item.id_barang} &bull; {item.ruangan_nama || '-'}
          </div>
        </div>
      )
    },
    {
      key: 'jenis_kerusakan',
      header: 'Gejala & Kerusakan',
      render: item => (
        <div className="max-w-xs">
          <div className="font-semibold text-xs text-slate-800">{item.jenis_kerusakan}</div>
          <div className="text-[11px] text-slate-500 truncate">{item.deskripsi}</div>
        </div>
      )
    },
    {
      key: 'tingkat_kerusakan',
      header: 'Tingkat',
      sortable: true,
      align: 'center',
      render: item => {
        const isBerat = item.tingkat_kerusakan === 'Berat';
        const isSedang = item.tingkat_kerusakan === 'Sedang';
        return (
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
              isBerat
                ? 'bg-rose-100 text-rose-800'
                : isSedang
                ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {item.tingkat_kerusakan}
          </span>
        );
      }
    },
    {
      key: 'estimasi_biaya',
      header: 'Biaya Servis',
      sortable: true,
      align: 'right',
      render: item => (
        <div className="text-right">
          <div className="font-mono font-bold text-xs text-slate-800">
            Rp {Number(item.biaya_aktual || item.estimasi_biaya || 0).toLocaleString('id-ID')}
          </div>
          <div className="text-[10px] text-slate-400">
            {item.biaya_aktual ? 'Realisasi' : 'Estimasi'}
          </div>
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: item => <MaintenanceStatusBadge status={item.status} size="sm" />
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: item => (
        <button
          title="Detail & Update Status"
          onClick={e => {
            e.stopPropagation();
            setSelectedItem(item);
            setDetailModalOpen(true);
          }}
          className="p-1.5 rounded-lg hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 transition-colors"
        >
          <Eye className="w-4 h-4" />
        </button>
      )
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-600 text-white rounded-xl shadow-xs">
            <Wrench className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">Pemeliharaan & Perbaikan Sarana</h2>
            <p className="text-xs text-slate-500">
              Pelaporan kerusakan aset, penugasan teknisi, estimasi suku cadang, dan pemulihan kondisi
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
            Laporkan Kerusakan
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Status Pengerjaan</label>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white"
          >
            <option value="">Semua Status</option>
            <option value="DILAPORKAN">DILAPORKAN</option>
            <option value="DIAGNOSIS">DIAGNOSIS</option>
            <option value="DALAM_PERBAIKAN">DALAM PERBAIKAN</option>
            <option value="SELESAI">SELESAI</option>
            <option value="TIDAK_DAPAT_DIPERBAIKI">TIDAK DAPAT DIPERBAIKI</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Tingkat Kerusakan</label>
          <select
            value={tingkatFilter}
            onChange={e => setTingkatFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white"
          >
            <option value="">Semua Tingkat</option>
            <option value="Ringan">Ringan</option>
            <option value="Sedang">Sedang</option>
            <option value="Berat">Berat</option>
          </select>
        </div>
      </div>

      {/* Data Table */}
      <DataTable
        columns={columns}
        data={maintenanceList}
        loading={loading}
        pageSize={10}
        keyExtractor={m => m.id}
        searchPlaceholder="Cari nomor laporan, nama barang, jenis kerusakan..."
        onRowClick={item => {
          setSelectedItem(item);
          setDetailModalOpen(true);
        }}
        emptyTitle="Tidak Ada Tiket Perbaikan"
        emptyDescription="Seluruh aset sekolah dalam kondisi prima dan berfungsi normal."
      />

      {/* Modals */}
      <MaintenanceFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        onSuccess={loadData}
      />

      <MaintenanceDetailModal
        isOpen={detailModalOpen}
        onClose={() => {
          setDetailModalOpen(false);
          setSelectedItem(null);
        }}
        item={selectedItem}
        onStatusUpdated={loadData}
      />
    </div>
  );
};
