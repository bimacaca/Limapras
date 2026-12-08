import React, { useState } from 'react';
import { KantinKios } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import {
  Store,
  Search,
  Plus,
  Edit2,
  Trash2,
  Eye,
  MapPin,
  Zap,
  User,
  Phone
} from 'lucide-react';

interface KiosTabProps {
  kiosks: KantinKios[];
  loading: boolean;
  onRefresh: () => void;
  onOpenCreate: () => void;
  onOpenEdit: (kios: KantinKios) => void;
  onOpenDetail: (kios: KantinKios) => void;
}

export const KiosTab: React.FC<KiosTabProps> = ({
  kiosks,
  loading,
  onRefresh,
  onOpenCreate,
  onOpenEdit,
  onOpenDetail
}) => {
  const { showToast } = useToast();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('barang.manage');

  const [search, setSearch] = useState('');
  const [filterBlok, setFilterBlok] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');

  const filteredKiosks = kiosks.filter(k => {
    const matchSearch =
      k.kode.toLowerCase().includes(search.toLowerCase()) ||
      k.nama_kios.toLowerCase().includes(search.toLowerCase()) ||
      k.nama_pemilik.toLowerCase().includes(search.toLowerCase()) ||
      k.blok_lokasi.toLowerCase().includes(search.toLowerCase());

    const matchBlok = filterBlok === 'ALL' || k.blok_lokasi.includes(filterBlok);
    const matchStatus = filterStatus === 'ALL' || k.status_operasional === filterStatus;

    return matchSearch && matchBlok && matchStatus;
  });

  const handleDelete = async (kios: KantinKios) => {
    if (!window.confirm(`Apakah Anda yakin ingin menghapus kios ${kios.nama_kios} (${kios.kode})?`)) {
      return;
    }

    try {
      await api.delete(`/kantin/kios/${kios.id}`);
      showToast(`Kios ${kios.nama_kios} berhasil dihapus`, 'success');
      onRefresh();
    } catch (err: any) {
      showToast(err?.message || 'Gagal menghapus kios', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Search & Filter Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari kode kios, nama kios, pemilik, atau lokasi..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
            />
          </div>

          <select
            value={filterBlok}
            onChange={e => setFilterBlok(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
          >
            <option value="ALL">Semua Blok Kantin</option>
            <option value="Blok A">Blok A</option>
            <option value="Blok B">Blok B</option>
            <option value="Blok C">Blok C</option>
            <option value="Blok D">Blok D</option>
          </select>

          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
          >
            <option value="ALL">Semua Status</option>
            <option value="AKTIF">Status: AKTIF</option>
            <option value="LIBUR">Status: LIBUR</option>
            <option value="RENOVASI">Status: RENOVASI</option>
            <option value="KONTRAK_HABIS">Status: KONTRAK HABIS</option>
            <option value="DIBEKUKAN">Status: DIBEKUKAN</option>
          </select>
        </div>

        {canManage && (
          <button
            onClick={onOpenCreate}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl transition-colors flex items-center gap-2 cursor-pointer shadow-xs shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Kios / Tenant Baru
          </button>
        )}
      </div>

      {/* Table of Kiosks */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50/80 text-slate-700 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Kode & Kios</th>
                <th className="py-3 px-4">Pengelola & Kontak</th>
                <th className="py-3 px-4">Lokasi & Luas</th>
                <th className="py-3 px-4">Daya Listrik</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Memuat data kios kantin...
                  </td>
                </tr>
              ) : filteredKiosks.length > 0 ? (
                filteredKiosks.map(kios => (
                  <tr key={kios.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* Kode & Kios */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-700 font-mono font-bold flex items-center justify-center text-xs shrink-0">
                          {kios.kode.split('-')[1] || kios.kode}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 leading-tight">{kios.nama_kios}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-[10px] text-slate-400">{kios.kode}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Pengelola & Kontak */}
                    <td className="py-3 px-4">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-slate-800 flex items-center gap-1">
                          <User className="w-3 h-3 text-slate-400" />
                          {kios.nama_pemilik}
                        </p>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          {kios.no_telepon}
                        </p>
                      </div>
                    </td>

                    {/* Lokasi & Luas */}
                    <td className="py-3 px-4">
                      <p className="text-slate-700 max-w-[220px] truncate" title={kios.blok_lokasi}>
                        {kios.blok_lokasi}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-300" />
                        {kios.luas_m2} m² area
                      </p>
                    </td>

                    {/* Utilitas Listrik */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                        <Zap className="w-3.5 h-3.5 text-amber-500" />
                        <span>{kios.daya_listrik_va} VA</span>
                      </div>
                      <p className="text-[10px] font-mono text-slate-400 mt-0.5">
                        {kios.no_meter_listrik || 'Submeter'}
                      </p>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        kios.status_operasional === 'AKTIF'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : kios.status_operasional === 'LIBUR'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}>
                        {kios.status_operasional}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => onOpenDetail(kios)}
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                          title="Detail Lengkap & Fasilitas Kios"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canManage && (
                          <>
                            <button
                              onClick={() => onOpenEdit(kios)}
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                              title="Ubah Data Kios"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(kios)}
                              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              title="Hapus Kios"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Store className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="text-xs font-semibold">Tidak ada data kios kantin yang sesuai filter</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info strip */}
        <div className="bg-slate-50/70 px-4 py-2.5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>Menampilkan <strong className="text-slate-700">{filteredKiosks.length}</strong> dari <strong className="text-slate-700">{kiosks.length}</strong> kios terdaftar</span>
          <span className="text-[11px] text-slate-400 font-mono">SIM Kantin SMKN 5 Tangerang</span>
        </div>
      </div>
    </div>
  );
};

