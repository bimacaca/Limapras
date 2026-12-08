import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Ruangan, Barang, ReservasiRuangan } from '../../types';
import { api } from '../../api/client';
import { KondisiBadge, StatusOperasionalBadge } from '../common/Badge';
import {
  DoorClosed,
  Building,
  User,
  Package,
  Calendar,
  Clock,
  Printer,
  Plus
} from 'lucide-react';

interface RuanganDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  ruanganId: string | null;
  onOpenReservasi?: (ruanganId: string) => void;
}

export const RuanganDetailModal: React.FC<RuanganDetailModalProps> = ({
  isOpen,
  onClose,
  ruanganId,
  onOpenReservasi,
}) => {
  const [room, setRoom] = useState<Ruangan | null>(null);
  const [assets, setAssets] = useState<Barang[]>([]);
  const [schedules, setSchedules] = useState<ReservasiRuangan[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'assets' | 'schedule' | 'info'>('assets');

  useEffect(() => {
    if (isOpen && ruanganId) {
      loadDetail();
    } else {
      setRoom(null);
      setAssets([]);
      setSchedules([]);
    }
  }, [isOpen, ruanganId]);

  const loadDetail = async () => {
    if (!ruanganId) return;
    try {
      setLoading(true);
      const res = await api.get<{ data: Ruangan; assets: Barang[]; schedules: ReservasiRuangan[] }>(
        `/ruangan/${ruanganId}`
      );
      setRoom(res.data);
      setAssets(res.assets || []);
      setSchedules(res.schedules || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={room ? room.nama : 'Detail Ruangan & Aset'}
      subtitle={room ? `Kode: ${room.kode} • Gedung: ${room.gedung_nama} (Lantai ${room.lantai})` : 'Memuat data...'}
      maxWidth="2xl"
    >
      {loading || !room ? (
        <div className="py-12 text-center text-slate-500">
          <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs">Memuat detail ruangan & daftar sarpras...</p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Header Info Ribbon */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl">
            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${
                  room.status === 'TERSEDIA'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : room.status === 'DIGUNAKAN'
                    ? 'bg-blue-50 text-blue-800 border-blue-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {room.status}
              </span>
              <span className="text-xs font-semibold text-slate-600 bg-white px-2.5 py-1 rounded-full border border-slate-200">
                Kapasitas: {room.kapasitas} Orang
              </span>
              <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-200">
                {assets.length} Sarana Tercatat
              </span>
            </div>

            {onOpenReservasi && (
              <button
                onClick={() => {
                  onClose();
                  onOpenReservasi(room.id);
                }}
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5" />
                Booking Ruangan
              </button>
            )}
          </div>

          {/* Sub Navigation Tabs */}
          <div className="flex border-b border-slate-200 text-xs font-bold">
            <button
              onClick={() => setActiveTab('assets')}
              className={`pb-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 ${
                activeTab === 'assets'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Package className="w-4 h-4" />
              Daftar Aset Ruangan (KIR - {assets.length})
            </button>
            <button
              onClick={() => setActiveTab('schedule')}
              className={`pb-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 ${
                activeTab === 'schedule'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Calendar className="w-4 h-4" />
              Jadwal Reservasi ({schedules.length})
            </button>
            <button
              onClick={() => setActiveTab('info')}
              className={`pb-2.5 px-3 border-b-2 transition-all flex items-center gap-1.5 ${
                activeTab === 'info'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <DoorClosed className="w-4 h-4" />
              Informasi Fasilitas & PIC
            </button>
          </div>

          {/* TAB 1: ASSETS IN ROOM (KIR) */}
          {activeTab === 'assets' && (
            <div className="space-y-3">
              {assets.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Belum ada aset inventaris yang ditempatkan di ruangan ini.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100 bg-white max-h-72 overflow-y-auto">
                  {assets.map((b, idx) => (
                    <div key={b.id || idx} className="p-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-800 truncate">
                          {idx + 1}. {b.nama_barang}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          ID: {b.id_barang} &bull; {b.merk || ''} {b.tipe || ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <KondisiBadge kondisi={b.kondisi} size="sm" />
                        <StatusOperasionalBadge status={b.status_operasional} size="sm" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SCHEDULES */}
          {activeTab === 'schedule' && (
            <div className="space-y-3">
              {schedules.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Tidak ada jadwal booking aktif untuk ruangan ini.
                </div>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {schedules.map(sch => (
                    <div
                      key={sch.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-800">{sch.tujuan}</div>
                        <div className="text-[11px] text-slate-500">
                          Pemohon: <strong className="text-slate-700">{sch.pemohon_nama}</strong> ({sch.pemohon_unit || 'Guru'})
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-indigo-700 font-mono">
                          {sch.tanggal}
                        </div>
                        <div className="text-[11px] text-slate-600 font-mono">
                          {sch.jam_mulai} - {sch.jam_selesai}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: INFO */}
          {activeTab === 'info' && (
            <div className="space-y-3 text-xs">
              <div className="bg-white p-4 rounded-2xl border border-slate-200/80 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-slate-400 block">Penanggung Jawab (PIC):</span>
                    <span className="font-bold text-slate-800">{room.penanggung_jawab_nama || 'Kepala Sarpras'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Kontak PIC:</span>
                    <span className="font-mono text-slate-700">{room.penanggung_jawab_phone || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Gedung / Lokasi:</span>
                    <span className="font-semibold text-slate-700">{room.gedung_nama} (Lantai {room.lantai})</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Jenis Ruangan:</span>
                    <span className="font-semibold text-slate-700">{room.jenis}</span>
                  </div>
                </div>

                {room.fasilitas && (
                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-slate-400 block mb-0.5">Daftar Fasilitas:</span>
                    <p className="text-slate-700">{room.fasilitas}</p>
                  </div>
                )}

                {room.keterangan && (
                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-slate-400 block mb-0.5">Catatan / SOP:</span>
                    <p className="text-slate-600">{room.keterangan}</p>
                  </div>
                )}
              </div>
            </div>
          )}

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
      )}
    </Modal>
  );
};
