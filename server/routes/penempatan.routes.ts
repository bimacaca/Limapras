import express, { Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne, execute, runTransaction } from '../db/database.js';
import { authenticateToken, requireAnyRole, AuthenticatedRequest } from '../auth/auth.js';
import { logAudit } from '../services/audit.service.js';
import { softDeleteRecord } from '../services/soft-delete.service.js';

const router = express.Router();

// Require authentication for all endpoints
router.use(authenticateToken);

// ==========================================
// 1. MASTER TAHUN AJARAN & JURUSAN ENDPOINTS
// ==========================================

// GET /api/penempatan-kelas/tahun-ajaran
router.get('/tahun-ajaran', (req: AuthenticatedRequest, res: Response) => {
  try {
    const list = query<any>(`
      SELECT ta.*,
             (SELECT COUNT(*) FROM penempatan_kelas pk WHERE pk.tahun_ajaran_id = ta.id) as total_kelas,
             (SELECT COUNT(DISTINCT ruangan_id) FROM penempatan_kelas pk WHERE pk.tahun_ajaran_id = ta.id) as total_ruangan_terpakai,
             (SELECT COALESCE(SUM(jumlah_siswa), 0) FROM penempatan_kelas pk WHERE pk.tahun_ajaran_id = ta.id) as total_siswa
      FROM tahun_ajaran ta
      ORDER BY ta.is_aktif DESC, ta.tahun DESC, ta.semester DESC
    `);
    res.json({ data: list });
  } catch (err: any) {
    console.error('Error fetching tahun ajaran:', err);
    res.status(500).json({ error: 'Gagal mengambil data tahun ajaran.' });
  }
});

// POST /api/penempatan-kelas/tahun-ajaran (Admin & Operator only)
router.post(
  '/tahun-ajaran',
  requireAnyRole(['ADMIN', 'OPERATOR']),
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const { tahun, semester, tanggal_mulai, tanggal_selesai, is_aktif, keterangan } = req.body;
      if (!tahun || !semester) {
        res.status(400).json({ error: 'Tahun dan semester wajib diisi (Contoh: 2026/2027, Ganjil).' });
        return;
      }

      const id = uuidv4();
      const nama = `${tahun} - ${semester}`;

      runTransaction(() => {
        if (is_aktif === 1 || is_aktif === true) {
          execute('UPDATE tahun_ajaran SET is_aktif = 0');
        }

        execute(
          `INSERT INTO tahun_ajaran (id, nama, tahun, semester, tanggal_mulai, tanggal_selesai, is_aktif, keterangan)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, nama, tahun, semester, tanggal_mulai || null, tanggal_selesai || null, is_aktif ? 1 : 0, keterangan || null]
        );
      });

      logAudit({
        userId: req.user?.id || 'system',
        username: req.user?.username || 'system',
        role: req.user?.role_name || 'UNKNOWN',
        action: 'CREATE',
        module: 'MasterData',
        entity: 'tahun_ajaran',
        entityId: id,
        newValue: { id, nama, tahun, semester },
        reason: `Menambahkan tahun ajaran baru: ${nama}`
      });

      const created = queryOne('SELECT * FROM tahun_ajaran WHERE id = ?', [id]);
      res.status(201).json({ message: 'Tahun ajaran berhasil ditambahkan.', data: created });
    } catch (err: any) {
      console.error('Error creating tahun ajaran:', err);
      res.status(500).json({ error: 'Gagal menambahkan tahun ajaran.' });
    }
  }
);

// PUT /api/penempatan-kelas/tahun-ajaran/:id/set-active (Admin & Operator only)
router.put(
  '/tahun-ajaran/:id/set-active',
  requireAnyRole(['ADMIN', 'OPERATOR']),
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const target = queryOne<any>('SELECT * FROM tahun_ajaran WHERE id = ?', [id]);
      if (!target) {
        res.status(404).json({ error: 'Tahun ajaran tidak ditemukan.' });
        return;
      }

      runTransaction(() => {
        execute('UPDATE tahun_ajaran SET is_aktif = 0');
        execute('UPDATE tahun_ajaran SET is_aktif = 1 WHERE id = ?', [id]);
      });

      logAudit({
        userId: req.user?.id || 'system',
        username: req.user?.username || 'system',
        role: req.user?.role_name || 'UNKNOWN',
        action: 'UPDATE',
        module: 'MasterData',
        entity: 'tahun_ajaran',
        entityId: id,
        reason: `Mengaktifkan tahun ajaran: ${target.nama}`
      });

      res.json({ message: `Tahun ajaran ${target.nama} berhasil diaktifkan.` });
    } catch (err: any) {
      console.error('Error setting active tahun ajaran:', err);
      res.status(500).json({ error: 'Gagal mengubah tahun ajaran aktif.' });
    }
  }
);

// GET /api/penempatan-kelas/jurusan
router.get('/jurusan', (req: AuthenticatedRequest, res: Response) => {
  try {
    const list = query<any>(`
      SELECT j.*,
             u.full_name as ketua_program_nama,
             (SELECT COUNT(*) FROM penempatan_kelas pk WHERE pk.jurusan_id = j.id) as total_kelas
      FROM jurusan j
      LEFT JOIN users u ON j.kepala_jurusan_id = u.id
      ORDER BY j.kode ASC
    `);
    res.json({ data: list });
  } catch (err: any) {
    console.error('Error fetching jurusan:', err);
    res.status(500).json({ error: 'Gagal mengambil data jurusan.' });
  }
});

// GET /api/penempatan-kelas/available-rooms
// Helper to see which rooms are available or occupied for a specific academic year
router.get('/available-rooms', (req: AuthenticatedRequest, res: Response) => {
  try {
    const { tahun_ajaran_id, exclude_penempatan_id } = req.query;

    let targetTaId = tahun_ajaran_id as string;
    if (!targetTaId) {
      const activeTa = queryOne<any>('SELECT id FROM tahun_ajaran WHERE is_aktif = 1 LIMIT 1');
      targetTaId = activeTa ? activeTa.id : '';
    }

    const rooms = query<any>(
      `
      SELECT r.id, r.kode, r.nama, r.lantai, r.kapasitas, r.status as ruangan_status, r.jenis as ruangan_jenis,
             g.id as gedung_id, g.nama as gedung_nama, g.kode as gedung_kode,
             pk.id as penempatan_id, pk.nama_kelas as occupied_by_kelas,
             pk.tingkat as occupied_by_tingkat, jur.singkatan as occupied_by_jurusan
      FROM ruangan r
      JOIN gedung g ON r.gedung_id = g.id
      LEFT JOIN penempatan_kelas pk ON r.id = pk.ruangan_id AND pk.tahun_ajaran_id = ? ${
        exclude_penempatan_id ? 'AND pk.id != ?' : ''
      }
      LEFT JOIN jurusan jur ON pk.jurusan_id = jur.id
      WHERE r.active = 1
      ORDER BY g.kode ASC, r.lantai ASC, r.nama ASC
    `,
      exclude_penempatan_id ? [targetTaId, exclude_penempatan_id] : [targetTaId]
    );

    res.json({ data: rooms });
  } catch (err: any) {
    console.error('Error fetching available rooms:', err);
    res.status(500).json({ error: 'Gagal mengambil data ketersediaan ruangan.' });
  }
});

// ==========================================
// 2. PENEMPATAN KELAS (CRUD & DETAILS)
// ==========================================

// GET /api/penempatan-kelas
// Accessible to all authenticated users (GURU, KEPALA_SEKOLAH, etc.)
router.get('/', (req: AuthenticatedRequest, res: Response) => {
  try {
    const { tahun_ajaran_id, jurusan_id, tingkat, gedung_id, search } = req.query;

    let sql = `
      SELECT pk.*,
             ta.nama as tahun_ajaran_nama, ta.is_aktif as tahun_ajaran_aktif,
             j.kode as jurusan_kode, j.singkatan as jurusan_singkatan, j.nama as jurusan_nama,
             r.nama as ruangan_nama, r.kode as ruangan_kode, r.lantai as ruangan_lantai,
             r.kapasitas as ruangan_kapasitas, r.status as ruangan_status, r.jenis as ruangan_jenis,
             g.id as gedung_id, g.nama as gedung_nama, g.kode as gedung_kode,
             u.full_name as wali_kelas_user_nama, u.nip_nis as wali_kelas_nip,
             u.phone as wali_kelas_phone, u.email as wali_kelas_email,
             (SELECT COUNT(*) FROM barang b WHERE b.ruangan_id = r.id AND b.active = 1) as total_aset_ruangan
      FROM penempatan_kelas pk
      JOIN tahun_ajaran ta ON pk.tahun_ajaran_id = ta.id
      JOIN jurusan j ON pk.jurusan_id = j.id
      JOIN ruangan r ON pk.ruangan_id = r.id
      JOIN gedung g ON r.gedung_id = g.id
      LEFT JOIN users u ON pk.wali_kelas_id = u.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (tahun_ajaran_id) {
      sql += ' AND pk.tahun_ajaran_id = ?';
      params.push(tahun_ajaran_id);
    } else {
      // Default to active academic year if not specified
      const activeTa = queryOne<any>('SELECT id FROM tahun_ajaran WHERE is_aktif = 1 LIMIT 1');
      if (activeTa) {
        sql += ' AND pk.tahun_ajaran_id = ?';
        params.push(activeTa.id);
      }
    }

    if (jurusan_id && jurusan_id !== 'all') {
      sql += ' AND pk.jurusan_id = ?';
      params.push(jurusan_id);
    }

    if (tingkat && tingkat !== 'all') {
      sql += ' AND pk.tingkat = ?';
      params.push(tingkat);
    }

    if (gedung_id && gedung_id !== 'all') {
      sql += ' AND g.id = ?';
      params.push(gedung_id);
    }

    if (search) {
      sql += ` AND (
        pk.nama_kelas LIKE ? OR
        r.nama LIKE ? OR
        r.kode LIKE ? OR
        g.nama LIKE ? OR
        pk.wali_kelas_nama LIKE ? OR
        u.full_name LIKE ?
      )`;
      const s = `%${search}%`;
      params.push(s, s, s, s, s, s);
    }

    sql += ' ORDER BY pk.tingkat ASC, j.singkatan ASC, pk.nama_kelas ASC';

    const list = query<any>(sql, params);
    res.json({ data: list });
  } catch (err: any) {
    console.error('Error fetching penempatan kelas:', err);
    res.status(500).json({ error: 'Gagal mengambil data penempatan kelas.' });
  }
});

// GET /api/penempatan-kelas/:id (Detail view including room inventory assets)
router.get('/:id', (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const detail = queryOne<any>(
      `
      SELECT pk.*,
             ta.nama as tahun_ajaran_nama, ta.is_aktif as tahun_ajaran_aktif,
             ta.tahun as tahun_ajaran_tahun, ta.semester as tahun_ajaran_semester,
             j.kode as jurusan_kode, j.singkatan as jurusan_singkatan, j.nama as jurusan_nama,
             j.deskripsi as jurusan_deskripsi,
             r.nama as ruangan_nama, r.kode as ruangan_kode, r.lantai as ruangan_lantai,
             r.kapasitas as ruangan_kapasitas, r.status as ruangan_status, r.jenis as ruangan_jenis,
             r.fasilitas as ruangan_fasilitas,
             g.id as gedung_id, g.nama as gedung_nama, g.kode as gedung_kode,
             u.full_name as wali_kelas_user_nama, u.nip_nis as wali_kelas_nip,
             u.phone as wali_kelas_phone, u.email as wali_kelas_email
      FROM penempatan_kelas pk
      JOIN tahun_ajaran ta ON pk.tahun_ajaran_id = ta.id
      JOIN jurusan j ON pk.jurusan_id = j.id
      JOIN ruangan r ON pk.ruangan_id = r.id
      JOIN gedung g ON r.gedung_id = g.id
      LEFT JOIN users u ON pk.wali_kelas_id = u.id
      WHERE pk.id = ?
    `,
      [id]
    );

    if (!detail) {
      res.status(404).json({ error: 'Data penempatan kelas tidak ditemukan.' });
      return;
    }

    // Get all assets/inventory registered in this room
    const assets = query<any>(
      `
      SELECT b.id, b.kode_barang, b.nama_barang, b.merk, b.kondisi,
             b.status_operasional, b.jumlah, b.nilai_perolehan,
             k.nama as kategori_nama
      FROM barang b
      LEFT JOIN kategori_barang k ON b.kategori_id = k.id
      WHERE b.ruangan_id = ? AND b.active = 1
      ORDER BY b.nama_barang ASC
    `,
      [detail.ruangan_id]
    );

    detail.ruangan_aset = assets;
    detail.total_aset = assets.length;

    res.json({ data: detail });
  } catch (err: any) {
    console.error('Error fetching penempatan detail:', err);
    res.status(500).json({ error: 'Gagal mengambil rincian penempatan kelas.' });
  }
});

// POST /api/penempatan-kelas (Admin & Operator only)
router.post(
  '/',
  requireAnyRole(['ADMIN', 'OPERATOR']),
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const {
        tahun_ajaran_id,
        tingkat,
        jurusan_id,
        nama_kelas,
        ruangan_id,
        wali_kelas_id,
        wali_kelas_nama,
        jumlah_siswa,
        keterangan,
        force_override
      } = req.body;

      if (!tahun_ajaran_id || !tingkat || !jurusan_id || !namaKelas(nama_kelas) || !ruangan_id) {
        res.status(400).json({ error: 'Data wajib tidak lengkap. Periksa tahun ajaran, tingkat, jurusan, nama kelas, dan ruangan.' });
        return;
      }

      function namaKelas(n: any): boolean {
        return !!(n && String(n).trim());
      }

      // Check if room is already occupied in this academic year
      const existingRoomAllocation = queryOne<any>(
        'SELECT * FROM penempatan_kelas WHERE tahun_ajaran_id = ? AND ruangan_id = ?',
        [tahun_ajaran_id, ruangan_id]
      );

      if (existingRoomAllocation && !force_override) {
        res.status(409).json({
          error: `Ruangan ini telah ditempati oleh kelas "${existingRoomAllocation.nama_kelas}". Gunakan force_override jika ingin mengganti alokasi.`,
          conflict: existingRoomAllocation
        });
        return;
      }

      // Check if class name is already registered in this academic year
      const existingClassName = queryOne<any>(
        'SELECT * FROM penempatan_kelas WHERE tahun_ajaran_id = ? AND LOWER(nama_kelas) = LOWER(?)',
        [tahun_ajaran_id, String(nama_kelas).trim()]
      );

      if (existingClassName && !force_override) {
        res.status(409).json({
          error: `Nama kelas "${nama_kelas}" sudah terdaftar pada tahun ajaran ini.`,
          conflict: existingClassName
        });
        return;
      }

      const id = uuidv4();

      runTransaction(() => {
        // If force_override, remove or reassign previous conflicts
        if (existingRoomAllocation && force_override) {
          softDeleteRecord('penempatan_kelas', existingRoomAllocation.id, `Penempatan kelas ${existingRoomAllocation.nama_kelas}`, req.user!.id, req.user!.username);
        }
        if (existingClassName && force_override && (!existingRoomAllocation || existingClassName.id !== existingRoomAllocation.id)) {
          softDeleteRecord('penempatan_kelas', existingClassName.id, `Penempatan kelas ${existingClassName.nama_kelas}`, req.user!.id, req.user!.username);
        }

        execute(
          `INSERT INTO penempatan_kelas (
            id, tahun_ajaran_id, tingkat, jurusan_id, nama_kelas, ruangan_id,
            wali_kelas_id, wali_kelas_nama, jumlah_siswa, keterangan
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            tahun_ajaran_id,
            tingkat,
            jurusan_id,
            String(nama_kelas).trim(),
            ruangan_id,
            wali_kelas_id || null,
            wali_kelas_nama || null,
            Number(jumlah_siswa) || 36,
            keterangan || null
          ]
        );
      });

      logAudit({
        userId: req.user?.id || 'system',
        username: req.user?.username || 'system',
        role: req.user?.role_name || 'UNKNOWN',
        action: 'CREATE',
        module: 'Ruangan',
        entity: 'penempatan_kelas',
        entityId: id,
        newValue: { id, nama_kelas, tingkat, ruangan_id, tahun_ajaran_id },
        reason: `Menetapkan ruangan untuk kelas ${nama_kelas}`
      });

      const created = queryOne('SELECT * FROM penempatan_kelas WHERE id = ?', [id]);
      res.status(201).json({ message: 'Penempatan kelas berhasil ditetapkan.', data: created });
    } catch (err: any) {
      console.error('Error saving penempatan kelas:', err);
      res.status(500).json({ error: 'Gagal menetapkan penempatan kelas: ' + (err?.message || '') });
    }
  }
);

// PUT /api/penempatan-kelas/:id (Admin & Operator only)
router.put(
  '/:id',
  requireAnyRole(['ADMIN', 'OPERATOR']),
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const existing = queryOne<any>('SELECT * FROM penempatan_kelas WHERE id = ?', [id]);
      if (!existing) {
        res.status(404).json({ error: 'Data penempatan kelas tidak ditemukan.' });
        return;
      }

      const {
        tahun_ajaran_id,
        tingkat,
        jurusan_id,
        nama_kelas,
        ruangan_id,
        wali_kelas_id,
        wali_kelas_nama,
        jumlah_siswa,
        keterangan,
        force_override
      } = req.body;

      const targetTaId = tahun_ajaran_id || existing.tahun_ajaran_id;
      const targetRoomId = ruangan_id || existing.ruangan_id;
      const targetNamaKelas = nama_kelas ? String(nama_kelas).trim() : existing.nama_kelas;

      // Check conflict with other placements
      const conflictRoom = queryOne<any>(
        'SELECT * FROM penempatan_kelas WHERE tahun_ajaran_id = ? AND ruangan_id = ? AND id != ?',
        [targetTaId, targetRoomId, id]
      );

      if (conflictRoom && !force_override) {
        res.status(409).json({
          error: `Ruangan ini telah ditempati oleh kelas "${conflictRoom.nama_kelas}".`,
          conflict: conflictRoom
        });
        return;
      }

      runTransaction(() => {
        if (conflictRoom && force_override) {
          softDeleteRecord('penempatan_kelas', conflictRoom.id, `Penempatan kelas ${conflictRoom.nama_kelas}`, req.user!.id, req.user!.username);
        }

        execute(
          `UPDATE penempatan_kelas SET
            tahun_ajaran_id = ?,
            tingkat = ?,
            jurusan_id = ?,
            nama_kelas = ?,
            ruangan_id = ?,
            wali_kelas_id = ?,
            wali_kelas_nama = ?,
            jumlah_siswa = ?,
            keterangan = ?,
            updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [
            targetTaId,
            tingkat || existing.tingkat,
            jurusan_id || existing.jurusan_id,
            targetNamaKelas,
            targetRoomId,
            wali_kelas_id !== undefined ? (wali_kelas_id || null) : existing.wali_kelas_id,
            wali_kelas_nama !== undefined ? (wali_kelas_nama || null) : existing.wali_kelas_nama,
            jumlah_siswa !== undefined ? Number(jumlah_siswa) : existing.jumlah_siswa,
            keterangan !== undefined ? (keterangan || null) : existing.keterangan,
            id
          ]
        );
      });

      logAudit({
        userId: req.user?.id || 'system',
        username: req.user?.username || 'system',
        role: req.user?.role_name || 'UNKNOWN',
        action: 'UPDATE',
        module: 'Ruangan',
        entity: 'penempatan_kelas',
        entityId: id,
        oldValue: existing,
        newValue: req.body,
        reason: `Memperbarui data penempatan kelas ${targetNamaKelas}`
      });

      const updated = queryOne('SELECT * FROM penempatan_kelas WHERE id = ?', [id]);
      res.json({ message: 'Penempatan kelas berhasil diperbarui.', data: updated });
    } catch (err: any) {
      console.error('Error updating penempatan kelas:', err);
      res.status(500).json({ error: 'Gagal memperbarui penempatan kelas.' });
    }
  }
);

// DELETE /api/penempatan-kelas/:id (Admin & Operator only)
router.delete(
  '/:id',
  requireAnyRole(['ADMIN', 'OPERATOR']),
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const existing = queryOne<any>('SELECT * FROM penempatan_kelas WHERE id = ?', [id]);
      if (!existing) {
        res.status(404).json({ error: 'Data penempatan kelas tidak ditemukan.' });
        return;
      }

      runTransaction(() => {
        softDeleteRecord('penempatan_kelas', id, `Penempatan kelas ${existing.nama_kelas}`, req.user!.id, req.user!.username);
      });

      logAudit({
        userId: req.user?.id || 'system',
        username: req.user?.username || 'system',
        role: req.user?.role_name || 'UNKNOWN',
        action: 'DELETE',
        module: 'Ruangan',
        entity: 'penempatan_kelas',
        entityId: id,
        oldValue: existing,
        reason: `Menghapus penempatan ruangan kelas ${existing.nama_kelas}`
      });

      res.json({ message: `Penempatan kelas "${existing.nama_kelas}" berhasil dihapus.` });
    } catch (err: any) {
      console.error('Error deleting penempatan kelas:', err);
      res.status(500).json({ error: 'Gagal menghapus penempatan kelas.' });
    }
  }
);

// POST /api/penempatan-kelas/salin-periode (Batch Rollover / Copy to new TA)
router.post(
  '/salin-periode',
  requireAnyRole(['ADMIN', 'OPERATOR']),
  (req: AuthenticatedRequest, res: Response) => {
    try {
      const { source_tahun_ajaran_id, target_tahun_ajaran_id, mode_kenaikan } = req.body;

      if (!source_tahun_ajaran_id || !target_tahun_ajaran_id) {
        res.status(400).json({ error: 'Tahun ajaran asal dan tujuan wajib dipilih.' });
        return;
      }

      if (source_tahun_ajaran_id === target_tahun_ajaran_id) {
        res.status(400).json({ error: 'Tahun ajaran asal dan tujuan tidak boleh sama.' });
        return;
      }

      const sourceRecords = query<any>(
        'SELECT * FROM penempatan_kelas WHERE tahun_ajaran_id = ?',
        [source_tahun_ajaran_id]
      );

      if (sourceRecords.length === 0) {
        res.status(404).json({ error: 'Tidak ada data penempatan kelas pada tahun ajaran sumber.' });
        return;
      }

      let copiedCount = 0;
      let skippedCount = 0;

      runTransaction(() => {
        for (const item of sourceRecords) {
          let newTingkat = item.tingkat;
          let newNamaKelas = item.nama_kelas;

          // If mode_kenaikan is 'NAIK_TINGKAT' (X -> XI, XI -> XII, XII omitted or archived)
          if (mode_kenaikan === 'NAIK_TINGKAT') {
            if (item.tingkat === 'X') {
              newTingkat = 'XI';
              newNamaKelas = item.nama_kelas.replace(/\bX\b/g, 'XI');
            } else if (item.tingkat === 'XI') {
              newTingkat = 'XII';
              newNamaKelas = item.nama_kelas.replace(/\bXI\b/g, 'XII');
            } else {
              // Kelas XII lulus, dilewati
              skippedCount++;
              continue;
            }
          }

          // Check if target already has this room or class
          const exists = queryOne(
            'SELECT id FROM penempatan_kelas WHERE tahun_ajaran_id = ? AND (ruangan_id = ? OR LOWER(nama_kelas) = LOWER(?))',
            [target_tahun_ajaran_id, item.ruangan_id, newNamaKelas]
          );

          if (exists) {
            skippedCount++;
            continue;
          }

          const newId = uuidv4();
          execute(
            `INSERT INTO penempatan_kelas (
              id, tahun_ajaran_id, tingkat, jurusan_id, nama_kelas, ruangan_id,
              wali_kelas_id, wali_kelas_nama, jumlah_siswa, keterangan
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              newId,
              target_tahun_ajaran_id,
              newTingkat,
              item.jurusan_id,
              newNamaKelas,
              item.ruangan_id,
              item.wali_kelas_id,
              item.wali_kelas_nama,
              item.jumlah_siswa,
              item.keterangan
            ]
          );
          copiedCount++;
        }
      });

      logAudit({
        userId: req.user?.id || 'system',
        username: req.user?.username || 'system',
        role: req.user?.role_name || 'UNKNOWN',
        action: 'CREATE',
        module: 'Ruangan',
        entity: 'penempatan_kelas',
        reason: `Menyalin ${copiedCount} penempatan kelas dari TA ${source_tahun_ajaran_id} ke ${target_tahun_ajaran_id} (Dilewati: ${skippedCount})`
      });

      res.json({
        message: `Berhasil menyalin ${copiedCount} penempatan kelas. (${skippedCount} dilewati karena bentrok/lulus).`,
        copiedCount,
        skippedCount
      });
    } catch (err: any) {
      console.error('Error copying penempatan kelas:', err);
      res.status(500).json({ error: 'Gagal menyalin periode penempatan kelas.' });
    }
  }
);

export default router;
