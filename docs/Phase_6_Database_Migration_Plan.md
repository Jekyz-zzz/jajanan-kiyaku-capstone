# Phase 6 — Database Migration Plan & Review Guide (Kiyaku)

- **Repository:** `C:\ASAH 2026\kiyaku`
- **Branch:** `integrate/backend`
- **Target DBMS:** PostgreSQL 17 (Supabase)
- **Baseline Schema:** `database/exports/kiyaku_db.sql` (23 tabel resmi, 1 view `v_account_balances`, 13 fungsi/trigger)
- **Status:** **DRAFT FOR REVIEW — BELUM DIEKSEKUSI**

---

## 1. Executive Summary

Dokumen ini menyusun rencana migrasi database **Phase 6** untuk melengkapi 23 tabel resmi Kiyaku agar seluruh keputusan bisnis yang dikunci pada Phase 5.7 dapat diimplementasikan tanpa merusak tabel, trigger, maupun integritas ledger yang sudah ada.

Seluruh perubahan bersifat **aditif** (penambahan kolom nullable/defaulted, tabel baru, dan partial unique index) serta **idempoten**, dan hanya boleh dieksekusi ke database setelah proses review dan persetujuan eksplisit.

---

## 2. Existing Migration Infrastructure Audit

- **Direktori Migration Resmi:** `database/migrations/` (saat ini berisi `003_analytics_historical_tables.sql`).
- **Konvensi Penamaan:** `NNN_descriptive_snake_case.sql` (`004_*` s.d. `008_*`).
- **Migration History Table:** `public.schema_migrations (filename VARCHAR(255) PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())` (dibuat secara idempoten pada `003_analytics_historical_tables.sql`).
- **Tool & Eksekusi:** `backend/package.json` tidak lagi memiliki script `db:migrate` (dihapus pada Phase 5.3.4). Migrasi SQL resmi dikelola sebagai file SQL murni di `database/migrations/` yang dijalankan menggunakan `psql --single-transaction` (atau Supabase SQL Editor) dalam blok `BEGIN; ... COMMIT;`.
- **Konflik dengan Migrasi Sebelumnya:** Tidak ada konflik dengan `003_analytics_historical_tables.sql` (yang hanya menyentuh tabel staging/analitik `analytics_*`).

---

## 3. Final Schema Change List

| File Draft SQL | Objek Target | Jenis Perubahan | Tujuan |
|---|---|---|---|
| `004_outlet_responsibility.sql` | `public.user_outlets` | `ADD COLUMN is_outlet_admin`, `CREATE UNIQUE INDEX uq_user_outlets_one_admin_per_outlet` | Menandai tepat 1 penanggung jawab per outlet (`WHERE is_outlet_admin = TRUE`) |
| `005_cash_sessions.sql` | `public.cash_sessions` | `CREATE TABLE`, `CHECK`, `uq_cash_sessions_id_outlet`, partial unique index `uq_cash_sessions_one_open_per_outlet` | Sesi kasir per outlet (`OPEN`/`CLOSED`) + rekonsiliasi fisik + jaminan integritas `(id, outlet_id)` |
| `006_transaction_extensions.sql` | `public.transactions` | `ADD COLUMN cash_session_id, corrected_from_transaction_id, reversal_of_transaction_id, correction_reason, shipping_fee, shipping_subsidy` + FK komposit `transactions_cash_session_outlet_fkey` | Tautan sesi kas (anti lintas-outlet), jejak koreksi immutable, ongkir & subsidi WhatsApp |
| `007_correction_workflow_and_audit.sql` | `public.transaction_audit_logs`, `public.transaction_correction_requests` | `ADD COLUMN outlet_id, reason`; `CREATE TABLE` approval workflow + `tx_corr_req_execution_consistency` | Alur pengajuan PIC outlet → approval `ADMIN_PUSAT` + audit log terstruktur |
| `008_sales_channel_shopeefood.sql` | `public.sales_channels` | Idempotent `INSERT` (`WHERE NOT EXISTS`) | Mendaftarkan channel `SHOPEEFOOD` tanpa duplikasi |

---

## 4. Migration Dependency Diagram

```mermaid
flowchart LR
  B["Baseline: kiyaku_db.sql (23 tabel) + schema_migrations"] --> M4["004_outlet_responsibility.sql"]
  B --> M5["005_cash_sessions.sql"]
  B --> M8["008_sales_channel_shopeefood.sql"]
  M5 --> M6["006_transaction_extensions.sql"]
  M6 --> M7["007_correction_workflow_and_audit.sql"]
```

---

## 5. Migration Sequence

1. **`database/migrations/004_outlet_responsibility.sql`** — Independen; menambah `user_outlets.is_outlet_admin` dan partial unique index.
2. **`database/migrations/005_cash_sessions.sql`** — Bergantung pada `public.outlets` dan `public.users`.
3. **`database/migrations/006_transaction_extensions.sql`** — Bergantung pada `005_cash_sessions.sql` (`cash_sessions(id)`).
4. **`database/migrations/007_correction_workflow_and_audit.sql`** — Bergantung pada `006_transaction_extensions.sql` (`transactions` + `outlets` + `users`).
5. **`database/migrations/008_sales_channel_shopeefood.sql`** — Independen; seed master `SHOPEEFOOD` pada `public.sales_channels`.

---

## 6. DDL Design

Seluruh draft SQL lengkap tersimpan di `database/migrations/004_*.sql` sampai `008_*.sql` dengan standar:
- `BEGIN; ... COMMIT;` per file.
- `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY`.
- `NUMERIC(15,2)` dengan `CHECK (>= 0)` pada nilai non-negatif.
- `ON DELETE RESTRICT` pada seluruh FK agar data transaksi/master tidak terhapus tidak sengaja.
- `IF NOT EXISTS` dan `INSERT INTO public.schema_migrations ... ON CONFLICT (filename) DO NOTHING` untuk idempotency.

---

## 7. Backfill Strategy

| Tabel | Kondisi Data Existing | Strategi Backfill Aman |
|---|---|---|
| `public.user_outlets` | Saat ini `0` baris di Supabase; pada lingkungan dengan data existing, `is_outlet_admin` otomatis `FALSE`. | **Manual terverifikasi oleh `ADMIN_PUSAT`:** Seluruh akun pengguna dibuat oleh `ADMIN_PUSAT` (tanpa registrasi mandiri) menggunakan `users.is_active` dan penetapan `user_outlets.is_outlet_admin = TRUE` (`1` user per outlet). Jangan mengarang atau memilih user otomatis. Catatan: `uq_user_outlets_one_admin_per_outlet` hanya menjamin **maksimal 1** Admin Outlet per outlet; kelengkapan **minimal 1** Admin Outlet serta peringatan saat penonaktifan/penggantian Admin Outlet dikontrol di layer aplikasi. |
| `public.cash_sessions` | Tabel baru (kosong). | Tidak perlu backfill; sesi pertama dibuka melalui aplikasi (`POST /api/v1/cash-sessions/open`). |
| `public.transactions` | Transaksi lama (jika ada) tidak memiliki `cash_session_id`. | Kolom `cash_session_id`, `corrected_from_transaction_id`, `reversal_of_transaction_id`, `correction_reason` dibiarkan `NULL`; `shipping_fee` & `shipping_subsidy` default `0.00`. |
| `public.transaction_audit_logs` | Log lama (jika ada) belum memiliki `outlet_id` & `reason`. | Kolom baru dibiarkan `NULL` untuk histori lama (atau `outlet_id` dapat di-backfill dari `transactions.outlet_id` hanya bila dibutuhkan, tanpa mengubah `old_values`/`new_values` dan tetap menghormati `trg_protect_audit_logs`). |
| `public.sales_channels` | Sudah memiliki `OFFLINE`, `WHATSAPP`, `GOFOOD`, `GRABFOOD`. | `WHERE NOT EXISTS (SELECT 1 FROM public.sales_channels WHERE code = 'SHOPEEFOOD')` mencegah duplikasi. |

---

## 8. Rollback & Recovery Plan

- **Prasyarat Sebelum Eksekusi:** Wajib ambil snapshot/backup database (`pg_dump` / Supabase PITR) sebelum menjalankan `004`–`008`.
- **Safe Rollback (Hanya jika belum ada data operasional baru yang memakai fitur Phase 6):**
  - `008`: `DELETE FROM public.sales_channels WHERE code = 'SHOPEEFOOD'` (hanya jika belum direferensikan `transactions` atau `product_prices`) + hapus baris `schema_migrations`.
  - `007` → `006` → `005` → `004`: hapus objek dalam urutan terbalik (`DROP TABLE transaction_correction_requests`, `DROP COLUMN` baru, `DROP TABLE cash_sessions`, `DROP INDEX`, `DROP COLUMN is_outlet_admin`).
- **Jika Data Operasional Baru Sudah Tercipta:** **DILARANG** melakukan `DROP TABLE`/`DROP COLUMN` destruktif karena akan menghilangkan histori koreksi, sesi kas, dan audit trail. Gunakan strategi **forward-fix** (migration perbaikan berikutnya).

---

## 9. Migration Test Plan (Isolated Test DB / Non-Production)

Dilarang menjalankan uji coba pada Supabase production. Gunakan database PostgreSQL 17 lokal/staging terisolasi yang dimuat dari `database/exports/kiyaku_db.sql`:
1. **Fresh & Existing Schema Migration:** Jalankan `004`–`008` berurutan, lalu jalankan ulang sekali lagi untuk memastikan **idempotency** (`0` error).
2. **Constraint `004`:** Uji insert 2 user `is_outlet_admin = TRUE` pada `outlet_id` yang sama → wajib gagal (`23505 unique_violation`); uji 1 user menjadi `is_outlet_admin = TRUE` pada 2 outlet berbeda → wajib berhasil.
3. **Constraint & Concurrency `005`:** Uji 2 insert `status = 'OPEN'` bersamaan pada `outlet_id` sama → hanya 1 berhasil; uji `status = 'CLOSED'` tanpa `closed_by`/`actual_cash` → wajib gagal `cash_sessions_close_consistency`.
4. **Constraint `006`:** Uji `shipping_fee = -1` atau `shipping_subsidy = -1` → wajib gagal `CHECK`; uji `INSERT` transaksi `SALE` dengan `cash_session_id` valid + `shipping_fee = 0` → trigger `validate_transaction_completion()` tetap lulus.
5. **Constraint `007`:** Uji pengajuan 2 koreksi `PENDING` pada `original_transaction_id` sama → wajib gagal `uq_tx_corr_req_one_pending_per_tx`; uji `APPROVED` tanpa `reviewed_by` → wajib gagal `tx_corr_req_review_consistency`.
6. **Idempotency `008`:** Jalankan `008` dua kali → `SELECT COUNT(*) FROM sales_channels WHERE code = 'SHOPEEFOOD'` tetap `1`.
7. **Rollback Check:** Uji rollback terbalik pada DB uji kosong dan pastikan 23 tabel awal + view + trigger tetap utuh.

---

## 10. Production Deployment Checklist

- [ ] Backup / snapshot Supabase terverifikasi sebelum deployment.
- [ ] Seluruh draft `004`–`008` lulus pada database test terisolasi.
- [ ] Penanggung jawab awal setiap outlet (`user_outlets.is_outlet_admin`) sudah disiapkan secara manual oleh pemilik sistem.
- [ ] Eksekusi dilakukan dengan **akun migrasi khusus berhak DDL** (bukan `kiyaku_readonly` yang hanya read-only, dan dipisahkan dari akun runtime aplikasi non-superuser `SELECT/INSERT/UPDATE` terkendali) pada maintenance window.
- [ ] Jalankan query validasi pada akhir setiap file `004`–`008` dan verifikasi `public.schema_migrations`.

---

## 11. Remaining Risks

- **Perlakuan Akuntansi `shipping_subsidy` (`NEEDS TECHNICAL VALIDATION`):** Jika subsidi ongkir WhatsApp dibayarkan keluar dari kas/rekening internal outlet ke kurir, mekanisme apakah pencatatannya membentuk transaksi `EXPENSE` terpisah (`INTERNAL`/`EXTERNAL`) masih memerlukan validasi teknis akuntansi sebelum implementasi kode `notes`/`transactions`.
- **Backfill PIC Outlet:** Sampai data `users` dan `user_outlets` diisi dan `is_outlet_admin = TRUE` ditetapkan untuk setiap outlet, tidak ada `KASIR` yang dapat membatalkan `DRAFT` atau mengajukan koreksi `COMPLETED`.

---

## 12. Approval Checklist

- [ ] Desain `004_outlet_responsibility.sql` disetujui.
- [ ] Desain `005_cash_sessions.sql` disetujui.
- [ ] Desain `006_transaction_extensions.sql` disetujui.
- [ ] Desain `007_correction_workflow_and_audit.sql` disetujui.
- [ ] Desain `008_sales_channel_shopeefood.sql` disetujui.
- [ ] Keputusan akuntansi `shipping_subsidy` tervalidasi sebelum implementasi Phase 6B.
