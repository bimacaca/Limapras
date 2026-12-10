import express from 'express';
import { query, queryOne, execute, runTransaction } from '../db/database.js';
import { authenticateToken, requirePermission, requireAnyRole, AuthenticatedRequest } from '../auth/auth.js';
import { logAudit } from '../services/audit.service.js';
import { createNotification, notifyUsersByRole } from '../services/notification.service.js';
import { broadcastRuanganChange, broadcastReservasiChange } from '../realtime.js';
import { softDeleteRecord } from '../services/soft-delete.service.js';
import { processReservationStatuses } from '../services/reservation-status.service.js';

const router = express.Router();

// Role restriction: Only GURU, KEPALA_SEKOLAH, WAKIL_KEPALA_SEKOLAH, TENAGA_TEKNIS_TU, ADMIN, and OPERATOR
const ALLOWED_ROOM_ROLES = [
  'ADMIN',
  'OPERATOR',
  'GURU',
  'KEPALA_SEKOLAH',
  'WAKIL_KEPALA_SEKOLAH',
  'TENAGA_TEKNIS_TU'
];

router.use(authenticateToken);
router.use(requireAnyRole(ALLOWED_ROOM_ROLES));

// GET /api/ruangan
router.get('/', (req, res) => {
  try {
    const { gedung_id, search, status } = req.query;

    let sql = `
      SELECT r.*, g.nama as gedung_nama, g.kode as gedung_kode,
             u.full_name as penanggung_jawab_nama, u.phone as penanggung_jawab_phone,
             (SELECT COUNT(*) FROM barang b WHERE b.ruangan_id = r.id AND b.active = 1) as total_aset
      FROM ruangan r
      JOIN gedung g ON r.gedung_id = g.id
      LEFT JOIN users u ON r.penanggung_jawab_id = u.id
      WHERE r.active = 1
    `;
    const params: any[] = [];

    if (gedung_id) {
      sql += ' AND r.gedung_id = ?';
      params.push(gedung_id);
    }
    if (status) {
      sql += ' AND r.status = ?';
      params.push(status);
    }
    if (search) {
      sql += ' AND (r.nama LIKE ? OR r.kode LIKE ? OR g.nama LIKE ? OR r.jenis LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    sql += ' ORDER BY g.kode ASC, r.lantai ASC, r.kode ASC';

    const rooms = query(sql, params);
    res.json({ data: rooms });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil data ruangan.' });
  }
});

// GET /api/ruangan/:id
router.get('/:id', authenticateToken, (req, res) => {
  try {
    processReservationStatuses();
    const { id } = req.params;

    const room = queryOne(
      `SELECT r.*, g.nama as gedung_nama, g.kode as gedung_kode,
              u.full_name as penanggung_jawab_nama, u.email as penanggung_jawab_email, u.phone as penanggung_jawab_phone
       FROM ruangan r
       JOIN gedung g ON r.gedung_id = g.id
       LEFT JOIN users u ON r.penanggung_jawab_id = u.id
       WHERE (r.id = ? OR r.kode = ?) AND r.active = 1`,
      [id, id]
    );

    if (!room) {
      res.status(404).json({ error: 'Data ruangan tidak ditemukan.' });
      return;
    }

    // Aset in room
    const assets = query(
      `SELECT b.id, b.id_barang, b.kode_barang, b.nama_barang, b.merk, b.tipe, b.kondisi, b.status_operasional, b.tahun_perolehan, b.harga_satuan, b.is_borrowable,
              k.nama as kategori_nama
       FROM barang b
       LEFT JOIN kategori_barang k ON b.kategori_id = k.id
       WHERE b.ruangan_id = ? AND b.active = 1
       ORDER BY b.nama_barang ASC`,
      [room.id]
    );

    // Upcoming schedules for this room
    const schedules = query(
      `SELECT res.*, u.full_name as pemohon_nama, u.department as pemohon_unit
       FROM reservasi_ruangan res
       JOIN users u ON res.pemohon_id = u.id
       WHERE res.ruangan_id = ? AND res.status IN ('APPROVED', 'PENDING', 'IN_USE')
       ORDER BY res.tanggal ASC, res.jam_mulai ASC`,
      [room.id]
    );

    res.json({ data: room, assets, schedules });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil rincian ruangan.' });
  }
});

// POST /api/ruangan (Create Room)
router.post('/', authenticateToken, requirePermission('ruangan.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const { kode, nama, jenis, gedung_id, lantai = 1, kapasitas = 30, penanggung_jawab_id, fasilitas, status = 'TERSEDIA', keterangan } = req.body;

    if (!kode || !nama || !jenis || !gedung_id) {
      res.status(400).json({ error: 'Kode ruangan, nama, jenis, dan gedung wajib diisi.' });
      return;
    }

    const existing = queryOne('SELECT id FROM ruangan WHERE kode = ? AND active = 1', [kode]);
    if (existing) {
      res.status(400).json({ error: `Kode ruangan '${kode}' sudah terdaftar.` });
      return;
    }

    const roomId = `rng-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    execute(
      `INSERT INTO ruangan (id, kode, nama, jenis, gedung_id, lantai, kapasitas, penanggung_jawab_id, fasilitas, status, keterangan, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [roomId, kode, nama, jenis, gedung_id, Number(lantai), Number(kapasitas), penanggung_jawab_id || null, fasilitas || null, status, keterangan || null]
    );

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'CREATE',
      module: 'Ruangan',
      entity: 'ruangan',
      entityId: roomId,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      newValue: { kode, nama, jenis, gedung_id },
      status: 'SUCCESS',
      reason: 'Penambahan ruangan baru'
    });

    broadcastRuanganChange('CREATE', { id: roomId, kode, nama, jenis, gedung_id }, `Ruangan baru '${nama}' (${kode}) telah ditambahkan.`);

    res.status(201).json({ message: 'Ruangan berhasil ditambahkan.', id: roomId });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal menambahkan ruangan.' });
  }
});

// PUT /api/ruangan/:id
router.put('/:id', authenticateToken, requirePermission('ruangan.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const old = queryOne('SELECT * FROM ruangan WHERE id = ?', [id]);
    if (!old) {
      res.status(404).json({ error: 'Ruangan tidak ditemukan.' });
      return;
    }

    const { kode, nama, jenis, gedung_id, lantai, kapasitas, penanggung_jawab_id, fasilitas, status, keterangan } = req.body;

    execute(
      `UPDATE ruangan SET
        kode = COALESCE(?, kode),
        nama = COALESCE(?, nama),
        jenis = COALESCE(?, jenis),
        gedung_id = COALESCE(?, gedung_id),
        lantai = COALESCE(?, lantai),
        kapasitas = COALESCE(?, kapasitas),
        penanggung_jawab_id = ?,
        fasilitas = ?,
        status = COALESCE(?, status),
        keterangan = ?
       WHERE id = ?`,
      [kode, nama, jenis, gedung_id, lantai, kapasitas, penanggung_jawab_id || null, fasilitas || null, status, keterangan || null, id]
    );

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'UPDATE',
      module: 'Ruangan',
      entity: 'ruangan',
      entityId: id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      oldValue: old,
      newValue: { kode, nama, jenis, status },
      status: 'SUCCESS',
      reason: 'Pembaruan data ruangan'
    });

    broadcastRuanganChange('UPDATE', { id, kode, nama, jenis, status }, `Data ruangan '${nama || old.nama}' telah diperbarui.`);

    res.json({ message: 'Data ruangan berhasil diperbarui.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memperbarui ruangan.' });
  }
});

// DELETE /api/ruangan/:id (Soft Deactivate or Delete Room)
router.delete('/:id', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;

    const allowedRoles = ['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU'];
    const hasRoleAccess = req.user && allowedRoles.includes(req.user.role_name);
    const hasPerm = req.user?.permissions?.includes('ruangan.manage');

    if (!hasRoleAccess && !hasPerm) {
      res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk menghapus ruangan.' });
      return;
    }

    const old = queryOne<{ id: string; nama: string; kode: string; active: number; status: string }>('SELECT * FROM ruangan WHERE id = ?', [id]);
    if (!old) {
      res.status(404).json({ error: 'Ruangan tidak ditemukan.' });
      return;
    }

    // Check if room has active assets
    const activeAssets = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM barang WHERE ruangan_id = ? AND active = 1', [id]);
    if (activeAssets && activeAssets.count > 0) {
      // Soft-archive by changing status to NONAKTIF
      softDeleteRecord('ruangan', id, `${old.nama} (${old.kode})`, req.user!.id, req.user!.username, {
        active: old.active,
        status: old.status
      });
      execute("UPDATE ruangan SET status = 'NONAKTIF', active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [id]);
      res.json({ message: `Ruangan ${old.nama} dinonaktifkan karena masih terdapat ${activeAssets.count} aset terdaftar di dalamnya.` });
      return;
    }

    softDeleteRecord('ruangan', id, `${old.nama} (${old.kode})`, req.user!.id, req.user!.username, {
      active: old.active,
      status: old.status
    });
    execute('UPDATE ruangan SET active = 0, status = "NONAKTIF" WHERE id = ?', [id]);

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'DELETE',
      module: 'Ruangan',
      entity: 'ruangan',
      entityId: id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      oldValue: old,
      newValue: { active: 0, status: 'NONAKTIF' },
      status: 'SUCCESS',
      reason: 'Penonaktifan data ruangan'
    });

    broadcastRuanganChange('DELETE', { id, kode: old.kode, nama: old.nama }, `Ruangan '${old.nama}' telah dinonaktifkan.`);

    res.json({ message: `Ruangan ${old.nama} berhasil dihapus / dinonaktifkan.` });
  } catch (err: any) {
    console.error('Error deleting ruangan:', err);
    res.status(500).json({ error: 'Gagal menghapus data ruangan: ' + (err?.message || '') });
  }
});

// GET /api/ruangan/reservasi/jadwal & /api/ruangan/reservasi/list (Calendar Schedule Feeder & List)
const getReservasiHandler = (req: express.Request, res: express.Response) => {
  try {
    processReservationStatuses();
    const { ruangan_id, start_date, end_date } = req.query;

    let sql = `
      SELECT res.*, r.nama as ruangan_nama, r.kode as ruangan_kode, g.nama as gedung_nama,
             u.full_name as pemohon_nama, u.department as pemohon_unit, u.phone as pemohon_phone,
             ap.full_name as approver_nama
      FROM reservasi_ruangan res
      JOIN ruangan r ON res.ruangan_id = r.id
      JOIN gedung g ON r.gedung_id = g.id
      JOIN users u ON res.pemohon_id = u.id
      LEFT JOIN users ap ON res.disetujui_oleh = ap.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (ruangan_id) {
      sql += ' AND res.ruangan_id = ?';
      params.push(ruangan_id);
    }
    if (start_date) {
      sql += ' AND res.tanggal >= ?';
      params.push(start_date);
    }
    if (end_date) {
      sql += ' AND res.tanggal <= ?';
      params.push(end_date);
    }

    sql += ' ORDER BY res.tanggal DESC, res.jam_mulai ASC';

    const list = query(sql, params);
    res.json({ data: list });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil data jadwal reservasi ruangan.' });
  }
};

router.get('/reservasi/jadwal', getReservasiHandler);
router.get('/reservasi/list', getReservasiHandler);

// POST /api/ruangan/reservasi/:id/approve & /api/ruangan/reservasi/:id/status
const handleUpdateReservationStatus = (req: AuthenticatedRequest, res: express.Response) => {
  try {
    const { id } = req.params;
    const { status, catatan } = req.body; // 'APPROVED' | 'REJECTED' | 'COMPLETED' | 'CANCELLED'

    const resv = queryOne<{ id: string; nomor_reservasi: string; pemohon_id: string; status: string }>(
      'SELECT * FROM reservasi_ruangan WHERE id = ?',
      [id]
    );

    if (!resv) {
      res.status(404).json({ error: 'Reservasi ruangan tidak ditemukan.' });
      return;
    }

    const targetStatus = status || 'APPROVED';
    const isOwner = resv.pemohon_id === req.user?.id;
    const isOperator = req.user?.role_name === 'ADMIN' || req.user?.role_name === 'OPERATOR' || req.user?.role_name === 'TENAGA_TEKNIS_TU' || req.user?.role_name === 'WAKIL_KEPALA_SEKOLAH';

    if (targetStatus === 'CANCELLED') {
      if (!isOwner && !isOperator) {
        res.status(403).json({ error: 'Anda tidak memiliki hak untuk membatalkan reservasi ini.' });
        return;
      }
    } else if (!isOperator) {
      res.status(403).json({ error: 'Hanya Administrator atau Operator yang dapat mengubah status persetujuan reservasi.' });
      return;
    }

    execute(
      'UPDATE reservasi_ruangan SET status = ?, disetujui_oleh = COALESCE(?, disetujui_oleh), catatan = COALESCE(?, catatan) WHERE id = ?',
      [targetStatus, req.user!.id, catatan || null, id]
    );

    notifyUsersByRole(
      'OPERATOR',
      `Status Reservasi Diperbarui: ${targetStatus}`,
      `Reservasi ${resv.nomor_reservasi} telah diubah menjadi ${targetStatus}.`,
      'ruangan',
      '/ruangan'
    );

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'UPDATE',
      module: 'Ruangan',
      entity: 'reservasi_ruangan',
      entityId: id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      oldValue: { status: resv.status },
      newValue: { status: targetStatus, catatan },
      status: 'SUCCESS',
      reason: `Pembaruan status reservasi menjadi ${targetStatus}`
    });

    broadcastReservasiChange(
      targetStatus === 'APPROVED' ? 'APPROVE' : targetStatus === 'COMPLETED' ? 'COMPLETE' : targetStatus === 'CANCELLED' ? 'CANCEL' : 'STATUS_CHANGE',
      { id, nomor_reservasi: resv.nomor_reservasi, status: targetStatus },
      `Jadwal reservasi ${resv.nomor_reservasi} statusnya telah diubah menjadi ${targetStatus}.`,
      resv.pemohon_id
    );

    res.json({ message: `Status reservasi berhasil diubah menjadi ${targetStatus}.` });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memproses persetujuan reservasi: ' + (err?.message || '') });
  }
};

router.post('/reservasi/:id/approve', authenticateToken, handleUpdateReservationStatus);
router.post('/reservasi/:id/status', authenticateToken, handleUpdateReservationStatus);
router.post('/reservasi/:id/complete', authenticateToken, (req: AuthenticatedRequest, res) => {
  req.body.status = 'COMPLETED';
  handleUpdateReservationStatus(req, res);
});

// DELETE /api/ruangan/reservasi/:id (Delete / remove reservation)
router.delete('/reservasi/:id', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const resv = queryOne<{ id: string; nomor_reservasi: string; pemohon_id: string }>(
      'SELECT * FROM reservasi_ruangan WHERE id = ?',
      [id]
    );

    if (!resv) {
      res.status(404).json({ error: 'Reservasi tidak ditemukan.' });
      return;
    }

    const isOwner = resv.pemohon_id === req.user?.id;
    const isOperator = req.user?.role_name === 'ADMIN' || req.user?.role_name === 'OPERATOR';

    if (!isOwner && !isOperator) {
      res.status(403).json({ error: 'Anda tidak memiliki hak untuk menghapus reservasi ini.' });
      return;
    }

    softDeleteRecord('reservasi_ruangan', id, `Reservasi ${resv.nomor_reservasi}`, req.user!.id, req.user!.username);

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'DELETE',
      module: 'Ruangan',
      entity: 'reservasi_ruangan',
      entityId: id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      oldValue: resv,
      newValue: null,
      status: 'SUCCESS',
      reason: 'Penghapusan reservasi ruangan'
    });

    res.json({ message: `Reservasi ${resv.nomor_reservasi} berhasil dihapus.` });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal menghapus reservasi: ' + (err?.message || '') });
  }
});

// POST /api/ruangan/reservasi (Book Room with STRICT ANTI-COLLISION ENGINE)
router.post('/reservasi', authenticateToken, requirePermission('ruangan.book'), (req: AuthenticatedRequest, res) => {
  try {
    const { ruangan_id, tujuan, tanggal, jam_mulai, jam_selesai, catatan } = req.body;

    if (!ruangan_id || !tujuan || !tanggal || !jam_mulai || !jam_selesai) {
      res.status(400).json({ error: 'Semua kolom reservasi ruangan (ruangan, tujuan, tanggal, jam mulai, jam selesai) wajib diisi.' });
      return;
    }

    if (jam_mulai >= jam_selesai) {
      res.status(400).json({ error: 'Jam selesai harus lebih besar daripada jam mulai.' });
      return;
    }

    const room = queryOne<{ id: string; nama: string; kode: string; status: string }>(
      'SELECT id, nama, kode, status FROM ruangan WHERE id = ? AND active = 1',
      [ruangan_id]
    );

    if (!room) {
      res.status(404).json({ error: 'Ruangan tidak ditemukan.' });
      return;
    }

    if (room.status === 'NONAKTIF' || room.status === 'PEMELIHARAAN') {
      res.status(400).json({ error: `Ruangan ${room.nama} sedang dalam status ${room.status} dan tidak dapat dipesan.` });
      return;
    }

    // STRICT ANTI-BENTROK / ANTI-COLLISION CHECK:
    // Overlapping occurs if: (Existing_Start < New_End) AND (Existing_End > New_Start)
    const conflict = queryOne<{
      id: string;
      nomor_reservasi: string;
      tujuan: string;
      jam_mulai: string;
      jam_selesai: string;
      pemohon_nama: string;
    }>(
      `SELECT res.id, res.nomor_reservasi, res.tujuan, res.jam_mulai, res.jam_selesai, u.full_name as pemohon_nama
       FROM reservasi_ruangan res
       JOIN users u ON res.pemohon_id = u.id
       WHERE res.ruangan_id = ?
         AND res.tanggal = ?
         AND res.status IN ('APPROVED', 'PENDING', 'IN_USE')
         AND (res.jam_mulai < ? AND res.jam_selesai > ?)
       LIMIT 1`,
      [ruangan_id, tanggal, jam_selesai, jam_mulai]
    );

    if (conflict) {
      res.status(409).json({
        error: `Ruangan tidak tersedia pada waktu tersebut karena sedang digunakan untuk: "${conflict.tujuan}" oleh ${conflict.pemohon_nama} (${conflict.jam_mulai} - ${conflict.jam_selesai}).`
      });
      return;
    }

    // Generate Reservation Number
    const year = new Date().getFullYear();
    const lastRes = queryOne<{ nomor_reservasi: string }>(
      "SELECT nomor_reservasi FROM reservasi_ruangan WHERE nomor_reservasi LIKE 'RSV-" + year + "-%' ORDER BY nomor_reservasi DESC LIMIT 1"
    );
    let nextNum = 1;
    if (lastRes && lastRes.nomor_reservasi) {
      const match = lastRes.nomor_reservasi.match(/RSV-\d{4}-(\d+)/);
      if (match) nextNum = parseInt(match[1], 10) + 1;
    }
    const nomorReservasi = `RSV-${year}-${String(nextNum).padStart(3, '0')}`;
    const reservationId = `rsv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    const initStatus = 'APPROVED';

    execute(
      `INSERT INTO reservasi_ruangan (
        id, nomor_reservasi, ruangan_id, pemohon_id, tujuan, tanggal, jam_mulai, jam_selesai, status, disetujui_oleh, catatan
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        reservationId, nomorReservasi, ruangan_id, req.user!.id, tujuan, tanggal, jam_mulai, jam_selesai,
        initStatus, null, catatan || null
      ]
    );
    processReservationStatuses();
    const savedReservation = queryOne<{ status: string }>('SELECT status FROM reservasi_ruangan WHERE id = ?', [reservationId]);

    notifyUsersByRole(
      'OPERATOR',
      'Reservasi Ruangan Dikonfirmasi',
      `${req.user!.full_name} memesan ${room.nama} untuk tanggal ${tanggal} (${jam_mulai} - ${jam_selesai}) kegiatan: ${tujuan}.`,
      'ruangan',
      '/ruangan'
    );

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'CREATE',
      module: 'Ruangan',
      entity: 'reservasi_ruangan',
      entityId: reservationId,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      newValue: { nomorReservasi, ruangan_id, tanggal, jam_mulai, jam_selesai, tujuan, status: savedReservation?.status },
      status: 'SUCCESS',
      reason: 'Reservasi penggunaan ruangan'
    });

    broadcastReservasiChange('CREATE', { id: reservationId, nomor_reservasi: nomorReservasi, ruangan_id, tanggal, jam_mulai, jam_selesai, status: savedReservation?.status }, `Reservasi ruangan ${room.nama} (${tanggal}) langsung terjadwal tanpa menunggu persetujuan.`);

    res.status(201).json({
      message: `Reservasi ruangan berhasil dibuat (${nomorReservasi}) dan langsung terjadwal tanpa persetujuan.`,
      id: reservationId,
      nomor_reservasi: nomorReservasi,
      status: savedReservation?.status
    });
  } catch (err: any) {
    console.error('Error reserving room:', err);
    res.status(500).json({ error: 'Gagal memproses reservasi ruangan.' });
  }
});

// PUT /api/ruangan/reservasi/:id/cancel
router.put('/reservasi/:id/cancel', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const resv = queryOne<{ id: string; pemohon_id: string; nomor_reservasi: string }>('SELECT * FROM reservasi_ruangan WHERE id = ?', [id]);

    if (!resv) {
      res.status(404).json({ error: 'Reservasi tidak ditemukan.' });
      return;
    }

    if (resv.pemohon_id !== req.user!.id && req.user!.role_name !== 'ADMIN' && req.user!.role_name !== 'OPERATOR') {
      res.status(403).json({ error: 'Anda hanya dapat membatalkan reservasi milik Anda sendiri.' });
      return;
    }

    execute("UPDATE reservasi_ruangan SET status = 'CANCELLED' WHERE id = ?", [id]);

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'UPDATE',
      module: 'Ruangan',
      entity: 'reservasi_ruangan',
      entityId: id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      newValue: { status: 'CANCELLED' },
      status: 'SUCCESS',
      reason: 'Pembatalan reservasi ruangan'
    });

    broadcastReservasiChange('CANCEL', { id, nomor_reservasi: resv.nomor_reservasi, status: 'CANCELLED' }, `Reservasi ${resv.nomor_reservasi} telah dibatalkan.`);

    res.json({ message: 'Reservasi ruangan berhasil dibatalkan.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal membatalkan reservasi.' });
  }
});

export default router;
