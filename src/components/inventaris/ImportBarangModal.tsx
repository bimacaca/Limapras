import React, { useState, useRef } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import * as XLSX from 'xlsx';
import {
  UploadCloud,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertTriangle,
  FileCheck,
  Package,
  Layers,
  ArrowRight,
  RefreshCw,
  Info
} from 'lucide-react';
import { KondisiBadge } from '../common/Badge';

interface ImportBarangModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const ImportBarangModal: React.FC<ImportBarangModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [validating, setValidating] = useState(false);
  const [committing, setCommitting] = useState(false);

  const [validationResult, setValidationResult] = useState<{
    totalRows: number;
    validCount: number;
    errorCount: number;
    errors: Array<{ rowNumber: number; id_barang?: string; error: string }>;
    preview: any[];
    validRows: any[];
  } | null>(null);

  // Download Official Buku Inventaris Barang Template
  const handleDownloadTemplate = () => {
    try {
      // 1. Sample Data matching Kemdikbud & Pemda KIB structure
      const sampleData = [
        {
          'No.': 1,
          'Kode Barang/ ID Barang/ ID Awal': '1.3.2.10.02.03.003/ 25735392/ 25735392',
          'Reg.': '0001',
          'Nama/ Jenis Barang': 'Printer (Peralatan Personal Komputer)',
          'Merk/ Tipe/ Alamat': 'EPSON LQ-2190',
          'No. Sertifikat/ No. Pabrik/ No. Polisi': 'SN-2025-EPS01',
          'Bahan': 'CAMPURAN',
          'Cara Perolehan/ Sumber Dana/ Status Barang': 'APBD / Inventaris / Aset Tetap',
          'Tahun Perolehan': 2025,
          'Ukuran Barang / Konstruksi': 'Sedang',
          'Keadaan Barang (B,KB,RB)': 'Baik',
          'Jumlah/ Satuan': '1 Unit',
          'Jumlah/ Harga Satuan': '12.132.300,00',
          'Tgl. Buku/ No. BAST/ Status Aset': '10-12-2025/ 027/001-8.01.01.1.03/BASTHP/2025/ Aset Tetap',
          'Gedung / Ruang': 'Lab Komputer 1',
          'Keterangan/ Penanggung Jawab': 'Pengurus Barang / Inventaris Operasional'
        },
        {
          'No.': 2,
          'Kode Barang/ ID Barang/ ID Awal': '01.01.02.01.001/ 3225360',
          'Reg.': '0001',
          'Nama/ Jenis Barang': 'Laptop Asus ExpertBook Core i7',
          'Merk/ Tipe/ Alamat': 'Asus B1400',
          'No. Sertifikat/ No. Pabrik/ No. Polisi': 'SN-ASUS-88912',
          'Bahan': 'Aluminium & Plastik',
          'Cara Perolehan/ Sumber Dana/ Status Barang': 'BOS Reguler / Inventaris',
          'Tahun Perolehan': 2024,
          'Ukuran Barang / Konstruksi': '14 Inci',
          'Keadaan Barang (B,KB,RB)': 'Baik',
          'Jumlah/ Satuan': '1 Unit',
          'Jumlah/ Harga Satuan': '14.500.000,00',
          'Tgl. Buku/ No. BAST/ Status Aset': '15-03-2024/ BAST-BOS-2024-01',
          'Gedung / Ruang': 'Lab RPL 1',
          'Keterangan/ Penanggung Jawab': 'Peralatan Praktik Kejuruan RPL'
        },
        {
          'No.': 3,
          'Kode Barang/ ID Barang/ ID Awal': '02.05.01.01.004/ 3209510',
          'Reg.': '0003',
          'Nama/ Jenis Barang': 'Mesin Ketik Listrik Portable / Proyektor Epson',
          'Merk/ Tipe/ Alamat': 'Epson EB-X500',
          'No. Sertifikat/ No. Pabrik/ No. Polisi': 'SN-EBX-7712',
          'Bahan': 'Campuran',
          'Cara Perolehan/ Sumber Dana/ Status Barang': 'APBD / Inventaris',
          'Tahun Perolehan': 2023,
          'Ukuran Barang / Konstruksi': 'Standard',
          'Keadaan Barang (B,KB,RB)': 'Kurang Baik',
          'Jumlah/ Satuan': '1 Unit',
          'Jumlah/ Harga Satuan': '6.200.000,00',
          'Tgl. Buku/ No. BAST/ Status Aset': '05-08-2023/ 027/BAST-2023-88',
          'Gedung / Ruang': 'Ruang Guru Utama',
          'Keterangan/ Penanggung Jawab': 'Lampu proyektor perlu perawatan berkala'
        }
      ];

      // 2. Guide sheet
      const petunjukData = [
        { 'Kolom': 'Kode Barang/ ID Barang/ ID Awal', 'Kewajiban': 'Wajib', 'Format / Penjelasan': 'Kode Klasifikasi KIB & ID unik barang, pisahkan tanda / atau isi kode barang saja' },
        { 'Kolom': 'Reg.', 'Kewajiban': 'Opsional', 'Format / Penjelasan': 'Nomor register (misal: 0001, 0002, 0003)' },
        { 'Kolom': 'Nama/ Jenis Barang', 'Kewajiban': 'Wajib', 'Format / Penjelasan': 'Nama spesifik barang (contoh: Printer EPSON, Laptop ASUS, Meja Siswa)' },
        { 'Kolom': 'Merk/ Tipe/ Alamat', 'Kewajiban': 'Opsional', 'Format / Penjelasan': 'Merk, model tipe, atau lokasi perolehan' },
        { 'Kolom': 'Bahan', 'Kewajiban': 'Opsional', 'Format / Penjelasan': 'Kayu, Besi, Aluminium, Plastik, Campuran' },
        { 'Kolom': 'Cara Perolehan/ Sumber Dana', 'Kewajiban': 'Opsional', 'Format / Penjelasan': 'BOS, APBD, DAK, Hibah, Komite' },
        { 'Kolom': 'Tahun Perolehan', 'Kewajiban': 'Wajib', 'Format / Penjelasan': 'Angka 4 digit tahun (contoh: 2025, 2024)' },
        { 'Kolom': 'Keadaan Barang (B,KB,RB)', 'Kewajiban': 'Wajib', 'Format / Penjelasan': 'Baik (B), Kurang Baik (KB), atau Rusak Berat (RB)' },
        { 'Kolom': 'Jumlah/ Harga Satuan', 'Kewajiban': 'Wajib', 'Format / Penjelasan': 'Nilai rupiah satuan (contoh: 12.132.300,00 atau 12132300)' },
        { 'Kolom': 'Gedung / Ruang', 'Kewajiban': 'Opsional', 'Format / Penjelasan': 'Nama atau kode ruangan (contoh: Lab Komputer 1, Lab RPL 1, Ruang Guru)' }
      ];

      const wb = XLSX.utils.book_new();
      const wsData = XLSX.utils.json_to_sheet(sampleData);
      const wsPetunjuk = XLSX.utils.json_to_sheet(petunjukData);

      // Adjust column width
      wsData['!cols'] = [
        { wch: 6 },
        { wch: 35 },
        { wch: 8 },
        { wch: 38 },
        { wch: 22 },
        { wch: 22 },
        { wch: 16 },
        { wch: 30 },
        { wch: 14 },
        { wch: 18 },
        { wch: 18 },
        { wch: 14 },
        { wch: 20 },
        { wch: 35 },
        { wch: 25 },
        { wch: 35 }
      ];

      XLSX.utils.book_append_sheet(wb, wsData, 'Buku Inventaris (KIB)');
      XLSX.utils.book_append_sheet(wb, wsPetunjuk, 'Petunjuk & Aturan');

      XLSX.writeFile(wb, 'Format_Import_Buku_Inventaris_SMKN5.xlsx');
      showToast('Template Excel Buku Inventaris Barang berhasil diunduh!', 'success');
    } catch (err: any) {
      showToast('Gagal mengunduh template: ' + err.message, 'error');
    }
  };

  // Process File Upload
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    setFile(selected);
    setParsing(true);
    setValidationResult(null);

    try {
      const data = await selected.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rawRows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

      if (rawRows.length === 0) {
        throw new Error('File yang diunggah kosong.');
      }

      // Map rows from official/custom column names to standard keys
      const mappedRows = rawRows.map(row => {
        // Find property with flexible keys
        const getVal = (...keys: string[]) => {
          for (const k of keys) {
            if (row[k] !== undefined && row[k] !== '') return row[k];
            // case insensitive match
            const foundKey = Object.keys(row).find(rk => rk.toLowerCase().trim() === k.toLowerCase().trim());
            if (foundKey && row[foundKey] !== undefined && row[foundKey] !== '') return row[foundKey];
          }
          return '';
        };

        const kodeDanId = getVal(
          'Kode Barang/ ID Barang/ ID Awal',
          'Kode Barang / ID Barang',
          'Kode Barang/ ID Barang',
          'Kode Barang',
          'Kode'
        );

        const idBarang = getVal('ID Barang', 'ID', 'No. Registrasi', 'Kode Aset');
        const reg = getVal('Reg.', 'Reg', 'No. Register', 'No Register');
        const namaBarang = getVal('Nama/ Jenis Barang', 'Nama / Jenis Barang', 'Nama Barang', 'Jenis Barang', 'Nama');
        const merk = getVal('Merk/ Tipe/ Alamat', 'Merk / Tipe', 'Merk/Tipe', 'Merk', 'Tipe/Merk');
        const tipe = getVal('Tipe', 'Type', 'Model');
        const noSeri = getVal('No. Sertifikat/ No. Pabrik/ No. Polisi', 'No. Sertifikat', 'No. Pabrik', 'Nomor Seri', 'No. Seri');
        const bahan = getVal('Bahan', 'Material');
        const sumberDana = getVal('Cara Perolehan/ Sumber Dana/ Status Barang', 'Sumber Dana', 'Cara Perolehan', 'Asal Usul');
        const tahun = getVal('Tahun Perolehan', 'Tahun', 'Thn');
        const ukuran = getVal('Ukuran Barang / Konstruksi', 'Ukuran Barang', 'Ukuran', 'Dimensi');
        const kondisi = getVal('Keadaan Barang (B,KB,RB)', 'Keadaan Barang', 'Kondisi', 'Kondisi Fisik');
        const satuan = getVal('Satuan', 'Jumlah/ Satuan', 'Unit');
        const harga = getVal('Jumlah/ Harga Satuan', 'Harga Satuan', 'Harga Perolehan', 'Harga', 'Nilai Perolehan');
        const noBast = getVal('Tgl. Buku/ No. BAST/ Status Aset', 'No. BAST', 'Nomor BAST', 'BAST');
        const ruangan = getVal('Gedung / Ruang', 'Ruangan / Gedung', 'Ruangan', 'Lokasi / Ruang', 'Ruang');
        const keterangan = getVal('Keterangan/ Penanggung Jawab', 'Keterangan', 'Penanggung Jawab', 'Catatan');

        return {
          kode_barang: kodeDanId,
          id_barang: idBarang,
          reg: reg,
          nama_barang: namaBarang,
          merk: merk,
          tipe: tipe,
          spesifikasi: [merk, tipe, noSeri].filter(Boolean).join(' • '),
          bahan: bahan || 'Campuran',
          ukuran: ukuran || '-',
          satuan: satuan || 'Unit',
          tahun_perolehan: tahun,
          sumber_dana: sumberDana,
          nomor_bast: noBast,
          harga_satuan: harga,
          kondisi: kondisi,
          ruangan: ruangan,
          keterangan: keterangan
        };
      });

      // Send for server validation
      setValidating(true);
      const res = await api.post<any>('/import-export/validate-import', { rows: mappedRows });
      setValidationResult(res);
      showToast(`Berhasil membaca ${res.totalRows} baris data (${res.validCount} valid)!`, 'success');
    } catch (err: any) {
      console.error('Import parse error:', err);
      showToast(err.message || 'Gagal membaca berkas Excel.', 'error');
      setFile(null);
    } finally {
      setParsing(false);
      setValidating(false);
    }
  };

  // Commit Import to Database
  const handleCommit = async () => {
    if (!validationResult || validationResult.validCount === 0) return;

    try {
      setCommitting(true);
      const res = await api.post<any>('/import-export/commit-import', {
        validRows: validationResult.validRows
      });

      showToast(res.message || 'Data inventaris berhasil diimpor ke sistem!', 'success');
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan batch import.', 'error');
    } finally {
      setCommitting(false);
    }
  };

  const resetForm = () => {
    setFile(null);
    setValidationResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Impor Data Buku Inventaris Barang (KIB / SIMBADA)"
      subtitle="Standar Format Kemendikbudristek & Pemerintah Daerah (Provinsi Banten)"
      maxWidth="5xl"
    >
      <div className="space-y-5">
        {/* Banner Info & Download Template */}
        <div className="p-4 bg-indigo-50/80 border border-indigo-100 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-indigo-950">Gunakan Format Resmi Buku Inventaris</div>
              <div className="text-[11px] text-indigo-700 leading-relaxed">
                Mendukung kolom KIB: Nomor Kode/ID Barang, Register, Merk/Tipe, Bahan, Tahun, Kondisi (B/KB/RB), Nilai Perolehan, dan Gedung/Ruang.
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="px-3.5 py-2 bg-white hover:bg-slate-50 text-indigo-700 text-xs font-semibold rounded-xl border border-indigo-200 shadow-xs transition-colors flex items-center gap-2 shrink-0"
          >
            <Download className="w-4 h-4 text-indigo-600" />
            Unduh Template Resmi (.xlsx)
          </button>
        </div>

        {/* Upload Dropzone */}
        {!file && (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 hover:border-indigo-500 bg-slate-50/60 hover:bg-indigo-50/30 rounded-2xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center group"
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".xlsx,.xls,.csv"
              className="hidden"
            />
            <div className="w-12 h-12 rounded-2xl bg-white group-hover:bg-indigo-600 text-slate-400 group-hover:text-white border border-slate-200 group-hover:border-indigo-600 flex items-center justify-center transition-colors mb-3 shadow-xs">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div className="text-xs font-bold text-slate-800">
              Klik untuk memilih berkas Excel / CSV
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Mendukung format .xlsx, .xls, atau .csv (Maksimal 5.000 baris per batch)
            </div>
          </div>
        )}

        {/* Loading State */}
        {(parsing || validating) && (
          <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200">
            <RefreshCw className="w-7 h-7 text-indigo-600 animate-spin mx-auto mb-2" />
            <div className="text-xs font-bold text-slate-800">Memvalidasi data inventaris...</div>
            <div className="text-[11px] text-slate-500">Mengecek integritas ID unik, nama barang, kode klasifikasi, dan lokasi ruangan.</div>
          </div>
        )}

        {/* Validation Result Box */}
        {file && !parsing && !validating && validationResult && (
          <div className="space-y-4">
            {/* Header file stats */}
            <div className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
              <div className="flex items-center gap-3">
                <FileCheck className="w-5 h-5 text-emerald-600" />
                <div>
                  <div className="text-xs font-bold text-slate-800">{file.name}</div>
                  <div className="text-[10px] text-slate-400">{(file.size / 1024).toFixed(1)} KB • {validationResult.totalRows} baris terdeteksi</div>
                </div>
              </div>

              <button
                type="button"
                onClick={resetForm}
                className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 underline"
              >
                Ganti Berkas
              </button>
            </div>

            {/* Metric Summary Cards */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3.5 bg-indigo-50 border border-indigo-100 rounded-2xl">
                <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Total Baris</div>
                <div className="text-xl font-black text-indigo-950 mt-0.5">{validationResult.totalRows}</div>
              </div>

              <div className="p-3.5 bg-emerald-50 border border-emerald-100 rounded-2xl">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Siap Diimpor
                </div>
                <div className="text-xl font-black text-emerald-950 mt-0.5">{validationResult.validCount}</div>
              </div>

              <div className="p-3.5 bg-rose-50 border border-rose-100 rounded-2xl">
                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-600 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Baris Dilewati / Error
                </div>
                <div className="text-xl font-black text-rose-950 mt-0.5">{validationResult.errorCount}</div>
              </div>
            </div>

            {/* Error alerts if any */}
            {validationResult.errors.length > 0 && (
              <div className="p-3 bg-rose-50/80 border border-rose-200 rounded-2xl text-xs max-h-32 overflow-y-auto space-y-1">
                <div className="font-bold text-rose-900 text-[11px] mb-1">Catatan Koreksi ({validationResult.errors.length}):</div>
                {validationResult.errors.map((err, idx) => (
                  <div key={idx} className="text-[11px] text-rose-700 flex items-start gap-1.5">
                    <span className="font-mono font-semibold">Baris #{err.rowNumber}:</span> {err.error}
                  </div>
                ))}
              </div>
            )}

            {/* Preview Grid Table */}
            {validationResult.preview.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-800 flex items-center justify-between">
                  <span>Pratinjau Data Valid (Menampilkan {validationResult.preview.length} dari {validationResult.validCount} item)</span>
                  <span className="text-[10px] font-normal text-slate-400">Status operasional otomatis diatur ke "Tersedia"</span>
                </div>

                <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs max-h-56 overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100 text-[10px] font-bold text-slate-600 uppercase tracking-wider sticky top-0 border-b border-slate-200">
                      <tr>
                        <th className="p-2.5">ID / Kode Aset</th>
                        <th className="p-2.5">Nama Barang & Merk</th>
                        <th className="p-2.5">Kondisi</th>
                        <th className="p-2.5">Lokasi Ruang</th>
                        <th className="p-2.5 text-right">Nilai Satuan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {validationResult.preview.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50 transition-colors">
                          <td className="p-2.5 font-mono text-[11px]">
                            <div className="font-bold text-indigo-700">{row.id_barang}</div>
                            <div className="text-[9px] text-slate-400">{row.kode_barang} • Reg: {row.no_register}</div>
                          </td>
                          <td className="p-2.5">
                            <div className="font-bold text-slate-800 text-xs">{row.nama_barang}</div>
                            <div className="text-[10px] text-slate-500">{row.merk} • {row.spesifikasi}</div>
                          </td>
                          <td className="p-2.5">
                            <KondisiBadge kondisi={row.kondisi} size="sm" />
                          </td>
                          <td className="p-2.5 text-slate-600 text-[11px]">
                            {row.ruangan_nama || 'Ruang Master'}
                          </td>
                          <td className="p-2.5 text-right font-mono text-xs font-bold text-slate-800">
                            Rp {Number(row.harga_satuan || 0).toLocaleString('id-ID')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
          >
            Tutup
          </button>

          {validationResult && validationResult.validCount > 0 && (
            <button
              type="button"
              disabled={committing}
              onClick={handleCommit}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-50 rounded-xl shadow-xs transition-colors flex items-center gap-2"
            >
              {committing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Menyimpan ke Database...
                </>
              ) : (
                <>
                  <FileCheck className="w-4 h-4" />
                  Proses & Simpan {validationResult.validCount} Data Aset
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
};
