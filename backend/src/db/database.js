const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.resolve(__dirname, '../../data');
const SQLITE_PATH = path.join(DATA_DIR, 'wa_broadcast.db');
const SQLITE_SCHEMA_PATH = path.resolve(__dirname, '../../database/schema.sql');
const MYSQL_SCHEMA_PATH = path.resolve(__dirname, '../../database/schema.mysql.sql');

let driver = null; // 'mysql' | 'sqlite'
let pool = null;
let sqliteDb = null;

async function initMysql() {
  const host = process.env.DB_HOST || '127.0.0.1';
  const port = Number(process.env.DB_PORT) || 3306;
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const database = process.env.DB_NAME || 'wa_broadcast_bot';

  const bootstrap = await mysql.createConnection({
    host,
    port,
    user,
    password,
    multipleStatements: true,
    connectTimeout: 2500,
  });

  try {
    const schemaSql = fs.readFileSync(MYSQL_SCHEMA_PATH, 'utf8');
    await bootstrap.query(schemaSql);
  } finally {
    await bootstrap.end();
  }

  pool = mysql.createPool({
    host,
    port,
    user,
    password,
    database,
    waitForConnections: true,
    connectionLimit: 10,
  });

  driver = 'mysql';
  console.log(`[DB] Terhubung ke MySQL Laragon (${host}:${port}/${database})`);
}

function initSqlite() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  sqliteDb = new DatabaseSync(SQLITE_PATH);
  sqliteDb.exec('PRAGMA foreign_keys = ON;');
  sqliteDb.exec('PRAGMA journal_mode = WAL;');
  const schemaSql = fs.readFileSync(SQLITE_SCHEMA_PATH, 'utf8');
  sqliteDb.exec(schemaSql);
  driver = 'sqlite';
  console.log(`[DB] Menggunakan SQLite lokal (${SQLITE_PATH})`);
}

async function initDb() {
  if (driver) return driver;

  const clientPref = (process.env.DB_CLIENT || 'auto').toLowerCase();
  if (clientPref === 'sqlite') {
    initSqlite();
    return driver;
  }

  try {
    await initMysql();
  } catch (err) {
    if (clientPref === 'mysql') {
      throw new Error(`Gagal terhubung ke MySQL Laragon: ${err.message}`);
    }
    console.warn(
      `[DB] MySQL Laragon belum aktif (${err.code || err.message}), beralih ke SQLite lokal.`
    );
    initSqlite();
  }

  return driver;
}

function getDbInfo() {
  return {
    driver: driver || 'uninitialized',
    host: driver === 'mysql' ? process.env.DB_HOST || '127.0.0.1' : null,
    port: driver === 'mysql' ? Number(process.env.DB_PORT) || 3306 : null,
    database: driver === 'mysql' ? process.env.DB_NAME || 'wa_broadcast_bot' : SQLITE_PATH,
  };
}

async function upsertSession({ phoneNumber, displayName, status = 'ready' }) {
  if (!phoneNumber) return null;
  const now = Date.now();
  const phone = String(phoneNumber);

  if (driver === 'mysql') {
    await pool.execute(
      `INSERT INTO wa_sessions (phone_number, display_name, status, last_connected_at, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         display_name = VALUES(display_name),
         status = VALUES(status),
         last_connected_at = VALUES(last_connected_at)`,
      [phone, displayName || null, status, now, now]
    );
    const [rows] = await pool.execute('SELECT * FROM wa_sessions WHERE phone_number = ?', [phone]);
    return rows[0] || null;
  }

  sqliteDb
    .prepare(
      `INSERT INTO wa_sessions (phone_number, display_name, status, last_connected_at, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(phone_number) DO UPDATE SET
         display_name = excluded.display_name,
         status = excluded.status,
         last_connected_at = excluded.last_connected_at`
    )
    .run(phone, displayName || null, status, now, now);
  return sqliteDb.prepare('SELECT * FROM wa_sessions WHERE phone_number = ?').get(phone) || null;
}

async function markSessionDisconnected(sessionId) {
  if (!sessionId) return;
  if (driver === 'mysql') {
    await pool.execute("UPDATE wa_sessions SET status = 'disconnected' WHERE id = ?", [sessionId]);
    return;
  }
  sqliteDb.prepare("UPDATE wa_sessions SET status = 'disconnected' WHERE id = ?").run(sessionId);
}

async function upsertGroups(groups) {
  const now = Date.now();
  if (driver === 'mysql') {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      for (const g of groups) {
        await conn.execute(
          `INSERT INTO \`groups\` (id, name, participants_count, is_announce_only, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             name = VALUES(name),
             participants_count = VALUES(participants_count),
             is_announce_only = VALUES(is_announce_only),
             updated_at = VALUES(updated_at)`,
          [g.id, g.name || g.id, g.participants || 0, g.isAnnounceOnly ? 1 : 0, now]
        );
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
    return;
  }

  const stmt = sqliteDb.prepare(
    `INSERT INTO groups (id, name, participants_count, is_announce_only, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       participants_count = excluded.participants_count,
       is_announce_only = excluded.is_announce_only,
       updated_at = excluded.updated_at`
  );
  sqliteDb.exec('BEGIN');
  try {
    for (const g of groups) {
      stmt.run(g.id, g.name || g.id, g.participants || 0, g.isAnnounceOnly ? 1 : 0, now);
    }
    sqliteDb.exec('COMMIT');
  } catch (err) {
    sqliteDb.exec('ROLLBACK');
    throw err;
  }
}

async function getSavedGroups() {
  if (driver === 'mysql') {
    const [rows] = await pool.execute('SELECT * FROM `groups` ORDER BY name ASC');
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      participants: row.participants_count,
      isAnnounceOnly: Boolean(row.is_announce_only),
    }));
  }

  return sqliteDb
    .prepare('SELECT * FROM groups ORDER BY name ASC')
    .all()
    .map((row) => ({
      id: row.id,
      name: row.name,
      participants: row.participants_count,
      isAnnounceOnly: Boolean(row.is_announce_only),
    }));
}

async function createBroadcast({ sessionId = null, message, delayMs, totalGroups }) {
  const now = Date.now();
  if (driver === 'mysql') {
    const [res] = await pool.execute(
      `INSERT INTO broadcasts (session_id, message, delay_ms, total_groups, status, created_at)
       VALUES (?, ?, ?, ?, 'processing', ?)`,
      [sessionId, message, delayMs, totalGroups, now]
    );
    return Number(res.insertId);
  }

  const res = sqliteDb
    .prepare(
      `INSERT INTO broadcasts (session_id, message, delay_ms, total_groups, status, created_at)
       VALUES (?, ?, ?, ?, 'processing', ?)`
    )
    .run(sessionId, message, delayMs, totalGroups, now);
  return Number(res.lastInsertRowid);
}

async function addBroadcastLog({ broadcastId, groupId, status, errorMessage = null }) {
  const now = Date.now();
  if (driver === 'mysql') {
    await pool.execute(
      `INSERT IGNORE INTO \`groups\` (id, name, participants_count, is_announce_only, updated_at)
       VALUES (?, ?, 0, 0, ?)`,
      [groupId, groupId, now]
    );
    const [gRows] = await pool.execute('SELECT name FROM `groups` WHERE id = ?', [groupId]);
    const groupName = gRows[0]?.name || groupId;
    await pool.execute(
      `INSERT INTO broadcast_logs (broadcast_id, group_id, group_name, status, error_message, sent_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [broadcastId, groupId, groupName, status, errorMessage, now]
    );
    return groupName;
  }

  sqliteDb
    .prepare(
      `INSERT INTO groups (id, name, participants_count, is_announce_only, updated_at)
       VALUES (?, ?, 0, 0, ?)
       ON CONFLICT(id) DO NOTHING`
    )
    .run(groupId, groupId, now);
  const groupRow = sqliteDb.prepare('SELECT name FROM groups WHERE id = ?').get(groupId);
  const groupName = groupRow?.name || groupId;
  sqliteDb
    .prepare(
      `INSERT INTO broadcast_logs (broadcast_id, group_id, group_name, status, error_message, sent_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(broadcastId, groupId, groupName, status, errorMessage, now);
  return groupName;
}

async function finishBroadcast({ broadcastId, successCount, failedCount, status = 'completed' }) {
  const now = Date.now();
  if (driver === 'mysql') {
    await pool.execute(
      `UPDATE broadcasts
       SET success_count = ?, failed_count = ?, status = ?, completed_at = ?
       WHERE id = ?`,
      [successCount, failedCount, status, now, broadcastId]
    );
    return;
  }

  sqliteDb
    .prepare(
      `UPDATE broadcasts
       SET success_count = ?, failed_count = ?, status = ?, completed_at = ?
       WHERE id = ?`
    )
    .run(successCount, failedCount, status, now, broadcastId);
}

async function getBroadcastHistory(limit = 20) {
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
  if (driver === 'mysql') {
    const [rows] = await pool.query(
      `SELECT * FROM broadcasts ORDER BY created_at DESC LIMIT ${safeLimit}`
    );
    const results = [];
    for (const b of rows) {
      const [logs] = await pool.execute(
        'SELECT * FROM broadcast_logs WHERE broadcast_id = ? ORDER BY id ASC',
        [b.id]
      );
      results.push({
        id: b.id,
        message: b.message,
        delayMs: b.delay_ms,
        totalGroups: b.total_groups,
        successCount: b.success_count,
        failedCount: b.failed_count,
        status: b.status,
        createdAt: b.created_at,
        completedAt: b.completed_at,
        logs: logs.map((l) => ({
          id: l.id,
          groupId: l.group_id,
          name: l.group_name,
          status: l.status,
          error: l.error_message,
          sentAt: l.sent_at,
        })),
      });
    }
    return results;
  }

  const rows = sqliteDb
    .prepare('SELECT * FROM broadcasts ORDER BY created_at DESC LIMIT ?')
    .all(safeLimit);
  const logStmt = sqliteDb.prepare(
    'SELECT * FROM broadcast_logs WHERE broadcast_id = ? ORDER BY id ASC'
  );
  return rows.map((b) => ({
    id: b.id,
    message: b.message,
    delayMs: b.delay_ms,
    totalGroups: b.total_groups,
    successCount: b.success_count,
    failedCount: b.failed_count,
    status: b.status,
    createdAt: b.created_at,
    completedAt: b.completed_at,
    logs: logStmt.all(b.id).map((l) => ({
      id: l.id,
      groupId: l.group_id,
      name: l.group_name,
      status: l.status,
      error: l.error_message,
      sentAt: l.sent_at,
    })),
  }));
}

async function createOtpRequest({
  sessionId = null,
  phone,
  code = null,
  message = null,
  status = 'sent',
  errorMessage = null,
  expiresAt = null,
}) {
  const now = Date.now();
  if (driver === 'mysql') {
    const [res] = await pool.execute(
      `INSERT INTO otp_requests (session_id, phone, code, message, status, error_message, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [sessionId, phone, code, message, status, errorMessage, expiresAt, now]
    );
    return {
      id: Number(res.insertId),
      phone,
      code,
      status,
      error: errorMessage,
      expiresAt,
      createdAt: now,
    };
  }

  const res = sqliteDb
    .prepare(
      `INSERT INTO otp_requests (session_id, phone, code, message, status, error_message, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(sessionId, phone, code, message, status, errorMessage, expiresAt, now);
  return {
    id: Number(res.lastInsertRowid),
    phone,
    code,
    status,
    error: errorMessage,
    expiresAt,
    createdAt: now,
  };
}

async function getLatestSentOtpByPhone(phone) {
  if (driver === 'mysql') {
    const [rows] = await pool.execute(
      `SELECT * FROM otp_requests
       WHERE phone = ? AND status = 'sent'
       ORDER BY created_at DESC
       LIMIT 1`,
      [phone]
    );
    return rows[0] || null;
  }

  return (
    sqliteDb
      .prepare(
        `SELECT * FROM otp_requests
         WHERE phone = ? AND status = 'sent'
         ORDER BY created_at DESC
         LIMIT 1`
      )
      .get(phone) || null
  );
}

async function updateOtpStatus(id, status, verifiedAt = null) {
  if (driver === 'mysql') {
    await pool.execute('UPDATE otp_requests SET status = ?, verified_at = ? WHERE id = ?', [
      status,
      verifiedAt,
      id,
    ]);
    return;
  }
  sqliteDb
    .prepare('UPDATE otp_requests SET status = ?, verified_at = ? WHERE id = ?')
    .run(status, verifiedAt, id);
}

async function getOtpHistory(limit = 30) {
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 30));
  if (driver === 'mysql') {
    const [rows] = await pool.query(
      `SELECT id, phone, code, status, error_message AS error, expires_at AS expiresAt,
              verified_at AS verifiedAt, created_at AS createdAt
       FROM otp_requests
       ORDER BY created_at DESC
       LIMIT ${safeLimit}`
    );
    return rows;
  }

  return sqliteDb
    .prepare(
      `SELECT id, phone, code, status, error_message AS error, expires_at AS expiresAt,
              verified_at AS verifiedAt, created_at AS createdAt
       FROM otp_requests
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .all(safeLimit);
}

async function getAdminProfile(username = 'admin') {
  const uname = String(username || 'admin').trim() || 'admin';
  const now = Date.now();
  const defaults = {
    username: uname,
    role: 'Super Admin',
    email: 'admin@stbhinneka.ac.id',
    institution: 'Universitas Satya Terra Bhinneka',
    bio: 'Administrator Broadcast & OTP WhatsApp Kampus',
    avatarUrl: null,
  };

  if (driver === 'mysql') {
    const [rows] = await pool.execute(
      `SELECT username, role, email, institution, bio, avatar_url AS avatarUrl
       FROM admin_profiles WHERE username = ?`,
      [uname]
    );
    if (rows[0]) return rows[0];
    await pool.execute(
      `INSERT INTO admin_profiles (username, role, email, institution, bio, avatar_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`,
      [uname, defaults.role, defaults.email, defaults.institution, defaults.bio, now, now]
    );
    return defaults;
  }

  const existing = sqliteDb
    .prepare(
      `SELECT username, role, email, institution, bio, avatar_url AS avatarUrl
       FROM admin_profiles WHERE username = ?`
    )
    .get(uname);
  if (existing) return existing;

  sqliteDb
    .prepare(
      `INSERT INTO admin_profiles (username, role, email, institution, bio, avatar_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`
    )
    .run(uname, defaults.role, defaults.email, defaults.institution, defaults.bio, now, now);
  return defaults;
}

async function updateAdminProfile(username = 'admin', { institution, bio, avatarUrl } = {}) {
  const current = await getAdminProfile(username);
  const now = Date.now();
  const nextInstitution = institution !== undefined ? String(institution) : current.institution;
  const nextBio = bio !== undefined ? String(bio) : current.bio;
  const nextAvatar = avatarUrl !== undefined ? avatarUrl : current.avatarUrl;

  if (driver === 'mysql') {
    await pool.execute(
      `UPDATE admin_profiles SET institution = ?, bio = ?, avatar_url = ?, updated_at = ?
       WHERE username = ?`,
      [nextInstitution, nextBio, nextAvatar, now, current.username]
    );
    return getAdminProfile(current.username);
  }

  sqliteDb
    .prepare(
      `UPDATE admin_profiles SET institution = ?, bio = ?, avatar_url = ?, updated_at = ?
       WHERE username = ?`
    )
    .run(nextInstitution, nextBio, nextAvatar, now, current.username);
  return getAdminProfile(current.username);
}

async function getContacts() {
  if (driver === 'mysql') {
    const [rows] = await pool.query(
      'SELECT phone, name FROM contacts ORDER BY created_at ASC, id ASC'
    );
    return rows;
  }
  return sqliteDb.prepare('SELECT phone, name FROM contacts ORDER BY created_at ASC, id ASC').all();
}

async function upsertContacts(items = []) {
  const now = Date.now();
  const clean = items
    .map((c) => ({
      phone: String(c?.phone || '').replace(/\D/g, ''),
      name: String(c?.name || '').trim(),
    }))
    .filter((c) => c.phone.length >= 8);

  if (clean.length === 0) return getContacts();

  if (driver === 'mysql') {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      for (const c of clean) {
        await conn.execute(
          `INSERT INTO contacts (phone, name, created_at, updated_at)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             name = VALUES(name),
             updated_at = VALUES(updated_at)`,
          [c.phone, c.name, now, now]
        );
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
    return getContacts();
  }

  const stmt = sqliteDb.prepare(
    `INSERT INTO contacts (phone, name, created_at, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(phone) DO UPDATE SET
       name = excluded.name,
       updated_at = excluded.updated_at`
  );
  sqliteDb.exec('BEGIN');
  try {
    for (const c of clean) {
      stmt.run(c.phone, c.name, now, now);
    }
    sqliteDb.exec('COMMIT');
  } catch (err) {
    sqliteDb.exec('ROLLBACK');
    throw err;
  }
  return getContacts();
}

async function updateContact(oldPhone, { name, phone }) {
  const prevPhone = String(oldPhone || '').replace(/\D/g, '');
  const nextPhone = String(phone || '').replace(/\D/g, '');
  const nextName = String(name || '').trim();
  const now = Date.now();
  if (nextPhone.length < 8) {
    throw new Error('Nomor telepon minimal 8 digit.');
  }

  if (driver === 'mysql') {
    if (prevPhone !== nextPhone) {
      await pool.execute('DELETE FROM contacts WHERE phone = ?', [nextPhone]);
    }
    await pool.execute(
      'UPDATE contacts SET phone = ?, name = ?, updated_at = ? WHERE phone = ?',
      [nextPhone, nextName, now, prevPhone]
    );
    return getContacts();
  }

  if (prevPhone !== nextPhone) {
    sqliteDb.prepare('DELETE FROM contacts WHERE phone = ?').run(nextPhone);
  }
  sqliteDb
    .prepare('UPDATE contacts SET phone = ?, name = ?, updated_at = ? WHERE phone = ?')
    .run(nextPhone, nextName, now, prevPhone);
  return getContacts();
}

async function deleteContact(phone) {
  const cleanPhone = String(phone || '').replace(/\D/g, '');
  if (driver === 'mysql') {
    await pool.execute('DELETE FROM contacts WHERE phone = ?', [cleanPhone]);
    return getContacts();
  }
  sqliteDb.prepare('DELETE FROM contacts WHERE phone = ?').run(cleanPhone);
  return getContacts();
}

async function clearContacts() {
  if (driver === 'mysql') {
    await pool.execute('DELETE FROM contacts');
    return [];
  }
  sqliteDb.prepare('DELETE FROM contacts').run();
  return [];
}

module.exports = {
  initDb,
  getDbInfo,
  upsertSession,
  markSessionDisconnected,
  upsertGroups,
  getSavedGroups,
  createBroadcast,
  addBroadcastLog,
  finishBroadcast,
  getBroadcastHistory,
  createOtpRequest,
  getLatestSentOtpByPhone,
  updateOtpStatus,
  getOtpHistory,
  getAdminProfile,
  updateAdminProfile,
  getContacts,
  upsertContacts,
  updateContact,
  deleteContact,
  clearContacts,
};
