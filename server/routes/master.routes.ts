import express from 'express';
import { query, queryOne, execute } from '../db/database.js';
import { authenticateToken, requirePermission, AuthenticatedRequest } from '../auth/auth.js';
import { logAudit } from '../services/audit.service.js';
import { broadcastRuanganChange } from '../realtime.js';
import { softDeleteRecord } from '../services/soft-delete.service.js';

const router = express.Router();

// GET /api/master/summary and /api/master/initial-data (Dropdowns data helper)
const getMasterSummaryHandler = (req: express.Request, res: express.Response) => {
  try {
    const categories = query('SELECT * FROM kategori_barang ORDER BY nama ASC');
    const buildings = query('SELECT * FROM gedung ORDER BY kode ASC');
    const rooms = query(`
      SELECT r.*, g.nama as gedung_nama, g.kode as gedung_kode 
      FROM ruangan r 
      JOIN gedung g ON r.gedung_id = g.id 
      WHERE r.active = 1 
      ORDER BY g.kode ASC, r.kode ASC
    `);
    const users = query('SELECT id, full_name, username, nip_nis, phone, email, department, role_id FROM users WHERE status = "ACTIVE" ORDER BY full_name ASC');
    const roles = query('SELECT id, name, display_name, description FROM roles');
    const jurusans = query(`
      SELECT j.*,
             u.full_name as kepala_jurusan_nama,
             u.nip_nis as kepala_jurusan_nip,
             u.phone as kepala_jurusan_phone,
             u.email as kepala_jurusan_email,
             (SELECT COUNT(*) FROM penempatan_kelas pk WHERE pk.jurusan_id = j.id AND pk.status = 'AKTIF') as total_kelas,
             (SELECT COALESCE(SUM(pk.jumlah_siswa), 0) FROM penempatan_kelas pk WHERE pk.jurusan_id = j.id AND pk.status = 'AKTIF') as total_siswa
      FROM jurusan j
      LEFT JOIN users u ON j.kepala_jurusan_id = u.id
      ORDER BY j.kode ASC
    `);

    res.json({
      categories,
      kategori: categories,
      buildings,
      gedung: buildings,
      rooms,
      ruangan: rooms,
      users,
      roles,
      jurusans,
      jurusan: jurusans
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil data master.' });
  }
};

router.get('/summary', authenticateToken, getMasterSummaryHandler);
router.get('/initial-data', authenticateToken, getMasterSummaryHandler);

// GET /api/master/roles
router.get('/roles', authenticateToken, (req, res) => {
  try {
    const roles = query('SELECT id, name, display_name, description FROM roles');
    res.json({ data: roles });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil data roles.' });
  }
});

// GET /api/master/kategori
router.get('/kategori', authenticateToken, (req, res) => {
  const list = query(`
    SELECT k.*, (SELECT COUNT(*) FROM barang b WHERE b.kategori_id = k.id AND b.active = 1) as total_aset
    FROM kategori_barang k
    ORDER BY k.kode ASC
  `);
  res.json({ data: list });
});

// POST /api/master/kategori
router.post('/kategori', authenticateToken, requirePermission('master.manage'), (req: AuthenticatedRequest, res) => {
  const { kode, nama, deskripsi } = req.body;
  if (!kode || !nama) {
    res.status(400).json({ error: 'Kode dan nama kategori wajib diisi.' });
    return;
  }
  const id = `kat-${Date.now()}`;
  execute('INSERT INTO kategori_barang (id, kode, nama, deskripsi) VALUES (?, ?, ?, ?)', [id, kode, nama, deskripsi || null]);
  
  logAudit({
    userId: req.user!.id,
    username: req.user!.username,
    role: req.user!.role_name,
    action: 'CREATE',
    module: 'MasterData',
    entity: 'kategori_barang',
    entityId: id,
    newValue: { kode, nama },
    status: 'SUCCESS',
    reason: 'Tambah kategori barang baru'
  });

  res.status(201).json({ message: 'Kategori berhasil ditambahkan.', id });
});

// PUT /api/master/kategori/:id
router.put('/kategori/:id', authenticateToken, requirePermission('master.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { kode, nama, deskripsi } = req.body;

    execute(
      'UPDATE kategori_barang SET kode = COALESCE(?, kode), nama = COALESCE(?, nama), deskripsi = COALESCE(?, deskripsi) WHERE id = ?',
      [kode, nama, deskripsi, id]
    );

    res.json({ message: 'Data kategori berhasil diperbarui.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memperbarui kategori.' });
  }
});

// DELETE /api/master/kategori/:id
router.delete('/kategori/:id', authenticateToken, requirePermission('master.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const count = queryOne<{ total: number }>('SELECT COUNT(*) as total FROM barang WHERE kategori_id = ? AND active = 1', [id]);
    if (count && count.total > 0) {
      res.status(400).json({ error: `Kategori ini tidak dapat dihapus karena masih digunakan oleh ${count.total} aset aktif.` });
      return;
    }

    const kategori = queryOne<{ id: string; nama: string; kode: string }>('SELECT * FROM kategori_barang WHERE id = ?', [id]);
    if (!kategori) {
      res.status(404).json({ error: 'Kategori tidak ditemukan.' });
      return;
    }
    softDeleteRecord('kategori_barang', id, `${kategori.nama} (${kategori.kode})`, req.user!.id, req.user!.username);
    res.json({ message: 'Kategori berhasil dihapus.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal menghapus kategori.' });
  }
});

// GET /api/master/gedung
router.get('/gedung', authenticateToken, (req, res) => {
  const list = query(`
    SELECT g.*, 
           (SELECT COUNT(*) FROM ruangan r WHERE r.gedung_id = g.id AND (r.active = 1 OR r.active IS NULL OR r.active != 0)) as total_ruangan
    FROM gedung g
    ORDER BY g.kode ASC
  `);
  res.json({ data: list });
});

// GET /api/master/gedung/:id (Detail gedung dengan daftar ruangan & statistik aset)
router.get('/gedung/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const building = queryOne<any>(`
      SELECT g.*,
             (SELECT COUNT(*) FROM ruangan r WHERE r.gedung_id = g.id AND (r.active = 1 OR r.active IS NULL OR r.active != 0)) as total_ruangan
      FROM gedung g
      WHERE g.id = ? OR g.id = TRIM(?)
    `, [id, id]);

    if (!building) {
      res.status(404).json({ error: 'Gedung tidak ditemukan.' });
      return;
    }

    // Ambil daftar ruangan di gedung ini
    const rooms = query<any>(`
      SELECT r.*,
             u.full_name as penanggung_jawab_nama,
             (SELECT COUNT(*) FROM barang b WHERE b.ruangan_id = r.id AND (b.active = 1 OR b.active IS NULL OR b.active != 0)) as total_barang,
             (SELECT COALESCE(SUM(b.total_harga), 0) FROM barang b WHERE b.ruangan_id = r.id AND (b.active = 1 OR b.active IS NULL OR b.active != 0)) as total_nilai_aset
      FROM ruangan r
      LEFT JOIN users u ON r.penanggung_jawab_id = u.id
      WHERE (r.gedung_id = ? OR r.gedung_id = TRIM(?)) AND (r.active = 1 OR r.active IS NULL OR r.active != 0)
      ORDER BY r.lantai ASC, r.kode ASC
    `, [id, id]);

    // Hitung total aset di seluruh gedung
    const totalAssets = rooms.reduce((sum, r) => sum + (Number(r.total_barang) || 0), 0);
    const totalAssetValue = rooms.reduce((sum, r) => sum + (Number(r.total_nilai_aset) || 0), 0);
    const totalCapacity = rooms.reduce((sum, r) => sum + (Number(r.kapasitas) || 0), 0);

    res.json({
      data: {
        ...building,
        total_aset: totalAssets,
        total_nilai_aset: totalAssetValue,
        total_kapasitas: totalCapacity,
        ruangan: rooms
      }
    });
  } catch (err: any) {
    console.error('Error fetching gedung detail:', err);
    res.status(500).json({ error: 'Gagal mengambil detail gedung.' });
  }
});

// POST /api/master/gedung
router.post('/gedung', authenticateToken, requirePermission('master.manage'), (req: AuthenticatedRequest, res) => {
  const { kode, nama, total_lantai = 1, deskripsi } = req.body;
  if (!kode || !nama) {
    res.status(400).json({ error: 'Kode dan nama gedung wajib diisi.' });
    return;
  }
  const id = `gdg-${Date.now()}`;
  execute('INSERT INTO gedung (id, kode, nama, total_lantai, deskripsi) VALUES (?, ?, ?, ?, ?)', [id, kode, nama, Number(total_lantai), deskripsi || null]);

  broadcastRuanganChange('CREATE', { id, kode, nama, total_lantai, deskripsi }, `Gedung baru '${nama}' (${kode}) telah ditambahkan.`);

  res.status(201).json({ message: 'Gedung berhasil ditambahkan.', id });
});

// PUT /api/master/gedung/:id
router.put('/gedung/:id', authenticateToken, requirePermission('master.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { kode, nama, total_lantai, deskripsi } = req.body;

    execute(
      'UPDATE gedung SET kode = COALESCE(?, kode), nama = COALESCE(?, nama), total_lantai = COALESCE(?, total_lantai), deskripsi = COALESCE(?, deskripsi) WHERE id = ?',
      [kode, nama, total_lantai !== undefined ? Number(total_lantai) : null, deskripsi, id]
    );

    broadcastRuanganChange('UPDATE', { id, kode, nama, total_lantai, deskripsi }, `Data gedung '${nama || id}' telah diperbarui.`);

    res.json({ message: 'Data gedung berhasil diperbarui.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memperbarui gedung.' });
  }
});

// DELETE /api/master/gedung/:id
router.delete('/gedung/:id', authenticateToken, requirePermission('master.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const count = queryOne<{ total: number }>('SELECT COUNT(*) as total FROM ruangan WHERE gedung_id = ? AND active = 1', [id]);
    if (count && count.total > 0) {
      res.status(400).json({ error: `Gedung ini tidak dapat dihapus karena masih menampung ${count.total} ruangan aktif.` });
      return;
    }

    const gedung = queryOne<{ id: string; nama: string; kode: string }>('SELECT * FROM gedung WHERE id = ?', [id]);
    if (!gedung) {
      res.status(404).json({ error: 'Gedung tidak ditemukan.' });
      return;
    }
    softDeleteRecord('gedung', id, `${gedung.nama} (${gedung.kode})`, req.user!.id, req.user!.username);
    broadcastRuanganChange('DELETE', { id }, 'Data gedung telah dihapus.');
    res.json({ message: 'Gedung berhasil dihapus.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal menghapus gedung.' });
  }
});

// ========================================================
// MASTER JURUSAN / PROGRAM KEAHLIAN & KEPALA JURUSAN
// ========================================================

// GET /api/master/teachers (List active teachers and staff for Kajur/PIC assignment)
router.get('/teachers', authenticateToken, (req, res) => {
  try {
    const list = query(`
      SELECT u.id, u.username, u.full_name, u.nip_nis, u.phone, u.email, u.department,
             r.name as role_name, r.display_name as role_display_name
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE u.status = 'ACTIVE'
      ORDER BY u.full_name ASC
    `);
    res.json({ data: list });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil data tenaga pendidik/karyawan.' });
  }
});

// GET /api/master/jurusan
router.get('/jurusan', authenticateToken, (req, res) => {
  try {
    const list = query(`
      SELECT j.*,
             u.full_name as kepala_jurusan_nama,
             u.nip_nis as kepala_jurusan_nip,
             u.phone as kepala_jurusan_phone,
             u.email as kepala_jurusan_email,
             (SELECT COUNT(*) FROM penempatan_kelas pk WHERE pk.jurusan_id = j.id AND pk.status = 'AKTIF') as total_kelas,
             (SELECT COALESCE(SUM(pk.jumlah_siswa), 0) FROM penempatan_kelas pk WHERE pk.jurusan_id = j.id AND pk.status = 'AKTIF') as total_siswa
      FROM jurusan j
      LEFT JOIN users u ON j.kepala_jurusan_id = u.id
      ORDER BY j.kode ASC
    `);
    res.json({ data: list });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil data master jurusan.' });
  }
});

// GET /api/master/jurusan/:id (Detail jurusan with active classes)
router.get('/jurusan/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const jur = queryOne<any>(`
      SELECT j.*,
             u.full_name as kepala_jurusan_nama,
             u.nip_nis as kepala_jurusan_nip,
             u.phone as kepala_jurusan_phone,
             u.email as kepala_jurusan_email,
             (SELECT COUNT(*) FROM penempatan_kelas pk WHERE pk.jurusan_id = j.id AND pk.status = 'AKTIF') as total_kelas,
             (SELECT COALESCE(SUM(pk.jumlah_siswa), 0) FROM penempatan_kelas pk WHERE pk.jurusan_id = j.id AND pk.status = 'AKTIF') as total_siswa
      FROM jurusan j
      LEFT JOIN users u ON j.kepala_jurusan_id = u.id
      WHERE j.id = ?
    `, [id]);

    if (!jur) {
      res.status(404).json({ error: 'Jurusan tidak ditemukan.' });
      return;
    }

    const classes = query(`
      SELECT pk.*, r.nama as ruangan_nama, r.kode as ruangan_kode, g.nama as gedung_nama,
             ta.nama as tahun_ajaran_nama, ta.is_aktif as tahun_ajaran_aktif
      FROM penempatan_kelas pk
      LEFT JOIN ruangan r ON pk.ruangan_id = r.id
      LEFT JOIN gedung g ON r.gedung_id = g.id
      LEFT JOIN tahun_ajaran ta ON pk.tahun_ajaran_id = ta.id
      WHERE pk.jurusan_id = ?
      ORDER BY ta.is_aktif DESC, pk.tingkat ASC, pk.nama_kelas ASC
    `, [id]);

    res.json({
      data: {
        ...jur,
        classes
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil detail jurusan.' });
  }
});

// POST /api/master/jurusan
router.post('/jurusan', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { kode, nama, singkatan, deskripsi, kepala_jurusan_id } = req.body;
    if (!kode || !nama || !singkatan) {
      res.status(400).json({ error: 'Kode, nama jurusan, dan singkatan wajib diisi.' });
      return;
    }

    const existing = queryOne('SELECT id FROM jurusan WHERE kode = ? OR singkatan = ?', [kode.trim().toUpperCase(), singkatan.trim().toUpperCase()]);
    if (existing) {
      res.status(400).json({ error: 'Kode atau singkatan jurusan sudah digunakan.' });
      return;
    }

    const cleanSingkatan = singkatan.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const id = `jur-${cleanSingkatan || 'item'}-${Date.now()}`;
    
    execute(
      'INSERT INTO jurusan (id, kode, nama, singkatan, deskripsi, kepala_jurusan_id) VALUES (?, ?, ?, ?, ?, ?)',
      [
        id,
        kode.trim().toUpperCase(),
        nama.trim(),
        singkatan.trim().toUpperCase(),
        deskripsi?.trim() || null,
        kepala_jurusan_id || null
      ]
    );

    logAudit({
      userId: req.user?.id || 'system',
      username: req.user?.username || 'system',
      role: req.user?.role_name || 'UNKNOWN',
      action: 'CREATE',
      module: 'MasterData',
      entity: 'jurusan',
      entityId: id,
      newValue: { id, kode, nama, singkatan, kepala_jurusan_id },
      status: 'SUCCESS',
      reason: `Menambahkan program keahlian baru: ${nama} (${singkatan})`
    });

    const created = queryOne(`
      SELECT j.*, u.full_name as kepala_jurusan_nama, u.nip_nis as kepala_jurusan_nip
      FROM jurusan j
      LEFT JOIN users u ON j.kepala_jurusan_id = u.id
      WHERE j.id = ?
    `, [id]);

    res.status(201).json({ message: 'Program keahlian berhasil ditambahkan.', data: created, id });
  } catch (err: any) {
    console.error('Error creating jurusan:', err);
    res.status(500).json({ error: err.message || 'Gagal menambahkan jurusan.' });
  }
});

// PUT /api/master/jurusan/:id
router.put('/jurusan/:id', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { kode, nama, singkatan, deskripsi, kepala_jurusan_id } = req.body;

    if (!kode || !nama || !singkatan) {
      res.status(400).json({ error: 'Kode, nama jurusan, dan singkatan wajib diisi.' });
      return;
    }

    const existing = queryOne('SELECT id FROM jurusan WHERE (kode = ? OR singkatan = ?) AND id != ?', [kode.trim().toUpperCase(), singkatan.trim().toUpperCase(), id]);
    if (existing) {
      res.status(400).json({ error: 'Kode atau singkatan jurusan sudah digunakan oleh program keahlian lain.' });
      return;
    }

    const oldJur = queryOne('SELECT * FROM jurusan WHERE id = ?', [id]);
    if (!oldJur) {
      res.status(404).json({ error: 'Jurusan tidak ditemukan.' });
      return;
    }

    execute(
      'UPDATE jurusan SET kode = ?, nama = ?, singkatan = ?, deskripsi = ?, kepala_jurusan_id = ? WHERE id = ?',
      [
        kode.trim().toUpperCase(),
        nama.trim(),
        singkatan.trim().toUpperCase(),
        deskripsi?.trim() || null,
        kepala_jurusan_id || null,
        id
      ]
    );

    logAudit({
      userId: req.user?.id || 'system',
      username: req.user?.username || 'system',
      role: req.user?.role_name || 'UNKNOWN',
      action: 'UPDATE',
      module: 'MasterData',
      entity: 'jurusan',
      entityId: id,
      oldValue: oldJur,
      newValue: { kode, nama, singkatan, deskripsi, kepala_jurusan_id },
      status: 'SUCCESS',
      reason: `Memperbarui data program keahlian: ${nama}`
    });

    const updated = queryOne(`
      SELECT j.*, u.full_name as kepala_jurusan_nama, u.nip_nis as kepala_jurusan_nip
      FROM jurusan j
      LEFT JOIN users u ON j.kepala_jurusan_id = u.id
      WHERE j.id = ?
    `, [id]);

    res.json({ message: 'Data jurusan / program keahlian berhasil diperbarui.', data: updated });
  } catch (err: any) {
    console.error('Error updating jurusan:', err);
    res.status(500).json({ error: err.message || 'Gagal memperbarui jurusan.' });
  }
});

// DELETE /api/master/jurusan/:id
router.delete('/jurusan/:id', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const count = queryOne<{ total: number }>('SELECT COUNT(*) as total FROM penempatan_kelas WHERE jurusan_id = ?', [id]);
    if (count && count.total > 0) {
      res.status(400).json({
        error: `Jurusan ini tidak dapat dihapus karena masih terhubung dengan ${count.total} rombel kelas penempatan ruangan.`
      });
      return;
    }

    const target = queryOne<any>('SELECT * FROM jurusan WHERE id = ?', [id]);
    if (!target) {
      res.status(404).json({ error: 'Jurusan tidak ditemukan.' });
      return;
    }

    softDeleteRecord('jurusan', id, `${target.nama} (${target.singkatan})`, req.user?.id || 'system', req.user?.username || 'system');

    logAudit({
      userId: req.user?.id || 'system',
      username: req.user?.username || 'system',
      role: req.user?.role_name || 'UNKNOWN',
      action: 'DELETE',
      module: 'MasterData',
      entity: 'jurusan',
      entityId: id,
      oldValue: target,
      status: 'SUCCESS',
      reason: `Menghapus program keahlian: ${target.nama} (${target.singkatan})`
    });

    res.json({ message: `Jurusan ${target.nama} berhasil dihapus.` });
  } catch (err: any) {
    console.error('Error deleting jurusan:', err);
    res.status(500).json({ error: err.message || 'Gagal menghapus jurusan.' });
  }
});

export default router;
