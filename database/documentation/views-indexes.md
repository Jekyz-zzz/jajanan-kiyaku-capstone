# Dokumentasi View & Index (`kiyaku_db`)

Berdasarkan file export [`kiyaku_db.sql`](../exports/kiyaku_db.sql), database memiliki **1 view (`v_account_balances`)** dan **18 index eksplisit (`CREATE INDEX`)** bertipe `btree`, di samping index unik otomatis dari `23` `PRIMARY KEY` dan `21` `UNIQUE CONSTRAINT`.

---

## Daftar Isi

- [Bagian 1: View (`v_account_balances`)](#bagian-1-view-v_account_balances)
- [Bagian 2: Index Eksplisit (`CREATE INDEX` — 18 Index)](#bagian-2-index-eksplisit-create-index--18-index)
- [Bagian 3: Index Pendukung Constraint Unik](#bagian-3-index-pendukung-constraint-unik)

---

## Bagian 1: View (`v_account_balances`)

### `public.v_account_balances`

- **Tabel Sumber:**
  - `public.accounts a` (tabel utama, di-*LEFT JOIN*)
  - `public.account_transactions at` (`at.account_id = a.id`)
  - `public.transactions t` (`t.id = at.transaction_id`)

- **Kolom Hasil:**

| Kolom Hasil | Sumber / Perhitungan | Keterangan |
| :--- | :--- | :--- |
| `account_id` | `a.id` | ID akun keuangan |
| `account_code` | `a.code` | Kode akun (`CASH`, `BANK`, `QRIS`, dll.) |
| `account_name` | `a.name` | Nama akun (`Kas Tunai`, `Rekening Bank`, `Saldo QRIS`) |
| `account_type` | `a.account_type` | Tipe akun (`CASH`, `BANK`, `QRIS`, `OTHER`) |
| `current_balance` | `a.opening_balance + COALESCE(SUM(CASE ... END), 0)` | Saldo terkini akun berdasarkan saldo awal ditambah mutasi transaksi valid |

- **Logika Query Aktual:**
  ```sql
  SELECT
      a.id AS account_id,
      a.code AS account_code,
      a.name AS account_name,
      a.account_type,
      (
          a.opening_balance + COALESCE(SUM(
              CASE
                  WHEN t.status = 'COMPLETED'
                   AND t.transaction_date >= a.opening_balance_date
                   AND at.movement_type = 'IN' THEN at.amount
                  WHEN t.status = 'COMPLETED'
                   AND t.transaction_date >= a.opening_balance_date
                   AND at.movement_type = 'OUT' THEN -at.amount
                  ELSE 0::numeric
              END
          ), 0::numeric)
      ) AS current_balance
  FROM public.accounts a
  LEFT JOIN public.account_transactions at ON at.account_id = a.id
  LEFT JOIN public.transactions t ON t.id = at.transaction_id
  GROUP BY a.id, a.code, a.name, a.account_type, a.opening_balance, a.opening_balance_date;
  ```
  - **Aturan penting dalam perhitungan saldo:**
    1. Hanya mutasi dari transaksi berstatus `COMPLETED` yang dihitung (transaksi `DRAFT` maupun `CANCELLED` diabaikan).
    2. Hanya mutasi dengan `t.transaction_date >= a.opening_balance_date` yang ikut menambah/mengurangi `opening_balance`, sehingga histori sebelum tanggal penetapan saldo awal tidak terhitung ganda.
    3. Pengeluaran bertipe `funding_source = 'EXTERNAL'` tidak memiliki entri di `account_transactions`, sehingga tidak pernah mengurangi `current_balance` akun internal.

- **Tujuan Penggunaan:**
  - Sumber kebenaran (*single source of truth*) saldo akun real-time untuk halaman Keuangan, Ringkasan Kas/Bank/QRIS Dashboard, dan pemeriksaan kecukupan dana pada backend.

---

## Bagian 2: Index Eksplisit (`CREATE INDEX` — 18 Index)

| No | Nama Index | Tabel | Kolom Di-index | Jenis | Tujuan & Manfaat |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `idx_users_role` | `users` | `role_id` | `btree` | Mempercepat lookup/join user berdasarkan role (`roles`) |
| 2 | `idx_user_outlets_user` | `user_outlets` | `user_id` | `btree` | Mempercepat pencarian daftar outlet yang ditugaskan ke user |
| 3 | `idx_user_outlets_outlet` | `user_outlets` | `outlet_id` | `btree` | Mempercepat pencarian user per outlet |
| 4 | `idx_products_category` | `products` | `category_id` | `btree` | Mempercepat filter/join produk berdasarkan kategori |
| 5 | `idx_product_prices_product` | `product_prices` | `product_id` | `btree` | Mempercepat pengambilan daftar harga lintas kanal per produk |
| 6 | `idx_product_recipes_product` | `product_recipes` | `product_id` | `btree` | Mempercepat pencarian resep aktif produk (dipakai juga oleh trigger HPP) |
| 7 | `idx_recipe_details_recipe` | `product_recipe_details` | `recipe_id` | `btree` | Mempercepat agregasi rincian bahan ketika menghitung HPP resep |
| 8 | `idx_custom_components_product` | `product_custom_components` | `product_id` | `btree` | Mempercepat lookup komponen custom per produk |
| 9 | `idx_transactions_type` | `transactions` | `transaction_type_id` | `btree` | Mempercepat filter transaksi berdasarkan jenis (`SALE`, `EXPENSE`, dll.) |
| 10 | `idx_transactions_date` | `transactions` | `transaction_date` | `btree` | Mempercepat filter rentang tanggal pada Dashboard, Keuangan, & Laporan |
| 11 | `idx_transactions_status` | `transactions` | `status` | `btree` | Mempercepat filter status transaksi (`DRAFT`, `COMPLETED`, `CANCELLED`) |
| 12 | `idx_transactions_outlet` | `transactions` | `outlet_id` | `btree` | Mempercepat filter transaksi dan laporan per cabang/outlet |
| 13 | `idx_transaction_details_transaction` | `transaction_details` | `transaction_id` | `btree` | Mempercepat join item produk per transaksi & validasi trigger HPP/completion |
| 14 | `idx_transaction_custom_detail` | `transaction_custom_details` | `transaction_detail_id` | `btree` | Mempercepat agregasi `SUM(subtotal_hpp)` pada `fn_recalculate_custom_hpp` & `fn_validate_transaction_hpp` |
| 15 | `idx_payments_transaction` | `payments` | `transaction_id` | `btree` | Mempercepat pengecekan pembayaran transaksi |
| 16 | `idx_account_transactions_account` | `account_transactions` | `account_id` | `btree` | Mempercepat agregasi saldo per akun pada view `v_account_balances` |
| 17 | `idx_account_transactions_transaction` | `account_transactions` | `transaction_id` | `btree` | Mempercepat validasi ledger per transaksi pada trigger completion |
| 18 | `idx_audit_logs_transaction` | `transaction_audit_logs` | `transaction_id` | `btree` | Mempercepat penelusuran riwayat audit berdasarkan transaksi |

---

## Bagian 3: Index Pendukung Constraint Unik

Selain 18 index eksplisit di atas, PostgreSQL juga memelihara index unik otomatis dari:
- **23 Primary Key** (`*_pkey` pada kolom `id` di seluruh tabel).
- **21 Unique Constraint** (kode master seperti `roles_code_key`, `outlets_code_key`, `products_sku_key`, `accounts_code_key`, `transactions_transaction_number_key`, `users_email_key`, `payments_transaction_id_key`, serta pasangan komposit seperti `outlet_products(outlet_id, product_id)`, `product_prices(product_id, sales_channel_id)`, `product_recipes(product_id, version)`, `product_recipe_details(recipe_id, ingredient_id)`, `account_transactions(transaction_id, account_id, movement_type)`, `uq_custom_component_product_name`, dan `uq_transaction_custom_component`).

---

**Lihat dokumentasi terkait:** [`schema.md`](./schema.md) · [`functions-triggers.md`](./functions-triggers.md) · [`seeds.md`](./seeds.md) · [`testing.md`](./testing.md) · [`database/README.md`](../README.md)
