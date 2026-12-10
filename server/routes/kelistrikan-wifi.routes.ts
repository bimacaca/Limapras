import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query, queryOne, execute, runTransaction } from '../db/database.js';
import { authenticateToken, requirePermission, AuthenticatedRequest } from '../auth/auth.js';
import { logAudit } from '../services/audit.service.js';
import { broadcastRealtimeEvent } from '../realtime.js';
import { softDeleteRecord } from '../services/soft-delete.service.js';

const router = express.Router();

// ==========================================
// KELISTRIKAN / POWER INFRASTRUCTURE ENDPOINTS
// ==========================================

// GET /api/kelistrikan-wifi/kelistrikan
router.get('/kelistrikan', authenticateToken, async (req, res) => {
  try {
    const { gedung_id, status, search } = req.query;

    const countCheck = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM kelistrikan');
    if (!countCheck || countCheck.count < 10) {

    }

    let sql = `
      SELECT k.*, 
             g.nama as gedung_nama, g.kode as gedung_kode,
             r.nama as ruangan_nama, r.kode as ruangan_kode,
             u.full_name as penanggung_jawab_nama, u.phone as penanggung_jawab_phone
      FROM kelistrikan k
      LEFT JOIN gedung g ON k.gedung_id = g.id
      LEFT JOIN ruangan r ON k.ruangan_id = r.id
      LEFT JOIN users u ON k.penanggung_jawab_id = u.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (gedung_id) {
      sql += ` AND k.gedung_id = ?`;
      params.push(gedung_id);
    }
    if (status) {
      sql += ` AND k.status = ?`;
      params.push(status);
    }
    if (search) {
      sql += ` AND (k.kode LIKE ? OR k.nama LIKE ? OR k.jenis LIKE ? OR g.nama LIKE ? OR r.nama LIKE ?)`;
      const s = `%${search}%`;
      params.push(s, s, s, s, s);
    }

    sql += ` ORDER BY k.kode ASC`;

    const data = query(sql, params);
    res.json({ data });
  } catch (err: any) {
    console.error('Error fetching kelistrikan:', err);
    res.status(500).json({ error: 'Gagal mengambil data kelistrikan.' });
  }
});

// GET /api/kelistrikan-wifi/kelistrikan/:id
router.get('/kelistrikan/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const item = queryOne(
      `SELECT k.*, 
              g.nama as gedung_nama, g.kode as gedung_kode,
              r.nama as ruangan_nama, r.kode as ruangan_kode,
              u.full_name as penanggung_jawab_nama, u.phone as penanggung_jawab_phone
       FROM kelistrikan k
       LEFT JOIN gedung g ON k.gedung_id = g.id
       LEFT JOIN ruangan r ON k.ruangan_id = r.id
       LEFT JOIN users u ON k.penanggung_jawab_id = u.id
       WHERE k.id = ? OR k.kode = ?`,
      [id, id]
    );

    if (!item) {
      return res.status(404).json({ error: 'Data panel / kelistrikan tidak ditemukan.' });
    }

    res.json({ data: item });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memuat detail kelistrikan.' });
  }
});

// POST /api/kelistrikan-wifi/kelistrikan
router.post('/kelistrikan', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const {
      kode,
      nama,
      jenis,
      gedung_id,
      ruangan_id,
      daya_va,
      fasa,
      tegangan_volt,
      beban_saat_ini_watt,
      sumber_daya,
      jumlah_mcb,
      jumlah_stop_kontak,
      status,
      penanggung_jawab_id,
      tanggal_pemeriksaan_terakhir,
      keterangan
    } = req.body;

    if (!kode || !nama || !jenis || !gedung_id) {
      return res.status(400).json({ error: 'Kode, Nama, Jenis, dan Gedung wajib diisi.' });
    }

    const existing = queryOne('SELECT id FROM kelistrikan WHERE kode = ?', [kode]);
    if (existing) {
      return res.status(400).json({ error: `Kode panel '${kode}' sudah digunakan.` });
    }

    const id = `pnl-${uuidv4().substring(0, 8)}`;
    execute(
      `INSERT INTO kelistrikan (
        id, kode, nama, jenis, gedung_id, ruangan_id, daya_va, fasa, tegangan_volt, 
        beban_saat_ini_watt, sumber_daya, jumlah_mcb, jumlah_stop_kontak, status, 
        penanggung_jawab_id, tanggal_pemeriksaan_terakhir, keterangan, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [
        id,
        kode.toUpperCase(),
        nama,
        jenis,
        gedung_id,
        ruangan_id || null,
        Number(daya_va) || 13200,
        fasa || '3 Phase',
        Number(tegangan_volt) || 220,
        Number(beban_saat_ini_watt) || 0,
        sumber_daya || 'PLN',
        Number(jumlah_mcb) || 12,
        Number(jumlah_stop_kontak) || 24,
        status || 'NORMAL',
        penanggung_jawab_id || null,
        tanggal_pemeriksaan_terakhir || new Date().toISOString().split('T')[0],
        keterangan || null
      ]
    );

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'CREATE',
      module: 'Kelistrikan',
      entity: 'kelistrikan',
      entity_id: id,
      new_value: JSON.stringify(req.body),
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      reason: `Menambahkan titik kelistrikan ${kode} - ${nama} ke sistem Sarpras.`
    });

    broadcastRealtimeEvent({
      type: 'KELISTRIKAN_CREATE',
      module: 'system',
      action: 'CREATE',
      entityId: id,
      title: 'Titik Kelistrikan Baru',
      message: `Titik kelistrikan ${kode} (${nama}) berhasil ditambahkan.`
    });

    res.status(201).json({ message: 'Data titik kelistrikan berhasil ditambahkan.', id });
  } catch (err: any) {
    console.error('Error creating kelistrikan:', err);
    res.status(500).json({ error: 'Gagal menambahkan titik kelistrikan: ' + err?.message });
  }
});

// PUT /api/kelistrikan-wifi/kelistrikan/:id
router.put('/kelistrikan/:id', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const old = queryOne('SELECT * FROM kelistrikan WHERE id = ?', [id]);
    if (!old) {
      return res.status(404).json({ error: 'Data kelistrikan tidak ditemukan.' });
    }

    const {
      kode,
      nama,
      jenis,
      gedung_id,
      ruangan_id,
      daya_va,
      fasa,
      tegangan_volt,
      beban_saat_ini_watt,
      sumber_daya,
      jumlah_mcb,
      jumlah_stop_kontak,
      status,
      penanggung_jawab_id,
      tanggal_pemeriksaan_terakhir,
      keterangan
    } = req.body;

    execute(
      `UPDATE kelistrikan SET
        kode = ?, nama = ?, jenis = ?, gedung_id = ?, ruangan_id = ?, daya_va = ?, 
        fasa = ?, tegangan_volt = ?, beban_saat_ini_watt = ?, sumber_daya = ?, 
        jumlah_mcb = ?, jumlah_stop_kontak = ?, status = ?, penanggung_jawab_id = ?, 
        tanggal_pemeriksaan_terakhir = ?, keterangan = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        (kode || (old as any).kode).toUpperCase(),
        nama || (old as any).nama,
        jenis || (old as any).jenis,
        gedung_id || (old as any).gedung_id,
        ruangan_id !== undefined ? ruangan_id : (old as any).ruangan_id,
        daya_va !== undefined ? Number(daya_va) : (old as any).daya_va,
        fasa || (old as any).fasa,
        tegangan_volt !== undefined ? Number(tegangan_volt) : (old as any).tegangan_volt,
        beban_saat_ini_watt !== undefined ? Number(beban_saat_ini_watt) : (old as any).beban_saat_ini_watt,
        sumber_daya || (old as any).sumber_daya,
        jumlah_mcb !== undefined ? Number(jumlah_mcb) : (old as any).jumlah_mcb,
        jumlah_stop_kontak !== undefined ? Number(jumlah_stop_kontak) : (old as any).jumlah_stop_kontak,
        status || (old as any).status,
        penanggung_jawab_id !== undefined ? penanggung_jawab_id : (old as any).penanggung_jawab_id,
        tanggal_pemeriksaan_terakhir || (old as any).tanggal_pemeriksaan_terakhir,
        keterangan !== undefined ? keterangan : (old as any).keterangan,
        id
      ]
    );

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'UPDATE',
      module: 'Kelistrikan',
      entity: 'kelistrikan',
      entity_id: id,
      old_value: JSON.stringify(old),
      new_value: JSON.stringify(req.body),
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      reason: `Memperbarui data titik kelistrikan ${kode || (old as any).kode} - ${nama || (old as any).nama}.`
    });

    broadcastRealtimeEvent({
      type: 'KELISTRIKAN_UPDATE',
      module: 'system',
      action: 'UPDATE',
      entityId: id,
      title: 'Pembaruan Kelistrikan',
      message: `Data titik kelistrikan telah diperbarui.`
    });

    res.json({ message: 'Data titik kelistrikan berhasil diperbarui.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memperbarui kelistrikan: ' + err?.message });
  }
});

// DELETE /api/kelistrikan-wifi/kelistrikan/:id
router.delete('/kelistrikan/:id', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const old = queryOne('SELECT * FROM kelistrikan WHERE id = ?', [id]);
    if (!old) {
      return res.status(404).json({ error: 'Data tidak ditemukan.' });
    }

    softDeleteRecord('kelistrikan', id, `${old.kode} - ${old.nama}`, req.user!.id, req.user!.username);

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'DELETE',
      module: 'Kelistrikan',
      entity: 'kelistrikan',
      entity_id: id,
      old_value: JSON.stringify(old),
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      reason: `Menghapus titik kelistrikan ${old.kode} - ${old.nama}`
    });

    broadcastRealtimeEvent({
      type: 'KELISTRIKAN_DELETE',
      module: 'system',
      action: 'DELETE',
      entityId: id,
      title: 'Kelistrikan Dihapus',
      message: `Data titik kelistrikan telah dihapus.`
    });

    res.json({ message: 'Data titik kelistrikan berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menghapus data kelistrikan.' });
  }
});


// GET /api/kelistrikan-wifi/wifi
router.get('/wifi', authenticateToken, async (req, res) => {
  try {
    const { gedung_id, status, search } = req.query;

    const countCheck = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM wifi_access_points');
    if (!countCheck || countCheck.count < 10) {

    }

    let sql = `
      SELECT w.*, 
             g.nama as gedung_nama, g.kode as gedung_kode,
             r.nama as ruangan_nama, r.kode as ruangan_kode,
             u.full_name as penanggung_jawab_nama, u.phone as penanggung_jawab_phone
      FROM wifi_access_points w
      LEFT JOIN gedung g ON w.gedung_id = g.id
      LEFT JOIN ruangan r ON w.ruangan_id = r.id
      LEFT JOIN users u ON w.penanggung_jawab_id = u.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (gedung_id) {
      sql += ` AND w.gedung_id = ?`;
      params.push(gedung_id);
    }
    if (status) {
      sql += ` AND w.status = ?`;
      params.push(status);
    }
    if (search) {
      sql += ` AND (w.kode LIKE ? OR w.nama LIKE ? OR w.ssid LIKE ? OR w.merk_tipe LIKE ? OR w.ip_address LIKE ? OR g.nama LIKE ? OR r.nama LIKE ?)`;
      const s = `%${search}%`;
      params.push(s, s, s, s, s, s, s);
    }

    sql += ` ORDER BY w.kode ASC`;

    const data = query(sql, params);
    res.json({ data });
  } catch (err: any) {
    console.error('Error fetching wifi:', err);
    res.status(500).json({ error: 'Gagal mengambil data Wi-Fi.' });
  }
});

// GET /api/kelistrikan-wifi/wifi/:id
router.get('/wifi/:id', authenticateToken, (req, res) => {
  try {
    const { id } = req.params;
    const item = queryOne(
      `SELECT w.*, 
              g.nama as gedung_nama, g.kode as gedung_kode,
              r.nama as ruangan_nama, r.kode as ruangan_kode,
              u.full_name as penanggung_jawab_nama, u.phone as penanggung_jawab_phone
       FROM wifi_access_points w
       LEFT JOIN gedung g ON w.gedung_id = g.id
       LEFT JOIN ruangan r ON w.ruangan_id = r.id
       LEFT JOIN users u ON w.penanggung_jawab_id = u.id
       WHERE w.id = ? OR w.kode = ?`,
      [id, id]
    );

    if (!item) {
      return res.status(404).json({ error: 'Data Access Point tidak ditemukan.' });
    }

    res.json({ data: item });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memuat detail Wi-Fi.' });
  }
});

// POST /api/kelistrikan-wifi/wifi
router.post('/wifi', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const {
      kode,
      nama,
      ssid,
      merk_tipe,
      gedung_id,
      ruangan_id,
      posisi,
      ip_address,
      mac_address,
      frekuensi,
      bandwidth_mbps,
      klien_terhubung,
      status,
      penanggung_jawab_id,
      tanggal_restart_terakhir,
      keterangan
    } = req.body;

    if (!kode || !nama || !ssid || !ip_address || !gedung_id) {
      return res.status(400).json({ error: 'Kode, Nama, SSID, IP Address, dan Gedung wajib diisi.' });
    }

    const existing = queryOne('SELECT id FROM wifi_access_points WHERE kode = ?', [kode]);
    if (existing) {
      return res.status(400).json({ error: `Kode Access Point '${kode}' sudah digunakan.` });
    }

    const id = `ap-${uuidv4().substring(0, 8)}`;
    execute(
      `INSERT INTO wifi_access_points (
        id, kode, nama, ssid, merk_tipe, gedung_id, ruangan_id, posisi, ip_address, 
        mac_address, frekuensi, bandwidth_mbps, klien_terhubung, status, penanggung_jawab_id, 
        tanggal_restart_terakhir, keterangan, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [
        id,
        kode.toUpperCase(),
        nama,
        ssid,
        merk_tipe || 'Access Point Standar',
        gedung_id,
        ruangan_id || null,
        posisi || 'Plafon',
        ip_address,
        mac_address || null,
        frekuensi || 'Dual-Band (2.4 & 5 GHz)',
        Number(bandwidth_mbps) || 100,
        Number(klien_terhubung) || 0,
        status || 'ONLINE',
        penanggung_jawab_id || null,
        tanggal_restart_terakhir || new Date().toISOString().replace('T', ' ').substring(0, 19),
        keterangan || null
      ]
    );

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'CREATE',
      module: 'Wi-Fi',
      entity: 'wifi_access_points',
      entity_id: id,
      new_value: JSON.stringify(req.body),
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      reason: `Access Point ${kode} (${ssid}) berhasil didaftarkan.`
    });

    broadcastRealtimeEvent({
      type: 'WIFI_CREATE',
      module: 'system',
      action: 'CREATE',
      entityId: id,
      title: 'Access Point Baru',
      message: `Access Point ${kode} (${ssid}) berhasil didaftarkan.`
    });

    res.status(201).json({ message: 'Data Access Point Wi-Fi berhasil ditambahkan.', id });
  } catch (err: any) {
    console.error('Error creating wifi:', err);
    res.status(500).json({ error: 'Gagal menambahkan Access Point: ' + err?.message });
  }
});

// PUT /api/kelistrikan-wifi/wifi/:id
router.put('/wifi/:id', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const old = queryOne('SELECT * FROM wifi_access_points WHERE id = ?', [id]);
    if (!old) {
      return res.status(404).json({ error: 'Data Access Point tidak ditemukan.' });
    }

    const {
      kode,
      nama,
      ssid,
      merk_tipe,
      gedung_id,
      ruangan_id,
      posisi,
      ip_address,
      mac_address,
      frekuensi,
      bandwidth_mbps,
      klien_terhubung,
      status,
      penanggung_jawab_id,
      tanggal_restart_terakhir,
      keterangan
    } = req.body;

    execute(
      `UPDATE wifi_access_points SET
        kode = ?, nama = ?, ssid = ?, merk_tipe = ?, gedung_id = ?, ruangan_id = ?, 
        posisi = ?, ip_address = ?, mac_address = ?, frekuensi = ?, bandwidth_mbps = ?, 
        klien_terhubung = ?, status = ?, penanggung_jawab_id = ?, tanggal_restart_terakhir = ?, 
        keterangan = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        (kode || (old as any).kode).toUpperCase(),
        nama || (old as any).nama,
        ssid || (old as any).ssid,
        merk_tipe || (old as any).merk_tipe,
        gedung_id || (old as any).gedung_id,
        ruangan_id !== undefined ? ruangan_id : (old as any).ruangan_id,
        posisi || (old as any).posisi,
        ip_address || (old as any).ip_address,
        mac_address !== undefined ? mac_address : (old as any).mac_address,
        frekuensi || (old as any).frekuensi,
        bandwidth_mbps !== undefined ? Number(bandwidth_mbps) : (old as any).bandwidth_mbps,
        klien_terhubung !== undefined ? Number(klien_terhubung) : (old as any).klien_terhubung,
        status || (old as any).status,
        penanggung_jawab_id !== undefined ? penanggung_jawab_id : (old as any).penanggung_jawab_id,
        tanggal_restart_terakhir || (old as any).tanggal_restart_terakhir,
        keterangan !== undefined ? keterangan : (old as any).keterangan,
        id
      ]
    );

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'UPDATE',
      module: 'Wi-Fi',
      entity: 'wifi_access_points',
      entity_id: id,
      old_value: JSON.stringify(old),
      new_value: JSON.stringify(req.body),
      ip_address: req.ip,
      user_agent: req.headers['user-agent']
    });

    broadcastRealtimeEvent({
      type: 'WIFI_UPDATE',
      module: 'system',
      action: 'UPDATE',
      entityId: id,
      title: 'Pembaruan Access Point',
      message: `Data Access Point Wi-Fi telah diperbarui.`
    });

    res.json({ message: 'Data Access Point Wi-Fi berhasil diperbarui.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memperbarui Access Point: ' + err?.message });
  }
});

// POST /api/kelistrikan-wifi/wifi/:id/restart
router.post('/wifi/:id/restart', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const ap = queryOne<{ id: string; kode: string; ssid: string; status: string }>(
      'SELECT * FROM wifi_access_points WHERE id = ?',
      [id]
    );
    if (!ap) {
      return res.status(404).json({ error: 'Access Point tidak ditemukan.' });
    }

    const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
    execute(
      'UPDATE wifi_access_points SET tanggal_restart_terakhir = ?, status = "ONLINE", updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [now, id]
    );

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'RESTART',
      module: 'Wi-Fi',
      entity: 'wifi_access_points',
      entity_id: id,
      new_value: JSON.stringify({ restarted_at: now }),
      ip_address: req.ip,
      user_agent: req.headers['user-agent']
    });

    broadcastRealtimeEvent({
      type: 'WIFI_RESTART',
      module: 'system',
      action: 'UPDATE',
      entityId: id,
      title: 'Restart Access Point',
      message: `Access Point ${ap.kode} (${ap.ssid}) berhasil direstart.`
    });

    res.json({ message: `Access Point '${ap.kode}' (${ap.ssid}) berhasil direstart secara terjadwal.`, restarted_at: now });
  } catch (err) {
    res.status(500).json({ error: 'Gagal merestart Access Point.' });
  }
});

// DELETE /api/kelistrikan-wifi/wifi/:id
router.delete('/wifi/:id', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const old = queryOne('SELECT * FROM wifi_access_points WHERE id = ?', [id]);
    if (!old) {
      return res.status(404).json({ error: 'Data tidak ditemukan.' });
    }

    softDeleteRecord('wifi_access_points', id, `${old.kode} - ${old.ssid}`, req.user!.id, req.user!.username);

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'DELETE',
      module: 'Wi-Fi',
      entity: 'wifi_access_points',
      entity_id: id,
      old_value: JSON.stringify(old),
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      reason: `Menghapus Access Point ${old.kode} - ${old.ssid}`
    });

    broadcastRealtimeEvent({
      type: 'WIFI_DELETE',
      module: 'system',
      action: 'DELETE',
      entityId: id,
      title: 'Access Point Dihapus',
      message: `Access Point Wi-Fi telah dihapus.`
    });

    res.json({ message: 'Data Access Point berhasil dihapus.' });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menghapus Access Point.' });
  }
});

// GET /api/kelistrikan-wifi/summary
router.get('/summary', authenticateToken, (req, res) => {
  try {
    // Kelistrikan metrics
    const totalPanel = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM kelistrikan')?.count || 0;
    const totalDayaVA = queryOne<{ total: number }>('SELECT SUM(daya_va) as total FROM kelistrikan')?.total || 0;
    const totalBebanWatt = queryOne<{ total: number }>('SELECT SUM(beban_saat_ini_watt) as total FROM kelistrikan')?.total || 0;
    const totalMCB = queryOne<{ total: number }>('SELECT SUM(jumlah_mcb) as total FROM kelistrikan')?.total || 0;
    const totalStopKontak = queryOne<{ total: number }>('SELECT SUM(jumlah_stop_kontak) as total FROM kelistrikan')?.total || 0;
    const kelistrikanNormal = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM kelistrikan WHERE status = "NORMAL"')?.count || 0;
    const kelistrikanWarning = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM kelistrikan WHERE status = "BEBAN_TINGGI" OR status = "PEMELIHARAAN"')?.count || 0;
    const kelistrikanPadam = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM kelistrikan WHERE status = "PADAM"')?.count || 0;

    // Wi-Fi metrics
    const totalAP = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM wifi_access_points')?.count || 0;
    const apOnline = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM wifi_access_points WHERE status = "ONLINE"')?.count || 0;
    const apOffline = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM wifi_access_points WHERE status = "OFFLINE"')?.count || 0;
    const totalKlien = queryOne<{ total: number }>('SELECT SUM(klien_terhubung) as total FROM wifi_access_points')?.total || 0;
    const totalBandwidth = queryOne<{ total: number }>('SELECT SUM(bandwidth_mbps) as total FROM wifi_access_points')?.total || 0;

    res.json({
      kelistrikan: {
        totalPanel,
        totalDayaVA,
        totalBebanWatt,
        totalMCB,
        totalStopKontak,
        kelistrikanNormal,
        kelistrikanWarning,
        kelistrikanPadam
      },
      wifi: {
        totalAP,
        apOnline,
        apOffline,
        totalKlien,
        totalBandwidth
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memuat ringkasan utilitas.' });
  }
});

// POST /api/kelistrikan-wifi/seed-default
router.post('/seed-default', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const powerRows = query<{ id: string; kode: string; nama: string }>('SELECT id, kode, nama FROM kelistrikan');
    const wifiRows = query<{ id: string; kode: string; ssid: string }>('SELECT id, kode, ssid FROM wifi_access_points');
    runTransaction(() => {
      powerRows.forEach(row => softDeleteRecord('kelistrikan', row.id, `${row.kode} - ${row.nama}`, req.user!.id, req.user!.username));
      wifiRows.forEach(row => softDeleteRecord('wifi_access_points', row.id, `${row.kode} - ${row.ssid}`, req.user!.id, req.user!.username));
    });

    logAudit({
      user_id: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'CREATE',
      module: 'Kelistrikan & Wifi',
      entity: 'system',
      entity_id: 'seed-default',
      new_value: JSON.stringify({ action: 'RELOAD_MASTER_DATA' }),
      ip_address: req.ip,
      user_agent: req.headers['user-agent']
    });

    broadcastRealtimeEvent({
      type: 'KELISTRIKAN_UPDATE',
      module: 'system',
      action: 'CREATE',
      entityId: 'all',
      title: 'Data Kelistrikan & Wi-Fi Dimuat',
      message: 'Master data kelistrikan dan access point Wi-Fi SMKN 5 Tangerang telah diperbarui.'
    });

    res.json({ message: 'Data kelistrikan & Wi-Fi berhasil dimuat ulang.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Gagal memuat ulang data: ' + err?.message });
  }
});

export default router;
