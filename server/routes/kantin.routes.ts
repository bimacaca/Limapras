import express from 'express';
import { query, queryAll, queryOne, execute, runTransaction } from '../db/database.js';
import { authenticateToken, requirePermission, AuthenticatedRequest } from '../auth/auth.js';
import { logAudit } from '../services/audit.service.js';
import { broadcastRealtimeEvent } from '../realtime.js';
import { softDeleteRecord } from '../services/soft-delete.service.js';

const router = express.Router();

// ==========================================
// SUMMARY & STATS
// ==========================================

// GET /api/kantin/summary
router.get('/summary', authenticateToken, async (req, res) => {
  try {
    const countCheck = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM kantin_kios');
    if (!countCheck || countCheck.count < 6) {
      // await seedKantinData();
    }

    const totalKios = queryOne<{ total: number }>('SELECT COUNT(*) as total FROM kantin_kios')?.total || 0;
    const kiosAktif = queryOne<{ total: number }>("SELECT COUNT(*) as total FROM kantin_kios WHERE status_operasional = 'AKTIF'")?.total || 0;
    const totalMenu = queryOne<{ total: number }>('SELECT COUNT(*) as total FROM kantin_menu')?.total || 0;
    const menuTersedia = queryOne<{ total: number }>("SELECT COUNT(*) as total FROM kantin_menu WHERE status_ketersediaan = 'TERSEDIA'")?.total || 0;

    const avgSanitasi = queryOne<{ avg_score: number }>('SELECT AVG(skor_total) as avg_score FROM kantin_inspeksi')?.avg_score || 90;
    const totalTagihan = queryOne<{ total: number }>('SELECT COALESCE(SUM(total_tagihan), 0) as total FROM kantin_tagihan')?.total || 0;
    const totalLunas = queryOne<{ total: number }>("SELECT COALESCE(SUM(total_tagihan), 0) as total FROM kantin_tagihan WHERE status_pembayaran = 'LUNAS'")?.total || 0;
    const totalTunggakan = queryOne<{ total: number }>("SELECT COALESCE(SUM(total_tagihan), 0) as total FROM kantin_tagihan WHERE status_pembayaran != 'LUNAS'")?.total || 0;

    // Grade distributions
    const gradeA = queryOne<{ total: number }>("SELECT COUNT(*) as total FROM kantin_kios WHERE grade_sanitasi = 'A'")?.total || 0;
    const gradeB = queryOne<{ total: number }>("SELECT COUNT(*) as total FROM kantin_kios WHERE grade_sanitasi = 'B'")?.total || 0;
    const gradeC = queryOne<{ total: number }>("SELECT COUNT(*) as total FROM kantin_kios WHERE grade_sanitasi = 'C'")?.total || 0;
    const gradeD = queryOne<{ total: number }>("SELECT COUNT(*) as total FROM kantin_kios WHERE grade_sanitasi = 'D'")?.total || 0;

    res.json({
      totalKios,
      kiosAktif,
      totalMenu,
      menuTersedia,
      avgSanitasi: Math.round(avgSanitasi * 10) / 10,
      totalTagihan,
      totalLunas,
      totalTunggakan,
      grades: { A: gradeA, B: gradeB, C: gradeC, D: gradeD }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memuat ringkasan kantin: ' + err?.message });
  }
});

// ==========================================
// 1. KIOS & TENANT ENDPOINTS
// ==========================================

// GET /api/kantin/kios
router.get('/kios', authenticateToken, async (req, res) => {
  try {
    const { status, grade, search } = req.query;

    const countCheck = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM kantin_kios');
    if (!countCheck || countCheck.count < 6) {
    }

    let sql = `
      SELECT k.*, 
             u.full_name as penanggung_jawab_nama,
             (SELECT COUNT(*) FROM kantin_menu m WHERE m.kios_id = k.id) as jumlah_menu,
             (SELECT skor_total FROM kantin_inspeksi i WHERE i.kios_id = k.id ORDER BY i.tanggal_inspeksi DESC LIMIT 1) as skor_inspeksi_terakhir
      FROM kantin_kios k
      LEFT JOIN users u ON k.penanggung_jawab_id = u.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (status && status !== 'ALL') {
      sql += ' AND k.status_operasional = ?';
      params.push(status);
    }

    if (grade && grade !== 'ALL') {
      sql += ' AND k.grade_sanitasi = ?';
      params.push(grade);
    }

    if (search) {
      sql += ' AND (k.kode LIKE ? OR k.nama_kios LIKE ? OR k.nama_pemilik LIKE ? OR k.blok_lokasi LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s, s);
    }

    sql += ' ORDER BY k.kode ASC';

    const kiosks = queryAll(sql, params);
    res.json(kiosks);
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil data kios kantin: ' + err?.message });
  }
});

// GET /api/kantin/kios/:id
router.get('/kios/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const kios = queryOne(
      `SELECT k.*, u.full_name as penanggung_jawab_nama
       FROM kantin_kios k
       LEFT JOIN users u ON k.penanggung_jawab_id = u.id
       WHERE k.id = ?`,
      [id]
    );

    if (!kios) {
      return res.status(404).json({ error: 'Kios tidak ditemukan' });
    }

    const menus = queryAll('SELECT * FROM kantin_menu WHERE kios_id = ? ORDER BY kategori ASC, nama_menu ASC', [id]);
    const inspections = queryAll(
      `SELECT i.*, u.full_name as petugas_nama 
       FROM kantin_inspeksi i 
       LEFT JOIN users u ON i.petugas_id = u.id 
       WHERE i.kios_id = ? 
       ORDER BY i.tanggal_inspeksi DESC`,
      [id]
    );
    const invoices = queryAll('SELECT * FROM kantin_tagihan WHERE kios_id = ? ORDER BY tanggal_terbit DESC', [id]);

    res.json({
      ...kios,
      menus,
      inspections,
      invoices
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil detail kios: ' + err?.message });
  }
});

// POST /api/kantin/kios
router.post('/kios', authenticateToken, requirePermission('barang.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const {
      kode,
      nama_kios,
      blok_lokasi,
      nama_pemilik,
      nik_pemilik,
      no_telepon,
      luas_m2,
      daya_listrik_va,
      no_meter_listrik,
      fasilitas_sarpras,
      tarif_sewa_bulanan,
      tanggal_mulai_kontrak,
      tanggal_akhir_kontrak,
      status_operasional = 'AKTIF',
      grade_sanitasi = 'A',
      metode_pembayaran = 'Cash & QRIS',
      qris_nmid,
      penanggung_jawab_id,
      keterangan
    } = req.body;

    if (!kode || !nama_kios || !blok_lokasi || !nama_pemilik || !no_telepon) {
      return res.status(400).json({ error: 'Kode, nama kios, blok lokasi, pemilik, dan nomor telepon wajib diisi' });
    }

    // Check kode duplicate
    const existing = queryOne('SELECT id FROM kantin_kios WHERE kode = ?', [kode]);
    if (existing) {
      return res.status(400).json({ error: `Kode kios '${kode}' sudah digunakan` });
    }

    const id = `kios-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    execute(
      `INSERT INTO kantin_kios (
        id, kode, nama_kios, blok_lokasi, nama_pemilik, nik_pemilik, no_telepon,
        luas_m2, daya_listrik_va, no_meter_listrik, fasilitas_sarpras, tarif_sewa_bulanan,
        tanggal_mulai_kontrak, tanggal_akhir_kontrak, status_operasional, grade_sanitasi,
        metode_pembayaran, qris_nmid, penanggung_jawab_id, keterangan
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        kode.toUpperCase().trim(),
        nama_kios.trim(),
        blok_lokasi.trim(),
        nama_pemilik.trim(),
        nik_pemilik || null,
        no_telepon.trim(),
        Number(luas_m2) || 9.0,
        Number(daya_listrik_va) || 2200,
        no_meter_listrik || null,
        fasilitas_sarpras || 'Wastafel, Grease Trap, Stop Kontak',
        Number(tarif_sewa_bulanan) || 450000,
        tanggal_mulai_kontrak || new Date().toISOString().split('T')[0],
        tanggal_akhir_kontrak || new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().split('T')[0],
        status_operasional,
        grade_sanitasi,
        metode_pembayaran,
        qris_nmid || null,
        penanggung_jawab_id || req.user!.id,
        keterangan || null
      ]
    );

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'CREATE',
      module: 'Kantin',
      entity: 'kantin_kios',
      entity_id: id,
      new_value: JSON.stringify({ kode, nama_kios, nama_pemilik, tarif_sewa_bulanan }),
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      reason: `Menambahkan Kios ${nama_kios} (${kode}) ke sistem Sarpras.`
    });

    broadcastRealtimeEvent({
      type: 'KANTIN_UPDATE',
      module: 'kantin',
      action: 'CREATE',
      entityId: id,
      title: 'Kios Kantin Ditambahkan',
      message: `Kios ${nama_kios} (${kode}) berhasil ditambahkan ke sistem Sarpras.`
    });

    res.status(201).json({ message: 'Kios kantin berhasil ditambahkan', id });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal menambahkan kios: ' + err?.message });
  }
});

// PUT /api/kantin/kios/:id
router.put('/kios/:id', authenticateToken, requirePermission('barang.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const oldKios = queryOne('SELECT * FROM kantin_kios WHERE id = ?', [id]);
    if (!oldKios) {
      return res.status(404).json({ error: 'Kios tidak ditemukan' });
    }

    const {
      kode,
      nama_kios,
      blok_lokasi,
      nama_pemilik,
      nik_pemilik,
      no_telepon,
      luas_m2,
      daya_listrik_va,
      no_meter_listrik,
      fasilitas_sarpras,
      tarif_sewa_bulanan,
      tanggal_mulai_kontrak,
      tanggal_akhir_kontrak,
      status_operasional,
      grade_sanitasi,
      metode_pembayaran,
      qris_nmid,
      penanggung_jawab_id,
      keterangan
    } = req.body;

    // Check kode duplicate if changed
    if (kode && kode !== (oldKios as any).kode) {
      const dup = queryOne('SELECT id FROM kantin_kios WHERE kode = ? AND id != ?', [kode, id]);
      if (dup) {
        return res.status(400).json({ error: `Kode kios '${kode}' sudah digunakan` });
      }
    }

    execute(
      `UPDATE kantin_kios SET
        kode = COALESCE(?, kode),
        nama_kios = COALESCE(?, nama_kios),
        blok_lokasi = COALESCE(?, blok_lokasi),
        nama_pemilik = COALESCE(?, nama_pemilik),
        nik_pemilik = ?,
        no_telepon = COALESCE(?, no_telepon),
        luas_m2 = COALESCE(?, luas_m2),
        daya_listrik_va = COALESCE(?, daya_listrik_va),
        no_meter_listrik = ?,
        fasilitas_sarpras = COALESCE(?, fasilitas_sarpras),
        tarif_sewa_bulanan = COALESCE(?, tarif_sewa_bulanan),
        tanggal_mulai_kontrak = COALESCE(?, tanggal_mulai_kontrak),
        tanggal_akhir_kontrak = COALESCE(?, tanggal_akhir_kontrak),
        status_operasional = COALESCE(?, status_operasional),
        grade_sanitasi = COALESCE(?, grade_sanitasi),
        metode_pembayaran = COALESCE(?, metode_pembayaran),
        qris_nmid = ?,
        penanggung_jawab_id = COALESCE(?, penanggung_jawab_id),
        keterangan = ?,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        kode ? kode.toUpperCase().trim() : null,
        nama_kios ? nama_kios.trim() : null,
        blok_lokasi ? blok_lokasi.trim() : null,
        nama_pemilik ? nama_pemilik.trim() : null,
        nik_pemilik !== undefined ? nik_pemilik : (oldKios as any).nik_pemilik,
        no_telepon ? no_telepon.trim() : null,
        luas_m2 !== undefined ? Number(luas_m2) : null,
        daya_listrik_va !== undefined ? Number(daya_listrik_va) : null,
        no_meter_listrik !== undefined ? no_meter_listrik : (oldKios as any).no_meter_listrik,
        fasilitas_sarpras || null,
        tarif_sewa_bulanan !== undefined ? Number(tarif_sewa_bulanan) : null,
        tanggal_mulai_kontrak || null,
        tanggal_akhir_kontrak || null,
        status_operasional || null,
        grade_sanitasi || null,
        metode_pembayaran || null,
        qris_nmid !== undefined ? qris_nmid : (oldKios as any).qris_nmid,
        penanggung_jawab_id || null,
        keterangan !== undefined ? keterangan : (oldKios as any).keterangan,
        id
      ]
    );

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'UPDATE',
      module: 'Kantin',
      entity: 'kantin_kios',
      entity_id: id,
      old_value: JSON.stringify(oldKios),
      new_value: JSON.stringify(req.body),
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      reason: `Memperbarui Informasi kios ${nama_kios || (oldKios as any).nama_kios}.`
    });

    broadcastRealtimeEvent({
      type: 'KANTIN_UPDATE',
      module: 'kantin',
      action: 'UPDATE',
      entityId: id,
      title: 'Data Kios Diperbarui',
      message: `Informasi kios ${nama_kios || (oldKios as any).nama_kios} telah diperbarui.`
    });

    res.json({ message: 'Data kios berhasil diperbarui' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memperbarui data kios: ' + err?.message });
  }
});

// DELETE /api/kantin/kios/:id
router.delete('/kios/:id', authenticateToken, requirePermission('barang.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const kios = queryOne('SELECT * FROM kantin_kios WHERE id = ?', [id]);
    if (!kios) {
      return res.status(404).json({ error: 'Kios tidak ditemukan' });
    }

    const menus = queryAll<any>('SELECT id, nama_menu, kode_menu FROM kantin_menu WHERE kios_id = ?', [id]);
    const inspections = queryAll<any>('SELECT id, nomor_inspeksi FROM kantin_inspeksi WHERE kios_id = ?', [id]);
    const invoices = queryAll<any>('SELECT id, nomor_invoice FROM kantin_tagihan WHERE kios_id = ?', [id]);
    runTransaction(() => {
      menus.forEach(menu => softDeleteRecord('kantin_menu', menu.id, `${menu.nama_menu} (${menu.kode_menu})`, req.user!.id, req.user!.username));
      inspections.forEach(item => softDeleteRecord('kantin_inspeksi', item.id, `Inspeksi ${item.nomor_inspeksi}`, req.user!.id, req.user!.username));
      invoices.forEach(item => softDeleteRecord('kantin_tagihan', item.id, `Tagihan ${item.nomor_invoice}`, req.user!.id, req.user!.username));
      softDeleteRecord('kantin_kios', id, `${(kios as any).nama_kios} (${(kios as any).kode})`, req.user!.id, req.user!.username);
    });

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'DELETE',
      module: 'Kantin',
      entity: 'kantin_kios',
      entity_id: id,
      old_value: JSON.stringify(kios),
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      reason: `Menghapus Kios ${(kios as any).nama_kios} (${(kios as any).kode}).`
    });

    broadcastRealtimeEvent({
      type: 'KANTIN_UPDATE',
      module: 'kantin',
      action: 'DELETE',
      entityId: id,
      title: 'Kios Kantin Dihapus',
      message: `Kios ${(kios as any).nama_kios} (${(kios as any).kode}) telah dihapus.`
    });

    res.json({ message: 'Kios berhasil dihapus' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal menghapus kios: ' + err?.message });
  }
});

// ==========================================
// 2. MENU & PRODUK PANGAN SEHAT
// ==========================================

// GET /api/kantin/menu
router.get('/menu', authenticateToken, (req, res) => {
  try {
    const { kios_id, kategori, status_sehat, search } = req.query;

    let sql = `
      SELECT m.*, 
             k.nama_kios as kios_nama,
             k.kode as kios_kode
      FROM kantin_menu m
      JOIN kantin_kios k ON m.kios_id = k.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (kios_id && kios_id !== 'ALL') {
      sql += ' AND m.kios_id = ?';
      params.push(kios_id);
    }

    if (kategori && kategori !== 'ALL') {
      sql += ' AND m.kategori = ?';
      params.push(kategori);
    }

    if (status_sehat && status_sehat !== 'ALL') {
      sql += ' AND m.status_sehat = ?';
      params.push(status_sehat);
    }

    if (search) {
      sql += ' AND (m.kode_menu LIKE ? OR m.nama_menu LIKE ? OR k.nama_kios LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s);
    }

    sql += ' ORDER BY m.kategori ASC, m.nama_menu ASC';

    const menus = queryAll(sql, params);
    res.json(menus);
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memuat katalog menu: ' + err?.message });
  }
});

// POST /api/kantin/menu
router.post('/menu', authenticateToken, requirePermission('barang.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const {
      kios_id,
      kode_menu,
      nama_menu,
      kategori,
      harga,
      kalori_est,
      kandungan_gizi,
      status_sehat = 'VERIFIKASI_SEHAT',
      status_ketersediaan = 'TERSEDIA',
      keterangan
    } = req.body;

    if (!kios_id || !kode_menu || !nama_menu || !kategori || !harga) {
      return res.status(400).json({ error: 'Kios, kode menu, nama menu, kategori, dan harga wajib diisi' });
    }

    const existing = queryOne('SELECT id FROM kantin_menu WHERE kode_menu = ?', [kode_menu]);
    if (existing) {
      return res.status(400).json({ error: `Kode menu '${kode_menu}' sudah ada` });
    }

    const id = `mnu-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    execute(
      `INSERT INTO kantin_menu (
        id, kios_id, kode_menu, nama_menu, kategori, harga, kalori_est, kandungan_gizi,
        status_sehat, status_ketersediaan, keterangan
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        kios_id,
        kode_menu.toUpperCase().trim(),
        nama_menu.trim(),
        kategori,
        Number(harga),
        Number(kalori_est) || 300,
        kandungan_gizi || null,
        status_sehat,
        status_ketersediaan,
        keterangan || null
      ]
    );

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'CREATE',
      module: 'Kantin',
      entity: 'kantin_menu',
      entity_id: id,
      new_value: JSON.stringify({ kode_menu, nama_menu, harga, kategori }),
      ip_address: req.ip,
      user_agent: req.headers['user-agent']
    });

    res.status(201).json({ message: 'Menu berhasil ditambahkan', id });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal menambahkan menu: ' + err?.message });
  }
});

// PUT /api/kantin/menu/:id
router.put('/menu/:id', authenticateToken, requirePermission('barang.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const oldMenu = queryOne('SELECT * FROM kantin_menu WHERE id = ?', [id]);
    if (!oldMenu) {
      return res.status(404).json({ error: 'Menu tidak ditemukan' });
    }

    const {
      kios_id,
      kode_menu,
      nama_menu,
      kategori,
      harga,
      kalori_est,
      kandungan_gizi,
      status_sehat,
      status_ketersediaan,
      keterangan
    } = req.body;

    execute(
      `UPDATE kantin_menu SET
        kios_id = COALESCE(?, kios_id),
        kode_menu = COALESCE(?, kode_menu),
        nama_menu = COALESCE(?, nama_menu),
        kategori = COALESCE(?, kategori),
        harga = COALESCE(?, harga),
        kalori_est = COALESCE(?, kalori_est),
        kandungan_gizi = ?,
        status_sehat = COALESCE(?, status_sehat),
        status_ketersediaan = COALESCE(?, status_ketersediaan),
        keterangan = ?,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        kios_id || null,
        kode_menu ? kode_menu.toUpperCase().trim() : null,
        nama_menu ? nama_menu.trim() : null,
        kategori || null,
        harga !== undefined ? Number(harga) : null,
        kalori_est !== undefined ? Number(kalori_est) : null,
        kandungan_gizi !== undefined ? kandungan_gizi : (oldMenu as any).kandungan_gizi,
        status_sehat || null,
        status_ketersediaan || null,
        keterangan !== undefined ? keterangan : (oldMenu as any).keterangan,
        id
      ]
    );

    res.json({ message: 'Menu berhasil diperbarui' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memperbarui menu: ' + err?.message });
  }
});

// DELETE /api/kantin/menu/:id
router.delete('/menu/:id', authenticateToken, requirePermission('barang.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const menu = queryOne<any>('SELECT * FROM kantin_menu WHERE id = ?', [id]);
    if (!menu) return res.status(404).json({ error: 'Menu tidak ditemukan.' });
    softDeleteRecord('kantin_menu', id, `${menu.nama_menu} (${menu.kode_menu})`, req.user!.id, req.user!.username);
    res.json({ message: 'Menu berhasil dihapus' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal menghapus menu: ' + err?.message });
  }
});

// ==========================================
// 3. INSPEKSI HIGIENE & SANITASI UKS/SARPRAS
// ==========================================

// GET /api/kantin/inspeksi
router.get('/inspeksi', authenticateToken, (req, res) => {
  try {
    const { kios_id, grade, search } = req.query;

    let sql = `
      SELECT i.*, 
             k.nama_kios as kios_nama,
             k.kode as kios_kode,
             u.full_name as petugas_nama
      FROM kantin_inspeksi i
      JOIN kantin_kios k ON i.kios_id = k.id
      LEFT JOIN users u ON i.petugas_id = u.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (kios_id && kios_id !== 'ALL') {
      sql += ' AND i.kios_id = ?';
      params.push(kios_id);
    }

    if (grade && grade !== 'ALL') {
      sql += ' AND i.grade = ?';
      params.push(grade);
    }

    if (search) {
      sql += ' AND (i.nomor_inspeksi LIKE ? OR k.nama_kios LIKE ? OR i.temuan_pelanggaran LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s);
    }

    sql += ' ORDER BY i.tanggal_inspeksi DESC';

    const inspections = queryAll(sql, params);
    res.json(inspections);
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memuat log inspeksi sanitasi: ' + err?.message });
  }
});

// POST /api/kantin/inspeksi
router.post('/inspeksi', authenticateToken, requirePermission('barang.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const {
      kios_id,
      nomor_inspeksi,
      tanggal_inspeksi = new Date().toISOString().split('T')[0],
      skor_kebersihan_dapur = 85,
      skor_pengelolaan_sampah_grease = 85,
      skor_higiene_penjamah = 90,
      skor_kualitas_air_alat = 85,
      temuan_pelanggaran,
      rekomendasi_tindak_lanjut,
      tenggat_perbaikan
    } = req.body;

    if (!kios_id) {
      return res.status(400).json({ error: 'Kios wajib dipilih' });
    }

    const finalNomor = nomor_inspeksi || `INS-KTN-${new Date().toISOString().slice(0, 7).replace('-', '')}-${Math.floor(10 + Math.random() * 90)}`;

    const sDapur = Number(skor_kebersihan_dapur);
    const sSampah = Number(skor_pengelolaan_sampah_grease);
    const sPenjamah = Number(skor_higiene_penjamah);
    const sAir = Number(skor_kualitas_air_alat);

    // Calculate weighted average
    const skor_total = Math.round((sDapur * 0.25) + (sSampah * 0.25) + (sPenjamah * 0.25) + (sAir * 0.25));

    let grade: 'A' | 'B' | 'C' | 'D' = 'A';
    let status_kelayakan = 'SANGAT_LAYAK';

    if (skor_total >= 90) {
      grade = 'A';
      status_kelayakan = 'SANGAT_LAYAK';
    } else if (skor_total >= 80) {
      grade = 'B';
      status_kelayakan = 'LAYAK';
    } else if (skor_total >= 70) {
      grade = 'C';
      status_kelayakan = 'BERSYARAT';
    } else {
      grade = 'D';
      status_kelayakan = 'TIDAK_LAYAK';
    }

    const id = `ins-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    execute(
      `INSERT INTO kantin_inspeksi (
        id, nomor_inspeksi, kios_id, tanggal_inspeksi, petugas_id,
        skor_kebersihan_dapur, skor_pengelolaan_sampah_grease, skor_higiene_penjamah,
        skor_kualitas_air_alat, skor_total, grade, status_kelayakan,
        temuan_pelanggaran, rekomendasi_tindak_lanjut, tenggat_perbaikan
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        finalNomor,
        kios_id,
        tanggal_inspeksi,
        req.user!.id,
        sDapur,
        sSampah,
        sPenjamah,
        sAir,
        skor_total,
        grade,
        status_kelayakan,
        temuan_pelanggaran || null,
        rekomendasi_tindak_lanjut || null,
        tenggat_perbaikan || null
      ]
    );

    // Update grade on kios
    execute('UPDATE kantin_kios SET grade_sanitasi = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [grade, kios_id]);

    const kios = queryOne<{ nama_kios: string }>('SELECT nama_kios FROM kantin_kios WHERE id = ?', [kios_id]);

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'CREATE',
      module: 'Kantin',
      entity: 'kantin_inspeksi',
      entity_id: id,
      new_value: JSON.stringify({ nomor_inspeksi: finalNomor, skor_total, grade, kios_id }),
      ip_address: req.ip,
      user_agent: req.headers['user-agent']
    });

    broadcastRealtimeEvent({
      type: 'KANTIN_UPDATE',
      module: 'kantin',
      action: 'CREATE',
      entityId: id,
      title: 'Inspeksi Sanitasi Dicatat',
      message: `Hasil inspeksi sanitasi ${kios?.nama_kios || 'Kios'}: Grade ${grade} (Skor: ${skor_total}/100).`
    });

    res.status(201).json({ message: 'Inspeksi sanitasi berhasil disimpan', id, skor_total, grade });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mencatat inspeksi sanitasi: ' + err?.message });
  }
});

// DELETE /api/kantin/inspeksi/:id
router.delete('/inspeksi/:id', authenticateToken, requirePermission('barang.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const inspeksi = queryOne<any>('SELECT * FROM kantin_inspeksi WHERE id = ?', [id]);
    if (!inspeksi) return res.status(404).json({ error: 'Data inspeksi tidak ditemukan.' });
    softDeleteRecord('kantin_inspeksi', id, `Inspeksi ${inspeksi.nomor_inspeksi}`, req.user!.id, req.user!.username);
    res.json({ message: 'Data inspeksi berhasil dihapus' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal menghapus data inspeksi: ' + err?.message });
  }
});

// ==========================================
// 4. TAGIHAN SEWA & UTILITAS
// ==========================================

// GET /api/kantin/tagihan
router.get('/tagihan', authenticateToken, (req, res) => {
  try {
    const { kios_id, status, periode, search } = req.query;

    let sql = `
      SELECT t.*, 
             k.nama_kios as kios_nama,
             k.kode as kios_kode,
             k.nama_pemilik as kios_pemilik,
             ROUND(t.meter_listrik_akhir - t.meter_listrik_awal, 1) as pemakaian_kwh
      FROM kantin_tagihan t
      JOIN kantin_kios k ON t.kios_id = k.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (kios_id && kios_id !== 'ALL') {
      sql += ' AND t.kios_id = ?';
      params.push(kios_id);
    }

    if (status && status !== 'ALL') {
      sql += ' AND t.status_pembayaran = ?';
      params.push(status);
    }

    if (periode && periode !== 'ALL') {
      sql += ' AND t.periode_bulan = ?';
      params.push(periode);
    }

    if (search) {
      sql += ' AND (t.nomor_invoice LIKE ? OR k.nama_kios LIKE ? OR k.nama_pemilik LIKE ?)';
      const s = `%${search}%`;
      params.push(s, s, s);
    }

    sql += ' ORDER BY t.tanggal_terbit DESC';

    const invoices = queryAll(sql, params);
    res.json(invoices);
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memuat daftar tagihan: ' + err?.message });
  }
});

// POST /api/kantin/tagihan
router.post('/tagihan', authenticateToken, requirePermission('barang.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const {
      kios_id,
      nomor_invoice,
      periode_bulan = 'Agustus 2026',
      biaya_sewa_kios,
      meter_listrik_awal = 0,
      meter_listrik_akhir = 0,
      tarif_per_kwh = 1500,
      biaya_air_kebersihan = 50000,
      tanggal_terbit = new Date().toISOString().split('T')[0],
      tanggal_jatuh_tempo,
      catatan
    } = req.body;

    if (!kios_id) {
      return res.status(400).json({ error: 'Kios wajib dipilih' });
    }

    const kios = queryOne<any>('SELECT * FROM kantin_kios WHERE id = ?', [kios_id]);
    if (!kios) {
      return res.status(404).json({ error: 'Kios tidak ditemukan' });
    }

    const finalInvoiceNo = nomor_invoice || `INV-KTN-${new Date().toISOString().slice(0, 7).replace('-', '')}-${Math.floor(10 + Math.random() * 90)}`;

    const sewa = biaya_sewa_kios !== undefined ? Number(biaya_sewa_kios) : Number(kios.tarif_sewa_bulanan);
    const mAwal = Number(meter_listrik_awal);
    const mAkhir = Number(meter_listrik_akhir);
    const tarif = Number(tarif_per_kwh) || 1500;
    const air = Number(biaya_air_kebersihan) || 50000;

    const kwh = Math.max(0, mAkhir - mAwal);
    const bListrik = Math.round(kwh * tarif);
    const total = sewa + bListrik + air;

    const id = `inv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const jatuhTempo = tanggal_jatuh_tempo || new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString().split('T')[0];

    execute(
      `INSERT INTO kantin_tagihan (
        id, nomor_invoice, kios_id, periode_bulan, biaya_sewa_kios,
        meter_listrik_awal, meter_listrik_akhir, tarif_per_kwh, biaya_listrik,
        biaya_air_kebersihan, total_tagihan, tanggal_terbit, tanggal_jatuh_tempo,
        status_pembayaran, catatan
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        finalInvoiceNo,
        kios_id,
        periode_bulan,
        sewa,
        mAwal,
        mAkhir,
        tarif,
        bListrik,
        air,
        total,
        tanggal_terbit,
        jatuhTempo,
        'BELUM_BAYAR',
        catatan || null
      ]
    );

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'CREATE',
      module: 'Kantin',
      entity: 'kantin_tagihan',
      entity_id: id,
      new_value: JSON.stringify({ nomor_invoice: finalInvoiceNo, total, kios_id }),
      ip_address: req.ip,
      user_agent: req.headers['user-agent']
    });

    broadcastRealtimeEvent({
      type: 'KANTIN_UPDATE',
      module: 'kantin',
      action: 'CREATE',
      entityId: id,
      title: 'Tagihan Sewa Diterbitkan',
      message: `Invoice ${finalInvoiceNo} untuk ${kios.nama_kios} periode ${periode_bulan} sebesar Rp ${total.toLocaleString('id-ID')} telah diterbitkan.`
    });

    res.status(201).json({ message: 'Tagihan berhasil dibuat', id, total_tagihan: total });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal membuat tagihan: ' + err?.message });
  }
});

// PUT /api/kantin/tagihan/:id/bayar
router.put('/tagihan/:id/bayar', authenticateToken, requirePermission('barang.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { metode_bayar = 'QRIS', bukti_bayar_ref, catatan } = req.body;

    const invoice = queryOne<any>(
      `SELECT t.*, k.nama_kios 
       FROM kantin_tagihan t 
       JOIN kantin_kios k ON t.kios_id = k.id 
       WHERE t.id = ?`,
      [id]
    );

    if (!invoice) {
      return res.status(404).json({ error: 'Invoice tidak ditemukan' });
    }

    const tglBayar = new Date().toISOString().replace('T', ' ').substring(0, 19);

    execute(
      `UPDATE kantin_tagihan SET
        status_pembayaran = 'LUNAS',
        tanggal_bayar = ?,
        metode_bayar = ?,
        bukti_bayar_ref = ?,
        catatan = COALESCE(?, catatan),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [tglBayar, metode_bayar, bukti_bayar_ref || `TRX-${Date.now()}`, catatan || null, id]
    );

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'UPDATE',
      module: 'Kantin',
      entity: 'kantin_tagihan',
      entity_id: id,
      new_value: JSON.stringify({ status: 'LUNAS', metode_bayar, tanggal_bayar: tglBayar }),
      ip_address: req.ip,
      user_agent: req.headers['user-agent']
    });

    broadcastRealtimeEvent({
      type: 'KANTIN_UPDATE',
      module: 'kantin',
      action: 'UPDATE',
      entityId: id,
      title: 'Pembayaran Tagihan Diterima',
      message: `Tagihan ${invoice.nomor_invoice} (${invoice.nama_kios}) sebesar Rp ${invoice.total_tagihan.toLocaleString('id-ID')} telah LUNAS.`
    });

    res.json({ message: 'Pembayaran tagihan berhasil dicatat (LUNAS)' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mencatat pembayaran: ' + err?.message });
  }
});

// DELETE /api/kantin/tagihan/:id
router.delete('/tagihan/:id', authenticateToken, requirePermission('barang.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const tagihan = queryOne<any>('SELECT * FROM kantin_tagihan WHERE id = ?', [id]);
    if (!tagihan) return res.status(404).json({ error: 'Tagihan tidak ditemukan.' });
    softDeleteRecord('kantin_tagihan', id, `Tagihan ${tagihan.nomor_invoice}`, req.user!.id, req.user!.username);
    res.json({ message: 'Tagihan berhasil dihapus' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal menghapus tagihan: ' + err?.message });
  }
});

// POST /api/kantin/seed-default
router.post('/seed-default', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const invoices = queryAll<any>('SELECT id, nomor_invoice FROM kantin_tagihan');
    const inspections = queryAll<any>('SELECT id, nomor_inspeksi FROM kantin_inspeksi');
    const menus = queryAll<any>('SELECT id, nama_menu, kode_menu FROM kantin_menu');
    const kiosks = queryAll<any>('SELECT id, nama_kios, kode FROM kantin_kios');
    runTransaction(() => {
      invoices.forEach(item => softDeleteRecord('kantin_tagihan', item.id, `Tagihan ${item.nomor_invoice}`, req.user!.id, req.user!.username));
      inspections.forEach(item => softDeleteRecord('kantin_inspeksi', item.id, `Inspeksi ${item.nomor_inspeksi}`, req.user!.id, req.user!.username));
      menus.forEach(item => softDeleteRecord('kantin_menu', item.id, `${item.nama_menu} (${item.kode_menu})`, req.user!.id, req.user!.username));
      kiosks.forEach(item => softDeleteRecord('kantin_kios', item.id, `${item.nama_kios} (${item.kode})`, req.user!.id, req.user!.username));
    });
    // await seedKantinData();

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'CREATE',
      module: 'Kantin',
      entity: 'system',
      entity_id: 'seed-default',
      new_value: JSON.stringify({ action: 'RELOAD_KANTIN_SEED' }),
      ip_address: req.ip,
      user_agent: req.headers['user-agent']
    });

    broadcastRealtimeEvent({
      type: 'KANTIN_UPDATE',
      module: 'system',
      action: 'CREATE',
      entityId: 'all',
      title: 'Master Data Kantin Dimuat',
      message: 'Master data kios, menu pangan sehat, inspeksi sanitasi, dan tagihan kantin telah diperbarui.'
    });

    res.json({ message: 'Data master Kantin berhasil dimuat ulang.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memuat ulang data: ' + err?.message });
  }
});

export default router;
