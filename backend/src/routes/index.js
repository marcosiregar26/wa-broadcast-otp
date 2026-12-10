const express = require('express');
const db = require('../db/database');
const otpProvider = require('../services/otpProvider');
const authService = require('../services/authService');
const templateService = require('../services/templateService');
const sessionStore = require('../services/sessionStore');

module.exports = function createRoutes(waManager, io, scheduler) {
  const router = express.Router();

  // --- Auth & API Key ---
  router.post('/auth/login', (req, res) => {
    const { username, password } = req.body || {};
    if (!authService.verifyCredentials(username, password)) {
      return res.status(401).json({ error: 'Username atau password salah.' });
    }
    const token = authService.signToken(username);
    res.json({ token, username });
  });

  router.get('/auth/me', authService.requireAdmin, (req, res) => {
    res.json({ username: req.admin.sub });
  });

  router.post('/auth/rename', authService.requireAdmin, (req, res) => {
    try {
      const username = authService.updateAdminUsername(req.body?.username);
      const token = authService.signToken(username);
      res.json({ token, username });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/auth/api-key', authService.requireAdmin, (req, res) => {
    res.json({ apiKey: authService.getApiKey() });
  });

  router.post('/auth/api-key/rotate', authService.requireAdmin, (req, res) => {
    res.json({ apiKey: authService.rotateApiKey() });
  });

  // Profil Admin (tersimpan di database)
  router.get('/auth/profile', authService.requireAdmin, async (req, res) => {
    try {
      const profile = await db.getAdminProfile(req.admin?.sub);
      res.json({ profile });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.put('/auth/profile', authService.requireAdmin, async (req, res) => {
    try {
      const { institution, bio, avatarUrl } = req.body || {};
      const profile = await db.updateAdminProfile(req.admin?.sub, {
        institution,
        bio,
        avatarUrl,
      });
      res.json({ profile });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Kontak Personal CSV (tersimpan di database)
  router.get('/contacts', authService.requireAdmin, async (req, res) => {
    try {
      const contacts = await db.getContacts();
      res.json({ contacts });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/contacts', authService.requireAdmin, async (req, res) => {
    try {
      const items = Array.isArray(req.body?.contacts) ? req.body.contacts : [];
      const contacts = await db.upsertContacts(items);
      res.json({ contacts });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.put('/contacts/:phone', authService.requireAdmin, async (req, res) => {
    try {
      const contacts = await db.updateContact(req.params.phone, req.body || {});
      res.json({ contacts });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/contacts/:phone', authService.requireAdmin, async (req, res) => {
    try {
      const contacts = await db.deleteContact(req.params.phone);
      res.json({ contacts });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/contacts', authService.requireAdmin, async (req, res) => {
    try {
      await db.clearContacts();
      res.json({ contacts: [] });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Cek status koneksi WhatsApp saat ini (publik untuk status bar)
  router.get('/status', (req, res) => {
    res.json(waManager.getState());
  });

  // Daftar nomor WhatsApp yang sudah pernah login (tersimpan di .wwebjs_auth)
  router.get('/sessions', authService.requireAdmin, (req, res) => {
    res.json({
      activeClientId: sessionStore.getActiveClientId(),
      sessions: sessionStore.listProfiles(),
    });
  });

  // Pindah ke nomor yang sudah pernah login tanpa scan QR ulang
  router.post('/sessions/switch', authService.requireAdmin, async (req, res) => {
    try {
      await waManager.switchSession(req.body?.clientId);
      res.json({ message: 'Menyambungkan ke nomor tersimpan...' });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Buat sesi baru untuk menautkan nomor tambahan tanpa menghapus sesi nomor lama
  router.post('/sessions/new', authService.requireAdmin, async (req, res) => {
    try {
      await waManager.startNewSession();
      res.json({ message: 'Menyiapkan tautan untuk nomor baru...' });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Minta kode pairing untuk login WhatsApp dengan nomor telepon (tanpa QR)
  router.post('/pairing-code', authService.requireAdmin, async (req, res) => {
    const { phone } = req.body;
    if (!phone || typeof phone !== 'string' || !phone.trim()) {
      return res.status(400).json({ error: 'Nomor WhatsApp wajib diisi.' });
    }
    try {
      const result = await waManager.requestPairingCode(phone);
      res.json(result);
    } catch (err) {
      console.error('[POST /api/pairing-code] Error:', err);
      res.status(400).json({ error: err.message });
    }
  });

  // Ambil daftar grup & komunitas yang terdaftar di akun WhatsApp yang login
  router.get('/groups', authService.requireAdmin, async (req, res) => {
    try {
      const groups = await waManager.getGroups();
      res.json({ groups });
    } catch (err) {
      console.error('[GET /api/groups] Error:', err);
      res.status(400).json({ error: err.message });
    }
  });

  // Kirim broadcast pesan (+ opsional media) ke grup-grup terpilih
  router.post('/broadcast', authService.requireAdmin, async (req, res) => {
    const { groupIds, message, delayMs, media } = req.body;

    if (waManager.getStatus() !== 'ready') {
      return res.status(400).json({ error: 'WhatsApp belum terhubung (belum scan QR / belum ready).' });
    }
    if (waManager.isSending) {
      return res.status(409).json({ error: 'Masih ada proses pengiriman broadcast yang berjalan.' });
    }
    if (!Array.isArray(groupIds) || groupIds.length === 0) {
      return res.status(400).json({ error: 'groupIds wajib diisi (array, minimal 1 grup).' });
    }
    if ((!message || typeof message !== 'string' || !message.trim()) && !media) {
      return res.status(400).json({ error: 'Pesan atau lampiran media wajib diisi.' });
    }

    const effectiveDelayMs =
      typeof delayMs === 'number' && delayMs >= 0
        ? delayMs
        : Number(process.env.DEFAULT_DELAY_MS) || 3000;

    try {
      res.status(202).json({ message: 'Broadcast dimulai.', total: groupIds.length });

      const results = await waManager.sendToGroups({
        groupIds,
        message: message || '',
        delayMs: effectiveDelayMs,
        media: media || null,
        onProgress: (progress) => {
          io.emit('wa:broadcast-progress', progress);
        },
      });

      io.emit('wa:broadcast-done', { results });
    } catch (err) {
      io.emit('wa:broadcast-error', { error: err.message });
    }
  });

  // Kirim broadcast pesan personal ke daftar kontak (CSV / manual)
  router.post('/broadcast/contacts', authService.requireAdmin, async (req, res) => {
    const { contacts, message, delayMs, media } = req.body;

    if (waManager.getStatus() !== 'ready') {
      return res.status(400).json({ error: 'WhatsApp belum terhubung.' });
    }
    if (waManager.isSending) {
      return res.status(409).json({ error: 'Masih ada proses pengiriman broadcast yang berjalan.' });
    }
    if (!Array.isArray(contacts) || contacts.length === 0) {
      return res.status(400).json({ error: 'Daftar kontak wajib diisi (minimal 1 kontak).' });
    }
    if ((!message || typeof message !== 'string' || !message.trim()) && !media) {
      return res.status(400).json({ error: 'Pesan atau lampiran media wajib diisi.' });
    }

    const effectiveDelayMs =
      typeof delayMs === 'number' && delayMs >= 0
        ? delayMs
        : Number(process.env.DEFAULT_DELAY_MS) || 3000;

    try {
      res.status(202).json({ message: 'Broadcast kontak dimulai.', total: contacts.length });

      const results = await waManager.sendToContacts({
        contacts,
        message: message || '',
        delayMs: effectiveDelayMs,
        media: media || null,
        onProgress: (progress) => {
          io.emit('wa:broadcast-progress', progress);
        },
      });

      io.emit('wa:broadcast-done', { results });
    } catch (err) {
      io.emit('wa:broadcast-error', { error: err.message });
    }
  });

  // --- Template Pesan ---
  router.get('/templates', authService.requireAdmin, (req, res) => {
    res.json({ templates: templateService.listTemplates() });
  });

  router.post('/templates', authService.requireAdmin, (req, res) => {
    try {
      const template = templateService.createTemplate(req.body || {});
      res.json({ template });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/templates/:id', authService.requireAdmin, (req, res) => {
    const templates = templateService.deleteTemplate(req.params.id);
    res.json({ templates });
  });

  // --- Jadwal Broadcast ---
  router.get('/schedules', authService.requireAdmin, (req, res) => {
    res.json({ schedules: scheduler.list() });
  });

  router.post('/schedules', authService.requireAdmin, (req, res) => {
    try {
      const schedule = scheduler.add(req.body || {});
      res.json({ schedule });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/schedules/:id', authService.requireAdmin, (req, res) => {
    const schedules = scheduler.remove(req.params.id);
    res.json({ schedules });
  });

  // Logout dari sesi WhatsApp saat ini
  router.post('/logout', authService.requireAdmin, async (req, res) => {
    try {
      await waManager.logout();
      res.json({ message: 'Berhasil logout.' });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Restart koneksi client
  router.post('/restart', authService.requireAdmin, async (req, res) => {
    try {
      await waManager.restart();
      res.json({ message: 'Client sedang direstart, tunggu QR baru muncul.' });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Hapus sesi tersimpan dan mulai ulang
  router.post('/reset-session', authService.requireAdmin, async (req, res) => {
    try {
      await waManager.resetSession();
      res.json({ message: 'Sesi dihapus, menunggu QR baru muncul.' });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Pengaturan akun/provider OTP
  router.get('/otp/config', authService.requireAdmin, (req, res) => {
    res.json({ config: otpProvider.getPublicConfig() });
  });

  router.post('/otp/config', authService.requireAdmin, (req, res) => {
    try {
      const config = otpProvider.saveConfig(req.body || {});
      res.json({ config, message: 'Pengaturan akun pengirim OTP disimpan.' });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/otp/test-meta', authService.requireAdmin, async (req, res) => {
    try {
      const info = await otpProvider.testMetaConnection();
      res.json(info);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Generate & kirim OTP otomatis (bisa pakai Login Admin atau X-API-Key dari aplikasi luar)
  router.post('/otp/send', authService.requireAdminOrApiKey, async (req, res) => {
    const { phone, length, expiresMinutes, template, provider } = req.body;
    if (!phone || typeof phone !== 'string' || !phone.trim()) {
      return res.status(400).json({ error: 'Nomor WhatsApp wajib diisi.' });
    }
    try {
      const result = await waManager.sendOtp({
        phone,
        length,
        expiresMinutes,
        template,
        provider,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/db-info', authService.requireAdmin, (req, res) => {
    res.json(db.getDbInfo());
  });

  // Verifikasi kode OTP (bisa pakai Login Admin atau X-API-Key)
  router.post('/otp/verify', authService.requireAdminOrApiKey, async (req, res) => {
    const { phone, code } = req.body;
    if (!phone || !code) {
      return res.status(400).json({ error: 'Nomor WhatsApp dan kode OTP wajib diisi.' });
    }
    try {
      const result = await waManager.verifyOtp({ phone, code });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/otp/history', authService.requireAdmin, async (req, res) => {
    try {
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
      const history = await db.getOtpHistory(limit);
      res.json({ history });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/broadcasts', authService.requireAdmin, async (req, res) => {
    try {
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
      const broadcasts = await db.getBroadcastHistory(limit);
      res.json({ broadcasts });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};
