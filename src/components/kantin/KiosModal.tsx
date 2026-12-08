import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { KantinKios, KiosOperasionalStatus, GradeSanitasi } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Store, MapPin, Zap, User, Phone, DollarSign, Calendar, ShieldCheck, FileText, CheckSquare } from 'lucide-react';

interface KiosModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  kios: KantinKios | null;
}

const COMMON_FACILITIES = [
  'Wastafel Stainless',
  'Grease Trap Lemak',
  'Exhaust Hood',
  'Display Warmer / Chiller',
  'Submeter Listrik Digital',
  'Kran Air Bersih',
  'Stop Kontak 3 Lubang',
  'Tempat Sampah Tertutup'
];

export const KiosModal: React.FC<KiosModalProps> = ({ isOpen, onClose, onSuccess, kios }) => {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    kode: '',
    nama_kios: '',
    blok_lokasi: 'Blok A',
    nama_pemilik: '',
    nik_pemilik: '',
    no_telepon: '',
    luas_m2: 10,
    daya_listrik_va: 2200,
    no_meter_listrik: '',
    fasilitas_sarpras: 'Wastafel Stainless, Grease Trap Lemak, Submeter Listrik Digital',
    tarif_sewa_bulanan: 450000,
    tanggal_mulai_kontrak: new Date().toISOString().split('T')[0],
    tanggal_akhir_kontrak: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().split('T')[0],
    status_operasional: 'AKTIF' as KiosOperasionalStatus,
    grade_sanitasi: 'A' as GradeSanitasi,
    keterangan: ''
  });

  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([]);

  useEffect(() => {
    if (kios) {
      setFormData({
        kode: kios.kode,
        nama_kios: kios.nama_kios,
        blok_lokasi: kios.blok_lokasi,
        nama_pemilik: kios.nama_pemilik,
        nik_pemilik: kios.nik_pemilik || '',
        no_telepon: kios.no_telepon,
        luas_m2: kios.luas_m2,
        daya_listrik_va: kios.daya_listrik_va,
        no_meter_listrik: kios.no_meter_listrik || '',
        fasilitas_sarpras: kios.fasilitas_sarpras,
        tarif_sewa_bulanan: kios.tarif_sewa_bulanan,
        tanggal_mulai_kontrak: kios.tanggal_mulai_kontrak,
        tanggal_akhir_kontrak: kios.tanggal_akhir_kontrak,
        status_operasional: kios.status_operasional,
        grade_sanitasi: kios.grade_sanitasi || 'A',
        keterangan: kios.keterangan || ''
      });

      const currentFacs = kios.fasilitas_sarpras.split(',').map(s => s.trim());
      setSelectedFacilities(currentFacs);
    } else {
      setFormData({
        kode: '',
        nama_kios: '',
        blok_lokasi: '',
        nama_pemilik: '',
        nik_pemilik: '',
        no_telepon: '',
        luas_m2: 10,
        daya_listrik_va: 2200,
        no_meter_listrik: 'KWH-KTN-A04',
        fasilitas_sarpras: 'Wastafel Stainless, Grease Trap Lemak, Submeter Listrik Digital',
        tarif_sewa_bulanan: 450000,
        tanggal_mulai_kontrak: new Date().toISOString().split('T')[0],
        tanggal_akhir_kontrak: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().split('T')[0],
        status_operasional: 'AKTIF',
        grade_sanitasi: 'A',
        keterangan: ''
      });
      setSelectedFacilities(['Wastafel Stainless', 'Grease Trap Lemak', 'Submeter Listrik Digital']);
    }
  }, [kios, isOpen]);

  const toggleFacility = (item: string) => {
    let updated: string[];
    if (selectedFacilities.includes(item)) {
      updated = selectedFacilities.filter(f => f !== item);
    } else {
      updated = [...selectedFacilities, item];
    }
    setSelectedFacilities(updated);
    setFormData(prev => ({ ...prev, fasilitas_sarpras: updated.join(', ') }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.kode || !formData.nama_kios || !formData.nama_pemilik || !formData.no_telepon) {
      showToast('Harap lengkapi field wajib bertanda bintang (*)', 'error');
      return;
    }

    try {
      setLoading(true);
      if (kios) {
        await api.put(`/kantin/kios/${kios.id}`, formData);
        showToast('Data kios kantin berhasil diperbarui', 'success');
      } else {
        await api.post('/kantin/kios', formData);
        showToast('Kios kantin baru berhasil ditambahkan', 'success');
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err?.message || 'Terjadi kesalahan saat menyimpan data kios', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={kios ? 'Ubah Data Kios & Tenant Kantin' : 'Tambah Kios & Tenant Baru'}
      subtitle="Pengelolaan data kios, pengelola tenant, meteran listrik, dan fasilitas sarpras"
      maxWidth="4xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Section 1: Identitas & Kode Kios */}
        <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
            <Store className="w-4 h-4 text-indigo-600" />
            Identitas Kios & Lokasi
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kode Kios <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.kode}
                onChange={e => setFormData({ ...formData, kode: e.target.value.toUpperCase() })}
                placeholder="Contoh: KTN-A01"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 uppercase"
              />
              <p className="text-[10px] text-slate-400 mt-1">Format: KTN-[Blok][Nomor], misal KTN-A01</p>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Kios / Brand Tenant <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.nama_kios}
                onChange={e => setFormData({ ...formData, nama_kios: e.target.value })}
                placeholder="Contoh: Kios Soto & Rawon Nusantara Bu Siti"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Blok Lokasi Kantin <span className="text-rose-500">*</span>
              </label>
              <select
                value={formData.blok_lokasi}
                onChange={e => setFormData({ ...formData, blok_lokasi: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="Blok A">Blok A</option>
                <option value="Blok B">Blok B</option>
                <option value="Blok C">Blok C</option>
                <option value="Blok D">Blok D</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Luas Kios (m²)
              </label>
              <input
                type="number"
                step="0.5"
                min="3"
                value={formData.luas_m2}
                onChange={e => setFormData({ ...formData, luas_m2: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Data Pemilik & Kontak */}
        <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
            <User className="w-4 h-4 text-emerald-600" />
            Pengelola / Pemilik Tenant
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Pemilik / Mitra <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.nama_pemilik}
                onChange={e => setFormData({ ...formData, nama_pemilik: e.target.value })}
                placeholder="Contoh: Hj. Siti Rahmawati"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nomor WhatsApp / HP <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.no_telepon}
                onChange={e => setFormData({ ...formData, no_telepon: e.target.value })}
                placeholder="0812-xxxx-xxxx"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                NIK KTP Pemilik
              </label>
              <input
                type="text"
                value={formData.nik_pemilik}
                onChange={e => setFormData({ ...formData, nik_pemilik: e.target.value })}
                placeholder="360312xxxxxxxxxx"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Fasilitas Sarpras & Utilitas Listrik */}
        <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
            <Zap className="w-4 h-4 text-amber-600" />
            Utilitas Daya & Fasilitas Sarpras
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Daya Listrik Terpasang
              </label>
              <select
                value={formData.daya_listrik_va}
                onChange={e => setFormData({ ...formData, daya_listrik_va: parseInt(e.target.value) })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="900">900 VA (1 Phase)</option>
                <option value="1300">1.300 VA (1 Phase)</option>
                <option value="2200">2.200 VA (1 Phase)</option>
                <option value="3500">3.500 VA (1 Phase)</option>
                <option value="4400">4.400 VA (1 Phase)</option>
                <option value="6600">6.600 VA (3 Phase)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nomor ID Submeter Listrik
              </label>
              <input
                type="text"
                value={formData.no_meter_listrik}
                onChange={e => setFormData({ ...formData, no_meter_listrik: e.target.value })}
                placeholder="Contoh: KWH-KTN-A01"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Fasilitas Sarpras yang Disediakan Sekolah:
              </label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {COMMON_FACILITIES.map(item => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleFacility(item)}
                    className={`flex items-center gap-2 p-2 rounded-lg text-xs border text-left transition-colors cursor-pointer ${
                      selectedFacilities.includes(item)
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-800 font-semibold'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className={`w-3.5 h-3.5 rounded-sm flex items-center justify-center border ${
                      selectedFacilities.includes(item) ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300'
                    }`}>
                      {selectedFacilities.includes(item) && '✓'}
                    </div>
                    <span className="truncate">{item}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Section 4: Tarif Sewa & Kontrak */}
        <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
            <DollarSign className="w-4 h-4 text-emerald-600" />
            Tarif Sewa & Status Operasional
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tarif Sewa Bulanan (Rp)
              </label>
              <input
                type="number"
                min="0"
                step="25000"
                value={formData.tarif_sewa_bulanan}
                onChange={e => setFormData({ ...formData, tarif_sewa_bulanan: parseInt(e.target.value) || 0 })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status Operasional
              </label>
              <select
                value={formData.status_operasional}
                onChange={e => setFormData({ ...formData, status_operasional: e.target.value as KiosOperasionalStatus })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="AKTIF">AKTIF (Beroperasi)</option>
                <option value="LIBUR">LIBUR (Sementara)</option>
                <option value="RENOVASI">RENOVASI</option>
                <option value="KONTRAK_HABIS">KONTRAK HABIS</option>
                <option value="DIBEKUKAN">DIBEKUKAN (Pelanggaran)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mulai Kontrak
              </label>
              <input
                type="date"
                value={formData.tanggal_mulai_kontrak}
                onChange={e => setFormData({ ...formData, tanggal_mulai_kontrak: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Akhir Kontrak
              </label>
              <input
                type="date"
                value={formData.tanggal_akhir_kontrak}
                onChange={e => setFormData({ ...formData, tanggal_akhir_kontrak: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Catatan / Legalitas & Keterangan Khusus
            </label>
            <textarea
              rows={2}
              value={formData.keterangan}
              onChange={e => setFormData({ ...formData, keterangan: e.target.value })}
              placeholder="Contoh: Sertifikat pelatihan penjamah makanan dari Dinas Kesehatan 2026..."
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl transition-colors flex items-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
          >
            {loading ? 'Menyimpan...' : kios ? 'Simpan Perubahan' : 'Tambah Kios'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
