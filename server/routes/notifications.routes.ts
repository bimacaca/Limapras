import express from 'express';
import { query, execute } from '../db/database.js';
import { authenticateToken, AuthenticatedRequest } from '../auth/auth.js';
import { processOverdueLoans } from '../services/overdue.service.js';

const router = express.Router();

// GET /api/notifications
router.get('/', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    await processOverdueLoans();

    const list = query(
      `SELECT * FROM notifications 
       WHERE user_id = ? 
       ORDER BY created_at DESC 
       LIMIT 50`,
      [req.user!.id]
    );

    const unreadCount = list.filter((n: any) => n.is_read === 0).length;

    res.json({ data: list, unreadCount });
  } catch (err) {
    res.status(500).json({ error: 'Gagal mengambil notifikasi.' });
  }
});

// PUT /api/notifications/:id/read
router.put('/:id/read', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    execute('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [id, req.user!.id]);
    res.json({ message: 'Notifikasi ditandai telah dibaca.' });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menandai notifikasi.' });
  }
});

// PUT /api/notifications/read-all
router.put('/read-all', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    execute('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user!.id]);
    res.json({ message: 'Semua notifikasi ditandai telah dibaca.' });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menandai seluruh notifikasi.' });
  }
});

export default router;
