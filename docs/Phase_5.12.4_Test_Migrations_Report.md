# Phase 5.12.4 — Test Migrations Execution & Verification Report (`kiyaku_testing`)

- **Repository:** `C:\ASAH 2026\kiyaku`
- **Branch:** `integrate/backend`
- **Tanggal:** 2026-12-15
- **Target Database:** Supabase `kiyaku_testing` (`projectRef: tqbxzncfpikhkvbvuytj`, terpisah dari production `ewkbkekynityjhgsjubr`)

---

## 1. Identitas & Preflight Environment Testing
- **Sumber Konfigurasi:** `TEST_DATABASE_URL` pada `backend/.env` (dibaca langsung tanpa fallback ke `DATABASE_URL`).
- **Host / Port / User / DB:** `aws-1-ap-northeast-1.pooler.supabase.com:5432`, `postgres.tqbxzncfpikhkvbvuytj`, `postgres`, `PostgreSQL 17.12` (`TLS` terverifikasi `rejectUnauthorized: true` dengan `backend/certs/prod-ca-2021.crt`).
- **Baseline Sebelum Migrasi (`PASS`):**
  - `tables_count`: `23`, `views_count`: `1` (`v_account_balances`), `funcs_count`: `13`, `triggers_count`: `21`, `has_schema_migrations`: `false`.
  - Seed master: `accounts = 3`, `outlets = 4`, `roles = 2`, `payment_methods = 4`, `sales_channels = 4`, `transaction_types = 8`, `expense_categories = 7`.

---

## 2. Perintah yang Dijalankan (Tanpa Kredensial)
Eksekusi dijalankan melalui skrip Node (`pg` + `TLS verify-full`) yang membaca `TEST_DATABASE_URL` dan mengeksekusi masing-masing file `database/migrations/003_*.sql` s.d. `008_*.sql` secara berurutan (setiap file dibungkus `BEGIN; ... COMMIT;`), diikuti verifikasi objek per migrasi, lalu eksekusi ulang seluruh file `003`–`008` untuk uji idempotency.

---

## 3. Hasil Eksekusi Migrasi Pertama (`003`–`008`)

| Migrasi | Status | Durasi | Verifikasi Objek |
|---|---|---:|---|
| `003_analytics_historical_tables.sql` | **PASS** | 128 ms | `schema_migrations`, `analytics_csv_staging`, `analytics_financial_entries` dibuat & tercatat |
| `004_outlet_responsibility.sql` | **PASS** | 97 ms | `user_outlets.is_outlet_admin` & `uq_user_outlets_one_admin_per_outlet` dibuat & tercatat |
| `005_cash_sessions.sql` | **PASS** | 101 ms | `cash_sessions`, `uq_cash_sessions_one_open_per_outlet`, `uq_cash_sessions_id_outlet` dibuat & tercatat |
| `006_transaction_extensions.sql` | **PASS** | 108 ms | 6 kolom baru `transactions`, composite FK `transactions_cash_session_outlet_fkey`, `uq_transactions_one_replacement_per_original`, `uq_transactions_one_reversal_per_original` dibuat & tercatat |
| `007_correction_workflow_and_audit.sql` | **PASS** | 108 ms | `transaction_correction_requests`, kolom `outlet_id` & `reason` pada `transaction_audit_logs`, `uq_tx_corr_req_one_pending_per_tx`, `tx_corr_req_execution_consistency` dibuat & tercatat |
| `008_sales_channel_shopeefood.sql` | **PASS** | 288 ms | Channel `SHOPEEFOOD` ditambahkan (`id = 5`, total `5` channel) & tercatat |

---

## 4. Verifikasi Objek Pasca-Migrasi (`PASS`)
- **Total Tabel `public`:** `28` (`23` baseline + `5` tabel baru: `schema_migrations`, `analytics_csv_staging`, `analytics_financial_entries`, `cash_sessions`, `transaction_correction_requests`).
- **View / Function / Trigger:** `1` view (`v_account_balances`), `13` function, `21` trigger (seluruh objek baseline utuh).
- **`public.schema_migrations`:** `6` baris (`003` s.d. `008`).
- **`public.sales_channels`:** `5` baris (`OFFLINE`, `WHATSAPP`, `GOFOOD`, `GRABFOOD`, `SHOPEEFOOD`).

---

## 5. Hasil Pengujian Idempotency (`003`–`008` Re-Run) — **PASS**
Seluruh 6 file migrasi dijalankan ulang secara berurutan setelah migrasi pertama sukses:
- `003` (`93 ms`), `004` (`92 ms`), `005` (`92 ms`), `006` (`95 ms`), `007` (`93 ms`), `008` (`91 ms`) — seluruhnya **PASS** tanpa error.
- Jumlah tabel tetap `28`, `schema_migrations` tetap `6`, `sales_channels` tetap `5`, dan seluruh seed master tetap utuh (`accounts = 3`, `outlets = 4`, `roles = 2`, `payment_methods = 4`, `transaction_types = 8`, `expense_categories = 7`).

---

## 6. Catatan & Batasan
- Production (`ewkbkekynityjhgsjubr`) tidak disentuh.
- File migrasi `003`–`008` dan source code aplikasi tidak diubah.
- Keberhasilan pada `kiyaku_testing` (`tqbxzncfpikhkvbvuytj`) membuktikan kompatibilitas DDL & idempotency migrasi `003`–`008` pada PostgreSQL 17.12 Supabase, namun **bukan** persetujuan otomatis untuk eksekusi ke production.
