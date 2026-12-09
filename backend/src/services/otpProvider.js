const fs = require('fs');
const path = require('path');

const DATA_DIR = path.resolve(__dirname, '../../data');
const CONFIG_PATH = path.join(DATA_DIR, 'otp-config.json');

const VALID_PROVIDERS = ['auto', 'wa_web', 'meta', 'fonnte', 'wablas', 'webhook', 'virtual'];

function defaultConfig() {
  return {
    provider: process.env.OTP_PROVIDER || 'wa_web',
    metaPhoneNumberId: process.env.META_WA_PHONE_ID || '',
    metaAccessToken: process.env.META_WA_TOKEN || '',
    metaTemplateName: process.env.META_WA_TEMPLATE || '',
    metaLanguageCode: process.env.META_WA_LANG || 'id',
    metaIncludeButton: false,
    fonnteToken: process.env.FONNTE_TOKEN || '',
    wablasDomain: process.env.WABLAS_DOMAIN || 'https://pati.wablas.com',
    wablasToken: process.env.WABLAS_TOKEN || '',
    webhookUrl: process.env.CUSTOM_OTP_WEBHOOK_URL || '',
    webhookSecret: process.env.CUSTOM_OTP_WEBHOOK_KEY || '',
    virtualSenderName: 'Virtual OTP Provider',
  };
}

function loadConfig() {
  const base = defaultConfig();
  try {
    if (!fs.existsSync(CONFIG_PATH)) return base;
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return { ...base, ...parsed };
  } catch {
    return base;
  }
}

function maskSecret(val) {
  const s = String(val || '');
  if (!s) return '';
  if (s.length <= 8) return '****';
  return `${s.slice(0, 4)}****${s.slice(-4)}`;
}

function getPublicConfig() {
  const cfg = loadConfig();
  return {
    provider: VALID_PROVIDERS.includes(cfg.provider) ? cfg.provider : 'meta',
    metaPhoneNumberId: cfg.metaPhoneNumberId,
    metaHasToken: Boolean(cfg.metaAccessToken),
    metaTokenMasked: maskSecret(cfg.metaAccessToken),
    metaTemplateName: cfg.metaTemplateName,
    metaLanguageCode: cfg.metaLanguageCode || 'id',
    metaIncludeButton: Boolean(cfg.metaIncludeButton),
    fonnteHasToken: Boolean(cfg.fonnteToken),
    fonnteTokenMasked: maskSecret(cfg.fonnteToken),
    wablasDomain: cfg.wablasDomain,
    wablasHasToken: Boolean(cfg.wablasToken),
    wablasTokenMasked: maskSecret(cfg.wablasToken),
    webhookUrl: cfg.webhookUrl,
    webhookHasSecret: Boolean(cfg.webhookSecret),
    configuredGateways: {
      meta: hasGatewayConfigured(cfg, 'meta'),
      fonnte: hasGatewayConfigured(cfg, 'fonnte'),
      wablas: hasGatewayConfigured(cfg, 'wablas'),
      webhook: hasGatewayConfigured(cfg, 'webhook'),
    },
    virtualSenderName: cfg.virtualSenderName || 'Virtual OTP Provider',
  };
}

function saveConfig(patch = {}) {
  const current = loadConfig();
  const next = { ...current };

  if (patch.provider && VALID_PROVIDERS.includes(patch.provider)) {
    next.provider = patch.provider;
  }
  if (patch.metaPhoneNumberId !== undefined) next.metaPhoneNumberId = String(patch.metaPhoneNumberId).trim();
  if (patch.metaAccessToken !== undefined && String(patch.metaAccessToken).trim() !== '') {
    next.metaAccessToken = String(patch.metaAccessToken).trim();
  }
  if (patch.metaTemplateName !== undefined) next.metaTemplateName = String(patch.metaTemplateName).trim();
  if (patch.metaLanguageCode !== undefined && String(patch.metaLanguageCode).trim() !== '') {
    next.metaLanguageCode = String(patch.metaLanguageCode).trim();
  }
  if (patch.metaIncludeButton !== undefined) {
    next.metaIncludeButton = Boolean(patch.metaIncludeButton);
  }
  if (patch.fonnteToken !== undefined && String(patch.fonnteToken).trim() !== '') {
    next.fonnteToken = String(patch.fonnteToken).trim();
  }
  if (patch.wablasDomain !== undefined && String(patch.wablasDomain).trim() !== '') {
    next.wablasDomain = String(patch.wablasDomain).trim().replace(/\/+$/, '');
  }
  if (patch.wablasToken !== undefined && String(patch.wablasToken).trim() !== '') {
    next.wablasToken = String(patch.wablasToken).trim();
  }
  if (patch.webhookUrl !== undefined) next.webhookUrl = String(patch.webhookUrl).trim();
  if (patch.webhookSecret !== undefined && String(patch.webhookSecret).trim() !== '') {
    next.webhookSecret = String(patch.webhookSecret).trim();
  }
  if (patch.virtualSenderName !== undefined && String(patch.virtualSenderName).trim() !== '') {
    next.virtualSenderName = String(patch.virtualSenderName).trim();
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(next, null, 2), 'utf8');
  return getPublicConfig();
}

function hasGatewayConfigured(cfg, name) {
  if (name === 'meta') return Boolean(cfg.metaPhoneNumberId && cfg.metaAccessToken);
  if (name === 'fonnte') return Boolean(cfg.fonnteToken);
  if (name === 'wablas') return Boolean(cfg.wablasDomain && cfg.wablasToken);
  if (name === 'webhook') return Boolean(cfg.webhookUrl);
  return false;
}

function resolveProvider({ requestedProvider, waReady }) {
  const cfg = loadConfig();
  const desired = VALID_PROVIDERS.includes(requestedProvider)
    ? requestedProvider
    : cfg.provider;

  if (desired !== 'auto') {
    return { provider: desired, cfg };
  }

  // Urutan otomatis: WA Web aktif -> Gateway API terkonfigurasi -> Virtual Dev
  if (waReady) return { provider: 'wa_web', cfg };
  for (const gw of ['meta', 'fonnte', 'wablas', 'webhook']) {
    if (hasGatewayConfigured(cfg, gw)) return { provider: gw, cfg };
  }
  return { provider: 'virtual', cfg };
}

async function sendViaMeta({ cfg, phone, code, text }) {
  if (!cfg.metaPhoneNumberId || !cfg.metaAccessToken) {
    throw new Error('Meta Cloud API belum dikonfigurasi (isi Phone Number ID dan Access Token).');
  }

  const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.metaPhoneNumberId)}/messages`;
  let payload;
  if (cfg.metaTemplateName) {
    const templateName = cfg.metaTemplateName.trim();
    const templateObj = {
      name: templateName,
      language: { code: cfg.metaLanguageCode || 'id' },
    };
    if (templateName !== 'hello_world') {
      const components = [
        {
          type: 'body',
          parameters: [{ type: 'text', text: code }],
        },
      ];
      if (cfg.metaIncludeButton) {
        components.push({
          type: 'button',
          sub_type: 'url',
          index: '0',
          parameters: [{ type: 'text', text: code }],
        });
      }
      templateObj.components = components;
    }
    payload = {
      messaging_product: 'whatsapp',
      to: phone,
      type: 'template',
      template: templateObj,
    };
  } else {
    payload = {
      messaging_product: 'whatsapp',
      to: phone,
      type: 'text',
      text: { body: text },
    };
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.metaAccessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Meta Cloud API gagal (${res.status})`);
  }
  return { externalId: data?.messages?.[0]?.id || null };
}

async function sendViaFonnte({ cfg, phone, text }) {
  if (!cfg.fonnteToken) {
    throw new Error('Token Fonnte belum dikonfigurasi.');
  }
  const res = await fetch('https://api.fonnte.com/send', {
    method: 'POST',
    headers: {
      Authorization: cfg.fonnteToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ target: phone, message: text }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.status === false) {
    throw new Error(data?.reason || data?.message || `Fonnte gagal (${res.status})`);
  }
  return { externalId: data?.id?.[0] || null };
}

async function sendViaWablas({ cfg, phone, text }) {
  if (!cfg.wablasToken || !cfg.wablasDomain) {
    throw new Error('Token atau Domain Wablas belum dikonfigurasi.');
  }
  const res = await fetch(`${cfg.wablasDomain}/api/send-message`, {
    method: 'POST',
    headers: {
      Authorization: cfg.wablasToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ phone, message: text }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.status === false) {
    throw new Error(data?.message || `Wablas gagal (${res.status})`);
  }
  return { externalId: data?.data?.id || null };
}

async function sendViaWebhook({ cfg, phone, code, text, expiresMinutes }) {
  if (!cfg.webhookUrl) {
    throw new Error('URL Webhook OTP belum dikonfigurasi.');
  }
  const headers = { 'Content-Type': 'application/json' };
  if (cfg.webhookSecret) {
    headers['X-API-Key'] = cfg.webhookSecret;
    headers.Authorization = `Bearer ${cfg.webhookSecret}`;
  }
  const res = await fetch(cfg.webhookUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify({ phone, code, message: text, expiresMinutes }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Webhook gagal (${res.status}): ${body.slice(0, 120)}`);
  }
  return { externalId: null };
}

async function testMetaConnection() {
  const cfg = loadConfig();
  if (!cfg.metaPhoneNumberId || !cfg.metaAccessToken) {
    throw new Error('Isi dan simpan Phone Number ID serta Access Token Meta terlebih dahulu.');
  }
  const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.metaPhoneNumberId)}?fields=display_phone_number,verified_name,quality_rating`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${cfg.metaAccessToken}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Koneksi Meta API gagal (${res.status})`);
  }
  return {
    ok: true,
    id: data.id,
    displayPhoneNumber: data.display_phone_number || null,
    verifiedName: data.verified_name || null,
    qualityRating: data.quality_rating || null,
  };
}

module.exports = {
  VALID_PROVIDERS,
  loadConfig,
  getPublicConfig,
  saveConfig,
  resolveProvider,
  sendViaMeta,
  testMetaConnection,
  sendViaFonnte,
  sendViaWablas,
  sendViaWebhook,
};
