import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne, queryIncludingDeleted, execute, runTransaction } from '../db/database.js';
import { authenticateToken, requirePermission, AuthenticatedRequest } from '../auth/auth.js';
import { logAudit } from '../services/audit.service.js';
import { broadcastBarangChange } from '../realtime.js';
import { softDeleteRecord } from '../services/soft-delete.service.js';

const router = express.Router();

// GET /api/barang
router.get('/', authenticateToken, (req, res) => {
  try {
    const {
      search,
      kategori_id,
      kondisi,
      status_operasional,
      ruangan_id,
      is_borrowable,
      page = '1',
      limit = '50'
    } = req.query;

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

    if (search) {
      sql += ` AND (
        b.id_barang LIKE ? OR 
        b.kode_barang LIKE ? OR 
        b.nama_barang LIKE ? OR 
        b.merk LIKE ? OR 
        b.tipe LIKE ? OR 
        b.spesifikasi LIKE ? OR 
        b.nomor_polisi LIKE ? OR
        r.nama LIKE ?
      )`;
      const searchWildcard = `%${search}%`;
      params.push(
        searchWildcard, searchWildcard, searchWildcard, searchWildcard,
        searchWildcard, searchWildcard, searchWildcard, searchWildcard
      );
    }

    if (kategori_id) {
      sql += ' AND b.kategori_id = ?';
      params.push(kategori_id);
    }

    if (kondisi) {
      sql += ' AND b.kondisi = ?';
      params.push(kondisi);
    }

    if (status_operasional) {
      sql += ' AND b.status_operasional = ?';
      params.push(status_operasional);
    }

    if (ruangan_id) {
      sql += ' AND b.ruangan_id = ?';
      params.push(ruangan_id);
    }

    if (is_borrowable !== undefined && is_borrowable !== '') {
      sql += ' AND b.is_borrowable = ?';
      params.push(Number(is_borrowable));
    }

    sql += ' ORDER BY b.created_at DESC, b.id_barang ASC';

    const pageNum = parseInt(page as string) || 1;
    const limitNum = parseInt(limit as string) || 50;
    const offset = (pageNum - 1) * limitNum;

    // Count query
    const countSql = `SELECT COUNT(*) as total FROM (${sql})`;
    const countResult = queryOne<{ total: number }>(countSql, params);
    const total = countResult?.total || 0;

    sql += ` LIMIT ? OFFSET ?`;
    params.push(limitNum, offset);

    const items = query(sql, params);

    res.json({
      data: items,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (err: any) {
    console.error('Error fetching barang:', err);
    res.status(500).json({ error: 'Gagal mengambil data inventaris barang.' });
  }
});

// GET /api/barang/:id
router.get('/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;

    const item = queryOne(
      `SELECT b.*, 
              k.nama as kategori_nama, k.kode as kategori_kode,
              r.nama as ruangan_nama, r.kode as ruangan_kode,
              g.nama as gedung_nama,
              u.full_name as penanggung_jawab_nama,
              p.nomor_pengadaan, p.sumber_dana as pengadaan_sumber_dana, p.vendor as pengadaan_vendor
       FROM barang b
       LEFT JOIN kategori_barang k ON b.kategori_id = k.id
       LEFT JOIN ruangan r ON b.ruangan_id = r.id
       LEFT JOIN gedung g ON r.gedung_id = g.id
       LEFT JOIN users u ON b.penanggung_jawab_id = u.id
       LEFT JOIN pengadaan p ON b.pengadaan_id = p.id
       WHERE (b.id = ? OR b.id_barang = ?) AND b.active = 1`,
      [id, id]
    );

    if (!item) {
      res.status(404).json({ error: 'Data aset tidak ditemukan atau telah dihapus.' });
      return;
    }

    // Related loan history
    const loans = query(
      `SELECT p.id, p.nomor_transaksi, p.tanggal_mulai, p.batas_pengembalian, p.status,
              u.full_name as peminjam_nama, u.department as peminjam_unit,
              pd.kondisi_saat_pinjam, pd.kondisi_saat_kembali
       FROM peminjaman_detail pd
       JOIN peminjaman p ON pd.peminjaman_id = p.id
       JOIN users u ON p.peminjam_id = u.id
       WHERE pd.barang_id = ?
       ORDER BY p.tanggal_mulai DESC`,
      [item.id]
    );

    // Related maintenance history
    const maintenance = query(
      `SELECT m.*, u.full_name as pelapor_nama
       FROM maintenance m
       LEFT JOIN users u ON m.pelapor_id = u.id
       WHERE m.barang_id = ?
       ORDER BY m.tanggal_laporan DESC`,
      [item.id]
    );

    // Related movement history
    const movements = query(
      `SELECT pb.*, 
              ra.nama as ruangan_asal_nama,
              rt.nama as ruangan_tujuan_nama,
              u.full_name as user_nama
       FROM perpindahan_barang pb
       LEFT JOIN ruangan ra ON pb.ruangan_asal_id = ra.id
       LEFT JOIN ruangan rt ON pb.ruangan_tujuan_id = rt.id
       LEFT JOIN users u ON pb.user_id = u.id
       WHERE pb.barang_id = ?
       ORDER BY pb.tanggal_pindah DESC`,
      [item.id]
    );

    // Global timeline
    const history = query(
      `SELECT h.*, u.full_name as user_nama
       FROM asset_history h
       LEFT JOIN users u ON h.user_id = u.id
       WHERE h.barang_id = ?
       ORDER BY h.timestamp DESC`,
      [item.id]
    );

    res.json({
      data: item,
      barang: item,
      loans,
      maintenance,
      movements,
      history
    });
  } catch (err: any) {
    console.error('Error fetching detail barang:', err);
    res.status(500).json({ error: 'Gagal mengambil rincian data aset.' });
  }
});

// POST /api/barang
router.post('/', authenticateToken, requirePermission('barang.create'), (req: AuthenticatedRequest, res) => {
  try {
    const {
      id_barang,
      kode_barang,
      nama_barang,
      kategori_id,
      merk,
      tipe,
      spesifikasi,
      nomor_sertifikat,
      nomor_pabrik,
      nomor_chasis,
      nomor_mesin,
      nomor_polisi,
      bahan,
      ukuran,
      konstruksi,
      panjang,
      lebar,
      tinggi,
      satuan = 'Unit',
      tahun_perolehan,
      tanggal_perolehan,
      cara_perolehan = 'Pembelian',
      sumber_dana = 'BOS Reguler',
      harga_satuan = 0,
      kondisi = 'B',
      status_aset = 'Inventaris',
      status_operasional = 'Tersedia',
      is_borrowable = 1,
      ruangan_id,
      posisi,
      penanggung_jawab_id,
      pengadaan_id,
      keterangan,
      foto_url,
      jumlah_unit
    } = req.body;

    if (!kode_barang || !nama_barang || !kategori_id || !ruangan_id || !tahun_perolehan) {
      res.status(400).json({ error: 'Field wajib (Kode Barang, Nama, Kategori, Ruangan, Tahun) belum diisi lengkap.' });
      return;
    }

    const unitCount = jumlah_unit === undefined ? 1 : Number(jumlah_unit);
    if (!Number.isInteger(unitCount) || unitCount < 1 || unitCount > 100) {
      res.status(400).json({ error: 'Jumlah unit harus berupa bilangan bulat antara 1 dan 100.' });
      return;
    }

    const requestedId = String(id_barang || '').trim();
    const usedRegistrationIds = new Set(
      queryIncludingDeleted<{ id_barang: string }>('SELECT id_barang FROM barang')
        .map(item => item.id_barang.toLowerCase())
    );
    if (requestedId && usedRegistrationIds.has(requestedId.toLowerCase())) {
      res.status(400).json({ error: `ID Barang '${requestedId}' sudah digunakan oleh aset lain. ID Barang harus unik per unit.` });
      return;
    }

    const currentYear = new Date().getFullYear();
    let lastSequence = 0;
    const standardIdPattern = new RegExp(`^INV-${currentYear}-(\\d+)$`, 'i');
    for (const existingId of usedRegistrationIds) {
      const match = existingId.match(standardIdPattern);
      if (match) lastSequence = Math.max(lastSequence, Number(match[1]));
    }

    if (requestedId) usedRegistrationIds.add(requestedId.toLowerCase());
    const registrationIds: string[] = [];
    for (let index = 0; index < unitCount; index++) {
      if (index === 0 && requestedId) {
        registrationIds.push(requestedId);
        continue;
      }

      let generatedId = '';
      do {
        lastSequence++;
        generatedId = `INV-${currentYear}-${String(lastSequence).padStart(6, '0')}`;
      } while (usedRegistrationIds.has(generatedId.toLowerCase()));
      usedRegistrationIds.add(generatedId.toLowerCase());
      registrationIds.push(generatedId);
    }

    const total_harga = Number(harga_satuan) || 0;
    const createdItems: Array<{ id: string; id_barang: string }> = [];

    runTransaction(() => {
      for (const registrationId of registrationIds) {
        const newId = uuidv4();
        execute(
          `INSERT INTO barang (
            id, id_barang, kode_barang, nama_barang, kategori_id, merk, tipe, spesifikasi,
            nomor_sertifikat, nomor_pabrik, nomor_chasis, nomor_mesin, nomor_polisi,
            bahan, ukuran, konstruksi, panjang, lebar, tinggi, satuan,
            tahun_perolehan, tanggal_perolehan, cara_perolehan, sumber_dana,
            harga_satuan, total_harga, kondisi, status_aset, status_operasional,
            is_borrowable, ruangan_id, posisi, penanggung_jawab_id, pengadaan_id,
            keterangan, foto_url, active
          ) VALUES (
            ?, ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, 1
          )`,
          [
            newId, registrationId, kode_barang, nama_barang, kategori_id, merk || null, tipe || null, spesifikasi || null,
            nomor_sertifikat || null, nomor_pabrik || null, nomor_chasis || null, nomor_mesin || null, nomor_polisi || null,
            bahan || null, ukuran || null, konstruksi || null, panjang || null, lebar || null, tinggi || null, satuan,
            Number(tahun_perolehan), tanggal_perolehan || new Date().toISOString().split('T')[0], cara_perolehan, sumber_dana,
            Number(harga_satuan), total_harga, kondisi, status_aset, status_operasional,
            Number(is_borrowable), ruangan_id, posisi || null, penanggung_jawab_id || null, pengadaan_id || null,
            keterangan || null, foto_url || null
          ]
        );

        execute(
          `INSERT INTO asset_history (id, barang_id, event_type, deskripsi, user_id)
           VALUES (?, ?, ?, ?, ?)`,
          [
            uuidv4(),
            newId,
            'DIBUAT',
            `Aset ${nama_barang} (${registrationId}) berhasil didaftarkan oleh ${req.user!.full_name}.`,
            req.user!.id
          ]
        );
        createdItems.push({ id: newId, id_barang: registrationId });
      }
    });

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'CREATE',
      module: 'Inventaris',
      entity: 'barang',
      entityId: createdItems[0].id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      newValue: { id_barang: registrationIds[0], registration_ids: registrationIds, nama_barang, kondisi, ruangan_id },
      status: 'SUCCESS',
      reason: `Penambahan ${unitCount} aset baru ke sistem`
    });

    createdItems.forEach(item => {
      broadcastBarangChange('CREATE', { id: item.id, id_barang: item.id_barang, nama_barang, kondisi, ruangan_id }, `Barang baru '${nama_barang}' (${item.id_barang}) telah didaftarkan.`);
    });

    res.status(201).json({
      message: unitCount === 1 ? 'Data aset berhasil ditambahkan.' : `${unitCount} data aset berhasil ditambahkan.`,
      id: createdItems[0].id,
      ids: createdItems.map(item => item.id),
      registration_ids: registrationIds
    });
  } catch (err: any) {
    console.error('Error creating barang:', err);
    res.status(500).json({ error: err.message || 'Gagal menyimpan data aset.' });
  }
});

// PUT /api/barang/:id
router.put('/:id', authenticateToken, requirePermission('barang.update'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const oldItem = queryOne('SELECT * FROM barang WHERE id = ? AND active = 1', [id]);

    if (!oldItem) {
      res.status(404).json({ error: 'Aset tidak ditemukan' });
      return;
    }

    const {
      id_barang,
      kode_barang,
      nama_barang,
      kategori_id,
      merk,
      tipe,
      spesifikasi,
      nomor_sertifikat,
      nomor_pabrik,
      nomor_chasis,
      nomor_mesin,
      nomor_polisi,
      bahan,
      ukuran,
      konstruksi,
      panjang,
      lebar,
      tinggi,
      satuan,
      tahun_perolehan,
      tanggal_perolehan,
      cara_perolehan,
      sumber_dana,
      harga_satuan,
      kondisi,
      status_aset,
      status_operasional,
      is_borrowable,
      ruangan_id,
      posisi,
      penanggung_jawab_id,
      pengadaan_id,
      keterangan,
      foto_url
    } = req.body;

    runTransaction(() => {
      execute(
        `UPDATE barang SET
          id_barang = ?, kode_barang = ?, nama_barang = ?, kategori_id = ?, merk = ?, tipe = ?, spesifikasi = ?,
          nomor_sertifikat = ?, nomor_pabrik = ?, nomor_chasis = ?, nomor_mesin = ?, nomor_polisi = ?,
          bahan = ?, ukuran = ?, konstruksi = ?, panjang = ?, lebar = ?, tinggi = ?, satuan = ?,
          tahun_perolehan = ?, tanggal_perolehan = ?, cara_perolehan = ?, sumber_dana = ?,
          harga_satuan = ?, total_harga = ?, kondisi = ?, status_aset = ?, status_operasional = ?,
          is_borrowable = ?, ruangan_id = ?, posisi = ?, penanggung_jawab_id = ?, pengadaan_id = ?,
          keterangan = ?, foto_url = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          id_barang || oldItem.id_barang,
          kode_barang || oldItem.kode_barang,
          nama_barang || oldItem.nama_barang,
          kategori_id || oldItem.kategori_id,
          merk !== undefined ? merk : oldItem.merk,
          tipe !== undefined ? tipe : oldItem.tipe,
          spesifikasi !== undefined ? spesifikasi : oldItem.spesifikasi,
          nomor_sertifikat !== undefined ? nomor_sertifikat : oldItem.nomor_sertifikat,
          nomor_pabrik !== undefined ? nomor_pabrik : oldItem.nomor_pabrik,
          nomor_chasis !== undefined ? nomor_chasis : oldItem.nomor_chasis,
          nomor_mesin !== undefined ? nomor_mesin : oldItem.nomor_mesin,
          nomor_polisi !== undefined ? nomor_polisi : oldItem.nomor_polisi,
          bahan !== undefined ? bahan : oldItem.bahan,
          ukuran !== undefined ? ukuran : oldItem.ukuran,
          konstruksi !== undefined ? konstruksi : oldItem.konstruksi,
          panjang !== undefined ? panjang : oldItem.panjang,
          lebar !== undefined ? lebar : oldItem.lebar,
          tinggi !== undefined ? tinggi : oldItem.tinggi,
          satuan || oldItem.satuan,
          tahun_perolehan ? Number(tahun_perolehan) : oldItem.tahun_perolehan,
          tanggal_perolehan || oldItem.tanggal_perolehan,
          cara_perolehan || oldItem.cara_perolehan,
          sumber_dana || oldItem.sumber_dana,
          harga_satuan !== undefined ? Number(harga_satuan) : oldItem.harga_satuan,
          harga_satuan !== undefined ? Number(harga_satuan) : oldItem.total_harga,
          kondisi || oldItem.kondisi,
          status_aset || oldItem.status_aset,
          status_operasional || oldItem.status_operasional,
          is_borrowable !== undefined ? Number(is_borrowable) : oldItem.is_borrowable,
          ruangan_id || oldItem.ruangan_id,
          posisi !== undefined ? posisi : oldItem.posisi,
          penanggung_jawab_id !== undefined ? penanggung_jawab_id : oldItem.penanggung_jawab_id,
          pengadaan_id !== undefined ? pengadaan_id : oldItem.pengadaan_id,
          keterangan !== undefined ? keterangan : oldItem.keterangan,
          foto_url !== undefined ? foto_url : oldItem.foto_url,
          id
        ]
      );

      // Check if condition or status changed to record in lifecycle history
      if (kondisi && kondisi !== oldItem.kondisi) {
        const kondisiMap: Record<string, string> = { B: 'Baik', KB: 'Kurang Baik', RB: 'Rusak Berat' };
        execute(
          `INSERT INTO asset_history (id, barang_id, event_type, deskripsi, user_id)
           VALUES (?, ?, ?, ?, ?)`,
          [
            `hist-${Date.now()}`,
            id,
            'PERUBAHAN_KONDISI',
            `Kondisi aset diubah dari ${kondisiMap[oldItem.kondisi] || oldItem.kondisi} menjadi ${kondisiMap[kondisi] || kondisi}.`,
            req.user!.id
          ]
        );
      }
    });

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'UPDATE',
      module: 'Inventaris',
      entity: 'barang',
      entityId: id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      oldValue: { nama_barang: oldItem.nama_barang, kondisi: oldItem.kondisi, status_operasional: oldItem.status_operasional },
      newValue: { nama_barang, kondisi, status_operasional },
      status: 'SUCCESS',
      reason: req.body.update_reason || 'Pembaruan data inventaris'
    });

    broadcastBarangChange('UPDATE', { id, nama_barang: nama_barang || oldItem.nama_barang, kondisi: kondisi || oldItem.kondisi, status_operasional: status_operasional || oldItem.status_operasional }, `Data sarpras '${nama_barang || oldItem.nama_barang}' telah diperbarui.`);

    res.json({ message: 'Data aset berhasil diperbarui.' });
  } catch (err: any) {
    console.error('Error updating barang:', err);
    res.status(500).json({ error: 'Gagal memperbarui data aset.' });
  }
});

// POST /api/barang/perpindahan & /api/barang/:id/transfer (Asset Movement)
const handleTransferAsset = (req: AuthenticatedRequest, res: express.Response) => {
  try {
    const targetBarangId = req.params.id || req.body.barang_id;
    const { ruangan_tujuan_id, pic_tujuan_id, tanggal_pindah, alasan, nomor_surat, posisi_baru } = req.body;

    const allowedRoles = ['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU', 'WAKIL_KEPALA_SEKOLAH'];
    const hasRoleAccess = req.user && allowedRoles.includes(req.user.role_name);
    const hasPerm = req.user?.permissions?.includes('barang.transfer') || req.user?.permissions?.includes('barang.update');

    if (!hasRoleAccess && !hasPerm) {
      res.status(403).json({ error: 'Anda tidak memiliki wewenang untuk memindahkan lokasi aset.' });
      return;
    }

    if (!targetBarangId) {
      res.status(400).json({ error: 'ID Aset (barang_id) wajib disertakan.' });
      return;
    }

    if (!ruangan_tujuan_id || !alasan) {
      res.status(400).json({ error: 'Ruangan tujuan dan alasan perpindahan wajib diisi.' });
      return;
    }

    const item = queryOne('SELECT * FROM barang WHERE id = ? AND active = 1', [targetBarangId]);
    if (!item) {
      res.status(404).json({ error: 'Aset tidak ditemukan.' });
      return;
    }

    if (item.ruangan_id === ruangan_tujuan_id) {
      res.status(400).json({ error: 'Ruangan tujuan sama dengan ruangan asal saat ini.' });
      return;
    }

    const transferId = `tf-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const ruanganAsal = queryOne<{ nama: string }>('SELECT nama FROM ruangan WHERE id = ?', [item.ruangan_id]);
    const ruanganTujuan = queryOne<{ nama: string }>('SELECT nama FROM ruangan WHERE id = ?', [ruangan_tujuan_id]);

    runTransaction(() => {
      // 1. Insert transfer log
      execute(
        `INSERT INTO perpindahan_barang (
          id, barang_id, ruangan_asal_id, ruangan_tujuan_id, pic_asal_id, pic_tujuan_id, tanggal_pindah, alasan, nomor_surat, user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          transferId,
          targetBarangId,
          item.ruangan_id,
          ruangan_tujuan_id,
          item.penanggung_jawab_id || null,
          pic_tujuan_id || null,
          tanggal_pindah || new Date().toISOString().split('T')[0],
          alasan,
          nomor_surat || null,
          req.user!.id
        ]
      );

      // 2. Update item's current room and PIC
      execute(
        'UPDATE barang SET ruangan_id = ?, penanggung_jawab_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [ruangan_tujuan_id, pic_tujuan_id || item.penanggung_jawab_id, targetBarangId]
      );

      // 3. Insert global asset history
      execute(
        `INSERT INTO asset_history (id, barang_id, event_type, deskripsi, referensi_id, user_id)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          `hist-${Date.now()}`,
          targetBarangId,
          'PERPINDAHAN',
          `Aset dipindahkan dari ${ruanganAsal?.nama || 'Ruangan Asal'} ke ${ruanganTujuan?.nama || 'Ruangan Tujuan'}. Alasan: ${alasan}. No. Surat: ${nomor_surat || '-'} ${posisi_baru ? `(Posisi: ${posisi_baru})` : ''}`,
          transferId,
          req.user!.id
        ]
      );
    });

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'TRANSFER',
      module: 'Inventaris',
      entity: 'barang',
      entityId: targetBarangId,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      oldValue: { ruangan_id: item.ruangan_id },
      newValue: { ruangan_id: ruangan_tujuan_id, transferId },
      status: 'SUCCESS',
      reason: alasan
    });

    broadcastBarangChange('UPDATE', { id: targetBarangId, ruangan_id: ruangan_tujuan_id }, `Lokasi barang '${item.nama_barang}' telah dipindahkan ke ruangan baru.`);

    res.json({ message: 'Perpindahan aset berhasil dicatat.', transferId });
  } catch (err: any) {
    console.error('Error transferring barang:', err);
    res.status(500).json({ error: 'Gagal memproses perpindahan lokasi aset.' });
  }
};

router.post('/perpindahan', authenticateToken, handleTransferAsset);
router.post('/:id/transfer', authenticateToken, handleTransferAsset);

// DELETE /api/barang/:id (Soft Delete)
router.delete('/:id', authenticateToken, requirePermission('barang.delete'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body || {};

    const item = queryOne<{ id: string; nama_barang: string; id_barang: string; status_operasional: string }>(
      'SELECT id, nama_barang, id_barang, status_operasional FROM barang WHERE id = ? AND active = 1',
      [id]
    );

    if (!item) {
      res.status(404).json({ error: 'Aset tidak ditemukan' });
      return;
    }

    if (item.status_operasional === 'Dipinjam') {
      res.status(400).json({ error: 'Aset tidak dapat dihapus karena saat ini sedang dipinjam.' });
      return;
    }

    runTransaction(() => {
      softDeleteRecord('barang', id, `${item.nama_barang} (${item.id_barang})`, req.user!.id, req.user!.username, {
        active: 1,
        status_operasional: item.status_operasional
      });
      
      execute(
        `INSERT INTO asset_history (id, barang_id, event_type, deskripsi, user_id)
         VALUES (?, ?, ?, ?, ?)`,
        [
          `hist-${Date.now()}`,
          id,
          'PENGHAPUSAN',
          `Aset dihapuskan dari inventaris aktif oleh ${req.user!.full_name}. Alasan: ${reason || 'Penghapusan aset administratif.'}`,
          req.user!.id
        ]
      );
    });

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'DELETE',
      module: 'Inventaris',
      entity: 'barang',
      entityId: id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      oldValue: { id_barang: item.id_barang, nama_barang: item.nama_barang },
      status: 'SUCCESS',
      reason: reason || 'Soft delete data barang'
    });

    broadcastBarangChange('DELETE', { id, id_barang: item.id_barang, nama_barang: item.nama_barang }, `Barang '${item.nama_barang}' (${item.id_barang}) telah dihapus.`);

    res.json({ message: 'Data aset berhasil dinonaktifkan / dihapuskan dari inventaris aktif.' });
  } catch (err: any) {
    console.error('Error deleting barang:', err);
    res.status(500).json({ error: 'Gagal menghapus data aset.' });
  }
});

export default router;
