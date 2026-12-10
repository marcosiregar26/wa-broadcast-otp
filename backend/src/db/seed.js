require('dotenv').config();
const db = require('./database');
const templateService = require('../services/templateService');
const authService = require('../services/authService');

async function runMigseed() {
  const driver = await db.initDb();

  // Pastikan template default, konfigurasi auth, dan profil admin tersedia
  const templates = templateService.listTemplates();
  const apiKey = authService.getApiKey();
  await db.getAdminProfile(process.env.ADMIN_USERNAME || 'admin');

  // Seed data awal grup & riwayat hanya jika tabel masih kosong
  const existingGroups = await db.getSavedGroups();
  if (existingGroups.length === 0) {
    await db.upsertGroups([
      {
        id: '120363000000000001@g.us',
        name: 'Grup Contoh - Pengumuman Kampus',
        participants: 25,
        isAnnounceOnly: false,
      },
      {
        id: '120363000000000002@g.us',
        name: 'Komunitas Contoh - Informasi Akademik',
        participants: 120,
        isAnnounceOnly: true,
      },
    ]);
  }

  const existingOtp = await db.getOtpHistory(1);
  if (existingOtp.length === 0) {
    await db.createOtpRequest({
      phone: '6281234567890',
      code: '123456',
      message: 'Kode OTP contoh hasil seed awal.',
      status: 'verified',
      expiresAt: Date.now() + 5 * 60 * 1000,
    });
  }

  console.log(
    `[Migseed] Migrasi dan seed selesai (${driver}). Template: ${templates.length}, API Key siap: ${Boolean(apiKey)}.`
  );
  process.exit(0);
}

runMigseed().catch((err) => {
  console.error('[Migseed] Gagal menjalankan migseed:', err.message);
  process.exit(1);
});
