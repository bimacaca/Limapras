import React from 'react';
import { WifiAccessPoint } from '../../types';
import { Modal } from '../common/Modal';
import { WifiStatusBadge } from '../common/Badge';
import {
  Wifi,
  Building,
  DoorClosed,
  User,
  Calendar,
  Globe,
  Radio,
  Users,
  Layers,
  RotateCw,
  Edit2
} from 'lucide-react';

interface WifiDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: WifiAccessPoint | null;
  onEdit: (item: WifiAccessPoint) => void;
  onRestart: (item: WifiAccessPoint) => void;
}

export const WifiDetailModal: React.FC<WifiDetailModalProps> = ({
  isOpen,
  onClose,
  item,
  onEdit,
  onRestart
}) => {
  if (!isOpen || !item) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Detail Access Point: ${item.nama}`}
      subtitle={`${item.kode} • SSID: ${item.ssid}`}
      maxWidth="2xl"
    >
      <div className="space-y-5">
        {/* Status & Live Banner */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Status Konektivitas Nirkabel
            </div>
            <div className="flex items-center gap-2">
              <WifiStatusBadge status={item.status} />
              <span className="text-xs text-slate-400">•</span>
              <span className="text-xs font-semibold text-slate-700">{item.frekuensi}</span>
            </div>
          </div>

          <button
            onClick={() => onRestart(item)}
            className="px-3.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            Restart / Ping AP
          </button>
        </div>

        {/* Key Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
              <Globe className="w-3.5 h-3.5 text-slate-500" />
              <span>Alamat IP</span>
            </div>
            <div className="font-bold text-xs text-slate-800 font-mono">{item.ip_address}</div>
            <div className="text-[10px] text-slate-500 font-mono truncate">{item.mac_address || 'DHCP/Static'}</div>
          </div>

          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
              <Radio className="w-3.5 h-3.5 text-emerald-600" />
              <span>Bandwidth</span>
            </div>
            <div className="font-bold text-sm text-slate-800 font-mono">{item.bandwidth_mbps} Mbps</div>
            <div className="text-[10px] text-slate-500">Dedicated Pipe</div>
          </div>

          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
              <Users className="w-3.5 h-3.5 text-indigo-600" />
              <span>Klien Aktif</span>
            </div>
            <div className="font-bold text-sm text-slate-800 font-mono">{item.klien_terhubung} User</div>
            <div className="text-[10px] text-slate-500">Terkoneksi Sekarang</div>
          </div>

          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1">
              <Layers className="w-3.5 h-3.5 text-slate-500" />
              <span>Posisi Pasang</span>
            </div>
            <div className="font-bold text-xs text-slate-800 truncate">{item.posisi || 'Plafon'}</div>
            <div className="text-[10px] text-slate-500 truncate">{item.merk_tipe}</div>
          </div>
        </div>

        {/* Location & Coverage */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Lokasi & Teknisi Pengelola
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Building className="w-4 h-4 text-slate-400 shrink-0" />
              <div>
                <div className="text-slate-400 text-[10px]">Gedung</div>
                <div className="font-semibold text-slate-800">{item.gedung_nama || '-'} ({item.gedung_kode || '-'})</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <DoorClosed className="w-4 h-4 text-slate-400 shrink-0" />
              <div>
                <div className="text-slate-400 text-[10px]">Ruangan / Area Coverage</div>
                <div className="font-semibold text-slate-800">{item.ruangan_nama || 'Area Koridor / Luar Ruangan'}</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-slate-400 shrink-0" />
              <div>
                <div className="text-slate-400 text-[10px]">Teknisi / PIC Jaringan</div>
                <div className="font-semibold text-slate-800">{item.penanggung_jawab_nama || 'Tim Jaringan TKJ'}</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
              <div>
                <div className="text-slate-400 text-[10px]">Terakhir Restart / Sinkronisasi</div>
                <div className="font-semibold text-slate-800 font-mono text-[11px]">{item.tanggal_restart_terakhir || '-'}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Notes */}
        {item.keterangan && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
            <span className="font-bold text-slate-700 block mb-1">Catatan Teknis Jaringan:</span>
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
            Edit Access Point
          </button>
        </div>
      </div>
    </Modal>
  );
};
