# Dokumentasi Pengujian Database (`kiyaku_db`)

Dokumen ini mencatat temuan terkait pengujian berdasarkan isi aktual file [`kiyaku_db.sql`](../exports/kiyaku_db.sql) serta status verifikasi saat pengorganisasian repository ini.

---

## 1. Temuan dari File Sumber (`kiyaku_db.sql`)

- File [`kiyaku_db.sql`](../exports/kiyaku_db.sql) merupakan hasil `pg_dump` versi `17.11` (skema dan data master), sehingga **tidak memuat skrip pengujian SQL (`SELECT`, blok `DO $$ ... $$`, atau hasil output test run)** di dalamnya.
- Walaupun tabel transaksional dan operasional berada dalam keadaan kosong (`\.`), nilai fungsi `pg_catalog.setval(...)` di dalam file dump mencatat angka sequence dari penggunaan/pengujian sebelumnya sebelum data uji dibersihkan, antara lain:
  - `users_id_seq` = `4`, `categories_id_seq` = `1`, `ingredients_id_seq` = `10`, `products_id_seq` = `5`
  - `product_recipes_id_seq` = `5`, `product_recipe_details_id_seq` = `8`, `product_custom_components_id_seq` = `4`
  - `transactions_id_seq` = `15`, `transaction_details_id_seq` = `8`, `transaction_custom_details_id_seq` = `8`
  - `payments_id_seq` = `5`, `account_transactions_id_seq` = `15`, `transaction_audit_logs_id_seq` = `19`

---

## 2. Status Eksekusi Uji Saat Ini

- Pada tahap pengorganisasian dokumen dan struktur folder database ini, **tidak ada skrip SQL yang dijalankan ke instance PostgreSQL aktif**.
- Oleh karena itu, dokumen ini **tidak mengklaim** skenario pengujian fungsional telah dijalankan ulang di server database pada sesi ini.

---

## 3. Daftar Skenario Uji yang Perlu Diverifikasi saat Integrasi Backend

Berdasarkan aturan trigger dan constraint aktual pada `kiyaku_db.sql`, skenario pengujian database yang direkomendasikan saat environment PostgreSQL 17 & backend siap antara lain:

1. **Alur Transaksi `SALE` Produk `FIXED`:**
   - Pembuatan transaksi `DRAFT`, insert `transaction_details` (verifikasi `base_hpp_snapshot` & `hpp_snapshot` terisi otomatis oleh `trg_set_transaction_detail_base_hpp`), insert `payments` (1 record = `gross_amount`), insert `account_transactions` (`IN = net_amount`), lalu update `status = 'COMPLETED'`.
   - Pengujian penolakan jika produk `FIXED` belum memiliki resep aktif tepat `1`, atau disisipi `transaction_custom_details`.
2. **Alur Transaksi `SALE` Produk `CUSTOM`:**
   - Insert `transaction_details` (`base_hpp_snapshot` bernilai `0` atau nilai resep dasar), insert `transaction_custom_details` (verifikasi snapshot nama/unit/biaya + kalkulasi `subtotal_hpp` dan pembaruan `hpp_snapshot` oleh `trg_recalculate_custom_hpp`), lalu finalisasi ke `COMPLETED`.
3. **Proteksi Imutabilitas Transaksi & Audit Log:**
   - Verifikasi kegagalan `UPDATE`/`DELETE` pada transaksi `COMPLETED`/`CANCELLED` (`trg_protect_final_transaction`), mutasi anak transaksi setelah `COMPLETED` (`trg_protect_transaction_children` & `trg_protect_custom_transaction_detail`), serta `UPDATE`/`DELETE` pada `transaction_audit_logs` (`trg_protect_audit_logs`).
4. **Pengeluaran Internal vs Eksternal & Transfer Akun:**
   - Verifikasi `EXPENSE` `INTERNAL` wajib mengurangi saldo akun via `account_transactions` (`OUT`), `EXPENSE` `EXTERNAL` wajib `source_account_id IS NULL` dan tanpa ledger, serta `ACCOUNT_TRANSFER` wajib punya pasangan `OUT` + `IN` yang seimbang dan akun berbeda.
5. **View `v_account_balances`:**
   - Verifikasi saldo hanya menghitung transaksi `COMPLETED` dengan `transaction_date >= opening_balance_date`.
6. **Sinkronisasi Kebutuhan Diskon 100% (`Rp0`):**
   - Verifikasi kebijakan bisnis transaksi diskon 100% terhadap rule aktual `gross_amount > 0` pada `validate_transaction_completion()` dan `payments_amount_check (amount > 0)`.

---

**Lihat dokumentasi terkait:** [`schema.md`](./schema.md) · [`functions-triggers.md`](./functions-triggers.md) · [`views-indexes.md`](./views-indexes.md) · [`seeds.md`](./seeds.md) · [`database/README.md`](../README.md)
