import express from 'express';
import { query, queryOne, execute, runTransaction } from '../db/database.js';
import { authenticateToken, requirePermission, requireAnyRole, AuthenticatedRequest } from '../auth/auth.js';
import { logAudit } from '../services/audit.service.js';
import { createNotification, notifyUsersByRole } from '../services/notification.service.js';
import { broadcastPeminjamanChange, broadcastBarangChange } from '../realtime.js';
import { processOverdueLoans } from '../services/overdue.service.js';

const router = express.Router();

// Role restriction: Only GURU, KEPALA_SEKOLAH, WAKIL_KEPALA_SEKOLAH, TENAGA_TEKNIS_TU, ADMIN, and OPERATOR
const ALLOWED_LOAN_ROLES = [
  'ADMIN',
  'OPERATOR',
  'GURU',
  'KEPALA_SEKOLAH',
  'WAKIL_KEPALA_SEKOLAH',
  'TENAGA_TEKNIS_TU'
];

router.use(authenticateToken);
router.use(requireAnyRole(ALLOWED_LOAN_ROLES));

// GET /api/peminjaman
router.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    // Process any loans that have crossed deadline before returning list
    await processOverdueLoans();

    const { status, peminjam_id, search, filter_type } = req.query;

    let sql = `
      SELECT p.*, 
             u.full_name as peminjam_nama, u.nip_nis as peminjam_nip, u.department as peminjam_unit, u.phone as peminjam_phone, u.compliance_status as peminjam_kepatuhan,
             ap.full_name as disetujui_oleh_nama,
             pj.full_name as penanggung_jawab_nama,
             (SELECT COUNT(*) FROM peminjaman_detail pd WHERE pd.peminjaman_id = p.id) as total_barang
      FROM peminjaman p
      JOIN users u ON p.peminjam_id = u.id
      LEFT JOIN users ap ON p.disetujui_oleh = ap.id
      LEFT JOIN users pj ON p.penanggung_jawab_id = pj.id
      WHERE 1=1
    `;

    const params: any[] = [];

    // If GURU or non-operator/admin role, filter by own loans unless user has peminjaman.approve
    if (req.user?.role_name === 'GURU') {
      sql += ' AND p.peminjam_id = ?';
      params.push(req.user.id);
    } else if (peminjam_id) {
      sql += ' AND p.peminjam_id = ?';
      params.push(peminjam_id);
    }

    if (status) {
      sql += ' AND p.status = ?';
      params.push(status);
    }

    if (filter_type === 'active') {
      sql += " AND p.status IN ('BORROWED', 'APPROVED', 'WAITING_APPROVAL', 'OVERDUE')";
    } else if (filter_type === 'overdue') {
      sql += " AND (p.status = 'OVERDUE' OR (p.status = 'BORROWED' AND p.batas_pengembalian < CURRENT_TIMESTAMP))";
    }

    if (search) {
      sql += ` AND (p.nomor_transaksi LIKE ? OR u.full_name LIKE ? OR p.tujuan LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    sql += ' ORDER BY p.tanggal_pengajuan DESC, p.created_at DESC';

    const loans = query(sql, params);

    // Fetch items for each loan
    const loanIds = loans.map((l: any) => l.id);
    let itemsMap: Record<string, any[]> = {};

    if (loanIds.length > 0) {
      // Fetch details in batch
      const placeholders = loanIds.map(() => '?').join(',');
      const details = query(
        `SELECT pd.*, b.id_barang, b.kode_barang, b.nama_barang, b.merk, b.tipe, b.kondisi as kondisi_aset_sekarang, r.nama as ruangan_nama
         FROM peminjaman_detail pd
         JOIN barang b ON pd.barang_id = b.id
         LEFT JOIN ruangan r ON b.ruangan_id = r.id
         WHERE pd.peminjaman_id IN (${placeholders})`,
        loanIds
      );

      for (const d of details) {
        if (!itemsMap[d.peminjaman_id]) itemsMap[d.peminjaman_id] = [];
        itemsMap[d.peminjaman_id].push(d);
      }
    }

    const result = loans.map((l: any) => ({
      ...l,
      items: itemsMap[l.id] || []
    }));

    res.json({ data: result });
  } catch (err: any) {
    console.error('Error fetching peminjaman:', err);
    res.status(500).json({ error: 'Gagal mengambil data peminjaman.' });
  }
});

// POST /api/peminjaman/check-overdue
router.post('/check-overdue', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const result = await processOverdueLoans();
    res.json({
      message: 'Pengecekan keterlambatan peminjaman selesai diproses.',
      processedOverdueCount: result.processedOverdueCount,
      newOverdueNotifiedCount: result.newOverdueNotifiedCount
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memproses keterlambatan: ' + (err?.message || '') });
  }
});

// GET /api/peminjaman/:id
router.get('/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;

    const loan = queryOne(
      `SELECT p.*, 
              u.full_name as peminjam_nama, u.nip_nis as peminjam_nip, u.email as peminjam_email, u.department as peminjam_unit, u.phone as peminjam_phone, u.compliance_status as peminjam_kepatuhan,
              ap.full_name as disetujui_oleh_nama,
              pj.full_name as penanggung_jawab_nama
       FROM peminjaman p
       JOIN users u ON p.peminjam_id = u.id
       LEFT JOIN users ap ON p.disetujui_oleh = ap.id
       LEFT JOIN users pj ON p.penanggung_jawab_id = pj.id
       WHERE p.id = ? OR p.nomor_transaksi = ?`,
      [id, id]
    );

    if (!loan) {
      res.status(404).json({ error: 'Transaksi peminjaman tidak ditemukan.' });
      return;
    }

    const items = query(
      `SELECT pd.*, b.id_barang, b.kode_barang, b.nama_barang, b.merk, b.tipe, b.kondisi as kondisi_aset_sekarang, b.status_operasional as status_operasional_sekarang, r.nama as ruangan_nama
       FROM peminjaman_detail pd
       JOIN barang b ON pd.barang_id = b.id
       LEFT JOIN ruangan r ON b.ruangan_id = r.id
       WHERE pd.peminjaman_id = ?`,
      [loan.id]
    );

    const extensions = query(
      `SELECT ext.*, u.full_name as pemohon_nama, ap.full_name as approver_nama
       FROM perpanjangan_peminjaman ext
       JOIN users u ON ext.pemohon_id = u.id
       LEFT JOIN users ap ON ext.disetujui_oleh = ap.id
       WHERE ext.peminjaman_id = ?
       ORDER BY ext.created_at DESC`,
      [loan.id]
    );

    const returnRecord = queryOne(
      `SELECT ret.*, u.full_name as penerima_nama
       FROM pengembalian ret
       JOIN users u ON ret.petugas_penerima_id = u.id
       WHERE ret.peminjaman_id = ?`,
      [loan.id]
    );

    let returnDetails: any[] = [];
    if (returnRecord) {
      returnDetails = query(
        `SELECT rd.*, b.id_barang, b.nama_barang
         FROM pengembalian_detail rd
         JOIN barang b ON rd.barang_id = b.id
         WHERE rd.pengembalian_id = ?`,
        [returnRecord.id]
      );
    }

    res.json({
      data: loan,
      items,
      extensions,
      returnRecord: returnRecord ? { ...returnRecord, details: returnDetails } : null
    });
  } catch (err: any) {
    console.error('Error fetching detail peminjaman:', err);
    res.status(500).json({ error: 'Gagal mengambil detail peminjaman.' });
  }
});

// POST /api/peminjaman (Create Multi-Item Loan Request)
router.post('/', authenticateToken, requirePermission('peminjaman.create'), (req: AuthenticatedRequest, res) => {
  try {
    const {
      tujuan,
      tanggal_mulai,
      batas_pengembalian,
      items, // Array of barang IDs or object array [{ barang_id: ... }]
      catatan,
      peminjam_id: requestedPeminjamId
    } = req.body;

    let peminjam_id = req.user!.id;
    const allowedRoles = ['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU', 'WAKIL_KEPALA_SEKOLAH'];
    if (requestedPeminjamId && req.user && allowedRoles.includes(req.user.role_name)) {
      peminjam_id = requestedPeminjamId;
    }

    if (!tujuan || !tanggal_mulai || !batas_pengembalian || !items) {
      res.status(400).json({ error: 'Data pengajuan peminjaman tidak lengkap (tujuan, tanggal mulai, batas pengembalian, dan daftar barang wajib diisi).' });
      return;
    }

    const rawItems = Array.isArray(items) ? items : [items];
    const itemIds: string[] = rawItems.map((it: any) => {
      if (typeof it === 'string') return it.trim();
      if (it && typeof it === 'object') return (it.barang_id || it.id || '').toString().trim();
      return '';
    }).filter(Boolean);

    if (itemIds.length === 0) {
      res.status(400).json({ error: 'Pilih minimal 1 barang untuk dipinjam.' });
      return;
    }

    // 1. Check borrower compliance status
    const borrower = queryOne<{ compliance_status: string; status: string; full_name: string }>(
      'SELECT compliance_status, status, full_name FROM users WHERE id = ?',
      [peminjam_id]
    );

    if (!borrower || borrower.status !== 'ACTIVE') {
      res.status(403).json({ error: 'Akun peminjam tidak aktif.' });
      return;
    }

    if (borrower.compliance_status === 'DIBATASI') {
      res.status(403).json({
        error: 'Pengajuan peminjaman ditolak. Akun Anda saat ini berstatus DIBATASI karena riwayat pelanggaran atau keterlambatan aset sebelumnya. Silakan hubungi Operator Sarpras.'
      });
      return;
    }

    // 2. Validate availability and borrowability for all requested items
    const availableItems: any[] = [];
    for (const itemId of itemIds) {
      const item = queryOne<{
        id: string;
        id_barang: string;
        nama_barang: string;
        active: number;
        is_borrowable: number;
        status_operasional: string;
        kondisi: string;
      }>(
        'SELECT id, id_barang, nama_barang, active, is_borrowable, status_operasional, kondisi FROM barang WHERE id = ?',
        [itemId]
      );

      if (!item || item.active !== 1) {
        res.status(400).json({ error: `Barang dengan ID ${itemId} tidak ditemukan atau telah dinonaktifkan.` });
        return;
      }

      if (item.is_borrowable !== 1) {
        res.status(400).json({ error: `Barang '${item.nama_barang}' (${item.id_barang}) dikonfigurasi TIDAK BOLEH DIPINJAM keluar ruangan.` });
        return;
      }

      if (item.kondisi === 'RB') {
        res.status(400).json({ error: `Barang '${item.nama_barang}' (${item.id_barang}) dalam kondisi RUSAK BERAT dan tidak boleh dipinjam.` });
        return;
      }

      if (item.status_operasional !== 'Tersedia') {
        res.status(400).json({ error: `Barang '${item.nama_barang}' (${item.id_barang}) saat ini TIDAK TERSEDIA (Status: ${item.status_operasional}).` });
        return;
      }

      availableItems.push(item);
    }

    // 3. Generate Loan Transaction Number
    const year = new Date().getFullYear();
    const lastLoan = queryOne<{ nomor_transaksi: string }>(
      "SELECT nomor_transaksi FROM peminjaman WHERE nomor_transaksi LIKE 'PJ-" + year + "-%' ORDER BY nomor_transaksi DESC LIMIT 1"
    );
    let nextNum = 1;
    if (lastLoan && lastLoan.nomor_transaksi) {
      const match = lastLoan.nomor_transaksi.match(/PJ-\d{4}-(\d+)/);
      if (match) nextNum = parseInt(match[1], 10) + 1;
    }
    const nomorTransaksi = `PJ-${year}-${String(nextNum).padStart(4, '0')}`;
    const loanId = `pj-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);

    runTransaction(() => {
      // Insert Loan Header
      execute(
        `INSERT INTO peminjaman (
          id, nomor_transaksi, peminjam_id, tujuan, tanggal_pengajuan, tanggal_mulai, batas_pengembalian, status, catatan
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'WAITING_APPROVAL', ?)`,
        [loanId, nomorTransaksi, peminjam_id, tujuan, nowStr, tanggal_mulai, batas_pengembalian, catatan || null]
      );

      // Insert Loan Details
      for (const item of availableItems) {
        const detailId = `pjd-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        execute(
          `INSERT INTO peminjaman_detail (id, peminjaman_id, barang_id, kondisi_saat_pinjam, status)
           VALUES (?, ?, ?, ?, 'BORROWED')`,
          [detailId, loanId, item.id, item.kondisi || 'B']
        );
      }
    });

    // Notify Operators & Admins
    notifyUsersByRole(
      'OPERATOR',
      'Pengajuan Peminjaman Baru',
      `${borrower.full_name} mengajukan peminjaman ${availableItems.length} unit barang (${nomorTransaksi}) untuk keperluan: ${tujuan}.`,
      'peminjaman',
      '/peminjaman'
    );

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'CREATE',
      module: 'Peminjaman',
      entity: 'peminjaman',
      entityId: loanId,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      newValue: { nomorTransaksi, totalItems: availableItems.length, tujuan, batas_pengembalian },
      status: 'SUCCESS',
      reason: 'Pengajuan peminjaman sarpras multi-barang'
    });

    broadcastPeminjamanChange('CREATE', { id: loanId, nomor_transaksi: nomorTransaksi, peminjam_id: req.user!.id, total_items: availableItems.length }, `Pengajuan peminjaman baru ${nomorTransaksi} telah dibuat.`);

    res.status(201).json({
      message: 'Pengajuan peminjaman berhasil dibuat dan menunggu verifikasi operator.',
      id: loanId,
      nomor_transaksi: nomorTransaksi
    });
  } catch (err: any) {
    console.error('Error creating peminjaman:', err);
    res.status(500).json({ error: err.message || 'Gagal membuat pengajuan peminjaman.' });
  }
});

// POST /api/peminjaman/:id/approve (Approve & Handover Items)
router.post('/:id/approve', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { catatan_approval, bukti_serah_terima, status: requestedStatus, catatan } = req.body;

    const allowedRoles = ['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU', 'WAKIL_KEPALA_SEKOLAH', 'KEPALA_SEKOLAH'];
    const hasRoleAccess = req.user && allowedRoles.includes(req.user.role_name);
    const hasPerm = req.user?.permissions?.includes('peminjaman.approve');

    if (!hasRoleAccess && !hasPerm) {
      res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk menyetujui peminjaman.' });
      return;
    }

    const loan = queryOne<{
      id: string;
      nomor_transaksi: string;
      peminjam_id: string;
      status: string;
      tujuan: string;
    }>('SELECT * FROM peminjaman WHERE id = ?', [id]);

    if (!loan) {
      res.status(404).json({ error: 'Data peminjaman tidak ditemukan.' });
      return;
    }

    // If caller wants to reject via approve endpoint
    if (requestedStatus === 'REJECTED') {
      const rejectReason = catatan || catatan_approval || 'Pengajuan peminjaman ditolak oleh petugas';
      execute(
        `UPDATE peminjaman SET 
          status = 'REJECTED', 
          disetujui_oleh = ?, 
          catatan = ?, 
          updated_at = CURRENT_TIMESTAMP 
         WHERE id = ?`,
        [req.user!.id, `DITOLAK: ${rejectReason}`, id]
      );

      createNotification({
        userId: loan.peminjam_id,
        title: 'Pengajuan Peminjaman Ditolak',
        message: `Pengajuan peminjaman ${loan.nomor_transaksi} tidak disetujui. Alasan: ${rejectReason}`,
        module: 'peminjaman',
        link: '/peminjaman'
      });

      res.json({ message: 'Peminjaman berhasil ditolak.' });
      return;
    }

    if (loan.status !== 'WAITING_APPROVAL' && loan.status !== 'APPROVED') {
      res.status(400).json({ error: `Transaksi berstatus '${loan.status}' tidak dapat disetujui untuk serah terima.` });
      return;
    }

    const details = query<{ barang_id: string; nama_barang: string; id_barang: string; status_operasional: string }>(
      `SELECT pd.barang_id, b.nama_barang, b.id_barang, b.status_operasional 
       FROM peminjaman_detail pd
       JOIN barang b ON pd.barang_id = b.id
       WHERE pd.peminjaman_id = ?`,
      [id]
    );

    // Verify all items are still available
    for (const it of details) {
      if (it.status_operasional !== 'Tersedia' && loan.status === 'WAITING_APPROVAL') {
        res.status(400).json({ error: `Barang '${it.nama_barang}' (${it.id_barang}) saat ini tidak tersedia (Status: ${it.status_operasional}).` });
        return;
      }
    }

    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);

    runTransaction(() => {
      // 1. Update loan status to BORROWED
      execute(
        `UPDATE peminjaman SET 
          status = 'BORROWED', 
          disetujui_oleh = ?, 
          penanggung_jawab_id = ?,
          tanggal_disetujui = ?, 
          bukti_serah_terima = ?,
          catatan = COALESCE(?, catatan),
          updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [req.user!.id, req.user!.id, nowStr, bukti_serah_terima || null, catatan_approval || catatan || null, id]
      );

      // 2. Update all item statuses to 'Dipinjam'
      for (const it of details) {
        execute("UPDATE barang SET status_operasional = 'Dipinjam', updated_at = CURRENT_TIMESTAMP WHERE id = ?", [it.barang_id]);

        // Insert asset history
        execute(
          `INSERT INTO asset_history (id, barang_id, event_type, deskripsi, referensi_id, user_id)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            `hist-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
            it.barang_id,
            'DIPINJAM',
            `Aset diserahterimakan untuk peminjaman ${loan.nomor_transaksi}. Disetujui oleh ${req.user!.full_name}.`,
            id,
            req.user!.id
          ]
        );
      }
    });

    // Notify borrower
    createNotification({
      userId: loan.peminjam_id,
      title: 'Peminjaman Disetujui & Barang Diserahkan',
      message: `Pengajuan peminjaman ${loan.nomor_transaksi} telah disetujui. Barang telah resmi diserahterimakan. Mohon jaga kondisi aset dengan baik.`,
      module: 'peminjaman',
      link: '/peminjaman'
    });

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'APPROVE',
      module: 'Peminjaman',
      entity: 'peminjaman',
      entityId: id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      oldValue: { status: loan.status },
      newValue: { status: 'BORROWED', items: details.map(d => d.id_barang) },
      status: 'SUCCESS',
      reason: catatan_approval || catatan || 'Persetujuan dan serah terima aset peminjaman'
    });

    broadcastPeminjamanChange('APPROVE', { id, nomor_transaksi: loan.nomor_transaksi, status: 'BORROWED', peminjam_id: loan.peminjam_id }, `Peminjaman ${loan.nomor_transaksi} telah disetujui & barang diserahkan.`);
    broadcastBarangChange('UPDATE', { items: details.map(d => d.barang_id), status_operasional: 'Dipinjam' }, `Status barang telah diperbarui menjadi Dipinjam.`);

    res.json({ message: 'Peminjaman berhasil disetujui dan status barang telah diperbarui menjadi Dipinjam.' });
  } catch (err: any) {
    console.error('Error approving peminjaman:', err);
    res.status(500).json({ error: 'Gagal menyetujui peminjaman: ' + (err?.message || '') });
  }
});

// POST /api/peminjaman/:id/handover (Explicit Handover Endpoint)
router.post('/:id/handover', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { catatan, bukti_serah_terima } = req.body;

    const allowedRoles = ['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU', 'WAKIL_KEPALA_SEKOLAH', 'KEPALA_SEKOLAH'];
    const hasRoleAccess = req.user && allowedRoles.includes(req.user.role_name);
    const hasPerm = req.user?.permissions?.includes('peminjaman.approve');

    if (!hasRoleAccess && !hasPerm) {
      res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk serah terima barang.' });
      return;
    }

    const loan = queryOne<{ id: string; nomor_transaksi: string; peminjam_id: string; status: string }>(
      'SELECT * FROM peminjaman WHERE id = ?',
      [id]
    );

    if (!loan) {
      res.status(404).json({ error: 'Peminjaman tidak ditemukan.' });
      return;
    }

    const details = query<{ barang_id: string; nama_barang: string; id_barang: string }>(
      `SELECT pd.barang_id, b.nama_barang, b.id_barang 
       FROM peminjaman_detail pd
       JOIN barang b ON pd.barang_id = b.id
       WHERE pd.peminjaman_id = ?`,
      [id]
    );

    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);

    runTransaction(() => {
      execute(
        `UPDATE peminjaman SET 
          status = 'BORROWED', 
          disetujui_oleh = ?, 
          tanggal_disetujui = ?, 
          bukti_serah_terima = COALESCE(?, bukti_serah_terima),
          catatan = COALESCE(?, catatan),
          updated_at = CURRENT_TIMESTAMP 
         WHERE id = ?`,
        [req.user!.id, nowStr, bukti_serah_terima || null, catatan || null, id]
      );

      for (const it of details) {
        execute("UPDATE barang SET status_operasional = 'Dipinjam', updated_at = CURRENT_TIMESTAMP WHERE id = ?", [it.barang_id]);

        execute(
          `INSERT INTO asset_history (id, barang_id, event_type, deskripsi, referensi_id, user_id)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            `hist-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
            it.barang_id,
            'DIPINJAM',
            `Aset diserahterimakan ke peminjam (${loan.nomor_transaksi}) oleh petugas ${req.user!.full_name}.`,
            id,
            req.user!.id
          ]
        );
      }
    });

    createNotification({
      userId: loan.peminjam_id,
      title: 'Serah Terima Barang Selesai',
      message: `Barang peminjaman ${loan.nomor_transaksi} telah diserahkan. Selamat menggunakan sarana SMKN 5 Tangerang.`,
      module: 'peminjaman',
      link: '/peminjaman'
    });

    broadcastPeminjamanChange('UPDATE', { id, nomor_transaksi: loan.nomor_transaksi, status: 'BORROWED' }, `Serah terima barang untuk peminjaman ${loan.nomor_transaksi} telah selesai.`);
    broadcastBarangChange('UPDATE', { items: details.map(d => d.barang_id), status_operasional: 'Dipinjam' });

    res.json({ message: 'Serah terima barang berhasil dicatat! Status: Dipinjam.' });
  } catch (err: any) {
    console.error('Error handing over peminjaman:', err);
    res.status(500).json({ error: 'Gagal memproses serah terima barang: ' + (err?.message || '') });
  }
});

// POST /api/peminjaman/:id/reject
router.post('/:id/reject', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { alasan_penolakan, catatan } = req.body;

    const allowedRoles = ['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU', 'WAKIL_KEPALA_SEKOLAH', 'KEPALA_SEKOLAH'];
    const hasRoleAccess = req.user && allowedRoles.includes(req.user.role_name);
    const hasPerm = req.user?.permissions?.includes('peminjaman.approve');

    if (!hasRoleAccess && !hasPerm) {
      res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk menolak peminjaman.' });
      return;
    }

    const reason = alasan_penolakan || catatan || 'Tidak memenuhi kriteria peminjaman.';

    const loan = queryOne<{ id: string; nomor_transaksi: string; peminjam_id: string; status: string }>(
      'SELECT * FROM peminjaman WHERE id = ?',
      [id]
    );

    if (!loan) {
      res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
      return;
    }

    execute(
      `UPDATE peminjaman SET 
        status = 'REJECTED', 
        disetujui_oleh = ?, 
        catatan = ?, 
        updated_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      [req.user!.id, `DITOLAK: ${reason}`, id]
    );

    createNotification({
      userId: loan.peminjam_id,
      title: 'Pengajuan Peminjaman Ditolak',
      message: `Pengajuan peminjaman ${loan.nomor_transaksi} tidak disetujui. Alasan: ${reason}`,
      module: 'peminjaman',
      link: '/peminjaman'
    });

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'REJECT',
      module: 'Peminjaman',
      entity: 'peminjaman',
      entityId: id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      oldValue: { status: loan.status },
      newValue: { status: 'REJECTED', reason },
      status: 'SUCCESS',
      reason: `Penolakan peminjaman: ${reason}`
    });

    broadcastPeminjamanChange('REJECT', { id, nomor_transaksi: loan.nomor_transaksi, status: 'REJECTED' }, `Pengajuan peminjaman ${loan.nomor_transaksi} ditolak.`);

    res.json({ message: 'Pengajuan peminjaman berhasil ditolak.' });
  } catch (err: any) {
    console.error('Error rejecting peminjaman:', err);
    res.status(500).json({ error: 'Gagal menolak peminjaman: ' + (err?.message || '') });
  }
});

// POST /api/peminjaman/:id/extend (Request Extension)
router.post('/:id/extend', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { deadline_baru, alasan } = req.body;

    if (!deadline_baru || !alasan) {
      res.status(400).json({ error: 'Batas pengembalian baru dan alasan perpanjangan wajib diisi.' });
      return;
    }

    const loan = queryOne<{ id: string; batas_pengembalian: string; status: string; peminjam_id: string }>(
      'SELECT id, batas_pengembalian, status, peminjam_id FROM peminjaman WHERE id = ?',
      [id]
    );

    if (!loan) {
      res.status(404).json({ error: 'Peminjaman tidak ditemukan.' });
      return;
    }

    if (loan.status !== 'BORROWED' && loan.status !== 'OVERDUE') {
      res.status(400).json({ error: 'Hanya peminjaman aktif yang dapat mengajukan perpanjangan.' });
      return;
    }

    const extId = `ext-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);

    execute(
      `INSERT INTO perpanjangan_peminjaman (
        id, peminjaman_id, pemohon_id, tanggal_pengajuan, deadline_lama, deadline_baru, alasan, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
      [extId, id, req.user!.id, nowStr, loan.batas_pengembalian, deadline_baru, alasan]
    );

    notifyUsersByRole(
      'OPERATOR',
      'Pengajuan Perpanjangan Peminjaman',
      `Peminjam mengajukan perpanjangan batas pengembalian hingga ${deadline_baru}. Alasan: ${alasan}`,
      'peminjaman',
      '/peminjaman'
    );

    res.status(201).json({ message: 'Pengajuan perpanjangan berhasil diajukan.', id: extId });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengajukan perpanjangan peminjaman.' });
  }
});

// POST /api/peminjaman/extend/:extId/approve (Approve Extension)
router.post('/extend/:extId/approve', authenticateToken, requirePermission('peminjaman.extend'), (req: AuthenticatedRequest, res) => {
  try {
    const { extId } = req.params;
    const { approve, catatan } = req.body; // approve: boolean

    const ext = queryOne<{
      id: string;
      peminjaman_id: string;
      pemohon_id: string;
      deadline_lama: string;
      deadline_baru: string;
      status: string;
    }>('SELECT * FROM perpanjangan_peminjaman WHERE id = ?', [extId]);

    if (!ext || ext.status !== 'PENDING') {
      res.status(400).json({ error: 'Data perpanjangan tidak valid atau sudah diproses.' });
      return;
    }

    runTransaction(() => {
      if (approve) {
        // Update Extension Record
        execute(
          `UPDATE perpanjangan_peminjaman SET 
            status = 'APPROVED', disetujui_oleh = ?, catatan_approval = ? 
           WHERE id = ?`,
          [req.user!.id, catatan || 'Disetujui', extId]
        );

        // Update Loan Active Deadline & Reset Overdue if extended
        execute(
          `UPDATE peminjaman SET 
            batas_pengembalian = ?, 
            status = CASE WHEN status = 'OVERDUE' THEN 'BORROWED' ELSE status END,
            updated_at = CURRENT_TIMESTAMP 
           WHERE id = ?`,
          [ext.deadline_baru, ext.peminjaman_id]
        );

        createNotification({
          userId: ext.pemohon_id,
          title: 'Perpanjangan Peminjaman Disetujui',
          message: `Pengajuan perpanjangan disetujui. Batas pengembalian baru Anda adalah ${ext.deadline_baru}.`,
          module: 'peminjaman',
          link: '/peminjaman'
        });
      } else {
        execute(
          `UPDATE perpanjangan_peminjaman SET 
            status = 'REJECTED', disetujui_oleh = ?, catatan_approval = ? 
           WHERE id = ?`,
          [req.user!.id, catatan || 'Ditolak', extId]
        );

        createNotification({
          userId: ext.pemohon_id,
          title: 'Perpanjangan Peminjaman Ditolak',
          message: `Pengajuan perpanjangan peminjaman Anda tidak disetujui. Mohon segera mengembalikan aset. Catatan: ${catatan || '-'}`,
          module: 'peminjaman',
          link: '/peminjaman'
        });
      }
    });

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: approve ? 'APPROVE' : 'REJECT',
      module: 'Peminjaman',
      entity: 'perpanjangan_peminjaman',
      entityId: extId,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      newValue: { approved: approve, deadline_baru: ext.deadline_baru },
      status: 'SUCCESS',
      reason: catatan || (approve ? 'Persetujuan perpanjangan' : 'Penolakan perpanjangan')
    });

    res.json({ message: approve ? 'Perpanjangan berhasil disetujui dan deadline diperbarui.' : 'Perpanjangan ditolak.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memproses perpanjangan.' });
  }
});

// POST /api/peminjaman/:id/return (Complete Return Inspection)
router.post('/:id/return', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    
    // Check permission/roles
    const allowedReturnRoles = ['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU', 'WAKIL_KEPALA_SEKOLAH', 'KEPALA_SEKOLAH'];
    const hasRoleAccess = req.user && allowedReturnRoles.includes(req.user.role_name);
    const hasPerm = req.user?.permissions?.includes('peminjaman.return') || req.user?.permissions?.includes('peminjaman.approve');

    if (!hasRoleAccess && !hasPerm) {
      res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk memproses pengembalian sarpras.' });
      return;
    }

    const {
      catatan_pengembalian,
      catatan,
      bukti_pengembalian,
      kondisi_umum,
      items_inspection,
      details
    } = req.body;

    const returnNotes = (catatan_pengembalian || catatan || '').trim();
    const returnProof = bukti_pengembalian || null;
    const generalCondition = kondisi_umum || 'B';
    const rawDetails = Array.isArray(items_inspection) ? items_inspection : (Array.isArray(details) ? details : []);

    const loan = queryOne<{
      id: string;
      nomor_transaksi: string;
      peminjam_id: string;
      batas_pengembalian: string;
      status: string;
    }>('SELECT * FROM peminjaman WHERE id = ?', [id]);

    if (!loan) {
      res.status(404).json({ error: 'Peminjaman tidak ditemukan.' });
      return;
    }

    if (loan.status === 'RETURNED') {
      res.status(400).json({ error: 'Peminjaman ini sudah tercatat telah dikembalikan sebelumnya.' });
      return;
    }

    let loanDetails = query<{ barang_id: string; kondisi_saat_pinjam: string }>(
      'SELECT barang_id, kondisi_saat_pinjam FROM peminjaman_detail WHERE peminjaman_id = ?',
      [id]
    );

    // If loanDetails was empty in db for some reason, fallback to details passed from request
    if (loanDetails.length === 0 && rawDetails.length > 0) {
      loanDetails = rawDetails.map(rd => ({
        barang_id: typeof rd === 'string' ? rd : (rd.barang_id || rd.id || ''),
        kondisi_saat_pinjam: rd.kondisi_kembali || 'B'
      })).filter(d => Boolean(d.barang_id));
    }

    const year = new Date().getFullYear();
    const lastRet = queryOne<{ nomor_pengembalian: string }>(
      "SELECT nomor_pengembalian FROM pengembalian WHERE nomor_pengembalian LIKE 'KMB-" + year + "-%' ORDER BY nomor_pengembalian DESC LIMIT 1"
    );
    let nextNum = 1;
    if (lastRet && lastRet.nomor_pengembalian) {
      const match = lastRet.nomor_pengembalian.match(/KMB-\d{4}-(\d+)/);
      if (match) nextNum = parseInt(match[1], 10) + 1;
    }
    const nomorPengembalian = `KMB-${year}-${String(nextNum).padStart(4, '0')}`;
    const returnId = `ret-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date();
    const nowStr = now.toISOString().replace('T', ' ').substring(0, 19);

    // Calculate if late
    const dueDate = new Date(loan.batas_pengembalian);
    const isLate = now.getTime() > dueDate.getTime();
    const lateDays = isLate ? Math.max(1, Math.ceil((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24))) : 0;

    let totalPenaltyScore = 0;
    const violationsToLog: any[] = [];

    if (isLate) {
      const lateScore = Math.min(50, lateDays * 2); // 2 points per day
      totalPenaltyScore += lateScore;
      violationsToLog.push({
        jenis: 'Terlambat',
        hari: lateDays,
        poin: lateScore,
        deskripsi: `Keterlambatan pengembalian ${lateDays} hari dari batas waktu ${loan.batas_pengembalian.substring(0, 10)}.`
      });
    }

    runTransaction(() => {
      // 1. Delete previous pengembalian if any orphan exists to ensure integrity
      execute('DELETE FROM pengembalian_detail WHERE pengembalian_id IN (SELECT id FROM pengembalian WHERE peminjaman_id = ?)', [id]);
      execute('DELETE FROM pengembalian WHERE peminjaman_id = ?', [id]);

      // 2. Insert Pengembalian Header
      execute(
        `INSERT INTO pengembalian (
          id, peminjaman_id, nomor_pengembalian, tanggal_pengembalian, petugas_penerima_id, kondisi_umum, catatan, bukti_pengembalian
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [returnId, id, nomorPengembalian, nowStr, req.user!.id, generalCondition, returnNotes || null, returnProof || null]
      );

      // 3. Process inspection for each item
      const inspectionMap = new Map();
      for (const insp of rawDetails) {
        if (insp && typeof insp === 'object') {
          const bId = insp.barang_id || insp.id;
          if (bId) inspectionMap.set(bId, insp);
        }
      }

      for (const d of loanDetails) {
        if (!d.barang_id) continue;
        const insp = inspectionMap.get(d.barang_id) || {
          kondisi_kembali: d.kondisi_saat_pinjam || 'B',
          status_barang: 'Kembali Baik',
          denda_catatan: null
        };

        const retDetailId = `retd-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        execute(
          `INSERT INTO pengembalian_detail (id, pengembalian_id, barang_id, kondisi_kembali, status_barang, denda_catatan)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [retDetailId, returnId, d.barang_id, insp.kondisi_kembali || 'B', insp.status_barang || 'Normal', insp.denda_catatan || null]
        );

        // Update peminjaman_detail
        const detailStatus = insp.status_barang === 'Hilang' ? 'LOST' : (String(insp.status_barang || '').includes('Rusak') ? 'DAMAGED' : 'RETURNED');
        execute(
          `UPDATE peminjaman_detail SET 
            kondisi_saat_kembali = ?, 
            status = ?, 
            catatan = ? 
           WHERE peminjaman_id = ? AND barang_id = ?`,
          [insp.kondisi_kembali || 'B', detailStatus, insp.denda_catatan || null, id, d.barang_id]
        );

        // Update Barang operational status and condition
        let nextOpStatus = 'Tersedia';
        if (insp.status_barang === 'Hilang') {
          nextOpStatus = 'Hilang';
          totalPenaltyScore += 50;
          violationsToLog.push({
            jenis: 'Hilang',
            hari: 0,
            poin: 50,
            deskripsi: `Aset dilaporkan HILANG saat pengembalian.`
          });
        } else if (insp.kondisi_kembali === 'RB' || insp.status_barang === 'Rusak Berat') {
          nextOpStatus = 'Rusak';
          totalPenaltyScore += 30;
          violationsToLog.push({
            jenis: 'Rusak',
            hari: 0,
            poin: 30,
            deskripsi: `Aset dikembalikan dalam kondisi RUSAK BERAT.`
          });
        } else if (insp.kondisi_kembali === 'KB') {
          nextOpStatus = 'Tersedia';
          totalPenaltyScore += 10;
        }

        execute(
          `UPDATE barang SET 
            kondisi = ?, 
            status_operasional = ?, 
            updated_at = CURRENT_TIMESTAMP 
           WHERE id = ?`,
          [insp.kondisi_kembali || 'B', nextOpStatus, d.barang_id]
        );

        // Add asset history
        execute(
          `INSERT INTO asset_history (id, barang_id, event_type, deskripsi, referensi_id, user_id)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            `hist-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
            d.barang_id,
            'DIKEMBALIKAN',
            `Aset dikembalikan (${nomorPengembalian}) dengan kondisi ${insp.kondisi_kembali || 'B'}. Status operasional: ${nextOpStatus}. Petugas penerima: ${req.user!.full_name}.`,
            returnId,
            req.user!.id
          ]
        );
      }

      // 4. Update Loan Header
      execute(
        `UPDATE peminjaman SET 
          status = 'RETURNED', 
          updated_at = CURRENT_TIMESTAMP 
         WHERE id = ?`,
        [id]
      );

      // 5. Record Violations & update borrower compliance if any
      if (violationsToLog.length > 0) {
        for (const v of violationsToLog) {
          execute(
            `INSERT INTO pelanggaran_peminjaman (
              id, peminjam_id, peminjaman_id, jenis_pelanggaran, hari_keterlambatan, poin_penalti, deskripsi, tanggal_kejadian, status_penyelesaian
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'TERBUKA')`,
            [`vlg-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`, loan.peminjam_id, id, v.jenis, Number(v.hari) || 0, Number(v.poin) || 0, v.deskripsi, nowStr.substring(0, 10)]
          );
        }

        // Calculate new total violation score
        const curUser = queryOne<{ violation_score: number }>('SELECT violation_score FROM users WHERE id = ?', [loan.peminjam_id]);
        const newScore = (curUser?.violation_score || 0) + totalPenaltyScore;
        let complianceStatus = 'NORMAL';
        if (newScore >= 50) complianceStatus = 'DIBATASI';
        else if (newScore >= 30) complianceStatus = 'PERLU_PERSETUJUAN';
        else if (newScore >= 15) complianceStatus = 'PERINGATAN';

        execute('UPDATE users SET violation_score = ?, compliance_status = ? WHERE id = ?', [newScore, complianceStatus, loan.peminjam_id]);
      }
    });

    // Notify Borrower
    createNotification({
      userId: loan.peminjam_id,
      title: 'Pengembalian Aset Berhasil Diproses',
      message: `Peminjaman ${loan.nomor_transaksi} telah selesai diperiksa dan dikembalikan (${nomorPengembalian}). Terima kasih telah merawat sarpras SMKN 5 Tangerang.`,
      module: 'peminjaman',
      link: '/peminjaman'
    });

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'RETURN',
      module: 'Peminjaman',
      entity: 'pengembalian',
      entityId: returnId,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      newValue: { nomorPengembalian, lateDays, totalPenaltyScore },
      status: 'SUCCESS',
      reason: returnNotes || 'Pemeriksaan pengembalian sarpras'
    });

    broadcastPeminjamanChange('RETURN', { id, status: 'RETURNED', nomor_pengembalian: nomorPengembalian }, `Pengembalian barang (${nomorPengembalian}) telah berhasil dicatat.`);
    broadcastBarangChange('UPDATE', { peminjaman_id: id, status_operasional: 'Tersedia' }, `Barang telah dikembalikan dan status inventaris telah dipulihkan.`);

    res.json({
      message: 'Pengembalian barang berhasil dicatat dan status inventaris telah dipulihkan.',
      nomor_pengembalian: nomorPengembalian,
      is_late: isLate,
      penalty_points: totalPenaltyScore
    });
  } catch (err: any) {
    console.error('Error processing return:', err);
    res.status(500).json({ error: 'Gagal memproses pengembalian barang: ' + (err?.message || 'Kesalahan database.') });
  }
});

// GET /api/peminjaman/data/pelanggaran & /api/peminjaman/violations/list (List Violations)
const getViolationsHandler = (req: AuthenticatedRequest, res: express.Response) => {
  try {
    let sql = `
      SELECT v.*, u.full_name as peminjam_nama, u.nip_nis as peminjam_nip, u.department as peminjam_unit, u.compliance_status,
             p.nomor_transaksi
      FROM pelanggaran_peminjaman v
      JOIN users u ON v.peminjam_id = u.id
      LEFT JOIN peminjaman p ON v.peminjaman_id = p.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (req.user?.role_name === 'GURU') {
      sql += ' AND v.peminjam_id = ?';
      params.push(req.user.id);
    }

    sql += ' ORDER BY v.tanggal_kejadian DESC, v.created_at DESC';
    const violations = query(sql, params);
    res.json({ data: violations });
  } catch (err) {
    res.status(500).json({ error: 'Gagal mengambil data pelanggaran.' });
  }
};

router.get('/data/pelanggaran', authenticateToken, getViolationsHandler);
router.get('/violations/list', authenticateToken, getViolationsHandler);

// POST /api/peminjaman/violations/resolve/:id (Resolve Violation)
const resolveViolationHandler = (req: AuthenticatedRequest, res: express.Response) => {
  try {
    const { id } = req.params;
    const { catatan_penyelesaian } = req.body;

    const allowedRoles = ['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU', 'WAKIL_KEPALA_SEKOLAH', 'KEPALA_SEKOLAH'];
    if (req.user && !allowedRoles.includes(req.user.role_name)) {
      res.status(403).json({ error: 'Anda tidak memiliki wewenang untuk menyelesaikan sanksi/pelanggaran.' });
      return;
    }

    const violation = queryOne<{
      id: string;
      peminjam_id: string;
      jenis_pelanggaran: string;
      poin_penalti: number;
      status_penyelesaian: string;
    }>('SELECT * FROM pelanggaran_peminjaman WHERE id = ?', [id]);

    if (!violation) {
      res.status(404).json({ error: 'Data pelanggaran tidak ditemukan.' });
      return;
    }

    if (violation.status_penyelesaian === 'RESOLVED') {
      res.status(400).json({ error: 'Pelanggaran ini sudah diselesaikan sebelumnya.' });
      return;
    }

    runTransaction(() => {
      // 1. Mark violation resolved
      execute(
        `UPDATE pelanggaran_peminjaman SET
          status_penyelesaian = 'RESOLVED',
          catatan = COALESCE(catatan || ' | Selesai: ' || ?, catatan),
          updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [catatan_penyelesaian || 'Sanksi telah dipenuhi/diselesaikan dengan baik', id]
      );

      // 2. Recalculate remaining active penalties for user
      const penaltySum = queryOne<{ total: number }>(
        "SELECT COALESCE(SUM(poin_penalti), 0) as total FROM pelanggaran_peminjaman WHERE peminjam_id = ? AND status_penyelesaian = 'PENDING'",
        [violation.peminjam_id]
      );

      const remainingScore = penaltySum?.total || 0;
      let newCompliance = 'PATUH';
      if (remainingScore >= 30) newCompliance = 'DITANGGUHKAN';
      else if (remainingScore >= 15) newCompliance = 'PERINGATAN';

      execute(
        'UPDATE users SET violation_score = ?, compliance_status = ? WHERE id = ?',
        [remainingScore, newCompliance, violation.peminjam_id]
      );
    });

    createNotification({
      userId: violation.peminjam_id,
      title: 'Status Pelanggaran Selesai',
      message: `Catatan pelanggaran ${violation.jenis_pelanggaran} telah diselesaikan dan poin penalti telah dipulihkan.`,
      module: 'peminjaman',
      link: '/peminjaman'
    });

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'UPDATE',
      module: 'Peminjaman',
      entity: 'pelanggaran_peminjaman',
      entityId: id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      newValue: { status_penyelesaian: 'RESOLVED' },
      status: 'SUCCESS',
      reason: catatan_penyelesaian || 'Penyelesaian tindak lanjut pelanggaran sarpras'
    });

    res.json({ message: 'Pelanggaran berhasil diselesaikan dan status kepatuhan peminjam telah diperbarui.' });
  } catch (err: any) {
    console.error('Error resolving violation:', err);
    res.status(500).json({ error: 'Gagal menyelesaikan catatan pelanggaran: ' + (err?.message || '') });
  }
};

router.post('/violations/resolve/:id', authenticateToken, resolveViolationHandler);
router.post('/data/pelanggaran/:id/resolve', authenticateToken, resolveViolationHandler);

export default router;
