import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Maintenance, KondisiBarang } from '../../types';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { MaintenanceStatusBadge, KondisiBadge } from '../common/Badge';
import {
  Wrench,
  Package,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  User,
  DollarSign,
  Printer
} from 'lucide-react';

interface MaintenanceDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: Maintenance | null;
  onStatusUpdated: () => void;
}

export const MaintenanceDetailModal: React.FC<MaintenanceDetailModalProps> = ({
  isOpen,
  onClose,
  item,
  onStatusUpdated,
}) => {
  const { user, hasRole } = useAuth();
  const { showToast } = useToast();

  const [completing, setCompleting] = useState(false);
  const [showCompleteForm, setShowCompleteForm] = useState(false);

  // Complete Form State
  const [tindakanPerbaikan, setTindakanPerbaikan] = useState('');
  const [biayaAktual, setBiayaAktual] = useState<number>(item?.estimasi_biaya || 0);
  const [kondisiAkhir, setKondisiAkhir] = useState<KondisiBarang>('B');
  const [rekomendasi, setRekomendasi] = useState('Aset kembali siap digunakan dalam pembelajaran');

  if (!isOpen || !item) return null;

  const canManage = hasRole(['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU']);

  const handleUpdateStatus = async (newStatus: string) => {
    try {
      await api.put(`/maintenance/${item.id}`, {
        status: newStatus
      });
      showToast(`Status perbaikan diperbarui menjadi ${newStatus}.`, 'success');
      onStatusUpdated();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal memperbarui status.', 'error');
    }
  };

  const handleCompleteRepair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tindakanPerbaikan.trim()) {
      showToast('Harap jelaskan tindakan perbaikan atau suku cadang yang diganti.', 'error');
      return;
    }

    try {
      setCompleting(true);
      await api.post(`/maintenance/${item.id}/complete`, {
        tindakan_perbaikan: tindakanPerbaikan.trim(),
        biaya_aktual: Number(biayaAktual) || 0,
        kondisi_akhir: kondisiAkhir,
        rekomendasi: rekomendasi.trim()
      });
      showToast('Perbaikan selesai! Kondisi aset dan status operasional berhasil dipulihkan.', 'success');
      onStatusUpdated();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyelesaikan perbaikan.', 'error');
    } finally {
      setCompleting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Tiket Servis & Pemeliharaan #${item.nomor_laporan}`}
      subtitle={`Aset: ${item.nama_barang} (${item.id_barang}) • Pelapor: ${item.pelapor_nama}`}
      maxWidth="2xl"
    >
      <div className="space-y-4 text-xs">
        {/* Status Ribbon */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl">
          <div>
            <span className="text-[11px] text-slate-400 block font-medium">Status Pemeliharaan:</span>
            <div className="mt-1">
              <MaintenanceStatusBadge status={item.status} />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-200 text-slate-700">
              Tingkat: {item.tingkat_kerusakan}
            </span>
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 font-semibold rounded-xl border border-slate-200 shadow-xs flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak SPK
            </button>
          </div>
        </div>

        {/* Info Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 bg-white border border-slate-200/80 rounded-2xl space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-800 pb-1.5 border-b border-slate-100">
              <Package className="w-3.5 h-3.5 text-indigo-600" />
              Informasi Aset & Ruangan
            </div>
            <div>
              <span className="text-slate-400 block">Nama Barang:</span>
              <span className="font-bold text-slate-800">{item.nama_barang}</span>
            </div>
            <div>
              <span className="text-slate-400 block">ID / Kode Barang:</span>
              <span className="font-mono text-indigo-700">{item.id_barang} &bull; {item.kode_barang}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Ruangan Penempatan:</span>
              <span className="font-medium text-slate-700">{item.ruangan_nama || '-'}</span>
            </div>
          </div>

          <div className="p-3.5 bg-white border border-slate-200/80 rounded-2xl space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-800 pb-1.5 border-b border-slate-100">
              <Wrench className="w-3.5 h-3.5 text-indigo-600" />
              Teknisi & Biaya
            </div>
            <div>
              <span className="text-slate-400 block">Teknisi / Vendor:</span>
              <span className="font-semibold text-slate-800">{item.teknisi || item.vendor || 'Teknisi Sekolah'}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Estimasi Biaya:</span>
              <span className="font-mono font-bold text-slate-800">
                Rp {Number(item.estimasi_biaya || 0).toLocaleString('id-ID')}
              </span>
            </div>
            {item.biaya_aktual ? (
              <div>
                <span className="text-slate-400 block">Biaya Aktual Realisasi:</span>
                <span className="font-mono font-bold text-emerald-700">
                  Rp {Number(item.biaya_aktual).toLocaleString('id-ID')}
                </span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Damage Description */}
        <div className="p-3.5 bg-white border border-slate-200/80 rounded-2xl space-y-1.5">
          <span className="font-bold text-slate-800 block">Jenis Kerusakan: {item.jenis_kerusakan}</span>
          <p className="text-slate-600 leading-relaxed">{item.deskripsi}</p>
        </div>

        {/* If Completed, show resolution summary */}
        {item.status === 'SELESAI' && item.tindakan_perbaikan && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-1.5 text-emerald-950">
            <div className="flex items-center gap-1.5 font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Hasil & Tindakan Perbaikan Selesai
            </div>
            <p className="text-slate-700">{item.tindakan_perbaikan}</p>
            {item.rekomendasi && (
              <p className="text-[11px] text-slate-500 italic">Rekomendasi: {item.rekomendasi}</p>
            )}
          </div>
        )}

        {/* Action buttons to progress status */}
        {canManage && item.status !== 'SELESAI' && item.status !== 'TIDAK_DAPAT_DIPERBAIKI' && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
            <div className="font-bold text-slate-800">Perbarui Status Progres Pengerjaan</div>
            <div className="flex items-center gap-2 flex-wrap">
              {item.status === 'DILAPORKAN' && (
                <button
                  type="button"
                  onClick={() => handleUpdateStatus('DIAGNOSIS')}
                  className="px-3 py-1.5 bg-indigo-600 text-white font-semibold rounded-xl shadow-xs"
                >
                  Mulai Diagnosis Kerusakan
                </button>
              )}
              {item.status === 'DIAGNOSIS' && (
                <button
                  type="button"
                  onClick={() => handleUpdateStatus('DALAM_PERBAIKAN')}
                  className="px-3 py-1.5 bg-indigo-600 text-white font-semibold rounded-xl shadow-xs"
                >
                  Proses Perbaikan Fisik
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowCompleteForm(!showCompleteForm)}
                className="px-3 py-1.5 bg-emerald-600 text-white font-semibold rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Selesaikan Perbaikan
              </button>
            </div>

            {showCompleteForm && (
              <form onSubmit={handleCompleteRepair} className="pt-3 border-t border-slate-200 space-y-3">
                <div className="font-bold text-emerald-800">Form Penyelesaian Perbaikan</div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tindakan Perbaikan / Pergantian Komponen <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={tindakanPerbaikan}
                    onChange={e => setTindakanPerbaikan(e.target.value)}
                    placeholder="Contoh: Penggantian modul RAM DDR4 8GB dan instalasi ulang OS Windows"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Biaya Aktual Realisasi (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      value={biayaAktual}
                      onChange={e => setBiayaAktual(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono bg-white"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Kondisi Fisik Pasca Perbaikan</label>
                    <select
                      value={kondisiAkhir}
                      onChange={e => setKondisiAkhir(e.target.value as KondisiBarang)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium"
                    >
                      <option value="B">Baik (B) - Normal Berfungsi</option>
                      <option value="KB">Kurang Baik (KB) - Fungsi Terbatas</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="submit"
                    disabled={completing}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-xs disabled:opacity-50"
                  >
                    {completing ? 'Menyimpan...' : 'Simpan & Pulihkan Aset'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </Modal>
  );
};
