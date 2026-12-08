import React, { useState, useEffect } from 'react';
import { useToast } from '../../context/ToastContext';
import { api } from '../../api/client';
import { Gedung } from '../../types';
import { Modal } from '../common/Modal';
import { Building, Layers, FileText, Hash } from 'lucide-react';

interface GedungFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newGedung?: Gedung) => void;
  gedungToEdit?: Gedung | null;
}

export const GedungFormModal: React.FC<GedungFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  gedungToEdit
}) => {
  const { showToast } = useToast();

  const [kode, setKode] = useState('');
  const [nama, setNama] = useState('');
  const [totalLantai, setTotalLantai] = useState<number | string>(1);
  const [deskripsi, setDeskripsi] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isEdit = Boolean(gedungToEdit);

  useEffect(() => {
    if (isOpen) {
      if (gedungToEdit) {
        setKode(gedungToEdit.kode || '');
        setNama(gedungToEdit.nama || '');
        setTotalLantai(gedungToEdit.total_lantai || 1);
        setDeskripsi(gedungToEdit.deskripsi || '');
      } else {
        setKode('');
        setNama('');
        setTotalLantai(1);
        setDeskripsi('');
      }
    }
  }, [isOpen, gedungToEdit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanKode = kode.trim().toUpperCase();
    const cleanNama = nama.trim();
    const cleanLantai = Math.max(1, Number(totalLantai) || 1);

    if (!cleanKode || !cleanNama) {
      showToast('Harap lengkapi Kode Gedung dan Nama Gedung.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      if (isEdit && gedungToEdit) {
        await api.put(`/master/gedung/${gedungToEdit.id}`, {
          kode: cleanKode,
          nama: cleanNama,
          total_lantai: cleanLantai,
          deskripsi: deskripsi.trim()
        });
        showToast('Data gedung berhasil diperbarui!', 'success');
        onSuccess({
          ...gedungToEdit,
          kode: cleanKode,
          nama: cleanNama,
          total_lantai: cleanLantai,
          deskripsi: deskripsi.trim()
        });
      } else {
        const res = await api.post<{ message: string; id: string }>('/master/gedung', {
          kode: cleanKode,
          nama: cleanNama,
          total_lantai: cleanLantai,
          deskripsi: deskripsi.trim()
        });
        showToast('Gedung baru berhasil ditambahkan!', 'success');
        onSuccess({
          id: res.id,
          kode: cleanKode,
          nama: cleanNama,
          total_lantai: cleanLantai,
          deskripsi: deskripsi.trim()
        });
      }
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan data gedung.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Ubah Data Gedung / Blok' : 'Tambah Gedung / Blok Baru'}
      subtitle="Definisikan identitas fisik gedung sekolah untuk pengelompokan ruangan dan aset"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-100 flex items-start gap-2.5">
          <Building className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
          <p className="text-[11px] text-indigo-900 leading-relaxed">
            Gedung berfungsi sebagai pengelompokan lokasi fisik ruangan (kelas, laboratorium, bengkel, kantor). Ruangan-ruangan nantinya dapat ditempatkan di dalam gedung ini.
          </p>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
            <Hash className="w-3.5 h-3.5 text-slate-400" />
            Kode Gedung / Blok <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={kode}
            onChange={e => setKode(e.target.value)}
            placeholder="Contoh: GDG-A, BLOK-RPL, BENGKEL-01"
            className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono uppercase bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
          <span className="text-[10px] text-slate-400 mt-0.5 block">Gunakan kode singkat pembeda lokasi</span>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
            <Building className="w-3.5 h-3.5 text-slate-400" />
            Nama Gedung / Blok <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={nama}
            onChange={e => setNama(e.target.value)}
            placeholder="Contoh: Gedung Teori & Laboratorium RPL"
            className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            Jumlah / Total Lantai <span className="text-rose-500">*</span>
          </label>
          <input
            type="number"
            min={1}
            max={20}
            required
            value={totalLantai}
            onChange={e => setTotalLantai(e.target.value)}
            placeholder="1"
            className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
          <span className="text-[10px] text-slate-400 mt-0.5 block">Maksimal tingkat lantai yang ada di gedung ini</span>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-slate-400" />
            Deskripsi & Keterangan Lokasi
          </label>
          <textarea
            rows={3}
            value={deskripsi}
            onChange={e => setDeskripsi(e.target.value)}
            placeholder="Contoh: Terletak di sayap barat kampus, menaungi ruang teori RPL dan Lab Jaringan Komputer."
            className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl transition-colors font-medium"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-colors font-semibold flex items-center gap-2"
          >
            <Building className="w-4 h-4" />
            {submitting ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Tambah Gedung'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
