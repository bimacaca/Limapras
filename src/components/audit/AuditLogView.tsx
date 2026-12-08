import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../api/client';
import { AuditLog } from '../../types';
import { DataTable, Column } from '../common/DataTable';
import { Modal } from '../common/Modal';
import {
  Shield,
  FileCheck,
  Filter,
  Eye,
  FileSpreadsheet,
  Clock,
  User,
  Lock
} from 'lucide-react';
import * as XLSX from 'xlsx';

export const AuditLogView: React.FC = () => {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedModule, setSelectedModule] = useState('');
  const [selectedAction, setSelectedAction] = useState('');

  // Inspector Modal
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const loadLogs = async () => {
    try {
      setLoading(true);
      const res = await api.get<{ data: AuditLog[]; totalCount: number }>('/audit', {
        module: selectedModule,
        action: selectedAction,
        limit: 150
      });
      setLogs(res.data || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat jejak audit.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [selectedModule, selectedAction]);

  const exportExcel = () => {
    if (logs.length === 0) return;
    const rows = logs.map((l, i) => ({
      No: i + 1,
      Timestamp: l.timestamp,
      Username: l.username,
      'User ID': l.user_id,
      Modul: l.module,
      Aksi: l.action,
      Entitas: l.entity,
      'ID Entitas': l.entity_id,
      Keterangan: l.reason || '-',
      'IP Address': l.ip_address || '-'
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Audit Trail');
    XLSX.writeFile(wb, `Audit_Trail_SMKN5_${new Date().toISOString().split('T')[0]}.xlsx`);
    showToast('Jejak audit berhasil diekspor!', 'success');
  };

  const columns: Column<AuditLog>[] = [
    {
      key: 'timestamp',
      header: 'Waktu & Tanggal',
      sortable: true,
      render: item => (
        <div className="font-mono text-xs text-slate-700">
          <div className="font-semibold">{item.timestamp?.split(' ')[0]}</div>
          <div className="text-[10px] text-slate-400">{item.timestamp?.split(' ')[1]}</div>
        </div>
      )
    },
    {
      key: 'username',
      header: 'Pengguna / Aktor',
      sortable: true,
      render: item => (
        <div>
          <div className="font-bold text-xs text-slate-800">{item.username}</div>
          <div className="text-[10px] text-slate-400 font-mono">IP: {item.ip_address || '127.0.0.1'}</div>
        </div>
      )
    },
    {
      key: 'action',
      header: 'Aksi & Modul',
      sortable: true,
      render: item => (
        <div>
          <span
            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
              item.action.includes('CREATE') || item.action.includes('APPROVE')
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : item.action.includes('DELETE') || item.action.includes('REJECT')
                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
            }`}
          >
            {item.action}
          </span>
          <div className="text-[10px] text-slate-500 font-mono mt-0.5 font-semibold">
            Modul: {item.module}
          </div>
        </div>
      )
    },
    {
      key: 'entity',
      header: 'Objek / Target Aset',
      render: item => (
        <div>
          <div className="text-xs font-semibold text-slate-700">{item.entity}</div>
          <div className="text-[10px] text-indigo-700 font-mono">{item.entity_id}</div>
        </div>
      )
    },
    {
      key: 'reason',
      header: 'Keterangan & Catatan',
      render: item => (
        <div className="text-xs text-slate-600 max-w-xs truncate">{item.reason || '-'}</div>
      )
    },
    {
      key: 'actions',
      header: 'Detail',
      align: 'right',
      render: item => (
        <button
          onClick={e => {
            e.stopPropagation();
            setSelectedLog(item);
            setInspectorOpen(true);
          }}
          className="p-1.5 rounded-lg hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 transition-colors"
          title="Lihat Perubahan Data (Diff JSON)"
        >
          <Eye className="w-4 h-4" />
        </button>
      )
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-slate-900 text-white rounded-xl shadow-xs">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-800">Jejak Audit & Log Aktivitas Sistem</h2>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                <Lock className="w-2.5 h-2.5 mr-1" />
                Immutable Log
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Pencatatan transparan seluruh mutasi aset, persetujuan peminjaman, perbaikan, dan aktivitas pengguna
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportExcel}
            className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-xl border border-emerald-200 shadow-xs transition-colors flex items-center gap-2"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            Ekspor Audit Trail
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Filter Modul</label>
          <select
            value={selectedModule}
            onChange={e => setSelectedModule(e.target.value)}
            className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white"
          >
            <option value="">Semua Modul</option>
            <option value="BARANG">BARANG (Inventaris)</option>
            <option value="PEMINJAMAN">PEMINJAMAN (Sirkulasi)</option>
            <option value="RUANGAN">RUANGAN & RESERVASI</option>
            <option value="MAINTENANCE">MAINTENANCE (Pemeliharaan)</option>
            <option value="PENGADAAN">PENGADAAN</option>
            <option value="USER">PENGGUNA & AUTH</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Filter Aksi</label>
          <select
            value={selectedAction}
            onChange={e => setSelectedAction(e.target.value)}
            className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white"
          >
            <option value="">Semua Aksi</option>
            <option value="CREATE">CREATE (Tambah Baru)</option>
            <option value="UPDATE">UPDATE (Edit Data)</option>
            <option value="DELETE">DELETE (Hapus)</option>
            <option value="MUTASI_LOKASI">MUTASI LOKASI</option>
            <option value="APPROVE">APPROVE (Persetujuan)</option>
            <option value="RETURN">RETURN (Pengembalian)</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <DataTable
        columns={columns}
        data={logs}
        loading={loading}
        pageSize={15}
        keyExtractor={l => l.id}
        searchPlaceholder="Cari username, entitas, ID aset, atau keterangan..."
        onRowClick={item => {
          setSelectedLog(item);
          setInspectorOpen(true);
        }}
      />

      {/* Audit Log Inspector Modal */}
      <Modal
        isOpen={inspectorOpen}
        onClose={() => {
          setInspectorOpen(false);
          setSelectedLog(null);
        }}
        title="Rincian Log Audit & Perubahan Data"
        subtitle={selectedLog ? `ID Log: #${selectedLog.id} • Waktu: ${selectedLog.timestamp}` : ''}
        maxWidth="4xl"
      >
        {selectedLog && (
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-2 gap-2">
              <div>
                <span className="text-slate-400 block">Pelaku Aksi (User):</span>
                <span className="font-bold text-slate-800">{selectedLog.username}</span>
              </div>
              <div>
                <span className="text-slate-400 block">IP Address:</span>
                <span className="font-mono text-slate-700">{selectedLog.ip_address || '127.0.0.1'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Modul & Aksi:</span>
                <span className="font-semibold text-indigo-700">{selectedLog.module} &bull; {selectedLog.action}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Objek Entitas:</span>
                <span className="font-mono text-slate-800">{selectedLog.entity} ({selectedLog.entity_id})</span>
              </div>
            </div>

            {selectedLog.reason && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Catatan / Alasan:</label>
                <div className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-800">
                  {selectedLog.reason}
                </div>
              </div>
            )}

            {/* Old / New Values JSON diff view */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Nilai Sebelumnya (Old Value):</label>
                <pre className="p-3 bg-slate-900 text-slate-200 font-mono text-[11px] rounded-xl overflow-x-auto max-h-48">
                  {selectedLog.old_value
                    ? JSON.stringify(JSON.parse(selectedLog.old_value), null, 2)
                    : '(Kosong / Data Baru)'}
                </pre>
              </div>

              <div>
                <label className="block font-semibold text-emerald-700 mb-1">Nilai Baru (New Value):</label>
                <pre className="p-3 bg-slate-900 text-emerald-400 font-mono text-[11px] rounded-xl overflow-x-auto max-h-48">
                  {selectedLog.new_value
                    ? JSON.stringify(JSON.parse(selectedLog.new_value), null, 2)
                    : '(Dihapus / Tidak Berubah)'}
                </pre>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setInspectorOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
