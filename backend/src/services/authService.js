const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.resolve(__dirname, '../../data');
const AUTH_CONFIG_PATH = path.join(DATA_DIR, 'auth-config.json');

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 jam

function loadOrCreateConfig() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  try {
    if (fs.existsSync(AUTH_CONFIG_PATH)) {
      return JSON.parse(fs.readFileSync(AUTH_CONFIG_PATH, 'utf8'));
    }
  } catch {
    // fallback ke buat baru
  }
  const initial = {
    jwtSecret: crypto.randomBytes(32).toString('hex'),
    apiKey: process.env.OTP_API_KEY || `wabot_${crypto.randomBytes(18).toString('hex')}`,
  };
  fs.writeFileSync(AUTH_CONFIG_PATH, JSON.stringify(initial, null, 2), 'utf8');
  return initial;
}

function getCredentials() {
  const cfg = loadOrCreateConfig();
  return {
    username: cfg.adminUsername || process.env.ADMIN_USERNAME || 'admin',
    password: process.env.ADMIN_PASSWORD || 'admin123',
  };
}

function updateAdminUsername(newUsername) {
  const clean = String(newUsername || '').trim();
  if (clean.length < 3 || clean.length > 32) {
    throw new Error('Nama admin harus 3–32 karakter.');
  }
  const cfg = loadOrCreateConfig();
  cfg.adminUsername = clean;
  fs.writeFileSync(AUTH_CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
  return clean;
}

function signToken(username) {
  const { jwtSecret } = loadOrCreateConfig();
  const payload = Buffer.from(
    JSON.stringify({
      sub: username,
      exp: Date.now() + TOKEN_TTL_MS,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', jwtSecret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const { jwtSecret } = loadOrCreateConfig();
  const expected = crypto.createHmac('sha256', jwtSecret).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function verifyCredentials(username, password) {
  const creds = getCredentials();
  return username === creds.username && password === creds.password;
}

function getApiKey() {
  return loadOrCreateConfig().apiKey;
}

function rotateApiKey() {
  const cfg = loadOrCreateConfig();
  cfg.apiKey = `wabot_${crypto.randomBytes(18).toString('hex')}`;
  fs.writeFileSync(AUTH_CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
  return cfg.apiKey;
}

function extractBearer(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return null;
}

function requireAdmin(req, res, next) {
  const token = extractBearer(req);
  const user = verifyToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Sesi login admin berakhir atau belum login.' });
  }
  req.admin = user;
  next();
}

function requireAdminOrApiKey(req, res, next) {
  const token = extractBearer(req);
  const user = verifyToken(token);
  if (user) {
    req.admin = user;
    return next();
  }
  const providedKey = req.headers['x-api-key'];
  if (providedKey && providedKey === getApiKey()) {
    req.apiKeyAuth = true;
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized: gunakan Login Admin atau header X-API-Key.' });
}

module.exports = {
  signToken,
  verifyToken,
  verifyCredentials,
  updateAdminUsername,
  getApiKey,
  rotateApiKey,
  requireAdmin,
  requireAdminOrApiKey,
};
