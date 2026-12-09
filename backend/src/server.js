require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const db = require('./db/database');
const WhatsAppManager = require('./whatsappClient');
const BroadcastScheduler = require('./services/schedulerService');
const createRoutes = require('./routes');

const PORT = process.env.PORT || 4000;
const rawOrigins = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
const FRONTEND_ORIGINS = rawOrigins.split(',').map((s) => s.trim()).filter(Boolean);
const corsOrigin = FRONTEND_ORIGINS.length === 1 ? FRONTEND_ORIGINS[0] : FRONTEND_ORIGINS;

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: corsOrigin, methods: ['GET', 'POST'] },
});

app.use(cors({ origin: corsOrigin }));
app.use(express.json({ limit: '20mb' }));

const waManager = new WhatsAppManager(io);
const scheduler = new BroadcastScheduler(waManager, io);

app.use('/api', createRoutes(waManager, io, scheduler));

io.on('connection', (socket) => {
  // Kirim status terkini (beserta profil/QR terakhir jika ada) begitu frontend baru connect ke socket
  const state = waManager.getState();
  socket.emit('wa:status', { status: state.status, me: state.me, loading: state.loading });
  if (state.status === 'qr' && state.qrImage) {
    socket.emit('wa:qr', { qrImage: state.qrImage });
  }
  if (state.pairingCode) {
    socket.emit('wa:pairing-code', { code: state.pairingCode, phone: state.pairingPhone });
  }
});

async function start() {
  await db.initDb();
  waManager.init();
  scheduler.start();
  server.listen(PORT, () => {
    console.log(`Backend WhatsApp Broadcast Bot berjalan di http://localhost:${PORT}`);
  });
}

process.on('unhandledRejection', (reason) => {
  console.error('[Server] Unhandled Rejection:', reason);
});

start().catch((err) => {
  console.error('[Server] Gagal menjalankan backend:', err);
  process.exit(1);
});
