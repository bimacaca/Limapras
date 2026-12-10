import fs from 'fs';
import path from 'path';
import initSqlJs, { Database, SqlValue } from 'sql.js';

let dbInstance: Database | null = null;
const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'limapras.db');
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

function excludeSoftDeletedRows(sql: string): string {
  if (!/^\s*(SELECT|WITH)\b/i.test(sql)) return sql;

  return sql.replace(/\b(FROM|JOIN)\s+([a-z_]\w*)\b/gi, (match, keyword: string, table: string) => {
    if (!SOFT_DELETABLE_TABLES.has(table.toLowerCase())) return match;
    return `${keyword} (SELECT * FROM ${table} WHERE deleted_at IS NULL)`;
  });
}

export async function getDatabase(): Promise<Database> {
  if (dbInstance) {
    return dbInstance;
  }

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const SQL = await initSqlJs();

  if (fs.existsSync(DB_FILE)) {
    try {
      const stats = fs.statSync(DB_FILE);
      if (stats.size < 100) {
        throw new Error('Database file is too small or truncated');
      }
      const fileBuffer = fs.readFileSync(DB_FILE);
      const testDb = new SQL.Database(fileBuffer);
      // Run sanity test to ensure the database file is intact and not malformed
      testDb.exec('PRAGMA schema_version;');
      testDb.run('PRAGMA foreign_keys = ON;');
      dbInstance = testDb;
    } catch (e) {
      console.warn('Failed reading or verifying existing database file, creating fresh instance:', e);
      try {
        if (fs.existsSync(DB_FILE)) {
          fs.unlinkSync(DB_FILE);
        }
      } catch (unlinkErr) {
        console.warn('Could not remove corrupt db file:', unlinkErr);
      }
      dbInstance = new SQL.Database();
      dbInstance.run('PRAGMA foreign_keys = ON;');
    }
  } else {
    dbInstance = new SQL.Database();
    dbInstance.run('PRAGMA foreign_keys = ON;');
  }
  
  return dbInstance;
}

export function saveDatabase(): void {
  if (!dbInstance) return;
  try {
    const data = dbInstance.export();
    const buffer = Buffer.from(data);
    // Directly write file to prevent Windows EPERM (-4048) renameSync file lock errors
    fs.writeFileSync(DB_FILE, buffer);
  } catch (err) {
    console.error('Error saving database to file:', err);
  }
}

export interface QueryResult<T = any> {
  columns: string[];
  values: SqlValue[][];
  rows: T[];
}

export function normalizeParams(params: any[] = []): SqlValue[] {
  if (!Array.isArray(params)) return [];
  return params.map(p => {
    if (p === undefined || p === null) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    if (typeof p === 'number' || typeof p === 'string') return p;
    if (p instanceof Date) return p.toISOString();
    if (p instanceof Uint8Array || Buffer.isBuffer(p)) return p;
    if (typeof p === 'object') {
      if (typeof p.barang_id === 'string') return p.barang_id;
      if (typeof p.id === 'string') return p.id;
      return JSON.stringify(p);
    }
    return String(p);
  });
}

function runQuery<T>(sql: string, params: any[], filterDeleted: boolean): T[] {
  if (!dbInstance) throw new Error('Database not initialized');
  const normalized = normalizeParams(params);
  const stmt = dbInstance.prepare(filterDeleted ? excludeSoftDeletedRows(sql) : sql);
  stmt.bind(normalized);
  const rows: T[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject() as unknown as T;
    rows.push(row);
  }
  stmt.free();
  return rows;
}

export function query<T = any>(sql: string, params: any[] = []): T[] {
  return runQuery<T>(sql, params, true);
}

export function queryIncludingDeleted<T = any>(sql: string, params: any[] = []): T[] {
  return runQuery<T>(sql, params, false);
}

export const queryAll = query;

export function queryOne<T = any>(sql: string, params: any[] = []): T | null {
  const rows = query<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

let inTransaction = false;

export function execute(sql: string, params: any[] = []): { lastInsertRowid: number; changes: number } {
  if (!dbInstance) throw new Error('Database not initialized');
  const normalized = normalizeParams(params);
  const stmt = dbInstance.prepare(sql);
  stmt.run(normalized);
  stmt.free();
  
  if (!inTransaction) {
    saveDatabase();
  }
  
  return {
    lastInsertRowid: 0,
    changes: 1
  };
}

export function runTransaction<T>(callback: () => T): T {
  if (!dbInstance) throw new Error('Database not initialized');
  if (inTransaction) {
    return callback();
  }

  inTransaction = true;
  dbInstance.run('BEGIN TRANSACTION;');
  try {
    const result = callback();
    dbInstance.run('COMMIT;');
    inTransaction = false;
    saveDatabase();
    return result;
  } catch (error) {
    inTransaction = false;
    try {
      dbInstance.run('ROLLBACK;');
    } catch (rbErr) {
      console.warn('Rollback warning (safe to ignore if already aborted):', rbErr);
    }
    throw error;
  }
}
