import { query, queryOne, execute, runTransaction } from '../db/database.js';
import { createNotification, notifyUsersByRole } from './notification.service.js';
import { broadcastPeminjamanChange } from '../realtime.js';

export function parseDeadlineDate(dateStr: string): Date {
  if (!dateStr) return new Date();
  const trimmed = dateStr.trim();
  // YYYY-MM-DD only
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    // Boundary is end of that date
    return new Date(y, m - 1, d, 23, 59, 59, 999);
  }
  return new Date(trimmed);
}

export function calculateLateDays(deadline: Date, now: Date = new Date()): number {
  const diffMs = now.getTime() - deadline.getTime();
  if (diffMs <= 0) return 0;
  return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

/**
 * Checks all active and borrowed loans, updates overdue statuses,
 * triggers notifications, and notifies operators & borrowers.
 */
export async function processOverdueLoans(): Promise<{
  processedOverdueCount: number;
  newOverdueNotifiedCount: number;
}> {
  try {
    const now = new Date();
    let processedOverdueCount = 0;
    let newOverdueNotifiedCount = 0;

    // 1. Fetch all loans that are currently BORROWED or OVERDUE
    const activeLoans = query<{
      id: string;
      nomor_transaksi: string;
      peminjam_id: string;
      peminjam_nama: string;
      peminjam_phone: string;
      peminjam_unit: string;
      batas_pengembalian: string;
      tanggal_mulai: string;
      status: string;
      compliance_status: string;
    }>(
      `SELECT p.id, p.nomor_transaksi, p.peminjam_id, p.batas_pengembalian, p.tanggal_mulai, p.status,
              u.full_name as peminjam_nama, u.phone as peminjam_phone, u.department as peminjam_unit, u.compliance_status
       FROM peminjaman p
       JOIN users u ON p.peminjam_id = u.id
       WHERE p.status IN ('BORROWED', 'OVERDUE', 'WAITING_APPROVAL', 'APPROVED')`
    );

    for (const loan of activeLoans) {
      if (!loan.batas_pengembalian) continue;
      const deadline = parseDeadlineDate(loan.batas_pengembalian);
      const isLate = now.getTime() > deadline.getTime();

      if (isLate) {
        const lateDays = calculateLateDays(deadline, now);

        if (loan.status === 'BORROWED') {
          // Transition BORROWED -> OVERDUE
          runTransaction(() => {
            execute(
              "UPDATE peminjaman SET status = 'OVERDUE', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
              [loan.id]
            );

            // Update user compliance status to PERINGATAN if currently NORMAL
            if (loan.compliance_status === 'NORMAL') {
              execute(
                "UPDATE users SET compliance_status = 'PERINGATAN', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                [loan.peminjam_id]
              );
            }
          });

          processedOverdueCount++;

          // Check if notification already exists for this loan to avoid duplicates
          const existingBorrowerNotif = queryOne<{ id: string }>(
            "SELECT id FROM notifications WHERE user_id = ? AND message LIKE ? LIMIT 1",
            [loan.peminjam_id, `%${loan.nomor_transaksi}%`]
          );

          if (!existingBorrowerNotif) {
            // Notify Borrower
            createNotification({
              userId: loan.peminjam_id,
              title: `⚠️ Peringatan Keterlambatan Pengembalian (${loan.nomor_transaksi})`,
              message: `Peminjaman ${loan.nomor_transaksi} telah melewati batas pengembalian (${loan.batas_pengembalian}). Anda terlambat ${lateDays} hari. Segera kembalikan sarana ke petugas Sarpras SMKN 5 Tangerang untuk menghindari sanksi penalti.`,
              module: 'peminjaman',
              link: '/peminjaman'
            });

            // Notify Operators & Admins
            const operatorRoles = ['OPERATOR', 'ADMIN', 'TENAGA_TEKNIS_TU', 'WAKIL_KEPALA_SEKOLAH'];
            for (const r of operatorRoles) {
              notifyUsersByRole(
                r,
                `⚠️ Aset Terlambat Dikembalikan: ${loan.nomor_transaksi}`,
                `Peminjam ${loan.peminjam_nama} (${loan.peminjam_unit || 'Guru'}) terlambat mengembalikan barang peminjaman ${loan.nomor_transaksi} (Batas: ${loan.batas_pengembalian}, Terlambat: ${lateDays} hari).`,
                'peminjaman',
                '/peminjaman'
              );
            }

            newOverdueNotifiedCount++;
          }

          broadcastPeminjamanChange(
            'STATUS_CHANGE',
            { id: loan.id, nomor_transaksi: loan.nomor_transaksi, status: 'OVERDUE', lateDays },
            `Peminjaman ${loan.nomor_transaksi} telah melewati batas pengembalian (Terlambat).`
          );
        } else if (loan.status === 'OVERDUE') {
          // Already marked overdue, check if notification was ever sent
          const existingBorrowerNotif = queryOne<{ id: string }>(
            "SELECT id FROM notifications WHERE user_id = ? AND message LIKE ? LIMIT 1",
            [loan.peminjam_id, `%${loan.nomor_transaksi}%`]
          );

          if (!existingBorrowerNotif) {
            createNotification({
              userId: loan.peminjam_id,
              title: `⚠️ Peringatan Keterlambatan Pengembalian (${loan.nomor_transaksi})`,
              message: `Peminjaman ${loan.nomor_transaksi} telah melewati batas pengembalian (${loan.batas_pengembalian}). Keterlambatan saat ini: ${lateDays} hari. Segera kembalikan sarana ke petugas Sarpras.`,
              module: 'peminjaman',
              link: '/peminjaman'
            });

            const operatorRoles = ['OPERATOR', 'ADMIN', 'TENAGA_TEKNIS_TU'];
            for (const r of operatorRoles) {
              notifyUsersByRole(
                r,
                `⚠️ Aset Belum Dikembalikan: ${loan.nomor_transaksi}`,
                `Peminjam ${loan.peminjam_nama} belum mengembalikan sarpras untuk peminjaman ${loan.nomor_transaksi} (Batas: ${loan.batas_pengembalian}, Terlambat: ${lateDays} hari).`,
                'peminjaman',
                '/peminjaman'
              );
            }
            newOverdueNotifiedCount++;
          }
        }
      }
    }

    return { processedOverdueCount, newOverdueNotifiedCount };
  } catch (err) {
    console.error('Error in processOverdueLoans:', err);
    return { processedOverdueCount: 0, newOverdueNotifiedCount: 0 };
  }
}
