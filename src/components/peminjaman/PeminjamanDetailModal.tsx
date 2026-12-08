import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Peminjaman, PeminjamanItem } from '../../types';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { LoanStatusBadge, KondisiBadge, ComplianceBadge } from '../common/Badge';
import {
  ArrowLeftRight,
  Package,
  Calendar,
  User,
  CheckCircle2,
  XCircle,
  Clock,
  Printer,
  FileCheck,
  Shield,
  AlertCircle
} from 'lucide-react';

interface PeminjamanDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  loan: Peminjaman | null;
  onStatusUpdated: () => void;
  onOpenPengembalian?: (loan: Peminjaman) => void;
  onOpenPerpanjangan?: (loan: Peminjaman) => void;
}

export const PeminjamanDetailModal: React.FC<PeminjamanDetailModalProps> = ({
  isOpen,
  onClose,
  loan,
  onStatusUpdated,
  onOpenPengembalian,
  onOpenPerpanjangan,
}) => {
  const { user, hasRole, hasPermission } = useAuth();
  const { showToast } = useToast();

  const [processing, setProcessing] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectForm, setShowRejectForm] = useState(false);

  if (!isOpen || !loan) return null;

  const canApprove = hasRole(['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU', 'KEPALA_SEKOLAH']);
  const isBorrower = user?.id === loan.peminjam_id;

  const handleApprove = async () => {
    try {
      setProcessing(true);
      await api.post(`/peminjaman/${loan.id}/approve`, {
        status: 'APPROVED',
        catatan: 'Disetujui oleh Petugas Sarana Prasarana'
      });
      showToast('Peminjaman telah disetujui! Barang siap diserahterimakan.', 'success');
      onStatusUpdated();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyetujui peminjaman.', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectReason.trim()) {
      showToast('Harap berikan alasan penolakan.', 'error');
      return;
    }

    try {
      setProcessing(true);
      await api.post(`/peminjaman/${loan.id}/approve`, {
        status: 'REJECTED',
        catatan: rejectReason.trim()
      });
      showToast('Peminjaman telah ditolak.', 'info');
      onStatusUpdated();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal menolak peminjaman.', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleHandover = async () => {
    try {
      setProcessing(true);
      await api.post(`/peminjaman/${loan.id}/handover`, {
        catatan: 'Barang telah diambil oleh peminjam dalam kondisi baik'
      });
      showToast('Serah terima barang berhasil dicatat! Status sekarang: Dipinjam.', 'success');
      onStatusUpdated();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal mencatat serah terima.', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handlePrintBAST = () => {
    window.print();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Rincian Transaksi Peminjaman #${loan.nomor_transaksi}`}
      subtitle={`Pengajuan oleh ${loan.peminjam_nama} • ${loan.total_barang || loan.items?.length || 0} Barang`}
      maxWidth="2xl"
    >
      <div className="space-y-5">
        {/* Top Status Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-slate-50 border border-slate-200/80 rounded-2xl">
          <div>
            <span className="text-[11px] text-slate-400 block font-medium">Status Transaksi:</span>
            <div className="mt-1">
              <LoanStatusBadge status={loan.status} />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrintBAST}
              className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Bukti Pinjam
            </button>

            {/* If borrower has borrowed status, can request extension */}
            {isBorrower && loan.status === 'BORROWED' && onOpenPerpanjangan && (
              <button
                onClick={() => {
                  onClose();
                  onOpenPerpanjangan(loan);
                }}
                className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-xl border border-indigo-200 transition-colors flex items-center gap-1.5"
              >
                <Clock className="w-3.5 h-3.5" />
                Ajukan Perpanjangan
              </button>
            )}

            {/* If admin/operator and status BORROWED or RETURN_REQUESTED or OVERDUE, can process return */}
            {canApprove && (loan.status === 'BORROWED' || loan.status === 'OVERDUE' || loan.status === 'RETURN_REQUESTED') && onOpenPengembalian && (
              <button
                onClick={() => {
                  onClose();
                  onOpenPengembalian(loan);
                }}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
              >
                <FileCheck className="w-3.5 h-3.5" />
                Proses Pengembalian
              </button>
            )}
          </div>
        </div>

        {/* Info Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {/* Peminjam Info */}
          <div className="p-3.5 bg-white border border-slate-200/80 rounded-2xl space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-800 pb-1.5 border-b border-slate-100">
              <User className="w-3.5 h-3.5 text-indigo-600" />
              Informasi Peminjam
            </div>
            <div>
              <span className="text-slate-400 block">Nama Lengkap:</span>
              <span className="font-bold text-slate-800">{loan.peminjam_nama}</span>
            </div>
            <div>
              <span className="text-slate-400 block">NIP / NIS:</span>
              <span className="font-medium text-slate-700">{loan.peminjam_nip || '-'}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Unit / Bagian:</span>
              <span className="font-medium text-slate-700">{loan.peminjam_unit || 'SMKN 5 Tangerang'}</span>
            </div>
            {loan.peminjam_kepatuhan && (
              <div>
                <span className="text-slate-400 block">Status Kepatuhan:</span>
                <div className="mt-0.5">
                  <ComplianceBadge status={loan.peminjam_kepatuhan} />
                </div>
              </div>
            )}
          </div>

          {/* Schedule Info */}
          <div className="p-3.5 bg-white border border-slate-200/80 rounded-2xl space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-800 pb-1.5 border-b border-slate-100">
              <Calendar className="w-3.5 h-3.5 text-indigo-600" />
              Jadwal Peminjaman
            </div>
            <div>
              <span className="text-slate-400 block">Tanggal Mulai:</span>
              <span className="font-semibold text-slate-800">{loan.tanggal_mulai}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Batas Pengembalian (Deadline):</span>
              <span className="font-bold text-rose-700">{loan.batas_pengembalian}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Keperluan / Tujuan:</span>
              <span className="font-medium text-slate-800">{loan.tujuan}</span>
            </div>
            {loan.disetujui_oleh_nama && (
              <div>
                <span className="text-slate-400 block">Disetujui Oleh:</span>
                <span className="font-medium text-indigo-700">{loan.disetujui_oleh_nama}</span>
              </div>
            )}
          </div>
        </div>

        {/* Item List */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-indigo-600" />
            Daftar Barang yang Dipinjam ({loan.items?.length || 0} Unit)
          </h4>

          <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100 bg-white">
            {loan.items && loan.items.length > 0 ? (
              loan.items.map((item, idx) => (
                <div key={item.id || idx} className="p-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 truncate">
                      {idx + 1}. {item.nama_barang}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      ID: {item.id_barang} &bull; Kode: {item.kode_barang} &bull; Ruang: {item.ruangan_nama || '-'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500">Kondisi saat pinjam:</span>
                    <KondisiBadge kondisi={item.kondisi_saat_pinjam} size="sm" />
                  </div>
                </div>
              ))
            ) : (
              <div className="p-4 text-center text-xs text-slate-400">Tidak ada detail barang tertera.</div>
            )}
          </div>
        </div>

        {/* Approval / Handover Action Section for Staff */}
        {canApprove && loan.status === 'WAITING_APPROVAL' && (
          <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                <Clock className="w-4 h-4 text-amber-600" />
                Permohonan Menunggu Persetujuan Anda
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRejectForm(!showRejectForm)}
                  className="px-3 py-1.5 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold rounded-xl border border-rose-200 transition-colors flex items-center gap-1"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Tolak
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={handleApprove}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors disabled:opacity-50 flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {processing ? 'Menyetujui...' : 'Setujui Peminjaman'}
                </button>
              </div>
            </div>

            {showRejectForm && (
              <form onSubmit={handleReject} className="pt-2 border-t border-amber-200/60 space-y-2">
                <label className="block text-xs font-semibold text-rose-800">
                  Alasan Penolakan:
                </label>
                <textarea
                  required
                  rows={2}
                  value={rejectReason}
                  onChange={e => setRejectReason(e.target.value)}
                  placeholder="Contoh: Barang sedang dibutuhkan untuk ujian sekolah, jadwal bertabrakan"
                  className="w-full px-3 py-2 text-xs border border-rose-300 rounded-xl bg-white"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={processing}
                    className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl"
                  >
                    Konfirmasi Tolak
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Handover Action if APPROVED (Ready for pickup) */}
        {canApprove && loan.status === 'APPROVED' && (
          <div className="p-4 bg-sky-50 border border-sky-200 rounded-2xl flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-sky-900">Barang Telah Disetujui & Siap Diambil</div>
              <div className="text-[11px] text-sky-700">
                Klik tombol serah terima saat peminjam telah mengambil fisik sarana.
              </div>
            </div>
            <button
              type="button"
              disabled={processing}
              onClick={handleHandover}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
            >
              <FileCheck className="w-3.5 h-3.5" />
              {processing ? 'Memproses...' : 'Serahkan Barang'}
            </button>
          </div>
        )}

        {/* Close button */}
        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </Modal>
  );
};
