import express from 'express';
import { query, queryOne, execute, runTransaction } from '../db/database.js';
import { authenticateToken, requirePermission, AuthenticatedRequest } from '../auth/auth.js';
import { logAudit } from '../services/audit.service.js';
import { broadcastPengadaanChange, broadcastBarangChange } from '../realtime.js';

const router = express.Router();

// GET /api/pengadaan
router.get('/', authenticateToken, (req, res) => {
  try {
    const list = query(`
      SELECT p.*, u.full_name as creator_nama,
             (SELECT COUNT(*) FROM barang b WHERE b.pengadaan_id = p.id AND b.active = 1) as total_unit_terdaftar
      FROM pengadaan p
      LEFT JOIN users u ON p.created_by = u.id
      ORDER BY p.tanggal DESC, p.created_at DESC
    `);
    res.json({ data: list });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil data pengadaan.' });
  }
});

// GET /api/pengadaan/:id
router.get('/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const item = queryOne(`
      SELECT p.*, u.full_name as creator_nama
      FROM pengadaan p
      LEFT JOIN users u ON p.created_by = u.id
      WHERE p.id = ?
    `, [id]);

    if (!item) {
      res.status(404).json({ error: 'Data pengadaan tidak ditemukan.' });
      return;
    }

    const items = query(`
      SELECT b.id, b.id_barang, b.kode_barang, b.nama_barang, b.merk, b.tipe, b.harga_satuan, b.kondisi, b.status_operasional, r.nama as ruangan_nama
      FROM barang b
      LEFT JOIN ruangan r ON b.ruangan_id = r.id
      WHERE b.pengadaan_id = ? AND b.active = 1
      ORDER BY b.id_barang ASC
    `, [id]);

    res.json({ data: item, items });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil rincian data pengadaan.' });
  }
});

// POST /api/pengadaan
router.post('/', authenticateToken, requirePermission('pengadaan.manage'), (req: AuthenticatedRequest, res) => {
  try {
    const {
      nomor_pengadaan,
      tanggal,
      sumber_dana,
      cara_perolehan = 'Pembelian',
      vendor,
      nomor_kontrak,
      nomor_bast,
      tanggal_bast,
      total_nilai = 0,
      keterangan,
      // Batch items generator configuration
      generate_items // Array of { nama_barang, kode_barang, kategori_id, merk, tipe, spesifikasi, harga_satuan, jumlah, ruangan_id, is_borrowable, bahan, ukuran }
    } = req.body;

    if (!nomor_pengadaan || !tanggal || !sumber_dana) {
      res.status(400).json({ error: 'Nomor pengadaan, tanggal, dan sumber dana wajib diisi.' });
      return;
    }

    const existing = queryOne('SELECT id FROM pengadaan WHERE nomor_pengadaan = ?', [nomor_pengadaan]);
    if (existing) {
      res.status(400).json({ error: 'Nomor pengadaan sudah digunakan.' });
      return;
    }

    const procId = `proc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const currentYear = new Date(tanggal).getFullYear() || new Date().getFullYear();

    runTransaction(() => {
      // 1. Insert Procurement Header
      execute(
        `INSERT INTO pengadaan (
          id, nomor_pengadaan, tanggal, sumber_dana, cara_perolehan, vendor,
          nomor_kontrak, nomor_bast, tanggal_bast, total_nilai, status, keterangan, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SELESAI', ?, ?)`,
        [
          procId, nomor_pengadaan, tanggal, sumber_dana, cara_perolehan, vendor || null,
          nomor_kontrak || null, nomor_bast || null, tanggal_bast || null, Number(total_nilai), keterangan || null, req.user!.id
        ]
      );

      // 2. Generate Individual Assets if specified
      if (Array.isArray(generate_items) && generate_items.length > 0) {
        for (const it of generate_items) {
          const qty = Math.max(1, Number(it.jumlah) || 1);
          const unitPrice = Number(it.harga_satuan) || 0;

          // Find current highest sequence for ID Barang
          const lastItem = queryOne<{ id_barang: string }>(
            "SELECT id_barang FROM barang WHERE id_barang LIKE 'INV-" + currentYear + "-%' ORDER BY id_barang DESC LIMIT 1"
          );
          
          let lastSeq = 0;
          if (lastItem && lastItem.id_barang) {
            const match = lastItem.id_barang.match(/INV-\d{4}-(\d+)/);
            if (match) {
              lastSeq = parseInt(match[1], 10);
            }
          }

          for (let i = 1; i <= qty; i++) {
            lastSeq++;
            const seqStr = String(lastSeq).padStart(6, '0');
            const uniqueIdBarang = `INV-${currentYear}-${seqStr}`;
            const assetId = `ast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

            execute(
              `INSERT INTO barang (
                id, id_barang, kode_barang, nama_barang, kategori_id, merk, tipe, spesifikasi,
                bahan, ukuran, satuan, tahun_perolehan, tanggal_perolehan, cara_perolehan, sumber_dana,
                nomor_bast, tanggal_bast, harga_satuan, total_harga, kondisi, status_aset, status_operasional,
                is_borrowable, ruangan_id, pengadaan_id, keterangan, active
              ) VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?,
                ?, ?, 'Unit', ?, ?, ?, ?,
                ?, ?, ?, ?, 'B', 'Inventaris', 'Tersedia',
                ?, ?, ?, ?, 1
              )`,
              [
                assetId, uniqueIdBarang, it.kode_barang, it.nama_barang, it.kategori_id, it.merk || null, it.tipe || null, it.spesifikasi || null,
                it.bahan || null, it.ukuran || null, currentYear, tanggal, cara_perolehan, sumber_dana,
                nomor_bast || null, tanggal_bast || null, unitPrice, unitPrice,
                it.is_borrowable !== undefined ? Number(it.is_borrowable) : 1, it.ruangan_id, procId, it.keterangan || `Hasil pengadaan ${nomor_pengadaan}`
              ]
            );

            execute(
              `INSERT INTO asset_history (id, barang_id, event_type, deskripsi, referensi_id, user_id)
               VALUES (?, ?, ?, ?, ?, ?)`,
              [
                `hist-${Date.now()}-${i}`,
                assetId,
                'PENGADAAN',
                `Aset ${it.nama_barang} (${uniqueIdBarang}) otomatis digenerate dari transaksi pengadaan ${nomor_pengadaan}.`,
                procId,
                req.user!.id
              ]
            );
          }
        }
      }
    });

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'CREATE',
      module: 'Pengadaan',
      entity: 'pengadaan',
      entityId: procId,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      newValue: { nomor_pengadaan, total_nilai, sumber_dana },
      status: 'SUCCESS',
      reason: 'Pendaftaran pengadaan aset baru'
    });

    broadcastPengadaanChange('CREATE', { id: procId, nomor_pengadaan, total_nilai, sumber_dana }, `Pengadaan baru ${nomor_pengadaan} telah dicatat.`);
    if (Array.isArray(generate_items) && generate_items.length > 0) {
      broadcastBarangChange('CREATE', { pengadaan_id: procId, count: generate_items.length }, `Aset inventaris baru dari pengadaan ${nomor_pengadaan} telah ditambahkan ke sistem.`);
    }

    res.status(201).json({ message: 'Data pengadaan dan aset individual berhasil digenerate.', id: procId });
  } catch (err: any) {
    console.error('Error creating pengadaan:', err);
    res.status(500).json({ error: err.message || 'Gagal memproses transaksi pengadaan.' });
  }
});

export default router;
