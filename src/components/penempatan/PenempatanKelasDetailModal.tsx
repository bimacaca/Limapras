import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  DoorClosed,
  Building,
  User,
  Users,
  Phone,
  Mail,
  Package,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Printer,
  Calendar,
  Sparkles,
  ShieldCheck,
  Clock,
  FileText
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { PenempatanKelas, PenempatanKelasDetail } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

interface PenempatanKelasDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  placement: PenempatanKelas | null;
  onEdit?: (placement: PenempatanKelas) => void;
  canManage: boolean;
}

export const PenempatanKelasDetailModal: React.FC<PenempatanKelasDetailModalProps> = ({
  isOpen,
  onClose,
  placement,
  onEdit,
  canManage
}) => {
  const { showToast } = useToast();
  const [detail, setDetail] = useState<PenempatanKelasDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'info' | 'inventaris'>('info');

  useEffect(() => {
    if (isOpen && placement?.id) {
      fetchDetail(placement.id);
    } else {
      setDetail(null);
      setActiveTab('info');
    }
  }, [isOpen, placement?.id]);

  const fetchDetail = async (id: string) => {
    try {
      setLoading(true);
      const res = await api.get<{ data: PenempatanKelasDetail }>(`/penempatan-kelas/${id}`);
      setDetail(res.data);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat rincian penempatan kelas.', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (!placement) return null;

  const data = detail || (placement as any);
  const kapasitas = Number(data.ruangan_kapasitas) || 36;
  const siswa = Number(data.jumlah_siswa) || 0;
  const occupancyRatio = Math.round((siswa / kapasitas) * 100);
  const isOverCapacity = siswa > kapasitas;

  const getJurusanColor = (singkatan?: string) => {
    switch (singkatan?.toUpperCase()) {
      case 'RPL':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'TKJ':
        return 'bg-cyan-50 text-cyan-700 border-cyan-200';
      case 'TKR':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'TBSM':
        return 'bg-orange-50 text-orange-800 border-orange-200';
      case 'TITL':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'AKL':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      default:
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    }
  };

  const handlePrintKIR = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      showToast('Pop-up terblokir, izinkan pop-up peramban untuk mencetak.', 'warning');
      return;
    }

    const assetsHtml = (data.ruangan_aset || [])
      .map(
        (ast: any, idx: number) => `
        <tr>
          <td style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: center;">${idx + 1}</td>
          <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-family: monospace;">${ast.kode_barang}</td>
          <td style="border: 1px solid #cbd5e1; padding: 6px 8px; font-weight: 600;">${ast.nama_barang} ${ast.merk ? `(${ast.merk})` : ''}</td>
          <td style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: center;">${ast.jumlah} Unit</td>
          <td style="border: 1px solid #cbd5e1; padding: 6px 8px; text-align: center;">
            ${ast.kondisi === 'B' ? 'Baik' : ast.kondisi === 'KB' ? 'Kurang Baik' : 'Rusak Berat'}
          </td>
          <td style="border: 1px solid #cbd5e1; padding: 6px 8px;">${ast.status_operasional || 'Tersedia'}</td>
        </tr>
      `
      )
      .join('');

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>KIR - ${data.nama_kelas} (${data.ruangan_nama})</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 25px; color: #1e293b; font-size: 13px; }
          .header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 18px; }
          .header h2 { margin: 0 0 4px 0; font-size: 16px; text-transform: uppercase; }
          .header h3 { margin: 0 0 4px 0; font-size: 14px; color: #475569; }
          .header p { margin: 0; font-size: 11px; color: #64748b; }
          .info-table { width: 100%; margin-bottom: 16px; border-collapse: collapse; font-size: 12px; }
          .info-table td { padding: 4px 6px; }
          .data-table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
          .data-table th { background: #f1f5f9; border: 1px solid #cbd5e1; padding: 8px; text-align: left; font-size: 11px; text-transform: uppercase; }
          .signature-box { margin-top: 40px; display: flex; justify-content: space-between; page-break-inside: avoid; }
          .sign-col { width: 40%; text-align: center; }
          .sign-space { height: 65px; }
          @media print {
            @page { size: portrait; margin: 15mm; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h2>KARTU INVENTARIS RUANGAN (KIR) KELAS</h2>
          <h3>SMK NEGERI 5 KABUPATEN TANGERANG</h3>
          <p>Tahun Ajaran: ${data.tahun_ajaran_nama || '-'} | Tanggal Cetak: ${new Date().toLocaleDateString('id-ID')}</p>
        </div>

        <table class="info-table">
          <tr>
            <td style="width: 18%; font-weight: bold;">Nama Rombel / Kelas</td>
            <td style="width: 32%;">: ${data.nama_kelas} (Tingkat ${data.tingkat})</td>
            <td style="width: 18%; font-weight: bold;">Ruangan / Lokasi</td>
            <td style="width: 32%;">: ${data.ruangan_nama} (${data.ruangan_kode})</td>
          </tr>
          <tr>
            <td style="font-weight: bold;">Program Keahlian</td>
            <td>: ${data.jurusan_nama || data.jurusan_singkatan}</td>
            <td style="font-weight: bold;">Gedung & Lantai</td>
            <td>: ${data.gedung_nama} (Lantai ${data.ruangan_lantai})</td>
          </tr>
          <tr>
            <td style="font-weight: bold;">Wali Kelas</td>
            <td>: ${data.wali_kelas_nama || data.wali_kelas_user_nama || '-'}</td>
            <td style="font-weight: bold;">Kapasitas / Siswa</td>
            <td>: ${siswa} Siswa (Kapasitas: ${kapasitas} Kursi)</td>
          </tr>
        </table>

        <h4 style="margin: 14px 0 6px 0; font-size: 13px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px;">DAFTAR BARANG & SARANA PRASARANA RUANGAN KELAS</h4>
        <table class="data-table">
          <thead>
            <tr>
              <th style="width: 35px; text-align: center;">No</th>
              <th style="width: 140px;">Kode Barang</th>
              <th>Nama Barang / Merk</th>
              <th style="width: 70px; text-align: center;">Jumlah</th>
              <th style="width: 90px; text-align: center;">Kondisi</th>
              <th style="width: 100px;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${assetsHtml || '<tr><td colspan="6" style="text-align: center; padding: 15px; color: #64748b;">Belum ada data barang terdaftar di ruangan ini.</td></tr>'}
          </tbody>
        </table>

        <div class="signature-box" style="display: flex; justify-content: space-between; margin-top: 35px;">
          <div class="sign-col" style="display: inline-block; width: 45%; text-align: center;">
            <p style="margin: 0;">Mengetahui,</p>
            <p style="margin: 0; font-weight: bold;">Kepala Program / Wakasek Sarpras</p>
            <div class="sign-space" style="height: 60px;"></div>
            <p style="margin: 0; text-decoration: underline; font-weight: bold;">Dra. Hj. Nurjanah, M.M</p>
            <p style="margin: 0; font-size: 11px;">NIP. 197109251998022002</p>
          </div>
          <div class="sign-col" style="display: inline-block; width: 45%; text-align: center;">
            <p style="margin: 0;">Tangerang, ${new Date().toLocaleDateString('id-ID')}</p>
            <p style="margin: 0; font-weight: bold;">Wali Kelas ${data.nama_kelas}</p>
            <div class="sign-space" style="height: 60px;"></div>
            <p style="margin: 0; text-decoration: underline; font-weight: bold;">${data.wali_kelas_nama || data.wali_kelas_user_nama || '....................................'}</p>
            <p style="margin: 0; font-size: 11px;">NIP. ${data.wali_kelas_nip || '................................'}</p>
          </div>
        </div>
      </body>
      </html>
    `);

    printWindow.document.close();
    setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 400);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Detail Penempatan: ${data.nama_kelas}`}
      maxWidth="6xl">

      <div className="space-y-6">
        {/* Header Hero Banner */}
        <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0 shadow-xs">
              <GraduationCap className="w-7 h-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-xl font-bold text-slate-900 tracking-tight">
                  {data.nama_kelas}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-white text-slate-700 border border-slate-200 shadow-2xs">
                  Tingkat {data.tingkat}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getJurusanColor(
                    data.jurusan_singkatan
                  )}`}
                >
                  {data.jurusan_singkatan}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Aktif
                </span>
              </div>
              <p className="text-xs text-slate-500 flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                Periode TA: <strong className="text-slate-800 font-semibold">{data.tahun_ajaran_nama}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handlePrintKIR}
              type="button"
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 border border-slate-200 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer shadow-xs"
            >
              <Printer className="w-4 h-4 text-emerald-600" />
              Cetak KIR Kelas
            </button>
            {canManage && onEdit && (
              <button
                onClick={() => {
                  onClose();
                  onEdit(placement);
                }}
                type="button"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
              >
                Ubah Penempatan
              </button>
            )}
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
          <button
            onClick={() => setActiveTab('info')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'info'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <DoorClosed className="w-4 h-4" />
            Informasi Ruangan & Wali Kelas
          </button>
          <button
            onClick={() => setActiveTab('inventaris')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'inventaris'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Package className="w-4 h-4" />
            Daftar Sarana & Aset KIR ({data.total_aset || 0} Barang)
          </button>
        </div>

        {loading ? (
          <div className="py-16 text-center text-slate-500 flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-medium">Memuat detail penempatan ruangan kelas...</p>
          </div>
        ) : activeTab === 'info' ? (
          <div className="space-y-6">
            {/* Grid 2 Columns: Room info & Teacher Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Box Ruangan */}
              <div className="p-4.5 rounded-2xl bg-white border border-slate-200 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <DoorClosed className="w-4 h-4 text-emerald-600" />
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Ruangan Yang Ditempati
                    </h4>
                  </div>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-slate-50 text-emerald-700 font-semibold border border-slate-200">
                    {data.ruangan_kode}
                  </span>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[11px] mb-0.5 font-medium">Nama Ruangan</span>
                    <p className="font-bold text-slate-800 text-sm">{data.ruangan_nama}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <span className="text-slate-500 block text-[11px] mb-0.5 font-medium">Gedung</span>
                      <p className="text-slate-800 flex items-center gap-1.5 font-semibold">
                        <Building className="w-3.5 h-3.5 text-slate-400" />
                        {data.gedung_nama}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px] mb-0.5 font-medium">Lantai</span>
                      <p className="text-slate-800 flex items-center gap-1.5 font-semibold">
                        <Layers className="w-3.5 h-3.5 text-slate-400" />
                        Lantai {data.ruangan_lantai}
                      </p>
                    </div>
                  </div>

                  {data.ruangan_fasilitas && (
                    <div className="pt-2 border-t border-slate-100">
                      <span className="text-slate-500 block text-[11px] mb-1 font-medium">
                        Fasilitas Bawaan Ruangan
                      </span>
                      <p className="text-slate-700 text-[11px] leading-relaxed bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                        {data.ruangan_fasilitas}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Box Wali Kelas & Siswa */}
              <div className="p-4.5 rounded-2xl bg-white border border-slate-200 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <User className="w-4 h-4 text-emerald-600" />
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Wali Kelas & Siswa
                    </h4>
                  </div>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Penanggung Jawab
                  </span>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[11px] mb-0.5 font-medium">Nama Wali Kelas</span>
                    <p className="font-bold text-slate-800 text-sm flex items-center gap-2">
                      {data.wali_kelas_nama || data.wali_kelas_user_nama || 'Belum Ditetapkan'}
                    </p>
                    {data.wali_kelas_nip && (
                      <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                        NIP. {data.wali_kelas_nip}
                      </p>
                    )}
                  </div>

                  {(data.wali_kelas_phone || data.wali_kelas_email) && (
                    <div className="flex flex-wrap gap-3 pt-1">
                      {data.wali_kelas_phone && (
                        <a
                          href={`https://wa.me/${data.wali_kelas_phone.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-emerald-700 font-medium hover:text-emerald-800 flex items-center gap-1.5 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200"
                        >
                          <Phone className="w-3 h-3 text-emerald-600" />
                          {data.wali_kelas_phone}
                        </a>
                      )}
                      {data.wali_kelas_email && (
                        <span className="text-[11px] text-slate-600 flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                          <Mail className="w-3 h-3 text-slate-400" />
                          {data.wali_kelas_email}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Kapasitas bar */}
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        Distribusi Siswa:
                      </span>
                      <span
                        className={`font-bold ${
                          isOverCapacity ? 'text-amber-600' : 'text-slate-800'
                        }`}
                      >
                        {siswa} / {kapasitas} Kursi ({occupancyRatio}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isOverCapacity
                            ? 'bg-amber-500'
                            : occupancyRatio > 90
                            ? 'bg-emerald-500'
                            : 'bg-blue-500'
                        }`}
                        style={{ width: `${Math.min(occupancyRatio, 100)}%` }}
                      />
                    </div>
                    {isOverCapacity && (
                      <p className="text-[11px] text-amber-600 font-medium flex items-center gap-1 pt-0.5">
                        <AlertTriangle className="w-3 h-3" />
                        Jumlah siswa melebihi kapasitas standar meja/kursi ruangan ({kapasitas}).
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Program Keahlian Description */}
            {data.jurusan_deskripsi && (
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
                <h5 className="text-xs font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  Profil Konsentrasi Keahlian: {data.jurusan_nama}
                </h5>
                <p className="text-xs text-slate-600 leading-relaxed">{data.jurusan_deskripsi}</p>
              </div>
            )}

            {/* Keterangan Kelas */}
            {data.keterangan && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-start gap-2.5">
                <FileText className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900 block mb-0.5 font-bold">Catatan Khusus:</strong>
                  <span>{data.keterangan}</span>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Tab Daftar Inventaris KIR */
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
              <div>
                <h4 className="text-xs font-bold text-slate-800">
                  Kartu Inventaris Ruangan ({data.ruangan_nama})
                </h4>
                <p className="text-[11px] text-slate-500">
                  Daftar sarana dan prasarana yang tercatat berada di ruangan kelas ini
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <span className="text-[11px] text-slate-500 block">Total Aset Tercatat</span>
                  <span className="text-xs font-bold text-emerald-600">
                    {data.ruangan_aset?.length || 0} Unit Barang
                  </span>
                </div>
              </div>
            </div>

            {data.ruangan_aset && data.ruangan_aset.length > 0 ? (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold">
                      <th className="py-2.5 px-3">Kode Aset</th>
                      <th className="py-2.5 px-3">Nama Barang</th>
                      <th className="py-2.5 px-3">Kategori</th>
                      <th className="py-2.5 px-3 text-center">Kondisi</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {data.ruangan_aset.map((ast: any) => (
                      <tr key={ast.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-3 font-mono text-emerald-700 font-bold text-[11px]">
                          {ast.kode_barang}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-slate-900 block">
                            {ast.nama_barang}
                          </span>
                          {ast.merk && (
                            <span className="text-[11px] text-slate-500">Merk: {ast.merk}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                          {ast.kategori_nama || '-'}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {ast.kondisi === 'B' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Baik (B)
                            </span>
                          ) : ast.kondisi === 'KB' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              Kurang Baik
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              Rusak Berat
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center text-[11px] text-slate-600 font-medium">
                          {ast.status_operasional || 'Tersedia'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 space-y-2 shadow-xs">
                <Package className="w-8 h-8 mx-auto text-slate-400" />
                <p className="text-xs">Belum ada barang inventaris yang terdaftar di ruangan ini.</p>
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            onClick={onClose}
            type="button"
            className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer border border-slate-200"
          >
            Tutup
          </button>
        </div>
      </div>
    </Modal>
  );
};
