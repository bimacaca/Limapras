import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { User, Role, ComplianceStatus } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { User as UserIcon, Shield, Lock, Phone, Building, AlertTriangle } from 'lucide-react';

interface UserFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  userToEdit?: User | null;
  rolesList: Role[];
}

export const UserFormModal: React.FC<UserFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  userToEdit,
  rolesList,
}) => {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const isEdit = Boolean(userToEdit);

  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [nipNis, setNipNis] = useState('');
  const [roleId, setRoleId] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE' | 'SUSPENDED'>('ACTIVE');
  const [complianceStatus, setComplianceStatus] = useState<ComplianceStatus>('NORMAL');
  const [violationScore, setViolationScore] = useState<number>(0);
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (userToEdit) {
        setUsername(userToEdit.username);
        setFullName(userToEdit.full_name);
        setEmail(userToEdit.email);
        setNipNis(userToEdit.nip_nis || '');
        setRoleId(userToEdit.role_id);
        setPhone(userToEdit.phone || '');
        setDepartment(userToEdit.department || '');
        setStatus(userToEdit.status as any || 'ACTIVE');
        setComplianceStatus(userToEdit.compliance_status || 'NORMAL');
        setViolationScore(userToEdit.violation_score || 0);
        setPassword('');
      } else {
        setUsername('');
        setFullName('');
        setEmail('@smkn5kabtangerangmauk.sch.id');
        setNipNis('');
        setRoleId(rolesList.find(r => r.name === 'GURU')?.id || rolesList[0]?.id || '');
        setPhone('');
        setDepartment('');
        setStatus('ACTIVE');
        setComplianceStatus('NORMAL');
        setViolationScore(0);
        setPassword('password123');
      }
    }
  }, [isOpen, userToEdit, rolesList]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !roleId) {
      showToast('Nama lengkap, email, dan role wajib diisi.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      if (isEdit && userToEdit) {
        await api.put(`/users/${userToEdit.id}`, {
          full_name: fullName.trim(),
          email: email.trim(),
          nip_nis: nipNis.trim() || null,
          role_id: roleId,
          phone: phone.trim() || null,
          department: department.trim() || null,
          status,
          compliance_status: complianceStatus,
          violation_score: Number(violationScore),
          new_password: password.trim() || undefined
        });
        showToast('Data pengguna berhasil diperbarui!', 'success');
      } else {
        await api.post('/users', {
          username: username.trim(),
          full_name: fullName.trim(),
          email: email.trim(),
          nip_nis: nipNis.trim() || null,
          role_id: roleId,
          phone: phone.trim() || null,
          department: department.trim() || null,
          password: password.trim() || 'password123'
        });
        showToast('Pengguna baru berhasil ditambahkan!', 'success');
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan data pengguna.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Ubah Akun Pengguna' : 'Tambah Pengguna Baru'}
      subtitle="Manajemen akun sistem, hak akses RBAC, dan status kepatuhan sarana"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {!isEdit && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Username <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="e.g. pak.budi / admin.sarpras"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono"
              />
            </div>
          )}

          <div className={isEdit ? 'sm:col-span-2' : ''}>
            <label className="block font-semibold text-slate-700 mb-1">
              Nama Lengkap & Gelar <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={e => setFullName(e.target.value)}
              placeholder="Contoh: Budi Santoso, S.Kom"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Email Resmi Sekolah <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="budi@smkn5kabtangerang.sch.id"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">NIP / NUPTK / NIS</label>
            <input
              type="text"
              value={nipNis}
              onChange={e => setNipNis(e.target.value)}
              placeholder="19850715 201101 1 008"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono bg-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Hak Akses / Peran (RBAC) <span className="text-rose-500">*</span>
            </label>
            <select
              value={roleId}
              onChange={e => setRoleId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-semibold text-indigo-700"
            >
              {rolesList.map(r => (
                <option key={r.id} value={r.id}>
                  {r.display_name} ({r.name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Jurusan / Unit Kerja</label>
            <input
              type="text"
              value={department}
              onChange={e => setDepartment(e.target.value)}
              placeholder="Rekayasa Perangkat Lunak / Tata Usaha"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">No. WhatsApp / HP</label>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="0812-3456-7890"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono bg-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {isEdit ? 'Reset Password (Opsional)' : 'Password Awal'}
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder={isEdit ? 'Kosongkan jika tidak diubah' : 'Default: password123'}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
            />
          </div>

          {isEdit && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status Akun</label>
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium"
                >
                  <option value="ACTIVE">AKTIF</option>
                  <option value="INACTIVE">NONAKTIF</option>
                  <option value="SUSPENDED">SUSPENDED (Ditangguhkan)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status Kepatuhan</label>
                <select
                  value={complianceStatus}
                  onChange={e => setComplianceStatus(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium"
                >
                  <option value="NORMAL">NORMAL (Bebas Pinjam)</option>
                  <option value="PERINGATAN">PERINGATAN (Ada Keterlambatan)</option>
                  <option value="DIBATASI">DIBATASI (Perlu Persetujuan Khusus)</option>
                  <option value="DIBLOKIR">DIBLOKIR (Dilarang Meminjam)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Poin Penalti Keterlambatan</label>
                <input
                  type="number"
                  min="0"
                  value={violationScore}
                  onChange={e => setViolationScore(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold text-rose-600 bg-white"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-xs transition-colors disabled:opacity-50"
          >
            {submitting ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Buat Akun Pengguna'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
