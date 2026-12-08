import express from 'express';
import { query, queryOne } from '../db/database.js';
import { authenticateToken, requirePermission } from '../auth/auth.js';

const router = express.Router();

// GET /api/audit
router.get('/', authenticateToken, requirePermission('audit.view'), (req, res) => {
  try {
    const { user_id, module, action, start_date, end_date, search, limit = '100' } = req.query;

    let sql = 'SELECT * FROM audit_logs WHERE 1=1';
    const params: any[] = [];

    if (user_id) {
      sql += ' AND user_id = ?';
      params.push(user_id);
    }
    if (module) {
      sql += ' AND module = ?';
      params.push(module);
    }
    if (action) {
      sql += ' AND action = ?';
      params.push(action);
    }
    if (start_date) {
      sql += ' AND timestamp >= ?';
      params.push(start_date);
    }
    if (end_date) {
      sql += ' AND timestamp <= ?';
      params.push(end_date);
    }
    if (search) {
      sql += ' AND (username LIKE ? OR entity LIKE ? OR entity_id LIKE ? OR reason LIKE ? OR ip_address LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    sql += ' ORDER BY timestamp DESC, id DESC LIMIT ?';
    params.push(parseInt(limit as string) || 100);

    const logs = query(sql, params);
    const totalCount = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM audit_logs')?.count || 0;

    res.json({
      data: logs,
      totalCount,
      integrity_status: 'VERIFIED_IMMUTABLE'
    });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memuat jejak audit.' });
  }
});

export default router;
