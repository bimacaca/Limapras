import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Peminjaman, KondisiBarang } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { FileCheck, Package, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { KondisiBadge } from '../common/Badge';

interface PengembalianModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  loan: Peminjaman | null;
}

export const PengembalianModal: React.FC<PengembalianModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  loan,
}) => {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  // Return state per item
  const [itemReturns, setItemReturns] = useState<
    Array<{
      barang_id: string;
      id_barang: string;
      nama_barang: string;
      kondisi_kembali: KondisiBarang;
      status_barang: string;
      denda_catatan: string;
    }>
  >([]);

  const [kondisiUmum, setKondisiUmum] = useState('Baik Lengkap');
  const [catatanUmum, setCatatanUmum] = useState('');

  // Re-synchronize items when modal opens or loan changes
  React.useEffect(() => {
    if (loan && isOpen) {
      const items = loan.items || [];
      if (items.length > 0) {
        setItemReturns(
          items.map(item => ({
            barang_id: item.barang_id,
            id_barang: item.id_barang || '',
            nama_barang: item.nama_barang || '',
            kondisi_kembali: (item.kondisi_saat_pinjam || 'B') as KondisiBarang,
            status_barang: 'Kembali Baik',
            denda_catatan: ''
          }))
        );
      } else {
        // Fetch loan details if items array wasn't attached
        api.get<any>(`/peminjaman/${loan.id}`).then(res => {
          const detailItems = res.details || res.items || [];
          setItemReturns(
            detailItems.map((item: any) => ({
              barang_id: item.barang_id,
              id_barang: item.id_barang || '',
              nama_barang: item.nama_barang || '',
              kondisi_kembali: (item.kondisi_saat_pinjam || 'B') as KondisiBarang,
              status_barang: 'Kembali Baik',
              denda_catatan: ''
            }))
          );
        }).catch(err => {
          console.error('Failed to fetch detailed loan items for return', err);
        });
      }
    }
  }, [loan, isOpen]);

  if (!isOpen || !loan) return null;

  // Calculate if overdue
  const now = new Date();
  const deadline = new Date(loan.batas_pengembalian);
  const isLate = now > deadline;
  const diffDays = isLate
    ? Math.max(1, Math.ceil((now.getTime() - deadline.getTime()) / (1000 * 60 * 60 * 24)))
    : 0;

  const handleItemChange = (index: number, field: string, value: any) => {
    const updated = [...itemReturns];
    (updated[index] as any)[field] = value;
    setItemReturns(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);

      const payload = {
        kondisi_umum: kondisiUmum,
        catatan: catatanUmum.trim(),
        details: itemReturns.map(item => ({
          barang_id: item.barang_id,
          kondisi_kembali: item.kondisi_kembali,
          status_barang: item.status_barang,
          denda_catatan: item.denda_catatan.trim()
        }))
      };

      await api.post(`/peminjaman/${loan.id}/return`, payload);
      showToast('Pengembalian barang berhasil diverifikasi dan dicatat!', 'success');
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal memproses pengembalian.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Verifikasi & Penerimaan Pengembalian Barang"
      subtitle={`Transaksi #${loan.nomor_transaksi} • Peminjam: ${loan.peminjam_nama}`}
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Overdue Alert banner if late */}
        {isLate && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-900 flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <div className="font-bold">Pengembalian Melebihi Batas Waktu ({diffDays} Hari Terlambat)</div>
              <div className="text-[11px] text-rose-700">
                Sistem akan secara otomatis mencatat pelanggaran keterlambatan (+{diffDays * 2} poin penalti) pada akun peminjam.
              </div>
            </div>
          </div>
        )}

        {/* Section 1: Item Inspection List */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-indigo-600" />
            Inspeksi Kondisi Fisik per Unit Barang
          </label>

          <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100 bg-white overflow-hidden">
            {itemReturns.map((item, idx) => (
              <div key={item.barang_id || idx} className="p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-slate-800">
                    {idx + 1}. {item.nama_barang}
                  </div>
                  <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                    {item.id_barang}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                      Kondisi Fisik Saat Kembali
                    </label>
                    <select
                      value={item.kondisi_kembali}
                      onChange={e => handleItemChange(idx, 'kondisi_kembali', e.target.value as KondisiBarang)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white"
                    >
                      <option value="B">Baik (B) - Berfungsi Normal</option>
                      <option value="KB">Kurang Baik (KB) - Cacat Ringan</option>
                      <option value="RB">Rusak Berat (RB) - Tidak Berfungsi</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                      Status Barang
                    </label>
                    <select
                      value={item.status_barang}
                      onChange={e => handleItemChange(idx, 'status_barang', e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white font-medium"
                    >
                      <option value="Kembali Baik">Kembali Lengkap & Baik</option>
                      <option value="Rusak">Rusak / Perlu Servis</option>
                      <option value="Hilang">Hilang / Tidak Dikembalikan</option>
                      <option value="Kurang Aksesoris">Kurang Aksesoris / Kabel</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                      Catatan / Denda (Jika ada)
                    </label>
                    <input
                      type="text"
                      value={item.denda_catatan}
                      onChange={e => handleItemChange(idx, 'denda_catatan', e.target.value)}
                      placeholder="e.g. Kabel HDMI hilang, lecet bodi"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 2: Ringkasan Pengembalian */}
        <div className="space-y-3 pt-2 border-t border-slate-100 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Kondisi Umum Penerimaan
              </label>
              <input
                type="text"
                value={kondisiUmum}
                onChange={e => setKondisiUmum(e.target.value)}
                placeholder="Contoh: Baik Lengkap, Sebagian Rusak, dll"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Catatan Petugas Penerima
              </label>
              <input
                type="text"
                value={catatanUmum}
                onChange={e => setCatatanUmum(e.target.value)}
                placeholder="Catatan serah terima gudang..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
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
            disabled={submitting}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            <FileCheck className="w-4 h-4" />
            {submitting ? 'Memproses...' : 'Konfirmasi Pengembalian Selesai'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
