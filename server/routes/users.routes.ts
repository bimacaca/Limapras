import express from 'express';
import bcrypt from 'bcryptjs';
import { query, queryOne, execute, runTransaction } from '../db/database.js';
import { authenticateToken, requirePermission, AuthenticatedRequest } from '../auth/auth.js';
import { logAudit } from '../services/audit.service.js';
import { softDeleteRecord } from '../services/soft-delete.service.js';

const router = express.Router();

// GET /api/users
router.get('/', authenticateToken, requirePermission('user.manage'), (req, res) => {
  try {
    const users = query(`
      SELECT u.id, u.username, u.email, u.full_name, u.nip_nis, u.role_id,
             r.name as role_name, r.display_name as role_display_name,
             u.phone, u.department, u.status, u.violation_score, u.compliance_status,
             u.created_at, u.updated_at
      FROM users u
      JOIN roles r ON u.role_id = r.id
      ORDER BY u.created_at ASC
    `);

    res.json({ data: users });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil data pengguna.' });
  }
});

// POST /api/users (Create User)
router.post('/', authenticateToken, requirePermission('user.manage'), async (req: AuthenticatedRequest, res) => {
  try {
    const { username, email, password = 'password123', full_name, nip_nis, role_id, phone, department } = req.body;

    if (!username || !email || !full_name || !role_id) {
      res.status(400).json({ error: 'Username, email, nama lengkap, dan role wajib diisi.' });
      return;
    }

    const existing = queryOne('SELECT id FROM users WHERE username = ? OR email = ?', [username, email]);
    if (existing) {
      res.status(400).json({ error: 'Username atau email sudah digunakan.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const userId = `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    execute(
      `INSERT INTO users (id, username, email, password_hash, full_name, nip_nis, role_id, phone, department, status, compliance_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 'NORMAL')`,
      [userId, username, email, passwordHash, full_name, nip_nis || null, role_id, phone || null, department || null]
    );

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'CREATE',
      module: 'User',
      entity: 'users',
      entityId: userId,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      newValue: { username, email, full_name, role_id },
      status: 'SUCCESS',
      reason: 'Pendaftaran pengguna baru'
    });

    res.status(201).json({ message: 'Pengguna baru berhasil dibuat.', id: userId });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal membuat akun pengguna.' });
  }
});

// PUT /api/users/:id (Update User)
router.put('/:id', authenticateToken, requirePermission('user.manage'), async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { full_name, email, role_id, phone, department, status, compliance_status, violation_score, new_password } = req.body;

    const old = queryOne('SELECT * FROM users WHERE id = ?', [id]);
    if (!old) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }

    runTransaction(() => {
      let updateSql = `
        UPDATE users SET
          full_name = COALESCE(?, full_name),
          email = COALESCE(?, email),
          role_id = COALESCE(?, role_id),
          phone = COALESCE(?, phone),
          department = COALESCE(?, department),
          status = COALESCE(?, status),
          compliance_status = COALESCE(?, compliance_status),
          violation_score = COALESCE(?, violation_score),
          updated_at = CURRENT_TIMESTAMP
      `;
      const params: any[] = [full_name, email, role_id, phone, department, status, compliance_status, violation_score !== undefined ? Number(violation_score) : null];

      if (new_password && new_password.trim().length >= 6) {
        const hash = bcrypt.hashSync(new_password, 10);
        updateSql += `, password_hash = ?`;
        params.push(hash);
      }

      updateSql += ' WHERE id = ?';
      params.push(id);

      execute(updateSql, params);
    });

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'UPDATE',
      module: 'User',
      entity: 'users',
      entityId: id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      oldValue: { status: old.status, role_id: old.role_id, compliance_status: old.compliance_status },
      newValue: { status, role_id, compliance_status, violation_score },
      status: 'SUCCESS',
      reason: 'Pembaruan data pengguna'
    });

    res.json({ message: 'Data pengguna berhasil diperbarui.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memperbarui data pengguna.' });
  }
});

// DELETE /api/users/:id (Deactivate User)
router.delete('/:id', authenticateToken, requirePermission('user.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;

    if (req.user?.id === id) {
      res.status(400).json({ error: 'Anda tidak dapat menghapus akun Anda sendiri saat sedang login.' });
      return;
    }

    const user = queryOne<{ id: string; full_name: string; username: string; status: string }>('SELECT id, full_name, username, status FROM users WHERE id = ?', [id]);
    if (!user) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }

    softDeleteRecord('users', id, `${user.full_name} (@${user.username})`, req.user!.id, req.user!.username, { status: user.status });
    execute("UPDATE users SET status = 'INACTIVE', updated_at = CURRENT_TIMESTAMP WHERE id = ?", [id]);

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'DELETE',
      module: 'User',
      entity: 'users',
      entityId: id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      oldValue: { status: 'ACTIVE' },
      newValue: { status: 'INACTIVE' },
      status: 'SUCCESS',
      reason: 'Penonaktifan akun pengguna'
    });

    res.json({ message: `Pengguna ${user.full_name} (${user.username}) berhasil dinonaktifkan.` });
  } catch (err: any) {
    console.error('Error deleting user:', err);
    res.status(500).json({ error: 'Gagal menonaktifkan pengguna: ' + (err?.message || '') });
  }
});

// GET /api/users/rbac/matrix (Roles & Permissions Matrix)
router.get('/rbac/matrix', authenticateToken, (req, res) => {
  try {
    const roles = query('SELECT * FROM roles ORDER BY name ASC');
    const permissions = query('SELECT * FROM permissions ORDER BY module ASC, code ASC');
    const rolePermissions = query('SELECT role_id, permission_id FROM role_permissions');

    res.json({ roles, permissions, rolePermissions });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil matriks hak akses (RBAC).' });
  }
});

// PUT /api/users/rbac/roles/:roleId/permissions
router.put('/rbac/roles/:roleId/permissions', authenticateToken, requirePermission('user.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const { roleId } = req.params;
    const { permission_ids } = req.body; // array of permission IDs

    if (!Array.isArray(permission_ids)) {
      res.status(400).json({ error: 'permission_ids harus berupa array.' });
      return;
    }

    runTransaction(() => {
      // Clear existing
      execute('DELETE FROM role_permissions WHERE role_id = ?', [roleId]);

      // Insert new
      for (const pid of permission_ids) {
        execute('INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)', [roleId, pid]);
      }
    });

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'UPDATE',
      module: 'User',
      entity: 'role_permissions',
      entityId: roleId,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      newValue: { total_permissions: permission_ids.length },
      status: 'SUCCESS',
      reason: 'Pembaruan matriks hak akses role'
    });

    res.json({ message: 'Matriks izin peran berhasil diperbarui.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memperbarui hak akses role.' });
  }
});

export default router;
