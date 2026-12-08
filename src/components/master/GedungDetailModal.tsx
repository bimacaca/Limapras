import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Gedung, Ruangan } from '../../types';
import {
  Building,
  Layers,
  DoorClosed,
  Package,
  Users,
  Coins,
  FileText,
  Edit2,
  Trash2,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  Hash,
  Loader2
} from 'lucide-react';

interface GedungDetailData extends Gedung {
  total_aset?: number;
  total_nilai_aset?: number;
  total_kapasitas?: number;
  ruangan?: Array<Ruangan & { penanggung_jawab_nama?: string; total_barang?: number; total_nilai_aset?: number }>;
}

interface GedungDetailModalProps {
  gedung: Gedung | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit?: (gedung: Gedung) => void;
  onDelete?: (gedung: Gedung) => void;
  canManage?: boolean;
}

export const GedungDetailModal: React.FC<GedungDetailModalProps> = ({
  gedung,
  isOpen,
  onClose,
  onEdit,
  onDelete,
  canManage = false
}) => {
  const { showToast } = useToast();
  const [detailData, setDetailData] = useState<GedungDetailData | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedFloor, setSelectedFloor] = useState<number | 'all'>('all');

  useEffect(() => {
    if (isOpen && gedung) {
      setSelectedFloor('all');
      setDetailData({
        ...gedung,
        total_aset: 0,
        total_nilai_aset: 0,
        total_kapasitas: 0,
        ruangan: []
      });
      loadDetail(gedung.id);
    } else {
      setDetailData(null);
      setSelectedFloor('all');
    }
  }, [isOpen, gedung?.id]);

  const loadDetail = async (id: string) => {
    try {
      setLoading(true);
      // Fetch gedung detail & rooms concurrently
      const [resGedung, resRooms] = await Promise.allSettled([
        api.get<{ data: GedungDetailData }>(`/master/gedung/${id}`),
        api.get<{ data: Ruangan[] }>(`/ruangan`, { gedung_id: id })
      ]);

      let gData: GedungDetailData | null = null;
      if (resGedung.status === 'fulfilled' && resGedung.value?.data) {
        gData = resGedung.value.data;
      }

      let roomList: any[] = gData?.ruangan || [];
      if ((!roomList || roomList.length === 0) && resRooms.status === 'fulfilled' && resRooms.value?.data) {
        roomList = resRooms.value.data;
      }

      const totalCap = roomList.reduce((sum, r) => sum + (Number(r.kapasitas) || 0), 0);
      const totalAssets = roomList.reduce((sum, r) => sum + (Number(r.total_aset || r.total_barang) || 0), 0);
      const totalVal = roomList.reduce((sum, r) => sum + (Number(r.total_nilai_aset) || 0), 0);

      setDetailData(prev => ({
        ...(prev || gedung!),
        ...(gData || {}),
        ruangan: roomList,
        total_kapasitas: gData?.total_kapasitas || totalCap,
        total_aset: gData?.total_aset !== undefined ? gData.total_aset : totalAssets,
        total_nilai_aset: gData?.total_nilai_aset !== undefined ? gData.total_nilai_aset : totalVal
      }));
    } catch (err: any) {
      console.warn('Error fetching gedung detail:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(val || 0);
  };

  if (!isOpen) return null;

  // Fallback to prop if detailData is not fully loaded yet
  const activeGedung = detailData || gedung;

  if (!activeGedung) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Detail Gedung"
        maxWidth="md"
      >
        <div className="py-12 text-center text-slate-500 text-xs">
          Data gedung tidak tersedia.
        </div>
      </Modal>
    );
  }

  const rooms = detailData?.ruangan || [];
  const filteredRooms = selectedFloor === 'all'
    ? rooms
    : rooms.filter(r => Number(r.lantai) === Number(selectedFloor));

  // Determine list of floors dynamically
  const maxFloorFromRooms = rooms.reduce((max, r) => Math.max(max, Number(r.lantai) || 1), 1);
  const totalFloors = Math.max(Number(activeGedung.total_lantai) || 1, maxFloorFromRooms);
  const floorList = Array.from({ length: totalFloors }, (_, i) => i + 1);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={activeGedung.nama}
      subtitle={`Kode: ${activeGedung.kode} • Total Lantai: ${activeGedung.total_lantai}`}
      maxWidth="5xl"
    >
      <div className="space-y-5 text-xs">
        {/* Header Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl">
            <div className="flex items-center gap-2 text-slate-500 mb-1">
              <Building className="w-4 h-4 text-indigo-600" />
              <span className="font-semibold text-[11px]">Kode Gedung</span>
            </div>
            <div className="text-base font-bold font-mono text-indigo-700">{activeGedung.kode}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">{activeGedung.total_lantai} Tingkat Lantai</div>
          </div>

          <div className="p-3.5 bg-emerald-50/70 border border-emerald-200/80 rounded-2xl">
            <div className="flex items-center gap-2 text-emerald-700 mb-1">
              <DoorClosed className="w-4 h-4 text-emerald-600" />
              <span className="font-semibold text-[11px]">Total Ruangan</span>
            </div>
            <div className="text-base font-bold text-emerald-800">
              {rooms.length > 0 ? `${rooms.length} Ruangan` : `${activeGedung.total_ruangan || 0} Ruangan`}
            </div>
            <div className="text-[10px] text-emerald-600 mt-0.5">
              Kapasitas: {detailData?.total_kapasitas || 0} Orang
            </div>
          </div>

          <div className="p-3.5 bg-blue-50/70 border border-blue-200/80 rounded-2xl">
            <div className="flex items-center gap-2 text-blue-700 mb-1">
              <Package className="w-4 h-4 text-blue-600" />
              <span className="font-semibold text-[11px]">Aset Terdata</span>
            </div>
            <div className="text-base font-bold text-blue-800">
              {detailData?.total_aset !== undefined ? `${detailData.total_aset} Unit` : '0 Unit'}
            </div>
            <div className="text-[10px] text-blue-600 mt-0.5">Di seluruh ruangan gedung</div>
          </div>

          <div className="p-3.5 bg-violet-50/70 border border-violet-200/80 rounded-2xl">
            <div className="flex items-center gap-2 text-violet-700 mb-1">
              <Coins className="w-4 h-4 text-violet-600" />
              <span className="font-semibold text-[11px]">Nilai Aset</span>
            </div>
            <div className="text-sm font-bold text-violet-800 truncate" title={formatCurrency(detailData?.total_nilai_aset || 0)}>
              {formatCurrency(detailData?.total_nilai_aset || 0)}
            </div>
            <div className="text-[10px] text-violet-600 mt-0.5">Estimasi total nilai</div>
          </div>
        </div>

        {/* Gedung Description Info */}
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
          <div className="flex items-center gap-2 text-slate-700 font-semibold text-[11px]">
            <FileText className="w-3.5 h-3.5 text-slate-400" />
            Keterangan & Deskripsi Lokasi:
          </div>
          <p className="text-slate-600 leading-relaxed text-xs">
            {activeGedung.deskripsi || 'Tidak ada catatan deskripsi khusus untuk gedung ini.'}
          </p>
        </div>

        {/* Room Directory in This Building */}
        <div>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <DoorClosed className="w-4 h-4 text-indigo-600" />
              <h4 className="font-bold text-slate-800 text-xs flex items-center gap-2">
                <span>Daftar Ruangan di {activeGedung.nama}</span>
                {loading && <Loader2 className="w-3 h-3 text-indigo-600 animate-spin" />}
              </h4>
            </div>

            {/* Floor Filter Tabs */}
            {totalFloors > 1 && (
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  onClick={() => setSelectedFloor('all')}
                  className={`px-2.5 py-1 text-[10px] font-semibold rounded-lg transition-colors cursor-pointer ${
                    selectedFloor === 'all'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Semua Lantai ({rooms.length})
                </button>
                {floorList.map(fl => {
                  const countOnFloor = rooms.filter(r => Number(r.lantai) === fl).length;
                  return (
                    <button
                      key={fl}
                      onClick={() => setSelectedFloor(fl)}
                      className={`px-2 py-1 text-[10px] font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                        selectedFloor === fl
                          ? 'bg-white text-indigo-700 shadow-xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <span>Lantai {fl}</span>
                      {countOnFloor > 0 && (
                        <span className="px-1 py-0.2 bg-slate-200 text-slate-700 rounded-full text-[9px]">
                          {countOnFloor}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {loading && rooms.length === 0 ? (
            <div className="py-10 text-center bg-slate-50 rounded-2xl border border-slate-200">
              <Loader2 className="w-6 h-6 text-indigo-600 animate-spin mx-auto mb-2" />
              <p className="text-xs text-slate-500">Memuat daftar ruangan di gedung ini...</p>
            </div>
          ) : filteredRooms.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              <DoorClosed className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="font-semibold text-slate-600">Belum Ada Ruangan Terdaftar</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {selectedFloor !== 'all'
                  ? `Tidak ada ruangan terdaftar di Lantai ${selectedFloor}.`
                  : 'Belum ada ruangan yang ditempatkan pada gedung ini.'}
              </p>
              {selectedFloor !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedFloor('all')}
                  className="mt-3 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Tampilkan Semua Lantai ({rooms.length})
                </button>
              )}
            </div>
          ) : (
            <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
              <div className="bg-slate-50/80 px-3.5 py-2 grid grid-cols-12 text-[11px] font-bold text-slate-600">
                <div className="col-span-4 sm:col-span-3">Ruangan & Kode</div>
                <div className="col-span-3 sm:col-span-2">Jenis</div>
                <div className="col-span-2 sm:col-span-2 text-center">Lantai / Kap.</div>
                <div className="hidden sm:block sm:col-span-3">PIC Penanggung Jawab</div>
                <div className="col-span-3 sm:col-span-2 text-right">Aset Terdata</div>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {filteredRooms.map(r => (
                  <div key={r.id} className="px-3.5 py-2.5 grid grid-cols-12 items-center text-xs hover:bg-slate-50/60 transition-colors">
                    <div className="col-span-4 sm:col-span-3">
                      <div className="font-bold text-slate-800 truncate">{r.nama}</div>
                      <span className="font-mono text-[10px] text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100 font-semibold inline-block mt-0.5">
                        {r.kode}
                      </span>
                    </div>

                    <div className="col-span-3 sm:col-span-2">
                      <span className="text-[11px] text-slate-600 truncate block">{r.jenis}</span>
                    </div>

                    <div className="col-span-2 sm:col-span-2 text-center">
                      <div className="font-semibold text-slate-700 text-[11px]">Lt. {r.lantai}</div>
                      <div className="text-[10px] text-slate-400">{r.kapasitas} Org</div>
                    </div>

                    <div className="hidden sm:block sm:col-span-3">
                      <div className="text-[11px] font-medium text-slate-700 truncate">
                        {r.penanggung_jawab_nama || '-'}
                      </div>
                    </div>

                    <div className="col-span-3 sm:col-span-2 text-right">
                      <div className="font-bold text-slate-800 text-[11px]">
                        {r.total_aset || r.total_barang || 0} Unit
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {formatCurrency(r.total_nilai_aset || 0)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <div>
            {canManage && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onDelete && activeGedung) onDelete(activeGedung);
                }}
                className="px-3.5 py-2 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-xl font-semibold transition-colors flex items-center gap-1.5 cursor-pointer text-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus Gedung
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors text-xs cursor-pointer"
            >
              Tutup
            </button>
            {canManage && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onEdit && activeGedung) onEdit(activeGedung);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 text-xs cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                Edit Gedung
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
