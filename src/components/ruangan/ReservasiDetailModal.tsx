import React from 'react';
import { Modal } from '../common/Modal';
import { ReservasiRuangan } from '../../types';
import { useAuth } from '../../context/AuthContext';
import {
  Calendar,
  Clock,
  Building,
  DoorClosed,
  User,
  Phone,
  FileText,
  CheckCircle2,
  XCircle,
  CheckCheck,
  Ban,
  Trash2,
  Printer
} from 'lucide-react';

interface ReservasiDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  reservasi: ReservasiRuangan | null;
  onApprove?: (id: string, status: 'APPROVED' | 'REJECTED') => void;
  onComplete?: (id: string) => void;
  onCancel?: (id: string) => void;
  onDelete?: (id: string) => void;
}

export const ReservasiDetailModal: React.FC<ReservasiDetailModalProps> = ({
  isOpen,
  onClose,
  reservasi,
  onApprove,
  onComplete,
  onCancel,
  onDelete
}) => {
  const { user, hasRole } = useAuth();
  const canManage = hasRole(['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU', 'WAKIL_KEPALA_SEKOLAH']);

  if (!isOpen || !reservasi) return null;

  const isOwner = user?.id === reservasi.pemohon_id;
  const isPending = reservasi.status === 'PENDING';
  const isApproved = reservasi.status === 'APPROVED';

  const handlePrint = () => {
    window.print();
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'APPROVED':
        return <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full text-xs font-bold">DISETUJUI / AKTIF</span>;
      case 'PENDING':
        return <span className="px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-full text-xs font-bold">MENUNGGU VERIFIKASI</span>;
      case 'COMPLETED':
        return <span className="px-3 py-1 bg-blue-50 text-blue-800 border border-blue-200 rounded-full text-xs font-bold">SELESAI DIPAKAI</span>;
      case 'CANCELLED':
        return <span className="px-3 py-1 bg-slate-100 text-slate-700 border border-slate-300 rounded-full text-xs font-bold">DIBATALKAN</span>;
      case 'REJECTED':
        return <span className="px-3 py-1 bg-rose-50 text-rose-800 border border-rose-200 rounded-full text-xs font-bold">DITOLAK</span>;
      default:
        return <span className="px-3 py-1 bg-slate-100 text-slate-800 rounded-full text-xs font-bold">{status}</span>;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Detail Reservasi Ruangan"
      subtitle={`No. Booking: ${reservasi.nomor_reservasi}`}
      maxWidth="lg"
    >
      <div className="space-y-5 print:p-0">
        {/* Header Status Bar */}
        <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Status Jadwal</div>
            <div className="mt-1">{getStatusBadge(reservasi.status)}</div>
          </div>
          <div className="text-right">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Kode Booking</div>
            <div className="font-mono font-bold text-sm text-indigo-700">{reservasi.nomor_reservasi}</div>
          </div>
        </div>

        {/* Room & Time Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <DoorClosed className="w-4 h-4 text-indigo-600" />
              Lokasi & Ruangan
            </div>
            <div>
              <div className="font-bold text-sm text-slate-800">{reservasi.ruangan_nama}</div>
              <div className="text-xs text-slate-500 mt-0.5">
                {reservasi.gedung_nama ? `Gedung ${reservasi.gedung_nama}` : 'Gedung Utama'}
                {reservasi.ruangan_kode ? ` • Kode: ${reservasi.ruangan_kode}` : ''}
              </div>
            </div>
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <Calendar className="w-4 h-4 text-indigo-600" />
              Waktu & Jam Pemakaian
            </div>
            <div>
              <div className="font-bold text-sm text-slate-800">{reservasi.tanggal}</div>
              <div className="text-xs font-mono font-semibold text-indigo-700 mt-0.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                {reservasi.jam_mulai} - {reservasi.jam_selesai} WIB
              </div>
            </div>
          </div>
        </div>

        {/* Borrower & Purpose Details */}
        <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <User className="w-4 h-4 text-indigo-600" />
              Pemohon / Guru Penanggung Jawab
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-slate-500">Nama Pemohon:</div>
              <div className="font-bold text-slate-800 mt-0.5">{reservasi.pemohon_nama}</div>
            </div>
            <div>
              <div className="text-slate-500">Unit / Departemen:</div>
              <div className="font-semibold text-slate-700 mt-0.5">{reservasi.pemohon_unit || 'Tenaga Pendidik / Guru'}</div>
            </div>
            {reservasi.pemohon_phone && (
              <div>
                <div className="text-slate-500">Kontak WhatsApp / Telp:</div>
                <div className="font-mono text-slate-700 mt-0.5">{reservasi.pemohon_phone}</div>
              </div>
            )}
            {reservasi.approver_nama && (
              <div>
                <div className="text-slate-500">Diverifikasi Oleh:</div>
                <div className="font-semibold text-emerald-700 mt-0.5">{reservasi.approver_nama}</div>
              </div>
            )}
          </div>
        </div>

        {/* Purpose / Keperluan */}
        <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <FileText className="w-4 h-4 text-indigo-600" />
            Agenda & Keperluan Pemakaian
          </div>
          <div className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200/60 leading-relaxed whitespace-pre-wrap">
            {reservasi.tujuan || 'Tidak ada keterangan tambahan.'}
          </div>
          {reservasi.catatan && (
            <div className="text-[11px] text-slate-500 italic mt-2">
              Catatan: {reservasi.catatan}
            </div>
          )}
        </div>

        {/* Actions Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={handlePrint}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Izin Reservasi
          </button>

          <div className="flex items-center gap-2 flex-wrap ml-auto">
            {isPending && canManage && onApprove && (
              <>
                <button
                  type="button"
                  onClick={() => onApprove(reservasi.id, 'APPROVED')}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Setujui Booking
                </button>
                <button
                  type="button"
                  onClick={() => onApprove(reservasi.id, 'REJECTED')}
                  className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
                >
                  <XCircle className="w-4 h-4" />
                  Tolak Booking
                </button>
              </>
            )}

            {isApproved && onComplete && (canManage || isOwner) && (
              <button
                type="button"
                onClick={() => onComplete(reservasi.id)}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
                title="Tandai ruangan telah selesai dipakai"
              >
                <CheckCheck className="w-4 h-4" />
                Selesai Pakai
              </button>
            )}

            {(isPending || isApproved) && onCancel && (canManage || isOwner) && (
              <button
                type="button"
                onClick={() => onCancel(reservasi.id)}
                className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5"
              >
                <Ban className="w-3.5 h-3.5" />
                Batalkan
              </button>
            )}

            {canManage && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(reservasi.id)}
                className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5"
                title="Hapus data reservasi"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
