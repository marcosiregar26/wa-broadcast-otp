const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const db = require('./db/database');
const otpProvider = require('./services/otpProvider');
const templateService = require('./services/templateService');

class WhatsAppManager {
  constructor(io) {
    this.io = io;
    this.client = null;
    this.status = 'idle'; 
    this.me = null;
    this.lastQrImage = null;
    this.lastPairingCode = null;
    this.pairingPhone = null;
    this.loading = null;
    this.isSending = false;
    this.isRestarting = false;
    this._syncWatchdog = null;
    this.currentSessionId = null;
    this.pendingOtpAcks = new Map();
    this.otpCooldownMap = new Map();
    this._groupsPollTimer = null;
    this._lastGroupsHash = '';
  }

  _stopGroupsPolling() {
    if (this._groupsPollTimer) {
      clearInterval(this._groupsPollTimer);
      this._groupsPollTimer = null;
    }
  }

  async _syncAndEmitGroups() {
    if (this.status !== 'ready' || !this.client?.pupPage) return;
    try {
      const groups = await this.getGroups({ retries: 1, retryDelayMs: 500 });
      const hash = JSON.stringify(groups.map((g) => `${g.id}:${g.name}:${g.participants}`));
      if (hash !== this._lastGroupsHash) {
        this._lastGroupsHash = hash;
        this.io.emit('wa:groups-updated', { groups });
      }
    } catch {
      // abaikan jika store sementara belum siap
    }
  }

  _startGroupsPolling() {
    this._stopGroupsPolling();
    this._groupsPollTimer = setInterval(() => {
      this._syncAndEmitGroups();
    }, 5000);
  }

  _clearWatchdog() {
    if (this._syncWatchdog) {
      clearInterval(this._syncWatchdog);
      this._syncWatchdog = null;
    }
  }

  _startSyncWatchdog() {
    this._clearWatchdog();
    let checks = 0;
    const maxChecks = 90;
    let wwebjsReadyTicks = 0;
    let pageErrorAttached = false;

    this._syncWatchdog = setInterval(async () => {
      checks += 1;
      if (
        checks > maxChecks ||
        this.status === 'ready' ||
        this.status === 'qr' ||
        this.status === 'disconnected'
      ) {
        this._clearWatchdog();
        return;
      }

      if (!this.client?.pupPage) {
        console.log(`[WA] watchdog #${checks}: menunggu pupPage (browser launch)...`);
        return;
      }

      if (!pageErrorAttached) {
        pageErrorAttached = true;
        this.client.pupPage.on('pageerror', (err) => {
          console.error('[WA] pageerror:', err.message);
        });
      }

      try {
        const url = this.client.pupPage.url();
        const state = await this.client.pupPage.evaluate(() => {
          try {
            const bus = window.require?.('WAWebBackendEventBus')?.BackendEventBus;
            const sock = window.require?.('WAWebSocketModel')?.Socket;
            const prog = document.querySelector('progress');
            const progressVal =
              prog && typeof prog.value === 'number'
                ? Math.round((prog.value / (prog.max || 100)) * 100)
                : null;
            return {
              debugVersion: window.Debug?.VERSION || null,
              socketState: bus?.socketState || sock?.state || null,
              hasSynced: Boolean(bus?.isMainStreamReadyMd || sock?.hasSynced),
              hasWWebJS: typeof window.WWebJS !== 'undefined',
              hasCallback: typeof window.onAppStateHasSyncedEvent === 'function',
              progressVal,
              bodyText: (document.body?.innerText || '').replace(/\s+/g, ' ').slice(0, 120),
            };
          } catch {
            return null;
          }
        });

        console.log(
          `[WA] watchdog #${checks}: url=${url} state=${JSON.stringify(state)}`
        );

        if (!state) return;

        // Halaman login (QR/nomor telepon) juga punya elemen <progress>, jadi hanya
        // anggap "mengunduh" jika sudah terautentikasi / teks sinkronisasi muncul.
        const onLoginPage = /\/login/.test(url || '');
        const isDownloading =
          !onLoginPage &&
          (this.status === 'authenticated' ||
            /messages are downloading|organizing|loading your chats/i.test(state.bodyText || ''));

        if (
          this.status !== 'ready' &&
          this.status !== 'qr' &&
          this.status !== 'disconnected' &&
          isDownloading
        ) {
          this.status = 'loading';
          this.loading = {
            percent: state.progressVal,
            message: 'Mengunduh pesan WhatsApp... Jangan tutup halaman ini.',
          };
          this.io.emit('wa:status', { status: this.status, loading: this.loading });
        }

        if (state.hasSynced && state.hasCallback && !state.hasWWebJS) {
          console.log('[WA] Triggered onAppStateHasSyncedEvent via watchdog');
          await this.client.pupPage.evaluate(() => window.onAppStateHasSyncedEvent());
        } else if (
          state.socketState === 'CONNECTED' &&
          state.hasSynced &&
          state.hasWWebJS &&
          this.status !== 'ready'
        ) {
          wwebjsReadyTicks += 1;
          if (wwebjsReadyTicks >= 1) {
            console.warn(
              '[WA] Fallback ready: WWebJS sudah aktif tetapi event ready library tidak terpicu. Mengaktifkan status ready...'
            );
            const meInfo = await this.client.pupPage.evaluate(() => {
              try {
                const conn = window.require?.('WAWebConnModel')?.Conn;
                const meUser =
                  window.require?.('WAWebUserPrefsMeUser')?.getMaybeMePnUser?.() ||
                  window.require?.('WAWebUserPrefsMeUser')?.getMaybeMeLidUser?.();
                return {
                  name: conn?.pushname || null,
                  number: meUser?.user || conn?.wid?.user || null,
                };
              } catch {
                return null;
              }
            });
            this._clearWatchdog();
            this.status = 'ready';
            this.lastQrImage = null;
            this.loading = null;
            this.me = meInfo || this.me;
            const session = await db.upsertSession({
              phoneNumber: this.me?.number,
              displayName: this.me?.name,
              status: 'ready',
            });
            this.currentSessionId = session?.id || null;
            this.io.emit('wa:status', {
              status: this.status,
              me: this.me,
              loading: null,
            });
            return;
          }
        }
      } catch (err) {
        console.log(`[WA] watchdog #${checks}: evaluate error (${err.message})`);
      }
    }, 2000);
  }

  init() {
    this._clearWatchdog();
    this._stopGroupsPolling();
    this._lastGroupsHash = '';
    console.log('[WA] init');

    const authStrategy = new LocalAuth({
      dataPath: './.wwebjs_auth',
      rmMaxRetries: 5,
    });

    // Di Windows, LocalAuth.logout() bisa gagal dengan EBUSY karena Chrome masih
    // mengunci file session/lockfile saat event framenavigated berjalan.
    const originalLogout = authStrategy.logout.bind(authStrategy);
    authStrategy.logout = async () => {
      try {
        await originalLogout();
      } catch (err) {
        console.warn('[LocalAuth] Gagal menghapus folder sesi (akan diabaikan):', err.message);
      }
    };

    this.status = 'idle';
    this.me = null;
    this.lastQrImage = null;
    this.lastPairingCode = null;
    this.pairingPhone = null;
    this.loading = null;
    this.io.emit('wa:status', { status: this.status, loading: null });

    const chromeCandidates = [
      process.env.CHROME_PATH,
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    ].filter(Boolean);
    const executablePath = chromeCandidates.find((p) => fs.existsSync(p));

    const client = new Client({
      authStrategy,
      authTimeoutMs: 180000,
      takeoverOnConflict: true,
      takeoverTimeoutMs: 10000,
      bypassCSP: true,
      webVersionCache: { type: 'local' },
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      puppeteer: {
        headless: true,
        ...(executablePath ? { executablePath } : {}),
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--disable-extensions',
          '--no-first-run',
          '--disable-background-networking',
          '--disable-background-timer-throttling',
          '--disable-backgrounding-occluded-windows',
          '--disable-renderer-backgrounding',
          '--disable-features=TranslateUI',
          '--disable-default-apps',
          '--disable-sync',
          '--mute-audio',
        ],
      },
    });
    this.client = client;

    client.on('loading_screen', (percent, message) => {
      if (this.client !== client) return;
      console.log(`[WA] loading_screen: ${percent}% - ${message}`);
      this.loading = { percent, message };
      if (this.status !== 'ready') {
        this.status = 'loading';
        this.lastQrImage = null;
        this.io.emit('wa:status', { status: this.status, loading: this.loading });
      }
    });

    client.on('change_state', (state) => {
      if (this.client !== client) return;
      console.log(`[WA] change_state: ${state}`);
    });

    client.on('qr', async (qr) => {
      if (this.client !== client) return;
      try {
        console.log('[WA] qr');
        this.status = 'qr';
        this.me = null;
        this.loading = null;
        const qrImage = await qrcode.toDataURL(qr);
        this.lastQrImage = qrImage;
        this.io.emit('wa:qr', { qrImage });
        this.io.emit('wa:status', { status: this.status, loading: null });
      } catch (err) {
        console.error('[QR] Gagal membuat QR code:', err);
      }
    });

    client.on('code', (code) => {
      if (this.client !== client) return;
      console.log('[WA] pairing code received');
      this.lastPairingCode = code;
      this.io.emit('wa:pairing-code', { code, phone: this.pairingPhone });
    });

    client.on('authenticated', () => {
      if (this.client !== client) return;
      console.log('[WA] authenticated');
      this.status = 'authenticated';
      this.lastQrImage = null;
      this.lastPairingCode = null;
      this.pairingPhone = null;
      this.io.emit('wa:status', { status: this.status, loading: this.loading });
      this._startSyncWatchdog();
    });

    client.on('ready', async () => {
      if (this.client !== client) return;
      console.log('[WA] ready');
      this._clearWatchdog();
      // Beri jeda singkat sebelum menandai 'ready' ke frontend, karena
      // store chat WhatsApp Web kadang belum selesai sinkronisasi persis
      // saat event 'ready' ini terpicu.
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (this.client !== client) return;
      this.status = 'ready';
      this.lastQrImage = null;
      this.lastPairingCode = null;
      this.pairingPhone = null;
      this.loading = null;
      const info = client.info;
      this.me = { name: info?.pushname, number: info?.wid?.user };
      const session = await db.upsertSession({
        phoneNumber: this.me?.number,
        displayName: this.me?.name,
        status: 'ready',
      });
      this.currentSessionId = session?.id || null;
      this.io.emit('wa:status', {
        status: this.status,
        me: this.me,
        loading: null,
      });
      this._startGroupsPolling();
    });

    client.on('group_join', () => {
      if (this.client !== client) return;
      this._syncAndEmitGroups();
    });

    client.on('group_leave', () => {
      if (this.client !== client) return;
      this._syncAndEmitGroups();
    });

    client.on('group_update', () => {
      if (this.client !== client) return;
      this._syncAndEmitGroups();
    });

    client.on('disconnected', (reason) => {
      if (this.client !== client) return;
      console.log(`[WA] disconnected: ${reason}`);
      this._clearWatchdog();
      this._stopGroupsPolling();
      db.markSessionDisconnected(this.currentSessionId).catch(() => {});
      this.currentSessionId = null;
      this.status = 'disconnected';
      this.me = null;
      this.lastQrImage = null;
      this.loading = null;
      this.io.emit('wa:status', { status: this.status, reason, loading: null });
    });

    client.on('auth_failure', (msg) => {
      if (this.client !== client) return;
      console.log(`[WA] auth_failure: ${msg}`);
      this._clearWatchdog();
      this.status = 'disconnected';
      this.me = null;
      this.lastQrImage = null;
      this.loading = null;
      this.io.emit('wa:status', { status: this.status, reason: msg, loading: null });
    });

    client.on('message_ack', async (msg, ack) => {
      if (this.client !== client) return;
      const msgId = msg?.id?._serialized;
      if (!msgId || ack < 3 || !this.pendingOtpAcks.has(msgId)) return;

      const pending = this.pendingOtpAcks.get(msgId);
      this.pendingOtpAcks.delete(msgId);
      if (!pending) return;

      if (pending.expiresAt && Date.now() > pending.expiresAt) {
        await db.updateOtpStatus(pending.otpId, 'expired').catch(() => {});
        return;
      }

      const verifiedAt = Date.now();
      await db.updateOtpStatus(pending.otpId, 'verified', verifiedAt).catch(() => {});
      console.log(`[OTP] Terverifikasi otomatis karena dibaca oleh +${pending.phone}`);
      this.io.emit('wa:otp-verified', {
        id: pending.otpId,
        phone: pending.phone,
        verifiedAt,
        reason: 'read',
      });
    });

    client
      .initialize()
      .catch((err) => {
        if (this.client !== client) return;
        console.error('[WhatsAppManager] Gagal inisialisasi client:', err);
        this._clearWatchdog();
        this.status = 'disconnected';
        this.me = null;
        this.lastQrImage = null;
        this.loading = null;
        this.io.emit('wa:status', {
          status: this.status,
          reason: err?.message || 'Gagal inisialisasi WhatsApp client',
          loading: null,
        });
      });

    this._startSyncWatchdog();
  }

  getStatus() {
    return this.status;
  }

  getState() {
    return {
      status: this.status,
      me: this.me,
      qrImage: this.lastQrImage,
      pairingCode: this.lastPairingCode,
      pairingPhone: this.pairingPhone,
      loading: this.loading,
    };
  }

  /**
   * Meminta kode pairing 8 karakter untuk login WhatsApp menggunakan nomor telepon
   * tanpa perlu memindai QR code.
   */
  async requestPairingCode(phone) {
    if (this.status === 'ready') {
      throw new Error('WhatsApp sudah terhubung.');
    }
    if (this.status === 'disconnected') {
      throw new Error('Koneksi terputus. Klik Restart terlebih dahulu.');
    }

    const normalizedPhone = this.normalizePhone(phone);

    // Tunggu sebentar jika pupPage atau modul AltDeviceLinking belum siap
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      if (this.client?.pupPage) {
        const readyForPairing = await this.client.pupPage
          .evaluate(() => Boolean(window.require?.('WAWebAltDeviceLinkingApi')))
          .catch(() => false);
        if (readyForPairing) break;
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    if (!this.client?.pupPage) {
      throw new Error('Browser WhatsApp Web belum siap. Tunggu beberapa detik lalu coba lagi.');
    }

    this.pairingPhone = normalizedPhone;
    const code = await this.client.requestPairingCode(normalizedPhone, true, 180000);
    this.lastPairingCode = code;
    this.io.emit('wa:pairing-code', { code, phone: normalizedPhone });
    return { code, phone: normalizedPhone };
  }

  async _destroyCurrentClient() {
    this._stopGroupsPolling();
    const oldClient = this.client;
    this.client = null;
    if (!oldClient) return;
    const proc = oldClient.pupBrowser?.process?.();
    try {
      await Promise.race([
        oldClient.destroy(),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
    } catch {
      // abaikan error saat destroy sesi lama
    }
    try {
      await oldClient.pupBrowser?.close?.();
    } catch {
      // abaikan
    }
    if (proc && !proc.killed) {
      try {
        proc.kill('SIGKILL');
      } catch {
        // abaikan
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
    try {
      await fs.promises.rm(path.resolve('./.wwebjs_auth/session/lockfile'), { force: true });
    } catch {
      // abaikan jika tidak ada
    }
  }

  async restart() {
    if (this.isRestarting) return;
    this.isRestarting = true;
    this._clearWatchdog();
    try {
      await this._destroyCurrentClient();
      this.init();
    } finally {
      this.isRestarting = false;
    }
  }

  async resetSession() {
    if (this.isRestarting) return;
    this.isRestarting = true;
    this._clearWatchdog();
    try {
      await this._destroyCurrentClient();
      try {
        await fs.promises.rm(path.resolve('./.wwebjs_auth/session'), {
          recursive: true,
          force: true,
          maxRetries: 10,
          retryDelay: 300,
        });
      } catch (e) {
        console.warn('[WhatsAppManager] Gagal menghapus folder sesi:', e.message);
      }
      this.init();
    } finally {
      this.isRestarting = false;
    }
  }

  async logout() {
    this._clearWatchdog();
    if (this.client) {
      try {
        await Promise.race([
          this.client.logout(),
          new Promise((resolve) => setTimeout(resolve, 3000)),
        ]);
      } catch (e) {
        console.warn('[WhatsAppManager] Warning saat logout:', e.message);
      }
      await this._destroyCurrentClient();
    }
    this.status = 'disconnected';
    this.me = null;
    this.lastQrImage = null;
    this.lastPairingCode = null;
    this.pairingPhone = null;
    this.loading = null;
    this.io.emit('wa:status', { status: this.status, loading: null });
  }

  /**
   * Mengambil semua chat yang berupa grup (termasuk "grup komunitas").
   *
   * Catatan: event 'ready' dari whatsapp-web.js kadang terpicu SEBELUM
   * store internal WhatsApp Web selesai sinkronisasi chat, sehingga
   * getChats() bisa gagal (error evaluasi Puppeteer) beberapa detik
   * pertama. Karena itu di sini kita retry beberapa kali dengan jeda.
   */
  async getGroups({ retries = 4, retryDelayMs = 2000 } = {}) {
    if (this.status !== 'ready') {
      throw new Error('WhatsApp belum terhubung (belum scan QR / belum ready).');
    }

    let lastError;
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        // Ambil hanya nama/ID grup aktif langsung dari koleksi chat WhatsApp Web (tanpa memuat pesan)
        const { chatCount, groups } = await this.client.pupPage.evaluate(() => {
          const chatColl =
            window.require?.('WAWebCollections')?.Chat || window.Store?.Chat;
          const models = chatColl?.getModelsArray?.() || [];
          const meUser =
            window.require?.('WAWebUserPrefsMeUser')?.getMaybeMePnUser?.()?.user ||
            window.require?.('WAWebUserPrefsMeUser')?.getMaybeMeLidUser?.()?.user ||
            null;
          const groupList = models
            .filter((c) => {
              if (c?.id?.server !== 'g.us') return false;
              if (c.isReadOnly || c.groupMetadata?.terminated) return false;
              // Jika daftar peserta tersedia, pastikan akun aktif masih menjadi peserta grup
              const parts = c.groupMetadata?.participants;
              if (meUser && Array.isArray(parts) && parts.length > 0) {
                const stillIn = parts.some(
                  (p) => p?.id?.user === meUser || p?.id?._serialized?.startsWith(`${meUser}@`)
                );
                if (!stillIn) return false;
              }
              return true;
            })
            .map((c) => ({
              id: c.id._serialized,
              name: c.name || c.formattedTitle || c.id.user,
              participants: c.groupMetadata?.participants?.length || 0,
              isAnnounceOnly: Boolean(c.groupMetadata?.announce),
            }));
          return { chatCount: models.length, groups: groupList };
        });
        if (chatCount === 0) throw new Error('Daftar chat belum tersedia.');
        await db.upsertGroups(groups);
        return groups;
      } catch (err) {
        lastError = err;
        console.error(`[getGroups] Percobaan ${attempt}/${retries} gagal:`, err.message);
        if (attempt < retries) {
          await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
        }
      }
    }

    throw new Error(
      `Gagal mengambil daftar grup setelah ${retries} percobaan. Detail: ${lastError?.message || 'unknown error'}`
    );
  }

  _buildMedia(media) {
    if (!media || !media.dataBase64 || !media.mimetype) return null;
    return new MessageMedia(
      media.mimetype,
      media.dataBase64,
      media.filename || 'lampiran'
    );
  }

  /**
   * Mengirim pesan (dan opsional lampiran media/dokumen) ke banyak grup secara berurutan.
   */
  async sendToGroups({ groupIds, message, delayMs = 3000, media = null, onProgress }) {
    if (this.status !== 'ready') {
      throw new Error('WhatsApp belum terhubung (belum scan QR / belum ready).');
    }
    if (this.isSending) {
      throw new Error('Masih ada proses pengiriman broadcast yang berjalan.');
    }

    this.isSending = true;
    const results = [];
    const mediaObj = this._buildMedia(media);
    let groupNameMap = new Map();
    try {
      const savedGroups = await db.getSavedGroups();
      groupNameMap = new Map(savedGroups.map((g) => [g.id, g.name]));
    } catch {
      // abaikan jika gagal baca nama grup
    }

    const broadcastId = await db.createBroadcast({
      sessionId: this.currentSessionId,
      message: mediaObj ? `[Lampiran: ${media?.filename || 'media'}] ${message}` : message,
      delayMs,
      totalGroups: groupIds.length,
    });
    let successCount = 0;
    let failedCount = 0;

    try {
      for (let i = 0; i < groupIds.length; i++) {
        const groupId = groupIds[i];
        const personalized = templateService.renderVariables(message, {
          groupName: groupNameMap.get(groupId) || '',
        });
        try {
          if (mediaObj) {
            await this.client.sendMessage(groupId, mediaObj, { caption: personalized });
          } else {
            await this.client.sendMessage(groupId, personalized);
          }
          successCount += 1;
          results.push({ groupId, status: 'success' });
          await db.addBroadcastLog({ broadcastId, groupId, status: 'success' });
        } catch (err) {
          failedCount += 1;
          results.push({ groupId, status: 'failed', error: err.message });
          await db.addBroadcastLog({
            broadcastId,
            groupId,
            status: 'failed',
            errorMessage: err.message,
          });
        }

        if (onProgress) {
          onProgress({
            broadcastId,
            groupId,
            name: groupNameMap.get(groupId) || groupId,
            index: i + 1,
            total: groupIds.length,
            result: results[results.length - 1],
          });
        }

        // Jangan delay setelah pesan terakhir
        if (i < groupIds.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
      await db.finishBroadcast({
        broadcastId,
        successCount,
        failedCount,
        status: 'completed',
      });
    } catch (err) {
      await db.finishBroadcast({
        broadcastId,
        successCount,
        failedCount,
        status: 'failed',
      });
      throw err;
    } finally {
      this.isSending = false;
    }

    return results;
  }

  /**
   * Mengirim pesan personal (dan opsional media) ke daftar kontak dari CSV/manual.
   */
  async sendToContacts({ contacts, message, delayMs = 3000, media = null, onProgress }) {
    if (this.status !== 'ready') {
      throw new Error('WhatsApp belum terhubung (belum scan QR / belum ready).');
    }
    if (this.isSending) {
      throw new Error('Masih ada proses pengiriman broadcast yang berjalan.');
    }

    this.isSending = true;
    const results = [];
    const mediaObj = this._buildMedia(media);
    const broadcastId = await db.createBroadcast({
      sessionId: this.currentSessionId,
      message: mediaObj ? `[Kontak + Lampiran] ${message}` : `[Kontak] ${message}`,
      delayMs,
      totalGroups: contacts.length,
    });
    let successCount = 0;
    let failedCount = 0;

    try {
      for (let i = 0; i < contacts.length; i++) {
        const contact = contacts[i] || {};
        const label = contact.name ? `${contact.name} (${contact.phone})` : contact.phone;
        let targetId = contact.phone;
        try {
          const normalized = this.normalizePhone(contact.phone);
          const numberId = await this.client.getNumberId(normalized);
          if (!numberId) {
            throw new Error(`Nomor +${normalized} tidak terdaftar di WhatsApp.`);
          }
          targetId = numberId._serialized;
          const personalized = templateService.renderVariables(message, {
            name: contact.name || '',
            phone: normalized,
          });
          if (mediaObj) {
            await this.client.sendMessage(targetId, mediaObj, { caption: personalized });
          } else {
            await this.client.sendMessage(targetId, personalized);
          }
          successCount += 1;
          results.push({ groupId: targetId, name: label, status: 'success' });
          await db.addBroadcastLog({ broadcastId, groupId: targetId, status: 'success' });
        } catch (err) {
          failedCount += 1;
          results.push({ groupId: targetId, name: label, status: 'failed', error: err.message });
          await db.addBroadcastLog({
            broadcastId,
            groupId: String(targetId || i),
            status: 'failed',
            errorMessage: err.message,
          });
        }

        if (onProgress) {
          onProgress({
            broadcastId,
            groupId: targetId,
            name: label,
            index: i + 1,
            total: contacts.length,
            result: results[results.length - 1],
          });
        }

        if (i < contacts.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
      await db.finishBroadcast({
        broadcastId,
        successCount,
        failedCount,
        status: 'completed',
      });
    } catch (err) {
      await db.finishBroadcast({
        broadcastId,
        successCount,
        failedCount,
        status: 'failed',
      });
      throw err;
    } finally {
      this.isSending = false;
    }

    return results;
  }

  normalizePhone(phone) {
    let digits = String(phone || '').replace(/\D/g, '');
    if (digits.startsWith('0')) {
      digits = `62${digits.slice(1)}`;
    }
    if (digits.length < 9 || digits.length > 15) {
      throw new Error('Nomor WhatsApp tidak valid (gunakan format 08xx atau 628xx).');
    }
    return digits;
  }

  generateOtp(length = 6) {
    const safeLength = Math.min(8, Math.max(4, Number(length) || 6));
    let code = '';
    for (let i = 0; i < safeLength; i++) {
      code += String(crypto.randomInt(0, 10));
    }
    return code;
  }

  /**
   * Membuat kode OTP acak secara otomatis dan mengirimkannya ke nomor tujuan
   * melalui provider terpilih (WA Web, Meta Cloud API, Fonnte, Wablas, Webhook, atau Virtual).
   */
  async sendOtp({ phone, length = 6, expiresMinutes = 5, template, provider: requestedProvider }) {
    const normalizedPhone = this.normalizePhone(phone);
    const lastSentAt = this.otpCooldownMap.get(normalizedPhone) || 0;
    const elapsedMs = Date.now() - lastSentAt;
    const cooldownMs = 60000;
    if (elapsedMs < cooldownMs) {
      const waitSec = Math.ceil((cooldownMs - elapsedMs) / 1000);
      throw new Error(`Tunggu ${waitSec} detik sebelum mengirim OTP lagi ke +${normalizedPhone}.`);
    }

    const { provider, cfg } = otpProvider.resolveProvider({
      requestedProvider,
      waReady: this.status === 'ready',
    });

    const validMinutes = Math.min(60, Math.max(1, Number(expiresMinutes) || 5));
    const code = this.generateOtp(length);
    const defaultTemplate =
      'Kode OTP Anda adalah: *{{otp}}*\nBerlaku selama {{menit}} menit. Jangan bagikan kode ini kepada siapa pun.';
    const text = (template && template.trim() ? template : defaultTemplate)
      .replace(/\{\{\s*(otp|code)\s*\}\}/gi, code)
      .replace(/\{\{\s*(menit|minutes)\s*\}\}/gi, String(validMinutes));

    let sentMsg = null;
    try {
      if (provider === 'wa_web') {
        if (this.status !== 'ready') {
          throw new Error('WhatsApp Web belum terhubung. Gunakan Gateway API atau Akun Virtual jika tanpa scan HP.');
        }
        const numberId = await this.client.getNumberId(normalizedPhone);
        if (!numberId) {
          throw new Error(`Nomor +${normalizedPhone} tidak terdaftar di WhatsApp.`);
        }
        sentMsg = await this.client.sendMessage(numberId._serialized, text);
      } else if (provider === 'meta') {
        await otpProvider.sendViaMeta({ cfg, phone: normalizedPhone, code, text });
      } else if (provider === 'fonnte') {
        await otpProvider.sendViaFonnte({ cfg, phone: normalizedPhone, text });
      } else if (provider === 'wablas') {
        await otpProvider.sendViaWablas({ cfg, phone: normalizedPhone, text });
      } else if (provider === 'webhook') {
        await otpProvider.sendViaWebhook({
          cfg,
          phone: normalizedPhone,
          code,
          text,
          expiresMinutes: validMinutes,
        });
      } else if (provider === 'virtual') {
        console.log(`[OTP Virtual] +${normalizedPhone} => ${code} (berlaku ${validMinutes} menit)`);
      } else {
        throw new Error(`Provider OTP tidak dikenal: ${provider}`);
      }
    } catch (err) {
      await db.createOtpRequest({
        sessionId: provider === 'wa_web' ? this.currentSessionId : null,
        phone: normalizedPhone,
        code,
        message: text,
        status: 'failed',
        errorMessage: `[${provider}] ${err.message}`,
      });
      throw err;
    }

    const expiresAt = Date.now() + validMinutes * 60 * 1000;
    this.otpCooldownMap.set(normalizedPhone, Date.now());
    const saved = await db.createOtpRequest({
      sessionId: provider === 'wa_web' ? this.currentSessionId : null,
      phone: normalizedPhone,
      code,
      message: text,
      status: 'sent',
      expiresAt,
    });

    if (sentMsg?.id?._serialized) {
      this.pendingOtpAcks.set(sentMsg.id._serialized, {
        otpId: saved.id,
        phone: normalizedPhone,
        expiresAt,
      });
    }

    return {
      id: saved.id,
      phone: normalizedPhone,
      code,
      provider,
      createdAt: saved.createdAt,
      expiresAt,
      message: text,
    };
  }

  /**
   * Memverifikasi kode OTP yang tersimpan di database untuk suatu nomor WhatsApp.
   */
  async verifyOtp({ phone, code }) {
    const normalizedPhone = this.normalizePhone(phone);
    const entry = await db.getLatestSentOtpByPhone(normalizedPhone);

    if (!entry) {
      return {
        valid: false,
        phone: normalizedPhone,
        message: 'Tidak ada OTP aktif untuk nomor ini.',
      };
    }

    if (Date.now() > entry.expires_at) {
      await db.updateOtpStatus(entry.id, 'expired');
      return {
        valid: false,
        phone: normalizedPhone,
        message: 'Kode OTP sudah kedaluwarsa.',
      };
    }

    if (entry.code !== String(code || '').trim()) {
      return {
        valid: false,
        phone: normalizedPhone,
        message: 'Kode OTP tidak sesuai.',
      };
    }

    await db.updateOtpStatus(entry.id, 'verified', Date.now());
    return {
      valid: true,
      phone: normalizedPhone,
      message: 'Kode OTP valid dan berhasil diverifikasi.',
    };
  }
}

module.exports = WhatsAppManager;
