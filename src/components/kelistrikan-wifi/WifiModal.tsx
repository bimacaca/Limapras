import React, { useState, useEffect } from 'react';
import { useToast } from '../../context/ToastContext';
import { api } from '../../api/client';
import { WifiAccessPoint, Gedung, Ruangan, User } from '../../types';
import { Modal } from '../common/Modal';
import { Wifi } from 'lucide-react';

interface WifiModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  itemToEdit?: WifiAccessPoint | null;
}

export const WifiModal: React.FC<WifiModalProps> = ({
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
    ssid: 'SMKN5-',
    merk_tipe: 'Ubiquiti UniFi U6 Pro',
    gedung_id: '',
    ruangan_id: '',
    posisi: 'Plafon',
    ip_address: '192.168.',
    mac_address: '',
    frekuensi: 'Wi-Fi 6 (Dual-Band 2.4 & 5 GHz)',
    bandwidth_mbps: 300,
    klien_terhubung: 0,
    status: 'ONLINE',
    penanggung_jawab_id: '',
    tanggal_restart_terakhir: new Date().toISOString().replace('T', ' ').substring(0, 19),
    keterangan: ''
  });

  useEffect(() => {
    if (isOpen) {
      loadDependencies();
      if (itemToEdit) {
        setFormData({
          kode: itemToEdit.kode,
          nama: itemToEdit.nama,
          ssid: itemToEdit.ssid,
          merk_tipe: itemToEdit.merk_tipe,
          gedung_id: itemToEdit.gedung_id,
          ruangan_id: itemToEdit.ruangan_id || '',
          posisi: itemToEdit.posisi || 'Plafon',
          ip_address: itemToEdit.ip_address,
          mac_address: itemToEdit.mac_address || '',
          frekuensi: itemToEdit.frekuensi,
          bandwidth_mbps: itemToEdit.bandwidth_mbps,
          klien_terhubung: itemToEdit.klien_terhubung,
          status: itemToEdit.status,
          penanggung_jawab_id: itemToEdit.penanggung_jawab_id || '',
          tanggal_restart_terakhir: itemToEdit.tanggal_restart_terakhir || new Date().toISOString().replace('T', ' ').substring(0, 19),
          keterangan: itemToEdit.keterangan || ''
        });
      } else {
        setFormData({
          kode: `AP-TITIK-${Math.floor(100 + Math.random() * 900)}`,
          nama: '',
          ssid: 'SMKN5-',
          merk_tipe: 'Ubiquiti UniFi U6 Pro',
          gedung_id: '',
          ruangan_id: '',
          posisi: 'Plafon',
          ip_address: '192.168.',
          mac_address: '',
          frekuensi: 'Wi-Fi 6 (Dual-Band 2.4 & 5 GHz)',
          bandwidth_mbps: 300,
          klien_terhubung: 0,
          status: 'ONLINE',
          penanggung_jawab_id: '',
          tanggal_restart_terakhir: new Date().toISOString().replace('T', ' ').substring(0, 19),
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

      if (!itemToEdit && gRes.data?.length > 0) {
        setFormData(prev => ({ ...prev, gedung_id: prev.gedung_id || gRes.data[0].id }));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const filteredRuangan = ruanganList.filter(r => !formData.gedung_id || r.gedung_id === formData.gedung_id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.kode || !formData.nama || !formData.ssid || !formData.ip_address || !formData.gedung_id) {
      showToast('Harap lengkapi kode, nama titik AP, SSID, IP address, dan gedung.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      if (itemToEdit) {
        await api.put(`/kelistrikan-wifi/wifi/${itemToEdit.id}`, formData);
        showToast('Data Access Point Wi-Fi berhasil diperbarui!', 'success');
      } else {
        await api.post('/kelistrikan-wifi/wifi', formData);
        showToast('Access Point Wi-Fi baru berhasil didaftarkan!', 'success');
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan data Wi-Fi.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={itemToEdit ? 'Ubah Access Point & Wi-Fi' : 'Tambah Access Point Baru'}
      subtitle="Infrastruktur jaringan nirkabel, SSID hotspot, IP address, dan alokasi bandwidth"
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Kode Access Point <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.kode}
              onChange={e => setFormData({ ...formData, kode: e.target.value.toUpperCase() })}
              placeholder="Contoh: AP-LAB-TKJ01"
              className="w-full px-3.5 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white uppercase"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nama SSID Wi-Fi <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.ssid}
              onChange={e => setFormData({ ...formData, ssid: e.target.value })}
              placeholder="Contoh: SMKN5-LAB-TKJ"
              className="w-full px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nama Titik / Deskripsi <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.nama}
              onChange={e => setFormData({ ...formData, nama: e.target.value })}
              placeholder="Contoh: AP Lab Komputer TKJ Lantai 2"
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Merk & Model Perangkat
            </label>
            <input
              type="text"
              value={formData.merk_tipe}
              onChange={e => setFormData({ ...formData, merk_tipe: e.target.value })}
              placeholder="Contoh: Ubiquiti UniFi U6 Pro, MikroTik cAP ax"
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Lokasi Gedung <span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={formData.gedung_id}
              onChange={e => setFormData({ ...formData, gedung_id: e.target.value, ruangan_id: '' })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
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
              Ruangan Spesifik
            </label>
            <select
              value={formData.ruangan_id}
              onChange={e => setFormData({ ...formData, ruangan_id: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
            >
              <option value="">Seluruh Area / Koridor</option>
              {filteredRuangan.map(r => (
                <option key={r.id} value={r.id}>
                  {r.nama} (Lt. {r.lantai})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Posisi Penempatan
            </label>
            <select
              value={formData.posisi}
              onChange={e => setFormData({ ...formData, posisi: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white"
            >
              <option value="Plafon">Plafon (Ceiling)</option>
              <option value="Dinding">Dinding (Wall Mount)</option>
              <option value="Rak Server">Rak Server / Wallmount Rack</option>
              <option value="Outdoor">Outdoor / Tiang</option>
              <option value="Meja / Stand">Meja / Desktop</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Alamat IP Statis (LAN) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.ip_address}
              onChange={e => setFormData({ ...formData, ip_address: e.target.value })}
              placeholder="192.168.10.25"
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              MAC Address (Opsional)
            </label>
            <input
              type="text"
              value={formData.mac_address}
              onChange={e => setFormData({ ...formData, mac_address: e.target.value })}
              placeholder="74:83:C2:11:44:A1"
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Frekuensi / Standar</label>
            <select
              value={formData.frekuensi}
              onChange={e => setFormData({ ...formData, frekuensi: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            >
              <option value="Wi-Fi 6 (Dual-Band 2.4 & 5 GHz)">Wi-Fi 6 (802.11ax Dual-Band)</option>
              <option value="Dual-Band (2.4 & 5 GHz)">Dual-Band (2.4 & 5.0 GHz)</option>
              <option value="5.0 GHz Only">5.0 GHz High-Speed Only</option>
              <option value="2.4 GHz Only">2.4 GHz Long-Range Only</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Bandwidth Limit (Mbps)</label>
            <input
              type="number"
              min="10"
              step="10"
              value={formData.bandwidth_mbps}
              onChange={e => setFormData({ ...formData, bandwidth_mbps: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Estimasi Klien Terhubung</label>
            <input
              type="number"
              min="0"
              value={formData.klien_terhubung}
              onChange={e => setFormData({ ...formData, klien_terhubung: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Status Access Point</label>
            <select
              value={formData.status}
              onChange={e => setFormData({ ...formData, status: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ONLINE">🟢 Online / Aktif Normal</option>
              <option value="DEGRADED">🟡 Sinyal Lemah / Lambat</option>
              <option value="MAINTENANCE">🔵 Maintenance / Konfigurasi</option>
              <option value="OFFLINE">🔴 Offline / Terputus</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Teknisi / PIC Jaringan</label>
            <select
              value={formData.penanggung_jawab_id}
              onChange={e => setFormData({ ...formData, penanggung_jawab_id: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Pilih Teknisi Jaringan...</option>
              {technicians.map(t => (
                <option key={t.id} value={t.id}>
                  {t.full_name} ({t.role_display_name})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Catatan & Keterangan</label>
          <textarea
            rows={2}
            value={formData.keterangan}
            onChange={e => setFormData({ ...formData, keterangan: e.target.value })}
            placeholder="VLAN ID, DHCP Pool, portal autentikasi, port switch PoE, atau jadwal pengecekan berkala..."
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
            <Wifi className="w-4 h-4" />
            {submitting ? 'Menyimpan...' : itemToEdit ? 'Simpan Perubahan' : 'Daftarkan AP'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
