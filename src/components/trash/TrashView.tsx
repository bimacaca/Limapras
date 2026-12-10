import React, { useCallback, useEffect, useState } from 'react';
import { Clock3, LoaderCircle, RotateCcw, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

interface DeletedRecord {
  id: string;
  entity: string;
  record_id: string;
  label: string;
  deleted_by_username: string;
  deleted_at: string;
}

const entityLabels: Record<string, string> = {
  barang: 'Barang / Aset',
  users: 'Pengguna',
  ruangan: 'Ruangan',
  kategori_barang: 'Kategori Barang',
  gedung: 'Gedung',
  jurusan: 'Jurusan',
  reservasi_ruangan: 'Reservasi Ruangan',
  penempatan_kelas: 'Penempatan Kelas',
  kelistrikan: 'Kelistrikan',
  wifi_access_points: 'Access Point Wi-Fi',
  kantin_kios: 'Kios Kantin',
  kantin_menu: 'Menu Kantin',
  kantin_inspeksi: 'Inspeksi Kantin',
  kantin_tagihan: 'Tagihan Kantin'
};

export const TrashView: React.FC = () => {
  const { showToast } = useToast();
  const [records, setRecords] = useState<DeletedRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get<{ data: DeletedRecord[] }>('/trash');
      setRecords(response.data || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat data sampah.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const restore = async (record: DeletedRecord) => {
    if (!window.confirm(`Pulihkan "${record.label}"? Data akan kembali muncul pada modul asal.`)) return;
    try {
      setRestoringId(record.id);
      await api.post(`/trash/${record.id}/restore`);
      showToast(`${record.label} berhasil dipulihkan.`, 'success');
      await loadRecords();
    } catch (err: any) {
      showToast(err.message || 'Gagal memulihkan data.', 'error');
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <section className="space-y-6">
      <header className="flex items-start gap-4">
        <div className="rounded-2xl bg-indigo-50 p-3 text-indigo-600">
          <Trash2 className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Sampah & Pemulihan</h1>
          <p className="mt-1 text-sm text-slate-500">
            Data yang dihapus disimpan di sini dan dapat dipulihkan oleh administrator.
          </p>
        </div>
      </header>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
            <LoaderCircle className="h-4 w-4 animate-spin" /> Memuat data...
          </div>
        ) : records.length === 0 ? (
          <div className="flex flex-col items-center p-12 text-center">
            <div className="mb-3 rounded-full bg-slate-100 p-4 text-slate-400">
              <Trash2 className="h-7 w-7" />
            </div>
            <p className="font-semibold text-slate-800">Sampah kosong</p>
            <p className="mt-1 text-sm text-slate-500">Belum ada data yang dihapus.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {records.map(record => (
              <li key={record.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                      {entityLabels[record.entity] || record.entity}
                    </span>
                    <span className="truncate text-sm font-semibold text-slate-900">{record.label}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Clock3 className="h-3.5 w-3.5" />
                      {new Date(`${record.deleted_at.replace(' ', 'T')}Z`).toLocaleString('id-ID')}
                    </span>
                    <span>Dihapus oleh {record.deleted_by_username}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => restore(record)}
                  disabled={restoringId !== null}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {restoringId === record.id
                    ? <LoaderCircle className="h-4 w-4 animate-spin" />
                    : <RotateCcw className="h-4 w-4" />}
                  Pulihkan
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
