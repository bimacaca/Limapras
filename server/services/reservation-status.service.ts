import { execute, query, runTransaction } from '../db/database.js';
import { logAudit } from './audit.service.js';
import { broadcastReservasiChange } from '../realtime.js';

interface ReservationStatusRecord {
  id: string;
  nomor_reservasi: string;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  status: string;
}

interface ReservationStatusChange extends ReservationStatusRecord {
  nextStatus: 'APPROVED' | 'IN_USE' | 'COMPLETED';
}

function getJakartaDateAndMinutes(now: Date): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute)
  };
}

function parseMinutes(time: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::\d{2})?$/.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function getJakartaDate(now: Date = new Date()): string {
  return getJakartaDateAndMinutes(now).date;
}

export function processReservationStatuses(now: Date = new Date()): number {
  const current = getJakartaDateAndMinutes(now);
  const reservations = query<ReservationStatusRecord>(`
    SELECT id, nomor_reservasi, tanggal, jam_mulai, jam_selesai, status
    FROM reservasi_ruangan
    WHERE status IN ('PENDING', 'APPROVED', 'IN_USE')
  `);
  const changes: ReservationStatusChange[] = [];

  for (const reservation of reservations) {
    const startMinutes = parseMinutes(reservation.jam_mulai);
    const endMinutes = parseMinutes(reservation.jam_selesai);
    if (
      startMinutes === null ||
      endMinutes === null ||
      endMinutes <= startMinutes ||
      !/^\d{4}-\d{2}-\d{2}$/.test(reservation.tanggal)
    ) continue;

    let nextStatus: ReservationStatusChange['nextStatus'];
    if (reservation.tanggal < current.date || (reservation.tanggal === current.date && current.minutes >= endMinutes)) {
      nextStatus = 'COMPLETED';
    } else if (
      reservation.tanggal === current.date &&
      current.minutes >= startMinutes &&
      current.minutes < endMinutes
    ) {
      nextStatus = 'IN_USE';
    } else {
      nextStatus = 'APPROVED';
    }

    if (reservation.status !== nextStatus) changes.push({ ...reservation, nextStatus });
  }

  if (changes.length === 0) return 0;

  runTransaction(() => {
    for (const change of changes) {
      execute('UPDATE reservasi_ruangan SET status = ? WHERE id = ?', [change.nextStatus, change.id]);
      logAudit({
        username: 'system',
        role: 'SYSTEM',
        action: 'UPDATE',
        module: 'Ruangan',
        entity: 'reservasi_ruangan',
        entityId: change.id,
        oldValue: { status: change.status },
        newValue: { status: change.nextStatus },
        reason: `Perubahan status reservasi otomatis menjadi ${change.nextStatus}.`
      });
    }
  });

  for (const change of changes) {
    const action = change.nextStatus === 'COMPLETED'
      ? 'COMPLETE'
      : change.nextStatus === 'APPROVED'
        ? 'APPROVE'
        : 'STATUS_CHANGE';
    const label = change.nextStatus === 'IN_USE'
      ? 'Sedang Digunakan'
      : change.nextStatus === 'COMPLETED'
        ? 'Selesai'
        : 'Terjadwal';
    broadcastReservasiChange(
      action,
      { id: change.id, nomor_reservasi: change.nomor_reservasi, status: change.nextStatus },
      `Reservasi ${change.nomor_reservasi} otomatis berubah menjadi ${label}.`
    );
  }

  return changes.length;
}
