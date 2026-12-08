import express from 'express';
import { query, queryOne, execute, runTransaction } from '../db/database.js';
import { authenticateToken, requirePermission, AuthenticatedRequest } from '../auth/auth.js';
import { logAudit } from '../services/audit.service.js';

const router = express.Router();

// POST /api/import-export/validate-import (Preview and validation before committing)
router.post('/validate-import', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const allowedRoles = ['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU', 'WAKIL_KEPALA_SEKOLAH'];
    const hasRoleAccess = req.user && allowedRoles.includes(req.user.role_name);
    const hasPerm = req.user?.permissions?.includes('barang.import') || req.user?.permissions?.includes('barang.create');

    if (!hasRoleAccess && !hasPerm) {
      res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk mengimpor data inventaris barang.' });
      return;
    }

    const { rows } = req.body; // Array of mapped object rows

    if (!Array.isArray(rows) || rows.length === 0) {
      res.status(400).json({ error: 'Tidak ada baris data untuk divalidasi.' });
      return;
    }

    const categories = query<{ id: string; kode: string; nama: string }>('SELECT id, kode, nama FROM kategori_barang');
    const rooms = query<{ id: string; kode: string; nama: string }>('SELECT id, kode, nama FROM ruangan WHERE active = 1');

    const validRows: any[] = [];
    const errors: Array<{ rowNumber: number; id_barang?: string; error: string }> = [];

    const existingIds = new Set(query<{ id_barang: string }>('SELECT id_barang FROM barang').map(b => b.id_barang.toLowerCase()));
    const processedInBatch = new Set<string>();

    rows.forEach((row: any, idx: number) => {
      const rowNum = idx + 1;
      
      // Parse composite fields if provided in KIB format
      let rawIdBarang = row.id_barang ? String(row.id_barang).trim() : '';
      let rawKodeBarang = row.kode_barang ? String(row.kode_barang).trim() : '';
      const reg = row.reg || row.no_register ? String(row.reg || row.no_register).trim() : '';

      // If ID or Kode contains slash composite (e.g., "1.3.2.10.02.03.003/ 25735392/ 25735392" or "01.01.02.01.001/ 3225360")
      if (rawKodeBarang.includes('/') && !rawIdBarang) {
        const parts = rawKodeBarang.split('/').map(p => p.trim()).filter(Boolean);
        if (parts.length >= 2) {
          rawKodeBarang = parts[0];
          rawIdBarang = parts[1];
        }
      }

      if (!rawKodeBarang && rawIdBarang.includes('/')) {
        const parts = rawIdBarang.split('/').map(p => p.trim()).filter(Boolean);
        if (parts.length >= 2) {
          rawKodeBarang = parts[0];
          rawIdBarang = parts[1];
        }
      }

      // // Auto generate ID Barang if still empty
      // if (!rawIdBarang) {
      //   if (rawKodeBarang && reg) {
      //     rawIdBarang = `${rawKodeBarang}-${reg}`;
      //   } else {
      //     rawIdBarang = `AST-${new Date().getFullYear()}-${String(Date.now() % 1000000).padStart(6, '0')}-${String(rowNum).padStart(3, '0')}`;
      //   }
      // }

      // Default kode barang if missing
      if (!rawKodeBarang) {
        rawKodeBarang = '02.06.01.02.001';
      }

      const nama_barang = row.merk ? String(row.merk).trim() : '';
      const kategori_input = row.nama_barang ? String(row.nama_barang).trim() : '';
      const ruangan_input = row.ruangan ? String(row.ruangan).trim() : '';
      
      // Clean up condition string: B, KB, RB or Baik, Kurang Baik, Rusak Berat
      let rawKondisi = String(row.kondisi || 'B').trim().toUpperCase();
      if (rawKondisi.startsWith('BAIK') || rawKondisi === 'B') rawKondisi = 'B';
      else if (rawKondisi.startsWith('KURANG') || rawKondisi.includes('KB') || rawKondisi.startsWith('SEDANG')) rawKondisi = 'KB';
      else if (rawKondisi.startsWith('RUSAK') || rawKondisi === 'RB' || rawKondisi.startsWith('BURUK')) rawKondisi = 'RB';
      else rawKondisi = 'B';

      const tahun_perolehan = Number(String(row.tahun_perolehan || '').replace(/\D/g, '')) || new Date().getFullYear();
      
      // Clean up price number: handle formats like "12.132.300,00" or "Rp 50.000.000"
      let cleanPrice = 0;
      if (typeof row.harga_satuan === 'number') {
        cleanPrice = row.harga_satuan;
      } else if (row.harga_satuan) {
        const strPrice = String(row.harga_satuan)
          .replace(/Rp\.?/gi, '')
          .trim();
        if (strPrice.includes(',') && strPrice.includes('.')) {
          // Indonesian format: 12.132.300,00
          cleanPrice = Number(strPrice.replace(/\./g, '').replace(',', '.')) || 0;
        } else if (strPrice.includes('.')) {
          cleanPrice = Number(strPrice.replace(/\./g, '')) || 0;
        } else if (strPrice.includes(',')) {
          cleanPrice = Number(strPrice.replace(/,/g, '')) || 0;
        } else {
          cleanPrice = Number(strPrice) || 0;
        }
      }

      if (!nama_barang) {
        errors.push({ rowNumber: rowNum, id_barang: rawIdBarang, error: 'Nama Barang wajib diisi.' });
        return;
      }

      // Check duplicate ID Barang
      const normalizedId = rawIdBarang.toLowerCase();

      if (existingIds.has(normalizedId)) {
        errors.push({
          rowNumber: rowNum,
          id_barang: rawIdBarang,
          error: `ID Barang "${rawIdBarang}" sudah ada di database.`
        });
        return;
      }

      if (processedInBatch.has(normalizedId)) {
        errors.push({
          rowNumber: rowNum,
          id_barang: rawIdBarang,
          error: `ID Barang "${rawIdBarang}" duplikat dengan baris lain dalam file import.`
        });
        return;
      }

      processedInBatch.add(normalizedId);

      const finalIdBarang = rawIdBarang;
      // Match category
      let matchedKat = categories.find(
        c => c.kode.toLowerCase() === kategori_input.toLowerCase() || 
             c.nama.toLowerCase().includes(kategori_input.toLowerCase()) || 
             c.id === kategori_input
      );
      if (!matchedKat && categories.length > 0) {
        matchedKat = categories[0]; // fallback
      }

      // Match room
      let matchedRuangan = rooms.find(
        r => r.kode.toLowerCase() === ruangan_input.toLowerCase() || 
             r.nama.toLowerCase().includes(ruangan_input.toLowerCase()) || 
             r.id === ruangan_input
      );
      if (!matchedRuangan && rooms.length > 0) {
        matchedRuangan = rooms[0]; // fallback
      }

      // Status aset default
      let statusAset = row.status_aset || 'Inventaris';
      if (String(statusAset).toLowerCase().includes('tetap')) statusAset = 'Aset Tetap';
      else if (String(statusAset).toLowerCase().includes('hibah')) statusAset = 'Hibah';

      validRows.push({
        id_barang: finalIdBarang,
        kode_barang: rawKodeBarang,
        no_register: reg || '0001',
        nama_barang,
        kategori_id: matchedKat?.id,
        kategori_nama: matchedKat?.nama,
        merk: row.merk || '-',
        tipe: row.tipe || '-',
        spesifikasi: row.spesifikasi || row.alamat || '-',
        bahan: row.bahan || 'Campuran',
        ukuran: row.ukuran || '-',
        satuan: row.satuan || 'Unit',
        tahun_perolehan,
        sumber_dana: row.sumber_dana || 'BOS / APBD',
        nomor_bast: row.nomor_bast || row.no_bast || '-',
        harga_satuan: cleanPrice,
        total_harga: cleanPrice,
        kondisi: rawKondisi,
        status_aset: statusAset,
        status_operasional: 'Tersedia',
        is_borrowable: row.is_borrowable !== undefined ? Number(row.is_borrowable) : 1,
        ruangan_id: matchedRuangan?.id,
        ruangan_nama: matchedRuangan?.nama,
        keterangan: row.keterangan || 'Import Buku Inventaris Barang'
      });
    });

    res.json({
      totalRows: rows.length,
      validCount: validRows.length,
      errorCount: errors.length,
      errors,
      preview: validRows.slice(0, 15),
      validRows
    });
  } catch (err: any) {
    console.error('Error validating import:', err);
    res.status(500).json({ error: 'Gagal memvalidasi data import: ' + (err?.message || 'Kesalahan format berkas.') });
  }
});

// POST /api/import-export/commit-import
router.post('/commit-import', authenticateToken, (req: AuthenticatedRequest, res) => {
  try {
    const allowedRoles = ['ADMIN', 'OPERATOR', 'TENAGA_TEKNIS_TU', 'WAKIL_KEPALA_SEKOLAH'];
    const hasRoleAccess = req.user && allowedRoles.includes(req.user.role_name);
    const hasPerm = req.user?.permissions?.includes('barang.import') || req.user?.permissions?.includes('barang.create');

    if (!hasRoleAccess && !hasPerm) {
      res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk menyimpan data impor inventaris.' });
      return;
    }

    const { validRows } = req.body;

    if (!Array.isArray(validRows) || validRows.length === 0) {
      res.status(400).json({ error: 'Data valid tidak boleh kosong.' });
      return;
    }

    runTransaction(() => {
      for (const row of validRows) {
        const newId = `ast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        execute(
          `INSERT INTO barang (
            id, id_barang, kode_barang, nama_barang, kategori_id, merk, tipe, spesifikasi,
            bahan, ukuran, satuan, tahun_perolehan, tanggal_perolehan, sumber_dana,
            harga_satuan, total_harga, kondisi, status_aset, status_operasional,
            is_borrowable, ruangan_id, keterangan, active
          ) VALUES (
            ?, ?, ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?, ?,
            ?, ?, ?, ?, 'Tersedia',
            ?, ?, ?, 1
          )`,
          [
            newId, row.id_barang, row.kode_barang, row.nama_barang, row.kategori_id, row.merk || '-', row.tipe || '-', row.spesifikasi || '-',
            row.bahan || 'Campuran', row.ukuran || '-', row.satuan || 'Unit', row.tahun_perolehan, `${row.tahun_perolehan}-01-01`, row.sumber_dana || 'BOS',
            row.harga_satuan || 0, row.total_harga || row.harga_satuan || 0, row.kondisi || 'B', row.status_aset || 'Inventaris',
            row.is_borrowable !== undefined ? Number(row.is_borrowable) : 1, row.ruangan_id, row.keterangan || 'Import Buku Inventaris (KIB)'
          ]
        );

        execute(
          `INSERT INTO asset_history (id, barang_id, event_type, deskripsi, user_id)
           VALUES (?, ?, 'PENGADAAN', ?, ?)`,
          [
            `hist-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
            newId,
            `Aset diimpor ke sistem LIMAPRAS oleh ${req.user!.full_name}. Reg: ${row.no_register || '0001'}.`,
            req.user!.id
          ]
        );
      }
    });

    logAudit({
      userId: req.user!.id,
      username: req.user!.username,
      role: req.user!.role_name,
      action: 'IMPORT',
      module: 'Inventaris',
      entity: 'barang',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      newValue: { count: validRows.length },
      status: 'SUCCESS',
      reason: `Import batch ${validRows.length} data inventaris barang`
    });

    res.json({ message: `Berhasil mengimpor ${validRows.length} data aset inventaris ke dalam sistem.` });
  } catch (err: any) {
    console.error('Error committing import:', err);
    res.status(500).json({ error: 'Gagal menyimpan batch import data: ' + (err?.message || 'Kesalahan database.') });
  }
});

export default router;
