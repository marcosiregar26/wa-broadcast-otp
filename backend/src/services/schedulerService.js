const fs = require('fs');
const path = require('path');

const DATA_DIR = path.resolve(__dirname, '../../data');
const SCHEDULES_PATH = path.join(DATA_DIR, 'schedules.json');

class BroadcastScheduler {
  constructor(waManager, io) {
    this.waManager = waManager;
    this.io = io;
    this._timer = null;
    this._running = false;
  }

  _readAll() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(SCHEDULES_PATH)) return [];
    try {
      return JSON.parse(fs.readFileSync(SCHEDULES_PATH, 'utf8'));
    } catch {
      return [];
    }
  }

  _writeAll(items) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(SCHEDULES_PATH, JSON.stringify(items, null, 2), 'utf8');
  }

  list() {
    return this._readAll().sort((a, b) => a.scheduledAt - b.scheduledAt);
  }

  add({ targetType, groupIds, contacts, message, delayMs, media, scheduledAt }) {
    const ts = Number(scheduledAt);
    if (!ts || Number.isNaN(ts) || ts < Date.now() - 30000) {
      throw new Error('Waktu jadwal harus di masa mendatang.');
    }
    const items = this._readAll();
    const item = {
      id: `sch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      targetType: targetType === 'contacts' ? 'contacts' : 'groups',
      groupIds: Array.isArray(groupIds) ? groupIds : [],
      contacts: Array.isArray(contacts) ? contacts : [],
      message: String(message || ''),
      delayMs: Number(delayMs) || 3000,
      media: media || null,
      scheduledAt: ts,
      status: 'pending', // pending | running | completed | failed
      error: null,
      createdAt: Date.now(),
    };
    items.push(item);
    this._writeAll(items);
    return item;
  }

  remove(id) {
    const items = this._readAll();
    const next = items.filter((item) => item.id !== id);
    this._writeAll(next);
    return next;
  }

  async tick() {
    if (this._running) return;
    if (this.waManager.getStatus() !== 'ready' || this.waManager.isSending) return;

    const items = this._readAll();
    const now = Date.now();
    const due = items.find((i) => i.status === 'pending' && i.scheduledAt <= now);
    if (!due) return;

    this._running = true;
    due.status = 'running';
    this._writeAll(items);

    try {
      let results;
      if (due.targetType === 'contacts') {
        results = await this.waManager.sendToContacts({
          contacts: due.contacts,
          message: due.message,
          delayMs: due.delayMs,
          media: due.media,
          onProgress: (progress) => this.io.emit('wa:broadcast-progress', progress),
        });
      } else {
        results = await this.waManager.sendToGroups({
          groupIds: due.groupIds,
          message: due.message,
          delayMs: due.delayMs,
          media: due.media,
          onProgress: (progress) => this.io.emit('wa:broadcast-progress', progress),
        });
      }
      due.status = 'completed';
      this.io.emit('wa:broadcast-done', { results, scheduleId: due.id });
    } catch (err) {
      due.status = 'failed';
      due.error = err.message;
      this.io.emit('wa:broadcast-error', { error: err.message, scheduleId: due.id });
    } finally {
      const latest = this._readAll().map((x) => (x.id === due.id ? due : x));
      this._writeAll(latest);
      this._running = false;
    }
  }

  start() {
    if (this._timer) return;
    this._timer = setInterval(() => {
      this.tick().catch((err) => console.error('[Scheduler] Error:', err));
    }, 10000);
  }
}

module.exports = BroadcastScheduler;
