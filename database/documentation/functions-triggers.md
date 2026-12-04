# Dokumentasi Function & Trigger (`kiyaku_db`)

Berdasarkan file export [`kiyaku_db.sql`](../exports/kiyaku_db.sql), database memiliki **13 definisi `CREATE FUNCTION`** (`12` nama fungsi unik dalam bahasa `PL/pgSQL`, dengan `fn_get_product_base_hpp` memiliki 2 *overload signature*) dan **21 definisi `CREATE TRIGGER`** (`FOR EACH ROW`) pada schema `public`.

---

## Daftar Isi

- [Bagian 1: Inventaris & Logika Function (13 Function)](#bagian-1-inventaris--logika-function-13-function)
- [Bagian 2: Inventaris Trigger & Aturan Bisnis (21 Trigger)](#bagian-2-inventaris-trigger--aturan-bisnis-21-trigger)
- [Bagian 3: Urutan Eksekusi Trigger saat Finalisasi Transaksi](#bagian-3-urutan-eksekusi-trigger-saat-finalisasi-transaksi)

---

## Bagian 1: Inventaris & Logika Function (13 Function)

| No | Nama Function & Signature | Return Type | Trigger Pemanggil | Ringkasan Peran |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `fn_get_product_base_hpp(p_product_id bigint)` | `numeric` | — (helper/query langsung) | Menghitung HPP resep aktif per `CURRENT_DATE` |
| 2 | `fn_get_product_base_hpp(p_product_id bigint, p_transaction_date date)` | `numeric` | Dipanggil `fn_set_transaction_detail_base_hpp()` | Menghitung HPP resep aktif pada tanggal transaksi dengan validasi kelengkapan bahan |
| 3 | `fn_protect_audit_logs()` | `trigger` | `trg_protect_audit_logs` | Mencegah pengubahan atau penghapusan `transaction_audit_logs` |
| 4 | `fn_protect_custom_transaction_detail()` | `trigger` | `trg_protect_custom_transaction_detail` | Mengunci `transaction_custom_details` agar hanya bisa diubah saat transaksi `DRAFT` |
| 5 | `fn_protect_final_transaction()` | `trigger` | `trg_protect_final_transaction` | Melarang `DELETE` transaksi dan melarang modifikasi transaksi `COMPLETED`/`CANCELLED` |
| 6 | `fn_protect_transaction_children()` | `trigger` | `trg_protect_account_transactions`, `trg_protect_payments`, `trg_protect_transaction_details` | Mengunci mutasi tabel anak transaksi agar hanya boleh dilakukan saat status `DRAFT` |
| 7 | `fn_recalculate_custom_hpp()` | `trigger` | `trg_recalculate_custom_hpp` | Menghitung ulang `hpp_snapshot` di `transaction_details` dari `base_hpp_snapshot + SUM(subtotal_hpp)` |
| 8 | `fn_set_transaction_detail_base_hpp()` | `trigger` | `trg_set_transaction_detail_base_hpp` | Mengisi otomatis `base_hpp_snapshot` & `hpp_snapshot` saat item dimasukkan/diubah produknya |
| 9 | `fn_snapshot_custom_component()` | `trigger` | `trg_snapshot_custom_component` | Memvalidasi produk `CUSTOM`, menyalin snapshot komponen, dan menghitung `subtotal_hpp` |
| 10 | `fn_transaction_audit_log()` | `trigger` | `trg_transaction_audit_log` | Mencatat log `CREATE`, `UPDATE`, `CANCEL` ke `transaction_audit_logs` |
| 11 | `fn_validate_transaction_hpp()` | `trigger` | `trg_validate_transaction_hpp` | Memvalidasi integritas HPP `FIXED` dan `CUSTOM` saat transaksi `SALE` menjadi `COMPLETED` |
| 12 | `set_updated_at()` | `trigger` | `trg_updated_at` (8 tabel) & `trg_product_custom_components_updated_at` | Mengisi `NEW.updated_at = NOW()` setiap pembaruan baris |
| 13 | `validate_transaction_completion()` | `trigger` | `trg_validate_transaction_completion` | Memvalidasi kelengkapan transaksi, pembayaran, dan keseimbangan ledger saat `status = 'COMPLETED'` |

---

### Detail Logika SQL per Function

#### 1. `fn_get_product_base_hpp(p_product_id bigint)`
- **Return Type:** `numeric` (`NUMERIC(15,2)`)
- **Tujuan:** Mengambil HPP satuan dari resep aktif produk pada `CURRENT_DATE`.
- **Logika SQL Aktual:**
  - Menggabungkan (`JOIN`) `product_recipes r`, `product_recipe_details d`, dan `ingredients i`.
  - Memfilter `r.product_id = p_product_id`, `r.is_active = TRUE`, `r.effective_from <= CURRENT_DATE`, `(r.effective_until IS NULL OR r.effective_until >= CURRENT_DATE)`, serta `i.is_active = TRUE`.
  - Mengelompokkan per resep (`GROUP BY r.id, r.yield_quantity, r.version`), mengurutkan `r.version DESC LIMIT 1`, dan menghitung `ROUND(SUM(d.quantity * i.latest_unit_cost) / r.yield_quantity, 2)`.
  - Mengembalikan `COALESCE(v_hpp, 0)`.

#### 2. `fn_get_product_base_hpp(p_product_id bigint, p_transaction_date date)`
- **Return Type:** `numeric` (`NUMERIC(15,2)`)
- **Tujuan:** Menghitung HPP dasar resep produk sesuai tanggal transaksi (`transaction_date`) untuk kebutuhan snapshot historis.
- **Relasi Tabel:** `product_recipes`, `product_recipe_details`, `ingredients`.
- **Logika SQL Aktual:**
  1. Mencari 1 resep aktif terbaru (`ORDER BY r.version DESC LIMIT 1`) yang berlaku pada `p_transaction_date`. Jika tidak ada (`v_recipe_id IS NULL`), langsung mengembalikan `0` (mendukung produk `CUSTOM` yang tidak wajib punya resep dasar).
  2. Menghitung jumlah baris detail bahan (`v_detail_count`). Jika `0`, melempar `RAISE EXCEPTION` bahwa resep belum memiliki detail bahan.
  3. Menghitung jumlah bahan yang berstatus `i.is_active = TRUE` (`v_valid_ingredient_count`). Jika berbeda dari `v_detail_count`, melempar `RAISE EXCEPTION`.
  4. Menghitung `ROUND(SUM(d.quantity * i.latest_unit_cost) / v_yield_quantity, 2)` dan mengembalikan `COALESCE(v_total_hpp, 0)`.

#### 3. `fn_set_transaction_detail_base_hpp()`
- **Return Type:** `trigger`
- **Trigger:** `trg_set_transaction_detail_base_hpp` (`BEFORE INSERT OR UPDATE OF product_id` pada `transaction_details`).
- **Relasi Tabel:** `products`, `transactions`, `product_recipes`.
- **Logika SQL Aktual:**
  1. Mengambil `hpp_method` dari `products` (`ERROR` jika produk tidak ditemukan) dan `transaction_date` dari `transactions` (`ERROR` jika tidak ditemukan).
  2. Menghitung jumlah resep aktif pada tanggal transaksi (`v_recipe_count`).
  3. Untuk produk `FIXED`: wajib tepat `1` resep aktif (`v_recipe_count <> 1 -> RAISE EXCEPTION`).
  4. Untuk produk `CUSTOM`: boleh `0` atau `1` resep dasar (`v_recipe_count > 1 -> RAISE EXCEPTION`).
  5. Memanggil `fn_get_product_base_hpp(NEW.product_id, v_transaction_date)` lalu mengisi `NEW.base_hpp_snapshot` dan `NEW.hpp_snapshot` dengan `COALESCE(v_base_hpp, 0)`.

#### 4. `fn_snapshot_custom_component()`
- **Return Type:** `trigger`
- **Trigger:** `trg_snapshot_custom_component` (`BEFORE INSERT OR UPDATE` pada `transaction_custom_details`).
- **Relasi Tabel:** `transaction_details`, `products`, `product_custom_components`.
- **Logika SQL Aktual:**
  1. Memeriksa metode HPP produk dari induk `transaction_details`. Jika `hpp_method IS DISTINCT FROM 'CUSTOM'`, melempar error.
  2. Memvalidasi komponen `product_custom_components` harus berstatus `is_active = TRUE` dan memiliki `product_id` yang sama dengan produk item transaksi.
  3. Jika `TG_OP = 'INSERT'`, otomatis menyalin snapshot `component_name_snapshot`, `unit_snapshot`, dan `unit_cost_snapshot` dari master komponen.
  4. Menghitung `NEW.subtotal_hpp := ROUND(NEW.quantity * NEW.unit_cost_snapshot, 2)`.

#### 5. `fn_recalculate_custom_hpp()`
- **Return Type:** `trigger`
- **Trigger:** `trg_recalculate_custom_hpp` (`AFTER INSERT OR DELETE OR UPDATE` pada `transaction_custom_details`).
- **Relasi Tabel:** `transaction_details`, `transaction_custom_details`.
- **Logika SQL Aktual:**
  - Mengambil `v_detail_id` dari `OLD.transaction_detail_id` (saat `DELETE`) atau `NEW.transaction_detail_id` (`INSERT`/`UPDATE`).
  - Memperbarui `transaction_details.hpp_snapshot` menjadi `td.base_hpp_snapshot + COALESCE(SUM(cd.subtotal_hpp), 0)` dari seluruh `transaction_custom_details` milik item tersebut.

#### 6. `fn_validate_transaction_hpp()`
- **Return Type:** `trigger`
- **Trigger:** `trg_validate_transaction_hpp` (`BEFORE INSERT OR UPDATE OF status` pada `transactions`).
- **Relasi Tabel:** `transaction_types`, `transaction_details`, `products`, `transaction_custom_details`.
- **Logika SQL Aktual:**
  - Hanya berjalan jika `NEW.status = 'COMPLETED'` dan `transaction_types.code = 'SALE'`.
  - Melakukan iterasi pada seluruh `transaction_details` milik transaksi:
    - Jika `hpp_method = 'FIXED'`: tidak boleh ada `transaction_custom_details` (`v_custom_count > 0`), `base_hpp_snapshot` harus `> 0`, dan `hpp_snapshot` wajib sama persis dengan `base_hpp_snapshot`.
    - Jika `hpp_method = 'CUSTOM'`: wajib ada minimal 1 pilihan komponen (`v_custom_count = 0 -> EXCEPTION`), dan `hpp_snapshot` wajib sama persis dengan `base_hpp_snapshot + SUM(subtotal_hpp)`.

#### 7. `fn_protect_transaction_children()`
- **Return Type:** `trigger`
- **Trigger:** `trg_protect_transaction_details`, `trg_protect_payments`, `trg_protect_account_transactions`.
- **Relasi Tabel:** `transactions`, `transaction_details`, `payments`, `account_transactions`.
- **Logika SQL Aktual:**
  - Saat `UPDATE`, melarang memindahkan anak transaksi ke `transaction_id` lain.
  - Mengunci baris parent (`SELECT status FROM transactions WHERE id = v_transaction_id FOR UPDATE`) dan memastikan `status = 'DRAFT'`. Jika selain `'DRAFT'` (`COMPLETED`/`CANCELLED`), melempar `RAISE EXCEPTION`.

#### 8. `fn_protect_custom_transaction_detail()`
- **Return Type:** `trigger`
- **Trigger:** `trg_protect_custom_transaction_detail` (`BEFORE INSERT OR DELETE OR UPDATE` pada `transaction_custom_details`).
- **Relasi Tabel:** `transaction_details`, `transactions`.
- **Logika SQL Aktual:**
  - Mengambil status transaksi induk melalui `JOIN transaction_details -> transactions FOR UPDATE OF t` dan memastikan `status = 'DRAFT'`.
  - Saat `UPDATE`, melarang memindahkan `transaction_detail_id` atau mengganti `product_custom_component_id` (harus hapus lalu tambah ulang saat masih `DRAFT`).

#### 9. `fn_protect_final_transaction()`
- **Return Type:** `trigger`
- **Trigger:** `trg_protect_final_transaction` (`BEFORE DELETE OR UPDATE` pada `transactions`).
- **Relasi Tabel:** `transactions`, `payments`, `account_transactions`.
- **Logika SQL Aktual:**
  - Melarang total operasi `DELETE` pada tabel `transactions`.
  - Melarang `UPDATE` apa pun jika `OLD.status IN ('COMPLETED', 'CANCELLED')`.
  - Saat membatalkan transaksi `DRAFT` menjadi `CANCELLED`, menolak jika masih ditemukan baris pada `payments` atau `account_transactions`.

#### 10. `validate_transaction_completion()`
- **Return Type:** `trigger`
- **Trigger:** `trg_validate_transaction_completion` (`BEFORE INSERT OR UPDATE OF status` pada `transactions`).
- **Relasi Tabel:** `transaction_types`, `account_transactions`, `transaction_details`, `payments`.
- **Logika SQL Aktual:**
  - Berjalan hanya ketika `NEW.status = 'COMPLETED'`. Mengambil kode jenis transaksi dari `transaction_types` serta agregat ledger `v_ledger_in` (`IN`) dan `v_ledger_out` (`OUT`) dari `account_transactions`.
  - **Aturan per Jenis Transaksi:**
    - `SALE`: Wajib memiliki `outlet_id` & `sales_channel_id`; `gross_amount > 0`; `platform_fee <= gross_amount`; `net_amount = gross_amount - platform_fee`; minimal 1 baris `transaction_details`; tepat 1 baris `payments` dengan `amount = gross_amount`; dan tepat pencatatan ledger `IN` ke akun pembayaran sebesar `net_amount` (`OUT = 0`).
    - `EXPENSE`: Wajib punya `expense_category_id`, `funding_source`, `gross_amount > 0`, dan dilarang memiliki baris di `payments`.
      - `INTERNAL`: Wajib punya `source_account_id` dan ledger `OUT = gross_amount` pada akun tersebut (`IN = 0`).
      - `EXTERNAL`: `source_account_id` wajib `NULL`, dan ledger `IN = 0` serta `OUT = 0` (tidak mengubah saldo akun internal).
    - `INITIAL_CAPITAL` / `ADDITIONAL_CAPITAL`: Wajib punya `destination_account_id`, `gross_amount > 0`, ledger `IN = gross_amount` ke akun tujuan (`OUT = 0`).
    - `ACCOUNT_TRANSFER` / `SAVING` / `INVESTMENT`: Wajib punya `source_account_id <> destination_account_id`, `gross_amount > 0`, ledger `OUT = gross_amount` pada akun sumber dan `IN = gross_amount` pada akun tujuan.
    - `BALANCE_ADJUSTMENT`: `gross_amount > 0` dan hanya boleh mengisi salah satu akun (naik: `destination_account_id` + ledger `IN`; turun: `source_account_id` + ledger `OUT`).

#### 11. `fn_transaction_audit_log()`
- **Return Type:** `trigger`
- **Trigger:** `trg_transaction_audit_log` (`AFTER INSERT OR UPDATE` pada `transactions`).
- **Relasi Tabel:** `transactions`, `transaction_audit_logs`.
- **Logika SQL Aktual:**
  - Saat `INSERT`: mencatat `action = 'CREATE'`, `user_id = NEW.created_by`, `old_values = NULL`, `new_values = to_jsonb(NEW)`.
  - Saat `UPDATE`: memakai `COALESCE(NEW.updated_by, NEW.created_by)`, menentukan `action = 'CANCEL'` jika transisi ke `'CANCELLED'` atau `'UPDATE'` selainnya, serta menyimpan snapshot `to_jsonb(OLD)` dan `to_jsonb(NEW)`.

#### 12. `fn_protect_audit_logs()`
- **Return Type:** `trigger`
- **Trigger:** `trg_protect_audit_logs` (`BEFORE DELETE OR UPDATE` pada `transaction_audit_logs`).
- **Logika SQL Aktual:** Selalu melempar `RAISE EXCEPTION 'Audit log tidak boleh diubah atau dihapus'` agar audit log bersifat *append-only* (immutable).

#### 13. `set_updated_at()`
- **Return Type:** `trigger`
- **Trigger:** `trg_updated_at` (8 tabel) dan `trg_product_custom_components_updated_at`.
- **Logika SQL Aktual:** Mengatur `NEW.updated_at = NOW(); RETURN NEW;`.

---

## Bagian 2: Inventaris Trigger & Aturan Bisnis (21 Trigger)

### A. Trigger Proteksi & Validasi Transaksi, Ledger, & Audit (12 Trigger)

| No | Nama Trigger | Tabel | Timing | Event | Function Dipanggil | Fungsi & Aturan Bisnis yang Dilindungi |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `trg_protect_final_transaction` | `transactions` | `BEFORE` | `DELETE`, `UPDATE` | `fn_protect_final_transaction()` | Melarang penghapusan transaksi; mengunci transaksi `COMPLETED`/`CANCELLED`; melarang `DRAFT -> CANCELLED` jika masih ada `payments` atau `account_transactions`. |
| 2 | `trg_validate_transaction_completion` | `transactions` | `BEFORE` | `INSERT`, `UPDATE OF status` | `validate_transaction_completion()` | Menjamin transaksi berstatus `COMPLETED` memenuhi aturan jenis transaksi (`SALE`, `EXPENSE` internal/eksternal, modal, transfer, tabungan, investasi, penyesuaian), pembayaran, dan keseimbangan ledger. |
| 3 | `trg_validate_transaction_hpp` | `transactions` | `BEFORE` | `INSERT`, `UPDATE OF status` | `fn_validate_transaction_hpp()` | Menjamin transaksi `SALE` yang `COMPLETED` memiliki snapshot HPP valid (`FIXED` harus punya `base_hpp_snapshot > 0` tanpa komponen custom; `CUSTOM` wajib minimal 1 komponen dan total sesuai). |
| 4 | `trg_transaction_audit_log` | `transactions` | `AFTER` | `INSERT`, `UPDATE` | `fn_transaction_audit_log()` | Menuliskan jejak audit otomatis (`CREATE`, `UPDATE`, `CANCEL`) lengkap dengan JSONB `old_values` dan `new_values` ke `transaction_audit_logs`. |
| 5 | `trg_protect_transaction_details` | `transaction_details` | `BEFORE` | `INSERT`, `DELETE`, `UPDATE` | `fn_protect_transaction_children()` | Mengunci agar item transaksi hanya bisa dibuat/diubah/dihapus saat induk `transactions.status = 'DRAFT'` serta tidak bisa dipindah ke transaksi lain. |
| 6 | `trg_set_transaction_detail_base_hpp` | `transaction_details` | `BEFORE` | `INSERT`, `UPDATE OF product_id` | `fn_set_transaction_detail_base_hpp()` | Menentukan resep aktif pada tanggal transaksi dan mengisi otomatis `base_hpp_snapshot` & `hpp_snapshot`. |
| 7 | `trg_protect_custom_transaction_detail` | `transaction_custom_details` | `BEFORE` | `INSERT`, `DELETE`, `UPDATE` | `fn_protect_custom_transaction_detail()` | Mengunci pilihan komponen custom agar hanya dapat dimodifikasi saat transaksi `DRAFT`, serta melarang pemindahan detail/komponen. |
| 8 | `trg_snapshot_custom_component` | `transaction_custom_details` | `BEFORE` | `INSERT`, `UPDATE` | `fn_snapshot_custom_component()` | Memvalidasi produk `CUSTOM` & komponen aktif milik produk yang benar, menyalin snapshot nama/unit/biaya saat `INSERT`, dan menghitung `subtotal_hpp`. |
| 9 | `trg_recalculate_custom_hpp` | `transaction_custom_details` | `AFTER` | `INSERT`, `DELETE`, `UPDATE` | `fn_recalculate_custom_hpp()` | Menghitung ulang `transaction_details.hpp_snapshot` dari `base_hpp_snapshot + SUM(subtotal_hpp)` setiap ada perubahan komponen custom. |
| 10 | `trg_protect_payments` | `payments` | `BEFORE` | `INSERT`, `DELETE`, `UPDATE` | `fn_protect_transaction_children()` | Mengunci perubahan pembayaran agar hanya diizinkan saat transaksi berstatus `DRAFT`. |
| 11 | `trg_protect_account_transactions` | `account_transactions` | `BEFORE` | `INSERT`, `DELETE`, `UPDATE` | `fn_protect_transaction_children()` | Mengunci mutasi ledger agar hanya dapat ditulis saat transaksi berstatus `DRAFT` (sebelum difinalisasi menjadi `COMPLETED`). |
| 12 | `trg_protect_audit_logs` | `transaction_audit_logs` | `BEFORE` | `DELETE`, `UPDATE` | `fn_protect_audit_logs()` | Menjamin sifat *immutable / append-only* pada audit log transaksi (menolak semua `UPDATE` dan `DELETE`). |

### B. Trigger Pembaruan Timestamp `updated_at` (9 Trigger)

| No | Nama Trigger | Tabel | Timing | Event | Function Dipanggil | Fungsi |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 13 | `trg_product_custom_components_updated_at` | `product_custom_components` | `BEFORE` | `UPDATE` | `set_updated_at()` | Mengisi `updated_at = NOW()` saat komponen custom diperbarui |
| 14 | `trg_updated_at` | `accounts` | `BEFORE` | `UPDATE` | `set_updated_at()` | Mengisi `updated_at = NOW()` saat akun diperbarui |
| 15 | `trg_updated_at` | `ingredients` | `BEFORE` | `UPDATE` | `set_updated_at()` | Mengisi `updated_at = NOW()` saat bahan baku diperbarui |
| 16 | `trg_updated_at` | `outlets` | `BEFORE` | `UPDATE` | `set_updated_at()` | Mengisi `updated_at = NOW()` saat outlet diperbarui |
| 17 | `trg_updated_at` | `product_prices` | `BEFORE` | `UPDATE` | `set_updated_at()` | Mengisi `updated_at = NOW()` saat harga produk diperbarui |
| 18 | `trg_updated_at` | `product_recipes` | `BEFORE` | `UPDATE` | `set_updated_at()` | Mengisi `updated_at = NOW()` saat resep diperbarui |
| 19 | `trg_updated_at` | `products` | `BEFORE` | `UPDATE` | `set_updated_at()` | Mengisi `updated_at = NOW()` saat produk diperbarui |
| 20 | `trg_updated_at` | `transactions` | `BEFORE` | `UPDATE` | `set_updated_at()` | Mengisi `updated_at = NOW()` saat transaksi diperbarui |
| 21 | `trg_updated_at` | `users` | `BEFORE` | `UPDATE` | `set_updated_at()` | Mengisi `updated_at = NOW()` saat data user diperbarui |

---

## Bagian 3: Urutan Eksekusi Trigger saat Finalisasi Transaksi

Pada PostgreSQL, trigger `BEFORE` untuk event yang sama pada tabel `transactions` dieksekusi berdasarkan **urutan abjad nama trigger**:
1. `trg_protect_final_transaction` — memastikan transaksi belum final (`OLD.status = 'DRAFT'`).
2. `trg_updated_at` — memperbarui kolom `updated_at`.
3. `trg_validate_transaction_completion` — memvalidasi seluruh kelengkapan jenis transaksi, pembayaran, dan keseimbangan mutasi `account_transactions`.
4. `trg_validate_transaction_hpp` — memvalidasi snapshot HPP (`FIXED`/`CUSTOM`) untuk transaksi `SALE`.
5. *(Setelah `UPDATE` sukses)* `trg_transaction_audit_log` (`AFTER UPDATE`) — mencatat log perubahan status ke `transaction_audit_logs`.

---

**Lihat dokumentasi terkait:** [`schema.md`](./schema.md) · [`views-indexes.md`](./views-indexes.md) · [`seeds.md`](./seeds.md) · [`testing.md`](./testing.md) · [`database/README.md`](../README.md)
