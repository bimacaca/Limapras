import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Ruangan, Gedung, User } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { DoorClosed, Building, User as UserIcon, Users, Plus } from 'lucide-react';
import { GedungFormModal } from './GedungFormModal';

interface RuanganFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  ruanganToEdit?: Ruangan | null;
  gedungList: Gedung[];
  onGedungCreated?: (newGedung: Gedung) => void;
}

export const RuanganFormModal: React.FC<RuanganFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  ruanganToEdit,
  gedungList: initialGedungList,
  onGedungCreated,
}) => {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const isEdit = Boolean(ruanganToEdit);

  const [localGedungList, setLocalGedungList] = useState<Gedung[]>(initialGedungList);
  const [addGedungModalOpen, setAddGedungModalOpen] = useState(false);

  const [kode, setKode] = useState('');
  const [nama, setNama] = useState('');
  const [jenis, setJenis] = useState('Laboratorium Komputer');
  const [gedungId, setGedungId] = useState('');
  const [lantai, setLantai] = useState(1);
  const [kapasitas, setKapasitas] = useState(36);
  const [penanggungJawabId, setPenanggungJawabId] = useState('');
  const [fasilitas, setFasilitas] = useState('');
  const [status, setStatus] = useState<'TERSEDIA' | 'DIGUNAKAN' | 'PEMELIHARAAN' | 'NONAKTIF'>('TERSEDIA');
  const [keterangan, setKeterangan] = useState('');

  const [usersList, setUsersList] = useState<User[]>([]);

  useEffect(() => {
    setLocalGedungList(initialGedungList);
  }, [initialGedungList]);

  useEffect(() => {
    if (isOpen) {
      loadUsers();
      if (ruanganToEdit) {
        setKode(ruanganToEdit.kode);
        setNama(ruanganToEdit.nama);
        setJenis(ruanganToEdit.jenis);
        setGedungId(ruanganToEdit.gedung_id);
        setLantai(ruanganToEdit.lantai || 1);
        setKapasitas(ruanganToEdit.kapasitas || 36);
        setPenanggungJawabId(ruanganToEdit.penanggung_jawab_id || '');
        setFasilitas(ruanganToEdit.fasilitas || '');
        setStatus(ruanganToEdit.status || 'TERSEDIA');
        setKeterangan(ruanganToEdit.keterangan || '');
      } else {
        setKode('');
        setNama('');
        setJenis('Laboratorium Komputer');
        setGedungId(initialGedungList[0]?.id || '');
        setLantai(1);
        setKapasitas(36);
        setPenanggungJawabId('');
        setFasilitas('AC, Proyektor LCD, 36 Unit PC, Smart TV');
        setStatus('TERSEDIA');
        setKeterangan('');
      }
    }
  }, [isOpen, ruanganToEdit, initialGedungList]);

  const loadUsers = async () => {
    try {
      const res = await api.get<{ data: User[] }>('/users');
      setUsersList(res.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kode.trim() || !nama.trim() || !gedungId) {
      showToast('Harap lengkapi Kode Ruangan, Nama Ruangan, dan Gedung.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        kode: kode.trim(),
        nama: nama.trim(),
        jenis,
        gedung_id: gedungId,
        lantai: Number(lantai),
        kapasitas: Number(kapasitas),
        penanggung_jawab_id: penanggungJawabId || undefined,
        fasilitas: fasilitas.trim(),
        status,
        keterangan: keterangan.trim()
      };

      if (isEdit && ruanganToEdit) {
        await api.put(`/ruangan/${ruanganToEdit.id}`, payload);
        showToast('Data ruangan berhasil diperbarui!', 'success');
      } else {
        await api.post('/ruangan', payload);
        showToast('Ruangan baru berhasil didaftarkan!', 'success');
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan data ruangan.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Ubah Data Ruangan' : 'Tambah Ruangan Baru'}
      subtitle="Pengaturan data ruangan, laboratorium, kelas, atau aula SMKN 5 Tangerang"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Kode Ruangan <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={kode}
              onChange={e => setKode(e.target.value)}
              placeholder="Contoh: LAB-RPL-01, R-101, AULA-01"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:ring-2 focus:ring-indigo-500 bg-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Nama Ruangan <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={nama}
              onChange={e => setNama(e.target.value)}
              placeholder="Contoh: Lab Komputer RPL 1"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-slate-700">
                Gedung <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setAddGedungModalOpen(true)}
                className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 hover:underline cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                Tambah Gedung Baru
              </button>
            </div>
            <select
              required
              value={gedungId}
              onChange={e => setGedungId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">-- Pilih Gedung --</option>
              {localGedungList.map(g => (
                <option key={g.id} value={g.id}>
                  {g.nama} ({g.kode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Jenis Ruangan <span className="text-rose-500">*</span>
            </label>
            <select
              value={jenis}
              onChange={e => setJenis(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium"
            >
              <option value="Laboratorium Komputer">Laboratorium Komputer</option>
              <option value="Ruang Praktik Siswa">Ruang Praktik Siswa</option>
              <option value="Ruang Kelas Teori">Ruang Kelas Teori</option>
              <option value="Ruang Guru & Staf">Ruang Guru & Staf</option>
              <option value="Ruang Pimpinan">Ruang Pimpinan</option>
              <option value="Ruang Tata Usaha">Ruang Tata Usaha</option>
              <option value="Perpustakaan">Perpustakaan</option>
              <option value="Aula & Gedung Serbaguna">Aula & Gedung Serbaguna</option>
              <option value="Gudang Sarpras">Gudang Sarpras</option>
              <option value="Lapangan & Sarana Olahraga">Lapangan & Sarana Olahraga</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Lantai</label>
            <input
              type="number"
              min="1"
              max="5"
              value={lantai}
              onChange={e => setLantai(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Kapasitas (Orang)</label>
            <input
              type="number"
              min="1"
              value={kapasitas}
              onChange={e => setKapasitas(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Penanggung Jawab Ruangan (PIC)
            </label>
            <select
              value={penanggungJawabId}
              onChange={e => setPenanggungJawabId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
            >
              <option value="">-- Tanpa PIC Khusus (Kepala Sarpras) --</option>
              {usersList.map(u => (
                <option key={u.id} value={u.id}>
                  {u.full_name} ({u.role_display_name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Status Ketersediaan</label>
            <select
              value={status}
              onChange={e => setStatus(e.target.value as any)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium"
            >
              <option value="TERSEDIA">TERSEDIA (Dapat digunakan)</option>
              <option value="DIGUNAKAN">DIGUNAKAN (Sedang dipakai kelas)</option>
              <option value="PEMELIHARAAN">PEMELIHARAAN (Dalam renovasi/servis)</option>
              <option value="NONAKTIF">NONAKTIF</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">Fasilitas Ruangan</label>
            <input
              type="text"
              value={fasilitas}
              onChange={e => setFasilitas(e.target.value)}
              placeholder="Contoh: AC 2 PK, Proyektor LCD, Layar Lipat, Sound System, 36 Kursi Putar"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">Keterangan / Catatan</label>
            <textarea
              rows={2}
              value={keterangan}
              onChange={e => setKeterangan(e.target.value)}
              placeholder="Catatan SOP pemakaian atau jadwal khusus..."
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
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-xs transition-colors disabled:opacity-50"
          >
            {submitting ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Daftarkan Ruangan'}
          </button>
        </div>
      </form>

      {/* Sub-modal for Quick Add Gedung */}
      <GedungFormModal
        isOpen={addGedungModalOpen}
        onClose={() => setAddGedungModalOpen(false)}
        onSuccess={(newGedung) => {
          if (newGedung) {
            setLocalGedungList(prev => {
              if (prev.some(g => g.id === newGedung.id)) return prev;
              return [...prev, newGedung];
            });
            setGedungId(newGedung.id);
            if (onGedungCreated) {
              onGedungCreated(newGedung);
            }
          }
        }}
      />
    </Modal>
  );
};
