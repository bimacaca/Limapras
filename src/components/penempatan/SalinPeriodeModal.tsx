import React, { useState } from 'react';
import {
  Copy,
  ArrowRight,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Layers
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { TahunAjaran } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

interface SalinPeriodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  academicYears: TahunAjaran[];
  currentTahunAjaranId: string;
  onSuccess: () => void;
}

export const SalinPeriodeModal: React.FC<SalinPeriodeModalProps> = ({
  isOpen,
  onClose,
  academicYears,
  currentTahunAjaranId,
  onSuccess
}) => {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [sourceTaId, setSourceTaId] = useState(currentTahunAjaranId || academicYears[0]?.id || '');
  const [targetTaId, setTargetTaId] = useState(
    academicYears.find((t) => t.id !== currentTahunAjaranId)?.id || ''
  );
  const [modeKenaikan, setModeKenaikan] = useState<'TETAP' | 'NAIK_TINGKAT'>('TETAP');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceTaId || !targetTaId) {
      showToast('Pilih Tahun Ajaran Asal dan Tahun Ajaran Tujuan.', 'error');
      return;
    }
    if (sourceTaId === targetTaId) {
      showToast('Tahun Ajaran Asal dan Tujuan tidak boleh sama.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.post<{ message: string }>('/penempatan-kelas/salin-periode', {
        source_tahun_ajaran_id: sourceTaId,
        target_tahun_ajaran_id: targetTaId,
        mode_kenaikan: modeKenaikan
      });
      showToast(res.message || 'Data penempatan kelas berhasil disalin!', 'success');
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyalin data penempatan kelas.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const sourceTa = academicYears.find((t) => t.id === sourceTaId);
  const targetTa = academicYears.find((t) => t.id === targetTaId);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Salin / Duplikasi Penempatan Ruangan Antar Periode"
    >
      <form onSubmit={handleSubmit} className="space-y-5 text-xs">
        <p className="text-slate-600">
          Gunakan fitur ini untuk mempercepat penetapan ruangan pada semester baru tanpa harus
          menginput ulang seluruh kelas dari awal.
        </p>

        {/* Source and Target select */}
        <div className="grid grid-cols-1 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              1. Dari Periode Sumber (Asal)
            </label>
            <select
              value={sourceTaId}
              onChange={(e) => setSourceTaId(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-medium"
              required
            >
              {academicYears.map((ta) => (
                <option key={ta.id} value={ta.id}>
                  {ta.nama} ({ta.total_kelas || 0} Kelas)
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-center text-slate-400">
            <ArrowRight className="w-5 h-5 rotate-90" />
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-emerald-600" />
              2. Ke Periode Target (Tujuan)
            </label>
            <select
              value={targetTaId}
              onChange={(e) => setTargetTaId(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-medium"
              required
            >
              <option value="">-- Pilih Periode Target --</option>
              {academicYears.map((ta) => (
                <option key={ta.id} value={ta.id}>
                  {ta.nama} {ta.is_aktif ? '★ (Aktif)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mode Kenaikan Tingkat */}
        <div className="space-y-2">
          <label className="block text-slate-700 font-semibold">Metode Penetapan Rombel</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              onClick={() => setModeKenaikan('TETAP')}
              className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                modeKenaikan === 'TETAP'
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950 shadow-xs ring-1 ring-emerald-500'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2 font-bold mb-1">
                <Copy className="w-4 h-4 text-emerald-600" />
                <span>Salin Identik (1:1)</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-normal">
                Tingkat dan nama rombel tetap sama (cocok untuk pergantian semester Ganjil ke Genap).
              </p>
            </div>

            <div
              onClick={() => setModeKenaikan('NAIK_TINGKAT')}
              className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                modeKenaikan === 'NAIK_TINGKAT'
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950 shadow-xs ring-1 ring-emerald-500'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2 font-bold mb-1">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                <span>Naik Tingkat Otomatis</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-normal">
                Rombel X naik menjadi XI, dan XI naik menjadi XII (cocok untuk tahun ajaran baru).
              </p>
            </div>
          </div>
        </div>

        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-600 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>
            Sistem secara otomatis akan mengabaikan kelas atau ruangan yang sudah ada di periode
            target sehingga tidak akan terjadi data ganda.
          </span>
        </div>

        {/* Buttons */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold border border-slate-200"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-2 shadow-xs cursor-pointer disabled:opacity-50"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Memproses...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Mulai Salin Data
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
