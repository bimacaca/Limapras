import express from 'express';
import { execute, query } from '../db/database.js';
import { authenticateToken, AuthenticatedRequest, requireAnyRole } from '../auth/auth.js';
import { logAudit } from '../services/audit.service.js';
import { restoreDeletedRecord } from '../services/soft-delete.service.js';

const router = express.Router();
const adminOnly = requireAnyRole(['ADMIN']);

router.get('/', authenticateToken, adminOnly, (_req, res) => {
  try {
    const records = query(`
      SELECT id, entity, record_id, label, deleted_by_username, deleted_at
      FROM deleted_records
      ORDER BY deleted_at DESC
    `);
    res.json({ data: records });
  } catch (err: any) {
    console.error('Error loading deleted records:', err);
    res.status(500).json({ error: 'Gagal memuat data yang dihapus.' });
  }
});

router.post('/:id/restore', authenticateToken, adminOnly, (req: AuthenticatedRequest, res) => {
  try {
    const restored = restoreDeletedRecord(req.params.id);
    if (!restored) {
      res.status(404).json({ error: 'Data tidak ditemukan di sampah atau sudah dipulihkan.' });
      return;
    }

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'UPDATE',
      module: 'Sampah',
      entity: restored.entity,
      entityId: restored.recordId,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'SUCCESS',
      reason: `Memulihkan data: ${restored.label}`
    });

    res.json({ message: `${restored.label} berhasil dipulihkan.` });
  } catch (err: any) {
    console.error('Error restoring deleted record:', err);
    res.status(500).json({ error: 'Gagal memulihkan data.' });
  }
});

export default router;
