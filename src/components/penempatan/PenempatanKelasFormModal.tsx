import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  DoorClosed,
  Building,
  User,
  Users,
  AlertTriangle,
  Layers,
  Sparkles,
  CheckCircle2,
  Info
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { PenempatanKelas, TahunAjaran, Jurusan, User as UserType } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

interface PenempatanKelasFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editData: PenempatanKelas | null;
  academicYears: TahunAjaran[];
  jurusans: Jurusan[];
  selectedTahunAjaranId: string;
}

export const PenempatanKelasFormModal: React.FC<PenempatanKelasFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  editData,
  academicYears,
  jurusans,
  selectedTahunAjaranId
}) => {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(false);

  // Form State
  const [tahunAjaranId, setTahunAjaranId] = useState('');
  const [tingkat, setTingkat] = useState<'X' | 'XI' | 'XII'>('X');
  const [jurusanId, setJurusanId] = useState('');
  const [namaKelas, setNamaKelas] = useState('');
  const [ruanganId, setRuanganId] = useState('');
  const [waliKelasId, setWaliKelasId] = useState('');
  const [waliKelasNama, setWaliKelasNama] = useState('');
  const [jumlahSiswa, setJumlahSiswa] = useState(36);
  const [keterangan, setKeterangan] = useState('');

  // Available rooms for selected academic year
  const [rooms, setRooms] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<UserType[]>([]);
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchTeachers();
      if (editData) {
        setTahunAjaranId(editData.tahun_ajaran_id);
        setTingkat(editData.tingkat);
        setJurusanId(editData.jurusan_id);
        setNamaKelas(editData.nama_kelas);
        setRuanganId(editData.ruangan_id);
        setWaliKelasId(editData.wali_kelas_id || '');
        setWaliKelasNama(editData.wali_kelas_nama || editData.wali_kelas_user_nama || '');
        setJumlahSiswa(editData.jumlah_siswa || 36);
        setKeterangan(editData.keterangan || '');
      } else {
        const defaultTa =
          selectedTahunAjaranId ||
          academicYears.find((ta) => ta.is_aktif === 1)?.id ||
          academicYears[0]?.id ||
          '';
        setTahunAjaranId(defaultTa);
        setTingkat('X');
        const defaultJur = jurusans[0]?.id || '';
        setJurusanId(defaultJur);
        setNamaKelas('');
        setRuanganId('');
        setWaliKelasId('');
        setWaliKelasNama('');
        setJumlahSiswa(36);
        setKeterangan('');
      }
      setConflictWarning(null);
    }
  }, [isOpen, editData, selectedTahunAjaranId, academicYears, jurusans]);

  // Fetch available rooms whenever tahunAjaranId changes
  useEffect(() => {
    if (isOpen && tahunAjaranId) {
      fetchRooms(tahunAjaranId, editData?.id);
    }
  }, [isOpen, tahunAjaranId, editData?.id]);

  const fetchRooms = async (taId: string, excludeId?: string) => {
    try {
      setLoadingRooms(true);
      const url = `/penempatan-kelas/available-rooms?tahun_ajaran_id=${taId}${
        excludeId ? `&exclude_penempatan_id=${excludeId}` : ''
      }`;
      const res = await api.get<{ data: any[] }>(url);
      setRooms(res.data || []);
    } catch (err) {
      console.error('Error fetching rooms:', err);
    } finally {
      setLoadingRooms(false);
    }
  };

  const fetchTeachers = async () => {
    try {
      const res = await api.get<{ data: UserType[] }>('/users');
      setTeachers(res.data || []);
    } catch (err) {
      console.error('Error fetching teachers:', err);
    }
  };

  // Auto generate suggestion for class name
  const handleAutoSuggestName = () => {
    const jur = jurusans.find((j) => j.id === jurusanId);
    if (jur) {
      setNamaKelas(`${tingkat} ${jur.singkatan} 1`);
    }
  };

  const handleRoomChange = (selectedId: string) => {
    setRuanganId(selectedId);
    const room = rooms.find((r) => r.id === selectedId);
    if (room && room.occupied_by_kelas) {
      setConflictWarning(
        `Perhatian: Ruangan ini sudah ditempati oleh kelas "${room.occupied_by_kelas}". Memilih ruangan ini akan menimpa alokasi tersebut.`
      );
    } else {
      setConflictWarning(null);
    }
  };

  const handleTeacherChange = (userId: string) => {
    setWaliKelasId(userId);
    if (userId) {
      const t = teachers.find((u) => u.id === userId);
      if (t) setWaliKelasNama(t.full_name);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tahunAjaranId || !tingkat || !jurusanId || !namaKelas.trim() || !ruanganId) {
      showToast('Mohon lengkapi data Tahun Ajaran, Tingkat, Jurusan, Nama Kelas, dan Ruangan.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        tahun_ajaran_id: tahunAjaranId,
        tingkat,
        jurusan_id: jurusanId,
        nama_kelas: namaKelas.trim(),
        ruangan_id: ruanganId,
        wali_kelas_id: waliKelasId || null,
        wali_kelas_nama: waliKelasNama || null,
        jumlah_siswa: Number(jumlahSiswa) || 36,
        keterangan: keterangan.trim() || null,
        force_override: true
      };

      if (editData) {
        await api.put(`/penempatan-kelas/${editData.id}`, payload);
        showToast(`Penempatan kelas "${namaKelas}" berhasil diperbarui!`, 'success');
      } else {
        await api.post('/penempatan-kelas', payload);
        showToast(`Penetapan ruangan untuk kelas "${namaKelas}" berhasil disimpan!`, 'success');
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan penempatan ruangan kelas.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedRoomObj = rooms.find((r) => r.id === ruanganId);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editData ? `Edit Penetapan: ${editData.nama_kelas}` : 'Tetapkan Ruangan Kelas Baru'}
    >
      <form onSubmit={handleSubmit} className="space-y-5 text-xs">
        {/* Periode & Tingkat */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-slate-700 font-semibold mb-1.5">
              Tahun Ajaran & Semester <span className="text-rose-500">*</span>
            </label>
            <select
              value={tahunAjaranId}
              onChange={(e) => setTahunAjaranId(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-900 font-medium focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              required
            >
              {academicYears.map((ta) => (
                <option key={ta.id} value={ta.id}>
                  {ta.nama} {ta.is_aktif ? '★ (Aktif Berjalan)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1.5">
              Tingkat Kelas <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['X', 'XI', 'XII'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTingkat(t)}
                  className={`py-2 rounded-xl font-bold border transition-colors cursor-pointer text-xs ${
                    tingkat === t
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  Kelas {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Jurusan & Nama Kelas */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-slate-700 font-semibold mb-1.5">
              Konsentrasi Keahlian (Jurusan) <span className="text-rose-500">*</span>
            </label>
            <select
              value={jurusanId}
              onChange={(e) => setJurusanId(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-900 font-medium focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              required
            >
              {jurusans.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.singkatan} - {j.nama}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-slate-700 font-semibold">
                Nama Rombel / Kelas <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={handleAutoSuggestName}
                className="text-[11px] text-emerald-600 hover:text-emerald-700 font-medium flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                Format Standar
              </button>
            </div>
            <input
              type="text"
              value={namaKelas}
              onChange={(e) => setNamaKelas(e.target.value)}
              placeholder="Contoh: X RPL 1, XI TKJ 2"
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-medium"
              required
            />
          </div>
        </div>

        {/* Pemilihan Ruangan */}
        <div className="space-y-2">
          <label className="block text-slate-700 font-semibold">
            Pilih Ruangan Kelas yang Ditempati <span className="text-rose-500">*</span>
          </label>
          <select
            value={ruanganId}
            onChange={(e) => handleRoomChange(e.target.value)}
            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-medium"
            required
          >
            <option value="">-- Pilih Ruangan Kelas --</option>
            {rooms.map((r) => {
              const isOccupied = !!r.occupied_by_kelas;
              return (
                <option key={r.id} value={r.id} className={isOccupied ? 'text-amber-600 font-medium' : ''}>
                  {r.gedung_kode} | {r.nama} ({r.kode}) - Lt.{r.lantai} [Kapasitas: {r.kapasitas} Kursi]
                  {isOccupied ? ` ⚠️ (Terisi: ${r.occupied_by_kelas})` : ' ✅ (Tersedia)'}
                </option>
              );
            })}
          </select>

          {/* Info Card Ruangan yang Dipilih */}
          {selectedRoomObj && (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-[11px]">
              <div className="flex items-center gap-2 text-slate-700 font-medium">
                <Building className="w-4 h-4 text-emerald-600" />
                <span>
                  {selectedRoomObj.gedung_nama} - Lantai {selectedRoomObj.lantai}
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-700 font-medium">
                <Users className="w-4 h-4 text-emerald-600" />
                <span>Kapasitas Standar: {selectedRoomObj.kapasitas} Siswa</span>
              </div>
            </div>
          )}

          {conflictWarning && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
              <span>{conflictWarning}</span>
            </div>
          )}
        </div>

        {/* Wali Kelas & Jumlah Siswa */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-slate-700 font-semibold mb-1.5">
              Wali Kelas (Pendidik / Tenaga Pengajar)
            </label>
            <select
              value={waliKelasId}
              onChange={(e) => handleTeacherChange(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 mb-2 font-medium"
            >
              <option value="">-- Pilih dari Daftar Guru / Staff --</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name} {t.nip_nis ? `(${t.nip_nis})` : ''} - {t.role_display_name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={waliKelasNama}
              onChange={(e) => setWaliKelasNama(e.target.value)}
              placeholder="Atau ketik nama Wali Kelas manual..."
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1.5">
              Jumlah Siswa Terdaftar di Kelas <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={jumlahSiswa}
              onChange={(e) => setJumlahSiswa(Number(e.target.value))}
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-medium"
              required
            />
            {selectedRoomObj && jumlahSiswa > selectedRoomObj.kapasitas && (
              <p className="text-[11px] text-amber-600 font-medium mt-1.5 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                Melebihi kapasitas kursi ruangan ({selectedRoomObj.kapasitas}).
              </p>
            )}
          </div>
        </div>

        {/* Keterangan */}
        <div>
          <label className="block text-slate-700 font-semibold mb-1.5">
            Catatan Tambahan / Fokus Kelas (Opsional)
          </label>
          <textarea
            rows={2}
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            placeholder="Contoh: Kelas Unggulan Coding, Siap Magang Industri, dll."
            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 resize-none"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors cursor-pointer border border-slate-200"
            disabled={submitting}
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs transition-colors cursor-pointer flex items-center gap-2 disabled:opacity-50"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Menyimpan...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                {editData ? 'Simpan Perubahan' : 'Tetapkan Ruangan Kelas'}
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
