# ERD & Skema Database — WA Broadcast & OTP Bot

Database menggunakan **SQLite** (`backend/data/wa_broadcast.db`) yang dijalankan oleh backend Express.js melalui modul bawaan Node.js (`node:sqlite`), dengan `PRAGMA foreign_keys = ON`.

## Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    wa_sessions ||--o{ broadcasts : "mengirim"
    wa_sessions ||--o{ otp_requests : "mengirim"
    broadcasts ||--|{ broadcast_logs : "memiliki"
    groups ||--o{ broadcast_logs : "menerima"

    wa_sessions {
        INTEGER id PK
        TEXT phone_number UK
        TEXT display_name
        TEXT status
        INTEGER last_connected_at
        INTEGER created_at
    }

    groups {
        TEXT id PK
        TEXT name
        INTEGER participants_count
        INTEGER is_announce_only
        INTEGER updated_at
    }

    broadcasts {
        INTEGER id PK
        INTEGER session_id FK
        TEXT message
        INTEGER delay_ms
        INTEGER total_groups
        INTEGER success_count
        INTEGER failed_count
        TEXT status
        INTEGER created_at
        INTEGER completed_at
    }

    broadcast_logs {
        INTEGER id PK
        INTEGER broadcast_id FK
        TEXT group_id FK
        TEXT group_name
        TEXT status
        TEXT error_message
        INTEGER sent_at
    }

    otp_requests {
        INTEGER id PK
        INTEGER session_id FK
        TEXT phone
        TEXT code
        TEXT message
        TEXT status
        TEXT error_message
        INTEGER expires_at
        INTEGER verified_at
        INTEGER created_at
    }
```

## Penjelasan Tabel & Relasi

1. **`wa_sessions`**: Menyimpan akun WhatsApp yang terhubung (nomor, nama tampilan, status, waktu koneksi terakhir).
2. **`groups`**: Menyimpan daftar grup & komunitas WhatsApp yang tersinkronisasi dari akun aktif.
3. **`broadcasts`**: Mencatat setiap sesi pengiriman pesan massal (isi pesan, jeda antar grup, total target, jumlah sukses/gagal, status).
4. **`broadcast_logs`**: Mencatat hasil pengiriman per grup (`success` / `failed` + detail error) untuk setiap `broadcasts`.
5. **`otp_requests`**: Menyimpan kode OTP 6 digit yang dibuat otomatis, waktu kedaluwarsa (`expires_at`), status (`sent`, `verified`, `expired`, `failed`), dan waktu verifikasi (`verified_at`).
