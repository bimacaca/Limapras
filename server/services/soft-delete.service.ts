import { randomUUID } from 'crypto';
import { execute, queryIncludingDeleted, queryOne, runTransaction } from '../db/database.js';

const SOFT_DELETABLE_TABLES = new Set([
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
]);

const RESTORABLE_FIELDS: Record<string, string[]> = {
  barang: ['active', 'status_operasional'],
  users: ['status'],
  ruangan: ['active', 'status']
};

export function softDeleteRecord(
  entity: string,
  recordId: string,
  label: string,
  userId: string,
  username: string,
  restoreData: Record<string, string | number | null> = {}
): string {
  if (!SOFT_DELETABLE_TABLES.has(entity)) {
    throw new Error(`Entity tidak mendukung soft delete: ${entity}`);
  }

  const record = queryOne<{ id: string }>(`SELECT id FROM ${entity} WHERE id = ?`, [recordId]);
  if (!record) throw new Error('Data tidak ditemukan atau sudah dihapus.');

  const deletedRecordId = randomUUID();
  runTransaction(() => {
    execute(
      `INSERT INTO deleted_records (id, entity, record_id, label, deleted_by, deleted_by_username, restore_data)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [deletedRecordId, entity, recordId, label, userId, username, JSON.stringify(restoreData)]
    );
    execute(`UPDATE ${entity} SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?`, [recordId]);
  });

  return deletedRecordId;
}

export function restoreDeletedRecord(deletedRecordId: string): { entity: string; recordId: string; label: string } | null {
  const deleted = queryOne<{
    id: string;
    entity: string;
    record_id: string;
    label: string;
    restore_data: string;
  }>('SELECT * FROM deleted_records WHERE id = ?', [deletedRecordId]);
  if (!deleted) return null;
  if (!SOFT_DELETABLE_TABLES.has(deleted.entity)) {
    throw new Error(`Entity tidak mendukung pemulihan: ${deleted.entity}`);
  }

  const data = JSON.parse(deleted.restore_data || '{}') as Record<string, string | number | null>;
  const existing = queryIncludingDeleted<{ id: string }>(
    `SELECT id FROM ${deleted.entity} WHERE id = ?`,
    [deleted.record_id]
  )[0];
  if (!existing) throw new Error('Data asli tidak ditemukan; pemulihan dibatalkan.');

  const fields = (RESTORABLE_FIELDS[deleted.entity] || []).filter(field =>
    Object.prototype.hasOwnProperty.call(data, field)
  );
  const setClause = ['deleted_at = NULL', ...fields.map(field => `${field} = ?`)].join(', ');
  const params = [...fields.map(field => data[field]), deleted.record_id];

  runTransaction(() => {
    execute(`UPDATE ${deleted.entity} SET ${setClause} WHERE id = ?`, params);
    execute('DELETE FROM deleted_records WHERE id = ?', [deletedRecordId]);
  });

  return { entity: deleted.entity, recordId: deleted.record_id, label: deleted.label };
}
