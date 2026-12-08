import express from 'express';
import bcrypt from 'bcryptjs';
import { query, queryOne, execute } from '../db/database.js';
import { generateToken, authenticateToken, getUserPermissions, AuthenticatedRequest } from '../auth/auth.js';
import { logAudit } from '../services/audit.service.js';
import { processOverdueLoans } from '../services/overdue.service.js';

const router = express.Router();

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      res.status(400).json({ error: 'Username/email dan password wajib diisi.' });
      return;
    }

    const user = queryOne<{
      id: string;
      username: string;
      email: string;
      password_hash: string;
      full_name: string;
      role_id: string;
      role_name: string;
      role_display_name: string;
      department?: string;
      status: string;
      violation_score: number;
      compliance_status: string;
    }>(
      `SELECT u.id, u.username, u.email, u.password_hash, u.full_name, u.role_id,
              r.name as role_name, r.display_name as role_display_name,
              u.department, u.status, u.violation_score, u.compliance_status
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.username = ? OR u.email = ?`,
      [username, username]
    );

    if (!user) {
      res.status(401).json({ error: 'Username atau password yang Anda masukkan salah.' });
      return;
    }

    if (user.status !== 'ACTIVE') {
      res.status(403).json({ error: 'Akun Anda tidak aktif atau dibekukan. Silakan hubungi Administrator.' });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      logAudit({
        userId: user.id,
        username: user.username,
        role: user.role_name,
        action: 'LOGIN',
        module: 'Autentikasi',
        entity: 'users',
        entityId: user.id,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        status: 'FAILED',
        reason: 'Percobaan login dengan password salah'
      });
      res.status(401).json({ error: 'Username atau password yang Anda masukkan salah.' });
      return;
    }

    const permissions = getUserPermissions(user.role_id);

    const userPayload = {
      id: user.id,
      username: user.username,
      email: user.email,
      full_name: user.full_name,
      role_id: user.role_id,
      role_name: user.role_name,
      role_display_name: user.role_display_name,
      department: user.department,
      compliance_status: user.compliance_status,
      violation_score: user.violation_score,
      permissions
    };

    const token = generateToken(userPayload);

    logAudit({
      userId: user.id,
      username: user.username,
      role: user.role_name,
      action: 'LOGIN',
      module: 'Autentikasi',
      entity: 'users',
      entityId: user.id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'SUCCESS',
      reason: 'Login berhasil'
    });

    res.json({
      message: 'Login berhasil.',
      token,
      user: userPayload
    });
  } catch (err: any) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan sistem saat proses login.' });
  }
});

// GET /api/auth/me
router.get('/me', authenticateToken, async (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: 'Tidak terotentikasi' });
    return;
  }

  // Check overdue items to ensure compliance and unread count are fresh
  await processOverdueLoans();

  const unreadCount = queryOne<{ count: number }>(
    'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0',
    [req.user.id]
  );

  const freshUser = queryOne<{
    id: string;
    username: string;
    email: string;
    full_name: string;
    role_id: string;
    role_name: string;
    role_display_name: string;
    department?: string;
    compliance_status: string;
    violation_score: number;
  }>(
    `SELECT u.id, u.username, u.email, u.full_name, u.role_id,
            r.name as role_name, r.display_name as role_display_name,
            u.department, u.compliance_status, u.violation_score
     FROM users u
     JOIN roles r ON u.role_id = r.id
     WHERE u.id = ?`,
    [req.user.id]
  );

  if (!freshUser) {
    res.status(404).json({ error: 'Pengguna tidak ditemukan' });
    return;
  }

  const permissions = getUserPermissions(freshUser.role_id);

  res.json({
    user: {
      ...freshUser,
      permissions
    },
    unreadNotifications: unreadCount?.count || 0
  });
});

// POST /api/auth/logout
router.post('/logout', authenticateToken, (req: AuthenticatedRequest, res) => {
  if (req.user) {
    logAudit({
      userId: req.user.id,
      username: req.user.username,
      role: req.user.role_name,
      action: 'LOGOUT',
      module: 'Autentikasi',
      entity: 'users',
      entityId: req.user.id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'SUCCESS',
      reason: 'Pengguna logout'
    });
  }
  res.json({ message: 'Logout berhasil.' });
});

// PUT /api/auth/change-password
router.put('/change-password', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword || newPassword.length < 6) {
      res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
      return;
    }

    const user = queryOne<{ id: string; password_hash: string }>(
      'SELECT id, password_hash FROM users WHERE id = ?',
      [req.user!.id]
    );

    if (!user) {
      res.status(404).json({ error: 'User tidak ditemukan' });
      return;
    }

    const isMatch = await bcrypt.compare(oldPassword, user.password_hash);
    if (!isMatch) {
      res.status(400).json({ error: 'Password lama tidak sesuai.' });
      return;
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    execute('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newHash, req.user!.id]);

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'UPDATE',
      module: 'Autentikasi',
      entity: 'users',
      entityId: req.user!.id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'SUCCESS',
      reason: 'Ubah password'
    });

    res.json({ message: 'Password berhasil diperbarui.' });
  } catch (err) {
    res.status(500).json({ error: 'Gagal mengubah password.' });
  }
});

export default router;
