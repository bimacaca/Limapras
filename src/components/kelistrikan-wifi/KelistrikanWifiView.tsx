import React, { useState, useEffect } from 'react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useRealtime } from '../../context/RealtimeContext';
import { KelistrikanTab } from './KelistrikanTab';
import { WifiTab } from './WifiTab';
import {
  Zap,
  Wifi,
  Cpu,
  Plug,
  Users,
  Radio,
  Gauge,
  RotateCw
} from 'lucide-react';

interface SummaryData {
  kelistrikan: {
    totalPanel: number;
    totalDayaVA: number;
    totalBebanWatt: number;
    totalMCB: number;
    totalStopKontak: number;
    kelistrikanNormal: number;
    kelistrikanWarning: number;
    kelistrikanPadam: number;
  };
  wifi: {
    totalAP: number;
    apOnline: number;
    apOffline: number;
    totalKlien: number;
    totalBandwidth: number;
  };
}

export const KelistrikanWifiView: React.FC = () => {
  const { showToast } = useToast();
  const { subscribe } = useRealtime();

  const [activeTab, setActiveTab] = useState<'kelistrikan' | 'wifi'>('kelistrikan');
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);

  const loadSummary = async () => {
    try {
      const res = await api.get<SummaryData>('/kelistrikan-wifi/summary');
      setSummary(res);
    } catch (e) {
      console.error('Error fetching summary:', e);
    } finally {
      setLoadingSummary(false);
    }
  };

  useEffect(() => {
    loadSummary();
  }, []);

  useEffect(() => {
    const unsub = subscribe('kelistrikan_wifi', () => {
      loadSummary();
    });
    return unsub;
  }, [subscribe]);

  const loadPercentage =
    summary && summary.kelistrikan.totalDayaVA > 0
      ? Math.round((summary.kelistrikan.totalBebanWatt / summary.kelistrikan.totalDayaVA) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Header Banner - Standard LIMAPRAS UI */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-600 text-white rounded-xl shadow-xs">
            <Zap className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">Manajemen Kelistrikan & Wi-Fi</h2>
            <p className="text-xs text-slate-500">
              Pemantauan {summary?.kelistrikan.totalPanel || 0} titik panel daya, MCB, stop kontak, serta sebaran {summary?.wifi.totalAP || 0} unit Access Point sekolah
            </p>
          </div>
        </div>
      </div>

      {/* Main Tabs - Standard LIMAPRAS Underline Pattern */}
      <div className="flex border-b border-slate-200 text-xs font-bold gap-6">
        <button
          onClick={() => setActiveTab('kelistrikan')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'kelistrikan'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Zap className="w-4 h-4" />
          Titik Kelistrikan & Panel ({summary?.kelistrikan.totalPanel || 0})
        </button>
        <button
          onClick={() => setActiveTab('wifi')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'wifi'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Wifi className="w-4 h-4" />
          Access Point & Jaringan Wi-Fi ({summary?.wifi.totalAP || 0})
        </button>
      </div>

      {/* Stats Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Kapasitas Daya</span>
            <Zap className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-lg font-bold text-slate-800 font-mono">
            {loadingSummary ? '...' : `${(summary?.kelistrikan.totalDayaVA || 0).toLocaleString('id-ID')} VA`}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            Total {summary?.kelistrikan.totalPanel || 0} Panel
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Beban Aktif</span>
            <Gauge className="w-4 h-4 text-slate-600" />
          </div>
          <div className="text-lg font-bold text-slate-800 font-mono">
            {loadingSummary ? '...' : `${(summary?.kelistrikan.totalBebanWatt || 0).toLocaleString('id-ID')} W`}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            Utilisasi Beban: <span className="font-semibold text-indigo-600">{loadPercentage}%</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">MCB & Outlet</span>
            <Cpu className="w-4 h-4 text-slate-600" />
          </div>
          <div className="text-lg font-bold text-slate-800 font-mono">
            {loadingSummary ? '...' : `${summary?.kelistrikan.totalMCB || 0} MCB`}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            {summary?.kelistrikan.totalStopKontak || 0} Stop Kontak
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Access Point</span>
            <Wifi className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-lg font-bold text-slate-800 font-mono">
            {loadingSummary ? '...' : `${summary?.wifi.totalAP || 0} AP`}
          </div>
          <div className="text-[10px] text-emerald-600 font-semibold mt-1">
            {summary?.wifi.apOnline || 0} Unit Online
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Klien Hotspot</span>
            <Users className="w-4 h-4 text-slate-600" />
          </div>
          <div className="text-lg font-bold text-slate-800 font-mono">
            {loadingSummary ? '...' : `${summary?.wifi.totalKlien || 0} User`}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Guru, Siswa, & Staf</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Bandwidth</span>
            <Radio className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-lg font-bold text-slate-800 font-mono">
            {loadingSummary ? '...' : `${(summary?.wifi.totalBandwidth || 0).toLocaleString('id-ID')} Mbps`}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Dedicated FO</div>
        </div>
      </div>

      {/* Main Tab Views */}
      {activeTab === 'kelistrikan' ? <KelistrikanTab /> : <WifiTab />}
    </div>
  );
};
