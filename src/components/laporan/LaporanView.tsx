import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../api/client';
import { Barang, Ruangan, KategoriBarang, Gedung } from '../../types';
import { KondisiBadge, StatusOperasionalBadge } from '../common/Badge';
import {
  FileText,
  Printer,
  FileSpreadsheet,
  Building,
  Package,
  Layers,
  Filter,
  CheckCircle2,
  Calendar,
  UserCheck
} from 'lucide-react';
import * as XLSX from 'xlsx';

export const LaporanView: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [activeReportTab, setActiveReportTab] = useState<'KIR' | 'KIB' | 'REKAP_KONDISI'>('KIR');
  const [ruanganList, setRuanganList] = useState<Ruangan[]>([]);
  const [kategoriList, setKategoriList] = useState<KategoriBarang[]>([]);
  const [gedungList, setGedungList] = useState<Gedung[]>([]);

  // Selected filters for KIR
  const [selectedKIRRoomId, setSelectedKIRRoomId] = useState<string>('');
  const [kirRoomData, setKIRRoomData] = useState<Ruangan | null>(null);
  const [kirAssets, setKIRAssets] = useState<Barang[]>([]);
  const [loadingKIR, setLoadingKIR] = useState(false);

  // Selected filters for KIB
  const [selectedKIBKategoriId, setSelectedKIBKategoriId] = useState<string>('');
  const [kibAssets, setKIBAssets] = useState<Barang[]>([]);
  const [loadingKIB, setLoadingKIB] = useState(false);

  // Rekap Data
  const [rekapData, setRekapData] = useState<Barang[]>([]);
  const [loadingRekap, setLoadingRekap] = useState(false);

  useEffect(() => {
    loadMaster();
  }, []);

  const loadMaster = async () => {
    try {
      const res = await api.get<any>('/master/initial-data');
      setRuanganList(res.ruangan || []);
      setKategoriList(res.kategori || []);
      setGedungList(res.gedung || []);

      if (res.ruangan && res.ruangan.length > 0) {
        setSelectedKIRRoomId(res.ruangan[0].id);
      }
      if (res.kategori && res.kategori.length > 0) {
        setSelectedKIBKategoriId(res.kategori[0].id);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Load KIR when room changed
  useEffect(() => {
    if (selectedKIRRoomId && activeReportTab === 'KIR') {
      loadKIR();
    }
  }, [selectedKIRRoomId, activeReportTab]);

  const loadKIR = async () => {
    try {
      setLoadingKIR(true);
      const res = await api.get<{ data: Ruangan; assets: Barang[] }>(`/ruangan/${selectedKIRRoomId}`);
      setKIRRoomData(res.data);
      setKIRAssets(res.assets || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat data KIR ruangan.', 'error');
    } finally {
      setLoadingKIR(false);
    }
  };

  // Load KIB when category changed
  useEffect(() => {
    if (selectedKIBKategoriId && activeReportTab === 'KIB') {
      loadKIB();
    }
  }, [selectedKIBKategoriId, activeReportTab]);

  const loadKIB = async () => {
    try {
      setLoadingKIB(true);
      const res = await api.get<{ data: Barang[] }>('/barang', {
        kategori_id: selectedKIBKategoriId
      });
      setKIBAssets(res.data || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat data KIB kategori.', 'error');
    } finally {
      setLoadingKIB(false);
    }
  };

  // Load Rekap
  useEffect(() => {
    if (activeReportTab === 'REKAP_KONDISI') {
      loadRekap();
    }
  }, [activeReportTab]);

  const loadRekap = async () => {
    try {
      setLoadingRekap(true);
      const res = await api.get<{ data: Barang[] }>('/reports/rekap-inventaris');
      setRekapData(res.data || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat rekapitulasi inventaris.', 'error');
    } finally {
      setLoadingRekap(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const exportExcelKIR = () => {
    if (kirAssets.length === 0) return;
    const rows = kirAssets.map((b, i) => ({
      No: i + 1,
      'Nama Barang': b.nama_barang,
      'Merk / Model': `${b.merk || ''} ${b.tipe || ''}`,
      'No. Seri / Kode': b.id_barang,
      'Tahun Perolehan': b.tahun_perolehan,
      'Kondisi': b.kondisi === 'B' ? 'Baik' : b.kondisi === 'KB' ? 'Kurang Baik' : 'Rusak Berat',
      'Status': b.status_operasional,
      'Nilai Satuan (Rp)': b.harga_satuan || 0
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `KIR_${kirRoomData?.kode || 'Ruang'}`);
    XLSX.writeFile(wb, `KIR_${kirRoomData?.nama || 'Ruang'}.xlsx`);
    showToast('KIR berhasil diekspor ke Excel!', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs print:hidden">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-600 text-white rounded-xl shadow-xs">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">Pelaporan & Format Standar Sarpras</h2>
            <p className="text-xs text-slate-500">
              Kartu Inventaris Ruangan (KIR), Kartu Inventaris Barang (KIB), Rekapitulasi Kondisi B/KB/RB Siap Cetak
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handlePrint}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Cetak Dokumen Resmi
          </button>
        </div>
      </div>

      {/* Tabs Selector */}
      <div className="flex border-b border-slate-200 text-xs font-bold gap-6 print:hidden">
        <button
          onClick={() => setActiveReportTab('KIR')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 ${
            activeReportTab === 'KIR'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Building className="w-4 h-4" />
          Kartu Inventaris Ruangan (KIR)
        </button>

        <button
          onClick={() => setActiveReportTab('KIB')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 ${
            activeReportTab === 'KIB'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Package className="w-4 h-4" />
          Kartu Inventaris Barang (KIB Golongan)
        </button>

        <button
          onClick={() => setActiveReportTab('REKAP_KONDISI')}
          className={`pb-3 border-b-2 transition-all flex items-center gap-2 ${
            activeReportTab === 'REKAP_KONDISI'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          Rekapitulasi Fisik B / KB / RB Seluruh Aset
        </button>
      </div>

      {/* ========================================================================= */}
      {/* 1. KIR - KARTU INVENTARIS RUANGAN */}
      {/* ========================================================================= */}
      {activeReportTab === 'KIR' && (
        <div className="space-y-4">
          {/* Controls */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-700">Pilih Ruangan:</label>
              <select
                value={selectedKIRRoomId}
                onChange={e => setSelectedKIRRoomId(e.target.value)}
                className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white font-medium"
              >
                {ruanganList.map(r => (
                  <option key={r.id} value={r.id}>
                    {r.nama} ({r.gedung_nama || 'Gedung'}) - Kode: {r.kode}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={exportExcelKIR}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-xl border border-emerald-200 transition-colors flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Ekspor Excel
              </button>
            </div>
          </div>

          {/* PRINTABLE OFFICIAL KIR DOCUMENT CANVAS */}
          <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm print:border-none print:shadow-none print:p-0 space-y-6 text-slate-900">
            {/* Kop Surat Resmi SMKN 5 Tangerang */}
            <div className="border-b-2 border-slate-900 pb-4 text-center">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                PEMERINTAH PROVINSI BANTEN • DINAS PENDIDIKAN DAN KEBUDAYAAN
              </h3>
              <h1 className="text-lg font-extrabold uppercase tracking-tight text-slate-900">
                SMK NEGERI 5 KABUPATEN TANGERANG
              </h1>
              <p className="text-[10px] text-slate-500">
                Jl. Raya Ir. Sutami KM. 1.2 Mauk, Kab. Tangerang, Banten 15530 &bull; Website: smkn5kabtangerang.sch.id
              </p>
              <div className="mt-3 inline-block bg-slate-900 text-white px-4 py-1 rounded text-xs font-bold uppercase tracking-widest">
                KARTU INVENTARIS RUANGAN (KIR)
              </div>
            </div>

            {/* Room Metadata Header */}
            {kirRoomData && (
              <div className="grid grid-cols-2 text-xs border border-slate-300 p-3 rounded-lg bg-slate-50/50 gap-2">
                <div>
                  <span className="text-slate-500">Nama Ruangan / Lab:</span>{' '}
                  <strong className="text-slate-800">{kirRoomData.nama}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Kode Ruangan:</span>{' '}
                  <strong className="font-mono text-indigo-800">{kirRoomData.kode}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Gedung / Lantai:</span>{' '}
                  <strong className="text-slate-800">{kirRoomData.gedung_nama} (Lantai {kirRoomData.lantai})</strong>
                </div>
                <div>
                  <span className="text-slate-500">Penanggung Jawab (PIC):</span>{' '}
                  <strong className="text-slate-800">{kirRoomData.penanggung_jawab_nama || 'Kepala Sarpras'}</strong>
                </div>
              </div>
            )}

            {/* Assets Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 border-b border-slate-300 font-bold">
                    <th className="p-2 border border-slate-300 text-center w-10">No</th>
                    <th className="p-2 border border-slate-300">ID / Kode Barang</th>
                    <th className="p-2 border border-slate-300">Nama Barang & Spesifikasi</th>
                    <th className="p-2 border border-slate-300">Merk / Tipe</th>
                    <th className="p-2 border border-slate-300 text-center">Tahun</th>
                    <th className="p-2 border border-slate-300 text-center w-24">Kondisi (B/KB/RB)</th>
                    <th className="p-2 border border-slate-300 text-right">Nilai Satuan</th>
                  </tr>
                </thead>
                <tbody>
                  {kirAssets.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-4 text-center text-slate-400">
                        Tidak ada aset terdaftar di ruangan ini.
                      </td>
                    </tr>
                  ) : (
                    kirAssets.map((b, idx) => (
                      <tr key={b.id || idx} className="border-b border-slate-200 hover:bg-slate-50">
                        <td className="p-2 border border-slate-300 text-center font-mono">{idx + 1}</td>
                        <td className="p-2 border border-slate-300 font-mono font-semibold text-indigo-700">
                          {b.id_barang}
                        </td>
                        <td className="p-2 border border-slate-300">
                          <div className="font-semibold text-slate-800">{b.nama_barang}</div>
                          {b.spesifikasi && <div className="text-[10px] text-slate-500">{b.spesifikasi}</div>}
                        </td>
                        <td className="p-2 border border-slate-300 text-slate-600">
                          {b.merk || '-'} {b.tipe ? `(${b.tipe})` : ''}
                        </td>
                        <td className="p-2 border border-slate-300 text-center font-mono">{b.tahun_perolehan}</td>
                        <td className="p-2 border border-slate-300 text-center">
                          <KondisiBadge kondisi={b.kondisi} size="sm" />
                        </td>
                        <td className="p-2 border border-slate-300 text-right font-mono font-semibold">
                          Rp {Number(b.harga_satuan || 0).toLocaleString('id-ID')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Signatures Section */}
            <div className="grid grid-cols-2 pt-8 text-xs text-center break-inside-avoid">
              <div>
                <p className="text-slate-600 mb-1">Mengetahui,</p>
                <p className="font-bold text-slate-800">Kepala SMKN 5 Kab. Tangerang</p>
                <div className="h-16" />
                <p className="font-bold text-slate-900 underline">Surta Wijaya, S.Kom, M.M, M.TI</p>
                <p className="text-[10px] text-slate-500">NIP. 198506022011011002</p>
              </div>

              <div>
                <p className="text-slate-600 mb-1">Tangerang, {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                <p className="font-bold text-slate-800">Penanggung Jawab Ruangan</p>
                <div className="h-16" />
                <p className="font-bold text-slate-900 underline">
                  {kirRoomData?.penanggung_jawab_nama || 'Petugas Sarpras'}
                </p>
                <p className="text-[10px] text-slate-500">NIP. - / Guru Pembina</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. KIB - KARTU INVENTARIS BARANG (KATEGORI) */}
      {/* ========================================================================= */}
      {activeReportTab === 'KIB' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-700">Pilih Golongan Kategori:</label>
              <select
                value={selectedKIBKategoriId}
                onChange={e => setSelectedKIBKategoriId(e.target.value)}
                className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white font-medium"
              >
                {kategoriList.map(k => (
                  <option key={k.id} value={k.id}>
                    {k.nama} ({k.kode})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm print:border-none print:shadow-none print:p-0 space-y-6 text-slate-900">
            {/* Kop Surat Cetak KIB */}
            <div className="border-b-2 border-slate-900 pb-4 text-center">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                PEMERINTAH PROVINSI BANTEN • DINAS PENDIDIKAN DAN KEBUDAYAAN
              </h3>
              <h1 className="text-lg font-extrabold uppercase tracking-tight text-slate-900">
                SMK NEGERI 5 KABUPATEN TANGERANG
              </h1>
              <p className="text-[10px] text-slate-500">
                Jl. Raya Ir. Sutami KM. 1.2 Mauk, Kab. Tangerang, Banten 15530 &bull; Website: smkn5kabtangerang.sch.id
              </p>
              <div className="mt-3 inline-block bg-slate-900 text-white px-4 py-1 rounded text-xs font-bold uppercase tracking-widest">
                KARTU INVENTARIS BARANG (KIB)
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <h3 className="font-bold text-slate-800">
                Golongan: {kategoriList.find(k => k.id === selectedKIBKategoriId)?.nama || '-'} ({kibAssets.length} Aset Terdaftar)
              </h3>
              <span className="font-mono text-xs font-bold text-indigo-700">
                Total Nilai: Rp {kibAssets.reduce((a, c) => a + Number(c.harga_satuan || 0), 0).toLocaleString('id-ID')}
              </span>
            </div>

            <table className="w-full text-left text-xs border-collapse border border-slate-300">
              <thead className="bg-slate-100 border-b border-slate-300 font-bold">
                <tr>
                  <th className="p-2 border border-slate-300 text-center w-10">No</th>
                  <th className="p-2 border border-slate-300">ID Barang</th>
                  <th className="p-2 border border-slate-300">Nama Barang & Tipe</th>
                  <th className="p-2 border border-slate-300">Ruangan Lokasi</th>
                  <th className="p-2 border border-slate-300 text-center">Kondisi</th>
                  <th className="p-2 border border-slate-300 text-right">Nilai Satuan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {kibAssets.map((b, i) => (
                  <tr key={b.id || i} className="hover:bg-slate-50">
                    <td className="p-2 border border-slate-300 text-center font-mono">{i + 1}</td>
                    <td className="p-2 border border-slate-300 font-mono font-bold text-indigo-700">{b.id_barang}</td>
                    <td className="p-2 border border-slate-300 font-medium text-slate-800">
                      {b.nama_barang} {b.merk ? `(${b.merk})` : ''}
                    </td>
                    <td className="p-2 border border-slate-300 text-slate-600">{b.ruangan_nama || '-'}</td>
                    <td className="p-2 border border-slate-300 text-center">
                      <KondisiBadge kondisi={b.kondisi} size="sm" />
                    </td>
                    <td className="p-2 border border-slate-300 text-right font-mono">
                      Rp {Number(b.harga_satuan || 0).toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Signatures */}
            <div className="grid grid-cols-2 pt-8 text-xs text-center break-inside-avoid">
              <div>
                <p className="text-slate-600 mb-1">Mengetahui,</p>
                <p className="font-bold text-slate-800">Kepala SMKN 5 Kab. Tangerang</p>
                <div className="h-16" />
                <p className="font-bold text-slate-900 underline">Surta Wijaya, S.Kom, M.M, M.TI</p>
                <p className="text-[10px] text-slate-500">NIP. 198506022011011002</p>
              </div>

              <div>
                <p className="text-slate-600 mb-1">Tangerang, {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                <p className="font-bold text-slate-800">Pengelola Sarana & Prasarana</p>
                <div className="h-16" />
                <p className="font-bold text-slate-900 underline">Super Administrator Sarpras</p>
                <p className="text-[10px] text-slate-500">NIP. 198205122008011005</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. REKAPITULASI FISIK B / KB / RB */}
      {/* ========================================================================= */}
      {activeReportTab === 'REKAP_KONDISI' && (
        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm print:border-none print:shadow-none print:p-0 space-y-6 text-slate-900">
          {/* Kop Surat Cetak Rekap */}
          <div className="border-b-2 border-slate-900 pb-4 text-center">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              PEMERINTAH PROVINSI BANTEN • DINAS PENDIDIKAN DAN KEBUDAYAAN
            </h3>
            <h1 className="text-lg font-extrabold uppercase tracking-tight text-slate-900">
              SMK NEGERI 5 KABUPATEN TANGERANG
            </h1>
            <p className="text-[10px] text-slate-500">
              Jl. Raya Ir. Sutami KM. 1.2 Mauk, Kab. Tangerang, Banten 15530 &bull; Website: smkn5kabtangerang.sch.id
            </p>
            <div className="mt-3 inline-block bg-slate-900 text-white px-4 py-1 rounded text-xs font-bold uppercase tracking-widest">
              REKAPITULASI KONDISI FISIK SARANA & PRASARANA
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <h3 className="font-bold text-slate-800">
              Total Seluruh Inventaris: {rekapData.length} Unit Aset
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Baik (B): {rekapData.filter(b => b.kondisi === 'B').length}
              </span>
              <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                Kurang Baik (KB): {rekapData.filter(b => b.kondisi === 'KB').length}
              </span>
              <span className="text-xs font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                Rusak Berat (RB): {rekapData.filter(b => b.kondisi === 'RB').length}
              </span>
            </div>
          </div>

          <table className="w-full text-left text-xs border-collapse border border-slate-300">
            <thead className="bg-slate-100 border-b border-slate-300 font-bold">
              <tr>
                <th className="p-2 border border-slate-300 text-center w-10">No</th>
                <th className="p-2 border border-slate-300">ID Aset</th>
                <th className="p-2 border border-slate-300">Nama Barang</th>
                <th className="p-2 border border-slate-300">Kategori</th>
                <th className="p-2 border border-slate-300">Lokasi Ruang</th>
                <th className="p-2 border border-slate-300 text-center">Kondisi</th>
                <th className="p-2 border border-slate-300 text-right">Nilai Perolehan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rekapData.slice(0, 100).map((b, i) => (
                <tr key={b.id || i} className="hover:bg-slate-50">
                  <td className="p-2 border border-slate-300 text-center font-mono">{i + 1}</td>
                  <td className="p-2 border border-slate-300 font-mono font-bold text-indigo-700">{b.id_barang}</td>
                  <td className="p-2 border border-slate-300 font-semibold text-slate-800">{b.nama_barang}</td>
                  <td className="p-2 border border-slate-300 text-slate-500">{b.kategori_nama || '-'}</td>
                  <td className="p-2 border border-slate-300 text-slate-600">{b.ruangan_nama || '-'}</td>
                  <td className="p-2 border border-slate-300 text-center">
                    <KondisiBadge kondisi={b.kondisi} size="sm" />
                  </td>
                  <td className="p-2 border border-slate-300 text-right font-mono font-semibold">
                    Rp {Number(b.harga_satuan || 0).toLocaleString('id-ID')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Signatures */}
          <div className="grid grid-cols-2 pt-8 text-xs text-center break-inside-avoid">
            <div>
              <p className="text-slate-600 mb-1">Mengetahui,</p>
              <p className="font-bold text-slate-800">Kepala SMKN 5 Kab. Tangerang</p>
              <div className="h-16" />
              <p className="font-bold text-slate-900 underline">Surta Wijaya, S.Kom, M.M, M.TI</p>
              <p className="text-[10px] text-slate-500">NIP. 198506022011011002</p>
            </div>

            <div>
              <p className="text-slate-600 mb-1">Tangerang, {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
              <p className="font-bold text-slate-800">Pengelola Sarana & Prasarana</p>
              <div className="h-16" />
              <p className="font-bold text-slate-900 underline">Super Administrator Sarpras</p>
              <p className="text-[10px] text-slate-500">NIP. 198205122008011005</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
