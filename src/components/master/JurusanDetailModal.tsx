import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Jurusan } from '../../types';
import {
  GraduationCap,
  UserCheck,
  Building,
  Users,
  DoorClosed,
  Layers,
  Edit2,
  Trash2,
  ExternalLink,
  BookOpen,
  FileText,
  BadgeAlert,
  Loader2,
  Calendar
} from 'lucide-react';

interface JurusanDetailData extends Jurusan {
  classes?: Array<{
    id: string;
    nama_kelas: string;
    tingkat: string;
    ruangan_id: string;
    ruangan_nama?: string;
    ruangan_kode?: string;
    gedung_nama?: string;
    wali_kelas_nama?: string;
    jumlah_siswa: number;
    tahun_ajaran_nama?: string;
    tahun_ajaran_aktif?: number;
  }>;
}

interface JurusanDetailModalProps {
  jurusan: Jurusan | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit?: (jurusan: Jurusan) => void;
  onDelete?: (jurusan: Jurusan) => void;
  canManage?: boolean;
}

export const JurusanDetailModal: React.FC<JurusanDetailModalProps> = ({
  jurusan,
  isOpen,
  onClose,
  onEdit,
  onDelete,
  canManage = false
}) => {
  const { showToast } = useToast();
  const [detailData, setDetailData] = useState<JurusanDetailData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && jurusan) {
      setDetailData({ ...jurusan, classes: [] });
      loadDetail(jurusan.id);
    } else {
      setDetailData(null);
    }
  }, [isOpen, jurusan?.id]);

  const loadDetail = async (id: string) => {
    try {
      setLoading(true);
      const res = await api.get<{ data: JurusanDetailData }>(`/master/jurusan/${id}`);
      if (res.data) {
        setDetailData(res.data);
      }
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat detail jurusan.', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !jurusan) return null;

  const currentData = detailData || jurusan;
  const classesList = currentData.classes || [];
  const totalSiswaCalc = classesList.reduce((sum, c) => sum + (Number(c.jumlah_siswa) || 0), 0);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={currentData.nama}
      subtitle={`Program Keahlian SMKN 5 Tangerang • Kode: ${currentData.kode}`}
      maxWidth="4xl"
    >
      <div className="space-y-5 text-xs">
        {/* Top Info Banner */}
        <div className="p-4 bg-linear-to-r from-indigo-50/80 via-indigo-50/40 to-slate-50 border border-indigo-100 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-20 h-12 rounded-md bg-indigo-600 text-white font-black text-sm flex items-center justify-center shadow-xs shrink-0 tracking-wide">
              {currentData.singkatan}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-indigo-700 bg-white px-2 py-0.5 rounded-md border border-indigo-200">
                  {currentData.kode}
                </span>
                <span className="text-xs font-bold text-slate-800">
                  {currentData.nama}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                {currentData.deskripsi || 'Belum ada deskripsi profil kompetensi'}
              </p>
            </div>
          </div>

          {canManage && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  onClose();
                  if (onEdit) onEdit(currentData);
                }}
                className="px-3 py-1.5 bg-white hover:bg-indigo-50 text-indigo-600 border border-indigo-200 font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Edit2 className="w-3.5 h-3.5" />
                Edit
              </button>
              <button
                onClick={() => {
                  onClose();
                  if (onDelete) onDelete(currentData);
                }}
                className="px-3 py-1.5 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 font-semibold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus
              </button>
            </div>
          )}
        </div>

        {/* 3 Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Card 1: Kepala Jurusan */}
          <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
              <UserCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase font-bold text-slate-400">Kepala Jurusan (Kajur)</p>
              <h4 className="font-bold text-slate-800 text-xs truncate">
                {currentData.kepala_jurusan_nama || 'Belum Ditentukan'}
              </h4>
              <p className="text-[10px] text-slate-500 truncate">
                {currentData.kepala_jurusan_nip ? `NIP: ${currentData.kepala_jurusan_nip}` : 'Ketua Program Keahlian'}
              </p>
            </div>
          </div>

          {/* Card 2: Total Rombel Kelas */}
          <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
            <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400">Rombel Terdaftar</p>
              <h4 className="font-bold text-slate-800 text-sm">
                {classesList.length > 0 ? classesList.length : (currentData.total_kelas || 0)} Kelas
              </h4>
              <p className="text-[10px] text-slate-500">Tingkat X, XI, dan XII</p>
            </div>
          </div>

          {/* Card 3: Total Siswa */}
          <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
            <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400">Total Siswa Aktif</p>
              <h4 className="font-bold text-slate-800 text-sm">
                {totalSiswaCalc > 0 ? totalSiswaCalc : (currentData.total_siswa || 0)} Siswa
              </h4>
              <p className="text-[10px] text-slate-500">Kapasitas rombel aktif</p>
            </div>
          </div>
        </div>

        {/* Detail Profil & Deskripsi */}
        {currentData.deskripsi && (
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5">
            <h4 className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
              <FileText className="w-3.5 h-3.5 text-indigo-600" />
              Profil & Lingkup Kompetensi Keahlian
            </h4>
            <p className="text-slate-600 leading-relaxed text-xs whitespace-pre-line">
              {currentData.deskripsi}
            </p>
          </div>
        )}

        {/* Daftar Rombel Kelas Terkait */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-slate-800 flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              Daftar Penempatan Ruangan Kelas ({classesList.length})
            </h4>
            <span className="text-[11px] text-slate-500">Tahun Ajaran Aktif & Historis</span>
          </div>

          {loading ? (
            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 flex flex-col items-center justify-center gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
              <p className="text-slate-500">Memuat data rombel kelas...</p>
            </div>
          ) : classesList.length === 0 ? (
            <div className="p-6 text-center bg-slate-50 rounded-2xl border border-slate-200">
              <p className="text-slate-500 font-medium">Belum ada rombel kelas yang terdaftar pada program keahlian ini.</p>
              <p className="text-slate-400 text-[11px] mt-1">Anda dapat menambahkan penempatan kelas melalui menu Penempatan Kelas.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
              {classesList.map(c => (
                <div
                  key={c.id}
                  className="p-3 bg-white rounded-xl border border-slate-200 hover:border-indigo-200 shadow-2xs transition-all flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-black text-xs border border-indigo-200">
                        {c.nama_kelas}
                      </span>
                      <span className="text-[10px] text-slate-400">Tingkat {c.tingkat}</span>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      {c.jumlah_siswa} Siswa
                    </span>
                  </div>

                  <div className="space-y-1 text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg">
                    <div className="flex items-center gap-1.5 font-medium text-slate-700">
                      <DoorClosed className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{c.ruangan_nama || 'Belum diplot ruangan'}</span>
                      {c.gedung_nama && <span className="text-slate-400 text-[10px]">({c.gedung_nama})</span>}
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">Wali Kelas: {c.wali_kelas_nama || 'Belum ditentukan'}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </Modal>
  );
};
