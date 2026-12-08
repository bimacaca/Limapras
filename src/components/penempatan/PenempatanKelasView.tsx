import React, { useState, useEffect, useMemo } from 'react';
import {
  GraduationCap,
  DoorClosed,
  Building,
  User,
  Users,
  Plus,
  Search,
  Calendar,
  Copy,
  Printer,
  RefreshCw,
  CheckCircle2,
  ChevronRight,
  Edit2,
  Trash2,
  Eye,
  ShieldCheck,
  Package,
  Layers
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../api/client';
import { PenempatanKelas, TahunAjaran, Jurusan, Gedung } from '../../types';
import { PenempatanKelasDetailModal } from './PenempatanKelasDetailModal';
import { PenempatanKelasFormModal } from './PenempatanKelasFormModal';
import { TahunAjaranModal } from './TahunAjaranModal';
import { SalinPeriodeModal } from './SalinPeriodeModal';

export const PenempatanKelasView: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const canManage = user?.role_name === 'ADMIN' || user?.role_name === 'OPERATOR';

  // Master Data States
  const [academicYears, setAcademicYears] = useState<TahunAjaran[]>([]);
  const [jurusans, setJurusans] = useState<Jurusan[]>([]);
  const [buildings, setBuildings] = useState<Gedung[]>([]);
  const [placements, setPlacements] = useState<PenempatanKelas[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters State
  const [selectedTahunAjaranId, setSelectedTahunAjaranId] = useState<string>('');
  const [selectedJurusanId, setSelectedJurusanId] = useState<string>('all');
  const [selectedTingkat, setSelectedTingkat] = useState<string>('all');
  const [selectedGedungId, setSelectedGedungId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals State
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedPlacement, setSelectedPlacement] = useState<PenempatanKelas | null>(null);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingPlacement, setEditingPlacement] = useState<PenempatanKelas | null>(null);

  const [taModalOpen, setTaModalOpen] = useState(false);
  const [salinModalOpen, setSalinModalOpen] = useState(false);

  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Load initial data
  useEffect(() => {
    loadInitialData();
  }, []);

  // Fetch placements whenever filters change
  useEffect(() => {
    if (selectedTahunAjaranId) {
      fetchPlacements();
    }
  }, [selectedTahunAjaranId, selectedJurusanId, selectedTingkat, selectedGedungId]);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      const [taRes, jurRes, gdgRes] = await Promise.all([
        api.get<{ data: TahunAjaran[] }>('/penempatan-kelas/tahun-ajaran'),
        api.get<{ data: Jurusan[] }>('/penempatan-kelas/jurusan'),
        api.get<{ data: Gedung[] }>('/master/gedung')
      ]);

      const tas = taRes.data || [];
      setAcademicYears(tas);
      setJurusans(jurRes.data || []);
      setBuildings(gdgRes.data || []);

      const activeTa = tas.find((t) => t.is_aktif === 1) || tas[0];
      if (activeTa) {
        setSelectedTahunAjaranId(activeTa.id);
      }
    } catch (err: any) {
      showToast('Gagal memuat master data penempatan kelas.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchPlacements = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedTahunAjaranId) params.append('tahun_ajaran_id', selectedTahunAjaranId);
      if (selectedJurusanId !== 'all') params.append('jurusan_id', selectedJurusanId);
      if (selectedTingkat !== 'all') params.append('tingkat', selectedTingkat);
      if (selectedGedungId !== 'all') params.append('gedung_id', selectedGedungId);

      const res = await api.get<{ data: PenempatanKelas[] }>(`/penempatan-kelas?${params.toString()}`);
      setPlacements(res.data || []);
    } catch (err: any) {
      showToast('Gagal memuat daftar penempatan kelas.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (p: PenempatanKelas) => {
    if (!window.confirm(`Yakin ingin menghapus penetapan ruangan untuk kelas "${p.nama_kelas}"?`)) {
      return;
    }

    try {
      setDeletingId(p.id);
      await api.delete(`/penempatan-kelas/${p.id}`);
      showToast(`Penempatan kelas "${p.nama_kelas}" berhasil dihapus.`, 'success');
      fetchPlacements();
      refreshAcademicYears();
    } catch (err: any) {
      showToast(err.message || 'Gagal menghapus penempatan kelas.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const refreshAcademicYears = async () => {
    try {
      const taRes = await api.get<{ data: TahunAjaran[] }>('/penempatan-kelas/tahun-ajaran');
      setAcademicYears(taRes.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  // Filtered by Search
  const filteredPlacements = useMemo(() => {
    if (!searchQuery.trim()) return placements;
    const q = searchQuery.toLowerCase();
    return placements.filter(
      (p) =>
        p.nama_kelas.toLowerCase().includes(q) ||
        (p.ruangan_nama && p.ruangan_nama.toLowerCase().includes(q)) ||
        (p.ruangan_kode && p.ruangan_kode.toLowerCase().includes(q)) ||
        (p.gedung_nama && p.gedung_nama.toLowerCase().includes(q)) ||
        (p.wali_kelas_nama && p.wali_kelas_nama.toLowerCase().includes(q)) ||
        (p.wali_kelas_user_nama && p.wali_kelas_user_nama.toLowerCase().includes(q)) ||
        (p.jurusan_singkatan && p.jurusan_singkatan.toLowerCase().includes(q))
    );
  }, [placements, searchQuery]);

  // Quick stats calculation
  const totalClasses = placements.length;
  const totalStudents = placements.reduce((sum, p) => sum + (Number(p.jumlah_siswa) || 0), 0);
  const distinctRooms = new Set(placements.map((p) => p.ruangan_id)).size;
  const currentTaObj = academicYears.find((t) => t.id === selectedTahunAjaranId);

  const getJurusanBadgeColor = (singkatan?: string) => {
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

  const handlePrintRoster = () => {
    const printWin = window.open('', '_blank');
    if (!printWin) {
      showToast('Pop-up terblokir, izinkan pop-up peramban untuk mencetak.', 'warning');
      return;
    }

    const rowsHtml = filteredPlacements
      .map(
        (p, idx) => `
        <tr>
          <td style="border: 1px solid #cbd5e1; padding: 6px; text-align: center;">${idx + 1}</td>
          <td style="border: 1px solid #cbd5e1; padding: 6px; font-weight: bold;">${p.nama_kelas}</td>
          <td style="border: 1px solid #cbd5e1; padding: 6px; text-align: center;">${p.tingkat}</td>
          <td style="border: 1px solid #cbd5e1; padding: 6px;">${p.jurusan_singkatan}</td>
          <td style="border: 1px solid #cbd5e1; padding: 6px;">${p.ruangan_nama} (${p.ruangan_kode})</td>
          <td style="border: 1px solid #cbd5e1; padding: 6px;">${p.gedung_nama} - Lt. ${p.ruangan_lantai}</td>
          <td style="border: 1px solid #cbd5e1; padding: 6px; text-align: center;">${p.jumlah_siswa} Siswa</td>
          <td style="border: 1px solid #cbd5e1; padding: 6px;">${p.wali_kelas_nama || p.wali_kelas_user_nama || '-'}</td>
        </tr>
      `
      )
      .join('');

    printWin.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Rekapitulasi Penempatan Ruangan Kelas - ${currentTaObj?.nama || 'SMKN 5 Tangerang'}</title>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; padding: 25px; color: #0f172a; font-size: 12px; }
          .header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 15px; }
          .header h2 { margin: 0 0 4px; font-size: 16px; text-transform: uppercase; }
          .header p { margin: 0; color: #475569; font-size: 11px; }
          table { width: 100%; border-collapse: collapse; margin-top: 15px; }
          th { background: #f8fafc; border: 1px solid #cbd5e1; padding: 8px; font-size: 11px; text-transform: uppercase; }
          .meta { margin-bottom: 12px; font-size: 12px; }
          @media print { @page { size: landscape; margin: 12mm; } }
        </style>
      </head>
      <body>
        <div class="header">
          <h2>DAFTAR PENEMPATAN RUANGAN KELAS (ROSTER)</h2>
          <p>SMK NEGERI 5 KABUPATEN TANGERANG</p>
        </div>
        <div class="meta">
          <strong>Tahun Ajaran:</strong> ${currentTaObj?.nama || '-'} &nbsp;|&nbsp;
          <strong>Total Kelas:</strong> ${filteredPlacements.length} Rombel &nbsp;|&nbsp;
          <strong>Total Siswa:</strong> ${totalStudents} Orang &nbsp;|&nbsp;
          <strong>Tanggal Cetak:</strong> ${new Date().toLocaleDateString('id-ID')}
        </div>
        <table>
          <thead>
            <tr>
              <th style="width: 30px;">No</th>
              <th>Nama Kelas</th>
              <th style="width: 60px;">Tingkat</th>
              <th style="width: 70px;">Jurusan</th>
              <th>Ruangan Kelas</th>
              <th>Gedung & Lantai</th>
              <th style="width: 80px;">Jml Siswa</th>
              <th>Wali Kelas</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="8" style="text-align: center; padding: 15px;">Tidak ada data penempatan kelas.</td></tr>'}
          </tbody>
        </table>
      </body>
      </html>
    `);

    printWin.document.close();
    setTimeout(() => {
      printWin.focus();
      printWin.print();
    }, 400);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Quick Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Stat 1: Total Rombel */}
        <div className="p-4.5 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] text-slate-500 uppercase tracking-wider block font-semibold">
              Rombel Kelas Terdata
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-slate-900">{totalClasses}</span>
              <span className="text-xs text-emerald-600 font-semibold">Kelas</span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
            <GraduationCap className="w-5 h-5" />
          </div>
        </div>

        {/* Stat 2: Ruangan Digunakan */}
        <div className="p-4.5 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] text-slate-500 uppercase tracking-wider block font-semibold">
              Ruangan Terisi
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-slate-900">{distinctRooms}</span>
              <span className="text-xs text-slate-500 font-medium">Ruang Kelas</span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
            <DoorClosed className="w-5 h-5" />
          </div>
        </div>

        {/* Stat 3: Total Siswa */}
        <div className="p-4.5 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] text-slate-500 uppercase tracking-wider block font-semibold">
              Total Siswa Terdistribusi
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-slate-900">{totalStudents}</span>
              <span className="text-xs text-slate-500 font-medium">Siswa</span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600">
            <Users className="w-5 h-5" />
          </div>
        </div>

        {/* Stat 4: Periode Aktif Switcher Button */}
        <div
          onClick={() => setTaModalOpen(true)}
          className="p-4.5 rounded-2xl bg-white border border-emerald-200 hover:border-emerald-300 hover:shadow-xs transition-all cursor-pointer shadow-xs flex items-center justify-between group"
        >
          <div>
            <span className="text-[11px] text-emerald-700 uppercase tracking-wider block font-semibold flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-emerald-600" />
              Periode Aktif Sekolah
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                {currentTaObj?.nama || 'Pilih TA'}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Control Toolbar */}
      <div className="p-5 bg-white rounded-2xl border border-slate-200/80 space-y-4 shadow-xs">
        {/* Row 1: Academic Year Selector + Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* TA Selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-emerald-600" />
                Tahun Ajaran:
              </span>
              <select
                value={selectedTahunAjaranId}
                onChange={(e) => setSelectedTahunAjaranId(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 font-semibold focus:outline-hidden focus:bg-white focus:border-emerald-500"
              >
                {academicYears.map((ta) => (
                  <option key={ta.id} value={ta.id}>
                    {ta.nama} {ta.is_aktif ? '(Aktif)' : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Read-Only badge for non-admin/operator */}
            {!canManage && (
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Hanya Bisa Melihat (Read-Only)
              </span>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handlePrintRoster}
              className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 text-emerald-600" />
              Cetak Roster
            </button>

            <button
              onClick={() => {
                fetchPlacements();
                refreshAcademicYears();
              }}
              className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs transition-colors cursor-pointer"
              title="Segarkan Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {canManage && (
              <>
                <button
                  onClick={() => setSalinModalOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Copy className="w-4 h-4 text-blue-600" />
                  Salin Antar Periode
                </button>

                <button
                  onClick={() => {
                    setEditingPlacement(null);
                    setFormModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Tetapkan Ruangan Kelas
                </button>
              </>
            )}
          </div>
        </div>

        {/* Row 2: Tabs for Jurusan */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-t border-slate-100 pt-3">
          <button
            onClick={() => setSelectedJurusanId('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              selectedJurusanId === 'all'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Semua Jurusan ({placements.length})
          </button>
          {jurusans.map((j) => {
            const count = placements.filter((p) => p.jurusan_id === j.id).length;
            const isSelected = selectedJurusanId === j.id;
            return (
              <button
                key={j.id}
                onClick={() => setSelectedJurusanId(j.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isSelected
                    ? `${getJurusanBadgeColor(j.singkatan)} border font-bold shadow-xs`
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span>{j.singkatan}</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200/80 text-slate-700">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Row 3: Filters (Tingkat, Gedung, Search) */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            {/* Tingkat */}
            <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200">
              <span className="text-[11px] text-slate-500 px-2 font-medium">Tingkat:</span>
              {(['all', 'X', 'XI', 'XII'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setSelectedTingkat(t)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    selectedTingkat === t
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t === 'all' ? 'Semua' : t}
                </button>
              ))}
            </div>

            {/* Gedung Filter */}
            <select
              value={selectedGedungId}
              onChange={(e) => setSelectedGedungId(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-700 font-medium focus:outline-hidden focus:bg-white focus:border-emerald-500"
            >
              <option value="all">Semua Gedung</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.kode} - {b.nama}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            {/* Search Box */}
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kelas, ruangan, wali..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:bg-white focus:border-emerald-500 font-medium"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area: 2 CARDS PER ROW */}
      <div>
        {loading ? (
          <div className="py-24 text-center text-slate-500 flex flex-col items-center justify-center gap-3 bg-white rounded-2xl border border-slate-200 shadow-xs">
            <div className="w-9 h-9 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-medium">Memuat alokasi penempatan ruangan kelas...</p>
          </div>
        ) : filteredPlacements.length === 0 ? (
          <div className="py-20 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 space-y-3 shadow-xs">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-400">
              <GraduationCap className="w-7 h-7" />
            </div>
            <h4 className="text-sm font-bold text-slate-800">
              Belum Ada Penempatan Ruangan Kelas
            </h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {searchQuery
                ? 'Tidak ditemukan kelas yang cocok dengan kata kunci pencarian.'
                : 'Belum ada rombel kelas yang ditetapkan pada filter atau tahun ajaran ini.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredPlacements.map((p) => {
              const kapasitas = Number(p.ruangan_kapasitas) || 36;
              const siswa = Number(p.jumlah_siswa) || 0;
              const occupancy = Math.round((siswa / kapasitas) * 100);
              const isOver = siswa > kapasitas;

              return (
                <div
                  key={p.id}
                  className="p-5 rounded-2xl bg-white border border-slate-200/90 hover:border-slate-300 hover:shadow-md transition-all shadow-xs space-y-4 flex flex-col justify-between"
                >
                  {/* Card Header: Kelas, Tingkat, Badge Jurusan, & Sarana Aset */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 font-bold text-sm shrink-0 shadow-2xs">
                        {p.tingkat}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-base font-bold text-slate-900">{p.nama_kelas}</h4>
                          <span
                            className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${getJurusanBadgeColor(
                              p.jurusan_singkatan
                            )}`}
                          >
                            {p.jurusan_singkatan}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 font-medium mt-0.5">
                          {p.tahun_ajaran_nama} • Rombel #{p.urutan_rombel || 1}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1.5 shadow-2xs">
                        <Package className="w-3.5 h-3.5 text-indigo-600" />
                        <span>{p.total_aset_ruangan || 0} Sarana Aset</span>
                      </span>
                    </div>
                  </div>

                  {/* Card Body: 2 Columns for Ruangan Kelas & Wali Kelas */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50/80 p-3.5 rounded-xl border border-slate-100">
                    {/* Ruangan Kelas Details */}
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100/70 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0 mt-0.5">
                        <DoorClosed className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">
                          Ruangan Kelas
                        </span>
                        <p className="font-bold text-xs text-slate-900 truncate" title={p.ruangan_nama}>
                          {p.ruangan_nama}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className="text-[11px] text-slate-600 font-medium">
                            {p.gedung_nama} (Lt. {p.ruangan_lantai})
                          </span>
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-white text-emerald-700 border border-slate-200 shadow-2xs">
                            {p.ruangan_kode}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Wali Kelas Details */}
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-blue-100/70 border border-blue-200 flex items-center justify-center text-blue-700 shrink-0 mt-0.5">
                        <User className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">
                          Wali Kelas
                        </span>
                        <p
                          className="font-bold text-xs text-slate-900 truncate"
                          title={p.wali_kelas_nama || p.wali_kelas_user_nama || 'Belum Ditetapkan'}
                        >
                          {p.wali_kelas_nama || p.wali_kelas_user_nama || 'Belum Ditetapkan'}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono mt-0.5 truncate">
                          {p.wali_kelas_nip ? `NIP. ${p.wali_kelas_nip}` : 'Pendidik / Tenaga Pengajar'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Kapasitas & Progress Bar */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 font-medium flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        Siswa / Kapasitas: <strong>{siswa}</strong> dari <strong>{kapasitas}</strong> Kursi
                      </span>
                      <span
                        className={`font-bold text-xs px-2 py-0.5 rounded-md border ${
                          isOver
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : occupancy >= 95
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}
                      >
                        {occupancy}% {isOver ? '⚠️ Lebih' : occupancy >= 100 ? 'Penuh' : 'Terisi'}
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isOver ? 'bg-amber-500' : occupancy >= 95 ? 'bg-emerald-500' : 'bg-blue-500'
                        }`}
                        style={{ width: `${Math.min(occupancy, 100)}%` }}
                      />
                    </div>
                  </div>

                  {/* Card Footer: Action Buttons */}
                  <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
                    <button
                      onClick={() => {
                        setSelectedPlacement(p);
                        setDetailModalOpen(true);
                      }}
                      className="flex-1 py-2 px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                    >
                      <Eye className="w-4 h-4 text-emerald-600" />
                      <span>Detail Ruangan Kelas</span>
                    </button>

                    {canManage && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setEditingPlacement(p);
                            setFormModalOpen(true);
                          }}
                          className="p-2 rounded-xl bg-slate-50 hover:bg-amber-50 text-slate-600 hover:text-amber-700 border border-slate-200 hover:border-amber-200 transition-colors cursor-pointer"
                          title="Ubah Penempatan Ruangan"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(p)}
                          disabled={deletingId === p.id}
                          className="p-2 rounded-xl bg-slate-50 hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer disabled:opacity-50"
                          title="Hapus Penempatan Ruangan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modals */}
      <PenempatanKelasDetailModal
        isOpen={detailModalOpen}
        onClose={() => {
          setDetailModalOpen(false);
          setSelectedPlacement(null);
        }}
        placement={selectedPlacement}
        canManage={canManage}
        onEdit={(p) => {
          setDetailModalOpen(false);
          setEditingPlacement(p);
          setFormModalOpen(true);
        }}
      />

      <PenempatanKelasFormModal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingPlacement(null);
        }}
        onSuccess={() => {
          fetchPlacements();
          refreshAcademicYears();
        }}
        editData={editingPlacement}
        academicYears={academicYears}
        jurusans={jurusans}
        selectedTahunAjaranId={selectedTahunAjaranId}
      />

      <TahunAjaranModal
        isOpen={taModalOpen}
        onClose={() => setTaModalOpen(false)}
        academicYears={academicYears}
        onRefresh={() => {
          refreshAcademicYears();
          fetchPlacements();
        }}
        canManage={canManage}
      />

      <SalinPeriodeModal
        isOpen={salinModalOpen}
        onClose={() => setSalinModalOpen(false)}
        academicYears={academicYears}
        currentTahunAjaranId={selectedTahunAjaranId}
        onSuccess={() => {
          fetchPlacements();
          refreshAcademicYears();
        }}
      />
    </div>
  );
};
