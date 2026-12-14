# Phase 5.9 — Final Business Rule Lock & Phase 6 Readiness Review

- **Repository:** `C:\ASAH 2026\kiyaku`
- **Branch:** `integrate/backend`
- **Acuan:** `database/exports/kiyaku_db.sql`, `docs/Backend_Integration_Blueprint.md`, `docs/Phase_6_Database_Migration_Plan.md`, dan draft `database/migrations/004`–`008`

---

## 1. Keputusan Bisnis Final (Locked)
1. **Admin Outlet & Cash Session Gate:** `POST /api/v1/cash-sessions/open` **wajib memblokir** (`409 Conflict`, `OUTLET_ADMIN_NOT_READY`) jika outlet belum memiliki tepat 1 Admin Outlet aktif (`roles.code = 'KASIR'`, `user_outlets.is_outlet_admin = TRUE`, `users.is_active = TRUE`).
2. **Provisioning Akun:** Seluruh akun dibuat & diaktifkan oleh `ADMIN_PUSAT` melalui `users.is_active` + `user_outlets` (tanpa registrasi mandiri).
3. **WhatsApp Shipping:** `shipping_fee` (ongkir pelanggan) dan `shipping_subsidy` (subsidi penjual) dipisahkan dari harga produk, HPP, dan `platform_fee`.
4. **Koreksi `COMPLETED`:** Approval workflow (`transaction_correction_requests`: PIC outlet mengajukan → `ADMIN_PUSAT` approve/reject) + **Full Reversal + Replacement**, tanpa melemahkan `fn_protect_final_transaction()` dan tanpa membocorkan HPP ke `KASIR`.

---

## 2. Hasil Audit Admin Outlet & Cash Session Gate
- **Kompatibilitas `004` & `005`:** `uq_user_outlets_one_admin_per_outlet` menjamin **maksimal 1** Admin Outlet per outlet. Untuk menjamin **minimal 1** Admin Outlet saat buka kas, `POST /api/v1/cash-sessions/open` wajib mengunci baris dalam transaksi dengan urutan konsisten (`outlets` → `user_outlets` `FOR UPDATE` → `cash_sessions`) agar tidak terjadi race condition atau deadlock dengan perubahan assignment oleh `ADMIN_PUSAT`.
- **Proteksi Penonaktifan:** Penonaktifan user / pencabutan `is_outlet_admin` wajib dicegah atau didahului penggantian Admin Outlet dalam 1 transaksi atomik.

---

## 3. Hasil Audit Shipping & Subsidi Ongkir (5 Skenario)
Berdasarkan `validate_transaction_completion()` di `kiyaku_db.sql` (`payments.amount = gross_amount`, `net_amount = gross_amount - platform_fee`, `account_transactions IN = net_amount`):

| Skenario | `shipping_fee` | `shipping_subsidy` | `gross_amount` | `platform_fee` | `net_amount` & `ledger IN` | `EXPENSE` Terpisah? | Catatan Anti Double-Counting |
|---|---|---|---|---|---|---|---|
| 1. Pelanggan bayar ongkir penuh (`8.000`, produk `30.000`) | `8.000` | `0` | `38.000` | `0` | `38.000` | Hanya jika kas outlet keluar bayar kurir (`8.000` `INTERNAL`) | `product_revenue = gross_amount - shipping_fee` (`30.000`) |
| 2. Pelanggan bayar sebagian (`5.000`), penjual subsidi (`5.000`) dari ongkir `10.000` | `5.000` | `5.000` | `35.000` | `0` | `35.000` | Jika kas outlet keluar bayar kurir: `10.000` (`INTERNAL`) | `shipping_subsidy` di `SALE` tidak membuat `ledger OUT` otomatis |
| 3. Penjual bayar subsidi penuh dari kas outlet (`10.000`) | `0` | `10.000` | `30.000` | `0` | `30.000` | Ya: `10.000` (`EXPENSE INTERNAL`) | Laporan laba tidak boleh kurangkan `shipping_subsidy` + `EXPENSE` ganda (`NEEDS TECHNICAL VALIDATION`) |
| 4. Subsidi dipotong settlement pihak ketiga (`7.600` dari `38.000`) | `0` | `0` *(marketplace)* / `NEEDS TECHNICAL VALIDATION` *(WA)* | `38.000` | `7.600` | `30.400` | Tidak (sudah memotong `net_amount`) | Trigger `SALE` saat ini hanya mengenal `net_amount = gross_amount - platform_fee` |
| 5. Pelanggan bayar ongkir langsung ke kurir (COD kurir) | `0` | `0` | `30.000` | `0` | `30.000` | Tidak | Uang ongkir tidak melewati kas/payment outlet |

---

## 4. Hasil Audit Draft Migration `004`–`008`
- **Kesesuaian Schema & Trigger:** Seluruh nama tabel (`user_outlets`, `outlets`, `users`, `transactions`, `transaction_audit_logs`, `sales_channels`), tipe `BIGINT` identity, `NUMERIC(15,2)`, `BEGIN/COMMIT`, `schema_migrations`, dan idempotency selaras dengan `003_analytics_historical_tables.sql` dan `kiyaku_db.sql`. Trigger `fn_protect_final_transaction()` dan `fn_protect_audit_logs()` tetap utuh.
- **Channel `SHOPEEFOOD` (`008`):** Konsisten dengan kebutuhan marketplace multi-channel dan idempoten (`WHERE NOT EXISTS`).

---

## 5. Daftar Masalah yang Ditemukan dan Perbaikannya
1. **Risiko lintas-outlet `cash_session_id`:** `006` awalnya hanya memakai `REFERENCES cash_sessions(id)` sehingga tidak mencegah `transactions.outlet_id <> cash_sessions.outlet_id`. **Diperbaiki:** Menambah `CONSTRAINT uq_cash_sessions_id_outlet UNIQUE (id, outlet_id)` di `005` dan composite FK `transactions_cash_session_outlet_fkey (cash_session_id, outlet_id) REFERENCES cash_sessions(id, outlet_id)` di `006`.
2. **Konsistensi eksekusi koreksi:** `007` belum mengunci bahwa status `'EXECUTED'` wajib memiliki `executed_at`, `reversal_transaction_id`, dan `replacement_transaction_id`. **Diperbaiki:** Menambah `CONSTRAINT tx_corr_req_execution_consistency` di `007`.

---

## 6. Matriks Readiness Phase 6

| Aspek | Status | Keterangan |
|---|---|---|
| 1. Struktur migration `004`–`008` | **READY FOR REVIEW** | Idempoten, `BEGIN/COMMIT`, composite FK lintas-outlet sudah diperbaiki |
| 2. Aturan bisnis inti (PIC, Cash Session, Koreksi, WA Shipping) | **READY FOR REVIEW** | Seluruh keputusan utama sudah dikunci di blueprint |
| 3. Perlakuan akuntansi `shipping_subsidy` pada laporan laba / settlement WA | **NEEDS TECHNICAL VALIDATION** | Perlu konfirmasi final agar tidak terjadi pengurangan ganda dengan `EXPENSE` |
| 4. Mekanisme backup & recovery | **READY FOR REVIEW** | Prasyarat snapshot + strategi rollback vs forward-fix terdokumentasi |
| 5. Hak akses DB untuk migration | **BLOCKED (Menunggu Akun Migrasi)** | `backend/.env` memakai `kiyaku_readonly` (read-only); perlu pemisahan 3 akun (`kiyaku_readonly`, `kiyaku_runtime` DML minimum, dan akun migrasi DDL khusus) |
| 6. Kesiapan backend untuk implementasi pasca-migration | **READY FOR REVIEW** | Kontrak, urutan fase 6.1–6.4, dan locking rules sudah lengkap |
| 7. Kesiapan deployment production | **BLOCKED (Menunggu Persetujuan & Uji DB Terisolasi)** | Wajib uji `004`–`008` di DB test terisolasi + persetujuan eksplisit sebelum eksekusi |

---

## 7. Risiko Tersisa
- Akun `kiyaku_readonly` tidak boleh dan tidak bisa dipakai untuk eksekusi DDL; diperlukan pemisahan akun runtime vs akun migrasi.
- RLS nonaktif di DB sehingga isolasi `outlet_id` tetap bergantung pada query repository backend.
- Laporan laba perlu menghindari pengurangan ganda antara `transactions.shipping_subsidy` dan `EXPENSE` kurir.

---

## 8. Rekomendasi Urutan Pekerjaan Selanjutnya
1. Review & setujui draft `004`–`008` serta validasi final akuntansi `shipping_subsidy`.
2. Uji `004`–`008` + skenario konkurensi pada database PostgreSQL 17 terisolasi (bukan Supabase production).
3. Ambil backup/snapshot Supabase, lalu eksekusi `004`–`008` dengan akun migrasi khusus.
4. Siapkan akun runtime backend (`SELECT/INSERT/UPDATE` terkendali tanpa `DELETE` transaksi/audit dan tanpa DDL).
5. Mulai implementasi kode **Phase 6.1** (`user_outlets` PIC + `cash-sessions`).

---

## 9. Daftar Persetujuan yang Masih Dibutuhkan Sebelum Migration Dieksekusi
- [ ] Persetujuan eksplisit eksekusi `004_outlet_responsibility.sql` s.d. `008_sales_channel_shopeefood.sql`.
- [ ] Konfirmasi backup/snapshot Supabase sebelum eksekusi.
- [ ] Konfirmasi uji coba di database test terisolasi.
- [ ] Validasi teknis final perlakuan laporan laba untuk `shipping_subsidy` vs `EXPENSE`.
