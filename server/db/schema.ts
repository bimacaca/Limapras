import { getDatabase } from './database.js';

export async function initializeSchema() {
  const db = await getDatabase();

  const schemaSql = `
    -- Enable foreign keys
    PRAGMA foreign_keys = ON;

    -- Roles Table
    CREATE TABLE IF NOT EXISTS roles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      description TEXT
    );

    -- Permissions Table
    CREATE TABLE IF NOT EXISTS permissions (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      module TEXT NOT NULL,
      description TEXT
    );

    -- Role Permissions Table
    CREATE TABLE IF NOT EXISTS role_permissions (
      role_id TEXT NOT NULL,
      permission_id TEXT NOT NULL,
      PRIMARY KEY (role_id, permission_id),
      FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
      FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
    );

    -- Users Table
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      nip_nis TEXT,
      role_id TEXT NOT NULL,
      phone TEXT,
      department TEXT,
      status TEXT NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, SUSPENDED, INACTIVE
      violation_score INTEGER NOT NULL DEFAULT 0,
      compliance_status TEXT NOT NULL DEFAULT 'NORMAL', -- NORMAL, PERINGATAN, PERLU_PERSETUJUAN, DIBATASI
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (role_id) REFERENCES roles(id)
    );

    -- Kategori Barang Table
    CREATE TABLE IF NOT EXISTS kategori_barang (
      id TEXT PRIMARY KEY,
      kode TEXT NOT NULL UNIQUE,
      nama TEXT NOT NULL,
      deskripsi TEXT
    );

    -- Gedung Table
    CREATE TABLE IF NOT EXISTS gedung (
      id TEXT PRIMARY KEY,
      kode TEXT NOT NULL UNIQUE,
      nama TEXT NOT NULL,
      total_lantai INTEGER NOT NULL DEFAULT 1,
      deskripsi TEXT
    );

    -- Ruangan Table
    CREATE TABLE IF NOT EXISTS ruangan (
      id TEXT PRIMARY KEY,
      kode TEXT NOT NULL UNIQUE,
      nama TEXT NOT NULL,
      jenis TEXT NOT NULL, -- Laboratorium, Kelas, Bengkel, Kantor, Aula, Gudang, Lainnya
      gedung_id TEXT NOT NULL,
      lantai INTEGER NOT NULL DEFAULT 1,
      kapasitas INTEGER NOT NULL DEFAULT 30,
      penanggung_jawab_id TEXT,
      fasilitas TEXT,
      status TEXT NOT NULL DEFAULT 'TERSEDIA', -- TERSEDIA, DIGUNAKAN, PEMELIHARAAN, NONAKTIF
      active INTEGER NOT NULL DEFAULT 1,
      keterangan TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (gedung_id) REFERENCES gedung(id),
      FOREIGN KEY (penanggung_jawab_id) REFERENCES users(id)
    );

    -- Pengadaan Table
    CREATE TABLE IF NOT EXISTS pengadaan (
      id TEXT PRIMARY KEY,
      nomor_pengadaan TEXT NOT NULL UNIQUE,
      tanggal TEXT NOT NULL,
      sumber_dana TEXT NOT NULL, -- BOS Reguler, BOS Kinerja, APBD Banten, Komite, DAK, Hibah
      cara_perolehan TEXT NOT NULL, -- Pembelian, Bantuan Pemerintah, Hibah, Sumbangan
      vendor TEXT,
      nomor_kontrak TEXT,
      nomor_bast TEXT,
      tanggal_bast TEXT,
      total_nilai REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'SELESAI', -- DRAFT, PROSES, SELESAI
      keterangan TEXT,
      created_by TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users(id)
    );

    -- Barang Table (Individual Asset Track)
    CREATE TABLE IF NOT EXISTS barang (
      id TEXT PRIMARY KEY,
      id_barang TEXT NOT NULL UNIQUE, -- e.g. INV-2026-000001
      kode_barang TEXT NOT NULL,      -- e.g. 1.3.2.10.02.03.003
      id_awal TEXT,
      nomor_registrasi TEXT,
      nama_barang TEXT NOT NULL,
      kategori_id TEXT NOT NULL,
      merk TEXT,
      tipe TEXT,
      spesifikasi TEXT,
      -- Conditional vehicle fields
      nomor_sertifikat TEXT,
      nomor_pabrik TEXT,
      nomor_chasis TEXT,
      nomor_mesin TEXT,
      nomor_polisi TEXT,
      -- Physical specifications
      bahan TEXT,
      ukuran TEXT,
      konstruksi TEXT,
      panjang REAL,
      lebar REAL,
      tinggi REAL,
      satuan TEXT DEFAULT 'Unit',
      -- Procurement
      tahun_perolehan INTEGER NOT NULL,
      tanggal_perolehan TEXT,
      cara_perolehan TEXT DEFAULT 'Pembelian',
      sumber_dana TEXT DEFAULT 'BOS',
      nomor_bast TEXT,
      tanggal_bast TEXT,
      id_penerimaan TEXT,
      nilai_perolehan REAL NOT NULL DEFAULT 0,
      harga_satuan REAL NOT NULL DEFAULT 0,
      jumlah INTEGER NOT NULL DEFAULT 1,
      total_harga REAL NOT NULL DEFAULT 0,
      pengadaan_id TEXT,
      -- Condition: B = Baik, KB = Kurang Baik, RB = Rusak Berat
      kondisi TEXT NOT NULL DEFAULT 'B',
      -- Asset Status: Aset Tetap, Aset Lancar, Inventaris, Hibah, Dalam Proses, Dihapuskan, Dipindahtangankan
      status_aset TEXT NOT NULL DEFAULT 'Inventaris',
      -- Operational Status: Tersedia, Dipinjam, Dalam Perbaikan, Rusak, Hilang, Tidak Layak Pakai, Dihapuskan
      status_operasional TEXT NOT NULL DEFAULT 'Tersedia',
      -- Borrowable: 1 = Boleh Dipinjam, 0 = Tidak Boleh
      is_borrowable INTEGER NOT NULL DEFAULT 1,
      -- Location
      ruangan_id TEXT NOT NULL,
      posisi TEXT,
      penanggung_jawab_id TEXT,
      keterangan TEXT,
      foto_url TEXT,
      qr_code TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (kategori_id) REFERENCES kategori_barang(id),
      FOREIGN KEY (ruangan_id) REFERENCES ruangan(id),
      FOREIGN KEY (penanggung_jawab_id) REFERENCES users(id),
      FOREIGN KEY (pengadaan_id) REFERENCES pengadaan(id)
    );

    -- Perpindahan Barang (Asset Movement History)
    CREATE TABLE IF NOT EXISTS perpindahan_barang (
      id TEXT PRIMARY KEY,
      barang_id TEXT NOT NULL,
      ruangan_asal_id TEXT NOT NULL,
      ruangan_tujuan_id TEXT NOT NULL,
      pic_asal_id TEXT,
      pic_tujuan_id TEXT,
      tanggal_pindah TEXT NOT NULL,
      alasan TEXT NOT NULL,
      nomor_surat TEXT,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (barang_id) REFERENCES barang(id),
      FOREIGN KEY (ruangan_asal_id) REFERENCES ruangan(id),
      FOREIGN KEY (ruangan_tujuan_id) REFERENCES ruangan(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    -- Peminjaman Header Table
    CREATE TABLE IF NOT EXISTS peminjaman (
      id TEXT PRIMARY KEY,
      nomor_transaksi TEXT NOT NULL UNIQUE,
      peminjam_id TEXT NOT NULL,
      tujuan TEXT NOT NULL,
      tanggal_pengajuan TEXT NOT NULL,
      tanggal_mulai TEXT NOT NULL,
      batas_pengembalian TEXT NOT NULL,
      tanggal_disetujui TEXT,
      disetujui_oleh TEXT,
      penanggung_jawab_id TEXT,
      status TEXT NOT NULL DEFAULT 'WAITING_APPROVAL', 
      -- DRAFT, WAITING_APPROVAL, APPROVED, BORROWED, RETURN_REQUESTED, RETURNED, REJECTED, CANCELLED, OVERDUE
      catatan TEXT,
      bukti_serah_terima TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (peminjam_id) REFERENCES users(id),
      FOREIGN KEY (disetujui_oleh) REFERENCES users(id),
      FOREIGN KEY (penanggung_jawab_id) REFERENCES users(id)
    );

    -- Peminjaman Detail Table (Multi-Barang)
    CREATE TABLE IF NOT EXISTS peminjaman_detail (
      id TEXT PRIMARY KEY,
      peminjaman_id TEXT NOT NULL,
      barang_id TEXT NOT NULL,
      kondisi_saat_pinjam TEXT NOT NULL DEFAULT 'B',
      kondisi_saat_kembali TEXT,
      catatan TEXT,
      status TEXT NOT NULL DEFAULT 'BORROWED', -- BORROWED, RETURNED, DAMAGED, LOST
      FOREIGN KEY (peminjaman_id) REFERENCES peminjaman(id) ON DELETE CASCADE,
      FOREIGN KEY (barang_id) REFERENCES barang(id)
    );

    -- Perpanjangan Peminjaman Table
    CREATE TABLE IF NOT EXISTS perpanjangan_peminjaman (
      id TEXT PRIMARY KEY,
      peminjaman_id TEXT NOT NULL,
      pemohon_id TEXT NOT NULL,
      tanggal_pengajuan TEXT NOT NULL,
      deadline_lama TEXT NOT NULL,
      deadline_baru TEXT NOT NULL,
      alasan TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING', -- PENDING, APPROVED, REJECTED
      disetujui_oleh TEXT,
      catatan_approval TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (peminjaman_id) REFERENCES peminjaman(id) ON DELETE CASCADE,
      FOREIGN KEY (pemohon_id) REFERENCES users(id),
      FOREIGN KEY (disetujui_oleh) REFERENCES users(id)
    );

    -- Pengembalian Header Table
    CREATE TABLE IF NOT EXISTS pengembalian (
      id TEXT PRIMARY KEY,
      peminjaman_id TEXT NOT NULL UNIQUE,
      nomor_pengembalian TEXT NOT NULL UNIQUE,
      tanggal_pengembalian TEXT NOT NULL,
      petugas_penerima_id TEXT NOT NULL,
      kondisi_umum TEXT NOT NULL DEFAULT 'B',
      catatan TEXT,
      bukti_pengembalian TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (peminjaman_id) REFERENCES peminjaman(id),
      FOREIGN KEY (petugas_penerima_id) REFERENCES users(id)
    );

    -- Pengembalian Detail Table
    CREATE TABLE IF NOT EXISTS pengembalian_detail (
      id TEXT PRIMARY KEY,
      pengembalian_id TEXT NOT NULL,
      barang_id TEXT NOT NULL,
      kondisi_kembali TEXT NOT NULL, -- B, KB, RB
      status_barang TEXT NOT NULL DEFAULT 'Normal', -- Normal, Rusak Ringan, Rusak Berat, Hilang
      denda_catatan TEXT,
      FOREIGN KEY (pengembalian_id) REFERENCES pengembalian(id) ON DELETE CASCADE,
      FOREIGN KEY (barang_id) REFERENCES barang(id)
    );

    -- Pelanggaran Peminjaman Table (Scoring & Compliance)
    CREATE TABLE IF NOT EXISTS pelanggaran_peminjaman (
      id TEXT PRIMARY KEY,
      peminjam_id TEXT NOT NULL,
      peminjaman_id TEXT,
      jenis_pelanggaran TEXT NOT NULL, -- Terlambat, Rusak, Hilang, Tidak Lengkap, Tidak Mengembalikan
      hari_keterlambatan INTEGER DEFAULT 0,
      poin_penalti INTEGER NOT NULL DEFAULT 10,
      deskripsi TEXT NOT NULL,
      tanggal_kejadian TEXT NOT NULL,
      status_penyelesaian TEXT NOT NULL DEFAULT 'TERBUKA', -- TERBUKA, SELESAI, DIAMPUNI
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (peminjam_id) REFERENCES users(id),
      FOREIGN KEY (peminjaman_id) REFERENCES peminjaman(id)
    );

    -- Reservasi Ruangan Table (Schedule & Anti-Collision)
    CREATE TABLE IF NOT EXISTS reservasi_ruangan (
      id TEXT PRIMARY KEY,
      nomor_reservasi TEXT NOT NULL UNIQUE,
      ruangan_id TEXT NOT NULL,
      pemohon_id TEXT NOT NULL,
      tujuan TEXT NOT NULL,
      tanggal TEXT NOT NULL, -- YYYY-MM-DD
      jam_mulai TEXT NOT NULL, -- HH:MM
      jam_selesai TEXT NOT NULL, -- HH:MM
      status TEXT NOT NULL DEFAULT 'APPROVED', -- PENDING, APPROVED, REJECTED, CANCELLED, COMPLETED
      disetujui_oleh TEXT,
      catatan TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (ruangan_id) REFERENCES ruangan(id),
      FOREIGN KEY (pemohon_id) REFERENCES users(id),
      FOREIGN KEY (disetujui_oleh) REFERENCES users(id)
    );

    -- Maintenance / Perbaikan Aset Table
    CREATE TABLE IF NOT EXISTS maintenance (
      id TEXT PRIMARY KEY,
      nomor_laporan TEXT NOT NULL UNIQUE,
      barang_id TEXT NOT NULL,
      pelapor_id TEXT NOT NULL,
      tanggal_laporan TEXT NOT NULL,
      jenis_kerusakan TEXT NOT NULL,
      tingkat_kerusakan TEXT NOT NULL DEFAULT 'Sedang', -- Ringan, Sedang, Berat
      deskripsi TEXT NOT NULL,
      teknisi TEXT,
      vendor TEXT,
      estimasi_biaya REAL DEFAULT 0,
      biaya_aktual REAL DEFAULT 0,
      tanggal_mulai TEXT,
      target_selesai TEXT,
      tanggal_selesai TEXT,
      status TEXT NOT NULL DEFAULT 'Dilaporkan',
      -- Dilaporkan, Diverifikasi, Menunggu Perbaikan, Dalam Perbaikan, Menunggu Sparepart, Selesai, Tidak Dapat Diperbaiki, Dihapuskan
      hasil_perbaikan TEXT,
      sparepart TEXT,
      garansi TEXT,
      dokumentasi_url TEXT,
      catatan TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (barang_id) REFERENCES barang(id),
      FOREIGN KEY (pelapor_id) REFERENCES users(id)
    );

    -- Global Asset Lifecycle History Timeline Table
    CREATE TABLE IF NOT EXISTS asset_history (
      id TEXT PRIMARY KEY,
      barang_id TEXT NOT NULL,
      event_type TEXT NOT NULL, -- DIBUAT, PENGADAAN, PENEMPATAN, PERPINDAHAN, DIPINJAM, DIKEMBALIKAN, KERUSAKAN, MAINTENANCE, PERBAIKAN_SELESAI, PERUBAHAN_KONDISI, PENGHAPUSAN
      deskripsi TEXT NOT NULL,
      referensi_id TEXT,
      user_id TEXT,
      timestamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      metadata TEXT,
      FOREIGN KEY (barang_id) REFERENCES barang(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    -- Master Jurusan / Program Keahlian
    CREATE TABLE IF NOT EXISTS jurusan (
      id TEXT PRIMARY KEY,
      kode TEXT NOT NULL UNIQUE,
      nama TEXT NOT NULL,
      singkatan TEXT NOT NULL,
      deskripsi TEXT,
      kepala_jurusan_id TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (kepala_jurusan_id) REFERENCES users(id)
    );

    -- Master Tahun Ajaran & Semester
    CREATE TABLE IF NOT EXISTS tahun_ajaran (
      id TEXT PRIMARY KEY,
      tahun TEXT NOT NULL, -- e.g. '2025/2026'
      semester TEXT NOT NULL, -- 'Ganjil' | 'Genap'
      nama TEXT NOT NULL UNIQUE, -- e.g. '2025/2026 Ganjil'
      is_aktif INTEGER NOT NULL DEFAULT 0,
      tanggal_mulai TEXT,
      tanggal_selesai TEXT,
      keterangan TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    -- Penempatan Ruangan Kelas (Class Room Allocation)
    CREATE TABLE IF NOT EXISTS penempatan_kelas (
      id TEXT PRIMARY KEY,
      tahun_ajaran_id TEXT NOT NULL,
      tingkat TEXT NOT NULL, -- 'X', 'XI', 'XII'
      jurusan_id TEXT NOT NULL,
      nama_kelas TEXT NOT NULL, -- e.g. 'X RPL 1', 'XI TKJ 2'
      ruangan_id TEXT NOT NULL,
      wali_kelas_id TEXT,
      wali_kelas_nama TEXT,
      jumlah_siswa INTEGER NOT NULL DEFAULT 36,
      status TEXT NOT NULL DEFAULT 'AKTIF', -- 'AKTIF', 'NONAKTIF'
      keterangan TEXT,
      created_by TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (tahun_ajaran_id) REFERENCES tahun_ajaran(id),
      FOREIGN KEY (jurusan_id) REFERENCES jurusan(id),
      FOREIGN KEY (ruangan_id) REFERENCES ruangan(id),
      FOREIGN KEY (wali_kelas_id) REFERENCES users(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    );

    -- Kelistrikan / Power Infrastructure Table
    CREATE TABLE IF NOT EXISTS kelistrikan (
      id TEXT PRIMARY KEY,
      kode TEXT NOT NULL UNIQUE,
      nama TEXT NOT NULL,
      jenis TEXT NOT NULL, -- Panel Distribusi / MCB, Trafo / KWH Meter, Genset Cadangan, Jalur Stop Kontak, UPS / Inverter
      gedung_id TEXT NOT NULL,
      ruangan_id TEXT,
      daya_va INTEGER NOT NULL DEFAULT 13200,
      fasa TEXT NOT NULL DEFAULT '3 Phase',
      tegangan_volt INTEGER NOT NULL DEFAULT 220,
      beban_saat_ini_watt INTEGER NOT NULL DEFAULT 3500,
      sumber_daya TEXT NOT NULL DEFAULT 'PLN', -- PLN Utama, Genset Otomatis, Solar Cell / UPS
      jumlah_mcb INTEGER NOT NULL DEFAULT 12,
      jumlah_stop_kontak INTEGER NOT NULL DEFAULT 24,
      status TEXT NOT NULL DEFAULT 'NORMAL', -- NORMAL, BEBAN_TINGGI, PEMELIHARAAN, PADAM
      penanggung_jawab_id TEXT,
      tanggal_pemeriksaan_terakhir TEXT,
      keterangan TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (gedung_id) REFERENCES gedung(id),
      FOREIGN KEY (ruangan_id) REFERENCES ruangan(id),
      FOREIGN KEY (penanggung_jawab_id) REFERENCES users(id)
    );

    -- Wi-Fi & Network Access Points Table
    CREATE TABLE IF NOT EXISTS wifi_access_points (
      id TEXT PRIMARY KEY,
      kode TEXT NOT NULL UNIQUE,
      nama TEXT NOT NULL,
      ssid TEXT NOT NULL,
      merk_tipe TEXT NOT NULL,
      gedung_id TEXT NOT NULL,
      ruangan_id TEXT,
      posisi TEXT, -- Plafon, Dinding, Rak Server, Outdoor
      ip_address TEXT NOT NULL,
      mac_address TEXT,
      frekuensi TEXT NOT NULL DEFAULT 'Dual-Band (2.4 & 5 GHz)',
      bandwidth_mbps INTEGER NOT NULL DEFAULT 100,
      klien_terhubung INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ONLINE', -- ONLINE, DEGRADED, MAINTENANCE, OFFLINE
      penanggung_jawab_id TEXT,
      tanggal_restart_terakhir TEXT,
      keterangan TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (gedung_id) REFERENCES gedung(id),
      FOREIGN KEY (ruangan_id) REFERENCES ruangan(id),
      FOREIGN KEY (penanggung_jawab_id) REFERENCES users(id)
    );

    -- Kantin & Pujasera Kios Table
    CREATE TABLE IF NOT EXISTS kantin_kios (
      id TEXT PRIMARY KEY,
      kode TEXT NOT NULL UNIQUE, -- e.g. KTN-A01
      nama_kios TEXT NOT NULL,
      blok_lokasi TEXT NOT NULL, -- Pujasera Blok A, Pujasera Blok B, Kantin Gedung B
      nama_pemilik TEXT NOT NULL,
      nik_pemilik TEXT,
      no_telepon TEXT NOT NULL,
      luas_m2 REAL NOT NULL DEFAULT 9.0,
      daya_listrik_va INTEGER NOT NULL DEFAULT 2200,
      no_meter_listrik TEXT,
      fasilitas_sarpras TEXT NOT NULL DEFAULT 'Wastafel, Grease Trap, Stop Kontak',
      tarif_sewa_bulanan INTEGER NOT NULL DEFAULT 450000,
      tanggal_mulai_kontrak TEXT NOT NULL,
      tanggal_akhir_kontrak TEXT NOT NULL,
      status_operasional TEXT NOT NULL DEFAULT 'AKTIF', -- AKTIF, LIBUR, RENOVASI, KONTRAK_HABIS, DIBEKUKAN
      grade_sanitasi TEXT NOT NULL DEFAULT 'A', -- A, B, C, D
      metode_pembayaran TEXT NOT NULL DEFAULT 'Cash & QRIS',
      qris_nmid TEXT,
      penanggung_jawab_id TEXT,
      keterangan TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (penanggung_jawab_id) REFERENCES users(id)
    );

    -- Kantin Menu Items Table
    CREATE TABLE IF NOT EXISTS kantin_menu (
      id TEXT PRIMARY KEY,
      kios_id TEXT NOT NULL,
      kode_menu TEXT NOT NULL UNIQUE, -- e.g. MNU-KTN-A01-01
      nama_menu TEXT NOT NULL,
      kategori TEXT NOT NULL, -- Makanan Berat, Makanan Ringan / Snack, Minuman Sehat & Jus, Buah Segar, Pastry & Roti
      harga INTEGER NOT NULL DEFAULT 10000,
      kalori_est INTEGER NOT NULL DEFAULT 350,
      kandungan_gizi TEXT,
      status_sehat TEXT NOT NULL DEFAULT 'VERIFIKASI_SEHAT', -- VERIFIKASI_SEHAT, UJI_LAB, PERLU_EVALUASI
      status_ketersediaan TEXT NOT NULL DEFAULT 'TERSEDIA', -- TERSEDIA, HABIS, PRE_ORDER
      foto_url TEXT,
      keterangan TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (kios_id) REFERENCES kantin_kios(id) ON DELETE CASCADE
    );

    -- Kantin Inspeksi Sanitasi & UKS Table
    CREATE TABLE IF NOT EXISTS kantin_inspeksi (
      id TEXT PRIMARY KEY,
      nomor_inspeksi TEXT NOT NULL UNIQUE, -- e.g. INS-KTN-202608-01
      kios_id TEXT NOT NULL,
      tanggal_inspeksi TEXT NOT NULL,
      petugas_id TEXT,
      skor_kebersihan_dapur INTEGER NOT NULL DEFAULT 85,
      skor_pengelolaan_sampah_grease INTEGER NOT NULL DEFAULT 85,
      skor_higiene_penjamah INTEGER NOT NULL DEFAULT 90,
      skor_kualitas_air_alat INTEGER NOT NULL DEFAULT 85,
      skor_total INTEGER NOT NULL DEFAULT 86,
      grade TEXT NOT NULL DEFAULT 'A', -- A, B, C, D
      status_kelayakan TEXT NOT NULL DEFAULT 'LAYAK', -- SANGAT_LAYAK, LAYAK, BERSYARAT, TIDAK_LAYAK
      temuan_pelanggaran TEXT,
      rekomendasi_tindak_lanjut TEXT,
      tenggat_perbaikan TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (kios_id) REFERENCES kantin_kios(id) ON DELETE CASCADE,
      FOREIGN KEY (petugas_id) REFERENCES users(id)
    );

    -- Kantin Tagihan Sewa & Utilitas Table
    CREATE TABLE IF NOT EXISTS kantin_tagihan (
      id TEXT PRIMARY KEY,
      nomor_invoice TEXT NOT NULL UNIQUE, -- e.g. INV-KTN-202608-01
      kios_id TEXT NOT NULL,
      periode_bulan TEXT NOT NULL, -- e.g. Agustus 2026
      biaya_sewa_kios INTEGER NOT NULL DEFAULT 450000,
      meter_listrik_awal REAL NOT NULL DEFAULT 0,
      meter_listrik_akhir REAL NOT NULL DEFAULT 0,
      tarif_per_kwh INTEGER NOT NULL DEFAULT 1500,
      biaya_listrik INTEGER NOT NULL DEFAULT 0,
      biaya_air_kebersihan INTEGER NOT NULL DEFAULT 50000,
      total_tagihan INTEGER NOT NULL DEFAULT 500000,
      tanggal_terbit TEXT NOT NULL,
      tanggal_jatuh_tempo TEXT NOT NULL,
      status_pembayaran TEXT NOT NULL DEFAULT 'BELUM_BAYAR', -- LUNAS, BELUM_BAYAR, JATUH_TEMPO, MENUNGGU_VERIFIKASI
      tanggal_bayar TEXT,
      metode_bayar TEXT, -- QRIS, TRANSFER_BANK, TUNAI_KASIR_TU
      bukti_bayar_ref TEXT,
      catatan TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (kios_id) REFERENCES kantin_kios(id) ON DELETE CASCADE
    );

    -- Notifications Table
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      module TEXT NOT NULL, -- peminjaman, maintenance, ruangan, sistem
      link TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    -- Immutable Audit Logs Table with Checksum Hash
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      username TEXT NOT NULL,
      role TEXT NOT NULL,
      action TEXT NOT NULL, -- CREATE, READ, UPDATE, DELETE, LOGIN, APPROVE, REJECT, RETURN, TRANSFER
      module TEXT NOT NULL, -- Inventaris, Peminjaman, Ruangan, Maintenance, User, MasterData, Pengadaan
      entity TEXT NOT NULL,
      entity_id TEXT,
      timestamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      ip_address TEXT,
      user_agent TEXT,
      old_value TEXT,
      new_value TEXT,
      status TEXT NOT NULL DEFAULT 'SUCCESS',
      reason TEXT,
      checksum TEXT
    );

    -- Indexes for fast querying and integrity
    CREATE INDEX IF NOT EXISTS idx_barang_id_barang ON barang(id_barang);
    CREATE INDEX IF NOT EXISTS idx_barang_kode ON barang(kode_barang);
    CREATE INDEX IF NOT EXISTS idx_barang_ruangan ON barang(ruangan_id);
    CREATE INDEX IF NOT EXISTS idx_barang_kondisi ON barang(kondisi);
    CREATE INDEX IF NOT EXISTS idx_barang_status_op ON barang(status_operasional);
    CREATE INDEX IF NOT EXISTS idx_peminjaman_peminjam ON peminjaman(peminjam_id);
    CREATE INDEX IF NOT EXISTS idx_peminjaman_status ON peminjaman(status);
    CREATE INDEX IF NOT EXISTS idx_reservasi_ruangan_tgl ON reservasi_ruangan(ruangan_id, tanggal);
    CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id);
    CREATE INDEX IF NOT EXISTS idx_audit_module ON audit_logs(module);
    CREATE INDEX IF NOT EXISTS idx_asset_history_barang ON asset_history(barang_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_penempatan_ta ON penempatan_kelas(tahun_ajaran_id);
    CREATE INDEX IF NOT EXISTS idx_penempatan_jurusan ON penempatan_kelas(jurusan_id);
    CREATE INDEX IF NOT EXISTS idx_penempatan_ruangan ON penempatan_kelas(ruangan_id);
    CREATE INDEX IF NOT EXISTS idx_penempatan_tingkat ON penempatan_kelas(tingkat);
    CREATE INDEX IF NOT EXISTS idx_kantin_kios_kode ON kantin_kios(kode);
    CREATE INDEX IF NOT EXISTS idx_kantin_kios_status ON kantin_kios(status_operasional);
    CREATE INDEX IF NOT EXISTS idx_kantin_menu_kios ON kantin_menu(kios_id);
    CREATE INDEX IF NOT EXISTS idx_kantin_inspeksi_kios ON kantin_inspeksi(kios_id);
    CREATE INDEX IF NOT EXISTS idx_kantin_tagihan_kios ON kantin_tagihan(kios_id);
    CREATE INDEX IF NOT EXISTS idx_kantin_tagihan_status ON kantin_tagihan(status_pembayaran);
  `;

  db.run(schemaSql);

  const softDeletableTables = [
    'barang',
    'users',
    'ruangan',
    'kategori_barang',
    'gedung',
    'jurusan',
    'reservasi_ruangan',
    'penempatan_kelas',
    'kelistrikan',
    'wifi_access_points',
    'kantin_kios',
    'kantin_menu',
    'kantin_inspeksi',
    'kantin_tagihan'
  ];

  for (const table of softDeletableTables) {
    const columns = db.exec(`PRAGMA table_info(${table})`)[0]?.values ?? [];
    if (!columns.some(column => column[1] === 'deleted_at')) {
      db.run(`ALTER TABLE ${table} ADD COLUMN deleted_at TEXT`);
    }
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS deleted_records (
      id TEXT PRIMARY KEY,
      entity TEXT NOT NULL,
      record_id TEXT NOT NULL,
      label TEXT NOT NULL,
      deleted_by TEXT NOT NULL,
      deleted_by_username TEXT NOT NULL,
      deleted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      restore_data TEXT NOT NULL DEFAULT '{}'
    );
    CREATE INDEX IF NOT EXISTS idx_deleted_records_deleted_at ON deleted_records(deleted_at);
  `);
}
