import { execute, query } from '../db/database.js';
import { broadcastRealtimeEvent } from '../realtime.js';

export interface NotificationInput {
  userId: string;
  title: string;
  message: string;
  module: 'peminjaman' | 'maintenance' | 'ruangan' | 'sistem' | 'inventaris';
  link?: string;
}

export function createNotification(input: NotificationInput): string {
  const id = `ntf-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);

  execute(
    `INSERT INTO notifications (id, user_id, title, message, module, link, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
    [id, input.userId, input.title, input.message, input.module, input.link || null, timestamp]
  );

  // Broadcast real-time notification to the target user
  broadcastRealtimeEvent({
    type: 'NOTIFICATION_NEW',
    module: 'notifications',
    action: 'CREATE',
    entityId: id,
    title: input.title,
    message: input.message,
    targetUserId: input.userId,
    data: {
      id,
      user_id: input.userId,
      title: input.title,
      message: input.message,
      module: input.module,
      link: input.link,
      is_read: 0,
      created_at: timestamp
    }
  });

  return id;
}

export function notifyUsersByRole(roleName: string, title: string, message: string, module: 'peminjaman' | 'maintenance' | 'ruangan' | 'sistem' | 'inventaris', link?: string) {
  const users = query<{ id: string }>(
    `SELECT u.id FROM users u 
     JOIN roles r ON u.role_id = r.id 
     WHERE r.name = ? AND u.status = 'ACTIVE'`,
    [roleName]
  );

  for (const u of users) {
    createNotification({
      userId: u.id,
      title,
      message,
      module,
      link
    });
  }
}

