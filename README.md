WA Broadcast & OTP Bot
=====================

Aplikasi web untuk mengirim pesan broadcast WhatsApp ke banyak grup/komunitas maupun kontak personal (CSV) serta layanan OTP WhatsApp otomatis, berbasis whatsapp-web.js + Express + React (Vite).

> Gunakan hanya untuk grup dan kontak yang Anda kelola atau setujui.
> Pengiriman terlalu cepat atau berulang berisiko membuat nomor dibatasi WhatsApp, selalu gunakan jeda antar pengiriman.

Dua bagian utama dalam satu repositori:

| Bagian | Direktori | Teknologi | Keterangan |
|---|---|---|---|
| Backend | backend/ | Node.js, Express, whatsapp-web.js, Socket.IO, MySQL/SQLite | API, koneksi WhatsApp, scheduler, dan database |
| Frontend | frontend/ | React (Vite), TailwindCSS | Dashboard admin, broadcast, OTP, riwayat, dan profil |

Mulai cepat
-----------

```bash
cd backend && npm install && cp .env.example .env
cd ../frontend && npm install

cd ..
npm run migseed
npm run dev
```

Setelah berjalan:
- Frontend: `http://localhost:5173` (atau `http://localhost:5174` jika `5173` terpakai)
- Backend: `http://localhost:4000`
- Login admin default: `admin` / `admin123` (dapat diubah di `backend/.env` atau halaman Profil)

Perintah
--------

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan backend dan frontend secara bersamaan |
| `npm run migrate` | Membuat atau memperbarui schema tabel database (MySQL / SQLite) |
| `npm run migseed` | Migrasi database sekaligus mengisi data awal (template & seed) |

Struktur direktori
------------------

```text
whatsapp-broadcast-bot/
├─ README.md                 ← Dokumentasi proyek
├─ package.json              ← Script root (dev, migrate, migseed)
├─ .gitignore                ← Mengecualikan node_modules, .env, .wwebjs_auth, data/
├─ scripts/
│  └─ dev.js                 ← Runner otomatis backend + frontend
├─ backend/
│  ├─ .env.example           ← Contoh konfigurasi environment & login admin
│  ├─ database/              ← Schema SQLite & MySQL
│  └─ src/
│     ├─ server.js           ← Entry point Express + Socket.IO + Scheduler
│     ├─ whatsappClient.js   ← Manajemen sesi WA, grup, broadcast, dan OTP
│     ├─ db/                 ← Koneksi DB, migrate.js, dan seed.js
│     ├─ routes/             ← REST API endpoint
│     └─ services/           ← Auth/API Key, template pesan, scheduler, OTP provider
└─ frontend/
   ├─ index.html
   └─ src/
      ├─ api.js              ← Konfigurasi Axios + Bearer token + Socket.IO
      ├─ App.jsx             ← Layout utama, sidebar kiri, routing tab
      └─ components/         ← Login, QR/Pairing, Grup, CSV, Composer, OTP, Riwayat, Profil
```

Daftar API & Event
------------------

| Method | Endpoint | Auth | Fungsi |
|---|---|---|---|
| `POST` | `/api/auth/login` | Publik | Login admin dan mendapatkan Bearer token |
| `GET` / `POST` | `/api/auth/me`, `/api/auth/rename` | Admin | Cek & ubah nama profil admin |
| `GET` / `POST` | `/api/auth/api-key`, `/api/auth/api-key/rotate` | Admin | Lihat & buat ulang `X-API-Key` |
| `GET` | `/api/status` | Publik | Status koneksi WhatsApp (`idle`, `qr`, `ready`, `disconnected`) |
| `POST` | `/api/pairing-code` | Admin | Minta kode pairing 8 karakter via nomor telepon |
| `GET` | `/api/groups` | Admin | Daftar grup & komunitas aktif |
| `POST` | `/api/broadcast`, `/api/broadcast/contacts` | Admin | Kirim broadcast grup atau kontak CSV (+ lampiran gambar/PDF) |
| `GET` / `POST` / `DELETE` | `/api/templates`, `/api/schedules` | Admin | Kelola template pesan & jadwal kirim otomatis |
| `GET` | `/api/broadcasts` | Admin | Riwayat pengiriman broadcast & log |
| `POST` | `/api/otp/send`, `/api/otp/verify` | Admin / `X-API-Key` | Kirim & verifikasi OTP 6 digit |
| `GET` | `/api/otp/history` | Admin | Riwayat OTP |

Event Socket.IO: `wa:status`, `wa:qr`, `wa:pairing-code`, `wa:groups-updated`, `wa:otp-verified`, `wa:broadcast-progress`, `wa:broadcast-done`, `wa:broadcast-error`.

Kendala umum
------------

| Gejala | Penyebab | Penanganan |
|---|---|---|
| Status macet di `Terputus` / browser terkunci | Proses Chrome lama masih mengunci folder `.wwebjs_auth` | Klik Reset Sesi di halaman login, atau hentikan proses `chrome.exe` lalu jalankan ulang `npm run dev` |
| Error CORS di browser | Port frontend berbeda dengan `FRONTEND_ORIGIN` di `backend/.env` | Pastikan `FRONTEND_ORIGIN` mencantumkan URL frontend aktif (mis. `http://localhost:5173,http://localhost:5174`) |
| OTP tidak otomatis terverifikasi saat dibaca | Fitur Read Receipts (Centang Biru) dimatikan | Aktifkan Laporan Dibaca di WhatsApp pengirim & penerima, atau gunakan verifikasi otomatis 6 digit |
| MySQL Laragon belum menyala | Layanan MySQL di port `3306` tidak aktif | Nyalakan Laragon, atau biarkan `DB_CLIENT=auto` agar otomatis fallback ke SQLite lokal |
