import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useRealtime } from '../../context/RealtimeContext';
import { api } from '../../api/client';
import { Barang, KategoriBarang, Ruangan, KondisiBarang } from '../../types';
import { DataTable, Column } from '../common/DataTable';
import { KondisiBadge, StatusOperasionalBadge } from '../common/Badge';
import { ConfirmationModal } from '../common/ConfirmationModal';
import { BarangDetailModal } from './BarangDetailModal';
import { BarangFormModal } from './BarangFormModal';
import { PerpindahanModal } from './PerpindahanModal';
import { PrintLabelModal } from './PrintLabelModal';
import { QRScannerModal } from './QRScannerModal';
import { ImportBarangModal } from './ImportBarangModal';
import {
  Package,
  Plus,
  QrCode,
  Printer,
  Download,
  Filter,
  ArrowLeftRight,
  Wrench,
  Eye,
  Edit2,
  Trash2,
  FileSpreadsheet,
  UploadCloud,
  Layers,
  Coins
} from 'lucide-react';
import * as XLSX from 'xlsx';

export const InventarisView: React.FC = () => {
  const { user, hasRole, hasPermission } = useAuth();
  const { showToast } = useToast();
  const { subscribe } = useRealtime();

  const [barangList, setBarangList] = useState<Barang[]>([]);
  const [kategoriList, setKategoriList] = useState<KategoriBarang[]>([]);
  const [ruanganList, setRuanganList] = useState<Ruangan[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedKategori, setSelectedKategori] = useState<string>('');
  const [selectedRuangan, setSelectedRuangan] = useState<string>('');
  const [selectedKondisi, setSelectedKondisi] = useState<string>('');
  const [selectedStatusOperasional, setSelectedStatusOperasional] = useState<string>('');
  const [selectedBorrowable, setSelectedBorrowable] = useState<string>('');

  // Modals state
  const [selectedBarangDetail, setSelectedBarangDetail] = useState<Barang | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [barangToEdit, setBarangToEdit] = useState<Barang | null>(null);

  const [perpindahanModalOpen, setPerpindahanModalOpen] = useState(false);
  const [barangToMove, setBarangToMove] = useState<Barang | null>(null);

  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [barangToPrint, setBarangToPrint] = useState<Barang[]>([]);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [qrScannerOpen, setQrScannerOpen] = useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [barangToDelete, setBarangToDelete] = useState<Barang | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canManage = hasRole(['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU']);

  const loadMasterData = async () => {
    try {
      const masterRes = await api.get<any>('/master/initial-data');
      setKategoriList(masterRes.kategori || masterRes.categories || []);
      setRuanganList(masterRes.ruangan || masterRes.rooms || []);
    } catch (err) {
      console.error('Failed to load master filter data', err);
    }
  };

  const loadBarang = async () => {
    try {
      setLoading(true);
      const barangRes = await api.get<{ data: Barang[] }>('/barang', {
        kategori_id: selectedKategori,
        ruangan_id: selectedRuangan,
        kondisi: selectedKondisi,
        status_operasional: selectedStatusOperasional,
        is_borrowable: selectedBorrowable,
      });
      setBarangList(barangRes.data || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat data inventaris.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMasterData();
  }, []);

  useEffect(() => {
    loadBarang();
  }, [selectedKategori, selectedRuangan, selectedKondisi, selectedStatusOperasional, selectedBorrowable]);

  // Real-time synchronization for inventory assets
  useEffect(() => {
    const unsub = subscribe('barang', (event) => {
      loadBarang();
    });
    return unsub;
  }, [subscribe, selectedKategori, selectedRuangan, selectedKondisi, selectedStatusOperasional, selectedBorrowable]);

  const handleDelete = async () => {
    if (!barangToDelete) return;
    try {
      setDeleting(true);
      await api.delete(`/barang/${barangToDelete.id}`);
      showToast(`Aset ${barangToDelete.nama_barang} (${barangToDelete.id_barang}) berhasil dihapus.`, 'success');
      setDeleteModalOpen(false);
      setBarangToDelete(null);
      loadBarang();
    } catch (err: any) {
      showToast(err.message || 'Gagal menghapus aset.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const exportExcel = () => {
    if (barangList.length === 0) {
      showToast('Tidak ada data barang untuk diekspor.', 'error');
      return;
    }

    const rows = barangList.map((b, i) => ({
      No: i + 1,
      'ID Registrasi': b.id_barang,
      'Kode Barang': b.kode_barang,
      'Nama Barang': b.nama_barang,
      'Kategori': b.kategori_nama || '-',
      'Merk': b.merk || '-',
      'Tipe / Model': b.tipe || '-',
      'No. Seri / Pabrik': b.nomor_pabrik || '-',
      'Ruangan Lokasi': b.ruangan_nama || '-',
      'Gedung': b.gedung_nama || '-',
      'Kondisi': b.kondisi === 'B' ? 'Baik' : b.kondisi === 'KB' ? 'Kurang Baik' : 'Rusak Berat',
      'Status Operasional': b.status_operasional,
      'Tahun Perolehan': b.tahun_perolehan,
      'Sumber Dana': b.sumber_dana || 'BOS',
      'Harga Satuan (Rp)': b.harga_satuan,
      'Dapat Dipinjam': b.is_borrowable === 1 ? 'Ya' : 'Tidak',
      'Keterangan': b.keterangan || '-'
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Inventaris SMKN 5');
    XLSX.writeFile(workbook, `Inventaris_SMKN5_${new Date().toISOString().split('T')[0]}.xlsx`);
    showToast('Data inventaris berhasil diunduh dalam format Excel!', 'success');
  };

  // Table Columns Definition
  const columns: Column<Barang>[] = [
    {
      key: 'id_barang',
      header: 'ID / Kode Aset',
      sortable: true,
      render: item => (
        <div>
          <div className="font-mono font-bold text-xs text-indigo-700">{item.id_barang}</div>
          <div className="font-mono text-[10px] text-slate-400">{item.kode_barang}</div>
        </div>
      )
    },
    {
      key: 'nama_barang',
      header: 'Nama Barang & Spesifikasi',
      sortable: true,
      render: item => (
        <div>
          <div className="font-bold text-xs text-slate-800">{item.nama_barang}</div>
          <div className="text-[11px] text-slate-500">
            {item.merk ? `${item.merk} ` : ''}
            {item.tipe ? `• ${item.tipe} ` : ''}
            {item.kategori_nama ? `(${item.kategori_nama})` : ''}
          </div>
        </div>
      )
    },
    {
      key: 'ruangan_nama',
      header: 'Ruangan / Lokasi',
      sortable: true,
      render: item => (
        <div>
          <div className="font-semibold text-xs text-slate-800">{item.ruangan_nama || '-'}</div>
          <div className="text-[10px] text-slate-400">{item.gedung_nama || '-'} {item.posisi ? `• ${item.posisi}` : ''}</div>
        </div>
      )
    },
    {
      key: 'kondisi',
      header: 'Kondisi',
      sortable: true,
      render: item => <KondisiBadge kondisi={item.kondisi} size="sm" />
    },
    {
      key: 'status_operasional',
      header: 'Status',
      sortable: true,
      render: item => <StatusOperasionalBadge status={item.status_operasional} size="sm" />
    },
    {
      key: 'harga_satuan',
      header: 'Nilai Satuan',
      sortable: true,
      align: 'right',
      render: item => (
        <div className="text-right">
          <div className="font-mono text-xs font-semibold text-slate-800">
            Rp {Number(item.harga_satuan || 0).toLocaleString('id-ID')}
          </div>
          <div className="text-[10px] text-slate-400">Tahun: {item.tahun_perolehan}</div>
        </div>
      )
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: item => (
        <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
          <button
            title="Lihat Rincian & Riwayat"
            onClick={() => {
              setSelectedBarangDetail(item);
              setDetailModalOpen(true);
            }}
            className="p-1.5 rounded-lg hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>

          {canManage && (
            <>
              <button
                title="Cetak Label QR"
                onClick={() => {
                  setBarangToPrint([item]);
                  setPrintModalOpen(true);
                }}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors"
              >
                <Printer className="w-4 h-4" />
              </button>

              <button
                title="Mutasi / Pindah Ruangan"
                onClick={() => {
                  setBarangToMove(item);
                  setPerpindahanModalOpen(true);
                }}
                className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-600 hover:text-blue-600 transition-colors"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>

              <button
                title="Ubah Data Barang"
                onClick={() => {
                  setBarangToEdit(item);
                  setFormModalOpen(true);
                }}
                className="p-1.5 rounded-lg hover:bg-amber-50 text-slate-600 hover:text-amber-600 transition-colors"
              >
                <Edit2 className="w-4 h-4" />
              </button>

              <button
                title="Hapus Aset"
                onClick={() => {
                  setBarangToDelete(item);
                  setDeleteModalOpen(true);
                }}
                className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      )
    }
  ];

  const totalAssetValuation = barangList.reduce((acc, curr) => acc + (Number(curr.harga_satuan) || 0), 0);

  return (
    <div className="space-y-6">
      {/* Top Banner Stats */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-600 text-white rounded-xl shadow-xs">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">Manajemen Inventaris & Aset Sekolah</h2>
            <p className="text-xs text-slate-500">
              Pelacakan individual {barangList.length} unit sarana & prasarana dengan kode unik QR
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setQrScannerOpen(true)}
            className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 shadow-xs transition-colors flex items-center gap-2"
          >
            <QrCode className="w-4 h-4 text-indigo-600" />
            Scan QR
          </button>

          {canManage && (
            <>
              <button
                onClick={() => {
                  setBarangToPrint(barangList);
                  setPrintModalOpen(true);
                }}
                className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 shadow-xs transition-colors flex items-center gap-2"
              >
                <Printer className="w-4 h-4 text-slate-600" />
                Cetak Semua Label
              </button>

              <button
                onClick={() => setImportModalOpen(true)}
                className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-xl border border-indigo-200 shadow-xs transition-colors flex items-center gap-2"
              >
                <UploadCloud className="w-4 h-4 text-indigo-600" />
                Impor Data Excel
              </button>

              <button
                onClick={exportExcel}
                className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-xl border border-emerald-200 shadow-xs transition-colors flex items-center gap-2"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                Ekspor Excel
              </button>

              <button
                onClick={() => {
                  setBarangToEdit(null);
                  setFormModalOpen(true);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Tambah Barang
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filter Ribbon */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Filter Kategori</label>
          <select
            value={selectedKategori}
            onChange={e => setSelectedKategori(e.target.value)}
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
          >
            <option value="">Semua Kategori</option>
            {kategoriList.map(k => (
              <option key={k.id} value={k.id}>
                {k.nama} ({k.kode})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Filter Ruangan</label>
          <select
            value={selectedRuangan}
            onChange={e => setSelectedRuangan(e.target.value)}
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
          >
            <option value="">Semua Ruangan</option>
            {ruanganList.map(r => (
              <option key={r.id} value={r.id}>
                {r.nama} ({r.gedung_nama || 'Gedung'})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Kondisi Fisik</label>
          <select
            value={selectedKondisi}
            onChange={e => setSelectedKondisi(e.target.value)}
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
          >
            <option value="">Semua Kondisi</option>
            <option value="B">Baik (B)</option>
            <option value="KB">Kurang Baik (KB)</option>
            <option value="RB">Rusak Berat (RB)</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Status Operasional</label>
          <select
            value={selectedStatusOperasional}
            onChange={e => setSelectedStatusOperasional(e.target.value)}
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
          >
            <option value="">Semua Status</option>
            <option value="Tersedia">Tersedia</option>
            <option value="Dipinjam">Dipinjam</option>
            <option value="Dalam Perbaikan">Dalam Perbaikan</option>
            <option value="Rusak">Rusak</option>
            <option value="Tidak Layak Pakai">Tidak Layak Pakai</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Izin Pinjam</label>
          <select
            value={selectedBorrowable}
            onChange={e => setSelectedBorrowable(e.target.value)}
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
          >
            <option value="">Semua Izin</option>
            <option value="1">Dapat Dipinjam</option>
            <option value="0">Tidak Dapat Dipinjam</option>
          </select>
        </div>
      </div>

      {/* Main DataTable */}
      <DataTable
        columns={columns}
        data={barangList}
        loading={loading}
        pageSize={12}
        keyExtractor={b => b.id}
        searchPlaceholder="Cari nama barang, merk, nomor seri, ID registrasi..."
        onRowClick={item => {
          setSelectedBarangDetail(item);
          setDetailModalOpen(true);
        }}
      />

      {/* Modals */}
      <BarangDetailModal
        isOpen={detailModalOpen}
        onClose={() => {
          setDetailModalOpen(false);
          setSelectedBarangDetail(null);
        }}
        barangId={selectedBarangDetail?.id || null}
        onEdit={b => {
          setDetailModalOpen(false);
          setBarangToEdit(b);
          setFormModalOpen(true);
        }}
        onPerpindahan={b => {
          setDetailModalOpen(false);
          setBarangToMove(b);
          setPerpindahanModalOpen(true);
        }}
        onPrintLabel={b => {
          setBarangToPrint([b]);
          setPrintModalOpen(true);
        }}
      />

      <BarangFormModal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setBarangToEdit(null);
        }}
        onSuccess={loadBarang}
        barangToEdit={barangToEdit}
        kategoriList={kategoriList}
        ruanganList={ruanganList}
      />

      <PerpindahanModal
        isOpen={perpindahanModalOpen}
        onClose={() => {
          setPerpindahanModalOpen(false);
          setBarangToMove(null);
        }}
        onSuccess={loadBarang}
        barang={barangToMove}
        ruanganList={ruanganList}
      />

      <PrintLabelModal
        isOpen={printModalOpen}
        onClose={() => {
          setPrintModalOpen(false);
          setBarangToPrint([]);
        }}
        barangList={barangToPrint}
      />

      <ImportBarangModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onSuccess={() => {
          loadBarang();
          loadMasterData();
        }}
      />

      <QRScannerModal
        isOpen={qrScannerOpen}
        onClose={() => setQrScannerOpen(false)}
        onSelectBarang={b => {
          setSelectedBarangDetail(b);
          setDetailModalOpen(true);
        }}
      />

      <ConfirmationModal
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setBarangToDelete(null);
        }}
        onConfirm={handleDelete}
        title="Hapus Aset Inventaris"
        message={`Apakah Anda yakin ingin menghapus "${barangToDelete?.nama_barang}" (${barangToDelete?.id_barang})? Tindakan ini akan dicatat dalam jejak audit.`}
        confirmText="Ya, Hapus Aset"
      />
    </div>
  );
};
