# Production Migration Runbook

**Target Production Ref:** `ewkbkekynityjhgsjubr`  
**Status Eksekusi Saat Ini:** **BELUM DIEKSEKUSI** (Dokumen persiapan saja — dilarang dijalankan di Phase 5.22).

---

## 1. Pre-Migration Checklist & Backup

1. Konfirmasi maintenance window dan persetujuan eksplisit pemilik sistem.
2. Buat backup pre-release production menggunakan akun migration (`postgres` / dashboard Supabase):
   - Snapshot/automated backup Supabase terverifikasi.
   - `pg_dump --schema=public --no-owner --no-privileges` ke file backup lokal terenkripsi.
3. Verifikasi `current_database()` dan project ref (`ewkbkekynityjhgsjubr`) sebelum menjalankan SQL apa pun.

---

## 2. Migration Manifest & Urutan Eksekusi

| Urutan | File Migration | Tujuan | Status di Production |
|---|---|---|---|
| Baseline | `database/exports/kiyaku_db.sql` | 23 tabel + `v_account_balances` | Sudah ada |
| 003 | `003_analytics_historical_tables.sql` | 3 tabel analitik historis | Sudah ada |
| 004 | `004_outlet_responsibility.sql` | `user_outlets.is_outlet_admin` + partial unique index | **Pending** |
| 005 | `005_cash_sessions.sql` | Tabel `cash_sessions` + gate Admin Outlet aktif | **Pending** |
| 006 | `006_transaction_extensions.sql` | `cash_session_id`, reversal/replacement links, `shipping_fee` | **Pending** |
| 007 | `007_correction_workflow_and_audit.sql` | `transaction_correction_requests` & `transaction_audit_logs` | **Pending** |
| 008 | `008_sales_channel_shopeefood.sql` | Channel `SHOPEEFOOD` | **Pending** |
| 009 | `009_hpp_overhead_snapshots.sql` | Batch overhead di `product_recipes` & `final_hpp_snapshot` | **Pending** |

> [!NOTE]
> Role runtime `kiyaku_app` **tidak memiliki hak DDL** dan tidak dapat menjalankan migration. Migration wajib dijalankan menggunakan akun `postgres` (DDL owner), lalu dilanjutkan skrip pembuatan role `kiyaku_app` dan `REVOKE` privilege `anon`/`authenticated`/`PUBLIC`.

---

## 3. Post-Migration & Financial Verification

1. Verifikasi `SELECT filename, applied_at FROM public.schema_migrations ORDER BY filename;` mencatat `003`–`009`.
2. Verifikasi jumlah objek: `28` tabel `public`, `1` view (`v_account_balances`), dan seluruh trigger HPP/proteksi transaksi aktif.
3. Jalankan SQL hardening H1/H2:
   - `REVOKE ALL` dari `anon`, `authenticated`, `PUBLIC` (termasuk `ALTER DEFAULT PRIVILEGES`).
   - Buat role `kiyaku_app` (`LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS`) dan berikan grant CRUD + `USAGE` sequence + `EXECUTE` function.
4. Verifikasi `SELECT SUM(current_balance) FROM public.v_account_balances` konsisten dengan kondisi pra-migrasi.

---

## 4. Rollback / Forward-Fix

- Migrations `004`–`009` bersifat additive. Bila terjadi error saat eksekusi, setiap file dibungkus `BEGIN; ... COMMIT;` sehingga gagal atomik.
- Jika ditemukan defect logika pasca-rilis, utamakan **forward-fix migration** (bukan `DROP COLUMN` destruktif) atau restore backup pre-release bila terjadi kerusakan struktural.
