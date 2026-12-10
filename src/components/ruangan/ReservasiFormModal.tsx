import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Ruangan } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Calendar, Clock, DoorClosed, AlertCircle, CheckCircle2 } from 'lucide-react';

interface ReservasiFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  ruanganList: Ruangan[];
  initialRuanganId?: string;
}

export const ReservasiFormModal: React.FC<ReservasiFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  ruanganList,
  initialRuanganId,
}) => {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const [ruanganId, setRuanganId] = useState(initialRuanganId || ruanganList[0]?.id || '');
  const [tanggal, setTanggal] = useState(new Date().toISOString().split('T')[0]);
  const [jamMulai, setJamMulai] = useState('08:00');
  const [jamSelesai, setJamSelesai] = useState('10:00');
  const [tujuan, setTujuan] = useState('');
  const [catatan, setCatatan] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruanganId || !tanggal || !jamMulai || !jamSelesai || !tujuan.trim()) {
      showToast('Mohon lengkapi Ruangan, Tanggal, Waktu, dan Tujuan Reservasi.', 'error');
      return;
    }

    if (jamMulai >= jamSelesai) {
      showToast('Jam mulai harus lebih awal dari jam selesai.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      await api.post('/ruangan/reservasi', {
        ruangan_id: ruanganId,
        tanggal,
        jam_mulai: jamMulai,
        jam_selesai: jamSelesai,
        tujuan: tujuan.trim(),
        catatan: catatan.trim()
      });

      showToast('Reservasi ruangan berhasil dibuat dan langsung terjadwal tanpa menunggu persetujuan.', 'success');
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal mengajukan reservasi ruangan (Jadwal mungkin bentrok).', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Booking / Reservasi Jadwal Ruangan"
      subtitle="Sistem otomatis memvalidasi jadwal agar tidak terjadi tabrakan pemakaian"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="space-y-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Pilih Ruangan / Fasilitas <span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={ruanganId}
              onChange={e => setRuanganId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium"
            >
              <option value="">-- Pilih Ruangan --</option>
              {ruanganList.map(r => (
                <option key={r.id} value={r.id}>
                  {r.nama} ({r.gedung_nama || 'Gedung'}) - Kapasitas {r.kapasitas} org
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Tanggal Pemakaian <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              required
              min={new Date().toISOString().split('T')[0]}
              value={tanggal}
              onChange={e => setTanggal(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Jam Mulai <span className="text-rose-500">*</span>
              </label>
              <input
                type="time"
                required
                value={jamMulai}
                onChange={e => setJamMulai(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Jam Selesai <span className="text-rose-500">*</span>
              </label>
              <input
                type="time"
                required
                value={jamSelesai}
                onChange={e => setJamSelesai(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Tujuan / Kegiatan <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={tujuan}
              onChange={e => setTujuan(e.target.value)}
              placeholder="Contoh: Praktikum Pemrograman Web Kelas XII RPL 1, Rapat Dewan Guru"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Catatan Fasilitas Khusus (Opsional)
            </label>
            <textarea
              rows={2}
              value={catatan}
              onChange={e => setCatatan(e.target.value)}
              placeholder="Kebutuhan proyektor tambahan, sound system, mik kabel..."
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
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-xs transition-colors disabled:opacity-50 flex items-center gap-1.5"
          >
            <Calendar className="w-3.5 h-3.5" />
            {submitting ? 'Memeriksa & Menyimpan...' : 'Ajukan Reservasi Ruangan'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
