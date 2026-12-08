import React, { useState, useEffect } from 'react';
import { useToast } from '../../context/ToastContext';
import { api } from '../../api/client';
import { Kelistrikan, Gedung, Ruangan, User } from '../../types';
import { Modal } from '../common/Modal';
import { Zap, CheckCircle2 } from 'lucide-react';

interface KelistrikanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  itemToEdit?: Kelistrikan | null;
}

export const KelistrikanModal: React.FC<KelistrikanModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  itemToEdit
}) => {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const [gedungList, setGedungList] = useState<Gedung[]>([]);
  const [ruanganList, setRuanganList] = useState<Ruangan[]>([]);
  const [technicians, setTechnicians] = useState<User[]>([]);

  const [formData, setFormData] = useState({
    kode: '',
    nama: '',
    jenis: 'Panel Distribusi / MCB',
    gedung_id: '',
    ruangan_id: '',
    daya_va: 13200,
    fasa: '3 Phase',
    tegangan_volt: 220,
    beban_saat_ini_watt: 3500,
    sumber_daya: 'PLN',
    jumlah_mcb: 12,
    jumlah_stop_kontak: 24,
    status: 'NORMAL',
    penanggung_jawab_id: '',
    tanggal_pemeriksaan_terakhir: new Date().toISOString().split('T')[0],
    keterangan: ''
  });

  useEffect(() => {
    if (isOpen) {
      loadDependencies();
      if (itemToEdit) {
        setFormData({
          kode: itemToEdit.kode,
          nama: itemToEdit.nama,
          jenis: itemToEdit.jenis,
          gedung_id: itemToEdit.gedung_id,
          ruangan_id: itemToEdit.ruangan_id || '',
          daya_va: itemToEdit.daya_va,
          fasa: itemToEdit.fasa,
          tegangan_volt: itemToEdit.tegangan_volt,
          beban_saat_ini_watt: itemToEdit.beban_saat_ini_watt,
          sumber_daya: itemToEdit.sumber_daya,
          jumlah_mcb: itemToEdit.jumlah_mcb,
          jumlah_stop_kontak: itemToEdit.jumlah_stop_kontak,
          status: itemToEdit.status,
          penanggung_jawab_id: itemToEdit.penanggung_jawab_id || '',
          tanggal_pemeriksaan_terakhir: itemToEdit.tanggal_pemeriksaan_terakhir || new Date().toISOString().split('T')[0],
          keterangan: itemToEdit.keterangan || ''
        });
      } else {
        setFormData({
          kode: `PNL-${Math.floor(100 + Math.random() * 900)}`,
          nama: '',
          jenis: 'Panel Distribusi / MCB',
          gedung_id: '',
          ruangan_id: '',
          daya_va: 13200,
          fasa: '3 Phase',
          tegangan_volt: 220,
          beban_saat_ini_watt: 2500,
          sumber_daya: 'PLN',
          jumlah_mcb: 12,
          jumlah_stop_kontak: 24,
          status: 'NORMAL',
          penanggung_jawab_id: '',
          tanggal_pemeriksaan_terakhir: new Date().toISOString().split('T')[0],
          keterangan: ''
        });
      }
    }
  }, [isOpen, itemToEdit]);

  const loadDependencies = async () => {
    try {
      const [gRes, rRes, uRes] = await Promise.all([
        api.get<{ data: Gedung[] }>('/master/gedung'),
        api.get<{ data: Ruangan[] }>('/master/ruangan'),
        api.get<{ data: User[] }>('/users')
      ]);
      setGedungList(gRes.data || []);
      setRuanganList(rRes.data || []);
      setTechnicians(uRes.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.kode || !formData.nama || !formData.gedung_id) {
      showToast('Harap lengkapi kode, nama titik, dan gedung.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      if (itemToEdit) {
        await api.put(`/kelistrikan-wifi/kelistrikan/${itemToEdit.id}`, formData);
        showToast('Data titik kelistrikan berhasil diperbarui.', 'success');
      } else {
        await api.post('/kelistrikan-wifi/kelistrikan', formData);
        showToast('Data titik kelistrikan berhasil ditambahkan.', 'success');
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan data kelistrikan.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRuangan = ruanganList.filter(
    r => !formData.gedung_id || r.gedung_id === formData.gedung_id
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={itemToEdit ? 'Ubah Data Titik Kelistrikan' : 'Tambah Titik Kelistrikan Baru'}
      subtitle="Kelola parameter panel distribusi, daya listrik, MCB, dan lokasi infrastruktur"
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Kode Panel / Titik <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.kode}
              onChange={e => setFormData({ ...formData, kode: e.target.value.toUpperCase() })}
              placeholder="Contoh: PNL-01, MDP-A"
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white font-mono font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Kategori / Jenis Infrastruktur <span className="text-rose-500">*</span>
            </label>
            <select
              value={formData.jenis}
              onChange={e => setFormData({ ...formData, jenis: e.target.value })}
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
            >
              <option value="Panel Distribusi / MCB">Panel Distribusi / MCB Sub-Panel</option>
              <option value="Trafo Utama / Gardu">Trafo Utama / Gardu Listrik</option>
              <option value="Jalur Stop Kontak Lab">Jalur Stop Kontak Lab / Ruangan</option>
              <option value="Kelistrikan Penerangan">Kelistrikan Penerangan / Lampu Gedung</option>
              <option value="UPS / Backup Daya">UPS / Sistem Backup Daya Server</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Nama Titik / Deskripsi Panel <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={formData.nama}
            onChange={e => setFormData({ ...formData, nama: e.target.value })}
            placeholder="Contoh: Panel Utama Gedung A (Lab Komputer & Server)"
            className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Lokasi Gedung <span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={formData.gedung_id}
              onChange={e => setFormData({ ...formData, gedung_id: e.target.value, ruangan_id: '' })}
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
            >
              <option value="">Pilih Gedung...</option>
              {gedungList.map(g => (
                <option key={g.id} value={g.id}>
                  {g.nama} ({g.kode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Ruangan Spesifik (Opsional)
            </label>
            <select
              value={formData.ruangan_id}
              onChange={e => setFormData({ ...formData, ruangan_id: e.target.value })}
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
            >
              <option value="">Seluruh Area / Luar Ruangan</option>
              {filteredRuangan.map(r => (
                <option key={r.id} value={r.id}>
                  {r.nama} (Lt. {r.lantai})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Kapasitas (VA)</label>
            <input
              type="number"
              min="0"
              step="100"
              value={formData.daya_va}
              onChange={e => setFormData({ ...formData, daya_va: Number(e.target.value) })}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Tipe Fasa</label>
            <select
              value={formData.fasa}
              onChange={e => setFormData({ ...formData, fasa: e.target.value })}
              className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
            >
              <option value="3 Phase">3 Phase</option>
              <option value="1 Phase">1 Phase</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Tegangan (Volt)</label>
            <input
              type="number"
              value={formData.tegangan_volt}
              onChange={e => setFormData({ ...formData, tegangan_volt: Number(e.target.value) })}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Beban Aktif (Watt)</label>
            <input
              type="number"
              min="0"
              value={formData.beban_saat_ini_watt}
              onChange={e => setFormData({ ...formData, beban_saat_ini_watt: Number(e.target.value) })}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Sumber Daya</label>
            <select
              value={formData.sumber_daya}
              onChange={e => setFormData({ ...formData, sumber_daya: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            >
              <option value="PLN">PLN (Utama)</option>
              <option value="Genset Otomatis">Genset Otomatis</option>
              <option value="Solar Cell / UPS">Solar Cell / UPS Backup</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Jalur MCB</label>
            <input
              type="number"
              min="1"
              value={formData.jumlah_mcb}
              onChange={e => setFormData({ ...formData, jumlah_mcb: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Titik Stop Kontak</label>
            <input
              type="number"
              min="0"
              value={formData.jumlah_stop_kontak}
              onChange={e => setFormData({ ...formData, jumlah_stop_kontak: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Status Jalur</label>
            <select
              value={formData.status}
              onChange={e => setFormData({ ...formData, status: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            >
              <option value="NORMAL">🟢 Stabil / Normal</option>
              <option value="BEBAN_TINGGI">🟡 Beban Tinggi (Warning)</option>
              <option value="PEMELIHARAAN">🔵 Pemeliharaan</option>
              <option value="PADAM">🔴 Padam / Putus</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Teknisi / PIC</label>
            <select
              value={formData.penanggung_jawab_id}
              onChange={e => setFormData({ ...formData, penanggung_jawab_id: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Pilih Teknisi Listrik...</option>
              {technicians.map(t => (
                <option key={t.id} value={t.id}>
                  {t.full_name} ({t.role_display_name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Tgl Cek Terakhir</label>
            <input
              type="date"
              value={formData.tanggal_pemeriksaan_terakhir}
              onChange={e => setFormData({ ...formData, tanggal_pemeriksaan_terakhir: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Catatan & Keterangan</label>
          <textarea
            rows={2}
            value={formData.keterangan}
            onChange={e => setFormData({ ...formData, keterangan: e.target.value })}
            placeholder="Catatan jalur beban, kabel distribusi, breaker utama, atau jadwal servis berkala..."
            className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
          />
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Zap className="w-4 h-4" />
            {submitting ? 'Menyimpan...' : itemToEdit ? 'Simpan Perubahan' : 'Tambah Titik Listrik'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
