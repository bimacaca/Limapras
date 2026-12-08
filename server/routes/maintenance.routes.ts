import express from 'express';
import { query, queryOne, execute, runTransaction } from '../db/database.js';
import { authenticateToken, requirePermission, AuthenticatedRequest } from '../auth/auth.js';
import { logAudit } from '../services/audit.service.js';
import { createNotification, notifyUsersByRole } from '../services/notification.service.js';
import { broadcastMaintenanceChange, broadcastBarangChange } from '../realtime.js';

const router = express.Router();

// GET /api/maintenance
router.get('/', authenticateToken, (req, res) => {
  try {
    const { status, barang_id, tingkat_kerusakan, search } = req.query;

    let sql = `
      SELECT m.*, 
             b.id_barang, b.kode_barang, b.nama_barang, b.merk, b.tipe, b.kondisi as kondisi_aset,
             r.nama as ruangan_nama,
             u.full_name as pelapor_nama, u.department as pelapor_unit
      FROM maintenance m
      JOIN barang b ON m.barang_id = b.id
      LEFT JOIN ruangan r ON b.ruangan_id = r.id
      JOIN users u ON m.pelapor_id = u.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (status) {
      sql += ' AND m.status = ?';
      params.push(status);
    }
    if (barang_id) {
      sql += ' AND m.barang_id = ?';
      params.push(barang_id);
    }
    if (tingkat_kerusakan) {
      sql += ' AND m.tingkat_kerusakan = ?';
      params.push(tingkat_kerusakan);
    }
    if (search) {
      sql += ' AND (m.nomor_laporan LIKE ? OR b.nama_barang LIKE ? OR b.id_barang LIKE ? OR m.jenis_kerusakan LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    sql += ' ORDER BY m.tanggal_laporan DESC, m.created_at DESC';

    const list = query(sql, params);
    res.json({ data: list });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil data pemeliharaan / perbaikan.' });
  }
});

// GET /api/maintenance/:id
router.get('/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;

    const item = queryOne(
      `SELECT m.*, 
              b.id_barang, b.kode_barang, b.nama_barang, b.merk, b.tipe, b.kondisi as kondisi_aset, b.spesifikasi,
              r.nama as ruangan_nama, g.nama as gedung_nama,
              u.full_name as pelapor_nama, u.phone as pelapor_phone, u.department as pelapor_unit
       FROM maintenance m
       JOIN barang b ON m.barang_id = b.id
       LEFT JOIN ruangan r ON b.ruangan_id = r.id
       LEFT JOIN gedung g ON r.gedung_id = g.id
       JOIN users u ON m.pelapor_id = u.id
       WHERE m.id = ? OR m.nomor_laporan = ?`,
      [id, id]
    );

    if (!item) {
      res.status(404).json({ error: 'Laporan perbaikan tidak ditemukan.' });
      return;
    }

    res.json({ data: item });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal mengambil detail laporan perbaikan.' });
  }
});

// POST /api/maintenance (Report Asset Damage / Request Repair)
router.post('/', authenticateToken, requirePermission('maintenance.create'), (req: AuthenticatedRequest, res) => {
  try {
    const {
      barang_id,
      jenis_kerusakan,
      tingkat_kerusakan = 'Sedang',
      deskripsi,
      tanggal_laporan = new Date().toISOString().split('T')[0],
      teknisi,
      vendor,
      estimasi_biaya = 0,
      target_selesai,
      dokumentasi_url
    } = req.body;

    if (!barang_id || !jenis_kerusakan || !deskripsi) {
      res.status(400).json({ error: 'Aset, jenis kerusakan, dan deskripsi laporan wajib diisi.' });
      return;
    }

    const item = queryOne<{ id: string; id_barang: string; nama_barang: string; kondisi: string }>(
      'SELECT id, id_barang, nama_barang, kondisi FROM barang WHERE id = ? AND active = 1',
      [barang_id]
    );

    if (!item) {
      res.status(404).json({ error: 'Data aset tidak ditemukan.' });
      return;
    }

    const year = new Date().getFullYear();
    const lastMnt = queryOne<{ nomor_laporan: string }>(
      "SELECT nomor_laporan FROM maintenance WHERE nomor_laporan LIKE 'MNT-" + year + "-%' ORDER BY nomor_laporan DESC LIMIT 1"
    );
    let nextNum = 1;
    if (lastMnt && lastMnt.nomor_laporan) {
      const match = lastMnt.nomor_laporan.match(/MNT-\d{4}-(\d+)/);
      if (match) nextNum = parseInt(match[1], 10) + 1;
    }
    const nomorLaporan = `MNT-${year}-${String(nextNum).padStart(3, '0')}`;
    const maintId = `mnt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    runTransaction(() => {
      // 1. Insert Maintenance Record
      execute(
        `INSERT INTO maintenance (
          id, nomor_laporan, barang_id, pelapor_id, tanggal_laporan, jenis_kerusakan, tingkat_kerusakan,
          deskripsi, teknisi, vendor, estimasi_biaya, target_selesai, status, dokumentasi_url
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Dilaporkan', ?)`,
        [
          maintId, nomorLaporan, barang_id, req.user!.id, tanggal_laporan, jenis_kerusakan, tingkat_kerusakan,
          deskripsi, teknisi || null, vendor || null, Number(estimasi_biaya), target_selesai || null, dokumentasi_url || null
        ]
      );

      // 2. Update Barang status
      const newCondition = tingkat_kerusakan === 'Berat' ? 'RB' : 'KB';
      execute(
        `UPDATE barang SET 
          kondisi = ?, 
          status_operasional = 'Dalam Perbaikan', 
          updated_at = CURRENT_TIMESTAMP 
         WHERE id = ?`,
        [newCondition, barang_id]
      );

      // 3. Log Global Asset History
      execute(
        `INSERT INTO asset_history (id, barang_id, event_type, deskripsi, referensi_id, user_id)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          `hist-${Date.now()}`,
          barang_id,
          'KERUSAKAN',
          `Laporan kerusakan diajukan (${nomorLaporan}): ${jenis_kerusakan} (${tingkat_kerusakan}). Dilaporkan oleh ${req.user!.full_name}.`,
          maintId,
          req.user!.id
        ]
      );
    });

    notifyUsersByRole(
      'TENAGA_TEKNIS_TU',
      'Laporan Kerusakan Aset Baru',
      `Laporan baru ${nomorLaporan} untuk aset ${item.nama_barang} (${item.id_barang}): ${jenis_kerusakan}.`,
      'maintenance',
      '/maintenance'
    );

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'CREATE',
      module: 'Maintenance',
      entity: 'maintenance',
      entityId: maintId,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      newValue: { nomorLaporan, barang_id, jenis_kerusakan, tingkat_kerusakan },
      status: 'SUCCESS',
      reason: 'Pelaporan kerusakan aset untuk pemeliharaan'
    });

    broadcastMaintenanceChange('CREATE', { id: maintId, nomorLaporan, barang_id, tingkat_kerusakan }, `Laporan kerusakan baru (${nomorLaporan}) telah diajukan.`);
    broadcastBarangChange('UPDATE', { id: barang_id, status_operasional: 'Rusak' });

    res.status(201).json({ message: 'Laporan kerusakan berhasil didaftarkan.', id: maintId, nomor_laporan: nomorLaporan });
  } catch (err: any) {
    console.error('Error reporting maintenance:', err);
    res.status(500).json({ error: 'Gagal membuat laporan perbaikan.' });
  }
});

// PUT /api/maintenance/:id (Update Progress or Complete Repair)
router.put('/:id', authenticateToken, requirePermission('maintenance.update'), (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const {
      status,
      teknisi,
      vendor,
      estimasi_biaya,
      biaya_aktual,
      tanggal_mulai,
      target_selesai,
      tanggal_selesai,
      hasil_perbaikan,
      sparepart,
      garansi,
      catatan
    } = req.body;

    const old = queryOne<{
      id: string;
      nomor_laporan: string;
      barang_id: string;
      status: string;
    }>('SELECT * FROM maintenance WHERE id = ?', [id]);

    if (!old) {
      res.status(404).json({ error: 'Laporan perbaikan tidak ditemukan.' });
      return;
    }

    runTransaction(() => {
      // 1. Update Maintenance ticket
      execute(
        `UPDATE maintenance SET
          status = COALESCE(?, status),
          teknisi = COALESCE(?, teknisi),
          vendor = COALESCE(?, vendor),
          estimasi_biaya = COALESCE(?, estimasi_biaya),
          biaya_aktual = COALESCE(?, biaya_aktual),
          tanggal_mulai = COALESCE(?, tanggal_mulai),
          target_selesai = COALESCE(?, target_selesai),
          tanggal_selesai = COALESCE(?, tanggal_selesai),
          hasil_perbaikan = COALESCE(?, hasil_perbaikan),
          sparepart = COALESCE(?, sparepart),
          garansi = COALESCE(?, garansi),
          catatan = COALESCE(?, catatan),
          updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          status, teknisi, vendor,
          estimasi_biaya !== undefined ? Number(estimasi_biaya) : null,
          biaya_aktual !== undefined ? Number(biaya_aktual) : null,
          tanggal_mulai, target_selesai, tanggal_selesai,
          hasil_perbaikan, sparepart, garansi, catatan, id
        ]
      );

      // 2. If status is 'Selesai', restore asset condition and operational status
      if (status === 'Selesai') {
        execute(
          `UPDATE barang SET 
            kondisi = 'B', 
            status_operasional = 'Tersedia', 
            updated_at = CURRENT_TIMESTAMP 
           WHERE id = ?`,
          [old.barang_id]
        );

        execute(
          `INSERT INTO asset_history (id, barang_id, event_type, deskripsi, referensi_id, user_id)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            `hist-${Date.now()}`,
            old.barang_id,
            'PERBAIKAN_SELESAI',
            `Perbaikan (${old.nomor_laporan}) telah selesai. Hasil: ${hasil_perbaikan || 'Kondisi kembali normal dan siap digunakan'}. Total Biaya: Rp ${(Number(biaya_aktual) || 0).toLocaleString('id-ID')}.`,
            id,
            req.user!.id
          ]
        );
      } else if (status === 'Tidak Dapat Diperbaiki' || status === 'Dihapuskan') {
        execute(
          `UPDATE barang SET 
            kondisi = 'RB', 
            status_operasional = 'Rusak', 
            updated_at = CURRENT_TIMESTAMP 
           WHERE id = ?`,
          [old.barang_id]
        );

        execute(
          `INSERT INTO asset_history (id, barang_id, event_type, deskripsi, referensi_id, user_id)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            `hist-${Date.now()}`,
            old.barang_id,
            'KERUSAKAN',
            `Aset dinyatakan TIDAK DAPAT DIPERBAIKI (${old.nomor_laporan}). Rekomendasi: ${hasil_perbaikan || 'Penghapusan aset dari daftar operasional aktif.'}`,
            id,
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
      module: 'Maintenance',
      entity: 'maintenance',
      entityId: id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      oldValue: { status: old.status },
      newValue: { status, biaya_aktual, hasil_perbaikan },
      status: 'SUCCESS',
      reason: catatan || 'Pembaruan status progres perbaikan'
    });

    broadcastMaintenanceChange(
      status === 'Selesai' ? 'COMPLETE' : 'UPDATE',
      { id, status, barang_id: old.barang_id },
      `Laporan perbaikan ${old.nomor_laporan} statusnya telah diperbarui menjadi '${status}'.`
    );
    if (status === 'Selesai' || status === 'Tidak Dapat Diperbaiki' || status === 'Dihapuskan') {
      broadcastBarangChange('UPDATE', { id: old.barang_id });
    }

    res.json({ message: 'Progres perbaikan berhasil diperbarui.' });
  } catch (err: any) {
    console.error('Error updating maintenance:', err);
    res.status(500).json({ error: 'Gagal memperbarui status perbaikan.' });
  }
});

// POST /api/maintenance/:id/complete (Explicit Complete Repair Handler)
router.post('/:id/complete', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { tindakan_perbaikan, biaya_aktual = 0, kondisi_akhir = 'B', rekomendasi } = req.body;

    const allowedRoles = ['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU', 'WAKIL_KEPALA_SEKOLAH'];
    const hasRoleAccess = req.user && allowedRoles.includes(req.user.role_name);
    const hasPerm = req.user?.permissions?.includes('maintenance.update');

    if (!hasRoleAccess && !hasPerm) {
      res.status(403).json({ error: 'Anda tidak memiliki wewenang untuk menyelesaikan tiket pemeliharaan.' });
      return;
    }

    const old = queryOne<{
      id: string;
      nomor_laporan: string;
      barang_id: string;
      status: string;
    }>('SELECT * FROM maintenance WHERE id = ?', [id]);

    if (!old) {
      res.status(404).json({ error: 'Laporan perbaikan tidak ditemukan.' });
      return;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const targetStatus = kondisi_akhir === 'RB' ? 'Tidak Dapat Diperbaiki' : 'Selesai';
    const targetOperasional = kondisi_akhir === 'RB' ? 'Rusak' : 'Tersedia';

    runTransaction(() => {
      // 1. Update maintenance ticket
      execute(
        `UPDATE maintenance SET
          status = ?,
          biaya_aktual = ?,
          tanggal_selesai = COALESCE(tanggal_selesai, ?),
          hasil_perbaikan = ?,
          catatan = COALESCE(catatan || ' | Rekomendasi: ' || ?, catatan),
          updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          targetStatus,
          Number(biaya_aktual) || 0,
          todayStr,
          tindakan_perbaikan || 'Perbaikan selesai dilaksanakan',
          rekomendasi || null,
          id
        ]
      );

      // 2. Update asset status
      execute(
        'UPDATE barang SET kondisi = ?, status_operasional = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [kondisi_akhir, targetOperasional, old.barang_id]
      );

      // 3. Asset history log
      execute(
        `INSERT INTO asset_history (id, barang_id, event_type, deskripsi, referensi_id, user_id)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          `hist-${Date.now()}`,
          old.barang_id,
          targetStatus === 'Selesai' ? 'PERBAIKAN_SELESAI' : 'KERUSAKAN',
          `Perbaikan (${old.nomor_laporan}) diselesaikan oleh ${req.user!.full_name}. Tindakan: ${tindakan_perbaikan}. Kondisi akhir: ${kondisi_akhir}. Biaya: Rp ${(Number(biaya_aktual) || 0).toLocaleString('id-ID')}.`,
          id,
          req.user!.id
        ]
      );
    });

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'UPDATE',
      module: 'Maintenance',
      entity: 'maintenance',
      entityId: id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      oldValue: { status: old.status },
      newValue: { status: targetStatus, biaya_aktual, tindakan_perbaikan, kondisi_akhir },
      status: 'SUCCESS',
      reason: tindakan_perbaikan || 'Penyelesaian perbaikan sarpras'
    });

    res.json({ message: 'Perbaikan sarpras berhasil diselesaikan dan status aset telah dipulihkan.' });
  } catch (err: any) {
    console.error('Error completing maintenance:', err);
    res.status(500).json({ error: 'Gagal menyelesaikan perbaikan: ' + (err?.message || '') });
  }
});

export default router;
