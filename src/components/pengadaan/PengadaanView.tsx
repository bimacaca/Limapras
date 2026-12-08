import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useRealtime } from '../../context/RealtimeContext';
import { api } from '../../api/client';
import { Pengadaan, KategoriBarang, Ruangan } from '../../types';
import { DataTable, Column } from '../common/DataTable';
import { PengadaanFormModal } from './PengadaanFormModal';
import {
  ShoppingBag,
  Plus,
  FileSpreadsheet,
  FileText,
  DollarSign,
  Package,
  Calendar,
  Building,
  CheckCircle2,
  Printer
} from 'lucide-react';
import * as XLSX from 'xlsx';

export const PengadaanView: React.FC = () => {
  const { user, hasRole } = useAuth();
  const { showToast } = useToast();
  const { subscribe } = useRealtime();

  const [procurementList, setProcurementList] = useState<Pengadaan[]>([]);
  const [kategoriList, setKategoriList] = useState<KategoriBarang[]>([]);
  const [ruanganList, setRuanganList] = useState<Ruangan[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);

  const canManage = hasRole(['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU']);

  const loadData = async () => {
    try {
      setLoading(true);
      const [procRes, masterRes] = await Promise.all([
        api.get<{ data: Pengadaan[] }>('/pengadaan'),
        api.get<any>('/master/initial-data')
      ]);

      setProcurementList(procRes.data || []);
      setKategoriList(masterRes.kategori || []);
      setRuanganList(masterRes.ruangan || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat data pengadaan.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Real-time synchronization
  useEffect(() => {
    const unsub = subscribe('pengadaan', () => {
      loadData();
    });
    return unsub;
  }, [subscribe]);

  const exportExcel = () => {
    if (procurementList.length === 0) {
      showToast('Tidak ada data pengadaan untuk diekspor.', 'error');
      return;
    }

    const rows = procurementList.map((p, i) => ({
      No: i + 1,
      'No. Pengadaan': p.nomor_pengadaan,
      'Tanggal Perolehan': p.tanggal,
      'Sumber Dana': p.sumber_dana,
      'Cara Perolehan': p.cara_perolehan,
      'Penyedia / Vendor': p.vendor || '-',
      'No. BAST': p.nomor_bast || '-',
      'Total Nilai (Rp)': p.total_nilai || 0,
      'Unit Aset Tercatat': p.total_unit_terdaftar || 0,
      'Keterangan': p.keterangan || '-'
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Pengadaan Sarpras');
    XLSX.writeFile(wb, `Laporan_Pengadaan_SMKN5_${new Date().toISOString().split('T')[0]}.xlsx`);
    showToast('Data pengadaan berhasil diekspor!', 'success');
  };

  const columns: Column<Pengadaan>[] = [
    {
      key: 'nomor_pengadaan',
      header: 'No. Pengadaan & BAST',
      sortable: true,
      render: item => (
        <div>
          <div className="font-mono font-bold text-xs text-indigo-700">{item.nomor_pengadaan}</div>
          <div className="text-[10px] text-slate-500 font-mono">BAST: {item.nomor_bast || '-'}</div>
        </div>
      )
    },
    {
      key: 'sumber_dana',
      header: 'Sumber Dana & Perolehan',
      sortable: true,
      render: item => (
        <div>
          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            {item.sumber_dana}
          </span>
          <div className="text-[11px] text-slate-500 mt-1">{item.cara_perolehan}</div>
        </div>
      )
    },
    {
      key: 'vendor',
      header: 'Vendor / Penyedia',
      sortable: true,
      render: item => (
        <div>
          <div className="font-semibold text-xs text-slate-800">{item.vendor || '-'}</div>
          <div className="text-[10px] text-slate-400">Kontrak: {item.nomor_kontrak || '-'}</div>
        </div>
      )
    },
    {
      key: 'total_unit_terdaftar',
      header: 'Unit Diterima',
      sortable: true,
      align: 'center',
      render: item => (
        <div className="text-center">
          <span className="font-bold text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
            {item.total_unit_terdaftar || 0} Unit
          </span>
        </div>
      )
    },
    {
      key: 'total_nilai',
      header: 'Total Nilai Anggaran',
      sortable: true,
      align: 'right',
      render: item => (
        <div className="text-right">
          <div className="font-mono font-bold text-xs text-slate-800">
            Rp {Number(item.total_nilai || 0).toLocaleString('id-ID')}
          </div>
          <div className="text-[10px] text-slate-400">{item.tanggal}</div>
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: item => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          {item.status || 'SELESAI'}
        </span>
      )
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-600 text-white rounded-xl shadow-xs">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">Pengadaan Sarana & Prasarana</h2>
            <p className="text-xs text-slate-500">
              Pencatatan paket belanja BOS, BOPD, DAK, verifikasi BAST, dan batch generation barcode aset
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

          {canManage && (
            <button
              onClick={() => setFormModalOpen(true)}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Paket Pengadaan Baru
            </button>
          )}
        </div>
      </div>

      {/* Main Table */}
      <DataTable
        columns={columns}
        data={procurementList}
        loading={loading}
        pageSize={10}
        keyExtractor={p => p.id}
        searchPlaceholder="Cari nomor pengadaan, vendor, BAST, sumber dana..."
        emptyTitle="Belum Ada Paket Pengadaan"
        emptyDescription="Registrasikan paket pengadaan barang baru untuk mengenerate otomatis label dan nomor inventaris."
      />

      {/* Form Modal */}
      <PengadaanFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        onSuccess={loadData}
        kategoriList={kategoriList}
        ruanganList={ruanganList}
      />
    </div>
  );
};
