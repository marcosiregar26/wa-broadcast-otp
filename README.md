# WA Broadcast Bot

Aplikasi untuk mengirim pesan otomatis (broadcast) ke banyak **grup/komunitas WhatsApp** sekaligus, dibangun dengan:

- **Backend**: Node.js + Express + [whatsapp-web.js](https://wwebjs.dev/) + Socket.IO
- **Frontend**: React (Vite) + TailwindCSS, tampilan modern dark-mode

```
whatsapp-broadcast-bot/
├── backend/     -> API + koneksi WhatsApp
└── frontend/    -> UI React untuk kontrol & compose pesan
```

## ⚠️ Penting sebelum mulai

`whatsapp-web.js` bekerja dengan cara **otomatisasi WhatsApp Web** (lewat Puppeteer/Chromium), bukan API resmi Meta. Konsekuensinya:

1. **Nomor bisa diblokir** WhatsApp jika mengirim pesan terlalu cepat/banyak/berulang ke banyak grup dalam waktu singkat. Selalu gunakan jeda antar pengiriman (sudah disediakan di UI).
2. Gunakan hanya untuk grup yang **memang kamu ikuti/kelola sendiri** — jangan untuk spam ke pihak yang tidak meminta pesan tersebut.
3. Sebaiknya gunakan nomor sekunder (bukan nomor utama) untuk uji coba pertama kali.

## Cara Kerja Singkat

1. Backend menjalankan Chromium headless yang login ke WhatsApp Web memakai sesi kamu (scan QR sekali, lalu tersimpan di folder `.wwebjs_auth`).
2. Setelah terhubung, backend bisa membaca daftar grup (`getChats()` → filter `isGroup`) dan mengirim pesan (`sendMessage`) ke grup manapun berdasarkan ID-nya.
3. Semua event (QR baru, status koneksi, progres pengiriman) dikirim **realtime** ke frontend lewat **Socket.IO**, jadi UI selalu ter-update tanpa perlu refresh.
4. Frontend menampilkan QR untuk login, daftar grup dengan checkbox, kotak pesan, dan progress bar saat broadcast berjalan.

---

## 🚀 Langkah Instalasi

### 1. Prasyarat

- Node.js versi **18 ke atas** ([unduh di sini](https://nodejs.org))
- Google Chrome/Chromium terpasang di sistem (Puppeteer akan mengunduh Chromium sendiri saat `npm install`, tapi pastikan ada cukup ruang disk ~300MB)
- Nomor WhatsApp aktif untuk discan

### 2. Setup Backend

```bash
cd backend
npm install
cp .env.example .env
```

Buka `.env` dan sesuaikan bila perlu:

```
PORT=4000
FRONTEND_ORIGIN=http://localhost:5173
DEFAULT_DELAY_MS=3000
```

Jalankan backend:

```bash
npm run dev
# atau: npm start
```

Jika berhasil akan muncul log:
```
Backend WhatsApp Broadcast Bot berjalan di http://localhost:4000
```

### 3. Setup Frontend

Buka terminal baru:

```bash
cd frontend
npm install
npm run dev
```

Buka browser ke `http://localhost:5173`.

### 4. Hubungkan WhatsApp

1. Di halaman web, akan muncul **QR Code**.
2. Buka WhatsApp di HP → **Setelan → Perangkat Tertaut → Tautkan Perangkat**.
3. Scan QR yang tampil di web.
4. Tunggu beberapa detik sampai status berubah menjadi **"Terhubung"** (hijau).
5. Daftar grup & komunitas otomatis dimuat.

### 5. Kirim Broadcast

1. Centang grup-grup tujuan (bisa gunakan "Pilih semua" atau cari nama grup lewat kolom search).
2. Tulis pesan di kotak compose.
3. Atur jeda antar pengiriman (default 4 detik, disarankan minimal 3–5 detik).
4. Klik **"Kirim ke X grup"**.
5. Progres pengiriman tiap grup akan muncul realtime di panel bawah (Terkirim/Gagal).

---

## 📁 Penjelasan Struktur Kode

### Backend

| File | Fungsi |
|---|---|
| `src/server.js` | Entry point: setup Express, Socket.IO, CORS, dan menjalankan `WhatsAppManager` |
| `src/whatsappClient.js` | "Otak" koneksi WhatsApp: handle QR, status ready/disconnected, ambil daftar grup, kirim pesan berurutan dengan delay |
| `src/routes/index.js` | Endpoint REST API: `/status`, `/groups`, `/broadcast`, `/logout`, `/restart` |

### Frontend

| File | Fungsi |
|---|---|
| `src/api.js` | Konfigurasi axios (REST) dan socket.io-client (realtime) |
| `src/App.jsx` | State utama aplikasi & orkestrasi semua komponen |
| `src/components/StatusBar.jsx` | Indikator status koneksi WhatsApp (idle/qr/ready/disconnected) |
| `src/components/QRPanel.jsx` | Tampilan QR code + instruksi scan |
| `src/components/GroupList.jsx` | Daftar grup dengan search, checkbox pilih satu/semua |
| `src/components/MessageComposer.jsx` | Kotak tulis pesan + pengaturan delay + tombol kirim |
| `src/components/ProgressLog.jsx` | Progress bar & log status pengiriman per grup |

---

## 🔌 Daftar API Backend

| Method | Endpoint | Deskripsi |
|---|---|---|
| GET | `/api/status` | Cek status koneksi (`idle`, `qr`, `ready`, `disconnected`) |
| GET | `/api/groups` | Ambil semua grup/komunitas yang diikuti akun yang login |
| POST | `/api/broadcast` | Body: `{ groupIds: string[], message: string, delayMs?: number }` |
| POST | `/api/logout` | Logout sesi WhatsApp aktif |
| POST | `/api/restart` | Restart client (berguna kalau status macet) |

### Event Socket.IO

| Event | Payload | Kapan dikirim |
|---|---|---|
| `wa:status` | `{ status, me? }` | Setiap kali status koneksi berubah |
| `wa:qr` | `{ qrImage }` | Setiap kali ada QR code baru untuk discan |
| `wa:broadcast-progress` | `{ groupId, index, total, result }` | Setiap satu grup selesai diproses saat broadcast |
| `wa:broadcast-done` | `{ results }` | Broadcast selesai semua |
| `wa:broadcast-error` | `{ error }` | Broadcast gagal total (bukan per-grup) |

---

## 🛠️ Troubleshooting

- **QR tidak muncul-muncul**: cek log backend, biasanya karena Puppeteer gagal download Chromium. Coba `npm install` ulang atau set `PUPPETEER_EXECUTABLE_PATH` ke path Chrome yang sudah terpasang.
- **Status stuck di "disconnected"**: klik tombol **Restart** di UI, atau hapus folder `backend/.wwebjs_auth` lalu jalankan ulang backend untuk paksa scan QR baru.
- **Pesan gagal terkirim ke sebagian grup**: cek log di terminal backend — biasanya ID grup sudah tidak valid (bot dikeluarkan dari grup tersebut).
- **CORS error di browser**: pastikan `FRONTEND_ORIGIN` di `.env` backend sesuai dengan URL frontend yang dipakai.

## 📦 Build untuk Produksi

```bash
# Frontend
cd frontend
npm run build
# hasil ada di frontend/dist, bisa di-serve pakai nginx/static hosting

# Backend
cd backend
npm start
# pertimbangkan pakai pm2 untuk menjaga proses tetap hidup
```
