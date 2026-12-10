import express from 'express';
import { query, queryOne } from '../db/database.js';
import { authenticateToken, requirePermission, AuthenticatedRequest } from '../auth/auth.js';
import { processOverdueLoans } from '../services/overdue.service.js';
import { getJakartaDate } from '../services/reservation-status.service.js';

const router = express.Router();

// GET /api/reports/dashboard (Role-adaptive dashboard data)
router.get('/dashboard', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    await processOverdueLoans();

    const user = req.user!;

    // 1. General Metrics
    const totalAssets = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM barang WHERE active = 1')?.count || 0;
    const totalAssetValuation = queryOne<{ total: number }>('SELECT SUM(total_harga) as total FROM barang WHERE active = 1')?.total || 0;
    
    // Condition Breakdown
    const conditionStats = query(`
      SELECT kondisi, COUNT(*) as count, SUM(total_harga) as total_nilai
      FROM barang 
      WHERE active = 1 
      GROUP BY kondisi
    `);

    // Operational Status Breakdown
    const operationalStats = query(`
      SELECT status_operasional, COUNT(*) as count
      FROM barang 
      WHERE active = 1 
      GROUP BY status_operasional
    `);

    // Category Breakdown
    const categoryStats = query(`
      SELECT k.nama as kategori_nama, k.kode as kategori_kode, COUNT(b.id) as count, SUM(b.total_harga) as total_nilai
      FROM kategori_barang k
      LEFT JOIN barang b ON k.id = b.kategori_id AND b.active = 1
      GROUP BY k.id
      ORDER BY count DESC
    `);

    // Building / Location Breakdown
    const locationStats = query(`
      SELECT g.nama as gedung_nama, COUNT(b.id) as count, SUM(b.total_harga) as total_nilai
      FROM gedung g
      LEFT JOIN ruangan r ON g.id = r.gedung_id AND r.active = 1
      LEFT JOIN barang b ON r.id = b.ruangan_id AND b.active = 1
      GROUP BY g.id
      ORDER BY count DESC
    `);

    // Procurement Year Breakdown
    const yearStats = query(`
      SELECT tahun_perolehan, COUNT(*) as count, SUM(total_harga) as total_nilai
      FROM barang
      WHERE active = 1
      GROUP BY tahun_perolehan
      ORDER BY tahun_perolehan ASC
    `);

    // Loans Summary
    const totalLoans = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM peminjaman')?.count || 0;
    const activeLoans = queryOne<{ count: number }>("SELECT COUNT(*) as count FROM peminjaman WHERE status = 'BORROWED'")?.count || 0;
    const overdueLoans = queryOne<{ count: number }>("SELECT COUNT(*) as count FROM peminjaman WHERE status = 'OVERDUE' OR (status = 'BORROWED' AND batas_pengembalian < CURRENT_TIMESTAMP)")?.count || 0;
    const waitingLoans = queryOne<{ count: number }>("SELECT COUNT(*) as count FROM peminjaman WHERE status = 'WAITING_APPROVAL'")?.count || 0;

    // Maintenance Summary
    const activeMaintenance = queryOne<{ count: number }>("SELECT COUNT(*) as count FROM maintenance WHERE status NOT IN ('Selesai', 'Tidak Dapat Diperbaiki', 'Dihapuskan')")?.count || 0;
    const damagedAssets = queryOne<{ count: number }>("SELECT COUNT(*) as count FROM barang WHERE active = 1 AND (kondisi = 'RB' OR status_operasional = 'Rusak')")?.count || 0;

    // Room Reservations
    const totalRooms = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM ruangan WHERE active = 1')?.count || 0;
    const today = getJakartaDate();
    const todayReservations = query(
      `SELECT res.*, r.nama as ruangan_nama, u.full_name as pemohon_nama 
       FROM reservasi_ruangan res
       JOIN ruangan r ON res.ruangan_id = r.id
       JOIN users u ON res.pemohon_id = u.id
       WHERE res.tanggal = ? AND res.status IN ('APPROVED', 'IN_USE')
       ORDER BY res.jam_mulai ASC`,
      [today]
    );

    // Recent Transactions
    const recentLoans = query(
      `SELECT p.id, p.nomor_transaksi, p.tanggal_mulai, p.batas_pengembalian, p.status, p.tujuan,
              u.full_name as peminjam_nama,
              (SELECT COUNT(*) FROM peminjaman_detail pd WHERE pd.peminjaman_id = p.id) as total_barang
       FROM peminjaman p
       JOIN users u ON p.peminjam_id = u.id
       ORDER BY p.tanggal_pengajuan DESC, p.created_at DESC
       LIMIT 6`
    );

    // Recent Maintenance
    const recentMaintenance = query(
      `SELECT m.id, m.nomor_laporan, m.jenis_kerusakan, m.tingkat_kerusakan, m.status, m.tanggal_laporan,
              b.nama_barang, b.id_barang, u.full_name as pelapor_nama
       FROM maintenance m
       JOIN barang b ON m.barang_id = b.id
       JOIN users u ON m.pelapor_id = u.id
       ORDER BY m.tanggal_laporan DESC
       LIMIT 5`
    );

    // User-specific stats (For GURU)
    let myStats = null;
    if (user.role_name === 'GURU') {
      const myActiveLoans = query(
        `SELECT p.*, (SELECT COUNT(*) FROM peminjaman_detail pd WHERE pd.peminjaman_id = p.id) as total_barang
         FROM peminjaman p
         WHERE p.peminjam_id = ? AND p.status IN ('BORROWED', 'APPROVED', 'WAITING_APPROVAL', 'OVERDUE')
         ORDER BY p.batas_pengembalian ASC`,
        [user.id]
      );
      const myViolations = query(
        `SELECT v.*, p.nomor_transaksi
         FROM pelanggaran_peminjaman v
         LEFT JOIN peminjaman p ON v.peminjaman_id = p.id
         WHERE v.peminjam_id = ?
         ORDER BY v.tanggal_kejadian DESC`,
        [user.id]
      );
      myStats = {
        activeLoans: myActiveLoans,
        violations: myViolations
      };
    }

    res.json({
      role: user.role_name,
      metrics: {
        totalAssets,
        totalAssetValuation,
        totalRooms,
        totalLoans,
        activeLoans,
        overdueLoans,
        waitingLoans,
        activeMaintenance,
        damagedAssets
      },
      conditionStats,
      operationalStats,
      categoryStats,
      locationStats,
      yearStats,
      todayReservations,
      recentLoans,
      recentMaintenance,
      myStats
    });
  } catch (err: any) {
    console.error('Error generating dashboard report:', err);
    res.status(500).json({ error: 'Gagal memuat statistik dashboard.' });
  }
});

// GET /api/reports/rekap-inventaris
router.get('/rekap-inventaris', authenticateToken, requirePermission('laporan.view'), (req, res) => {
  try {
    const { kategori_id, gedung_id, ruangan_id, kondisi, tahun } = req.query;

    let sql = `
      SELECT b.*, 
             k.nama as kategori_nama, k.kode as kategori_kode,
             r.nama as ruangan_nama, r.kode as ruangan_kode,
             g.nama as gedung_nama,
             u.full_name as penanggung_jawab_nama,
             p.nomor_pengadaan
      FROM barang b
      LEFT JOIN kategori_barang k ON b.kategori_id = k.id
      LEFT JOIN ruangan r ON b.ruangan_id = r.id
      LEFT JOIN gedung g ON r.gedung_id = g.id
      LEFT JOIN users u ON b.penanggung_jawab_id = u.id
      LEFT JOIN pengadaan p ON b.pengadaan_id = p.id
      WHERE b.active = 1
    `;
    const params: any[] = [];

    if (kategori_id) {
      sql += ' AND b.kategori_id = ?';
      params.push(kategori_id);
    }
    if (gedung_id) {
      sql += ' AND r.gedung_id = ?';
      params.push(gedung_id);
    }
    if (ruangan_id) {
      sql += ' AND b.ruangan_id = ?';
      params.push(ruangan_id);
    }
    if (kondisi) {
      sql += ' AND b.kondisi = ?';
      params.push(kondisi);
    }
    if (tahun) {
      sql += ' AND b.tahun_perolehan = ?';
      params.push(Number(tahun));
    }

    sql += ' ORDER BY b.id_barang ASC';

    const items = query(sql, params);
    const totalValuation = items.reduce((acc: number, cur: any) => acc + (Number(cur.total_harga) || 0), 0);

    res.json({
      data: items,
      summary: {
        totalUnits: items.length,
        totalValuation,
        generatedAt: new Date().toISOString(),
        institution: 'SMKN 5 Kabupaten Tangerang'
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Gagal mengambil rekapitulasi inventaris.' });
  }
});

export default router;
