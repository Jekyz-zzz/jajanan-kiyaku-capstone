# Phase 5.12.1 — Local PostgreSQL Test Access Report

- **Repository:** `C:\ASAH 2026\kiyaku`
- **Branch:** `integrate/backend`
- **Tanggal Audit:** 2026-12-15

---

## 1. Tujuan Pemeriksaan
Menyiapkan akses aman ke PostgreSQL lokal (`127.0.0.1:5432`) tanpa menyentuh Supabase production, tanpa menebak/menyimpan password, dan tanpa mengubah konfigurasi autentikasi PostgreSQL, agar pengujian migration `004`–`008` pada database terisolasi `kiyaku_test` dapat dilanjutkan setelah persetujuan pengguna.

---

## 2. Kondisi PostgreSQL Lokal
- **Service Windows:** `postgresql-x64-17` berstatus **`Running`** (`StartType: Automatic`) — **PASS**.
- **Listener (`C:\Program Files\PostgreSQL\17\data\postgresql.conf`):** `listen_addresses = '*'`, `port = 5432`; `pg_isready.exe -h 127.0.0.1 -p 5432` mengembalikan `127.0.0.1:5432 - accepting connections` — **PASS**.
- **Konfigurasi Autentikasi (`C:\Program Files\PostgreSQL\17\data\pg_hba.conf`):** Seluruh rule aktif (`local`, `127.0.0.1/32`, `::1/128`) menggunakan metode **`scram-sha-256`** (wajib password).
- **Credential File Lokal:** `%APPDATA%\postgresql\pgpass.conf` tidak ada (`PGPASS_EXISTS=False`), dan `PGPASSFILE` tidak diset (`PGPASSFILE_ENV=False`).

---

## 3. Versi Client dan Server
- **PostgreSQL Client (`psql`):** `psql (PostgreSQL) 17.11` (`C:\Program Files\PostgreSQL\17\bin\psql.exe`) — **PASS**.
- **PostgreSQL Server:** Versi `SELECT version()` belum dapat diquery karena autentikasi non-interaktif ditolak (`fe_sendauth: no password supplied`) — **BLOCKED** (dari nama service `postgresql-x64-17` dan folder `PostgreSQL\17\`, server adalah PostgreSQL 17).

---

## 4. Status Autentikasi
- **Status:** **BLOCKED** (`psql: error: connection to server at "127.0.0.1", port 5432 failed: fe_sendauth: no password supplied`).
- Tidak ditemukan akun non-password lokal maupun `.pgpass`.

---

## 5. Metode Akses yang Direkomendasikan
**Metode 2 — Prompt Password Tersembunyi Interaktif di Terminal Lokal Pengguna** (paling sederhana, tanpa mengubah `pg_hba.conf` dan tanpa menyimpan password ke file proyek maupun Git):

```powershell
# Jalankan secara interaktif di terminal PowerShell lokal Anda (password tidak tampil & tidak masuk history):
$sec = Read-Host -Prompt "Masukkan password PostgreSQL lokal (user postgres)" -AsSecureString
$bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
$env:PGPASSWORD = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
[System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)

# Langkah 1: Validasi identitas, privilege, dan keberadaan kiyaku_test (READ-ONLY)
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -d postgres -c "SELECT current_user, current_database(), version();" -c "SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, has_database_privilege(current_user, 'postgres', 'CONNECT') AS can_connect FROM pg_roles WHERE rolname = current_user;" -c "SELECT datname FROM pg_database WHERE datname = 'kiyaku_test';"
```

*(Setelah selesai sesi, bersihkan variabel sesi dengan `Remove-Item Env:PGPASSWORD`.)*

---

## 6. Hasil Validasi Privilege
- **Status:** **BLOCKED / NOT TESTED** (menunggu eksekusi query read-only di atas setelah autentikasi interaktif oleh pengguna).

---

## 7. Status Database `kiyaku_test`
- **Status:** **BLOCKED / NOT TESTED** (belum dapat memeriksa `pg_database` tanpa autentikasi lokal).
- **Perintah Pembuatan Database Test (REQUIRES USER APPROVAL — JANGAN JALANKAN SEBELUM VALIDASI PRIVILEGE & PERSETUJUAN):**
  ```powershell
  # Jalankan HANYA jika kiyaku_test belum ada dan Anda menyetujui pembuatannya:
  & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -d postgres -c "CREATE DATABASE kiyaku_test;"
  ```

---

## 8. Hasil Pemeriksaan Isolasi
- **Target Host & Port:** `127.0.0.1:5432` (PostgreSQL lokal) — **PASS**.
- **Isolasi dari Supabase Production:** Tidak ada koneksi ke Supabase; `backend/.env` dan `kiyaku_readonly` tidak disentuh — **PASS**.
- **Aturan Keamanan:** Database `kiyaku_test` tidak akan menimpa database existing bila sudah ada.

---

## 9. Hambatan dan Tindakan Manual yang Diperlukan
- **Hambatan:** `pg_hba.conf` mewajibkan `scram-sha-256` dan tidak ada password yang tersedia untuk eksekusi non-interaktif.
- **Tindakan Manual Pengguna:**
  1. Masukkan password PostgreSQL lokal secara interaktif di terminal lokal Anda menggunakan prompt tersembunyi pada Bagian 5 (jangan kirim password ke chat).
  2. Jalankan query pemeriksaan privilege & cek keberadaan `kiyaku_test` (read-only).
  3. Berikan persetujuan eksplisit jika `kiyaku_test` perlu dibuat (`CREATE DATABASE kiyaku_test;`).

---

## 10. Rekomendasi Langkah Berikutnya
1. Verifikasi koneksi & privilege lokal melalui terminal interaktif Anda (Bagian 5).
2. Konfirmasikan status `kiyaku_test` dan beri persetujuan pembuatan `kiyaku_test` bila belum ada.
3. Lanjutkan ke eksekusi **Phase 5.12** (restore `kiyaku_db.sql` + uji migration `004`–`008` + uji constraint/concurrency/reversal) hanya pada `kiyaku_test`.
