import express from 'express';
import http from 'http';
import path from 'path';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import { initializeSchema } from './server/db/schema.js';
import { setupRealtimeServer } from './server/realtime.js';
import { processOverdueLoans } from './server/services/overdue.service.js';
import { processReservationStatuses } from './server/services/reservation-status.service.js';

// Route Imports
import authRoutes from './server/routes/auth.routes.js';
import barangRoutes from './server/routes/barang.routes.js';
import pengadaanRoutes from './server/routes/pengadaan.routes.js';
import peminjamanRoutes from './server/routes/peminjaman.routes.js';
import ruanganRoutes from './server/routes/ruangan.routes.js';
import maintenanceRoutes from './server/routes/maintenance.routes.js';
import masterRoutes from './server/routes/master.routes.js';
import usersRoutes from './server/routes/users.routes.js';
import notificationsRoutes from './server/routes/notifications.routes.js';
import auditRoutes from './server/routes/audit.routes.js';
import reportsRoutes from './server/routes/reports.routes.js';
import importExportRoutes from './server/routes/import-export.routes.js';
import penempatanRoutes from './server/routes/penempatan.routes.js';
import kelistrikanWifiRoutes from './server/routes/kelistrikan-wifi.routes.js';
import kantinRoutes from './server/routes/kantin.routes.js';
import trashRoutes from './server/routes/trash.routes.js';
import { seedDatabase } from './server/db/seed.js';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Initialize Relational Database & Seed Data
  await initializeSchema();
  await seedDatabase();

  // Run initial overdue check and schedule periodic checking every 30 seconds
  await processOverdueLoans();
  processReservationStatuses();
  setInterval(() => {
    processOverdueLoans().catch(err => console.error('Periodic overdue processing error:', err));
    try {
      processReservationStatuses();
    } catch (err) {
      console.error('Periodic room reservation status processing error:', err);
    }
  }, 30000);

  // Middlewares
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));
  app.use(cookieParser());

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/barang', barangRoutes);
  app.use('/api/pengadaan', pengadaanRoutes);
  app.use('/api/peminjaman', peminjamanRoutes);
  app.use('/api/ruangan', ruanganRoutes);
  app.use('/api/maintenance', maintenanceRoutes);
  app.use('/api/master', masterRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/audit', auditRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/import-export', importExportRoutes);
  app.use('/api/penempatan-kelas', penempatanRoutes);
  app.use('/api/kelistrikan-wifi', kelistrikanWifiRoutes);
  app.use('/api/kantin', kantinRoutes);
  app.use('/api/trash', trashRoutes);

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      system: 'LIMAPRAS v1.0',
      institution: 'SMKN 5 Kabupaten Tangerang',
      timestamp: new Date().toISOString()
    });
  });

  // Vite middleware for development vs Static serving in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  setupRealtimeServer(httpServer);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`=======================================================`);
    console.log(` LIMAPRAS v1.0 - SMKN 5 KABUPATEN TANGERANG`);
    console.log(` Server running on http://0.0.0.0:${PORT}`);
    console.log(` Real-Time WebSocket active on ws://0.0.0.0:${PORT}/ws`);
    console.log(`=======================================================`);
  });
}

startServer().catch(err => {
  console.error('Fatal error during server startup:', err);
  process.exit(1);
});
