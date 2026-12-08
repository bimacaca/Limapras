import React, { useState, useEffect } from 'react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useRealtime } from '../../context/RealtimeContext';
import { useAuth } from '../../context/AuthContext';
import { KantinKios } from '../../types';
import { KiosTab } from './KiosTab';
import { KiosModal } from './KiosModal';
import { KiosDetailModal } from './KiosDetailModal';
import {
  Store,
  RotateCw,
  Zap,
  MapPin,
  CheckCircle2
} from 'lucide-react';

interface KantinSummary {
  totalKios: number;
  kiosAktif: number;
}

export const KantinView: React.FC = () => {
  const { showToast } = useToast();
  const { subscribe } = useRealtime();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('barang.manage');

  // Data states
  const [summary, setSummary] = useState<KantinSummary | null>(null);
  const [kiosks, setKiosks] = useState<KantinKios[]>([]);

  // Loading states
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [loadingData, setLoadingData] = useState(true);
  const [reloadingSeed, setReloadingSeed] = useState(false);

  // Modal states
  const [isKiosModalOpen, setIsKiosModalOpen] = useState(false);
  const [selectedKiosForEdit, setSelectedKiosForEdit] = useState<KantinKios | null>(null);

  const [isKiosDetailOpen, setIsKiosDetailOpen] = useState(false);
  const [selectedKiosIdForDetail, setSelectedKiosIdForDetail] = useState<string | null>(null);

  // Load functions
  const loadSummary = async () => {
    try {
      setLoadingSummary(true);
      const res = await api.get<any>('/kantin/summary');
      setSummary({
        totalKios: res.totalKios || 0,
        kiosAktif: res.kiosAktif || 0,
      });
    } catch (e) {
      console.error('Error fetching kantin summary:', e);
    } finally {
      setLoadingSummary(false);
    }
  };

  const loadKiosks = async () => {
    try {
      setLoadingData(true);
      const res = await api.get<KantinKios[]>('/kantin/kios');
      setKiosks(res);
    } catch (e) {
      console.error('Error fetching kiosks:', e);
    } finally {
      setLoadingData(false);
    }
  };

  const loadAll = async () => {
    await Promise.all([loadSummary(), loadKiosks()]);
  };

  useEffect(() => {
    loadAll();

    // Subscribe to realtime updates
    const unsubscribe = subscribe('all', (event: any) => {
      if (event.module === 'kantin' || event.type === 'KANTIN_UPDATE') {
        loadAll();
      }
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const handleReloadSeed = async () => {
    if (!window.confirm('Muat ulang data standar Kios Kantin SMKN 5 Tangerang? Data kustom akan direset ke seed default.')) {
      return;
    }

    try {
      setReloadingSeed(true);
      await api.post('/kantin/seed-default', {});
      showToast('Master data Kios Kantin berhasil dimuat ulang', 'success');
      loadAll();
    } catch (err: any) {
      showToast(err?.message || 'Gagal memuat ulang data standar', 'error');
    } finally {
      setReloadingSeed(false);
    }
  };

  // Calculated metrics
  const totalDayaListrik = kiosks.reduce((sum, k) => sum + (k.daya_listrik_va || 0), 0);
  const totalLuasM2 = kiosks.reduce((sum, k) => sum + (k.luas_m2 || 0), 0);

  return (
    <div className="space-y-6">
      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 font-semibold text-xs uppercase tracking-wider">
            <Store className="w-4 h-4" />
            Manajemen Sarana Kantin
          </div>
          <h1 className="text-xl font-bold text-slate-900 mt-1">Kios & Tenant Kantin</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pendataan unit lapak, mitra pengelola tenant, fasilitas sarana prasarana, dan meteran utilitas listrik kantin sekolah.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadAll}
            className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            title="Segarkan Data"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Kios */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500">Total Kios / Tenant</p>
            <h3 className="text-2xl font-bold text-slate-900">
              {loadingSummary ? '...' : summary?.totalKios || 0}
            </h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Kios Terdaftar di Sistem
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
            <Store className="w-6 h-6" />
          </div>
        </div>

        {/* Card 2: Kios Aktif */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500">Kios Aktif Beroperasi</p>
            <h3 className="text-2xl font-bold text-emerald-600">
              {loadingSummary ? '...' : summary?.kiosAktif || 0}
            </h3>
            <p className="text-[11px] text-emerald-600 font-medium flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              Siap Beroperasi & Melayani
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        {/* Card 3: Total Daya Listrik */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500">Kapasitas Daya Terpasang</p>
            <h3 className="text-2xl font-bold text-amber-600">
              {(totalDayaListrik / 1000).toFixed(1)} kVA
            </h3>
            <p className="text-[11px] text-slate-500 font-medium">
              {totalDayaListrik.toLocaleString('id-ID')} VA Submeter PLN
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100">
            <Zap className="w-6 h-6" />
          </div>
        </div>

        {/* Card 4: Total Luas Lapak */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500">Total Luas Area Lapak</p>
            <h3 className="text-2xl font-bold text-teal-700">
              {totalLuasM2} m²
            </h3>
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-slate-400" />
              Area Kantin
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center border border-teal-100">
            <MapPin className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Direct Kiosk Management List */}
      <KiosTab
        kiosks={kiosks}
        loading={loadingData}
        onRefresh={loadAll}
        onOpenCreate={() => {
          setSelectedKiosForEdit(null);
          setIsKiosModalOpen(true);
        }}
        onOpenEdit={k => {
          setSelectedKiosForEdit(k);
          setIsKiosModalOpen(true);
        }}
        onOpenDetail={k => {
          setSelectedKiosIdForDetail(k.id);
          setIsKiosDetailOpen(true);
        }}
      />

      {/* Modals */}
      <KiosModal
        isOpen={isKiosModalOpen}
        onClose={() => setIsKiosModalOpen(false)}
        onSuccess={loadAll}
        kios={selectedKiosForEdit}
      />

      <KiosDetailModal
        isOpen={isKiosDetailOpen}
        onClose={() => setIsKiosDetailOpen(false)}
        kiosId={selectedKiosIdForDetail}
      />
    </div>
  );
};


