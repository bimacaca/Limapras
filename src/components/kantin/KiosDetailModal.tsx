import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { KantinKios } from '../../types';
import { api } from '../../api/client';
import {
  Store,
  MapPin,
  Zap,
  User,
  Phone
} from 'lucide-react';

interface KiosDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  kiosId: string | null;
}

export const KiosDetailModal: React.FC<KiosDetailModalProps> = ({ isOpen, onClose, kiosId }) => {
  const [data, setData] = useState<KantinKios | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (kiosId && isOpen) {
      setLoading(true);
      api
        .get<any>(`/kantin/kios/${kiosId}`)
        .then(res => setData(res))
        .catch(err => console.error('Error fetching kios detail:', err))
        .finally(() => setLoading(false));
    }
  }, [kiosId, isOpen]);

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={data ? `${data.kode} - ${data.nama_kios}` : 'Detail Kios Kantin'}
      subtitle={data?.blok_lokasi || 'Profil lengkap mitra kantin sekolah'}
      maxWidth="4xl"
    >
      {loading ? (
        <div className="py-16 text-center text-slate-400">
          <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs">Memuat informasi kios...</p>
        </div>
      ) : data ? (
        <div className="space-y-5">
          {/* Header Badge Strip */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-24 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">
                {data.kode}
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{data.nama_kios}</h3>
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  {data.blok_lokasi} • Luas: {data.luas_m2} m²
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                data.status_operasional === 'AKTIF'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : data.status_operasional === 'LIBUR'
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}>
                {data.status_operasional}
              </span>
            </div>
          </div>

          {/* Grid 2 Columns */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Column Left: Pemilik & Kontak */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2">
                <User className="w-4 h-4 text-emerald-600" />
                Informasi Pengelola / Tenant
              </div>
              <dl className="grid grid-cols-2 gap-x-2 gap-y-2.5 text-xs">
                <div>
                  <dt className="text-slate-400">Nama Pengelola</dt>
                  <dd className="font-semibold text-slate-800 mt-0.5">{data.nama_pemilik}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Kontak WhatsApp</dt>
                  <dd className="font-semibold text-slate-800 mt-0.5">{data.no_telepon}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">NIK KTP</dt>
                  <dd className="font-mono text-slate-700 mt-0.5">{data.nik_pemilik || '-'}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Mulai Operasional</dt>
                  <dd className="text-slate-700 mt-0.5">{data.tanggal_mulai_kontrak}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Status Kontrak</dt>
                  <dd className="text-slate-700 mt-0.5">s/d {data.tanggal_akhir_kontrak}</dd>
                </div>
              </dl>
            </div>

            {/* Column Right: Fasilitas Sarpras & Utilitas */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2">
                <Zap className="w-4 h-4 text-amber-600" />
                Utilitas Daya & Sarpras
              </div>
              <dl className="grid grid-cols-2 gap-x-2 gap-y-2.5 text-xs">
                <div>
                  <dt className="text-slate-400">Daya Listrik</dt>
                  <dd className="font-semibold text-slate-800 mt-0.5">{data.daya_listrik_va} VA</dd>
                </div>
                <div>
                  <dt className="text-slate-400">ID Submeter PLN</dt>
                  <dd className="font-mono text-slate-700 mt-0.5">{data.no_meter_listrik || '-'}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Luas Lapak</dt>
                  <dd className="font-semibold text-slate-800 mt-0.5">{data.luas_m2} m²</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Penanggung Jawab</dt>
                  <dd className="text-slate-700 mt-0.5">{data.penanggung_jawab_nama || 'Tim Sarpras'}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-400 mb-1">Fasilitas Sarpras Terpasang:</dt>
                  <dd className="flex flex-wrap gap-1.5">
                    {data.fasilitas_sarpras ? data.fasilitas_sarpras.split(',').map((f, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[11px] border border-slate-200 font-medium"
                      >
                        ✓ {f.trim()}
                      </span>
                    )) : (
                      <span className="text-slate-400 italic">Tidak ada fasilitas khusus</span>
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {data.keterangan && (
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-700">
              <span className="font-bold">Catatan Kios: </span>
              {data.keterangan}
            </div>
          )}

          {/* Modal Footer */}
          <div className="flex items-center justify-end pt-3 border-t border-slate-200">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
};

