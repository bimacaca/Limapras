import React, { useState, useEffect } from 'react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { useRealtime } from '../../context/RealtimeContext';
import { Kelistrikan, Gedung } from '../../types';
import { DataTable, Column } from '../common/DataTable';
import { KelistrikanStatusBadge } from '../common/Badge';
import { KelistrikanModal } from './KelistrikanModal';
import { KelistrikanDetailModal } from './KelistrikanDetailModal';
import {
  Zap,
  Plus,
  Building,
  Eye,
  Edit2,
  Trash2,
  Cpu,
  Plug
} from 'lucide-react';

export const KelistrikanTab: React.FC = () => {
  const { showToast } = useToast();
  const { hasPermission, hasRole } = useAuth();
  const { subscribe } = useRealtime();

  const [data, setData] = useState<Kelistrikan[]>([]);
  const [loading, setLoading] = useState(true);
  const [gedungList, setGedungList] = useState<Gedung[]>([]);

  // Filters
  const [selectedGedung, setSelectedGedung] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [itemToEdit, setItemToEdit] = useState<Kelistrikan | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<Kelistrikan | null>(null);

  const canManage = hasRole(['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU']);

  const loadData = async () => {
    try {
      setLoading(true);
      const params: any = {};
      if (selectedGedung) params.gedung_id = selectedGedung;
      if (selectedStatus) params.status = selectedStatus;

      const res = await api.get<{ data: Kelistrikan[] }>('/kelistrikan-wifi/kelistrikan', params);
      setData(res.data || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat data kelistrikan.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadGedung = async () => {
    try {
      const res = await api.get<{ data: Gedung[] }>('/master/gedung');
      setGedungList(res.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadGedung();
  }, []);

  useEffect(() => {
    loadData();
  }, [selectedGedung, selectedStatus]);

  // Realtime subscription
  useEffect(() => {
    const unsub = subscribe('kelistrikan_wifi', () => {
      loadData();
    });
    return unsub;
  }, [subscribe, selectedGedung, selectedStatus]);

  const handleDelete = async (item: Kelistrikan) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus data panel '${item.kode}' (${item.nama})?`)) {
      return;
    }

    try {
      await api.delete(`/kelistrikan-wifi/kelistrikan/${item.id}`);
      showToast(`Data panel '${item.kode}' berhasil dihapus!`, 'success');
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Gagal menghapus data kelistrikan.', 'error');
    }
  };

  const columns: Column<Kelistrikan>[] = [
    {
      key: 'kode',
      header: 'Kode & Jenis',
      sortable: true,
      render: item => (
        <div>
          <div className="font-mono font-bold text-xs text-indigo-700">{item.kode}</div>
          <div className="text-[11px] text-slate-500">{item.jenis}</div>
        </div>
      )
    },
    {
      key: 'nama',
      header: 'Nama Titik / Deskripsi',
      sortable: true,
      render: item => (
        <div>
          <div className="font-bold text-xs text-slate-800">{item.nama}</div>
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
            <span className="font-medium text-slate-600">{item.fasa}</span>
            <span>•</span>
            <span className="font-medium text-slate-600">{item.tegangan_volt}V</span>
            <span>•</span>
            <span className="text-slate-600 font-medium">{item.sumber_daya}</span>
          </div>
        </div>
      )
    },
    {
      key: 'gedung_nama',
      header: 'Lokasi Penempatan',
      sortable: true,
      render: item => (
        <div>
          <div className="text-xs font-semibold text-slate-800 flex items-center gap-1">
            <Building className="w-3.5 h-3.5 text-slate-400" />
            {item.gedung_nama || '-'}
          </div>
          <div className="text-[11px] text-slate-500">{item.ruangan_nama || 'Area Luar / Gedung'}</div>
        </div>
      )
    },
    {
      key: 'beban_saat_ini_watt',
      header: 'Utilisasi Beban & Daya',
      sortable: true,
      render: item => {
        const loadPct = item.daya_va > 0 ? Math.round((item.beban_saat_ini_watt / item.daya_va) * 100) : 0;
        return (
          <div className="w-36">
            <div className="flex justify-between items-center text-[11px] mb-1 font-mono">
              <span className="font-bold text-slate-800">{item.beban_saat_ini_watt.toLocaleString('id-ID')} W</span>
              <span className="text-slate-500">{loadPct}%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
              <div
                className={`h-full rounded-full transition-all ${
                  loadPct > 85 ? 'bg-rose-500' : loadPct > 70 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(5, loadPct))}%` }}
              />
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">Kapasitas: {item.daya_va.toLocaleString('id-ID')} VA</div>
          </div>
        );
      }
    },
    {
      key: 'jumlah_mcb',
      header: 'Jalur MCB / Stop Kontak',
      render: item => (
        <div className="text-xs space-y-0.5">
          <div className="flex items-center gap-1 text-slate-700 font-medium">
            <Cpu className="w-3.5 h-3.5 text-indigo-600" />
            <span>{item.jumlah_mcb} MCB Breaker</span>
          </div>
          <div className="flex items-center gap-1 text-slate-500 text-[11px]">
            <Plug className="w-3.5 h-3.5 text-slate-500" />
            <span>{item.jumlah_stop_kontak} Stop Kontak</span>
          </div>
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: item => <KelistrikanStatusBadge status={item.status} size="sm" />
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
              setSelectedDetail(item);
              setDetailModalOpen(true);
            }}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
          {canManage && (
            <>
              <button
                title="Edit Panel"
                onClick={() => {
                  setItemToEdit(item);
                  setModalOpen(true);
                }}
                className="p-1.5 rounded-lg hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 transition-colors"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                title="Hapus"
                onClick={() => handleDelete(item)}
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

  return (
    <div className="space-y-4">
      {/* Control bar & Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Gedung Filter */}
          <select
            value={selectedGedung}
            onChange={e => setSelectedGedung(e.target.value)}
            className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
          >
            <option value="">Semua Gedung</option>
            {gedungList.map(g => (
              <option key={g.id} value={g.id}>
                {g.nama}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={e => setSelectedStatus(e.target.value)}
            className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
          >
            <option value="">Semua Status Daya</option>
            <option value="NORMAL">🟢 Stabil / Normal</option>
            <option value="BEBAN_TINGGI">🟡 Beban Tinggi (Warning)</option>
            <option value="PEMELIHARAAN">🔵 Pemeliharaan</option>
            <option value="PADAM">🔴 Padam / Putus</option>
          </select>
        </div>

        {canManage && (
          <button
            onClick={() => {
              setItemToEdit(null);
              setModalOpen(true);
            }}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Tambah Titik Kelistrikan
          </button>
        )}
      </div>

      {/* DataTable */}
      <DataTable
        columns={columns}
        data={data}
        loading={loading}
        pageSize={10}
        keyExtractor={item => item.id}
        searchPlaceholder="Cari kode panel, nama titik, jenis infrastruktur, gedung, atau ruangan..."
        onRowClick={item => {
          setSelectedDetail(item);
          setDetailModalOpen(true);
        }}
      />

      {/* Modals */}
      <KelistrikanModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setItemToEdit(null);
        }}
        onSuccess={loadData}
        itemToEdit={itemToEdit}
      />

      <KelistrikanDetailModal
        isOpen={detailModalOpen}
        onClose={() => {
          setDetailModalOpen(false);
          setSelectedDetail(null);
        }}
        item={selectedDetail}
        onEdit={item => {
          setItemToEdit(item);
          setModalOpen(true);
        }}
      />
    </div>
  );
};
