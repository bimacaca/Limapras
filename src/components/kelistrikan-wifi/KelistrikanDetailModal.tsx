import React from 'react';
import { Kelistrikan } from '../../types';
import { Modal } from '../common/Modal';
import { KelistrikanStatusBadge } from '../common/Badge';
import {
  Zap,
  Building,
  DoorClosed,
  User,
  Calendar,
  Cpu,
  Plug,
  Gauge,
  Edit2
} from 'lucide-react';

interface KelistrikanDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: Kelistrikan | null;
  onEdit: (item: Kelistrikan) => void;
}

export const KelistrikanDetailModal: React.FC<KelistrikanDetailModalProps> = ({
  isOpen,
  onClose,
  item,
  onEdit
}) => {
  if (!isOpen || !item) return null;

  const loadPercentage = item.daya_va > 0 ? Math.round((item.beban_saat_ini_watt / item.daya_va) * 100) : 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Detail Panel: ${item.nama}`}
      subtitle={`${item.kode} • ${item.jenis}`}
      maxWidth="2xl"
    >
      <div className="space-y-5">
        {/* Status & Load Indicator Card */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
              Status Operasional Panel
            </span>
            <KelistrikanStatusBadge status={item.status} />
          </div>

          {/* Load Capacity Progress */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-slate-700">Utilisasi Beban Daya Listrik:</span>
              <span className="font-mono font-bold text-slate-900">
                {item.beban_saat_ini_watt.toLocaleString('id-ID')} W / {item.daya_va.toLocaleString('id-ID')} VA ({loadPercentage}%)
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  loadPercentage > 85
                    ? 'bg-rose-600'
                    : loadPercentage > 70
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(5, loadPercentage))}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-[10px] text-slate-400 mt-1">
              <span>0 W (Idle)</span>
              <span>Batas Aman 80% ({Math.round(item.daya_va * 0.8).toLocaleString('id-ID')} W)</span>
              <span>Maks {item.daya_va.toLocaleString('id-ID')} VA</span>
            </div>
          </div>
        </div>

        {/* Grid Specs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
              <Zap className="w-3.5 h-3.5 text-indigo-600" />
              <span>Kapasitas</span>
            </div>
            <div className="font-bold text-sm text-slate-800 font-mono">
              {item.daya_va.toLocaleString('id-ID')} VA
            </div>
            <div className="text-[10px] text-slate-500">{item.fasa}</div>
          </div>

          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
              <Gauge className="w-3.5 h-3.5 text-slate-600" />
              <span>Tegangan</span>
            </div>
            <div className="font-bold text-sm text-slate-800 font-mono">{item.tegangan_volt} Volt</div>
            <div className="text-[10px] text-slate-500">Sumber: {item.sumber_daya}</div>
          </div>

          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
              <Cpu className="w-3.5 h-3.5 text-indigo-600" />
              <span>Jalur MCB</span>
            </div>
            <div className="font-bold text-sm text-slate-800 font-mono">{item.jumlah_mcb} Breaker</div>
            <div className="text-[10px] text-slate-500">Proteksi Arus</div>
          </div>

          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
              <Plug className="w-3.5 h-3.5 text-slate-600" />
              <span>Stop Kontak</span>
            </div>
            <div className="font-bold text-sm text-slate-800 font-mono">{item.jumlah_stop_kontak} Titik</div>
            <div className="text-[10px] text-slate-500">Terminal Terpasang</div>
          </div>
        </div>

        {/* Location & PIC details */}
        <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3">
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Lokasi & Penanggung Jawab</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <Building className="w-4 h-4 text-slate-400 mt-0.5" />
                <div>
                  <div className="text-[10px] text-slate-400">Gedung / Bangunan</div>
                  <div className="font-semibold text-slate-800">{item.gedung_nama || '-'}</div>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <DoorClosed className="w-4 h-4 text-slate-400 mt-0.5" />
                <div>
                  <div className="text-[10px] text-slate-400">Ruangan Terkait</div>
                  <div className="font-semibold text-slate-800">{item.ruangan_nama || 'Seluruh Area / Luar Ruangan'}</div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <User className="w-4 h-4 text-slate-400 mt-0.5" />
                <div>
                  <div className="text-[10px] text-slate-400">Teknisi / PIC Kelistrikan</div>
                  <div className="font-semibold text-slate-800">{item.penanggung_jawab_nama || 'Tim Sarpras & Teknisi Listrik'}</div>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Calendar className="w-4 h-4 text-slate-400 mt-0.5" />
                <div>
                  <div className="text-[10px] text-slate-400">Pemeriksaan Terakhir</div>
                  <div className="font-semibold text-slate-800">{item.tanggal_pemeriksaan_terakhir || '-'}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Notes */}
        {item.keterangan && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
            <span className="font-bold text-slate-700 block mb-1">Catatan Tambahan:</span>
            {item.keterangan}
          </div>
        )}

        {/* Footer actions */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Tutup
          </button>
          <button
            onClick={() => {
              onClose();
              onEdit(item);
            }}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Edit2 className="w-4 h-4" />
            Edit Data Panel
          </button>
        </div>
      </div>
    </Modal>
  );
};
