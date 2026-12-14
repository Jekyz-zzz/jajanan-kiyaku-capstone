# Phase 5.10 — Deep SQL & Financial Integrity Audit

- **Repository:** `C:\ASAH 2026\kiyaku`
- **Branch:** `integrate/backend`
- **Sumber Acuan:** `database/exports/kiyaku_db.sql`, `database/migrations/004`–`008`, `docs/Backend_Integration_Blueprint.md`, `docs/Phase_6_Database_Migration_Plan.md`, `docs/Phase_5.9_Readiness_Review.md`

---

## 1. Executive Summary

Audit mendalam terhadap schema resmi `kiyaku_db.sql` (23 tabel, `v_account_balances`, 13 fungsi/trigger) dan draft migration `004`–`008` mengonfirmasi bahwa:
- **Full Reversal + Replacement** dapat berjalan penuh di atas trigger resmi `validate_transaction_completion()` dan `fn_protect_final_transaction()` dengan memanfaatkan jenis transaksi resmi **`BALANCE_ADJUSTMENT`** (tanpa menambah `transaction_type` baru dan tanpa melemahkan trigger).
- Ditemukan **2 celah integritas** pada draft migration awal (`006` belum memiliki unique constraint pencegah double-replacement pada `corrected_from_transaction_id`, dan `007` mewajibkan `reversal_transaction_id NOT NULL` pada status `EXECUTED` yang seharusnya memblokir koreksi `EXPENSE EXTERNAL`). Keduanya telah diperbaiki pada draft `006` dan `007`.
- **Eksekusi Phase 6** tetap **BLOCKED** terhadap Supabase production hingga uji coba pada database test terisolasi, backup, akun migrasi DDL, dan persetujuan eksplisit pengguna tersedia.

---

## 2. Audit Admin Outlet Concurrency

### 2.1 Validitas Urutan Kunci `outlets → user_outlets → cash_sessions`
Urutan penguncian di PostgreSQL **valid dan bebas deadlock** selama seluruh operasi operasional & manajemen PIC menggunakan urutan penguncian tabel induk ke anak yang seragam:
1. `SELECT id FROM public.outlets WHERE id = $outletId FOR SHARE` *(atau `FOR UPDATE` saat ubah master outlet)*
2. `SELECT ... FROM public.user_outlets uo JOIN public.users u ON u.id = uo.user_id JOIN public.roles r ON r.id = u.role_id WHERE uo.outlet_id = $outletId AND uo.is_outlet_admin = TRUE AND u.is_active = TRUE AND r.code = 'KASIR' FOR UPDATE OF uo, u`
3. `INSERT INTO public.cash_sessions ...` *(dilindungi partial unique index `uq_cash_sessions_one_open_per_outlet`)*

### 2.2 Skenario Konkurensi & Hasil yang Diharapkan
1. **Dua request menetapkan `is_outlet_admin = TRUE` pada outlet yang sama:** Request 1 berhasil; Request 2 tertahan di lock lalu gagal pada `uq_user_outlets_one_admin_per_outlet` (`23505` → `409 Conflict`).
2. **Penggantian Admin Outlet:** Dilakukan dalam 1 DB transaction (`BEGIN` → kunci `outlets` → cabut `is_outlet_admin = FALSE` pada PIC lama → set `is_outlet_admin = TRUE` pada PIC baru yang `is_active = TRUE` → `COMMIT`). Jika langkah ke-2 gagal, `ROLLBACK` menjaga PIC lama tetap aktif.
3. **Penonaktifan user / hapus assignment Admin Outlet bersamaan dengan `POST /api/v1/cash-sessions/open`:** Karena keduanya mengunci baris `outlets` lalu `user_outlets`/`users` dalam urutan sama, jika penonaktifan commit lebih dulu, `cash-sessions/open` membaca kondisi terbaru dan menolak dengan `409 OUTLET_ADMIN_NOT_READY`; jika `cash-sessions/open` commit lebih dulu, penonaktifan ditolak aplikasi bila akan meninggalkan outlet tanpa Admin Outlet aktif.
4. **Dua request `POST /api/v1/cash-sessions/open` bersamaan pada outlet yang sama:** Partial unique index `uq_cash_sessions_one_open_per_outlet (outlet_id) WHERE status = 'OPEN'` menjamin hanya 1 transaksi berhasil dan yang kedua gagal `23505` (`409 Conflict`).

---

## 3. Audit Full Reversal + Replacement (Prioritas Tertinggi)

Berdasarkan pemeriksaan langsung [`kiyaku_db.sql`](file:///c:/ASAH%202026/kiyaku/database/exports/kiyaku_db.sql#L833-L878) (`validate_transaction_completion()`) dan [`fn_validate_transaction_hpp()`](file:///c:/ASAH%202026/kiyaku/database/exports/kiyaku_db.sql#L542-L562):

1. **Bagaimana `SALE` `COMPLETED` dibalik?**
   Membuat transaksi baru `tt.code = 'BALANCE_ADJUSTMENT'` (`DRAFT` → `COMPLETED`) dengan `source_account_id = original_payment.account_id`, `destination_account_id = NULL`, `gross_amount = original.net_amount`, `reversal_of_transaction_id = original.id`, serta `account_transactions (movement_type = 'OUT', amount = original.net_amount)`. Validasi trigger baris 857–870 menerima pola ini 100%.
2. **Bagaimana `EXPENSE` `COMPLETED` dibalik?**
   - **`EXPENSE INTERNAL`:** Membuat transaksi `BALANCE_ADJUSTMENT` (`DRAFT` → `COMPLETED`) dengan `destination_account_id = original.source_account_id`, `source_account_id = NULL`, `gross_amount = original.gross_amount`, `reversal_of_transaction_id = original.id`, serta `account_transactions (movement_type = 'IN', amount = original.gross_amount)`. Validasi trigger baris 841–854 menerima pola ini 100%.
   - **`EXPENSE EXTERNAL`:** Karena `source_account_id IS NULL` dan tidak ada `account_transactions`, **tidak dibuat** transaksi `BALANCE_ADJUSTMENT` (`validate_transaction_completion()` melarang `BALANCE_ADJUSTMENT` tanpa akun dan tanpa nominal > 0); cukup membuat replacement `EXPENSE EXTERNAL` baru dengan `corrected_from_transaction_id = original.id` (`reversal_transaction_id = NULL`).
3. **Apakah tersedia `transaction_type` untuk reversal & perlu ditambah?**
   Tersedia **`BALANCE_ADJUSTMENT`** (id `8`, `transaction_group = 'ADJUSTMENT'`). **Tidak perlu menambah `transaction_type` baru** (justru menambah kode baru seperti `'REVERSAL'` akan ditolak oleh `ELSE RAISE EXCEPTION` pada baris 876–878 `validate_transaction_completion()`).
4. **Bagaimana `payments` awal ditangani?**
   `payments` awal tetap utuh (`trg_protect_payments` melarang ubah/hapus pada transaksi non-`DRAFT`). Replacement `SALE` memiliki baris `payments` baru dengan `amount = replacement.gross_amount`.
5. **Bagaimana `account_transactions` awal dibalik tanpa mengubah histori?**
   Histori lama tetap utuh; transaksi `BALANCE_ADJUSTMENT` mencatat baris `account_transactions` berlawanan (`OUT` untuk membalik `SALE`, `IN` untuk membalik `EXPENSE INTERNAL`) sehingga `v_account_balances` otomatis kembali ke saldo sebelum transaksi salah sebelum ditambah efek replacement.
6. **Bagaimana replacement dibuat dan diselesaikan?**
   Dibuat sebagai `DRAFT` baru (`corrected_from_transaction_id = original.id`, `correction_reason = reason`), diisi `transaction_details` (+ `payments` jika `SALE`) dan `account_transactions` baru, lalu `UPDATE status = 'COMPLETED'` memicu `validate_transaction_completion()` dan `fn_validate_transaction_hpp()`.
7. **Bagaimana menjamin atomik & mencegah eksekusi dua kali?**
   Seluruh proses (lock request `PENDING` `FOR UPDATE` + lock original tx `FOR UPDATE` → reversal → replacement → update request `EXECUTED` → insert `transaction_audit_logs`) dijalankan dalam 1 blok `BEGIN ... COMMIT`. Pencegahan eksekusi dua kali dijamin oleh `uq_tx_corr_req_one_pending_per_tx` (`007`) + `uq_transactions_one_replacement_per_original` (`006`) + pengecekan `status = 'APPROVED'`/`'PENDING'` dengan `FOR UPDATE`.
8. **Bagaimana relasi keempatnya dijaga?**
   `transaction_correction_requests` menyimpan `original_transaction_id`, `reversal_transaction_id`, dan `replacement_transaction_id`; `transactions` menyimpan `reversal_of_transaction_id` dan `corrected_from_transaction_id`.
9. **Bagaimana laporan memperlakukan ketiga transaksi?**
   - **Laporan Penjualan (`SALE`) / Pengeluaran (`EXPENSE`):** Wajib mengecualikan transaksi yang sudah digantikan (`AND NOT EXISTS (SELECT 1 FROM public.transactions rep WHERE rep.corrected_from_transaction_id = t.id)`) dan mengecualikan `BALANCE_ADJUSTMENT` (`tt.code = 'SALE'`/`'EXPENSE'`), sehingga hanya nilai nota replacement yang dihitung dan **tidak terjadi double counting**.
   - **Saldo Akun (`v_account_balances`):** Otomatis akurat karena penjumlahan `original (+net) + reversal (-net) + replacement (+new_net)` menghasilkan saldo bersih yang tepat.

---

## 4. Audit Ledger & Laporan Keuangan
- `v_account_balances` hanya menjumlahkan `account_transactions` dari `transactions.status = 'COMPLETED'`.
- `DRAFT` dan `CANCELLED` tidak pernah menghasilkan `account_transactions` (`fn_protect_transaction_children()` hanya mengizinkan child saat `DRAFT`, dan `DRAFT → CANCELLED` ditolak oleh `fn_protect_final_transaction()` bila masih ada `payments`/`account_transactions`).
- `ACCOUNT_TRANSFER`, `SAVING`, `INVESTMENT`, `INITIAL_CAPITAL`, `ADDITIONAL_CAPITAL`, dan `BALANCE_ADJUSTMENT` dikecualikan dari omzet penjualan dan biaya operasional.

---

## 5. Audit Shipping & Settlement (5 Skenario Simulasi)

| Skenario | `shipping_fee` | `shipping_subsidy` | `gross_amount` | `platform_fee` | `net_amount` & `ledger IN` | `EXPENSE` | Dampak Laporan & Validasi |
|---|---|---|---|---|---|---|---|
| 1. Pelanggan bayar ongkir penuh (`8.000`, produk `30.000`) | `8.000` | `0` | `38.000` | `0` | `38.000` | Hanya jika kas outlet keluar ke kurir (`8.000` `INTERNAL`) | `product_revenue = 30.000`; `shipping_fee = 8.000` terpisah |
| 2. Pelanggan bayar sebagian (`5.000`), penjual subsidi (`5.000`) | `5.000` | `5.000` | `35.000` | `0` | `35.000` | Jika kas outlet bayar kurir `10.000`: catat `10.000` (`INTERNAL`) | `shipping_subsidy` pada `SALE` tidak otomatis memotong saldo |
| 3. Penjual bayar subsidi penuh dari kas outlet (`10.000`) | `0` | `10.000` | `30.000` | `0` | `30.000` | Ya: `10.000` (`EXPENSE INTERNAL`) | `NEEDS TECHNICAL VALIDATION` agar laporan laba tidak mengurangi `shipping_subsidy` + `EXPENSE` kurir dua kali |
| 4. Subsidi dipotong settlement pihak ketiga (`7.600` dari `38.000`) | `0` | `0` *(marketplace)* / `NEEDS TECHNICAL VALIDATION` *(WA)* | `38.000` | `7.600` | `30.400` | Tidak | Trigger `SALE` menyamakan potongan settlement dengan `platform_fee`; membedakan potongan subsidi settlement WA membutuhkan `NEEDS TECHNICAL VALIDATION` |
| 5. Pelanggan bayar ongkir langsung ke kurir | `0` | `0` | `30.000` | `0` | `30.000` | Tidak | Uang ongkir tidak melewati kas outlet |

---

## 6. Audit Cash Session
- `uq_cash_sessions_one_open_per_outlet` menjamin maksimal 1 sesi `OPEN` per outlet; `transactions_cash_session_outlet_fkey` menjamin `transactions.outlet_id = cash_sessions.outlet_id`.
- Perhitungan penutupan: hanya `transactions.status = 'COMPLETED'` dengan `cash_session_id = session.id` JOIN `account_transactions` (`IN`/`OUT`). Karena `SALE` QRIS mencatat `account_transactions (IN)` sebesar `net_amount = gross_amount - platform_fee`, biaya admin QRIS **tidak pernah dikurangkan dua kali**.
- Jika masih ada nota `DRAFT` saat penutupan sesi: `DRAFT` tidak masuk realisasi `system_cash`/`system_qris`, tetapi dikembalikan dalam `warnings.unpaidNotes` (dan penutupan sesi tidak merusak histori `DRAFT` maupun `COMPLETED`).

---

## 7. Audit Migration `004`–`008`

| File | Syntax & PG17 | Dependency | Constraint & Partial Index | Idempotency & `BEGIN/COMMIT` | Masalah & Perbaikan |
|---|---|---|---|---|---|
| `004_outlet_responsibility.sql` | Valid | Independen | `uq_user_outlets_one_admin_per_outlet` | `IF NOT EXISTS` + `schema_migrations` | Aman; butuh backfill manual PIC outlet |
| `005_cash_sessions.sql` | Valid | `outlets`, `users` | `uq_cash_sessions_one_open_per_outlet`, `uq_cash_sessions_id_outlet`, `cash_sessions_close_consistency` | `IF NOT EXISTS` + `schema_migrations` | **Diperbaiki:** tambah `uq_cash_sessions_id_outlet` |
| `006_transaction_extensions.sql` | Valid | `005` | `transactions_cash_session_outlet_fkey`, `uq_transactions_one_replacement_per_original`, `CHECK >= 0` | `DO $$ IF NOT EXISTS` + `schema_migrations` | **Diperbaiki:** tambah composite FK & unique partial index anti double-replacement |
| `007_correction_workflow_and_audit.sql` | Valid | `006` | `uq_tx_corr_req_one_pending_per_tx`, `tx_corr_req_review_consistency`, `tx_corr_req_execution_consistency` | `IF NOT EXISTS` + `schema_migrations` | **Diperbaiki:** `reversal_transaction_id` dibolehkan `NULL` saat `EXECUTED` untuk `EXPENSE EXTERNAL` |
| `008_sales_channel_shopeefood.sql` | Valid | `sales_channels` | Unik `code` | `WHERE NOT EXISTS` + `schema_migrations` | Aman |

*(Catatan lingkungan uji: `C:\Program Files\PostgreSQL\17\bin\psql.exe` terdeteksi tersedia di host Windows, namun tidak dijalankan karena belum ada konfirmasi target database test lokal yang terisolasi dan Supabase production dilarang digunakan.)*

---

## 8. Skenario Pengujian (Untuk Database Test Terisolasi)
1. Eksekusi `004`–`008` pada schema/DB test hasil dump `kiyaku_db.sql`, lalu jalankan ulang untuk menguji idempotency.
2. Uji insert 2 `is_outlet_admin = TRUE` pada outlet sama (`23505`), lalu 1 user menjadi `is_outlet_admin = TRUE` di 2 outlet berbeda (sukses).
3. Uji `transactions_cash_session_outlet_fkey`: insert `transactions` dengan `outlet_id = 1` dan `cash_session_id` milik `outlet_id = 2` → wajib gagal (`23503 foreign_key_violation`).
4. Uji Full Reversal + Replacement untuk `SALE` (`BALANCE_ADJUSTMENT OUT` + `SALE` baru), `EXPENSE INTERNAL` (`BALANCE_ADJUSTMENT IN` + `EXPENSE` baru), dan `EXPENSE EXTERNAL` (`reversal_transaction_id = NULL` + `EXPENSE` baru), lalu cek `v_account_balances` dan query laporan anti-double-counting.
5. Uji double-replacement (`corrected_from_transaction_id` sama 2×) → wajib gagal (`23505`).
6. Uji konkurensi buka sesi kas vs penonaktifan PIC dan 2× buka sesi kas bersamaan.

---

## 9. Temuan Kritis & Perbaikan yang Dilakukan
1. **Ditemukan & Diperbaiki (`005` & `006`):** Kemungkinan `transactions.cash_session_id` menunjuk ke `cash_sessions` milik outlet berbeda → diperbaiki dengan `uq_cash_sessions_id_outlet` + `transactions_cash_session_outlet_fkey`.
2. **Ditemukan & Diperbaiki (`006`):** Tidak ada constraint unik pencegah 2 transaksi replacement menunjuk `corrected_from_transaction_id` yang sama → diperbaiki dengan `uq_transactions_one_replacement_per_original`.
3. **Ditemukan & Diperbaiki (`007`):** `tx_corr_req_execution_consistency` mewajibkan `reversal_transaction_id NOT NULL`, yang akan memblokir koreksi `EXPENSE EXTERNAL` → diperbaiki agar `reversal_transaction_id` nullable pada `EXECUTED`.
4. **Ditemukan (`NEEDS TECHNICAL VALIDATION`):** Pencegahan pengurangan ganda antara `transactions.shipping_subsidy` dan `EXPENSE` kurir pada laporan laba, serta pemisahan potongan subsidi settlement WhatsApp dari `platform_fee`.

---

## 10. Readiness Matrix & Daftar Blocker Sebelum Phase 6

| Komponen | Status | Catatan |
|---|---|---|
| Draft SQL `004`–`008` | **READY FOR REVIEW** | Seluruh perbaikan integritas telah diterapkan; belum dieksekusi |
| Mekanisme Full Reversal + Replacement | **READY FOR REVIEW** | Terbukti kompatibel dengan `validate_transaction_completion()` memakai `BALANCE_ADJUSTMENT` |
| Akuntansi `shipping_subsidy` (Kasus 3 & 4) | **NEEDS TECHNICAL VALIDATION** | Perlu kesepakatan rumus laporan laba & settlement WA |
| Pengujian DB Terisolasi | **BLOCKED** | Belum ada database test terisolasi yang ditetapkan untuk eksekusi |
| Eksekusi Production (Supabase) | **BLOCKED** | Menunggu uji DB terisolasi, backup Supabase, akun migrasi DDL, dan persetujuan eksplisit |
