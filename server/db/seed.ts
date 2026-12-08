import bcrypt from 'bcryptjs';
import { getDatabase, queryOne } from './database.js';

export async function seedDatabase() {
  const db = await getDatabase();
  
  // Check if users already seeded
  const checkUser = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM users');
  if (checkUser && checkUser.count > 0) {
    return; // Already seeded
  }

  console.log('Seeding LIMAPRAS v2.0 SMKN 5 Kabupaten Tangerang database...');

  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Roles
  const roles = [
    { id: 'role-admin', name: 'ADMIN', display_name: 'Administrator Sistem', description: 'Pengelolaan data master, hak akses, konfigurasi sistem, dan audit trail.' },
    { id: 'role-operator', name: 'OPERATOR', display_name: 'Operator Sarpras', description: 'Pengelolaan operasional harian aset, peminjaman, pengembalian, ruangan, dan maintenance.' },
    { id: 'role-guru', name: 'GURU', display_name: 'Guru / Tenaga Pendidik', description: 'Pengajuan peminjaman barang, reservasi ruangan, dan melihat riwayat peminjaman.' },
    { id: 'role-kepsek', name: 'KEPALA_SEKOLAH', display_name: 'Kepala Sekolah', description: 'Monitoring eksekutif, analisis nilai aset, laporan komprehensif, dan persetujuan kebijakan.' },
    { id: 'role-wakasek', name: 'WAKIL_KEPALA_SEKOLAH', display_name: 'Wakasek Bidang Sarpras', description: 'Monitoring sarana prasarana, verifikasi persetujuan khusus, dan perbaikan aset.' },
    { id: 'role-teknisi', name: 'TENAGA_TEKNIS_TU', display_name: 'Tenaga Teknis / TU', description: 'Pelaksanaan maintenance sarana prasarana, log perbaikan, dan bantuan inventaris.' },
    { id: 'role-outsourcing', name: 'OUTSOURCING', display_name: 'Tenaga Penunjang / Mitra', description: 'Akses terbatas untuk monitoring tugas lapangan tanpa hak akses master data.' },
  ];

  for (const r of roles) {
    db.run('INSERT INTO roles (id, name, display_name, description) VALUES (?, ?, ?, ?)', [r.id, r.name, r.display_name, r.description]);
  }

  // 2. Permissions
  const permissions = [
    { id: 'p-b-view', code: 'barang.view', module: 'Inventaris', description: 'Melihat daftar dan detail data barang' },
    { id: 'p-b-create', code: 'barang.create', module: 'Inventaris', description: 'Menambah aset dan inventaris baru' },
    { id: 'p-b-update', code: 'barang.update', module: 'Inventaris', description: 'Mengubah spesifikasi, kondisi, dan status barang' },
    { id: 'p-b-delete', code: 'barang.delete', module: 'Inventaris', description: 'Menghapus (soft delete) data barang' },
    { id: 'p-b-export', code: 'barang.export', module: 'Inventaris', description: 'Mengekspor data barang ke Excel/PDF' },
    { id: 'p-b-import', code: 'barang.import', module: 'Inventaris', description: 'Mengimpor data barang dari Excel/CSV' },
    { id: 'p-b-transfer', code: 'barang.transfer', module: 'Inventaris', description: 'Melakukan perpindahan lokasi aset' },
    
    { id: 'p-p-view', code: 'peminjaman.view', module: 'Peminjaman', description: 'Melihat transaksi peminjaman' },
    { id: 'p-p-create', code: 'peminjaman.create', module: 'Peminjaman', description: 'Mengajukan peminjaman barang' },
    { id: 'p-p-approve', code: 'peminjaman.approve', module: 'Peminjaman', description: 'Menyetujui dan menyerahkan peminjaman barang' },
    { id: 'p-p-return', code: 'peminjaman.return', module: 'Peminjaman', description: 'Menerima dan memeriksa pengembalian barang' },
    { id: 'p-p-extend', code: 'peminjaman.extend', module: 'Peminjaman', description: 'Mengajukan atau menyetujui perpanjangan' },
    
    { id: 'p-r-view', code: 'ruangan.view', module: 'Ruangan', description: 'Melihat jadwal dan daftar ruangan' },
    { id: 'p-r-book', code: 'ruangan.book', module: 'Ruangan', description: 'Mengajukan reservasi peminjaman ruangan' },
    { id: 'p-r-manage', code: 'ruangan.manage', module: 'Ruangan', description: 'Mengelola jadwal dan data ruangan' },
    
    { id: 'p-m-create', code: 'maintenance.create', module: 'Maintenance', description: 'Melaporkan kerusakan barang' },
    { id: 'p-m-update', code: 'maintenance.update', module: 'Maintenance', description: 'Memperbarui status dan progres perbaikan' },
    { id: 'p-m-view', code: 'maintenance.view', module: 'Maintenance', description: 'Melihat riwayat dan laporan pemeliharaan' },
    
    { id: 'p-l-view', code: 'laporan.view', module: 'Laporan', description: 'Melihat dashboard dan rekapitulasi laporan' },
    { id: 'p-l-export', code: 'laporan.export', module: 'Laporan', description: 'Mengekspor laporan resmi sarpras' },
    
    { id: 'p-a-view', code: 'audit.view', module: 'Audit', description: 'Melihat log jejak audit sistem' },
    { id: 'p-u-manage', code: 'user.manage', module: 'Pengguna', description: 'Mengelola data pengguna dan hak akses' },
    { id: 'p-md-manage', code: 'master.manage', module: 'Master Data', description: 'Mengelola data kategori, gedung, dan referensi' },
    { id: 'p-pg-manage', code: 'pengadaan.manage', module: 'Pengadaan', description: 'Mengelola surat & transaksi pengadaan aset' },
  ];

  for (const p of permissions) {
    db.run('INSERT INTO permissions (id, code, module, description) VALUES (?, ?, ?, ?)', [p.id, p.code, p.module, p.description]);
  }

  // Map permissions to roles
  // ADMIN gets ALL
  for (const p of permissions) {
    db.run('INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)', ['role-admin', p.id]);
  }

  // OPERATOR gets operational
  const opPerms = [
    'p-b-view', 'p-b-create', 'p-b-update', 'p-b-export', 'p-b-import', 'p-b-transfer',
    'p-p-view', 'p-p-create', 'p-p-approve', 'p-p-return', 'p-p-extend',
    'p-r-view', 'p-r-book', 'p-r-manage',
    'p-m-create', 'p-m-update', 'p-m-view',
    'p-l-view', 'p-l-export', 'p-pg-manage', 'p-md-manage'
  ];
  for (const pid of opPerms) {
    db.run('INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)', ['role-operator', pid]);
  }

  // GURU
  const guruPerms = ['p-b-view', 'p-p-view', 'p-p-create', 'p-p-extend', 'p-r-view', 'p-r-book', 'p-m-create', 'p-m-view'];
  for (const pid of guruPerms) {
    db.run('INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)', ['role-guru', pid]);
  }

  // KEPSEK & WAKASEK
  const execPerms = ['p-b-view', 'p-b-export', 'p-p-view', 'p-p-approve', 'p-r-view', 'p-m-view', 'p-l-view', 'p-l-export', 'p-a-view'];
  for (const pid of execPerms) {
    db.run('INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)', ['role-kepsek', pid]);
    db.run('INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)', ['role-wakasek', pid]);
  }

  // TEKNISI
  const teknisiPerms = ['p-b-view', 'p-m-create', 'p-m-update', 'p-m-view', 'p-r-view', 'p-p-view'];
  for (const pid of teknisiPerms) {
    db.run('INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)', ['role-teknisi', pid]);
  }

  // OUTSOURCING (Tenaga Lapangan/Kebersihan - hanya melihat barang dan lapor kerusakan)
  const outPerms = ['p-b-view', 'p-m-create'];
  for (const pid of outPerms) {
    db.run('INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)', ['role-outsourcing', pid]);
  }

  // 3. Users
  const users = [
    { id: 'usr-admin', username: 'admin', email: 'admin.sarpras@smkn5tangerang.sch.id', full_name: 'Super Administrator Sarpras', nip_nis: '198205122008011005', role_id: 'role-admin', department: 'Tata Usaha / IT', phone: '081288990001' },
    { id: 'usr-operator', username: 'operator', email: 'operator.sarpras@smkn5tangerang.sch.id', full_name: 'Ahmad Fauzi, S.Kom', nip_nis: '198903142014021003', role_id: 'role-operator', department: 'Pengelola Sarana Prasarana', phone: '081288990002' },
  ];

  for (const u of users) {
    db.run(
      `INSERT INTO users (id, username, email, password_hash, full_name, nip_nis, role_id, phone, department, status, compliance_status) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 'NORMAL')`,
      [u.id, u.username, u.email, passwordHash, u.full_name, u.nip_nis, u.role_id, u.phone, u.department]
    );
  }

  console.log('Database seeded successfully with SMKN 5 Tangerang inventory master data!');
}



