import React, { useState, useEffect, useRef } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { Modal } from '../common/Modal';
import { Search, CheckCircle2, AlertTriangle, MapPin } from 'lucide-react';
import { api } from '../../api/client';
import { Barang } from '../../types';
import { KondisiBadge, StatusOperasionalBadge } from '../common/Badge';

interface QRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectBarang: (barang: Barang) => void;
}

export const QRScannerModal: React.FC<QRScannerModalProps> = ({
  isOpen,
  onClose,
  onSelectBarang,
}) => {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [foundBarang, setFoundBarang] = useState<Barang | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [useManualInput, setUseManualInput] = useState(false);
  const [lastScannedValue, setLastScannedValue] = useState<string>('');
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen || useManualInput) return;

    const initializeScanner = async () => {
      try {
        if (containerRef.current && !scannerRef.current) {
          scannerRef.current = new Html5QrcodeScanner(
            'qr-scanner-container',
            {
              fps: 30,
              qrbox: { width: 300, height: 300 },
              aspectRatio: 1.0,
              showTorchButtonIfSupported: true,
              disableFlip: false,
            },
            false
          );

          scannerRef.current.render(
            (decodedText) => {
              handleQrScanned(decodedText);
            },
            (errorMessage) => {}
          );
        }
      } catch (err: any) {
        console.error('Scanner init error:', err);
        setErrorMsg('Tidak dapat mengakses kamera. Gunakan input manual di bawah.');
        setUseManualInput(true);
      }
    };

    initializeScanner();

    return () => {
      if (scannerRef.current) {
        try {
          scannerRef.current.clear();
          scannerRef.current = null;
        } catch (err) {
          console.error('Scanner cleanup error:', err);
        }
      }
    };
  }, [isOpen, useManualInput]);

  const handleQrScanned = async (qrValue: string) => {
    try {
      setSearching(true);
      setErrorMsg(null);
      setFoundBarang(null);
      setLastScannedValue(qrValue);

      const idMatch = qrValue.match(/INV-\d+-\d+/i) || qrValue.match(/[A-Z0-9\-\.]+/i);
      const searchQuery = idMatch ? idMatch[0] : qrValue;

      console.log('Search Query:', searchQuery);

      const res = await api.get<{ data: Barang[] }>('/barang', { search: searchQuery.trim() });
      if (res.data && res.data.length > 0) {
        const exact = res.data.find(
          b =>
            b.id_barang.toLowerCase() === searchQuery.toLowerCase() ||
            b.kode_barang.toLowerCase() === searchQuery.toLowerCase() ||
            (b.nomor_pabrik && b.nomor_pabrik.toLowerCase() === searchQuery.toLowerCase())
        ) || res.data[0];
        setFoundBarang(exact);
      } else {
        setErrorMsg('Data aset tidak ditemukan untuk QR yang di-scan.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal mencari data QR aset.');
    } finally {
      setSearching(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    try {
      setSearching(true);
      setErrorMsg(null);
      setFoundBarang(null);

      const res = await api.get<{ data: Barang[] }>('/barang', { search: query.trim() });
      if (res.data && res.data.length > 0) {
        const exact = res.data.find(
          b =>
            b.id_barang.toLowerCase() === query.trim().toLowerCase() ||
            b.kode_barang.toLowerCase() === query.trim().toLowerCase() ||
            (b.nomor_pabrik && b.nomor_pabrik.toLowerCase() === query.trim().toLowerCase())
        ) || res.data[0];
        setFoundBarang(exact);
      } else {
        setErrorMsg('Data aset tidak ditemukan untuk ID atau kode tersebut.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal mencari data QR aset.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Pemindai & Pencarian Cepat QR Aset"
      subtitle="Arahkan kamera ke QR Code label atau gunakan pencarian manual"
      maxWidth="md"
    >
      <div className="space-y-4">
        {/* QR Scanner Camera */}
        <div ref={containerRef} className="rounded-2xl overflow-hidden border-2 border-indigo-300 bg-slate-100">
          {!useManualInput ? (
            <div id="qr-scanner-container" className="w-full" />
          ) : (
            <div className="bg-slate-900 text-white rounded-2xl p-6 flex flex-col items-center justify-center text-center border border-slate-800 relative overflow-hidden h-80">
              <div className="text-center space-y-2">
                <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto" />
                <div className="text-sm font-semibold">Kamera Tidak Tersedia</div>
                <p className="text-xs text-slate-300">Gunakan input manual di bawah untuk mencari aset</p>
              </div>
            </div>
          )}
        </div>

        {/* Toggle Scanner/Manual */}
        {!useManualInput && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setUseManualInput(true)}
              className="text-xs"
            >
              Gunakan Input Manual
            </button>
          </div>
        )}

        {useManualInput && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => {
                setUseManualInput(false);
                setErrorMsg(null);
              }}
              className="text-xs"
            >
              Kembali ke Kamera
            </button>
          </div>
        )}

        {/* Search / Scan Input - Hanya tampil saat manual input */}
        {useManualInput && (
          <form onSubmit={handleSearch} className="space-y-2">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Contoh: INV-2026-000001, atau S/N"
                  className="w-full pl-3 pr-4 py-2.5 text-xs font-mono border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={searching || !query.trim()}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors disabled:opacity-50 flex items-center gap-1.5"
              >
                <Search className="w-4 h-4" />
                {searching ? 'Mencari...' : 'Cari'}
              </button>
            </div>
          </form>
        )}

        {/* Error message */}
        {errorMsg && useManualInput && (
          <div className="p-3 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Debug Info - Show last scanned value */}
        {lastScannedValue && !foundBarang && (
          <div className="p-3 bg-blue-50 text-blue-700 border border-blue-200 rounded-xl text-xs">
            <div className="font-semibold mb-1">📱 QR Terdeteksi:</div>
            <div className="font-mono bg-white p-2 rounded border border-blue-100 text-center text-blue-900">
              {lastScannedValue}
            </div>
            <div className="text-[11px] text-blue-600 mt-1">Mencari data di database...</div>
          </div>
        )}

        {/* Result Preview */}
        {foundBarang && (
          <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-3 animate-in fade-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Aset Teridentifikasi
              </div>
              <div className="flex gap-1.5">
                <KondisiBadge kondisi={foundBarang.kondisi} size="sm" />
                <StatusOperasionalBadge status={foundBarang.status_operasional} size="sm" />
              </div>
            </div>

            <div className="text-xs space-y-1 text-slate-700">
              <div className="font-bold text-slate-900 text-sm">{foundBarang.nama_barang}</div>
              <div className="font-mono text-slate-500 text-[11px]">ID: {foundBarang.id_barang} &bull; Kode: {foundBarang.kode_barang}</div>
              <div className="flex items-center gap-1 text-slate-600">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                Ruangan: <strong className="text-slate-800">{foundBarang.ruangan_nama || '-'}</strong> ({foundBarang.gedung_nama || '-'})
              </div>
            </div>

            <div className="pt-2 border-t border-emerald-200/60 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  onSelectBarang(foundBarang);
                  setLastScannedValue('');
                  onClose();
                }}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
              >
                Buka Detail & Riwayat Aset &rarr;
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
