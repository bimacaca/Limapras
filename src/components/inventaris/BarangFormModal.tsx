import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Barang, KategoriBarang, Ruangan, KondisiBarang, StatusOperasional, StatusAset } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Package, Layers, MapPin, DollarSign, FileText, CheckCircle2 } from 'lucide-react';

interface BarangFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  barangToEdit?: Barang | null;
  kategoriList: KategoriBarang[];
  ruanganList: Ruangan[];
}

export const BarangFormModal: React.FC<BarangFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  barangToEdit,
  kategoriList,
  ruanganList,
}) => {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const isEdit = Boolean(barangToEdit);

  // Form states
  const [idBarang, setIdBarang] = useState('');
  const [namaBarang, setNamaBarang] = useState('');
  const [kodeBarang, setKodeBarang] = useState('1.3.2.10.02.03.003');
  const [kategoriId, setKategoriId] = useState('');
  const [ruanganId, setRuanganId] = useState('');
  const [merk, setMerk] = useState('');
  const [tipe, setTipe] = useState('');
  const [spesifikasi, setSpesifikasi] = useState('');
  const [kondisi, setKondisi] = useState<KondisiBarang>('B');
  const [statusOperasional, setStatusOperasional] = useState<StatusOperasional>('Tersedia');
  const [statusAset, setStatusAset] = useState<StatusAset>('Inventaris');
  const [isBorrowable, setIsBorrowable] = useState(1);
  const [tahunPerolehan, setTahunPerolehan] = useState(new Date().getFullYear());
  const [sumberDana, setSumberDana] = useState('BOS / APBD');
  const [caraPerolehan, setCaraPerolehan] = useState('Pembelian');
  const [hargaSatuan, setHargaSatuan] = useState(0);
  const [nomorBast, setNomorBast] = useState('');
  const [tanggalBast, setTanggalBast] = useState('');
  const [nomorPabrik, setNomorPabrik] = useState('');
  const [posisi, setPosisi] = useState('');
  const [bahan, setBahan] = useState('');
  const [ukuran, setUkuran] = useState('');
  const [satuan, setSatuan] = useState('Unit');
  const [keterangan, setKeterangan] = useState('');

  // Batch generation mode for new items
  const [isBatch, setIsBatch] = useState(false);
  const [batchCount, setBatchCount] = useState(1);

  useEffect(() => {
    if (barangToEdit) {
      setIdBarang(barangToEdit.id_barang || '');
      setNamaBarang(barangToEdit.nama_barang || '');
      setKodeBarang(barangToEdit.kode_barang || '1.3.2.10.02.03.003');
      setKategoriId(barangToEdit.kategori_id || '');
      setRuanganId(barangToEdit.ruangan_id || '');
      setMerk(barangToEdit.merk || '');
      setTipe(barangToEdit.tipe || '');
      setSpesifikasi(barangToEdit.spesifikasi || '');
      setKondisi(barangToEdit.kondisi || 'B');
      setStatusOperasional(barangToEdit.status_operasional || 'Tersedia');
      setStatusAset(barangToEdit.status_aset || 'Inventaris');
      setIsBorrowable(barangToEdit.is_borrowable !== undefined ? barangToEdit.is_borrowable : 1);
      setTahunPerolehan(barangToEdit.tahun_perolehan || new Date().getFullYear());
      setSumberDana(barangToEdit.sumber_dana || 'BOS / APBD');
      setCaraPerolehan(barangToEdit.cara_perolehan || 'Pembelian');
      setHargaSatuan(barangToEdit.harga_satuan || 0);
      setNomorBast(barangToEdit.nomor_bast || '');
      setTanggalBast(barangToEdit.tanggal_bast || '');
      setNomorPabrik(barangToEdit.nomor_pabrik || '');
      setPosisi(barangToEdit.posisi || '');
      setBahan(barangToEdit.bahan || '');
      setUkuran(barangToEdit.ukuran || '');
      setSatuan(barangToEdit.satuan || 'Unit');
      setKeterangan(barangToEdit.keterangan || '');
      setIsBatch(false);
    } else {
      resetForm();
    }
  }, [barangToEdit, isOpen]);

  // Auto-fill kode klasifikasi BMN berdasarkan kategori yang dipilih
  useEffect(() => {
    if (kategoriId) {
      const selectedKategori = kategoriList.find(k => k.id === kategoriId);
      if (selectedKategori) {
        setKodeBarang(selectedKategori.kode);
      }
    }
  }, [kategoriId, kategoriList]);

  const resetForm = () => {
    setIdBarang('');
    setNamaBarang('');
    setKodeBarang('1.3.2.10.02.03.003');
    setKategoriId(kategoriList[0]?.id || '');
    setRuanganId(ruanganList[0]?.id || '');
    setMerk('');
    setTipe('');
    setSpesifikasi('');
    setKondisi('B');
    setStatusOperasional('Tersedia');
    setStatusAset('Inventaris');
    setIsBorrowable(1);
    setTahunPerolehan(new Date().getFullYear());
    setSumberDana('BOS / APBD');
    setCaraPerolehan('Pembelian');
    setHargaSatuan(0);
    setNomorBast('');
    setTanggalBast('');
    setNomorPabrik('');
    setPosisi('');
    setBahan('');
    setUkuran('');
    setSatuan('Unit');
    setKeterangan('');
    setIsBatch(false);
    setBatchCount(1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaBarang.trim() || !kategoriId || !ruanganId) {
      showToast('Mohon lengkapi Nama Barang, Kategori, dan Ruangan Lokasi.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        id_barang: idBarang.trim(),
        nama_barang: namaBarang.trim(),
        kode_barang: kodeBarang.trim(),
        kategori_id: kategoriId,
        ruangan_id: ruanganId,
        merk: merk.trim(),
        tipe: tipe.trim(),
        spesifikasi: spesifikasi.trim(),
        kondisi,
        status_operasional: statusOperasional,
        status_aset: statusAset,
        is_borrowable: isBorrowable,
        tahun_perolehan: Number(tahunPerolehan),
        sumber_dana: sumberDana.trim(),
        cara_perolehan: caraPerolehan.trim(),
        harga_satuan: Number(hargaSatuan),
        nomor_bast: nomorBast.trim(),
        tanggal_bast: tanggalBast,
        nomor_pabrik: nomorPabrik.trim(),
        posisi: posisi.trim(),
        bahan: bahan.trim(),
        ukuran: ukuran.trim(),
        satuan: satuan.trim(),
        keterangan: keterangan.trim(),
        jumlah_unit: isBatch ? Number(batchCount) : 1
      };

      if (isEdit && barangToEdit) {
        await api.put(`/barang/${barangToEdit.id}`, payload);
        showToast('Data barang berhasil diperbarui!', 'success');
      } else {
        await api.post('/barang', payload);
        showToast(
          isBatch
            ? `Berhasil menambahkan ${batchCount} unit aset dengan ID registrasi otomatis!`
            : 'Barang inventaris baru berhasil didaftarkan!',
          'success'
        );
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan data barang.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Ubah Informasi Barang' : 'Registrasi Barang / Aset Baru'}
      subtitle={
        isEdit
          ? `Perbarui informasi inventaris untuk ${barangToEdit?.id_barang}`
          : 'Pencatatan sarana & prasarana individual dengan auto-generator ID unik'
      }
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Toggle Batch Mode if creating */}
        {!isEdit && (
          <div className="p-3 bg-indigo-50/60 border border-indigo-200/80 rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              <div>
                <div className="text-xs font-bold text-slate-800">Registrasi Massal (Batch Mode)</div>
                <div className="text-[11px] text-slate-500">
                  Buat beberapa unit identik sekaligus dengan ID unik otomatis
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-slate-700 cursor-pointer flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={isBatch}
                  onChange={e => setIsBatch(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                />
                Aktifkan Batch
              </label>
              {isBatch && (
                <input
                  type="number"
                  min="2"
                  max="100"
                  value={batchCount}
                  onChange={e => setBatchCount(Math.max(2, parseInt(e.target.value) || 2))}
                  className="w-16 px-2 py-1 text-xs border border-indigo-300 rounded-lg bg-white font-bold text-center"
                />
              )}
            </div>
          </div>
        )}

        {/* Section 1: Data Pokok */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-indigo-600" />
            1. Identitas Pokok Barang
          </h4>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ID Registrasi {!isEdit && <span className="text-slate-500 text-[10px]">(opsional - auto-generate jika kosong)</span>}
            </label>
            <input
              type="text"
              value={idBarang}
              onChange={e => setIdBarang(e.target.value)}
              placeholder={isEdit ? "Contoh: INV-2026-000001" : "Contoh: INV-2026-000001 (biarkan kosong untuk auto-generate)"}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Barang <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={namaBarang}
                onChange={e => setNamaBarang(e.target.value)}
                placeholder="Contoh: Laptop Asus VivoBook 14, LCD Proyektor Epson EB-X500"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kategori Barang <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={kategoriId}
                onChange={e => setKategoriId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              >
                <option value="">-- Pilih Kategori --</option>
                {kategoriList.map(k => (
                  <option key={k.id} value={k.id}>
                    {k.nama} ({k.kode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kode Klasifikasi BMN
              </label>
              <input
                type="text"
                value={kodeBarang}
                onChange={e => setKodeBarang(e.target.value)}
                disabled
                placeholder="e.g. 1.3.2.10.02.03.003"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white disabled:bg-slate-100 disabled:text-slate-600 disabled:cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Merk / Brand</label>
              <input
                type="text"
                value={merk}
                onChange={e => setMerk(e.target.value)}
                placeholder="Contoh: Epson, Asus, Olympic"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tipe / Model</label>
              <input
                type="text"
                value={tipe}
                onChange={e => setTipe(e.target.value)}
                placeholder="Contoh: EB-X500, Core i5 8GB"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Lokasi & Status */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-emerald-600" />
            2. Lokasi & Status Operasional
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ruangan Penempatan <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={ruanganId}
                onChange={e => setRuanganId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              >
                <option value="">-- Pilih Ruangan --</option>
                {ruanganList.map(r => (
                  <option key={r.id} value={r.id}>
                    {r.nama} ({r.gedung_nama || 'Gedung'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kondisi Fisik</label>
              <select
                value={kondisi}
                onChange={e => setKondisi(e.target.value as KondisiBarang)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white font-medium"
              >
                <option value="B">Baik (B)</option>
                <option value="KB">Kurang Baik (KB)</option>
                <option value="RB">Rusak Berat (RB)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status Operasional</label>
              <select
                value={statusOperasional}
                onChange={e => setStatusOperasional(e.target.value as StatusOperasional)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              >
                <option value="Tersedia">Tersedia</option>
                <option value="Dipinjam">Dipinjam</option>
                <option value="Dalam Perbaikan">Dalam Perbaikan</option>
                <option value="Rusak">Rusak</option>
                <option value="Tidak Layak Pakai">Tidak Layak Pakai</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Izin Peminjaman</label>
              <select
                value={isBorrowable}
                onChange={e => setIsBorrowable(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              >
                <option value={1}>Dapat Dipinjam (Bisa dipinjam guru/staf)</option>
                <option value={0}>Tidak Boleh Dipinjam (Aset tetap ruangan)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Posisi / Rak</label>
              <input
                type="text"
                value={posisi}
                onChange={e => setPosisi(e.target.value)}
                placeholder="Contoh: Lemari 02, Rak Atas"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">No. Seri / Pabrik</label>
              <input
                type="text"
                value={nomorPabrik}
                onChange={e => setNomorPabrik(e.target.value)}
                placeholder="Serial Number / S/N"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Keuangan & Pengadaan */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5 text-indigo-600" />
            3. Perolehan & Keuangan
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tahun Perolehan</label>
              <input
                type="number"
                value={tahunPerolehan}
                onChange={e => setTahunPerolehan(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Sumber Dana</label>
              <input
                type="text"
                value={sumberDana}
                onChange={e => setSumberDana(e.target.value)}
                placeholder="BOS / BOPD / Komite / Hibah"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Harga Satuan (Rp)</label>
              <input
                type="number"
                min="0"
                value={hargaSatuan}
                onChange={e => setHargaSatuan(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white font-mono"
              />
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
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
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {submitting ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : isBatch ? `Daftarkan ${batchCount} Unit` : 'Daftarkan Barang'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
