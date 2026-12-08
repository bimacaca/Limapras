import React from 'react';
import { KondisiBarang, StatusOperasional, LoanStatus, ComplianceStatus } from '../../types';

interface KondisiBadgeProps {
  kondisi: KondisiBarang | string;
  size?: 'sm' | 'md';
}

export const KondisiBadge: React.FC<KondisiBadgeProps> = ({ kondisi, size = 'md' }) => {
  const styles: Record<string, { label: string; bg: string; text: string; dot: string }> = {
    B: { label: 'Baik (B)', bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-800', dot: 'bg-emerald-500' },
    KB: { label: 'Kurang Baik (KB)', bg: 'bg-amber-50 border-amber-200', text: 'text-amber-800', dot: 'bg-amber-500' },
    RB: { label: 'Rusak Berat (RB)', bg: 'bg-rose-50 border-rose-200', text: 'text-rose-800', dot: 'bg-rose-500' },
  };

  const item = styles[kondisi] || { label: kondisi, bg: 'bg-slate-100 border-slate-200', text: 'text-slate-800', dot: 'bg-slate-500' };
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-medium';

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border ${item.bg} ${item.text} ${sizeClasses}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${item.dot}`}></span>
      {item.label}
    </span>
  );
};

interface StatusOperasionalBadgeProps {
  status: StatusOperasional | string;
  size?: 'sm' | 'md';
}

export const StatusOperasionalBadge: React.FC<StatusOperasionalBadgeProps> = ({ status, size = 'md' }) => {
  const styles: Record<string, { bg: string; text: string; dot: string }> = {
    Tersedia: { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-800', dot: 'bg-emerald-500' },
    Dipinjam: { bg: 'bg-blue-50 border-blue-200', text: 'text-blue-800', dot: 'bg-blue-500' },
    'Dalam Perbaikan': { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-800', dot: 'bg-amber-500' },
    Rusak: { bg: 'bg-rose-50 border-rose-200', text: 'text-rose-800', dot: 'bg-rose-500' },
    Hilang: { bg: 'bg-red-50 border-red-200', text: 'text-red-900', dot: 'bg-red-600' },
    'Tidak Layak Pakai': { bg: 'bg-slate-100 border-slate-300', text: 'text-slate-700', dot: 'bg-slate-400' },
    Dihapuskan: { bg: 'bg-neutral-100 border-neutral-300', text: 'text-neutral-500', dot: 'bg-neutral-400' }
  };

  const item = styles[status] || { bg: 'bg-slate-50 border-slate-200', text: 'text-slate-700', dot: 'bg-slate-400' };
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-medium';

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border ${item.bg} ${item.text} ${sizeClasses}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${item.dot}`}></span>
      {status}
    </span>
  );
};

interface LoanStatusBadgeProps {
  status: LoanStatus | string;
  size?: 'sm' | 'md';
}

export const LoanStatusBadge: React.FC<LoanStatusBadgeProps> = ({ status, size = 'md' }) => {
  const styles: Record<string, { label: string; className: string }> = {
    WAITING_APPROVAL: { label: 'Menunggu Persetujuan', className: 'bg-amber-50 border-amber-200 text-amber-800' },
    APPROVED: { label: 'Disetujui (Siap Ambil)', className: 'bg-sky-50 border-sky-200 text-sky-800' },
    BORROWED: { label: 'Sedang Dipinjam', className: 'bg-blue-50 border-blue-200 text-blue-800' },
    RETURN_REQUESTED: { label: 'Menunggu Pengembalian', className: 'bg-purple-50 border-purple-200 text-purple-800' },
    RETURNED: { label: 'Selesai Dikembalikan', className: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
    OVERDUE: { label: 'Terlambat (Overdue)', className: 'bg-rose-50 border-rose-200 text-rose-800' },
    REJECTED: { label: 'Ditolak', className: 'bg-red-50 border-red-200 text-red-700' },
    CANCELLED: { label: 'Dibatalkan', className: 'bg-slate-100 border-slate-200 text-slate-600' },
    DRAFT: { label: 'Draf', className: 'bg-slate-100 border-slate-200 text-slate-600' }
  };

  const item = styles[status] || { label: status, className: 'bg-slate-100 border-slate-200 text-slate-700' };
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-medium';

  return (
    <span className={`inline-flex items-center rounded-md border font-medium ${item.className} ${sizeClasses}`}>
      {item.label}
    </span>
  );
};

interface ComplianceBadgeProps {
  status: ComplianceStatus | string;
  size?: 'sm' | 'md';
}

export const ComplianceBadge: React.FC<ComplianceBadgeProps> = ({ status, size = 'md' }) => {
  const styles: Record<string, { label: string; className: string }> = {
    NORMAL: { label: 'Kepatuhan Normal', className: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
    PERINGATAN: { label: 'Peringatan Keterlambatan', className: 'bg-amber-50 border-amber-200 text-amber-800' },
    PERLU_PERSETUJUAN: { label: 'Perlu Persetujuan Khusus', className: 'bg-orange-50 border-orange-200 text-orange-800' },
    DIBATASI: { label: 'Akun Dibatasi (Suspended)', className: 'bg-rose-50 border-rose-200 text-rose-800' },
    DIBLOKIR: { label: 'Akun Diblokir', className: 'bg-red-50 border-red-200 text-red-800' }
  };

  const item = styles[status] || { label: status, className: 'bg-slate-100 border-slate-200 text-slate-700' };
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-0.5 text-xs font-semibold';

  return (
    <span className={`inline-flex items-center rounded-full border ${item.className} ${sizeClasses}`}>
      {item.label}
    </span>
  );
};

interface MaintenanceStatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

export const MaintenanceStatusBadge: React.FC<MaintenanceStatusBadgeProps> = ({ status, size = 'md' }) => {
  const styles: Record<string, { label: string; className: string }> = {
    DILAPORKAN: { label: 'Dilaporkan', className: 'bg-amber-50 border-amber-200 text-amber-800' },
    Dilaporkan: { label: 'Dilaporkan', className: 'bg-amber-50 border-amber-200 text-amber-800' },
    DIAGNOSIS: { label: 'Sedang Diagnosis', className: 'bg-indigo-50 border-indigo-200 text-indigo-800' },
    DALAM_PERBAIKAN: { label: 'Dalam Perbaikan', className: 'bg-blue-50 border-blue-200 text-blue-800' },
    'Dalam Perbaikan': { label: 'Dalam Perbaikan', className: 'bg-blue-50 border-blue-200 text-blue-800' },
    SELESAI: { label: 'Selesai Diperbaiki', className: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
    Selesai: { label: 'Selesai Diperbaiki', className: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
    TIDAK_DAPAT_DIPERBAIKI: { label: 'Tidak Dapat Diperbaiki', className: 'bg-rose-50 border-rose-200 text-rose-800' },
    'Tidak Dapat Diperbaiki': { label: 'Tidak Dapat Diperbaiki', className: 'bg-rose-50 border-rose-200 text-rose-800' },
    DIHAPUSKAN: { label: 'Dihapuskan', className: 'bg-neutral-100 border-neutral-300 text-neutral-600' }
  };

  const item = styles[status] || { label: status, className: 'bg-slate-100 border-slate-200 text-slate-700' };
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-semibold';

  return (
    <span className={`inline-flex items-center rounded-full border ${item.className} ${sizeClasses}`}>
      {item.label}
    </span>
  );
};

export const KelistrikanStatusBadge: React.FC<{ status: string; size?: 'sm' | 'md' }> = ({ status, size = 'md' }) => {
  const styles: Record<string, { label: string; className: string; dot: string }> = {
    NORMAL: { label: 'Stabil / Normal', className: 'bg-emerald-50 border-emerald-200 text-emerald-800', dot: 'bg-emerald-500' },
    BEBAN_TINGGI: { label: 'Beban Tinggi (Warning)', className: 'bg-amber-50 border-amber-200 text-amber-800', dot: 'bg-amber-500' },
    PEMELIHARAAN: { label: 'Pemeliharaan', className: 'bg-blue-50 border-blue-200 text-blue-800', dot: 'bg-blue-500' },
    PADAM: { label: 'Padam / Putus', className: 'bg-rose-50 border-rose-200 text-rose-800', dot: 'bg-rose-500' }
  };

  const item = styles[status] || { label: status, className: 'bg-slate-100 border-slate-200 text-slate-700', dot: 'bg-slate-400' };
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-semibold';

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border ${item.className} ${sizeClasses}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${item.dot} ${status === 'BEBAN_TINGGI' || status === 'PADAM' ? 'animate-ping' : ''}`}></span>
      {item.label}
    </span>
  );
};

export const WifiStatusBadge: React.FC<{ status: string; size?: 'sm' | 'md' }> = ({ status, size = 'md' }) => {
  const styles: Record<string, { label: string; className: string; dot: string }> = {
    ONLINE: { label: 'Online / Aktif', className: 'bg-emerald-50 border-emerald-200 text-emerald-800', dot: 'bg-emerald-500' },
    DEGRADED: { label: 'Sinyal Lemah / Lambat', className: 'bg-amber-50 border-amber-200 text-amber-800', dot: 'bg-amber-500' },
    MAINTENANCE: { label: 'Maintenance', className: 'bg-blue-50 border-blue-200 text-blue-800', dot: 'bg-blue-500' },
    OFFLINE: { label: 'Offline / Putus', className: 'bg-rose-50 border-rose-200 text-rose-800', dot: 'bg-rose-500' }
  };

  const item = styles[status] || { label: status, className: 'bg-slate-100 border-slate-200 text-slate-700', dot: 'bg-slate-400' };
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-semibold';

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border ${item.className} ${sizeClasses}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${item.dot} ${status === 'ONLINE' ? 'animate-pulse' : ''}`}></span>
      {item.label}
    </span>
  );
};

