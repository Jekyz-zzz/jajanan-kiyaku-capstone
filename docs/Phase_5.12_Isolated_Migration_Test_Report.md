# Phase 5.12 — Isolated PostgreSQL Migration Test Report

- **Repository:** `C:\ASAH 2026\kiyaku`
- **Branch:** `integrate/backend`
- **Tanggal Audit:** 2026-12-15

---

## 1. Lingkungan Pengujian
- **OS:** Windows (`127.0.0.1:5432`)
- **PostgreSQL Client:** `psql (PostgreSQL) 17.11` (`C:\Program Files\PostgreSQL\17\bin\psql.exe`) — **TERSEDIA**
- **PostgreSQL Server Lokal:** Service `postgresql-x64-17` (`Status: Running`, `StartType: Automatic`), `pg_isready.exe` mengembalikan `127.0.0.1:5432 - accepting connections` — **TERSEDIA & AKTIF**
- **Docker:** Tidak terpasang (`Get-Command docker` tidak menemukan executable).
- **Koneksi Non-Interaktif ke PostgreSQL Lokal (`psql -h 127.0.0.1 -p 5432 -U postgres -w`):** Gagal autentikasi (`fe_sendauth: no password supplied`). Tidak ada `.pgpass` maupun kredensial database test lokal yang tersedia.
- **Kebijakan Keamanan:** Supabase production dan role `kiyaku_readonly` **tidak digunakan** untuk pengujian tulis/DDL.

---

## 2. Versi PostgreSQL
- Client lokal: **`psql (PostgreSQL) 17.11`**
- Dump sumber resmi (`database/exports/kiyaku_db.sql`): diekspor dari PostgreSQL **`17.11`** (kompatibel dengan target Supabase **`17.12`**).

---

## 3. Baseline Schema & Migration Tracking
- **Sumber Schema:** `database/exports/kiyaku_db.sql` (23 tabel resmi, `v_account_balances`, 13 fungsi/trigger, 7 tabel seed master).
- **Migration Tracking:** `public.schema_migrations (filename VARCHAR(255) PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())` — didefinisikan secara idempoten pada `003_analytics_historical_tables.sql` dan seluruh draft `004`–`008`.
- **Backup & Restore:** `pg_dump` / `psql` tersedia di `C:\Program Files\PostgreSQL\17\bin\`.

---

## 4. Hasil Restore Baseline (`kiyaku_db.sql`)
- **Status:** **BLOCKED** (`fe_sendauth: no password supplied` pada PostgreSQL lokal `127.0.0.1:5432`; belum ada database test terisolasi `kiyaku_test` yang dapat diakses tanpa intervensi kredensial).

---

## 5. Hasil Pengujian Migration `004`–`008`
- **Pemeriksaan Statis SQL (`004`–`008`):** **PASS** — seluruh 5 file memiliki `BEGIN;`, `COMMIT;`, tracking `public.schema_migrations`, tanpa `DROP TABLE`/`DROP COLUMN`, dan kurung seimbang.
- **Eksekusi Live pada Database Test Terisolasi (`004`–`008`, re-run idempotency, mid-failure recovery):** **BLOCKED** — terhalang prasyarat kredensial akses PostgreSQL lokal. *(Catatan: pemeriksaan statis tidak diklaim sebagai bukti keberhasilan eksekusi PostgreSQL.)*

---

## 6. Hasil Pengujian Constraint & Integritas Data
- **Status:** **BLOCKED** (menunggu akses ke database test `kiyaku_test`).
- Daftar pengujian yang siap dijalankan setelah akses `kiyaku_test` tersedia:
  - `004`: Maksimal 1 `is_outlet_admin = TRUE` per outlet (`23505`), multi-outlet untuk 1 user (`PASS`), deteksi outlet tanpa Admin Outlet aktif (`OUTLET_ADMIN_NOT_READY`).
  - `005` & `006`: Maksimal 1 sesi `OPEN` per outlet (`23505`), composite FK `transactions_cash_session_outlet_fkey` menolak transaksi dengan `cash_session_id` milik outlet berbeda (`23503`).
  - `006` & `007`: `uq_transactions_one_reversal_per_original` (`23505`), `uq_transactions_one_replacement_per_original` (`23505`), `uq_tx_corr_req_one_pending_per_tx` (`23505`), dan `tx_corr_req_execution_consistency`.

---

## 7. Hasil Pengujian Concurrency
- **Status:** **BLOCKED** (membutuhkan 2 sesi `psql` paralel terhadap database test `kiyaku_test` untuk menguji lock `outlets → user_outlets → cash_sessions` dan double-open session).

---

## 8. Hasil Pengujian Reversal (`SALE`, `EXPENSE INTERNAL`, `EXPENSE EXTERNAL`)
- **Eksekusi Live DB Test:** **BLOCKED** (menunggu akses `kiyaku_test`).
- **Simulasi Konseptual SQL (Phase 5.11):** Terverifikasi konsisten terhadap `validate_transaction_completion()` dan `fn_validate_transaction_hpp()` di `kiyaku_db.sql`. *(Query laporan aktual belum diimplementasikan di `reports.repository.js`.)*

---

## 9. Hasil Rollback dan Recovery
- **Eksekusi Live DB Test:** **BLOCKED** (menunggu akses `kiyaku_test`).
- **Prosedur Rollback Sebelum `COMMIT`:** Setiap file `004`–`008` dibungkus `BEGIN; ... COMMIT;` sehingga kegagalan sebelum `COMMIT` otomatis me-rollback seluruh DDL dan tidak meninggalkan entri parsial di `public.schema_migrations`.

---

## 10. Panduan Persiapan & Eksekusi Database Test Terisolasi (`kiyaku_test`)

Jalankan perintah berikut secara lokal setelah Anda menyiapkan password/akses user PostgreSQL lokal (mis. melalui `PGPASSWORD` di sesi terminal lokal atau `.pgpass`, **jangan** simpan password di repository):

```powershell
# 1. Buat database test kosong yang terisolasi
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -d postgres -c "CREATE DATABASE kiyaku_test;"

# 2. Restore baseline schema resmi (kiyaku_db.sql)
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -d kiyaku_test -v ON_ERROR_STOP=1 -f "database\exports\kiyaku_db.sql"

# 3. Jalankan migration 003 dan 004-008 secara berurutan
foreach ($m in @(
  "003_analytics_historical_tables.sql",
  "004_outlet_responsibility.sql",
  "005_cash_sessions.sql",
  "006_transaction_extensions.sql",
  "007_correction_workflow_and_audit.sql",
  "008_sales_channel_shopeefood.sql"
)) {
  & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -d kiyaku_test -v ON_ERROR_STOP=1 -f "database\migrations\$m"
}

# 4. Uji idempotency: jalankan ulang 004-008 dan cek schema_migrations
foreach ($m in @(
  "004_outlet_responsibility.sql",
  "005_cash_sessions.sql",
  "006_transaction_extensions.sql",
  "007_correction_workflow_and_audit.sql",
  "008_sales_channel_shopeefood.sql"
)) {
  & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -d kiyaku_test -v ON_ERROR_STOP=1 -f "database\migrations\$m"
}
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -d kiyaku_test -c "SELECT filename, applied_at FROM public.schema_migrations ORDER BY filename;"
```

---

## 11. Temuan, Blocker & Readiness Matrix Phase 6

| Item | Status | Keterangan |
|---|---|---|
| Ketersediaan `psql 17.11` & service `postgresql-x64-17` lokal | **PASS** | Terdeteksi aktif di `127.0.0.1:5432` |
| Pemeriksaan statis SQL `004`–`008` | **PASS** | `BEGIN/COMMIT`, tracking, tidak ada `DROP`, kurung seimbang |
| Restore `kiyaku_db.sql` & eksekusi `004`–`008` di `kiyaku_test` | **BLOCKED** | Belum ada kredensial akses PostgreSQL lokal (`fe_sendauth: no password supplied`) |
| Uji constraint, concurrency, reversal, rollback di `kiyaku_test` | **BLOCKED** | Bergantung pada pembukaan akses `kiyaku_test` |
| Uji `reports.repository.js` aktual | **NOT TESTED** | Query laporan baru belum diimplementasikan di kode backend |
| Eksekusi Phase 6 ke Supabase Production | **BLOCKED** | Menunggu lulus uji `kiyaku_test`, backup Supabase, akun migrasi DDL, validasi `shipping_subsidy`, & persetujuan eksplisit |
