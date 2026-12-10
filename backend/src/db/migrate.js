require('dotenv').config();
const db = require('./database');

async function runMigrate() {
  const driver = await db.initDb();
  const info = db.getDbInfo();
  console.log(`[Migrate] Schema database siap (${driver}: ${info.database}).`);
  process.exit(0);
}

runMigrate().catch((err) => {
  console.error('[Migrate] Gagal menjalankan migrasi:', err.message);
  process.exit(1);
});
