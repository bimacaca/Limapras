import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../api/client';
import { User, Role } from '../../types';
import { DataTable, Column } from '../common/DataTable';
import { ComplianceBadge } from '../common/Badge';
import { UserFormModal } from './UserFormModal';
import { ConfirmationModal } from '../common/ConfirmationModal';
import {
  Users,
  Plus,
  Shield,
  Edit2,
  Trash2,
  CheckCircle2,
  Lock,
  Mail,
  Phone
} from 'lucide-react';

export const UsersView: React.FC = () => {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [usersList, setUsersList] = useState<User[]>([]);
  const [rolesList, setRolesList] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<User | null>(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [usersRes, rolesRes] = await Promise.all([
        api.get<{ data: User[] }>('/users'),
        api.get<{ data: Role[] }>('/master/roles')
      ]);

      setUsersList(usersRes.data || []);
      setRolesList(rolesRes.data || []);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat data pengguna.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDelete = async () => {
    if (!userToDelete) return;
    try {
      setDeleting(true);
      await api.delete(`/users/${userToDelete.id}`);
      showToast(`Pengguna ${userToDelete.full_name} berhasil dinonaktifkan.`, 'success');
      setDeleteModalOpen(false);
      setUserToDelete(null);
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Gagal menghapus pengguna.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const columns: Column<User>[] = [
    {
      key: 'full_name',
      header: 'Nama & Identitas',
      sortable: true,
      render: item => (
        <div>
          <div className="font-bold text-xs text-slate-800">{item.full_name}</div>
          <div className="text-[11px] text-slate-500 font-mono">
            @{item.username} {item.nip_nis ? `• ${item.nip_nis}` : ''}
          </div>
        </div>
      )
    },
    {
      key: 'role_name',
      header: 'Role & Wewenang',
      sortable: true,
      render: item => (
        <div>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            {item.role_display_name || item.role_name}
          </span>
          <div className="text-[10px] text-slate-500 mt-0.5">{item.department || 'Guru / Staf'}</div>
        </div>
      )
    },
    {
      key: 'email',
      header: 'Kontak',
      render: item => (
        <div className="text-xs text-slate-700">
          <div>{item.email}</div>
          {item.phone && <div className="text-[10px] text-slate-400 font-mono">{item.phone}</div>}
        </div>
      )
    },
    {
      key: 'compliance_status',
      header: 'Status Kepatuhan',
      sortable: true,
      render: item => (
        <div>
          <ComplianceBadge status={item.compliance_status || 'NORMAL'} size="sm" />
          {item.violation_score > 0 && (
            <div className="text-[10px] text-rose-600 font-bold mt-0.5">
              +{item.violation_score} Poin Penalti
            </div>
          )}
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status Akun',
      sortable: true,
      render: item => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
            item.status === 'ACTIVE'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {item.status}
        </span>
      )
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: item => (
        <div className="flex items-center justify-end gap-1.5" onClick={e => e.stopPropagation()}>
          <button
            title="Edit Pengguna & Hak Akses"
            onClick={() => {
              setUserToEdit(item);
              setFormModalOpen(true);
            }}
            className="p-1.5 rounded-lg hover:bg-amber-50 text-slate-600 hover:text-amber-600 transition-colors"
          >
            <Edit2 className="w-4 h-4" />
          </button>

          {item.id !== currentUser?.id && (
            <button
              title="Hapus / Nonaktifkan Pengguna"
              onClick={() => {
                setUserToDelete(item);
                setDeleteModalOpen(true);
              }}
              className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-600 text-white rounded-xl shadow-xs">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">Manajemen Pengguna & RBAC</h2>
            <p className="text-xs text-slate-500">
              Pengaturan hak akses peran Guru, Operator, Tenaga Teknis TU, Kepala Sekolah, dan Admin
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            setUserToEdit(null);
            setFormModalOpen(true);
          }}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Tambah Pengguna Baru
        </button>
      </div>

      {/* Data Table */}
      <DataTable
        columns={columns}
        data={usersList}
        loading={loading}
        pageSize={10}
        keyExtractor={u => u.id}
        searchPlaceholder="Cari nama, NIP, email, username..."
        onRowClick={item => {
          setUserToEdit(item);
          setFormModalOpen(true);
        }}
      />

      {/* Modals */}
      <UserFormModal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setUserToEdit(null);
        }}
        onSuccess={loadData}
        userToEdit={userToEdit}
        rolesList={rolesList}
      />

      <ConfirmationModal
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setUserToDelete(null);
        }}
        onConfirm={handleDelete}
        title="Hapus / Nonaktifkan Pengguna"
        message={`Apakah Anda yakin ingin menonaktifkan akun "${userToDelete?.full_name}" (@${userToDelete?.username})?`}
        confirmText="Ya, Nonaktifkan"
        confirmVariant="danger"
        loading={deleting}
      />
    </div>
  );
};
