import React, { useState, useEffect } from 'react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { useRealtime } from '../../context/RealtimeContext';
import { WifiAccessPoint, Gedung } from '../../types';
import { DataTable, Column } from '../common/DataTable';
import { WifiStatusBadge } from '../common/Badge';
import { WifiModal } from './WifiModal';
import { WifiDetailModal } from './WifiDetailModal';
import {
  Wifi,
  Plus,
  Building,
  Eye,
  Edit2,
  Trash2,
  RotateCw,
  Radio,
  Users,
  Globe
} from 'lucide-react';

export const WifiTab: React.FC = () => {
  const { showToast } = useToast();
  const { hasPermission, hasRole } = useAuth();
  const { subscribe } = useRealtime();

  const [data, setData] = useState<WifiAccessPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [gedungList, setGedungList] = useState<Gedung[]>([]);

  // Filters
  const [selectedGedung, setSelectedGedung] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [itemToEdit, setItemToEdit] = useState<WifiAccessPoint | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<WifiAccessPoint | null>(null);

  const canManage = hasRole(['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU']);

  const loadData = async () => {
    try {
      setLoading(true);
      const params: any = {};
      if (selectedGedung) params.gedung_id = selectedGedung;
      if (selectedStatus) params.status = selectedStatus;

      const res = await api.get<{ data: WifiAccessPoint[] }>('/kelistrikan-wifi/wifi', params);
      setData(res.data || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat data Wi-Fi.', 'error');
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

  const handleRestart = async (item: WifiAccessPoint) => {
    try {
      showToast(`Mengirim sinyal restart & ping ke ${item.kode}...`, 'info');
      const res = await api.post<{ message: string }>(`/kelistrikan-wifi/wifi/${item.id}/restart`, {});
      showToast(res.message, 'success');
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Gagal merestart AP.', 'error');
    }
  };

  const handleDelete = async (item: WifiAccessPoint) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus Access Point '${item.kode}' (${item.ssid})?`)) {
      return;
    }

    try {
      await api.delete(`/kelistrikan-wifi/wifi/${item.id}`);
      showToast(`Access Point '${item.kode}' berhasil dihapus!`, 'success');
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Gagal menghapus AP.', 'error');
    }
  };

  const columns: Column<WifiAccessPoint>[] = [
    {
      key: 'kode',
      header: 'Kode & SSID Hotspot',
      sortable: true,
      render: item => (
        <div>
          <div className="font-mono font-bold text-xs text-indigo-700">{item.kode}</div>
          <div className="text-xs font-semibold text-slate-800 flex items-center gap-1 mt-0.5">
            <Wifi className="w-3 h-3 text-indigo-600 shrink-0" />
            <span className="text-slate-900">{item.ssid}</span>
          </div>
        </div>
      )
    },
    {
      key: 'nama',
      header: 'Nama Titik & Perangkat',
      sortable: true,
      render: item => (
        <div>
          <div className="font-bold text-xs text-slate-800">{item.nama}</div>
          <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
            <span>{item.merk_tipe}</span>
            
          </div>
        </div>
      )
    },
    {
      key: 'gedung_nama',
      header: 'Lokasi & Ruangan',
      sortable: true,
      render: item => (
        <div>
          <div className="text-xs font-semibold text-slate-800 flex items-center gap-1">
            <Building className="w-3.5 h-3.5 text-slate-400" />
            {item.gedung_nama || '-'}
          </div>
          <div className="text-[11px] text-slate-500">{item.ruangan_nama || 'Area Koridor / Gedung'}</div>
        </div>
      )
    },
    {
      key: 'ip_address',
      header: 'Jaringan & IP Address',
      sortable: true,
      render: item => (
        <div>
          <div className="font-mono font-bold text-xs text-slate-800 flex items-center gap-1">
            <Globe className="w-3.5 h-3.5 text-slate-400" />
            {item.ip_address}
          </div>
          <div className="text-[10px] text-slate-500 font-medium">{item.frekuensi}</div>
        </div>
      )
    },
    {
      key: 'klien_terhubung',
      header: 'Trafik & Klien',
      sortable: true,
      render: item => (
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <Users className="w-3.5 h-3.5 text-indigo-600" />
            <span>{item.klien_terhubung} User</span>
          </div>
          <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
            <Radio className="w-3 h-3 text-emerald-600" />
            <span>{item.bandwidth_mbps} Mbps Max</span>
          </div>
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status Koneksi',
      sortable: true,
      render: item => <WifiStatusBadge status={item.status} size="sm" />
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: item => (
        <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
          <button
            title="Restart / Ping AP"
            onClick={() => handleRestart(item)}
            className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-600 transition-colors"
          >
            <RotateCw className="w-4 h-4" />
          </button>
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
                title="Edit AP"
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
            <option value="">Semua Status Sinyal</option>
            <option value="ONLINE">🟢 Online / Aktif Normal</option>
            <option value="DEGRADED">🟡 Sinyal Lemah / Lambat</option>
            <option value="MAINTENANCE">🔵 Maintenance</option>
            <option value="OFFLINE">🔴 Offline / Terputus</option>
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
            Tambah Access Point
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
        searchPlaceholder="Cari SSID, kode AP, IP address, merk tipe, gedung, atau ruangan..."
        onRowClick={item => {
          setSelectedDetail(item);
          setDetailModalOpen(true);
        }}
      />

      {/* Modals */}
      <WifiModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setItemToEdit(null);
        }}
        onSuccess={loadData}
        itemToEdit={itemToEdit}
      />

      <WifiDetailModal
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
        onRestart={handleRestart}
      />
    </div>
  );
};
