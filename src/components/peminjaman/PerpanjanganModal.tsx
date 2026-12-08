import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Peminjaman } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Clock, Calendar, AlertCircle } from 'lucide-react';

interface PerpanjanganModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  loan: Peminjaman | null;
}

export const PerpanjanganModal: React.FC<PerpanjanganModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  loan,
}) => {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [alasan, setAlasan] = useState('');
  const [deadlineBaru, setDeadlineBaru] = useState(() => {
    if (!loan?.batas_pengembalian) return '';
    const d = new Date(loan.batas_pengembalian);
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  });

  if (!isOpen || !loan) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deadlineBaru) {
      showToast('Pilih tanggal perpanjangan batas pengembalian.', 'error');
      return;
    }
    if (!alasan.trim()) {
      showToast('Berikan alasan perpanjangan waktu peminjaman.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      await api.post(`/peminjaman/${loan.id}/extend`, {
        deadline_baru: deadlineBaru,
        alasan: alasan.trim()
      });
      showToast('Permohonan perpanjangan berhasil diajukan ke Petugas Sarpras!', 'success');
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal mengajukan perpanjangan.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Permohonan Perpanjangan Masa Pinjam"
      subtitle={`Transaksi #${loan.nomor_transaksi} • Batas Waktu Saat Ini: ${loan.batas_pengembalian}`}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl space-y-1.5 text-indigo-900">
          <div className="flex items-center gap-2 font-bold">
            <Clock className="w-4 h-4 text-indigo-600" />
            Ketentuan Perpanjangan
          </div>
          <p className="text-[11px] text-indigo-700">
            Perpanjangan waktu memerlukan persetujuan dari Pengelola Sarana & Prasarana. Pastikan barang tidak sedang direservasi oleh guru lain.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Batas Waktu Baru yang Diinginkan <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              required
              min={loan.batas_pengembalian}
              value={deadlineBaru}
              onChange={e => setDeadlineBaru(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold text-indigo-700 bg-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Alasan Perpanjangan <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={3}
              value={alasan}
              onChange={e => setAlasan(e.target.value)}
              placeholder="Contoh: Praktikum kompetensi kejuruan diperpanjang 2 hari, penyelesaian modul ajar"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-xs transition-colors disabled:opacity-50 flex items-center gap-1.5"
          >
            <Clock className="w-3.5 h-3.5" />
            {submitting ? 'Mengajukan...' : 'Kirim Pengajuan Perpanjangan'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
