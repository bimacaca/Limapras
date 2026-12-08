import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Modal } from '../common/Modal';
import { Barang } from '../../types';
import { Printer } from 'lucide-react';

interface PrintLabelModalProps {
  isOpen: boolean;
  onClose: () => void;
  barangList: Barang[];
}

export const PrintLabelModal: React.FC<PrintLabelModalProps> = ({
  isOpen,
  onClose,
  barangList,
}) => {
  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('printing-label-active');
    } else {
      document.body.classList.remove('printing-label-active');
    }

    return () => {
      document.body.classList.remove('printing-label-active');
    };
  }, [isOpen]);

  if (!isOpen || barangList.length === 0) {
    return null;
  }

  const handlePrint = () => {
    window.print();
  };

  /*
   * ================================
   * KARTU LABEL
   * ================================
   */
  const renderLabel = (b: Barang) => (
    <div
      key={b.id}
      className="print-label-card bg-white border-2 border-slate-800 rounded-xl p-3 shadow-xs flex flex-col justify-between text-slate-800"
    >
      {/* Header */}
      <div className="border-b border-gray-500 p-2 mb-2 relative flex items-center justify-center">

        <img
          src="http://smkn5kabtangerangmauk.sch.id/wp-content/uploads/2025/05/cropped-LOGO-LOGO-1-1.png"
          alt="Logo SMKN 5 Kabupaten Tangerang"
          className="absolute left-0 w-10 h-10 object-contain"
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />

        <div className="text-center p-1.5">
          <div className="text-[9px] uppercase font-bold tracking-tight text-slate-600">
            SMKN 5 KABUPATEN TANGERANG
          </div>

          <div className="text-[11px] font-black text-slate-900 uppercase">
            INVENTARIS SARANA & PRASARANA
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex items-center gap-3 flex-1">

        {/* QR Code */}
        <div className="w-28 h-28 bg-white rounded-lg p-1.5 flex items-center justify-center shrink-0 border-2 border-slate-300">
          <img
            src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&format=png&margin=1&ecc=H&data=${encodeURIComponent(
              b.id_barang || b.kode_barang || ''
            )}`}
            alt={`QR ${b.id_barang}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
          />
        </div>

        {/* Detail */}
        <div className="text-[10px] space-y-0.5 min-w-0 flex-1">

          <div className="font-bold text-xs text-slate-900 break-words">
            {b.nama_barang || '-'}
          </div>

          <div className="text-slate-600 font-mono font-semibold text-[9px] break-all">
            ID:
            <span className="text-indigo-900 ml-1">
              {b.id_barang || '-'}
            </span>
          </div>

          <div className="text-slate-600 font-mono text-[9px] break-all">
            Kode: {b.kode_barang || '-'}
          </div>

          <div className="text-slate-600 text-[9px] break-words">
            Merk/Tipe:
            <span className="ml-1">
              {b.merk || '-'} {b.tipe || ''}
            </span>
          </div>

          <div className="text-slate-600 text-[9px] break-words">
            Ruang:
            <span className="font-semibold text-slate-800 ml-1">
              {b.ruangan_nama || '-'}
            </span>
          </div>

          <div className="text-slate-500 text-[8px]">
            Tahun: {b.tahun_perolehan || '-'}
            {' • '}
            Dana: {b.sumber_dana || 'BOS'}
          </div>

        </div>
      </div>
    </div>
  );

  const preview = (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {barangList.map(renderLabel)}
    </div>
  );
  
  const printArea = createPortal(
    <div id="print-label-area">

      <div className="print-label-grid">
        {barangList.map(renderLabel)}
      </div>

    </div>,
    document.body
  );

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Cetak Label QR Inventaris Sekolah"
        subtitle={`Siap mencetak ${barangList.length} label identitas aset standar SMKN 5 Kab. Tangerang`}
        maxWidth="6xl"
      >
        <div className="space-y-4">

          {/* Toolbar */}
          <div className="flex items-center justify-between p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-900">

            <div className="flex items-center gap-2">
              <Printer className="w-4 h-4 text-indigo-600" />

              <span>
                Format label siap tempel pada unit sarpras dengan QR Code ID unik.
              </span>
            </div>

            <button
              onClick={handlePrint}
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Label Sekarang
            </button>

          </div>

          {/* Preview */}
          <div className="p-4 bg-slate-100 rounded-xl border border-slate-300 max-h-[500px] overflow-y-auto">

            {preview}

          </div>

          {/* Footer */}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">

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

      {printArea}

      {/* PRINT CSS */}
      <style>
        {`
          /*
           * ==========================================
           * PRINT
           * ==========================================
           */

          #print-label-area {
            display: none;
          }

          @media print {

            body.printing-label-active > *:not(#print-label-area) {
              display: none !important;
            }

            body.printing-label-active #print-label-area {
              display: block !important;

              width: 190mm !important;

              margin: 0 auto !important;
              padding: 0 !important;

              background: white !important;

              overflow: visible !important;
            }

            @page {
              size: A4 portrait;
              margin: 10mm;
            }

            body.printing-label-active .print-label-grid {
              width: 190mm !important;
              min-height: 277mm !important;

              display: grid !important;

              grid-template-columns: repeat(2, 1fr) !important;
              grid-template-rows: repeat(3, 1fr) !important;

              gap: 3mm !important;

              margin: 0 !important;
              padding: 0 !important;

              break-after: page;
              page-break-after: always;
            }

            body.printing-label-active .print-label-card {
              width: 100% !important;
              height: 100% !important;

              min-width: 0 !important;
              min-height: 0 !important;

              box-sizing: border-box !important;

              margin: 0 !important;

              break-inside: avoid !important;
              page-break-inside: avoid !important;

              box-shadow: none !important;
            }

            body.printing-label-active
              .print-label-grid:last-child {
              break-after: auto !important;
              page-break-after: auto !important;
            }

            body.printing-label-active img {
              print-color-adjust: exact !important;
              -webkit-print-color-adjust: exact !important;
            }
          }
        `}
      </style>
    </>
  );
};