# Phase 5.12.2 — Supabase Testing Environment Report

- **Repository:** `C:\ASAH 2026\kiyaku`
- **Branch:** `integrate/backend`
- **Tanggal Audit:** 2026-12-15

---

## 1. Identitas Project Testing
- **Status:** **BLOCKED** — Belum ditemukan konfigurasi koneksi lokal untuk project `kiyaku_testing`.
- Pemeriksaan non-rahasia terhadap workspace & environment:
  - File `.env*` yang tersedia hanya `backend/.env` (production `ewkbkekynityjhgsjubr` dengan `kiyaku_readonly`), `dashboardAnalitik/.env`, `frontend/.env`, dan `.env.example` masing-masing.
  - Tidak ada file `.env.testing` / `.env.test` dan environment variable `TEST_DATABASE_URL`, `TESTING_DATABASE_URL`, serta `SUPABASE_TESTING_DATABASE_URL` seluruhnya tidak diset (`False`).

---

## 2. Verifikasi Pemisahan dari Production
- **Identifier Production Teridentifikasi (Non-Rahasia):** `ewkbkekynityjhgsjubr` (tercatat dari verifikasi koneksi Phase 5.3.6.3.1).
- **Verifikasi Target `kiyaku_testing`:** **BLOCKED** (menunggu pengguna menyediakan konfigurasi koneksi `kiyaku_testing` secara lokal untuk memastikan project ref testing **berbeda** dari `ewkbkekynityjhgsjubr`).
- **Isolasi Saat Ini:** Tidak ada koneksi maupun operasi tulis ke `ewkbkekynityjhgsjubr` (`backend/.env` dan `kiyaku_readonly` tidak disentuh) — **PASS**.

---

## 3. Database dan PostgreSQL Version (`kiyaku_testing`)
- **Status:** **BLOCKED / NOT TESTED** (menunggu koneksi ke `kiyaku_testing`).

---

## 4. Status Koneksi
- **Status:** **BLOCKED** — Koneksi belum dapat dilakukan karena URL/konfigurasi project `kiyaku_testing` belum tersedia di environment lokal.

---

## 5. Kondisi Schema dan Objek (`kiyaku_testing`)
- **Status:** **BLOCKED / NOT TESTED** — Belum dapat memeriksa `current_database()`, `current_user`, `current_schema()`, schema `public`, `public.schema_migrations`, maupun objek bawaan Supabase pada `kiyaku_testing`.

---

## 6. Hasil Pemeriksaan Privilege (`kiyaku_testing`)
- **Status:** **BLOCKED / NOT TESTED** (menunggu koneksi `kiyaku_testing`).
- **Rekomendasi Pemisahan Akun (pada `kiyaku_testing` maupun production nanti):**
  1. **Migration/DDL Account:** Akun khusus dengan hak `CREATE` pada schema `public` + `CONNECT` (atau `postgres` saat restore dump `kiyaku_db.sql` & menjalankan migration `003`–`008`).
  2. **Runtime Application Account:** Akun non-superuser dengan hak DML minimum (`SELECT`/`INSERT`/`UPDATE` terkendali tanpa `DELETE` transaksi/audit dan tanpa DDL).
  3. **Read-Only Account (`kiyaku_readonly`):** Hanya untuk audit/verifikasi baca; **tidak boleh** dipakai untuk migration.

---

## 7. Audit File Restore & Migration (`kiyaku_db.sql` + `003`–`008`) — **PASS (Statis)**
- **`database/exports/kiyaku_db.sql`:**
  - Berisi 23 tabel resmi, 1 view `v_account_balances`, 13 fungsi/trigger, dan 7 tabel seed master (32 baris).
  - Mengandung statement `OWNER TO postgres` dan blok `COPY ... FROM stdin` → **harus** di-restore menggunakan `psql` CLI (bukan Supabase SQL Editor web), menggunakan role `postgres` pada project `kiyaku_testing` yang masih kosong.
  - Tidak mengandung `CREATE SCHEMA public` atau `CREATE EXTENSION` yang bertabrakan dengan objek internal Supabase (`auth`, `storage`, `realtime`).
- **Migration `003`–`008`:**
  - Urutan dependensi konsisten: `kiyaku_db.sql` → `003_analytics_historical_tables.sql` (membuat `public.schema_migrations`) → `004` → `005` → `006` → `007` → `008`.
  - Seluruh `004`–`008` terbungkus `BEGIN; ... COMMIT;`, idempoten, dan tidak menyentuh schema `auth`/`storage` bawaan Supabase.

---

## 8. Risiko dan Hambatan
- **Hambatan Utama:** Belum tersedianya konfigurasi koneksi `kiyaku_testing` di terminal/file lokal yang terpisah dari `backend/.env`.
- **Risiko:** Jangan pernah menaruh URL/password `kiyaku_testing` ke `backend/.env` atau file yang terlacak Git agar tidak menimpa konfigurasi production maupun membocorkan kredensial.

---

## 9. Rekomendasi Tahap Berikutnya (**REQUIRES USER APPROVAL**)
1. Siapkan project `kiyaku_testing` di Supabase Dashboard dan konfirmasikan bahwa project ref-nya berbeda dari `ewkbkekynityjhgsjubr`.
2. Set environment variable sementara di sesi terminal PowerShell lokal Anda (tanpa menyimpan ke repo dan tanpa mengirim ke chat), misalnya:
   ```powershell
   # Jalankan di terminal lokal Anda (isi dengan URL project kiyaku_testing, BUKAN production)
   $sec = Read-Host -Prompt "Masukkan TEST_DATABASE_URL (kiyaku_testing)" -AsSecureString
   $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
   $env:TEST_DATABASE_URL = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
   [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
   ```
3. Setelah `TEST_DATABASE_URL` tersedia di sesi atau dikonfirmasi melalui terminal lokal, jalankan preflight **read-only** pada `kiyaku_testing` sebelum meminta persetujuan restore `kiyaku_db.sql` dan eksekusi migration `003`–`008`.
