import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Barang, User } from '../../types';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { KondisiBadge } from '../common/Badge';
import {
  ArrowLeftRight,
  Package,
  Plus,
  Trash2,
  Calendar,
  Clock,
  AlertTriangle,
  Search,
  CheckCircle2
} from 'lucide-react';

interface PeminjamanFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const PeminjamanFormModal: React.FC<PeminjamanFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { user, hasRole } = useAuth();
  const { showToast } = useToast();

  const [availableBarang, setAvailableBarang] = useState<Barang[]>([]);
  const [loadingBarang, setLoadingBarang] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Selected items in cart
  const [selectedItems, setSelectedItems] = useState<Barang[]>([]);

  // Loan Form State
  const [tujuan, setTujuan] = useState('');
  const [tanggalMulai, setTanggalMulai] = useState(new Date().toISOString().split('T')[0]);
  const [batasPengembalian, setBatasPengembalian] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  });
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // If Admin/Operator creating for other user
  const [userList, setUserList] = useState<User[]>([]);
  const [targetUserId, setTargetUserId] = useState('');

  const isAdminOrOperator = hasRole(['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU']);

  useEffect(() => {
    if (isOpen) {
      loadAvailableBarang();
      if (isAdminOrOperator) {
        loadUsers();
      }
    } else {
      setSelectedItems([]);
      setTujuan('');
      setCatatan('');
      setTargetUserId('');
    }
  }, [isOpen]);

  const loadAvailableBarang = async () => {
    try {
      setLoadingBarang(true);
      const res = await api.get<{ data: Barang[] }>('/barang', {
        status_operasional: 'Tersedia',
        is_borrowable: 1
      });
      setAvailableBarang(res.data || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat daftar barang yang tersedia.', 'error');
    } finally {
      setLoadingBarang(false);
    }
  };

  const loadUsers = async () => {
    try {
      const res = await api.get<{ data: User[] }>('/users');
      setUserList(res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const addItem = (barang: Barang) => {
    if (selectedItems.some(i => i.id === barang.id)) return;
    setSelectedItems([...selectedItems, barang]);
  };

  const removeItem = (barangId: string) => {
    setSelectedItems(selectedItems.filter(i => i.id !== barangId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) {
      showToast('Pilih minimal 1 barang untuk dipinjam.', 'error');
      return;
    }
    if (!tujuan.trim()) {
      showToast('Harap isi keperluan/tujuan peminjaman.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        peminjam_id: isAdminOrOperator && targetUserId ? targetUserId : user?.id,
        tujuan: tujuan.trim(),
        tanggal_mulai: tanggalMulai,
        batas_pengembalian: batasPengembalian,
        catatan: catatan.trim(),
        items: selectedItems.map(item => ({
          barang_id: item.id,
          catatan: ''
        }))
      };

      await api.post('/peminjaman', payload);
      showToast('Pengajuan peminjaman multi-barang berhasil dibuat!', 'success');
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal mengajukan peminjaman.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredBarang = availableBarang.filter(
    b =>
      !selectedItems.some(item => item.id === b.id) &&
      (b.nama_barang.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.id_barang.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.merk && b.merk.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (b.ruangan_nama && b.ruangan_nama.toLowerCase().includes(searchQuery.toLowerCase())))
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Pengajuan Peminjaman Multi-Barang"
      subtitle="Pilih sarana & prasarana yang ingin dipinjam untuk keperluan pembelajaran atau dinas"
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* If user compliance is warning */}
        {user?.compliance_status === 'DIBATASI' && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              Perhatian: Akun Anda sedang dalam status <strong>DIBATASI</strong> karena riwayat keterlambatan atau penalti. Pengajuan ini memerlukan persetujuan khusus Kepala Sarpras.
            </span>
          </div>
        )}

        {/* Admin/Operator selector for user */}
        {isAdminOrOperator && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Peminjam / Pemohon <span className="text-slate-400">(Default: Anda sendiri)</span>
            </label>
            <select
              value={targetUserId}
              onChange={e => setTargetUserId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
            >
              <option value="">-- Diri Sendiri ({user?.full_name}) --</option>
              {userList.map(u => (
                <option key={u.id} value={u.id}>
                  {u.full_name} ({u.role_display_name} - {u.department || 'Guru/Staf'})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Section 1: Item Selection & Cart */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-indigo-600" />
              Barang yang Dipinjam ({selectedItems.length} Dipilih)
            </label>
            <span className="text-[11px] text-slate-500">Mendukung peminjaman multi-unit sekaligus</span>
          </div>

          {/* Selected Items Tray */}
          {selectedItems.length === 0 ? (
            <div className="p-4 border-2 border-dashed border-slate-200 rounded-2xl text-center text-xs text-slate-400">
              Belum ada barang yang dipilih. Cari dan klik "+ Tambah" pada daftar barang di bawah.
            </div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {selectedItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="p-2.5 bg-indigo-50/50 border border-indigo-200 rounded-xl flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 flex items-center gap-2 truncate">
                      <span>{idx + 1}. {item.nama_barang}</span>
                      <span className="font-mono text-[10px] text-indigo-700 bg-white px-1.5 py-0.5 rounded border border-indigo-200">
                        {item.id_barang}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      Ruang: {item.ruangan_nama || '-'} &bull; Kondisi: {item.kondisi === 'B' ? 'Baik' : 'Kurang Baik'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="p-1.5 text-rose-500 hover:bg-rose-100 rounded-lg transition-colors shrink-0"
                    title="Hapus dari daftar pinjam"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Search Available Stock */}
          <div className="space-y-2 pt-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Cari barang yang tersedia (Laptop, Proyektor, Sound, Alat Lab)..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>

            {/* Quick Available List */}
            <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white">
              {loadingBarang ? (
                <div className="p-3 text-center text-xs text-slate-400">Memuat stok barang...</div>
              ) : filteredBarang.length === 0 ? (
                <div className="p-3 text-center text-xs text-slate-400">
                  {searchQuery ? 'Tidak ada barang cocok yang berstatus Tersedia.' : 'Semua barang telah dipilih atau tidak ada stok tersedia.'}
                </div>
              ) : (
                filteredBarang.slice(0, 10).map(b => (
                  <div key={b.id} className="p-2 flex items-center justify-between gap-2 hover:bg-slate-50 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 truncate">{b.nama_barang}</div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {b.id_barang} &bull; {b.ruangan_nama || '-'} &bull; {b.merk || ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => addItem(b)}
                      className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold rounded-lg text-xs transition-colors shrink-0 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      Pilih
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Section 2: Jadwal & Keperluan */}
        <div className="space-y-3 pt-3 border-t border-slate-100">
          <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
            2. Jadwal & Keperluan
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal Mulai Pinjam <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={tanggalMulai}
                onChange={e => setTanggalMulai(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Batas Pengembalian <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                min={tanggalMulai}
                value={batasPengembalian}
                onChange={e => setBatasPengembalian(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white font-semibold text-indigo-700"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Keperluan / Tujuan Peminjaman <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={tujuan}
                onChange={e => setTujuan(e.target.value)}
                placeholder="Contoh: Pembelajaran Praktik RPL Kelas XI, Ujian Sekolah di Lab 3, Kegiatan OSIS"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Tambahan (Opsional)
              </label>
              <textarea
                rows={2}
                value={catatan}
                onChange={e => setCatatan(e.target.value)}
                placeholder="Spesifikasi kelengkapan kabel, adaptor, atau catatan serah terima..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting || selectedItems.length === 0}
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            {submitting ? 'Mengajukan...' : `Ajukan Pinjam (${selectedItems.length} Barang)`}
          </button>
        </div>
      </form>
    </Modal>
  );
};
