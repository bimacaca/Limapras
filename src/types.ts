export type UserRole = 
  | 'ADMIN'
  | 'OPERATOR'
  | 'GURU'
  | 'KEPALA_SEKOLAH'
  | 'WAKIL_KEPALA_SEKOLAH'
  | 'TENAGA_TEKNIS_TU'
  | 'OUTSOURCING';

export interface Role {
  id: string;
  name: string;
  display_name: string;
  description?: string;
}

export type ComplianceStatus = 'NORMAL' | 'PERINGATAN' | 'PERLU_PERSETUJUAN' | 'DIBATASI';

export interface User {
  id: string;
  username: string;
  email: string;
  full_name: string;
  nip_nis?: string;
  role_id: string;
  role_name: UserRole;
  role_display_name: string;
  department?: string;
  phone?: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'INACTIVE';
  violation_score: number;
  compliance_status: ComplianceStatus;
  permissions: string[];
  created_at?: string;
  updated_at?: string;
}

export type KondisiBarang = 'B' | 'KB' | 'RB'; // B = Baik, KB = Kurang Baik, RB = Rusak Berat

export type StatusOperasional = 
  | 'Tersedia'
  | 'Dipinjam'
  | 'Dalam Perbaikan'
  | 'Rusak'
  | 'Hilang'
  | 'Tidak Layak Pakai'
  | 'Dihapuskan';

export type StatusAset = 
  | 'Aset Tetap'
  | 'Aset Lancar'
  | 'Inventaris'
  | 'Hibah'
  | 'Dalam Proses'
  | 'Dihapuskan'
  | 'Dipindahtangankan';

export interface KategoriBarang {
  id: string;
  kode: string;
  nama: string;
  deskripsi?: string;
  total_aset?: number;
}

export interface Gedung {
  id: string;
  kode: string;
  nama: string;
  total_lantai: number;
  deskripsi?: string;
  total_ruangan?: number;
}

export interface Ruangan {
  id: string;
  kode: string;
  nama: string;
  jenis: string;
  gedung_id: string;
  gedung_nama?: string;
  gedung_kode?: string;
  lantai: number;
  kapasitas: number;
  penanggung_jawab_id?: string;
  penanggung_jawab_nama?: string;
  penanggung_jawab_phone?: string;
  fasilitas?: string;
  status: 'TERSEDIA' | 'DIGUNAKAN' | 'PEMELIHARAAN' | 'NONAKTIF';
  keterangan?: string;
  total_aset?: number;
  active: number;
}

export interface Barang {
  id: string;
  id_barang: string; // e.g. INV-2026-000001
  kode_barang: string; // e.g. 1.3.2.10.02.03.003
  id_awal?: string;
  nomor_registrasi?: string;
  nama_barang: string;
  kategori_id: string;
  kategori_nama?: string;
  kategori_kode?: string;
  merk?: string;
  tipe?: string;
  spesifikasi?: string;
  
  // Conditional vehicle fields
  nomor_sertifikat?: string;
  nomor_pabrik?: string;
  nomor_chasis?: string;
  nomor_mesin?: string;
  nomor_polisi?: string;

  // Specifications
  bahan?: string;
  ukuran?: string;
  konstruksi?: string;
  panjang?: number;
  lebar?: number;
  tinggi?: number;
  satuan?: string;

  // Procurement
  tahun_perolehan: number;
  tanggal_perolehan?: string;
  cara_perolehan?: string;
  sumber_dana?: string;
  nomor_bast?: string;
  tanggal_bast?: string;
  id_penerimaan?: string;
  nilai_perolehan?: number;
  harga_satuan: number;
  jumlah?: number;
  total_harga: number;
  pengadaan_id?: string;
  nomor_pengadaan?: string;

  // Status & condition
  kondisi: KondisiBarang;
  status_aset: StatusAset;
  status_operasional: StatusOperasional;
  is_borrowable: number; // 1 or 0

  // Location
  ruangan_id: string;
  ruangan_nama?: string;
  ruangan_kode?: string;
  gedung_nama?: string;
  posisi?: string;
  penanggung_jawab_id?: string;
  penanggung_jawab_nama?: string;

  keterangan?: string;
  foto_url?: string;
  qr_code?: string;
  active: number;
  created_at: string;
  updated_at: string;
}

export interface Pengadaan {
  id: string;
  nomor_pengadaan: string;
  tanggal: string;
  sumber_dana: string;
  cara_perolehan: string;
  vendor?: string;
  nomor_kontrak?: string;
  nomor_bast?: string;
  tanggal_bast?: string;
  total_nilai: number;
  status: string;
  keterangan?: string;
  creator_nama?: string;
  total_unit_terdaftar?: number;
  created_at: string;
}

export type LoanStatus = 
  | 'DRAFT'
  | 'WAITING_APPROVAL'
  | 'APPROVED'
  | 'BORROWED'
  | 'RETURN_REQUESTED'
  | 'RETURNED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'OVERDUE';

export interface PeminjamanItem {
  id: string;
  peminjaman_id: string;
  barang_id: string;
  id_barang?: string;
  kode_barang?: string;
  nama_barang?: string;
  merk?: string;
  tipe?: string;
  kondisi_saat_pinjam: KondisiBarang;
  kondisi_saat_kembali?: KondisiBarang;
  kondisi_aset_sekarang?: KondisiBarang;
  ruangan_nama?: string;
  status: string;
  catatan?: string;
}

export interface Peminjaman {
  id: string;
  nomor_transaksi: string;
  peminjam_id: string;
  peminjam_nama: string;
  peminjam_nip?: string;
  peminjam_unit?: string;
  peminjam_phone?: string;
  peminjam_kepatuhan?: ComplianceStatus;
  tujuan: string;
  tanggal_pengajuan: string;
  tanggal_mulai: string;
  batas_pengembalian: string;
  tanggal_disetujui?: string;
  disetujui_oleh?: string;
  disetujui_oleh_nama?: string;
  penanggung_jawab_id?: string;
  penanggung_jawab_nama?: string;
  status: LoanStatus;
  catatan?: string;
  bukti_serah_terima?: string;
  total_barang?: number;
  items?: PeminjamanItem[];
  created_at: string;
}

export interface PerpanjanganPeminjaman {
  id: string;
  peminjaman_id: string;
  pemohon_id: string;
  pemohon_nama?: string;
  tanggal_pengajuan: string;
  deadline_lama: string;
  deadline_baru: string;
  alasan: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  disetujui_oleh?: string;
  approver_nama?: string;
  catatan_approval?: string;
  created_at: string;
}

export interface Pengembalian {
  id: string;
  peminjaman_id: string;
  nomor_pengembalian: string;
  tanggal_pengembalian: string;
  petugas_penerima_id: string;
  penerima_nama?: string;
  kondisi_umum: string;
  catatan?: string;
  bukti_pengembalian?: string;
  created_at: string;
  details?: Array<{
    id: string;
    barang_id: string;
    id_barang: string;
    nama_barang: string;
    kondisi_kembali: KondisiBarang;
    status_barang: string;
    denda_catatan?: string;
  }>;
}

export interface Pelanggaran {
  id: string;
  peminjam_id: string;
  peminjam_nama: string;
  peminjam_nip?: string;
  peminjam_unit?: string;
  compliance_status?: ComplianceStatus;
  peminjaman_id?: string;
  nomor_transaksi?: string;
  jenis_pelanggaran: 'Terlambat' | 'Rusak' | 'Hilang' | 'Tidak Lengkap' | 'Tidak Mengembalikan';
  hari_keterlambatan: number;
  poin_penalti: number;
  deskripsi: string;
  tanggal_kejadian: string;
  status_penyelesaian: string;
  created_at: string;
}

export interface ReservasiRuangan {
  id: string;
  nomor_reservasi: string;
  ruangan_id: string;
  ruangan_nama?: string;
  ruangan_kode?: string;
  gedung_nama?: string;
  pemohon_id: string;
  pemohon_nama: string;
  pemohon_unit?: string;
  pemohon_phone?: string;
  tujuan: string;
  tanggal: string; // YYYY-MM-DD
  jam_mulai: string; // HH:MM
  jam_selesai: string; // HH:MM
  status: 'PENDING' | 'APPROVED' | 'IN_USE' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
  disetujui_oleh?: string;
  approver_nama?: string;
  catatan?: string;
  created_at: string;
}

export interface Maintenance {
  id: string;
  nomor_laporan: string;
  barang_id: string;
  id_barang?: string;
  kode_barang?: string;
  nama_barang?: string;
  merk?: string;
  tipe?: string;
  spesifikasi?: string;
  kondisi_aset?: KondisiBarang;
  ruangan_nama?: string;
  gedung_nama?: string;
  pelapor_id: string;
  pelapor_nama: string;
  pelapor_phone?: string;
  pelapor_unit?: string;
  tanggal_laporan: string;
  jenis_kerusakan: string;
  tingkat_kerusakan: 'Ringan' | 'Sedang' | 'Berat';
  deskripsi: string;
  teknisi?: string;
  vendor?: string;
  estimasi_biaya: number;
  biaya_aktual: number;
  tanggal_mulai?: string;
  target_selesai?: string;
  tanggal_selesai?: string;
  status: string;
  hasil_perbaikan?: string;
  tindakan_perbaikan?: string;
  rekomendasi?: string;
  sparepart?: string;
  garansi?: string;
  dokumentasi_url?: string;
  catatan?: string;
  created_at: string;
}

export interface PerpindahanBarang {
  id: string;
  barang_id: string;
  ruangan_asal_id: string;
  ruangan_asal_nama?: string;
  ruangan_tujuan_id: string;
  ruangan_tujuan_nama?: string;
  pic_asal_id?: string;
  pic_tujuan_id?: string;
  tanggal_pindah: string;
  alasan: string;
  nomor_surat?: string;
  user_id: string;
  user_nama?: string;
  created_at: string;
}

export interface AssetHistory {
  id: string;
  barang_id: string;
  event_type: string;
  deskripsi: string;
  referensi_id?: string;
  user_id?: string;
  user_nama?: string;
  timestamp: string;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  module: 'peminjaman' | 'maintenance' | 'ruangan' | 'sistem' | 'inventaris';
  link?: string;
  is_read: number;
  created_at: string;
}

export interface AuditLog {
  id: string;
  user_id?: string;
  username: string;
  role: string;
  action: string;
  module: string;
  entity: string;
  entity_id?: string;
  timestamp: string;
  ip_address?: string;
  user_agent?: string;
  old_value?: string;
  new_value?: string;
  status: string;
  reason?: string;
  checksum?: string;
}

export interface RealtimePayload {
  type: string;
  module: 'barang' | 'peminjaman' | 'ruangan' | 'pengadaan' | 'maintenance' | 'users' | 'notifications' | 'dashboard' | 'system' | 'penempatan_kelas' | 'kantin';
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'STATUS_CHANGE' | 'APPROVE' | 'REJECT' | 'RETURN' | 'COMPLETE' | 'CANCEL';
  entityId?: string;
  title?: string;
  message?: string;
  data?: any;
  targetUserId?: string;
  targetRoles?: string[];
  timestamp?: string;
}

export interface Jurusan {
  id: string;
  kode: string;
  nama: string;
  singkatan: string;
  deskripsi?: string;
  kepala_jurusan_id?: string;
  kepala_jurusan_nama?: string;
  kepala_jurusan_nip?: string;
  kepala_jurusan_phone?: string;
  kepala_jurusan_email?: string;
  total_kelas?: number;
  total_siswa?: number;
  classes?: any[];
}

export interface TahunAjaran {
  id: string;
  tahun: string;
  semester: 'Ganjil' | 'Genap';
  nama: string;
  is_aktif: number;
  tanggal_mulai?: string;
  tanggal_selesai?: string;
  keterangan?: string;
  total_kelas?: number;
  total_ruangan_terpakai?: number;
  total_siswa?: number;
}

export interface PenempatanKelas {
  id: string;
  tahun_ajaran_id: string;
  tahun_ajaran_nama?: string;
  tahun_ajaran_tahun?: string;
  tahun_ajaran_semester?: string;
  tahun_ajaran_is_aktif?: number;
  urutan_rombel?: string;
  tingkat: 'X' | 'XI' | 'XII';
  jurusan_id: string;
  jurusan_nama?: string;
  jurusan_singkatan?: string;
  jurusan_kode?: string;
  jurusan_deskripsi?: string;
  nama_kelas: string;
  ruangan_id: string;
  ruangan_nama?: string;
  ruangan_kode?: string;
  ruangan_jenis?: string;
  ruangan_lantai?: number;
  ruangan_kapasitas?: number;
  ruangan_fasilitas?: string;
  ruangan_status?: string;
  gedung_id?: string;
  gedung_nama?: string;
  gedung_kode?: string;
  gedung_total_lantai?: number;
  wali_kelas_id?: string;
  wali_kelas_nama?: string;
  wali_kelas_user_nama?: string;
  wali_kelas_nip?: string;
  wali_kelas_phone?: string;
  wali_kelas_email?: string;
  jumlah_siswa: number;
  status: 'AKTIF' | 'NONAKTIF';
  keterangan?: string;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
  total_aset_ruangan?: number;
  total_nilai_aset_ruangan?: number;
}

export interface PenempatanKelasDetail extends PenempatanKelas {
  ruangan_aset: Array<{
    id: string;
    id_barang: string;
    kode_barang: string;
    nama_barang: string;
    merk?: string;
    tipe?: string;
    spesifikasi?: string;
    kondisi: string;
    status_operasional: string;
    tahun_perolehan: number;
    jumlah: number;
    total_harga: number;
    foto_url?: string;
    qr_code?: string;
    kategori_nama?: string;
  }>;
  total_aset: number;
  total_nilai_aset: number;
  aset_kondisi_baik: number;
}

export type KelistrikanStatus = 'NORMAL' | 'BEBAN_TINGGI' | 'PEMELIHARAAN' | 'PADAM';

export interface Kelistrikan {
  id: string;
  kode: string;
  nama: string;
  jenis: string; // 'Panel Distribusi / MCB' | 'Trafo / KWH Meter' | 'Genset Cadangan' | 'Jalur Stop Kontak' | 'UPS / Inverter'
  gedung_id: string;
  gedung_nama?: string;
  gedung_kode?: string;
  ruangan_id?: string;
  ruangan_nama?: string;
  ruangan_kode?: string;
  daya_va: number;
  fasa: string; // '1 Phase' | '3 Phase'
  tegangan_volt: number;
  beban_saat_ini_watt: number;
  sumber_daya: string; // 'PLN' | 'Genset Otomatis' | 'Solar Cell / UPS'
  jumlah_mcb: number;
  jumlah_stop_kontak: number;
  status: KelistrikanStatus;
  penanggung_jawab_id?: string;
  penanggung_jawab_nama?: string;
  penanggung_jawab_phone?: string;
  tanggal_pemeriksaan_terakhir?: string;
  keterangan?: string;
  created_at?: string;
  updated_at?: string;
}

export type WifiStatus = 'ONLINE' | 'DEGRADED' | 'MAINTENANCE' | 'OFFLINE';

export interface WifiAccessPoint {
  id: string;
  kode: string;
  nama: string;
  ssid: string;
  merk_tipe: string;
  gedung_id: string;
  gedung_nama?: string;
  gedung_kode?: string;
  ruangan_id?: string;
  ruangan_nama?: string;
  ruangan_kode?: string;
  posisi?: string;
  ip_address: string;
  mac_address?: string;
  frekuensi: string;
  bandwidth_mbps: number;
  klien_terhubung: number;
  status: WifiStatus;
  penanggung_jawab_id?: string;
  penanggung_jawab_nama?: string;
  penanggung_jawab_phone?: string;
  tanggal_restart_terakhir?: string;
  keterangan?: string;
  created_at?: string;
  updated_at?: string;
}

export type KiosOperasionalStatus = 'AKTIF' | 'LIBUR' | 'RENOVASI' | 'KONTRAK_HABIS' | 'DIBEKUKAN';
export type GradeSanitasi = 'A' | 'B' | 'C' | 'D';
export type MenuKategori = 'Makanan Berat' | 'Makanan Ringan / Snack' | 'Minuman Sehat & Jus' | 'Buah Segar' | 'Pastry & Roti';
export type MenuStatusSehat = 'VERIFIKASI_SEHAT' | 'UJI_LAB' | 'PERLU_EVALUASI';
export type StatusPanganSehat = MenuStatusSehat;
export type MenuKetersediaan = 'TERSEDIA' | 'HABIS' | 'PRE_ORDER';
export type KetersediaanMenu = MenuKetersediaan;
export type InspeksiKelayakan = 'SANGAT_LAYAK' | 'LAYAK' | 'BERSYARAT' | 'TIDAK_LAYAK';
export type TagihanStatus = 'LUNAS' | 'BELUM_BAYAR' | 'JATUH_TEMPO' | 'MENUNGGU_VERIFIKASI';
export type TagihanMetode = 'QRIS' | 'TRANSFER_BANK' | 'TUNAI_KASIR_TU';

export interface KantinKios {
  id: string;
  kode: string; // e.g. KTN-A01
  nama_kios: string;
  blok_lokasi: string;
  nama_pemilik: string;
  nik_pemilik?: string;
  no_telepon: string;
  luas_m2: number;
  daya_listrik_va: number;
  no_meter_listrik?: string;
  fasilitas_sarpras: string;
  tarif_sewa_bulanan: number;
  tanggal_mulai_kontrak: string;
  tanggal_akhir_kontrak: string;
  status_operasional: KiosOperasionalStatus;
  grade_sanitasi?: GradeSanitasi;
  penanggung_jawab_id?: string;
  penanggung_jawab_nama?: string;
  keterangan?: string;
  created_at?: string;
  updated_at?: string;
}

export interface KantinMenu {
  id: string;
  kios_id: string;
  kios_nama?: string;
  kios_kode?: string;
  kode_menu: string; // e.g. MNU-KTN-A01-01
  nama_menu: string;
  kategori: MenuKategori;
  harga: number;
  kalori_est: number;
  kandungan_gizi?: string;
  status_sehat: MenuStatusSehat;
  status_ketersediaan: MenuKetersediaan;
  foto_url?: string;
  keterangan?: string;
  created_at?: string;
  updated_at?: string;
}

export interface KantinInspeksi {
  id: string;
  nomor_inspeksi: string; // e.g. INS-KTN-202608-01
  kios_id: string;
  kios_nama?: string;
  kios_kode?: string;
  tanggal_inspeksi: string;
  petugas_id?: string;
  petugas_nama?: string;
  skor_kebersihan_dapur: number; // 0-100
  skor_pengelolaan_sampah_grease: number; // 0-100
  skor_higiene_penjamah: number; // 0-100
  skor_kualitas_air_alat: number; // 0-100
  skor_total: number; // 0-100 (rata-rata atau berbobot)
  grade: GradeSanitasi;
  status_kelayakan: InspeksiKelayakan;
  temuan_pelanggaran?: string;
  rekomendasi_tindak_lanjut?: string;
  tenggat_perbaikan?: string;
  created_at?: string;
  updated_at?: string;
}

export interface KantinTagihan {
  id: string;
  nomor_invoice: string; // e.g. INV-KTN-202608-01
  kios_id: string;
  kios_nama?: string;
  kios_kode?: string;
  kios_pemilik?: string;
  periode_bulan: string; // e.g. Agustus 2026
  biaya_sewa_kios: number;
  meter_listrik_awal: number;
  meter_listrik_akhir: number;
  pemakaian_kwh?: number;
  tarif_per_kwh: number;
  biaya_listrik: number;
  biaya_air_kebersihan: number;
  total_tagihan: number;
  tanggal_terbit: string;
  tanggal_jatuh_tempo: string;
  status_pembayaran: TagihanStatus;
  tanggal_bayar?: string;
  metode_bayar?: TagihanMetode;
  bukti_bayar_ref?: string;
  catatan?: string;
  created_at?: string;
  updated_at?: string;
}


