import React, { useState } from 'react';
import {
  Calendar,
  Plus,
  CheckCircle2,
  Clock,
  Sparkles,
  Layers,
  GraduationCap,
  DoorClosed
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { TahunAjaran } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

interface TahunAjaranModalProps {
  isOpen: boolean;
  onClose: () => void;
  academicYears: TahunAjaran[];
  onRefresh: () => void;
  canManage: boolean;
}

export const TahunAjaranModal: React.FC<TahunAjaranModalProps> = ({
  isOpen,
  onClose,
  academicYears,
  onRefresh,
  canManage
}) => {
  const { showToast } = useToast();
  const [showAddForm, setShowAddForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);

  // New TA State
  const [tahun, setTahun] = useState('2026/2027');
  const [semester, setSemester] = useState<'Ganjil' | 'Genap'>('Ganjil');
  const [tanggalMulai, setTanggalMulai] = useState('');
  const [tanggalSelesai, setTanggalSelesai] = useState('');
  const [keterangan, setKeterangan] = useState('');

  const handleSetActive = async (id: string, nama: string) => {
    try {
      setSwitchingId(id);
      await api.put(`/penempatan-kelas/tahun-ajaran/${id}/set-active`);
      showToast(`Tahun ajaran "${nama}" kini aktif sebagai periode utama!`, 'success');
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Gagal mengubah tahun ajaran aktif.', 'error');
    } finally {
      setSwitchingId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tahun.trim()) {
      showToast('Format tahun ajaran wajib diisi (Contoh: 2026/2027).', 'error');
      return;
    }

    try {
      setSubmitting(true);
      await api.post('/penempatan-kelas/tahun-ajaran', {
        tahun: tahun.trim(),
        semester,
        tanggal_mulai: tanggalMulai || null,
        tanggal_selesai: tanggalSelesai || null,
        keterangan: keterangan.trim() || null,
        is_aktif: 0
      });
      showToast(`Tahun ajaran "${tahun} ${semester}" berhasil ditambahkan!`, 'success');
      setShowAddForm(false);
      setTahun('2026/2027');
      setKeterangan('');
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Gagal menambahkan tahun ajaran.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Kelola Periode & Tahun Ajaran"
    >
      <div className="space-y-5 text-xs">
        {/* Top Header */}
        <div className="flex items-center justify-between">
          <p className="text-slate-600">
            Daftar tahun ajaran dan semester untuk manajemen penempatan rombel kelas.
          </p>
          {canManage && (
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {showAddForm ? 'Tutup Form' : 'Tambah Periode TA'}
            </button>
          )}
        </div>

        {/* Add Form */}
        {showAddForm && (
          <form onSubmit={handleCreate} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-4 shadow-2xs">
            <h4 className="font-bold text-slate-800 text-xs flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              Formulir Tambah Tahun Ajaran Baru
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Tahun Ajaran (Contoh: 2026/2027)</label>
                <input
                  type="text"
                  value={tahun}
                  onChange={(e) => setTahun(e.target.value)}
                  placeholder="2026/2027"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                  required
                />
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Semester</label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(e.target.value as any)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-medium"
                >
                  <option value="Ganjil">Semester Ganjil</option>
                  <option value="Genap">Semester Genap</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Tanggal Mulai (Opsional)</label>
                <input
                  type="date"
                  value={tanggalMulai}
                  onChange={(e) => setTanggalMulai(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Tanggal Selesai (Opsional)</label>
                <input
                  type="date"
                  value={tanggalSelesai}
                  onChange={(e) => setTanggalSelesai(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Keterangan (Opsional)</label>
              <input
                type="text"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Catatan tahun ajaran..."
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold border border-slate-200"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold flex items-center gap-1.5 hover:bg-emerald-700 shadow-xs"
              >
                {submitting ? 'Menyimpan...' : 'Simpan Periode'}
              </button>
            </div>
          </form>
        )}

        {/* Academic Years List */}
        <div className="space-y-3">
          {academicYears.map((ta) => (
            <div
              key={ta.id}
              className={`p-4 rounded-2xl border transition-all ${
                ta.is_aktif
                  ? 'bg-emerald-50/70 border-emerald-300 shadow-xs'
                  : 'bg-white border-slate-200'
              } flex flex-col md:flex-row md:items-center justify-between gap-3`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    ta.is_aktif
                      ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-500 border border-slate-200'
                  }`}
                >
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-bold text-slate-900">{ta.nama}</span>
                    {ta.is_aktif === 1 ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Periode Aktif
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                        Arsip / Riwayat
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1 font-medium">
                      <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                      {ta.total_kelas || 0} Kelas
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1 font-medium">
                      <DoorClosed className="w-3.5 h-3.5 text-slate-400" />
                      {ta.total_ruangan_terpakai || 0} Ruangan Terisi
                    </span>
                    <span>•</span>
                    <span className="font-medium">{ta.total_siswa || 0} Siswa</span>
                  </div>
                </div>
              </div>

              {canManage && ta.is_aktif !== 1 && (
                <button
                  onClick={() => handleSetActive(ta.id, ta.nama)}
                  disabled={switchingId === ta.id}
                  className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-300 text-xs font-semibold shrink-0 transition-colors cursor-pointer shadow-xs"
                >
                  {switchingId === ta.id ? 'Mengaktifkan...' : 'Jadikan Periode Aktif'}
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-200">
          <button
            onClick={onClose}
            type="button"
            className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer border border-slate-200"
          >
            Tutup
          </button>
        </div>
      </div>
    </Modal>
  );
};
