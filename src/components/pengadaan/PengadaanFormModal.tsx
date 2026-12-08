import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { KategoriBarang, Ruangan } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { ShoppingBag, Plus, Trash2, Package, Layers, FileCheck } from 'lucide-react';

interface PengadaanFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  kategoriList: KategoriBarang[];
  ruanganList: Ruangan[];
}

export const PengadaanFormModal: React.FC<PengadaanFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  kategoriList,
  ruanganList,
}) => {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  // Header State
  const [nomorPengadaan, setNomorPengadaan] = useState(
    () => `PGD-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [tanggal, setTanggal] = useState(new Date().toISOString().split('T')[0]);
  const [sumberDana, setSumberDana] = useState<'BOS Reguler' | 'BOS Kinerja' | 'BOPD Prov. Banten' | 'Komite / Hibah' | 'DAK Fisik SMK'>('BOS Reguler');
  const [caraPerolehan, setCaraPerolehan] = useState('Pembelian Melalui SIPLah');
  const [vendor, setVendor] = useState('');
  const [nomorKontrak, setNomorKontrak] = useState('');
  const [nomorBast, setNomorBast] = useState('');
  const [keterangan, setKeterangan] = useState('');

  // Item Templates to Generate
  const [itemsToGenerate, setItemsToGenerate] = useState<
    Array<{
      nama_barang: string;
      kode_barang: string;
      kategori_id: string;
      merk: string;
      tipe: string;
      spesifikasi: string;
      harga_satuan: number;
      jumlah: number;
      ruangan_id: string;
      is_borrowable: number;
    }>
  >([
    {
      nama_barang: '',
      kode_barang: '',
      kategori_id: kategoriList[0]?.id || '',
      merk: '',
      tipe: '',
      spesifikasi: '',
      harga_satuan: 0,
      jumlah: 1,
      ruangan_id: ruanganList[0]?.id || '',
      is_borrowable: 1
    }
  ]);

  const addItemRow = () => {
    setItemsToGenerate([
      ...itemsToGenerate,
      {
        nama_barang: '',
        kode_barang: '',
        kategori_id: kategoriList[0]?.id || '',
        merk: '',
        tipe: '',
        spesifikasi: '',
        harga_satuan: 0,
        jumlah: 1,
        ruangan_id: ruanganList[0]?.id || '',
        is_borrowable: 1
      }
    ]);
  };

  const removeItemRow = (idx: number) => {
    setItemsToGenerate(itemsToGenerate.filter((_, i) => i !== idx));
  };

  const updateItemRow = (idx: number, field: string, value: any) => {
    const copy = [...itemsToGenerate];
    (copy[idx] as any)[field] = value;
    setItemsToGenerate(copy);
  };

  const totalCalculatedValue = itemsToGenerate.reduce(
    (acc, curr) => acc + Number(curr.harga_satuan || 0) * Number(curr.jumlah || 1),
    0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomorPengadaan.trim()) {
      showToast('Nomor pengadaan / dokumen wajib diisi.', 'error');
      return;
    }

    const validItems = itemsToGenerate.filter(i => i.nama_barang.trim() && i.kategori_id);
    if (validItems.length === 0) {
      showToast('Minimal 1 jenis barang yang valid harus didaftarkan.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        nomor_pengadaan: nomorPengadaan.trim(),
        tanggal,
        sumber_dana: sumberDana,
        cara_perolehan: caraPerolehan,
        vendor: vendor.trim(),
        nomor_kontrak: nomorKontrak.trim(),
        nomor_bast: nomorBast.trim(),
        tanggal_bast: tanggal,
        total_nilai: totalCalculatedValue,
        keterangan: keterangan.trim(),
        generate_items: validItems
      };

      await api.post('/pengadaan', payload);
      showToast('Paket pengadaan dan unit aset berhasil digenerate ke database!', 'success');
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan pengadaan barang.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Registrasi Paket Pengadaan & Batch Aset Baru"
      subtitle="Otomatis meregistrasikan BAST pengadaan dan mengenerate unit sarana dengan kode QR unik"
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Section 1: Header Info */}
        <div className="space-y-3 p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl">
          <div className="font-bold text-slate-800 flex items-center gap-1.5 pb-1 border-b border-slate-200/60">
            <ShoppingBag className="w-4 h-4 text-indigo-600" />
            1. Informasi Dokumen Pengadaan & BAST
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                No. Pengadaan / Dokumen <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={nomorPengadaan}
                onChange={e => setNomorPengadaan(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-300 rounded-xl font-mono bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tanggal Perolehan <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={tanggal}
                onChange={e => setTanggal(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-300 rounded-xl bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Sumber Dana <span className="text-rose-500">*</span>
              </label>
              <select
                value={sumberDana}
                onChange={e => setSumberDana(e.target.value as any)}
                className="w-full px-3 py-1.5 border border-slate-300 rounded-xl bg-white font-medium"
              >
                <option value="BOS Reguler">BOS Reguler</option>
                <option value="BOS Kinerja">BOS Kinerja</option>
                <option value="BOPD Prov. Banten">BOPD Prov. Banten</option>
                <option value="DAK Fisik SMK">DAK Fisik SMK</option>
                <option value="Komite / Hibah">Komite / Hibah Industri</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Penyedia / Vendor</label>
              <input
                type="text"
                value={vendor}
                onChange={e => setVendor(e.target.value)}
                placeholder="Contoh: PT. Bintang Edukasi Pratama"
                className="w-full px-3 py-1.5 border border-slate-300 rounded-xl bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">No. BAST / SPK</label>
              <input
                type="text"
                value={nomorBast}
                onChange={e => setNomorBast(e.target.value)}
                placeholder="020/BAST-SARPRAS/SMK5/2026"
                className="w-full px-3 py-1.5 border border-slate-300 rounded-xl font-mono bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Cara Perolehan</label>
              <input
                type="text"
                value={caraPerolehan}
                onChange={e => setCaraPerolehan(e.target.value)}
                placeholder="Pembelian SIPLah / Bantuan Pusat"
                className="w-full px-3 py-1.5 border border-slate-300 rounded-xl bg-white"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Items to Generate */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="font-bold text-slate-800 flex items-center gap-1.5">
              <Package className="w-4 h-4 text-indigo-600" />
              2. Daftar Barang yang Diterima (Generate Otomatis)
            </div>
            <button
              type="button"
              onClick={addItemRow}
              className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold rounded-xl border border-indigo-200 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Baris Barang
            </button>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {itemsToGenerate.map((item, idx) => (
              <div
                key={idx}
                className="p-3 bg-white border border-slate-200 rounded-2xl space-y-2 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-700">Barang #{idx + 1}</span>
                  {itemsToGenerate.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItemRow(idx)}
                      className="text-rose-500 hover:text-rose-700 p-1"
                      title="Hapus baris"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                      Nama Barang <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={item.nama_barang}
                      onChange={e => updateItemRow(idx, 'nama_barang', e.target.value)}
                      placeholder="e.g. PC Komputer Desktop All-in-One Core i5"
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                      Kategori <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={item.kategori_id}
                      onChange={e => {
                        const kat = kategoriList.find(k => k.id === e.target.value);
                        updateItemRow(idx, 'kategori_id', e.target.value);
                        if (kat) updateItemRow(idx, 'kode_barang', kat.kode);
                      }}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white"
                    >
                      {kategoriList.map(k => (
                        <option key={k.id} value={k.id}>
                          {k.nama} ({k.kode})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                      Ruangan Penempatan <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={item.ruangan_id}
                      onChange={e => updateItemRow(idx, 'ruangan_id', e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white"
                    >
                      {ruanganList.map(r => (
                        <option key={r.id} value={r.id}>
                          {r.nama}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                      Merk & Model
                    </label>
                    <input
                      type="text"
                      value={item.merk}
                      onChange={e => updateItemRow(idx, 'merk', e.target.value)}
                      placeholder="Lenovo V50a / Asus"
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                      Harga Satuan (Rp)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={item.harga_satuan}
                      onChange={e => updateItemRow(idx, 'harga_satuan', Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono bg-slate-50 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                      Jumlah Unit (Batch Auto-ID) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={item.jumlah}
                      onChange={e => updateItemRow(idx, 'jumlah', Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-bold text-indigo-700 bg-slate-50 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                      Dapat Dipinjam?
                    </label>
                    <select
                      value={item.is_borrowable}
                      onChange={e => updateItemRow(idx, 'is_borrowable', Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white"
                    >
                      <option value="1">Ya (Dapat Dipinjam)</option>
                      <option value="0">Tidak (Aset Tetap Ruang)</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 3: Summary calculation */}
        <div className="p-3.5 bg-indigo-50/50 border border-indigo-200 rounded-2xl flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] text-indigo-900 font-semibold">Total Nilai Anggaran Pengadaan:</div>
            <div className="font-mono text-base font-bold text-indigo-700">
              Rp {totalCalculatedValue.toLocaleString('id-ID')}
            </div>
          </div>
          <div className="text-right text-[11px] text-slate-500">
            Total Unit: <strong className="text-slate-800">{itemsToGenerate.reduce((a, c) => a + Number(c.jumlah || 1), 0)} Aset</strong>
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
            <FileCheck className="w-3.5 h-3.5" />
            {submitting ? 'Menyimpan...' : 'Simpan & Terbitkan BAST Pengadaan'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
