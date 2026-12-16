# ANALYTICS DATA MAPPING — JAJANAN KIYAKU (`kiyaku_db`)

Dokumen ini memetakan sumber data aktual pada database PostgreSQL `kiyaku_db` untuk kebutuhan dashboard analitik Streamlit (baik sumber historis buku kas yang sudah aktif maupun rancangan analitik operasional POS lanjutan).

> **Catatan Status Data Aktual:**
> - **Data Historis Buku Kas (`public.analytics_financial_entries`):** **AKTIF** (`207` baris hasil impor `dataset_final_kiyaku.csv`), menjadi sumber data *default* dashboard Streamlit melalui `dashboardAnalitik/db.py`.
> - **Tabel Operasional POS (`transactions`, `transaction_details`, `payments`, `products`, `account_transactions`):** **BELUM TERISI** (`0` baris transaksi/produk pada `kiyaku_db`; hanya data master `roles`, `outlets`, `accounts`, `transaction_types`, `payment_methods`, `sales_channels`, dan `expense_categories` yang terisi `32` baris).

---

## 1. Abstraksi Sumber Data Aktif (Saat Ini)

```text
PostgreSQL (default)                         CSV/XLSX Upload (override manual)
       |                                                    |
       v                                                    v
dashboardAnalitik/db.py                             read_raw_file()
       |                                                    |
       v                                                    v
fetch_analytics_entries()  --->  normalize_dataset()  <-----+
(TTL 60s + Muat Ulang DB)               |
                                        v
                                KPI, Charts, Tables
```

---

## 2. Pemetaan Kebutuhan Analitik Lanjutan ke Tabel Operasional POS

Pemetaan di bawah disusun berdasarkan skema aktual `database/documentation/schema.md` (`kiyaku_db.sql` + migrasi `002_kiyaku_schema_delta.sql`), **terpisah** dari `analytics_financial_entries`:

| Kebutuhan Dashboard | Tabel Sumber | Kolom Sumber Aktual | Transformasi & Catatan Bisnis |
|---|---|---|---|
| **Tanggal transaksi** | `transactions` | `transaction_date` (`TIMESTAMPTZ NOT NULL`) | Konversi ke tanggal lokal (`DATE(transaction_date AT TIME ZONE 'Asia/Jakarta')`); berbeda dari `analytics_financial_entries.entry_date` yang bertipe `DATE` (nullable untuk `Saldo Awal`). |
| **Omzet penjualan** | `transactions`, `transaction_types` | `transactions.subtotal`, `discount_amount`, `extra_fee`, `gross_amount`, `net_amount`, `status`; `transaction_types.code = 'SALE'` | Filter `transactions.status = 'COMPLETED'` dan `transaction_types.code = 'SALE'`. **Perlu konfirmasi:** apakah omzet analitik menggunakan penjualan produk (`subtotal - discount_amount`) atau total tagihan termasuk ongkir (`gross_amount`), serta bagaimana memperlakukan transaksi `REFUND` (`parent_transaction_id`). |
| **Detail produk terjual** | `transaction_details`, `products`, `categories`, `transaction_custom_details` | `transaction_details.product_id`, `quantity`, `unit_price`, `subtotal`, `base_hpp_snapshot`, `hpp_snapshot`; `products.name`, `sku`, `hpp_method`; `categories.name` | `JOIN` ke `transactions` (`status = 'COMPLETED'`, `SALE`), agregasi `SUM(quantity)` dan `SUM(subtotal)` per `product_id`. Untuk produk `CUSTOM`, rincian topping/komponen ada di `transaction_custom_details` (`component_name_snapshot`, `subtotal_hpp`). |
| **Harga & Resep / HPP** | `product_prices`, `sales_channels`, `product_recipes`, `product_recipe_details`, `ingredients`, `product_custom_components` | `product_prices.selling_price`, `sales_channels.code`; `product_recipes.yield_quantity`, `effective_from`, `effective_until`; `ingredients.latest_unit_cost` | Untuk margin historis transaksi selesai, gunakan snapshot `transaction_details.hpp_snapshot` (bukan menghitung ulang dari harga bahan saat ini). |
| **Gerai (Outlet)** | `outlets`, `transactions` | `transactions.outlet_id` → `outlets.id`, `outlets.code`, `outlets.name`, `outlets.outlet_type` (`CENTRAL`/`BRANCH`) | `LEFT JOIN outlets` karena `outlet_id` bersifat nullable untuk transaksi pusat/eksternal. Pada data historis buku kas (`analytics_financial_entries`), `sales_location` bersifat teks bebas dan hanya `Rumah` yang dipetakan ke `PUSAT`. |
| **Metode pembayaran** | `payments`, `payment_methods` | `payments.payment_method_id` → `payment_methods.code` (`CASH`, `BANK_TRANSFER`, `QRIS`, `OTHER`), `payments.amount`, `qris_gross`, `qris_admin_fee`, `qris_net`, `paid_at` | `UNIQUE (transaction_id)` menjamin 1 pembayaran per transaksi penjualan selesai. Untuk `QRIS`, dana bersih masuk ke saldo adalah `qris_net`, sedangkan refund penuh menggunakan `gross_amount`. |
| **Pengeluaran** | `transactions`, `transaction_types`, `expense_categories` | `transactions.gross_amount`, `funding_source` (`INTERNAL`/`EXTERNAL`), `funding_source_label`, `notes`; `transaction_types.code = 'EXPENSE'`; `expense_categories.name` | Filter `transaction_types.code = 'EXPENSE'` dan `status = 'COMPLETED'`. **Perlu konfirmasi:** apakah analitik laba operasional hanya menghitung `funding_source = 'INTERNAL'` atau juga `EXTERNAL` (dana pribadi owner). |
| **Arus kas & Saldo akun** | `account_transactions`, `accounts`, `v_account_balances` | `account_transactions.account_id`, `movement_type` (`IN`/`OUT`), `amount`, `created_at`; `accounts.code`, `name`, `account_type`, `opening_balance`; view `v_account_balances.current_balance` | Hitung arus masuk/keluar per akun (`IN` vs `OUT`) dari `account_transactions` (berbeda dari `analytics_financial_entries` yang hanya mencatat satu saldo gabungan `recorded_balance`). |

---

## 3. Batasan & Hal yang Perlu Dikonfirmasi Sebelum Fase Analitik POS
1. **Jangan menggabungkan baris mentah `analytics_financial_entries` dengan `transactions`:** Data historis buku kas adalah rekap harian sebelum operasional POS aktif; penggabungan tanpa pemisahan tanggal *cut-off* atau flag sumber berisiko menyebabkan penghitungan ganda.
2. **Kesiapan Data Operasional:** Tabel `transactions`, `products`, `payments`, dan `account_transactions` saat ini masih `0` baris. Visualisasi analitik berbasis POS (produk terlaris, margin HPP per item, metode bayar QRIS vs Tunai) baru dapat diuji dengan data nyata setelah backend & frontend POS aktif menulis ke PostgreSQL.
