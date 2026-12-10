const fs = require('fs');
const path = require('path');

const DATA_DIR = path.resolve(__dirname, '../../data');
const STORE_PATH = path.join(DATA_DIR, 'wa-profiles.json');
const AUTH_DIR = path.resolve(__dirname, '../../.wwebjs_auth');

function readStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  try {
    if (fs.existsSync(STORE_PATH)) {
      return JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
    }
  } catch {
    // abaikan jika korup
  }
  return { activeClientId: 'default', profiles: [] };
}

function writeStore(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function getActiveClientId() {
  return readStore().activeClientId || 'default';
}

function setActiveClientId(clientId) {
  const store = readStore();
  store.activeClientId = clientId || 'default';
  writeStore(store);
  return store.activeClientId;
}

function hasSessionFolder(clientId) {
  const folder = clientId && clientId !== 'default' ? `session-${clientId}` : 'session';
  return fs.existsSync(path.join(AUTH_DIR, folder));
}

function saveProfile({ clientId, phoneNumber, displayName }) {
  if (!phoneNumber) return;
  const store = readStore();
  const id = clientId || store.activeClientId || 'default';
  const existingIdx = store.profiles.findIndex(
    (p) => p.clientId === id || p.phoneNumber === phoneNumber
  );
  const entry = {
    clientId: id,
    phoneNumber: String(phoneNumber),
    displayName: displayName || String(phoneNumber),
    lastConnectedAt: Date.now(),
  };
  if (existingIdx >= 0) {
    store.profiles[existingIdx] = entry;
  } else {
    store.profiles.unshift(entry);
  }
  store.activeClientId = id;
  writeStore(store);
}

function listProfiles() {
  const store = readStore();
  return store.profiles.filter((p) => hasSessionFolder(p.clientId));
}

module.exports = {
  AUTH_DIR,
  getActiveClientId,
  setActiveClientId,
  saveProfile,
  listProfiles,
  hasSessionFolder,
};
