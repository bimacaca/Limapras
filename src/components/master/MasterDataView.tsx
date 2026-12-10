import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useRealtime } from '../../context/RealtimeContext';
import { api } from '../../api/client';
import { KategoriBarang, Gedung, Jurusan } from '../../types';
import { DataTable, Column } from '../common/DataTable';
import { Modal } from '../common/Modal';
import { ConfirmationModal } from '../common/ConfirmationModal';
import { GedungFormModal } from '../ruangan/GedungFormModal';
import { GedungDetailModal } from './GedungDetailModal';
import { JurusanFormModal } from './JurusanFormModal';
import { JurusanDetailModal } from './JurusanDetailModal';
import {
  Database,
  Building,
  Tag,
  Plus,
  Layers,
  GraduationCap,
  CheckCircle2,
  Package,
  Eye,
  Edit2,
  Trash2,
  AlertTriangle,
  FileText,
  DoorClosed,
  UserCheck,
  Users,
  Bookmark
} from 'lucide-react';

export const MasterDataView: React.FC = () => {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const { subscribe } = useRealtime();

  const [activeTab, setActiveTab] = useState<'gedung' | 'jurusan' | 'kategori'>('gedung');
  const [kategoriList, setKategoriList] = useState<KategoriBarang[]>([]);
  const [gedungList, setGedungList] = useState<Gedung[]>([]);
  const [jurusanList, setJurusanList] = useState<Jurusan[]>([]);
  const [loading, setLoading] = useState(true);

  // Kategori Form Modal
  const [kategoriModalOpen, setKategoriModalOpen] = useState(false);
  const [kategoriToEdit, setKategoriToEdit] = useState<KategoriBarang | null>(null);
  const [katKode, setKatKode] = useState('');
  const [katNama, setKatNama] = useState('');
  const [katDeskripsi, setKatDeskripsi] = useState('');
  const [submittingKat, setSubmittingKat] = useState(false);
  const [kategoriToDelete, setKategoriToDelete] = useState<KategoriBarang | null>(null);

  // Gedung Modals
  const [gedungFormOpen, setGedungFormOpen] = useState(false);
  const [gedungToEdit, setGedungToEdit] = useState<Gedung | null>(null);
  const [selectedGedungForDetail, setSelectedGedungForDetail] = useState<Gedung | null>(null);
  const [gedungToDelete, setGedungToDelete] = useState<Gedung | null>(null);

  // Jurusan Modals
  const [jurusanFormOpen, setJurusanFormOpen] = useState(false);
  const [jurusanToEdit, setJurusanToEdit] = useState<Jurusan | null>(null);
  const [selectedJurusanForDetail, setSelectedJurusanForDetail] = useState<Jurusan | null>(null);
  const [jurusanToDelete, setJurusanToDelete] = useState<Jurusan | null>(null);

  const canManage = hasRole(['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU']);

  const loadData = async () => {
    try {
      setLoading(true);
      const [katRes, gdgRes, jurRes] = await Promise.all([
        api.get<{ data: KategoriBarang[] }>('/master/kategori'),
        api.get<{ data: Gedung[] }>('/master/gedung'),
        api.get<{ data: Jurusan[] }>('/master/jurusan')
      ]);
      setKategoriList(katRes.data || []);
      setGedungList(gdgRes.data || []);
      setJurusanList(jurRes.data || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat master data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Listen to realtime changes across clients
  useEffect(() => {
    const unsub = subscribe('all', () => {
      loadData();
    });
    return unsub;
  }, [subscribe]);

  // Open Kategori Add / Edit Modal
  const handleOpenKategoriForm = (kat?: KategoriBarang) => {
    if (kat) {
      setKategoriToEdit(kat);
      setKatKode(kat.kode || '');
      setKatNama(kat.nama || '');
      setKatDeskripsi(kat.deskripsi || '');
    } else {
      setKategoriToEdit(null);
      setKatKode('');
      setKatNama('');
      setKatDeskripsi('');
    }
    setKategoriModalOpen(true);
  };

  const handleSaveKategori = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!katKode.trim() || !katNama.trim()) return;

    try {
      setSubmittingKat(true);
      if (kategoriToEdit) {
        await api.put(`/master/kategori/${kategoriToEdit.id}`, {
          kode: katKode.trim().toUpperCase(),
          nama: katNama.trim(),
          deskripsi: katDeskripsi.trim()
        });
        showToast('Kategori barang berhasil diperbarui!', 'success');
      } else {
        await api.post('/master/kategori', {
          kode: katKode.trim().toUpperCase(),
          nama: katNama.trim(),
          deskripsi: katDeskripsi.trim()
        });
        showToast('Kategori barang baru berhasil ditambahkan!', 'success');
      }
      setKategoriModalOpen(false);
      setKategoriToEdit(null);
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan kategori.', 'error');
    } finally {
      setSubmittingKat(false);
    }
  };

  const handleDeleteKategori = async () => {
    if (!kategoriToDelete) return;
    try {
      await api.delete(`/master/kategori/${kategoriToDelete.id}`);
      showToast(`Kategori ${kategoriToDelete.nama} berhasil dihapus.`, 'success');
      setKategoriToDelete(null);
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Gagal menghapus kategori.', 'error');
    }
  };

  // Delete Gedung Action
  const handleDeleteGedung = async () => {
    if (!gedungToDelete) return;
    try {
      await api.delete(`/master/gedung/${gedungToDelete.id}`);
      showToast(`Gedung ${gedungToDelete.nama} berhasil dihapus.`, 'success');
      setGedungToDelete(null);
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Gagal menghapus gedung.', 'error');
    }
  };

  // Delete Jurusan Action
  const handleDeleteJurusan = async () => {
    if (!jurusanToDelete) return;
    try {
      await api.delete(`/master/jurusan/${jurusanToDelete.id}`);
      showToast(`Program keahlian ${jurusanToDelete.nama} (${jurusanToDelete.singkatan}) berhasil dihapus.`, 'success');
      setJurusanToDelete(null);
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Gagal menghapus jurusan.', 'error');
    }
  };

  // Gedung Columns
  const gedungColumns: Column<Gedung>[] = [
    {
      key: 'kode',
      header: 'Kode Gedung',
      sortable: true,
      render: item => (
        <button
          onClick={() => setSelectedGedungForDetail(item)}
          className="font-mono font-bold text-xs text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg border border-indigo-200 cursor-pointer transition-colors"
          title="Klik untuk melihat detail gedung"
        >
          {item.kode}
        </button>
      )
    },
    {
      key: 'nama',
      header: 'Nama Gedung / Blok',
      sortable: true,
      render: item => (
        <div
          onClick={() => setSelectedGedungForDetail(item)}
          className="font-bold text-xs text-slate-800 hover:text-indigo-600 cursor-pointer transition-colors flex items-center gap-1.5"
        >
          <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>{item.nama}</span>
        </div>
      )
    },
    {
      key: 'total_lantai',
      header: 'Lantai',
      sortable: true,
      align: 'center',
      render: item => (
        <div className="text-center font-bold text-xs text-slate-700 flex items-center justify-center gap-1">
          <Layers className="w-3.5 h-3.5 text-slate-400" />
          <span>{item.total_lantai} Lt</span>
        </div>
      )
    },
    {
      key: 'total_ruangan',
      header: 'Total Ruangan',
      sortable: true,
      align: 'center',
      render: item => (
        <div className="text-center font-bold text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 inline-block">
          {item.total_ruangan || 0} Ruangan
        </div>
      )
    },
    {
      key: 'deskripsi',
      header: 'Keterangan',
      render: item => (
        <div className="text-xs text-slate-600 line-clamp-1 max-w-xs">{item.deskripsi || '-'}</div>
      )
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'center',
      render: item => (
        <div className="flex items-center justify-center gap-1.5">
          <button
            onClick={() => setSelectedGedungForDetail(item)}
            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
            title="Lihat Detail & Daftar Ruangan Gedung"
          >
            <Eye className="w-4 h-4" />
          </button>

          {canManage && (
            <>
              <button
                onClick={() => {
                  setGedungToEdit(item);
                  setGedungFormOpen(true);
                }}
                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                title="Ubah Data Gedung"
              >
                <Edit2 className="w-4 h-4" />
              </button>

              <button
                onClick={() => setGedungToDelete(item)}
                className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                title="Hapus Gedung"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      )
    }
  ];

  // Jurusan Columns
  const jurusanColumns: Column<Jurusan>[] = [
    {
      key: 'singkatan',
      header: 'Singkatan & Kode',
      sortable: true,
      render: item => (
        <div className="items-center">
          <button
            onClick={() => setSelectedJurusanForDetail(item)}
            className="font-mono font-bold text-xs text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg border border-indigo-200 cursor-pointer transition-colors"
            title="Klik untuk melihat detail jurusan">{item.singkatan}</button>

        </div>
      )
    },
    {
      key: 'nama',
      header: 'Program Kompetensi Keahlian',
      sortable: true,
      render: item => (
        <div className="max-w-md">
          <button
            onClick={() => setSelectedJurusanForDetail(item)}
            className="font-bold text-xs text-slate-800 hover:text-indigo-600 transition-colors text-left block cursor-pointer"
          >
            {item.nama}
          </button>
          <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
            {item.deskripsi || 'Belum ada deskripsi profil kompetensi'}
          </p>
        </div>
      )
    },
    {
      key: 'kepala_jurusan_nama',
      header: 'Kepala Jurusan',
      sortable: true,
      render: item => (
        <div>
          {item.kepala_jurusan_nama ? (
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center text-xs font-bold shrink-0">
                <UserCheck className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-xs text-slate-800 truncate">
                  {item.kepala_jurusan_nama}
                </p>
                <p className="text-[10px] text-slate-500 truncate">
                  {item.kepala_jurusan_nip ? `NIP: ${item.kepala_jurusan_nip}` : 'Ketua Program Keahlian'}
                </p>
              </div>
            </div>
          ) : (
            <span className="text-[11px] text-slate-400 italic bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 inline-block">
              Belum ditentukan
            </span>
          )}
        </div>
      )
    },
    {
      key: 'total_kelas',
      header: 'Rombel',
      sortable: true,
      align: 'center',
      render: item => (
        <div className="text-center">
          <span className="font-bold text-xs text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-200 inline-block">
            {item.total_kelas || 0} Kelas
          </span>
        </div>
      )
    },
    {
      key: 'total_siswa',
      header: 'Total Siswa',
      sortable: true,
      align: 'center',
      render: item => (
        <div className="text-center font-bold text-xs text-slate-800">
          {item.total_siswa || 0} Siswa
        </div>
      )
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'center',
      render: item => (
        <div className="flex items-center justify-center gap-1.5">
          <button
            onClick={() => setSelectedJurusanForDetail(item)}
            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
            title="Lihat Detail & Daftar Rombel Kelas"
          >
            <Eye className="w-4 h-4" />
          </button>

          {canManage && (
            <>
              <button
                onClick={() => {
                  setJurusanToEdit(item);
                  setJurusanFormOpen(true);
                }}
                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                title="Ubah Program Keahlian & Setting Kajur"
              >
                <Edit2 className="w-4 h-4" />
              </button>

              <button
                onClick={() => setJurusanToDelete(item)}
                className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                title="Hapus Jurusan"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      )
    }
  ];

  // Kategori Columns
  const kategoriColumns: Column<KategoriBarang>[] = [
    {
      key: 'kode',
      header: 'Kode Klasifikasi',
      sortable: true,
      render: item => (
        <span className="font-mono font-bold text-xs text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200">
          {item.kode}
        </span>
      )
    },
    {
      key: 'nama',
      header: 'Nama Golongan Kategori',
      sortable: true,
      render: item => (
        <div className="font-bold text-xs text-slate-800">{item.nama}</div>
      )
    },
    {
      key: 'deskripsi',
      header: 'Deskripsi & Lingkup Barang',
      render: item => (
        <div className="text-xs text-slate-600 max-w-sm">{item.deskripsi || '-'}</div>
      )
    },
    {
      key: 'total_aset',
      header: 'Aset Terdata',
      sortable: true,
      align: 'center',
      render: item => (
        <div className="text-center font-bold text-xs text-slate-800">
          {item.total_aset || 0} Unit
        </div>
      )
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'center',
      render: item => (
        <div className="flex items-center justify-center gap-1.5">
          {canManage && (
            <>
              <button
                onClick={() => handleOpenKategoriForm(item)}
                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                title="Ubah Kategori"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setKategoriToDelete(item)}
                className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                title="Hapus Kategori"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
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
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">Master Data & Pengaturan Lokasi</h2>
            <p className="text-xs text-slate-500">
              Pengaturan denah gedung & ruangan, kompetensi program keahlian (jurusan), dan kode klasifikasi KIB SMKN 5 Tangerang
            </p>
          </div>
        </div>

        {canManage && (
          <div className="flex items-center gap-2">
            {activeTab === 'gedung' && (
              <button
                onClick={() => {
                  setGedungToEdit(null);
                  setGedungFormOpen(true);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Gedung
              </button>
            )}
            {activeTab === 'jurusan' && (
              <button
                onClick={() => {
                  setJurusanToEdit(null);
                  setJurusanFormOpen(true);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Program Keahlian
              </button>
            )}
            {activeTab === 'kategori' && (
              <button
                onClick={() => handleOpenKategoriForm()}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Kategori
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Tabs (3 Tabs) */}
      <div className="flex border-b border-slate-200 text-xs font-bold gap-6 overflow-x-auto">
        <button
          onClick={() => setActiveTab('gedung')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'gedung'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Building className="w-4 h-4" />
          Gedung & Denah Lokasi ({gedungList.length})
        </button>

        <button
          onClick={() => setActiveTab('jurusan')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'jurusan'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          Konsentrasi Keahlian (Jurusan) ({jurusanList.length})
        </button>

        <button
          onClick={() => setActiveTab('kategori')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
            activeTab === 'kategori'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Tag className="w-4 h-4" />
          Golongan Kategori Aset ({kategoriList.length})
        </button>
      </div>

      {/* Table Data for Active Tab */}
      {activeTab === 'gedung' && (
        <DataTable
          columns={gedungColumns}
          data={gedungList}
          loading={loading}
          pageSize={10}
          keyExtractor={g => g.id}
          searchPlaceholder="Cari nama gedung, kode, atau keterangan lokasi..."
        />
      )}

      {activeTab === 'jurusan' && (
        <DataTable
          columns={jurusanColumns}
          data={jurusanList}
          loading={loading}
          pageSize={10}
          keyExtractor={j => j.id}
          searchPlaceholder="Cari nama jurusan, singkatan, kode, atau nama kepala jurusan..."
        />
      )}

      {activeTab === 'kategori' && (
        <DataTable
          columns={kategoriColumns}
          data={kategoriList}
          loading={loading}
          pageSize={10}
          keyExtractor={k => k.id}
          searchPlaceholder="Cari nama kategori atau kode klasifikasi..."
        />
      )}

      {/* Gedung Detail Modal */}
      <GedungDetailModal
        gedung={selectedGedungForDetail}
        isOpen={Boolean(selectedGedungForDetail)}
        onClose={() => setSelectedGedungForDetail(null)}
        onEdit={(g) => {
          setGedungToEdit(g);
          setGedungFormOpen(true);
        }}
        onDelete={(g) => {
          setGedungToDelete(g);
        }}
        canManage={canManage}
      />

      {/* Gedung Add / Edit Form Modal */}
      <GedungFormModal
        isOpen={gedungFormOpen}
        onClose={() => {
          setGedungFormOpen(false);
          setGedungToEdit(null);
        }}
        onSuccess={loadData}
        gedungToEdit={gedungToEdit}
      />

      {/* Gedung Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(gedungToDelete)}
        onClose={() => setGedungToDelete(null)}
        onConfirm={handleDeleteGedung}
        title="Hapus Data Gedung"
        message={
          gedungToDelete
            ? `Apakah Anda yakin ingin menghapus gedung "${gedungToDelete.nama}" (${gedungToDelete.kode})? Gedung yang masih memiliki ruangan aktif tidak dapat dihapus.`
            : ''
        }
        confirmText="Hapus Gedung"
        variant="danger"
      />

      {/* Jurusan Detail Modal */}
      <JurusanDetailModal
        jurusan={selectedJurusanForDetail}
        isOpen={Boolean(selectedJurusanForDetail)}
        onClose={() => setSelectedJurusanForDetail(null)}
        onEdit={(j) => {
          setJurusanToEdit(j);
          setJurusanFormOpen(true);
        }}
        onDelete={(j) => {
          setJurusanToDelete(j);
        }}
        canManage={canManage}
      />

      {/* Jurusan Add / Edit Form Modal */}
      <JurusanFormModal
        isOpen={jurusanFormOpen}
        onClose={() => {
          setJurusanFormOpen(false);
          setJurusanToEdit(null);
        }}
        onSuccess={loadData}
        jurusanToEdit={jurusanToEdit}
      />

      {/* Jurusan Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(jurusanToDelete)}
        onClose={() => setJurusanToDelete(null)}
        onConfirm={handleDeleteJurusan}
        title="Hapus Program Keahlian"
        message={
          jurusanToDelete
            ? `Apakah Anda yakin ingin menghapus program keahlian "${jurusanToDelete.nama}" (${jurusanToDelete.singkatan})? Jurusan yang masih memiliki data rombel kelas tidak dapat dihapus.`
            : ''
        }
        confirmText="Hapus Jurusan"
        variant="danger"
      />

      {/* Kategori Add / Edit Modal */}
      <Modal
        isOpen={kategoriModalOpen}
        onClose={() => {
          setKategoriModalOpen(false);
          setKategoriToEdit(null);
        }}
        title={kategoriToEdit ? 'Ubah Golongan Kategori' : 'Tambah Golongan Kategori Baru'}
        subtitle="Mendefinisikan kode klasifikasi aset barang"
        maxWidth="md"
      >
        <form onSubmit={handleSaveKategori} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Kode Klasifikasi <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={katKode}
              onChange={e => setKatKode(e.target.value)}
              placeholder="Contoh: KOMP, MEUB, ELEK, OTOMOTIF"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono uppercase bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Nama Golongan Kategori <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={katNama}
              onChange={e => setKatNama(e.target.value)}
              placeholder="Contoh: Peralatan Komputer & Jaringan"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Deskripsi Lingkup Barang</label>
            <textarea
              rows={3}
              value={katDeskripsi}
              onChange={e => setKatDeskripsi(e.target.value)}
              placeholder="PC Desktop, Laptop, Router Mikrotik, Switch Hub, Server..."
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setKategoriModalOpen(false);
                setKategoriToEdit(null);
              }}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submittingKat}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-xs disabled:opacity-50 flex items-center gap-1.5"
            >
              {submittingKat ? 'Menyimpan...' : kategoriToEdit ? 'Simpan Perubahan' : 'Simpan Kategori'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Kategori Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(kategoriToDelete)}
        onClose={() => setKategoriToDelete(null)}
        onConfirm={handleDeleteKategori}
        title="Hapus Kategori Barang"
        message={
          kategoriToDelete
            ? `Apakah Anda yakin ingin menghapus kategori "${kategoriToDelete.nama}" (${kategoriToDelete.kode})? Kategori yang masih memiliki aset terdata tidak dapat dihapus.`
            : ''
        }
        confirmText="Hapus Kategori"
        variant="danger"
      />
    </div>
  );
};
