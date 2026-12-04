# Dokumentasi Data Master & Seed (`kiyaku_db`)

Dokumen ini mencatat seluruh isi data awal aktual yang ditemukan pada blok `COPY ... FROM stdin;` di file [`kiyaku_db.sql`](../exports/kiyaku_db.sql). Dari **23 tabel**, terdapat **7 tabel master** yang terisi data referensi (`32` baris total) dan **16 tabel** lainnya dalam kondisi kosong (`\.`).

---

## Ringkasan Data Master yang Tersedia

### 1. `roles` (2 baris)

| `id` | `code` | `name` |
| :-: | :--- | :--- |
| `1` | `ADMIN_PUSAT` | Admin Pusat |
| `2` | `KASIR` | Kasir |

### 2. `sales_channels` (4 baris)

| `id` | `code` | `name` | `is_online` | `is_active` |
| :-: | :--- | :--- | :---: | :---: |
| `1` | `OFFLINE` | Penjualan Offline | `false` | `true` |
| `2` | `WHATSAPP` | WhatsApp | `true` | `true` |
| `3` | `GOFOOD` | GoFood | `true` | `true` |
| `4` | `GRABFOOD` | GrabFood | `true` | `true` |

### 3. `transaction_types` (8 baris)

| `id` | `code` | `name` | `transaction_group` | `is_active` |
| :-: | :--- | :--- | :--- | :---: |
| `1` | `SALE` | Penjualan | `SALE` | `true` |
| `2` | `INITIAL_CAPITAL` | Modal Awal | `CAPITAL` | `true` |
| `3` | `ADDITIONAL_CAPITAL` | Tambahan Modal | `CAPITAL` | `true` |
| `4` | `EXPENSE` | Pengeluaran | `EXPENSE` | `true` |
| `5` | `ACCOUNT_TRANSFER` | Transfer Antar Akun | `TRANSFER` | `true` |
| `6` | `SAVING` | Tabungan | `SAVING` | `true` |
| `7` | `INVESTMENT` | Investasi | `INVESTMENT` | `true` |
| `8` | `BALANCE_ADJUSTMENT` | Penyesuaian Saldo | `ADJUSTMENT` | `true` |

### 4. `payment_methods` (4 baris)

| `id` | `code` | `name` | `is_active` |
| :-: | :--- | :--- | :---: |
| `1` | `CASH` | Tunai | `true` |
| `2` | `BANK_TRANSFER` | Transfer Bank | `true` |
| `3` | `QRIS` | QRIS | `true` |
| `4` | `OTHER` | Lainnya | `true` |

### 5. `accounts` (3 baris)

| `id` | `code` | `name` | `account_type` | `opening_balance` | `opening_balance_date` | `is_active` |
| :-: | :--- | :--- | :--- | :---: | :--- | :---: |
| `1` | `CASH` | Kas Tunai | `CASH` | `0.00` | `2026-12-03 22:06:25.872742+07` | `true` |
| `2` | `BANK` | Rekening Bank | `BANK` | `0.00` | `2026-12-03 22:06:25.872742+07` | `true` |
| `3` | `QRIS` | Saldo QRIS | `QRIS` | `0.00` | `2026-12-03 22:06:25.872742+07` | `true` |

### 6. `expense_categories` (7 baris)

| `id` | `name` | `description` | `is_active` |
| :-: | :--- | :--- | :---: |
| `1` | Bahan Baku | Pembelian bahan baku produksi | `true` |
| `2` | Operasional | Biaya operasional usaha | `true` |
| `3` | Transportasi | Biaya transportasi dan pengiriman | `true` |
| `4` | Kemasan | Plastik, box, stiker, dan kemasan | `true` |
| `5` | Peralatan | Pembelian dan perawatan peralatan | `true` |
| `6` | Pemasaran | Promosi dan pemasaran | `true` |
| `7` | Lain-lain | Pengeluaran lainnya | `true` |

### 7. `outlets` (4 baris)

| `id` | `code` | `name` | `outlet_type` | `address` | `is_active` |
| :-: | :--- | :--- | :--- | :--- | :---: |
| `1` | `PUSAT` | Warung Jajanan Kiyaku | `CENTRAL` | `NULL` | `true` |
| `2` | `CFD-IBRAHIM-ADJIE` | CFD Jl. Ibrahim Adjie | `BRANCH` | `NULL` | `true` |
| `3` | `CFD-KERKOF-1` | CFD Kerkof 1 | `BRANCH` | `NULL` | `true` |
| `4` | `CFD-KERKOF-2` | CFD Kerkof 2 | `BRANCH` | `NULL` | `true` |

---

## Tabel Kosong pada Export Saat Ini (16 Tabel)

Tabel berikut memiliki blok `COPY ... FROM stdin; \.` kosong (tidak membawa data operasional maupun kredensial pada file export):
- `users`, `user_outlets`
- `categories`, `products`, `outlet_products`, `product_prices`, `ingredients`, `product_recipes`, `product_recipe_details`, `product_custom_components`
- `transactions`, `transaction_details`, `transaction_custom_details`, `payments`, `account_transactions`, `transaction_audit_logs`

---

**Lihat dokumentasi terkait:** [`schema.md`](./schema.md) · [`functions-triggers.md`](./functions-triggers.md) · [`views-indexes.md`](./views-indexes.md) · [`testing.md`](./testing.md) · [`database/README.md`](../README.md)
