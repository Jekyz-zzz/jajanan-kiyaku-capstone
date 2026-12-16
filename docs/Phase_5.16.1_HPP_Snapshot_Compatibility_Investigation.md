# PHASE 5.16.1 — HPP SNAPSHOT COMPATIBILITY INVESTIGATION

**Status:** READ-ONLY Investigation (Tidak ada perubahan kode, schema, migration, atau database)  
**Sumber Kebenaran Database:** `database/exports/kiyaku_db.sql`  
**Sumber Implementasi Frontend:** `frontend/src/data/productStore.ts`, `frontend/src/data/productHppData.ts`  
**Sumber Implementasi Backend:** `backend/src/features/recipes/recipes.repository.js`, `backend/src/features/transactions/transactions.repository.js`

---

## 1. Ringkasan Masalah

Pada Phase 5.16, transaksi `SALE` berhasil terintegrasi dengan PostgreSQL, namun ditemukan kesenjangan antara definisi HPP final di **Frontend** dengan apa yang diizinkan oleh **Database Trigger**:

- **Frontend** menghitung HPP final per unit dari 4 komponen:
  1. Biaya bahan baku batch (*Ingredient cost*)
  2. Biaya kemasan batch (*Batch packaging cost*)
  3. Biaya operasional batch (*Batch operational cost*)
  4. Jumlah hasil produksi per batch (*Yield quantity*)
- **Database (`kiyaku_db.sql`)** hanya menghitung **biaya bahan baku dibagi `yield_quantity`** untuk `base_hpp_snapshot`, dan trigger `fn_validate_transaction_hpp()` menolak `COMPLETED SALE` apabila `hpp_snapshot` tidak sama persis dengan `base_hpp_snapshot` (untuk `FIXED`) atau `base_hpp_snapshot + SUM(subtotal_hpp)` (untuk `CUSTOM`).

Akibatnya, biaya kemasan (*packaging*) dan biaya operasional (*operational*) **belum dapat disimpan** ke dalam `transaction_details.hpp_snapshot` tanpa melanggar constraint trigger yang ada.

---

## 2. Analisis Trigger & Function Database (`kiyaku_db.sql`)

### 2.1 `fn_get_product_base_hpp(p_product_id bigint, p_transaction_date date)` (baris 71–145)
- Mencari 1 resep aktif di `product_recipes` yang berlaku pada `p_transaction_date` (`effective_from <= p_transaction_date` dan `effective_until IS NULL OR effective_until >= p_transaction_date`), diurutkan `ORDER BY version DESC LIMIT 1`.
- Memastikan resep memiliki detail bahan di `product_recipe_details` dan seluruh `ingredients.is_active = TRUE`.
- Formula aktual database:
  ```sql
  ROUND(SUM(d.quantity * i.latest_unit_cost) / v_yield_quantity, 2)
  ```
- **Kesimpulan:** Fungsi ini sudah memperhitungkan `yield_quantity`, tetapi **hanya menjumlahkan `product_recipe_details` (bahan baku)** dan tidak memiliki referensi ke biaya kemasan maupun operasional.

### 2.2 `fn_set_transaction_detail_base_hpp()` (baris 354–425)
- Dipicu oleh `trg_set_transaction_detail_base_hpp` (`BEFORE INSERT OR UPDATE OF product_id ON public.transaction_details`).
- Memvalidasi aturan jumlah resep aktif pada tanggal transaksi (`FIXED` harus tepat 1 resep; `CUSTOM` boleh 0 atau 1 resep dasar).
- Memanggil `fn_get_product_base_hpp(NEW.product_id, v_transaction_date)` dan menimpa:
  ```sql
  NEW.base_hpp_snapshot := COALESCE(v_base_hpp, 0);
  NEW.hpp_snapshot := COALESCE(v_base_hpp, 0);
  ```
- **Kesimpulan:** Nilai apa pun yang dikirim aplikasi pada `INSERT` ke `transaction_details.hpp_snapshot` akan langsung ditimpa oleh trigger ini dengan `v_base_hpp`.

### 2.3 `fn_validate_transaction_hpp()` (baris 542–621)
- Dipicu oleh `trg_validate_transaction_hpp` (`BEFORE INSERT OR UPDATE OF status ON public.transactions`).
- Aktif hanya ketika `NEW.status = 'COMPLETED'` dan `transaction_type = 'SALE'`.
- Untuk setiap baris `transaction_details`:
  - **`FIXED`**: wajib `v_custom_count = 0`, `base_hpp_snapshot > 0`, dan **`hpp_snapshot = base_hpp_snapshot`**.
  - **`CUSTOM`**: wajib `v_custom_count >= 1`, dan **`hpp_snapshot = base_hpp_snapshot + SUM(transaction_custom_details.subtotal_hpp)`**.
- **Kesimpulan:** Trigger ini secara ketat mengunci `hpp_snapshot` agar hanya mencerminkan *ingredient base HPP* (plus *custom components* untuk produk `CUSTOM`).

---

## 3. Struktur Tabel Terkait (`kiyaku_db.sql`)

| Tabel | Kolom Relevan Saat Ini | Keterbatasan Terkait Final HPP |
|---|---|---|
| `product_recipes` | `id`, `product_id`, `version`, `yield_quantity`, `yield_unit`, `effective_from`, `effective_until`, `is_active` | **Tidak ada** kolom `batch_packaging_cost` dan `batch_operational_cost`. |
| `product_recipe_details` | `id`, `recipe_id`, `ingredient_id`, `quantity`, `unit` | Hanya menyimpan bahan baku. |
| `product_custom_components` | `id`, `product_id`, `ingredient_id`, `component_name`, `unit`, `unit_cost`, `is_active`, `sort_order` | Hanya komponen tambahan produk `CUSTOM`. |
| `transaction_details` | `id`, `transaction_id`, `product_id`, `quantity`, `unit_price`, `subtotal`, `base_hpp_snapshot`, `hpp_snapshot`, `created_at` | **Tidak ada** kolom snapshot untuk packaging, operational, maupun final total HPP terpisah. |
| `transaction_custom_details` | `id`, `transaction_detail_id`, `product_custom_component_id`, `component_name_snapshot`, `quantity`, `unit_snapshot`, `unit_cost_snapshot`, `subtotal_hpp` | Sudah immutable per komponen custom, tidak menyimpan overhead batch. |

*(Catatan: Pemeriksaan terhadap `database/migrations/003`–`008` mengonfirmasi tidak ada migrasi yang mengubah definisi tabel atau trigger HPP di atas.)*

---

## 4. Implementasi HPP Frontend vs Backend

### 4.1 Perhitungan Frontend (`frontend/src/data/productStore.ts:94-183`)
Fungsi `calculateBatchHppSummary()` menghitung HPP final per unit sebagai berikut:
1. `exactBatchIngredientsCost`: total biaya seluruh `recipe` bahan baku untuk 1 batch.
2. `safeBatchPackaging` (`batchPackagingCost`): total biaya kemasan untuk 1 batch.
3. `safeBatchOperational` (`batchOperationalCost`): total biaya operasional untuk 1 batch.
4. `safeYield` (`yieldQuantity`, default `1`): jumlah unit yang dihasilkan per batch.
5. `exactTotalBatchCost = exactBatchIngredientsCost + safeBatchPackaging + safeBatchOperational`.
6. `hppPerUnit = Math.round(exactTotalBatchCost / safeYield)` (dengan breakdown `ingredientsCostPerUnit`, `packagingCostPerUnit`, `operationalCostPerUnit`).
7. `grossProfitPerUnit = sellingPriceOffline - hppPerUnit`.

### 4.2 Perilaku Backend Saat Ini
- `recipes.repository.js` (`calculateBaseHpp`): mengevaluasi `fn_get_product_base_hpp($1::bigint, $2::date)` dan mengembalikan `baseHpp` / `baseHppExact` (hanya bahan baku per unit).
- `transactions.repository.js` (`createSaleDraft` / `updateSaleDraft`): menyisipkan `(transaction_id, product_id, quantity, unit_price, subtotal)` ke `transaction_details`, lalu mengandalkan trigger DB untuk mengisi `base_hpp_snapshot` dan `hpp_snapshot`.

### 4.3 Tabel Perbandingan

| Komponen Biaya | Frontend (`productStore.ts`) | Backend (`transactions.repository.js`) | Database (`kiyaku_db.sql`) |
|---|---|---|---|
| Ingredient Cost | Dihitung dari `recipe` | Diambil via trigger DB | `fn_get_product_base_hpp()` |
| Yield (`yieldQuantity`) | Dibagi `safeYield` | Diambil via trigger DB | `product_recipes.yield_quantity` |
| Batch Packaging Cost | Ada (`batchPackagingCost`) | **Tidak ada** | **Tidak ada kolom di `product_recipes` / `transaction_details`** |
| Batch Operational Cost | Ada (`batchOperationalCost`) | **Tidak ada** | **Tidak ada kolom di `product_recipes` / `transaction_details`** |
| Custom Components | Ada (`toppings` / custom) | Disimpan ke `transaction_custom_details` | `transaction_custom_details.subtotal_hpp` |
| **Hasil HPP per Unit** | **Final HPP (Bahan + Kemasan + Ops) / Yield** | **Base HPP (Bahan / Yield)** | **Base HPP (+ Custom jika CUSTOM)** |

---

## 5. Evaluasi Alternatif Teknis

### Alternatif 1 — Additive Non-Breaking Extension (Pertahankan `base_hpp_snapshot` & `hpp_snapshot`, Tambah Kolom Overhead & Final HPP)
Menambahkan kolom pada `product_recipes` (`batch_packaging_cost`, `batch_operational_cost`) dan kolom baru pada `transaction_details` (`packaging_hpp_snapshot`, `operational_hpp_snapshot`, `final_hpp_snapshot`), serta trigger/function pendamping yang mengisi nilai snapshot tersebut saat `INSERT` dan memvalidasi `final_hpp_snapshot = hpp_snapshot + packaging_hpp_snapshot + operational_hpp_snapshot` saat `COMPLETED`, **tanpa mengubah makna maupun formula `base_hpp_snapshot` dan `hpp_snapshot`**.

- **Dampak Database:** Perlu 1 migrasi baru (mis. `009_hpp_overhead_snapshots.sql`) untuk menambah kolom di `product_recipes` dan `transaction_details`, serta trigger baru yang bersifat additive. Trigger `fn_set_transaction_detail_base_hpp()` dan `fn_validate_transaction_hpp()` tetap utuh.
- **Dampak Backend:**
  - `recipes.repository.js` mengembalikan `batchPackagingCost`, `batchOperationalCost`, `packagingCostPerUnit`, `operationalCostPerUnit`, dan `finalHppPerUnit` sebagai tambahan di samping `baseHpp`.
  - `transactions.repository.js` membaca kembali `packagingHppSnapshotExact`, `operationalHppSnapshotExact`, dan `finalHppSnapshotExact` (serta tetap menyembunyikan seluruh field HPP dari `KASIR`).
- **Dampak Frontend:** Halaman Produk/HPP dan Laporan Laba Kotor dapat sinkron 100% dengan backend tanpa mengubah formula bisnis `calculateBatchHppSummary()`.
- **Risiko Integritas Data:** Sangat rendah. Pemisahan antara *Ingredient Base HPP* (`base_hpp_snapshot`), *Ingredient+Custom HPP* (`hpp_snapshot`), dan *Total Final HPP* (`final_hpp_snapshot`) mencegah pencampuran makna kolom.
- **Kompatibilitas Transaksi Lama:** 100% kompatibel. Kolom baru memakai `DEFAULT 0 NOT NULL` (atau backfill `final_hpp_snapshot = hpp_snapshot` untuk transaksi lama sebelum migrasi), tanpa melanggar `fn_protect_final_transaction()` jika backfill dijalankan saat migrasi atau menggunakan default `0` + `COALESCE(NULLIF(final_hpp_snapshot, 0), hpp_snapshot)` pada query laporan.

---

### Alternatif 2 — Memperluas Makna `hpp_snapshot` & Mengubah `fn_validate_transaction_hpp()`
Menambahkan `batch_packaging_cost` & `batch_operational_cost` ke `product_recipes`, lalu mengubah `fn_get_product_base_hpp()` atau `fn_set_transaction_detail_base_hpp()` dan `fn_validate_transaction_hpp()` agar `transaction_details.hpp_snapshot` langsung menyimpan total `(bahan + kemasan + operasional) / yield (+ custom)`.

- **Dampak Database:** Memodifikasi 2–3 function/trigger inti yang sudah diaudit dan diuji (`fn_set_transaction_detail_base_hpp`, `fn_validate_transaction_hpp`).
- **Dampak Backend:** Minimal pada kolom `transaction_details`, tetapi mengaburkan arti `hpp_snapshot` di laporan/analitik yang sebelumnya mengasumsikan `hpp_snapshot = base_hpp_snapshot (+ custom)`.
- **Dampak Frontend:** Minimal untuk tampilan total HPP, namun jika butuh breakdown bahan vs kemasan vs operasional historis per transaksi, datanya tetap tidak tersedia tanpa kolom tambahan.
- **Risiko Integritas Data:** **Sedang–Tinggi.** Mengubah arti kolom `hpp_snapshot` yang sudah ada membuat data lama (hanya bahan baku) dan data baru (bahan + kemasan + operasional) berada di kolom yang sama dengan definisi berbeda (*semantic drift*). Selain itu, untuk produk `CUSTOM`, logika `fn_validate_transaction_hpp()` harus dirombak.
- **Kompatibilitas Transaksi Lama:** Transaksi lama yang sudah `COMPLETED` tetap aman, tetapi perbandingan historis HPP antarperiode menjadi tidak konsisten karena definisi `hpp_snapshot` berubah di tengah jalan.

---

### Alternatif 3 — Tabel Overhead Terpisah (`transaction_detail_overhead_snapshots`) / Application-Level Only
Membiarkan `product_recipes` dan `transaction_details` tidak disentuh sama sekali, dan menyimpan biaya kemasan/operasional di tabel relasi baru `transaction_detail_overhead_snapshots` (atau hanya dihitung di frontend/service).

- **Dampak Database:** Menambah tabel baru + FK ke `transaction_details`, atau jika tanpa tabel baru maka overhead tidak pernah tersimpan secara historis di DB.
- **Dampak Backend:** Harus melakukan JOIN/INSERT tambahan di setiap query transaksi dan laporan laba kotor, serta membuat proteksi immutability tersendiri agar setara dengan `fn_protect_final_transaction()`.
- **Dampak Frontend:** Kompleksitas kontrak API meningkat karena HPP final terpecah ke entitas terpisah.
- **Risiko Integritas Data:** **Sedang.** Jika hanya application-level (tanpa DB snapshot), perubahan biaya kemasan/operasional di masa depan akan merusak akurasi histori transaksi lama. Jika memakai tabel terpisah, butuh trigger proteksi tambahan agar tidak dimodifikasi setelah `COMPLETED`.
- **Kompatibilitas Transaksi Lama:** Aman terhadap tabel `transaction_details`, tetapi query laporan harus selalu melakukan `LEFT JOIN` dengan fallback `0`.

---

## 6. Rekomendasi Paling Aman

**Rekomendasi:** **Alternatif 1 — Additive Non-Breaking Extension.**

Alasan pemilihan:
1. **Menjaga integritas trigger & kontrak existing:** `fn_get_product_base_hpp()`, `fn_set_transaction_detail_base_hpp()`, dan `fn_validate_transaction_hpp()` tetap bekerja persis seperti desain resmi `kiyaku_db.sql` tanpa melemahkan validasi `base_hpp_snapshot` maupun `hpp_snapshot`.
2. **Menyimpan Final HPP secara historis dan immutable:** Penambahan `batch_packaging_cost` & `batch_operational_cost` di `product_recipes` serta `packaging_hpp_snapshot`, `operational_hpp_snapshot`, dan `final_hpp_snapshot` di `transaction_details` menjamin harga pokok historis per transaksi tercatat permanen dan terlindungi oleh `fn_protect_final_transaction()` setelah `COMPLETED`.
3. **Zero semantic drift & backward compatible:** Transaksi lama tetap valid dan konsisten; laporan masa depan dapat membedakan dengan jelas antara biaya bahan baku (`hpp_snapshot`), biaya kemasan (`packaging_hpp_snapshot`), biaya operasional (`operational_hpp_snapshot`), dan HPP final (`final_hpp_snapshot`).

*(Implementasi SQL migration untuk Alternatif 1 belum dibuat dan menunggu persetujuan peninjauan dokumen investigasi ini.)*
