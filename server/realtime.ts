import { WebSocketServer, WebSocket } from 'ws';
import type { Server as HttpServer } from 'http';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'limapras-secure-token-secret-2026-smkn5';

export interface ClientConnection {
  ws: WebSocket;
  isAlive: boolean;
  userId?: string;
  username?: string;
  roleName?: string;
}

export interface RealtimePayload {
  type: string;
  module: 'barang' | 'peminjaman' | 'ruangan' | 'pengadaan' | 'maintenance' | 'users' | 'notifications' | 'dashboard' | 'system' | 'kantin';
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'STATUS_CHANGE' | 'APPROVE' | 'REJECT' | 'RETURN' | 'COMPLETE' | 'CANCEL';
  entityId?: string;
  title?: string;
  message?: string;
  data?: any;
  targetUserId?: string;
  targetRoles?: string[];
  timestamp?: string;
}

const clients = new Set<ClientConnection>();
let wssInstance: WebSocketServer | null = null;

export function setupRealtimeServer(httpServer: HttpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  wssInstance = wss;

  wss.on('connection', (ws: WebSocket, req) => {
    const client: ClientConnection = {
      ws,
      isAlive: true
    };
    clients.add(client);

    // Try extracting auth token from URL query params or cookies if present
    try {
      if (req.url) {
        const url = new URL(req.url, 'http://localhost');
        const token = url.searchParams.get('token');
        if (token) {
          const decoded = jwt.verify(token, JWT_SECRET) as any;
          client.userId = decoded.id;
          client.username = decoded.username;
          client.roleName = decoded.role_name;
        }
      }
    } catch {
      // Unauthenticated client initially, can authenticate via message
    }

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', (messageData: string) => {
      try {
        const msg = JSON.parse(messageData.toString());
        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', timestamp: new Date().toISOString() }));
        } else if (msg.type === 'auth') {
          if (msg.token) {
            try {
              const decoded = jwt.verify(msg.token, JWT_SECRET) as any;
              client.userId = decoded.id;
              client.username = decoded.username;
              client.roleName = decoded.role_name;
              ws.send(JSON.stringify({
                type: 'auth_success',
                userId: client.userId,
                username: client.username,
                roleName: client.roleName
              }));
            } catch {
              ws.send(JSON.stringify({ type: 'auth_error', message: 'Token tidak valid' }));
            }
          } else if (msg.user) {
            client.userId = msg.user.id;
            client.username = msg.user.username;
            client.roleName = msg.user.role_name;
            ws.send(JSON.stringify({
              type: 'auth_success',
              userId: client.userId,
              username: client.username,
              roleName: client.roleName
            }));
          }
        }
      } catch (err) {
        // Ignore malformed json
      }
    });

    ws.on('close', () => {
      clients.delete(client);
    });

    ws.on('error', () => {
      clients.delete(client);
    });

    // Send initial welcome & connection ack
    ws.send(JSON.stringify({
      type: 'connected',
      message: 'Terhubung ke LIMAPRAS Real-Time Engine (SMKN 5 Kabupaten Tangerang)',
      activeClients: clients.size,
      timestamp: new Date().toISOString()
    }));
  });

  // Heartbeat interval to check alive connections every 25 seconds
  const interval = setInterval(() => {
    for (const client of clients) {
      if (!client.isAlive) {
        client.ws.terminate();
        clients.delete(client);
        continue;
      }
      client.isAlive = false;
      try {
        client.ws.ping();
      } catch {
        clients.delete(client);
      }
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(interval);
  });

  console.log('⚡ Real-Time WebSocket Engine initialized on /ws');
  return wss;
}

export function broadcastRealtimeEvent(event: RealtimePayload) {
  const payloadStr = JSON.stringify({
    ...event,
    timestamp: event.timestamp || new Date().toISOString()
  });

  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      // Check target filters
      if (event.targetUserId && client.userId && client.userId !== event.targetUserId) {
        continue;
      }

      if (event.targetRoles && event.targetRoles.length > 0) {
        if (!client.roleName || !event.targetRoles.includes(client.roleName)) {
          // If event has specific roles, only send to matching clients
          if (!event.targetUserId || client.userId !== event.targetUserId) {
            continue;
          }
        }
      }

      try {
        client.ws.send(payloadStr);
      } catch (err) {
        console.error('Error sending realtime event to client:', err);
      }
    }
  }
}

// Convenience Broadcast Helpers
export function broadcastBarangChange(action: RealtimePayload['action'], data?: any, message?: string) {
  broadcastRealtimeEvent({
    type: `BARANG_${action}`,
    module: 'barang',
    action,
    entityId: data?.id,
    title: 'Pembaruan Data Sarpras / Barang',
    message: message || `Data sarana & prasarana telah diperbarui.`,
    data
  });
}

export function broadcastPeminjamanChange(action: RealtimePayload['action'], data?: any, message?: string, targetUserId?: string) {
  broadcastRealtimeEvent({
    type: `PEMINJAMAN_${action}`,
    module: 'peminjaman',
    action,
    entityId: data?.id,
    title: 'Status Peminjaman Barang Diperbarui',
    message: message || `Status pengajuan peminjaman barang telah diperbarui.`,
    data,
    targetUserId
  });
}

export function broadcastRuanganChange(action: RealtimePayload['action'], data?: any, message?: string) {
  broadcastRealtimeEvent({
    type: `RUANGAN_${action}`,
    module: 'ruangan',
    action,
    entityId: data?.id,
    title: 'Pembaruan Data Ruangan & Fasilitas',
    message: message || `Data ruangan telah diperbarui.`,
    data
  });
}

export function broadcastReservasiChange(action: RealtimePayload['action'], data?: any, message?: string, targetUserId?: string) {
  broadcastRealtimeEvent({
    type: `RESERVASI_${action}`,
    module: 'ruangan',
    action,
    entityId: data?.id,
    title: 'Jadwal Reservasi Ruangan Diperbarui',
    message: message || `Jadwal pemakaian ruangan telah diperbarui.`,
    data,
    targetUserId
  });
}

export function broadcastPengadaanChange(action: RealtimePayload['action'], data?: any, message?: string) {
  broadcastRealtimeEvent({
    type: `PENGADAAN_${action}`,
    module: 'pengadaan',
    action,
    entityId: data?.id,
    title: 'Pembaruan Pengadaan Sarpras',
    message: message || `Data pengadaan sarana dan prasarana telah diperbarui.`,
    data
  });
}

export function broadcastMaintenanceChange(action: RealtimePayload['action'], data?: any, message?: string) {
  broadcastRealtimeEvent({
    type: `MAINTENANCE_${action}`,
    module: 'maintenance',
    action,
    entityId: data?.id,
    title: 'Pembaruan Laporan Pemeliharaan / Perbaikan',
    message: message || `Laporan perbaikan sarpras telah diperbarui.`,
    data
  });
}
