# Phase 5.12.3 — Database Restore, Migration Execution & Integrity Testing Report

- **Repository:** `C:\ASAH 2026\kiyaku`
- **Branch:** `integrate/backend`
- **Tanggal:** 2026-12-15

---

## 1. Identitas Environment Testing (Non-Rahasia)
- **Target yang Dituju:** Supabase project `kiyaku_testing` (`PostgreSQL 17.12`, database `postgres`, user `postgres`, project ref berbeda dari production `ewkbkekynityjhgsjubr`).
- **Status Ketersediaan Koneksi di Proses Agent:** `PROC_TEST_DB=False`, `USER_TEST_DB=False` (`TEST_DATABASE_URL` belum tersedia pada environment variable proses maupun Windows User Environment).
- **Kebijakan Keamanan:** Tidak dilakukan fallback ke `backend/.env`, `DATABASE_URL`, maupun `kiyaku_readonly`.

---

## 2. Hasil Preflight (`kiyaku_testing`)
- **Audit File Sebelum Restore (`kiyaku_db.sql` + `003`–`008`):** **PASS**
  - `database/exports/kiyaku_db.sql` adalah schema resmi 23 tabel `BIGINT`, `v_account_balances`, 13 fungsi/trigger, dan **23 blok `COPY public.* FROM stdin`** (memuat **struktur + 32 baris seed master** pada 7 tabel: `accounts`, `expense_categories`, `outlets`, `payment_methods`, `roles`, `sales_channels`, `transaction_types`; tabel operasional lainnya kosong).
  - Urutan dependensi `003 → 004 → 005 → 006 → 007 → 008` valid dan bebas referensi prototype lama.
- **Preflight Koneksi Live ke `kiyaku_testing`:** **BLOCKED** (`TEST_DATABASE_URL` belum tersedia di proses non-interaktif ini).

---

## 3. Ringkasan Restore (`database/exports/kiyaku_db.sql`)
- **Status:** **BLOCKED / NOT TESTED** — belum ada eksekusi restore terhadap `kiyaku_testing`.

---

## 4. Objek Schema Sebelum dan Sesudah Migration
- **Sebelum Restore (dilaporkan pengguna):** Schema `public` memiliki `0` tabel pada `kiyaku_testing`.
- **Target Setelah Restore + `003`–`008`:** `23` tabel resmi + `3` tabel baru (`schema_migrations`, `analytics_csv_staging`, `analytics_financial_entries` dari `003`; `cash_sessions` dari `005`; `transaction_correction_requests` dari `007` → total `28` tabel), `1` view (`v_account_balances`), `13` fungsi, `21` trigger, dan `5` channel pada `sales_channels`.
- **Aktual Setelah Eksekusi:** **NOT TESTED** (menunggu eksekusi pada `kiyaku_testing`).

---

## 5. Status Masing-Masing Migration `003`–`008`
- **003 (`003_analytics_historical_tables.sql`):** **BLOCKED** (belum dieksekusi)
- **004 (`004_outlet_responsibility.sql`):** **BLOCKED** (belum dieksekusi)
- **005 (`005_cash_sessions.sql`):** **BLOCKED** (belum dieksekusi)
- **006 (`006_transaction_extensions.sql`):** **BLOCKED** (belum dieksekusi)
- **007 (`007_correction_workflow_and_audit.sql`):** **BLOCKED** (belum dieksekusi)
- **008 (`008_sales_channel_shopeefood.sql`):** **BLOCKED** (belum dieksekusi)

---

## 6. Hasil Constraint dan Financial Integrity Testing
- **Status:** **NOT TESTED / BLOCKED** (menunggu restore dan migration `003`–`008` pada `kiyaku_testing`).

---

## 7. Hasil Idempotency dan Rollback
- **Audit Desain Idempotency (Statis):** **PASS** — `003`–`008` menggunakan `BEGIN/COMMIT`, `IF NOT EXISTS`, `WHERE NOT EXISTS`, dan `ON CONFLICT (filename) DO NOTHING` pada `schema_migrations`.
- **Uji Eksekusi Idempotency & Rollback Live:** **NOT TESTED** (tidak diuji pada `kiyaku_testing`).

---

## 8. Seluruh Error dan Hambatan
- **Hambatan:** `TEST_DATABASE_URL` tidak tersedia di sesi terminal agent (`PROC_TEST_DB=False`, `USER_TEST_DB=False`), dan terminal agent tidak menangani input password interaktif.

---

## 9. Daftar Temuan yang Membutuhkan Perbaikan
- Tidak ada temuan error SQL statis baru. Perlu penyediaan `TEST_DATABASE_URL` secara aman atau eksekusi langsung perintah `psql` oleh pengguna pada terminal lokalnya.

---

## 10. Perintah PowerShell/psql Aman untuk Dijalankan Pengguna pada `kiyaku_testing`

Jalankan di terminal PowerShell lokal Anda (pastikan URL milik **`kiyaku_testing`**, bukan `ewkbkekynityjhgsjubr`):

```powershell
# 1. Masukkan TEST_DATABASE_URL secara tersembunyi (tidak masuk history)
$sec = Read-Host -Prompt "Masukkan TEST_DATABASE_URL (kiyaku_testing)" -AsSecureString
$bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
$env:TEST_DATABASE_URL = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
[System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)

# 2. Preflight: pastikan schema public masih kosong (0 tabel)
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" "$env:TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -c "SELECT current_database(), current_user, version();" -c "SELECT COUNT(*) AS public_tables FROM pg_tables WHERE schemaname = 'public';"

# 3. Restore baseline schema resmi (kiyaku_db.sql)
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" "$env:TEST_DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f "database\exports\kiyaku_db.sql"

# 4. Jalankan migration 003-008 satu per satu
foreach ($m in @(
  "003_analytics_historical_tables.sql",
  "004_outlet_responsibility.sql",
  "005_cash_sessions.sql",
  "006_transaction_extensions.sql",
  "007_correction_workflow_and_audit.sql",
  "008_sales_channel_shopeefood.sql"
)) {
  Write-Host "Running $m ..."
  & "C:\Program Files\PostgreSQL\17\bin\psql.exe" "$env:TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f "database\migrations\$m"
  if ($LASTEXITCODE -ne 0) { throw "Migration failed at $m" }
}

# 5. Verifikasi hasil objek & schema_migrations
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" "$env:TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -c "SELECT filename, applied_at FROM public.schema_migrations ORDER BY filename;" -c "SELECT COUNT(*) AS public_tables FROM pg_tables WHERE schemaname = 'public';" -c "SELECT id, code, name FROM public.sales_channels ORDER BY id;"

# 6. Bersihkan variabel sesi setelah selesai
Remove-Item Env:TEST_DATABASE_URL
```

---

## 11. Rekomendasi Kesiapan Database
- **Status Saat Ini:** **BLOCKED** (menunggu eksekusi restore & migration `003`–`008` pada `kiyaku_testing`).
- **Catatan:** Keberhasilan pada `kiyaku_testing` nantinya **bukan** persetujuan otomatis untuk menjalankan migration di Supabase production (`ewkbkekynityjhgsjubr`).
