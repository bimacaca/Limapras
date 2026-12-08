import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Barang, Ruangan } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { ArrowLeftRight, MapPin, FileText, AlertCircle } from 'lucide-react';

interface PerpindahanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  barang: Barang | null;
  ruanganList: Ruangan[];
}

export const PerpindahanModal: React.FC<PerpindahanModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  barang,
  ruanganList,
}) => {
  const { showToast } = useToast();
  const [ruanganTujuanId, setRuanganTujuanId] = useState('');
  const [alasan, setAlasan] = useState('');
  const [nomorSurat, setNomorSurat] = useState('');
  const [posisiBaru, setPosisiBaru] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!barang) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruanganTujuanId) {
      showToast('Pilih ruangan tujuan mutasi.', 'error');
      return;
    }
    if (ruanganTujuanId === barang.ruangan_id) {
      showToast('Ruangan tujuan tidak boleh sama dengan ruangan asal.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      await api.post('/barang/perpindahan', {
        barang_id: barang.id,
        ruangan_asal_id: barang.ruangan_id,
        ruangan_tujuan_id: ruanganTujuanId,
        alasan: alasan.trim() || 'Pemindahan lokasi sarana pembelajaran',
        nomor_surat: nomorSurat.trim(),
        posisi_baru: posisiBaru.trim(),
      });

      showToast(`Aset ${barang.id_barang} berhasil dipindahkan!`, 'success');
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal memproses perpindahan aset.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Mutasi / Pemindahan Lokasi Barang"
      subtitle={`Pindahkan ${barang.nama_barang} (${barang.id_barang}) ke ruangan baru`}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Current Info */}
        <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl text-xs space-y-2">
          <div className="flex items-center gap-2 text-indigo-700 font-bold">
            <MapPin className="w-4 h-4" />
            Lokasi Saat Ini
          </div>
          <div className="grid grid-cols-2 gap-2 text-slate-700">
            <div>
              <span className="text-slate-400 block">Ruangan Asal:</span>
              <span className="font-semibold">{barang.ruangan_nama || '-'}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Gedung:</span>
              <span className="font-medium">{barang.gedung_nama || '-'}</span>
            </div>
          </div>
        </div>

        {/* Form Target */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ruangan Tujuan Baru <span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={ruanganTujuanId}
              onChange={e => setRuanganTujuanId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
            >
              <option value="">-- Pilih Ruangan Tujuan --</option>
              {ruanganList
                .filter(r => r.id !== barang.ruangan_id)
                .map(r => (
                  <option key={r.id} value={r.id}>
                    {r.nama} ({r.gedung_nama || 'Gedung'})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Posisi / Rak Baru (Opsional)
            </label>
            <input
              type="text"
              value={posisiBaru}
              onChange={e => setPosisiBaru(e.target.value)}
              placeholder="Contoh: Rak 03, Meja Guru"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Alasan Pemindahan <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={2}
              value={alasan}
              onChange={e => setAlasan(e.target.value)}
              placeholder="Contoh: Kebutuhan praktikum di Lab RPL baru, penataan ulang kelas"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nomor Surat Mutasi / Berita Acara (Jika ada)
            </label>
            <input
              type="text"
              value={nomorSurat}
              onChange={e => setNomorSurat(e.target.value)}
              placeholder="Contoh: 021/BA-MUTASI/SMKN5/2026"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            {submitting ? 'Memindahkan...' : 'Konfirmasi Pemindahan'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
