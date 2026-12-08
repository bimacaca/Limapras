import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Barang } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Wrench, AlertTriangle, Package, DollarSign, Calendar, Search } from 'lucide-react';

interface MaintenanceFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialBarangId?: string;
}

export const MaintenanceFormModal: React.FC<MaintenanceFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialBarangId,
}) => {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const [barangList, setBarangList] = useState<Barang[]>([]);
  const [loadingBarang, setLoadingBarang] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedBarang, setSelectedBarang] = useState<Barang | null>(null);
  const [jenisKerusakan, setJenisKerusakan] = useState('');
  const [tingkatKerusakan, setTingkatKerusakan] = useState<'Ringan' | 'Sedang' | 'Berat'>('Sedang');
  const [deskripsi, setDeskripsi] = useState('');
  const [teknisi, setTeknisi] = useState('');
  const [vendor, setVendor] = useState('');
  const [estimasiBiaya, setEstimasiBiaya] = useState<number>(0);
  const [targetSelesai, setTargetSelesai] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split('T')[0];
  });

  useEffect(() => {
    if (isOpen) {
      loadBarang();
    } else {
      setSelectedBarang(null);
      setJenisKerusakan('');
      setDeskripsi('');
      setTeknisi('');
      setVendor('');
      setEstimasiBiaya(0);
    }
  }, [isOpen]);

  const loadBarang = async () => {
    try {
      setLoadingBarang(true);
      const res = await api.get<{ data: Barang[] }>('/barang');
      const all = res.data || [];
      setBarangList(all);
      if (initialBarangId) {
        const found = all.find(b => b.id === initialBarangId);
        if (found) setSelectedBarang(found);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingBarang(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBarang) {
      showToast('Pilih aset barang yang membutuhkan pemeliharaan/perbaikan.', 'error');
      return;
    }
    if (!jenisKerusakan.trim() || !deskripsi.trim()) {
      showToast('Harap isi jenis kerusakan dan deskripsi gejala kerusakan.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        barang_id: selectedBarang.id,
        jenis_kerusakan: jenisKerusakan.trim(),
        tingkat_kerusakan: tingkatKerusakan,
        deskripsi: deskripsi.trim(),
        teknisi: teknisi.trim(),
        vendor: vendor.trim(),
        estimasi_biaya: Number(estimasiBiaya) || 0,
        target_selesai: targetSelesai
      };

      await api.post('/maintenance', payload);
      showToast('Tiket pemeliharaan & perbaikan aset berhasil dibuat!', 'success');
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal membuat tiket pemeliharaan.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredBarang = barangList.filter(
    b =>
      b.nama_barang.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.id_barang.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.merk && b.merk.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Laporkan Kerusakan & Buat Tiket Servis"
      subtitle="Pencatatan pemeliharaan aset, perbaikan teknisi, suku cadang, dan estimasi biaya"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Section 1: Asset Selection */}
        <div className="space-y-2">
          <label className="font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-indigo-600" />
            1. Pilih Aset yang Rusak / Perlu Servis <span className="text-rose-500">*</span>
          </label>

          {selectedBarang ? (
            <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-slate-800">{selectedBarang.nama_barang}</div>
                <div className="text-[11px] text-indigo-700 font-mono">
                  {selectedBarang.id_barang} &bull; {selectedBarang.ruangan_nama || '-'} &bull; Merk: {selectedBarang.merk || '-'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBarang(null)}
                className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 font-semibold rounded-lg border border-slate-200 shadow-xs"
              >
                Ganti
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Cari aset berdasarkan nama, merk, kode barang..."
                  className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-xl bg-white"
                />
              </div>

              <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white">
                {filteredBarang.slice(0, 8).map(b => (
                  <div
                    key={b.id}
                    onClick={() => setSelectedBarang(b)}
                    className="p-2 flex items-center justify-between hover:bg-indigo-50/50 cursor-pointer"
                  >
                    <div>
                      <div className="font-semibold text-slate-800">{b.nama_barang}</div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {b.id_barang} &bull; {b.ruangan_nama || '-'} &bull; Kondisi: {b.kondisi}
                      </div>
                    </div>
                    <span className="text-[11px] text-indigo-600 font-semibold">+ Pilih</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Section 2: Kerusakan & Diagnosa */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <label className="font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <Wrench className="w-3.5 h-3.5 text-indigo-600" />
            2. Gejala & Detail Kerusakan
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Jenis Kerusakan <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={jenisKerusakan}
                onChange={e => setJenisKerusakan(e.target.value)}
                placeholder="Contoh: Power Supply Mati, Layar Blank, Suku Cadang Patah"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tingkat Kerusakan <span className="text-rose-500">*</span>
              </label>
              <select
                value={tingkatKerusakan}
                onChange={e => setTingkatKerusakan(e.target.value as any)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium"
              >
                <option value="Ringan">Ringan (Masih bisa beroperasi sebagian)</option>
                <option value="Sedang">Sedang (Perlu pergantian sparepart kecil)</option>
                <option value="Berat">Berat (Mati total / Kerusakan komponen utama)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Deskripsi Gejala / Kronologi Kerusakan <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={2}
                required
                value={deskripsi}
                onChange={e => setDeskripsi(e.target.value)}
                placeholder="Jelaskan secara rinci kendala yang dialami saat pengoperasian..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Teknisi & Estimasi Biaya */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <label className="font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5 text-indigo-600" />
            3. Penugasan Teknisi & Perkiraan Biaya
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Teknisi / Petugas</label>
              <input
                type="text"
                value={teknisi}
                onChange={e => setTeknisi(e.target.value)}
                placeholder="e.g. Tim IT Internal / Pak Budi"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Vendor Servis Luar</label>
              <input
                type="text"
                value={vendor}
                onChange={e => setVendor(e.target.value)}
                placeholder="e.g. CV Prima Solusi"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Estimasi Biaya (Rp)</label>
              <input
                type="number"
                min="0"
                step="5000"
                value={estimasiBiaya}
                onChange={e => setEstimasiBiaya(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono bg-white"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block font-semibold text-slate-700 mb-1">Target Tanggal Selesai</label>
              <input
                type="date"
                value={targetSelesai}
                onChange={e => setTargetSelesai(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
              />
            </div>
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
            <Wrench className="w-3.5 h-3.5" />
            {submitting ? 'Menyimpan...' : 'Terbitkan Tiket Servis'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
