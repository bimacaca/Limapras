import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useRealtime } from '../../context/RealtimeContext';
import { api } from '../../api/client';
import { Ruangan, Gedung, ReservasiRuangan } from '../../types';
import { DataTable, Column } from '../common/DataTable';
import { ConfirmationModal } from '../common/ConfirmationModal';
import { RuanganFormModal } from './RuanganFormModal';
import { ReservasiFormModal } from './ReservasiFormModal';
import { RuanganDetailModal } from './RuanganDetailModal';
import { ReservasiDetailModal } from './ReservasiDetailModal';
import { GedungFormModal } from './GedungFormModal';
import {
  DoorClosed,
  Building,
  Calendar,
  Clock,
  Plus,
  Eye,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  CheckCheck,
  Ban,
  Users,
  Layers,
  Filter
} from 'lucide-react';

export const RuanganView: React.FC = () => {
  const { user, hasRole } = useAuth();
  const { showToast } = useToast();
  const { subscribe } = useRealtime();

  const [activeTab, setActiveTab] = useState<'ruangan' | 'reservasi'>('ruangan');
  const [ruanganList, setRuanganList] = useState<Ruangan[]>([]);
  const [gedungList, setGedungList] = useState<Gedung[]>([]);
  const [reservations, setReservations] = useState<ReservasiRuangan[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedGedung, setSelectedGedung] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedResvStatus, setSelectedResvStatus] = useState('');

  // Modals
  const [ruanganFormOpen, setRuanganFormOpen] = useState(false);
  const [ruanganToEdit, setRuanganToEdit] = useState<Ruangan | null>(null);

  const [gedungFormOpen, setGedungFormOpen] = useState(false);
  const [gedungToEdit, setGedungToEdit] = useState<Gedung | null>(null);

  const [reservasiFormOpen, setReservasiFormOpen] = useState(false);
  const [initialReservasiRoomId, setInitialReservasiRoomId] = useState<string | undefined>(undefined);

  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedRoomDetailId, setSelectedRoomDetailId] = useState<string | null>(null);

  const [reservasiDetailModalOpen, setReservasiDetailModalOpen] = useState(false);
  const [selectedReservationDetail, setSelectedReservationDetail] = useState<ReservasiRuangan | null>(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [roomToDelete, setRoomToDelete] = useState<Ruangan | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canManage = hasRole(['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU', 'WAKIL_KEPALA_SEKOLAH']);

  const loadData = async () => {
    try {
      setLoading(true);
      const [roomsRes, masterRes, resvRes] = await Promise.all([
        api.get<{ data: Ruangan[] }>('/ruangan', {
          gedung_id: selectedGedung,
          status: selectedStatus
        }),
        api.get<any>('/master/initial-data'),
        api.get<{ data: ReservasiRuangan[] }>('/ruangan/reservasi/list')
      ]);

      setRuanganList(roomsRes.data || []);
      setGedungList(masterRes.gedung || []);
      setReservations(resvRes.data || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat data ruangan & reservasi.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedGedung, selectedStatus]);

  // Real-time synchronization for rooms and reservations
  useEffect(() => {
    const unsub = subscribe('ruangan', (event) => {
      loadData();
    });
    return unsub;
  }, [subscribe, selectedGedung, selectedStatus]);

  const handleDeleteRoom = async () => {
    if (!roomToDelete) return;
    try {
      setDeleting(true);
      await api.delete(`/ruangan/${roomToDelete.id}`);
      showToast(`Ruangan ${roomToDelete.nama} berhasil dinonaktifkan.`, 'success');
      setDeleteModalOpen(false);
      setRoomToDelete(null);
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Gagal menghapus ruangan.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleApproveReservation = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      await api.post(`/ruangan/reservasi/${id}/approve`, { status });
      showToast(status === 'APPROVED' ? 'Reservasi ruangan disetujui!' : 'Reservasi ditolak.', 'info');
      setReservasiDetailModalOpen(false);
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Gagal memproses reservasi.', 'error');
    }
  };

  const handleCompleteReservation = async (id: string) => {
    try {
      await api.post(`/ruangan/reservasi/${id}/complete`, {});
      showToast('Pemakaian ruangan ditandai telah selesai.', 'success');
      setReservasiDetailModalOpen(false);
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyelesaikan reservasi.', 'error');
    }
  };

  const handleCancelReservation = async (id: string) => {
    try {
      await api.put(`/ruangan/reservasi/${id}/cancel`, {});
      showToast('Reservasi ruangan berhasil dibatalkan.', 'info');
      setReservasiDetailModalOpen(false);
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Gagal membatalkan reservasi.', 'error');
    }
  };

  const handleDeleteReservation = async (id: string) => {
    if (!confirm('Apakah Anda yakin ingin menghapus data reservasi ini?')) return;
    try {
      await api.delete(`/ruangan/reservasi/${id}`);
      showToast('Data reservasi berhasil dihapus.', 'success');
      setReservasiDetailModalOpen(false);
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Gagal menghapus reservasi.', 'error');
    }
  };

  const filteredReservations = reservations.filter(r => {
    if (!selectedResvStatus) return true;
    return r.status === selectedResvStatus;
  });

  // Columns for Ruangan
  const roomColumns: Column<Ruangan>[] = [
    {
      key: 'kode',
      header: 'Kode & Ruangan',
      sortable: true,
      render: item => (
        <div>
          <div className="font-bold text-xs text-slate-800">{item.nama}</div>
          <div className="font-mono text-[10px] text-indigo-700 font-semibold">{item.kode}</div>
        </div>
      )
    },
    {
      key: 'gedung_nama',
      header: 'Gedung & Lokasi',
      sortable: true,
      render: item => (
        <div>
          <div className="font-semibold text-xs text-slate-800">{item.gedung_nama || '-'}</div>
          <div className="text-[10px] text-slate-500">Lantai {item.lantai} &bull; {item.jenis}</div>
        </div>
      )
    },
    {
      key: 'kapasitas',
      header: 'Kapasitas',
      sortable: true,
      align: 'center',
      render: item => (
        <div className="text-center">
          <span className="font-bold text-xs text-slate-800">{item.kapasitas}</span>
          <span className="text-[10px] text-slate-400 block">Orang</span>
        </div>
      )
    },
    {
      key: 'total_aset',
      header: 'Sarana / Aset',
      sortable: true,
      align: 'center',
      render: item => (
        <div className="text-center">
          <span className="font-bold text-xs text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
            {item.total_aset || 0} Unit
          </span>
        </div>
      )
    },
    {
      key: 'penanggung_jawab_nama',
      header: 'Penanggung Jawab',
      sortable: true,
      render: item => (
        <div className="text-xs text-slate-700">
          <div className="font-medium">{item.penanggung_jawab_nama || 'Kepala Sarpras'}</div>
          {item.penanggung_jawab_phone && (
            <div className="text-[10px] text-slate-400 font-mono">{item.penanggung_jawab_phone}</div>
          )}
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: item => (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
            item.status === 'TERSEDIA'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : item.status === 'DIGUNAKAN'
              ? 'bg-blue-50 text-blue-800 border-blue-200'
              : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}
        >
          {item.status}
        </span>
      )
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: item => (
        <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
          <button
            title="Lihat Rincian & KIR"
            onClick={() => {
              setSelectedRoomDetailId(item.id);
              setDetailModalOpen(true);
            }}
            className="p-1.5 rounded-lg hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>

          <button
            title="Booking Ruangan Ini"
            onClick={() => {
              setInitialReservasiRoomId(item.id);
              setReservasiFormOpen(true);
            }}
            className="p-1.5 rounded-lg hover:bg-emerald-50 text-slate-600 hover:text-emerald-600 transition-colors"
          >
            <Calendar className="w-4 h-4" />
          </button>

          {canManage && (
            <>
              <button
                title="Ubah Ruangan"
                onClick={() => {
                  setRuanganToEdit(item);
                  setRuanganFormOpen(true);
                }}
                className="p-1.5 rounded-lg hover:bg-amber-50 text-slate-600 hover:text-amber-600 transition-colors"
              >
                <Edit2 className="w-4 h-4" />
              </button>

              <button
                title="Hapus Ruangan"
                onClick={() => {
                  setRoomToDelete(item);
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

  // Columns for Reservasi
  const resvColumns: Column<ReservasiRuangan>[] = [
    {
      key: 'nomor_reservasi',
      header: 'No. Booking',
      sortable: true,
      render: item => (
        <div className="font-mono font-bold text-xs text-indigo-700">
          {item.nomor_reservasi}
        </div>
      )
    },
    {
      key: 'ruangan_nama',
      header: 'Ruangan',
      sortable: true,
      render: item => (
        <div>
          <div className="font-bold text-xs text-slate-800">{item.ruangan_nama}</div>
          <div className="text-[10px] text-slate-500">{item.gedung_nama || '-'}</div>
        </div>
      )
    },
    {
      key: 'pemohon_nama',
      header: 'Pemohon / Guru',
      sortable: true,
      render: item => (
        <div>
          <div className="font-bold text-xs text-slate-800">{item.pemohon_nama}</div>
          <div className="text-[11px] text-slate-500">{item.pemohon_unit || 'Guru'}</div>
        </div>
      )
    },
    {
      key: 'tujuan',
      header: 'Keperluan & Kegiatan',
      render: item => (
        <div className="text-xs text-slate-700 max-w-xs">{item.tujuan}</div>
      )
    },
    {
      key: 'tanggal',
      header: 'Jadwal Waktu',
      sortable: true,
      render: item => (
        <div>
          <div className="text-xs font-semibold text-slate-800">{item.tanggal}</div>
          <div className="text-xs font-mono text-indigo-700 font-bold">
            {item.jam_mulai} - {item.jam_selesai}
          </div>
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: item => {
        const isApproved = item.status === 'APPROVED';
        const isPending = item.status === 'PENDING';
        const isCompleted = item.status === 'COMPLETED';
        const isCancelled = item.status === 'CANCELLED';
        return (
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
              isApproved
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : isPending
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : isCompleted
                ? 'bg-blue-50 text-blue-800 border-blue-200'
                : isCancelled
                ? 'bg-slate-100 text-slate-700 border-slate-300'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            {item.status === 'APPROVED' ? 'DISETUJUI' : item.status === 'PENDING' ? 'PENDING' : item.status === 'COMPLETED' ? 'SELESAI' : item.status === 'CANCELLED' ? 'BATAL' : item.status}
          </span>
        );
      }
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: item => {
        const isOwner = user?.id === item.pemohon_id;
        return (
          <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
            <button
              onClick={() => {
                setSelectedReservationDetail(item);
                setReservasiDetailModalOpen(true);
              }}
              className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition-colors"
              title="Lihat Detail Reservasi"
            >
              <Eye className="w-4 h-4" />
            </button>

            {item.status === 'PENDING' && canManage && (
              <>
                <button
                  onClick={() => handleApproveReservation(item.id, 'APPROVED')}
                  className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition-colors"
                  title="Setujui Booking Ruangan"
                >
                  <CheckCircle2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleApproveReservation(item.id, 'REJECTED')}
                  className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 transition-colors"
                  title="Tolak Booking Ruangan"
                >
                  <XCircle className="w-4 h-4" />
                </button>
              </>
            )}

            {item.status === 'APPROVED' && (canManage || isOwner) && (
              <button
                onClick={() => handleCompleteReservation(item.id)}
                className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors"
                title="Tandai Pemakaian Selesai"
              >
                <CheckCheck className="w-4 h-4" />
              </button>
            )}

            {(item.status === 'PENDING' || item.status === 'APPROVED') && (canManage || isOwner) && (
              <button
                onClick={() => handleCancelReservation(item.id)}
                className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 transition-colors"
                title="Batalkan Booking"
              >
                <Ban className="w-4 h-4" />
              </button>
            )}

            {canManage && (
              <button
                onClick={() => handleDeleteReservation(item.id)}
                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 transition-colors"
                title="Hapus Data Reservasi"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        );
      }
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-600 text-white rounded-xl shadow-xs">
            <DoorClosed className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">Manajemen Ruangan & Kalender Jadwal</h2>
            <p className="text-xs text-slate-500">
              Pengelolaan {ruanganList.length} ruang kelas, laboratorium, aula, dan sistem reservasi anti-bentrok
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => {
              setInitialReservasiRoomId(undefined);
              setReservasiFormOpen(true);
            }}
            className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 shadow-xs transition-colors flex items-center gap-2"
          >
            <Calendar className="w-4 h-4 text-indigo-600" />
            Pesan Ruangan
          </button>

          {canManage && (
            <>
              <button
                onClick={() => {
                  setGedungToEdit(null);
                  setGedungFormOpen(true);
                }}
                className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2"
              >
                <Building className="w-4 h-4 text-emerald-600" />
                Tambah Gedung
              </button>

              <button
                onClick={() => {
                  setRuanganToEdit(null);
                  setRuanganFormOpen(true);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Tambah Ruangan
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Tabs */}
      <div className="flex border-b border-slate-200 text-xs font-bold gap-6">
        <button
          onClick={() => setActiveTab('ruangan')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'ruangan'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Building className="w-4 h-4" />
          Daftar Gedung & Ruangan ({ruanganList.length})
        </button>
        <button
          onClick={() => setActiveTab('reservasi')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'reservasi'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Clock className="w-4 h-4 text-indigo-600" />
          Jadwal Reservasi Ruangan ({reservations.length})
        </button>
      </div>

      {activeTab === 'ruangan' ? (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <div>
                <select
                  value={selectedGedung}
                  onChange={e => setSelectedGedung(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white"
                >
                  <option value="">Semua Gedung</option>
                  {gedungList.map(g => (
                    <option key={g.id} value={g.id}>
                      {g.nama} ({g.kode})
                    </option>
                  ))}
                </select>
              </div>

              {canManage && (
                <button
                  onClick={() => {
                    setGedungToEdit(null);
                    setGedungFormOpen(true);
                  }}
                  className="px-2.5 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 border border-indigo-200 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Tambah Gedung / Blok Baru"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Gedung Baru
                </button>
              )}

              <div>
                <select
                  value={selectedStatus}
                  onChange={e => setSelectedStatus(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white"
                >
                  <option value="">Semua Status Ruangan</option>
                  <option value="TERSEDIA">TERSEDIA</option>
                  <option value="DIGUNAKAN">DIGUNAKAN</option>
                  <option value="PEMELIHARAAN">PEMELIHARAAN</option>
                </select>
              </div>
            </div>
          </div>

          <DataTable
            columns={roomColumns}
            data={ruanganList}
            loading={loading}
            pageSize={10}
            keyExtractor={r => r.id}
            searchPlaceholder="Cari nama ruangan, kode, jenis..."
            onRowClick={item => {
              setSelectedRoomDetailId(item.id);
              setDetailModalOpen(true);
            }}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Filters for Reservasi */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <Filter className="w-3.5 h-3.5 text-indigo-600" />
                Filter Status:
              </div>
              <div>
                <select
                  value={selectedResvStatus}
                  onChange={e => setSelectedResvStatus(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white"
                >
                  <option value="">Semua Status Reservasi</option>
                  <option value="APPROVED">DISETUJUI / AKTIF</option>
                  <option value="PENDING">MENUNGGU VERIFIKASI</option>
                  <option value="COMPLETED">SELESAI DIPAKAI</option>
                  <option value="CANCELLED">DIBATALKAN</option>
                  <option value="REJECTED">DITOLAK</option>
                </select>
              </div>
            </div>

            <div className="text-xs text-slate-500">
              Total {filteredReservations.length} data jadwal reservasi
            </div>
          </div>

          <DataTable
            columns={resvColumns}
            data={filteredReservations}
            loading={loading}
            pageSize={10}
            keyExtractor={resv => resv.id}
            searchPlaceholder="Cari nomor booking, ruangan, pemohon..."
            emptyTitle="Belum Ada Reservasi"
            emptyDescription="Ajukan jadwal pemakaian laboratorium atau aula untuk praktikum dan kegiatan sekolah."
            onRowClick={item => {
              setSelectedReservationDetail(item);
              setReservasiDetailModalOpen(true);
            }}
          />
        </div>
      )}

      {/* Modals */}
      <RuanganFormModal
        isOpen={ruanganFormOpen}
        onClose={() => {
          setRuanganFormOpen(false);
          setRuanganToEdit(null);
        }}
        onSuccess={loadData}
        ruanganToEdit={ruanganToEdit}
        gedungList={gedungList}
        onGedungCreated={loadData}
      />

      <GedungFormModal
        isOpen={gedungFormOpen}
        onClose={() => {
          setGedungFormOpen(false);
          setGedungToEdit(null);
        }}
        onSuccess={loadData}
        gedungToEdit={gedungToEdit}
      />

      <ReservasiFormModal
        isOpen={reservasiFormOpen}
        onClose={() => setReservasiFormOpen(false)}
        onSuccess={loadData}
        ruanganList={ruanganList}
        initialRuanganId={initialReservasiRoomId}
      />

      <RuanganDetailModal
        isOpen={detailModalOpen}
        onClose={() => {
          setDetailModalOpen(false);
          setSelectedRoomDetailId(null);
        }}
        ruanganId={selectedRoomDetailId}
        onOpenReservasi={id => {
          setInitialReservasiRoomId(id);
          setReservasiFormOpen(true);
        }}
      />

      <ReservasiDetailModal
        isOpen={reservasiDetailModalOpen}
        onClose={() => {
          setReservasiDetailModalOpen(false);
          setSelectedReservationDetail(null);
        }}
        reservasi={selectedReservationDetail}
        onApprove={handleApproveReservation}
        onComplete={handleCompleteReservation}
        onCancel={handleCancelReservation}
        onDelete={handleDeleteReservation}
      />

      <ConfirmationModal
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setRoomToDelete(null);
        }}
        onConfirm={handleDeleteRoom}
        title="Nonaktifkan Ruangan"
        message={`Apakah Anda yakin ingin menonaktifkan ruangan "${roomToDelete?.nama}" (${roomToDelete?.kode})?`}
        confirmText="Ya, Nonaktifkan"
      />
    </div>
  );
};
