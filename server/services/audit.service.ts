import crypto from 'crypto';
import { execute, queryOne } from '../db/database.js';

export interface AuditLogInput {
  userId?: string;
  user_id?: string;
  username: string;
  role: string;
  action: 'CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT' | 'APPROVE' | 'REJECT' | 'RETURN' | 'TRANSFER' | 'IMPORT' | 'EXPORT' | 'RESTART';
  module: 'Inventaris' | 'Peminjaman' | 'Ruangan' | 'Maintenance' | 'User' | 'MasterData' | 'Pengadaan' | 'Laporan' | 'Autentikasi' | 'Kelistrikan' | 'Wi-Fi' | 'Utilitas' | string;
  entity: string;
  entityId?: string;
  entity_id?: string;
  ipAddress?: string;
  ip_address?: string;
  userAgent?: string;
  user_agent?: string;
  oldValue?: any;
  old_value?: any;
  newValue?: any;
  new_value?: any;
  status?: 'SUCCESS' | 'FAILED' | 'WARNING';
  reason?: string;
}

export function logAudit(data: AuditLogInput): string {
  const id = `aud-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
  
  const finalUserId = data.userId || data.user_id;
  const finalEntityId = data.entityId || data.entity_id;
  const finalIp = data.ipAddress || data.ip_address;
  const finalUserAgent = data.userAgent || data.user_agent;
  const finalOldValue = data.oldValue || data.old_value;
  const finalNewValue = data.newValue || data.new_value;

  // Calculate tamper-evident checksum (including previous log hash for hash chaining)
  const lastLog = queryOne<{ checksum: string }>('SELECT checksum FROM audit_logs ORDER BY timestamp DESC, id DESC LIMIT 1');
  const prevHash = lastLog?.checksum || 'genesis-smkn5-limapras';
  
  const payloadToHash = `${id}|${finalUserId || ''}|${data.action}|${data.module}|${data.entity}|${finalEntityId || ''}|${timestamp}|${JSON.stringify(finalOldValue || '')}|${JSON.stringify(finalNewValue || '')}|${prevHash}`;
  const checksum = crypto.createHash('sha256').update(payloadToHash).digest('hex');

  execute(
    `INSERT INTO audit_logs (
      id, user_id, username, role, action, module, entity, entity_id, timestamp, ip_address, user_agent, old_value, new_value, status, reason, checksum
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      finalUserId || null,
      data.username,
      data.role,
      data.action,
      data.module,
      data.entity,
      finalEntityId || null,
      timestamp,
      finalIp || null,
      finalUserAgent || null,
      finalOldValue ? (typeof finalOldValue === 'string' ? finalOldValue : JSON.stringify(finalOldValue)) : null,
      finalNewValue ? (typeof finalNewValue === 'string' ? finalNewValue : JSON.stringify(finalNewValue)) : null,
      data.status || 'SUCCESS',
      data.reason || null,
      checksum
    ]
  );

  return id;
}
