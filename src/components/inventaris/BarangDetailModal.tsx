import React, { useEffect, useState } from 'react';
import { Modal } from '../common/Modal';
import { Barang, AssetHistory, Maintenance, Peminjaman } from '../../types';
import { api } from '../../api/client';
import { KondisiBadge, StatusOperasionalBadge } from '../common/Badge';
import {
  QrCode,
  Tag,
  MapPin,
  Calendar,
  Building,
  Wrench,
  ArrowLeftRight,
  History,
  FileText,
  DollarSign,
  Printer,
  Shield,
  Layers,
  User,
  Info
} from 'lucide-react';

interface BarangDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  barangId: string | null;
  onEdit?: (barang: Barang) => void;
  onPerpindahan?: (barang: Barang) => void;
  onMaintenance?: (barang: Barang) => void;
  onPrintLabel?: (barang: Barang) => void;
}

export const BarangDetailModal: React.FC<BarangDetailModalProps> = ({
  isOpen,
  onClose,
  barangId,
  onEdit,
  onPerpindahan,
  onMaintenance,
  onPrintLabel,
}) => {
  const [barang, setBarang] = useState<Barang | null>(null);
  const [history, setHistory] = useState<AssetHistory[]>([]);
  const [activeTab, setActiveTab] = useState<'info' | 'history' | 'specs'>('info');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && barangId) {
      loadDetail();
    } else {
      setBarang(null);
      setHistory([]);
    }
  }, [isOpen, barangId]);

  const loadDetail = async () => {
    if (!barangId) return;
    try {
      setLoading(true);
      const res = await api.get<any>(`/barang/${barangId}`);
      const assetData = res.data || res.barang || res;
      setBarang(assetData);
      setHistory(res.history || []);
    } catch (err) {
      console.error('Failed to load asset details', err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={barang ? barang.nama_barang : 'Detail Barang & Aset'}
      subtitle={barang ? `ID: ${barang.id_barang} • Kode: ${barang.kode_barang}` : 'Memuat data...'}
      maxWidth="2xl"
    >
      {loading || !barang ? (
        <div className="py-12 text-center text-slate-500">
          <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs">Memuat rincian aset...</p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Quick Header Bar with Badges and Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <KondisiBadge kondisi={barang.kondisi} />
              <StatusOperasionalBadge status={barang.status_operasional} />
              <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800">
                {barang.status_aset || 'Inventaris'}
              </span>
              {barang.is_borrowable === 1 ? (
                <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Dapat Dipinjam
                </span>
              ) : (
                <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                  Tidak Dapat Dipinjam
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {onPrintLabel && (
                <button
                  type="button"
                  onClick={() => onPrintLabel(barang)}
                  className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200 rounded-xl transition-all flex items-center gap-1.5 shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-600" />
                  Cetak Label QR
                </button>
              )}
              {onPerpindahan && (
                <button
                  type="button"
                  onClick={() => onPerpindahan(barang)}
                  className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200 rounded-xl transition-all flex items-center gap-1.5 shadow-xs"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-600" />
                  Mutasi
                </button>
              )}
              {onMaintenance && (
                <button
                  type="button"
                  onClick={() => onMaintenance(barang)}
                  className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200 rounded-xl transition-all flex items-center gap-1.5 shadow-xs"
                >
                  <Wrench className="w-3.5 h-3.5 text-amber-600" />
                  Perbaikan
                </button>
              )}
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex border-b border-slate-200 text-xs font-semibold">
            <button
              onClick={() => setActiveTab('info')}
              className={`pb-2.5 px-3 border-b-2 transition-all flex items-center gap-2 ${
                activeTab === 'info'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Info className="w-4 h-4" />
              Informasi Umum
            </button>
            <button
              onClick={() => setActiveTab('specs')}
              className={`pb-2.5 px-3 border-b-2 transition-all flex items-center gap-2 ${
                activeTab === 'specs'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Tag className="w-4 h-4" />
              Spesifikasi Teknis
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`pb-2.5 px-3 border-b-2 transition-all flex items-center gap-2 ${
                activeTab === 'history'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <History className="w-4 h-4" />
              Riwayat & Jejak Aset ({history.length})
            </button>
          </div>

          {/* TAB 1: INFORMASI UMUM */}
          {activeTab === 'info' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Identification */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80 space-y-2.5 text-xs">
                  <h4 className="font-bold text-slate-800 flex items-center gap-1.5 pb-2 border-b border-slate-100">
                    <Tag className="w-4 h-4 text-indigo-600" />
                    Identitas Aset
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-slate-400 block">ID Registrasi:</span>
                      <span className="font-mono font-bold text-slate-800">{barang.id_barang}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Kode Barang:</span>
                      <span className="font-mono font-semibold text-slate-700">{barang.kode_barang}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Kategori:</span>
                      <span className="font-medium text-slate-700">{barang.kategori_nama || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Merk / Pabrik:</span>
                      <span className="font-medium text-slate-700">{barang.merk || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Tipe / Model:</span>
                      <span className="font-medium text-slate-700">{barang.tipe || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Nomor Seri/Pabrik:</span>
                      <span className="font-medium text-slate-700">{barang.nomor_pabrik || '-'}</span>
                    </div>
                  </div>
                </div>

                {/* Location & PIC */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80 space-y-2.5 text-xs">
                  <h4 className="font-bold text-slate-800 flex items-center gap-1.5 pb-2 border-b border-slate-100">
                    <MapPin className="w-4 h-4 text-emerald-600" />
                    Lokasi & Penanggung Jawab
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-slate-400 block">Ruangan:</span>
                      <span className="font-semibold text-slate-800">{barang.ruangan_nama || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Gedung / Lokasi:</span>
                      <span className="font-medium text-slate-700">{barang.gedung_nama || '-'}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-400 block">Penanggung Jawab (PIC):</span>
                      <span className="font-medium text-slate-700">{barang.penanggung_jawab_nama || 'Kepala Sarpras'}</span>
                    </div>
                    {barang.posisi && (
                      <div className="col-span-2">
                        <span className="text-slate-400 block">Posisi / Rak:</span>
                        <span className="font-medium text-slate-700">{barang.posisi}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Perolehan & Keuangan */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200/80 space-y-2.5 text-xs">
                <h4 className="font-bold text-slate-800 flex items-center gap-1.5 pb-2 border-b border-slate-100">
                  <DollarSign className="w-4 h-4 text-indigo-600" />
                  Perolehan & Keuangan
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <span className="text-slate-400 block">Tahun Perolehan:</span>
                    <span className="font-semibold text-slate-800">{barang.tahun_perolehan}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Sumber Dana:</span>
                    <span className="font-semibold text-indigo-700">{barang.sumber_dana || 'APBD / BOS'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Cara Perolehan:</span>
                    <span className="font-medium text-slate-700">{barang.cara_perolehan || 'Pembelian'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Nilai Perolehan Satuan:</span>
                    <span className="font-bold text-emerald-700">
                      Rp {Number(barang.harga_satuan || 0).toLocaleString('id-ID')}
                    </span>
                  </div>
                  {barang.nomor_bast && (
                    <div>
                      <span className="text-slate-400 block">Nomor BAST:</span>
                      <span className="font-medium text-slate-700">{barang.nomor_bast}</span>
                    </div>
                  )}
                  {barang.tanggal_bast && (
                    <div>
                      <span className="text-slate-400 block">Tanggal BAST:</span>
                      <span className="font-medium text-slate-700">{barang.tanggal_bast}</span>
                    </div>
                  )}
                </div>
              </div>

              {barang.keterangan && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                  <span className="font-semibold text-slate-700 block mb-0.5">Catatan / Keterangan:</span>
                  <p className="text-slate-600">{barang.keterangan}</p>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SPESIFIKASI */}
          {activeTab === 'specs' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200/80 space-y-3 text-xs">
                <h4 className="font-bold text-slate-800">Spesifikasi Material & Dimensi</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <span className="text-slate-400 block">Bahan / Material:</span>
                    <span className="font-medium text-slate-800">{barang.bahan || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Ukuran:</span>
                    <span className="font-medium text-slate-800">{barang.ukuran || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Satuan:</span>
                    <span className="font-medium text-slate-800">{barang.satuan || 'Unit'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Konstruksi:</span>
                    <span className="font-medium text-slate-800">{barang.konstruksi || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Dimensi (P x L x T):</span>
                    <span className="font-medium text-slate-800">
                      {barang.panjang ? `${barang.panjang} x ${barang.lebar || 0} x ${barang.tinggi || 0} cm` : '-'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Vehicle specific fields if applicable */}
              {(barang.nomor_polisi || barang.nomor_chasis || barang.nomor_mesin || barang.nomor_sertifikat) && (
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80 space-y-3 text-xs">
                  <h4 className="font-bold text-slate-800">Kelengkapan Kendaraan / Dokumen Negara</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <span className="text-slate-400 block">Nomor Polisi:</span>
                      <span className="font-bold text-indigo-700">{barang.nomor_polisi || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Nomor Rangka (Chasis):</span>
                      <span className="font-mono text-slate-800">{barang.nomor_chasis || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Nomor Mesin:</span>
                      <span className="font-mono text-slate-800">{barang.nomor_mesin || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Nomor Sertifikat/BPKB:</span>
                      <span className="font-mono text-slate-800">{barang.nomor_sertifikat || '-'}</span>
                    </div>
                  </div>
                </div>
              )}

              {barang.spesifikasi && (
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80 text-xs">
                  <h4 className="font-bold text-slate-800 mb-1.5">Deskripsi Lengkap</h4>
                  <p className="text-slate-600 whitespace-pre-wrap">{barang.spesifikasi}</p>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: RIWAYAT / AUDIT TRAIL */}
          {activeTab === 'history' && (
            <div className="space-y-3">
              {history.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Belum ada catatan riwayat atau pergerakan untuk barang ini.
                </div>
              ) : (
                <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                  {history.map((h, i) => (
                    <div key={h.id || i} className="relative">
                      <div className="absolute -left-6 top-1 w-3.5 h-3.5 rounded-full bg-indigo-600 border-2 border-white shadow-xs" />
                      <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 text-xs">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold text-slate-800">{h.event_type}</span>
                          <span className="text-[10px] text-slate-400 font-mono">{h.timestamp}</span>
                        </div>
                        <p className="text-slate-600">{h.deskripsi}</p>
                        {h.user_nama && (
                          <div className="mt-1.5 text-[10px] text-slate-400">Oleh: {h.user_nama}</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Bottom Close / Action */}
          <div className="flex justify-end pt-3 border-t border-slate-100">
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
