const fs = require('fs');
const path = require('path');

const DATA_DIR = path.resolve(__dirname, '../../data');
const TEMPLATES_PATH = path.join(DATA_DIR, 'templates.json');

const DEFAULT_TEMPLATES = [
  {
    id: 'tpl-pengumuman',
    name: 'Pengumuman Umum',
    content:
      'Halo rekan-rekan [nama_grup],\n\nBerikut informasi terbaru per [hari], [tanggal]:\n\n[Tulis isi pengumuman di sini]\n\nTerima kasih.',
  },
  {
    id: 'tpl-rapat',
    name: 'Undangan Rapat',
    content:
      'Yth. Anggota [nama_grup],\n\nDengan ini kami mengundang Bapak/Ibu/Rekan-rekan untuk mengikuti rapat pada:\n- Hari/Tanggal: [hari], [tanggal]\n- Waktu: [Jam]\n- Tempat/Link: [Lokasi]\n\nMohon kehadirannya. Terima kasih.',
  },
  {
    id: 'tpl-personal',
    name: 'Sapaan Personal (CSV)',
    content:
      'Halo [nama],\n\nKami ingin menyampaikan informasi penting pada [hari], [tanggal].\n\n[Tulis pesan Anda di sini]\n\nTerima kasih.',
  },
];

function ensureTemplatesFile() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(TEMPLATES_PATH)) {
    fs.writeFileSync(TEMPLATES_PATH, JSON.stringify(DEFAULT_TEMPLATES, null, 2), 'utf8');
  }
}

function listTemplates() {
  ensureTemplatesFile();
  try {
    return JSON.parse(fs.readFileSync(TEMPLATES_PATH, 'utf8'));
  } catch {
    return DEFAULT_TEMPLATES;
  }
}

function createTemplate({ name, content }) {
  const cleanName = String(name || '').trim();
  const cleanContent = String(content || '').trim();
  if (!cleanName || !cleanContent) {
    throw new Error('Nama dan isi template wajib diisi.');
  }
  const templates = listTemplates();
  const item = {
    id: `tpl-${Date.now()}`,
    name: cleanName,
    content: cleanContent,
  };
  templates.unshift(item);
  fs.writeFileSync(TEMPLATES_PATH, JSON.stringify(templates, null, 2), 'utf8');
  return item;
}

function deleteTemplate(id) {
  const templates = listTemplates();
  const next = templates.filter((t) => t.id !== id);
  fs.writeFileSync(TEMPLATES_PATH, JSON.stringify(next, null, 2), 'utf8');
  return next;
}

function renderVariables(text, vars = {}) {
  const now = new Date();
  const tanggal = now.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const hari = now.toLocaleDateString('id-ID', { weekday: 'long' });

  return String(text || '')
    .replace(/\[\s*nama_grup\s*\]|\{\{\s*nama_grup\s*\}\}/gi, vars.groupName || '')
    .replace(/\[\s*nama\s*\]|\{\{\s*nama\s*\}\}/gi, vars.name || '')
    .replace(/\[\s*nomor\s*\]|\{\{\s*nomor\s*\}\}/gi, vars.phone || '')
    .replace(/\[\s*tanggal\s*\]|\{\{\s*tanggal\s*\}\}/gi, tanggal)
    .replace(/\[\s*hari\s*\]|\{\{\s*hari\s*\}\}/gi, hari);
}

module.exports = {
  listTemplates,
  createTemplate,
  deleteTemplate,
  renderVariables,
};
