import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Jurusan, User } from '../../types';
import {
  GraduationCap,
  UserCheck,
  Hash,
  FileText,
  Bookmark,
  CheckCircle2,
  AlertCircle,
  Phone,
  Mail,
  User as UserIcon,
  Search
} from 'lucide-react';

interface JurusanFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  jurusanToEdit?: Jurusan | null;
}

export const JurusanFormModal: React.FC<JurusanFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  jurusanToEdit
}) => {
  const { showToast } = useToast();

  const [kode, setKode] = useState('');
  const [singkatan, setSingkatan] = useState('');
  const [nama, setNama] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [kepalaJurusanId, setKepalaJurusanId] = useState('');

  const [teachersList, setTeachersList] = useState<User[]>([]);
  const [loadingTeachers, setLoadingTeachers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [kajurSearchQuery, setKajurSearchQuery] = useState('');

  // Fetch teachers for Kajur selection
  useEffect(() => {
    if (isOpen) {
      loadTeachers();
    }
  }, [isOpen]);

  const loadTeachers = async () => {
    try {
      setLoadingTeachers(true);
      const res = await api.get<{ data: User[] }>('/master/teachers');
      setTeachersList(res.data || []);
    } catch (err: any) {
      console.error('Failed to load teachers list:', err);
    } finally {
      setLoadingTeachers(false);
    }
  };

  // Populate form fields on edit
  useEffect(() => {
    if (jurusanToEdit) {
      setKode(jurusanToEdit.kode || '');
      setSingkatan(jurusanToEdit.singkatan || '');
      setNama(jurusanToEdit.nama || '');
      setDeskripsi(jurusanToEdit.deskripsi || '');
      setKepalaJurusanId(jurusanToEdit.kepala_jurusan_id || '');
    } else {
      setKode('');
      setSingkatan('');
      setNama('');
      setDeskripsi('');
      setKepalaJurusanId('');
    }
    setKajurSearchQuery('');
  }, [jurusanToEdit, isOpen]);

  const selectedTeacher = teachersList.find(t => t.id === kepalaJurusanId);

  const filteredTeachers = teachersList.filter(t => {
    if (!kajurSearchQuery.trim()) return true;
    const q = kajurSearchQuery.toLowerCase();
    return (
      t.full_name?.toLowerCase().includes(q) ||
      t.nip_nis?.toLowerCase().includes(q) ||
      t.department?.toLowerCase().includes(q) ||
      t.username?.toLowerCase().includes(q)
    );
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!kode.trim() || !singkatan.trim() || !nama.trim()) {
      showToast('Kode, Singkatan, dan Nama Jurusan wajib diisi.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        kode: kode.trim().toUpperCase(),
        singkatan: singkatan.trim().toUpperCase(),
        nama: nama.trim(),
        deskripsi: deskripsi.trim() || undefined,
        kepala_jurusan_id: kepalaJurusanId || null
      };

      if (jurusanToEdit) {
        await api.put(`/master/jurusan/${jurusanToEdit.id}`, payload);
        showToast(`Program keahlian ${payload.nama} berhasil diperbarui!`, 'success');
      } else {
        await api.post('/master/jurusan', payload);
        showToast(`Program keahlian baru ${payload.nama} berhasil ditambahkan!`, 'success');
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan data jurusan.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={jurusanToEdit ? 'Ubah Data Program Keahlian' : 'Tambah Program Keahlian Baru'}
      subtitle="Atur kode kompetensi, singkatan kejuruan, dan Kepala Jurusan (Ketua Program Keahlian)"
      maxWidth="4xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Row 1: Kode & Singkatan */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Kode Bidang / Keahlian <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Hash className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                required
                value={kode}
                onChange={e => setKode(e.target.value)}
                placeholder="Contoh: PPLG-RPL, TJKT-TKJ, TO-TKR"
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl font-mono uppercase bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
              />
            </div>
            <p className="text-[10px] text-slate-400 mt-1">Kode standar kurikulum kejuruan SMKN 5 Tangerang</p>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Singkatan / Alias Rombel <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Bookmark className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                required
                value={singkatan}
                onChange={e => setSingkatan(e.target.value)}
                placeholder="Contoh: RPL, TKJ, TKR, TBSM, TITL, AKL"
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl font-mono uppercase font-bold text-indigo-700 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
              />
            </div>
            <p className="text-[10px] text-slate-400 mt-1">Digunakan untuk penamaan rombel kelas (misal: X RPL 1)</p>
          </div>
        </div>

        {/* Row 2: Nama Lengkap Program Keahlian */}
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Nama Lengkap Program Keahlian <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <GraduationCap className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              required
              value={nama}
              onChange={e => setNama(e.target.value)}
              placeholder="Contoh: Pengembangan Perangkat Lunak & Gim (RPL)"
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
            />
          </div>
        </div>

        {/* Row 3: Setting Kepala Jurusan (Kajur / Ketua Program Keahlian) */}
        <div className="bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/80 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-indigo-600" />
              <span className="font-bold text-slate-800">Kepala Jurusan (Ketua Program Keahlian)</span>
            </div>
            <span className="text-[11px] text-slate-400">Dapat ditentukan nanti</span>
          </div>

          <div>
            <label className="block font-medium text-slate-600 mb-1">
              Pilih Tenaga Pendidik / Guru Penanggung Jawab
            </label>
            <select
              value={kepalaJurusanId}
              onChange={e => setKepalaJurusanId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-medium"
            >
              <option value="">-- Belum Ditentukan (Kosong) --</option>
              {teachersList.map(teacher => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.full_name} {teacher.nip_nis ? `(NIP: ${teacher.nip_nis})` : ''} - {teacher.role_display_name || teacher.role_name}
                </option>
              ))}
            </select>
          </div>

          {/* Selected Kajur Preview Card */}
          {selectedTeacher && (
            <div className="p-3 bg-white rounded-xl border border-indigo-100 shadow-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold flex items-center justify-center shrink-0">
                  {selectedTeacher.full_name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h4 className="font-bold text-slate-800 text-xs">{selectedTeacher.full_name}</h4>
                  <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-0.5">
                    <span>NIP: {selectedTeacher.nip_nis || '-'}</span>
                    <span>•</span>
                    <span>{selectedTeacher.department || selectedTeacher.role_display_name || 'Guru Kejuruan'}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setKepalaJurusanId('')}
                className="text-[11px] text-rose-500 hover:text-rose-700 font-medium px-2 py-1 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
              >
                Hapus
              </button>
            </div>
          )}
        </div>

        {/* Row 4: Deskripsi & Profil Jurusan */}
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Deskripsi & Profil Kompetensi Kejuruan
          </label>
          <textarea
            rows={3}
            value={deskripsi}
            onChange={e => setDeskripsi(e.target.value)}
            placeholder="Mencakup fokus pembelajaran kejuruan, kompetensi keahlian unggulan, laboratorium penunjang, dan sertifikasi industri..."
            className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all leading-relaxed"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-xs disabled:opacity-50 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {submitting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Menyimpan...
              </>
            ) : jurusanToEdit ? (
              'Simpan Perubahan'
            ) : (
              'Tambah Program Keahlian'
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
