# Phase 5.16.2 — Final HPP Snapshot Implementation Report

**Branch:** `integrate/backend`  
**Database Target Tested:** Supabase `kiyaku_testing` (`tqbxzncfpikhkvbvuytj`, PostgreSQL 17.12)  
**Production Safety:** Production database (`ewkbkekynityjhgsjubr`) was **not** accessed or modified. Migrations `003`–`008` and frontend files were **not** modified.

---

## 1. Migration 009 (`database/migrations/009_hpp_overhead_snapshots.sql`)

Mengimplementasikan **Alternatif 1 (Additive Non-Breaking Extension)** dari investigasi Phase 5.16.1:

- **`public.product_recipes`**:
  - `batch_packaging_cost NUMERIC(15,2) NOT NULL DEFAULT 0` (`CHECK >= 0`)
  - `batch_operational_cost NUMERIC(15,2) NOT NULL DEFAULT 0` (`CHECK >= 0`)
- **`public.transaction_details`**:
  - `packaging_hpp_snapshot NUMERIC(15,2) NOT NULL DEFAULT 0` (`CHECK >= 0`)
  - `operational_hpp_snapshot NUMERIC(15,2) NOT NULL DEFAULT 0` (`CHECK >= 0`)
  - `final_hpp_snapshot NUMERIC(15,2) NULL` (`CHECK IS NULL OR >= 0`) — tetap `NULL` untuk transaksi historis sebelum migrasi 009.
- **Trigger Baru (Non-Breaking, Urutan Alfabetis Setelah Trigger Existing)**:
  - `trg_zz_set_transaction_detail_final_hpp` (`fn_set_transaction_detail_final_hpp()`): berjalan **setelah** `trg_set_transaction_detail_base_hpp` dan **saat** `trg_recalculate_custom_hpp` memperbarui `hpp_snapshot` untuk produk `CUSTOM`, menghitung:
    - `packaging_hpp_snapshot = ROUND(batch_packaging_cost / yield_quantity, 2)`
    - `operational_hpp_snapshot = ROUND(batch_operational_cost / yield_quantity, 2)`
    - `final_hpp_snapshot = hpp_snapshot + packaging_hpp_snapshot + operational_hpp_snapshot`
  - `trg_zz_validate_transaction_final_hpp` (`fn_validate_transaction_final_hpp()`): berjalan **setelah** `trg_validate_transaction_hpp` pada `COMPLETED SALE`, memastikan `packaging_hpp_snapshot >= 0`, `operational_hpp_snapshot >= 0`, `final_hpp_snapshot IS NOT NULL`, dan `final_hpp_snapshot = hpp_snapshot + packaging_hpp_snapshot + operational_hpp_snapshot`.
- **Idempotency & Tracking:** Tercatat di `public.schema_migrations` sebagai `'009_hpp_overhead_snapshots.sql'` dan telah diuji dijalankan 2 kali berturut-turut tanpa error.

---

## 2. File yang Diubah / Ditambahkan

### Database
- `database/migrations/009_hpp_overhead_snapshots.sql`

### Backend Recipes
- `backend/src/features/recipes/recipes.schema.js` — Menambahkan `UpdateRecipeOverheadSchema`.
- `backend/src/features/recipes/recipes.repository.js` — Menambahkan `batchPackagingCost*` & `batchOperationalCost*` pada query resep, `updateRecipeOverheadCosts()`, dan memperluas `calculateBaseHpp()` dengan `packagingHpp*`, `operationalHpp*`, `finalHpp*`.
- `backend/src/features/recipes/recipes.service.js` — Menambahkan `updateProductRecipeOverhead()` dan memperluas `getProductBaseHpp()` secara backward-compatible.
- `backend/src/features/recipes/recipes.controller.js` — Menambahkan controller `updateRecipeOverhead`.
- `backend/src/features/recipes/recipes.routes.js` — Menambahkan `PATCH /api/v1/products/:id/recipes/:recipeId` (`ADMIN_PUSAT` only).
- `backend/src/features/recipes/__tests__/recipes.test.js` — Menambahkan unit test overhead update, validasi nilai negatif, otorisasi `KASIR` (`403`), dan breakdown `finalHppExact`.

### Backend Transactions
- `backend/src/features/transactions/transactions.repository.js` — Memilih `packagingHppSnapshotExact`, `operationalHppSnapshotExact`, dan `finalHppSnapshotExact` pada `findTransactionById()`, serta memastikan `sanitizeTransactionForRole()` menghapus seluruh field HPP (termasuk overhead & final) untuk role selain `ADMIN_PUSAT`.
- `backend/src/features/transactions/__tests__/transactions.test.js` — Memverifikasi seluruh snapshot HPP tersedia untuk `ADMIN_PUSAT` dan dihapus untuk `KASIR`.

---

## 3. Kontrak API Frontend (Untuk Integrasi Berikutnya)

### A. Memperbarui Batch Packaging & Operational Cost Resep (`ADMIN_PUSAT`)
- **Endpoint:** `PATCH /api/v1/products/:id/recipes/:recipeId`
- **Request Body:**
  ```json
  {
    "batchPackagingCost": "10000.00",
    "batchOperationalCost": "5000.00"
  }
  ```
- **Response (`200 OK`):** Mengembalikan objek resep lengkap beserta `batchPackagingCost`, `batchPackagingCostExact`, `batchOperationalCost`, `batchOperationalCostExact`, `yieldQuantity`, dan `yieldQuantityExact`.

### B. Membaca Breakdown & Final HPP Produk (`ADMIN_PUSAT`)
- **Endpoint:** `GET /api/v1/products/:id/hpp?date=YYYY-MM-DD`
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "productId": "1",
      "hppMethod": "FIXED",
      "effectiveDate": "2026-12-15",
      "hppScope": "FINAL_PER_UNIT_FIXED",
      "isFinalHpp": true,
      "baseHpp": 5000,
      "baseHppExact": "5000.00",
      "packagingHpp": 1000,
      "packagingHppExact": "1000.00",
      "operationalHpp": 500,
      "operationalHppExact": "500.00",
      "finalHpp": 6500,
      "finalHppExact": "6500.00",
      "batchPackagingCostExact": "10000.00",
      "batchOperationalCostExact": "5000.00",
      "yieldQuantityExact": "10.000"
    }
  }
  ```

### C. Membaca Snapshot HPP pada Detail Transaksi (`ADMIN_PUSAT`)
Pada `GET /api/v1/transactions/:id` (dan hasil `POST`/`PATCH`/`POST complete`), setiap item `details[]` untuk `ADMIN_PUSAT` menyertakan:
- `baseHppSnapshotExact`
- `hppSnapshotExact`
- `packagingHppSnapshotExact`
- `operationalHppSnapshotExact`
- `finalHppSnapshotExact` (`null` untuk transaksi historis sebelum migrasi 009)

Untuk `KASIR`, seluruh field snapshot HPP di atas **dihapus** dari response.

---

## 4. Bukti Perhitungan Identik dengan Formula Frontend

Formula Frontend (`calculateBatchHppSummary` di `frontend/src/data/productStore.ts`):
```text
totalBatchCost = batchIngredientsCost + batchPackagingCost + batchOperationalCost
hppPerUnit = totalBatchCost / yieldQuantity
```

Simulasi & verifikasi aktual di `kiyaku_testing`:
- **Produk `FIXED` (`Dimsum Batch 5162`):**
  - Bahan baku batch: `500 gram × 100.0000 = 50000.00`
  - `batch_packaging_cost = 10000.00`, `batch_operational_cost = 5000.00`, `yield_quantity = 10.000`
  - Perhitungan Frontend: `(50000 + 10000 + 5000) / 10 = 6500.00`
  - Hasil DB & Backend: `baseHppSnapshotExact = "5000.00"`, `packagingHppSnapshotExact = "1000.00"`, `operationalHppSnapshotExact = "500.00"`, **`finalHppSnapshotExact = "6500.00"`** (identik).
- **Produk `CUSTOM` (`Seblak Custom 5162`):**
  - Bahan baku batch: `200 gram × 100.0000 = 20000.00`, `yield_quantity = 10.000` (`base = 2000.00`)
  - `batch_packaging_cost = 5000.00` (`500.00/unit`), `batch_operational_cost = 3000.00` (`300.00/unit`)
  - Custom component (`Extra Keju 5162`): `1500.00/unit`
  - Hasil DB & Backend: `baseHppSnapshotExact = "2000.00"`, `hppSnapshotExact = "3500.00"`, `packagingHppSnapshotExact = "500.00"`, `operationalHppSnapshotExact = "300.00"`, **`finalHppSnapshotExact = "4300.00"`**.

---

## 5. Hasil Pengujian

- **Migration 009 (`kiyaku_testing`):** Apply & idempotency re-run PASS.
- **ESLint (`npm run lint`):** PASS (0 errors).
- **Active Backend Vitest Suites (11 active files):** 81/81 PASS (`recipes.test.js`: 8/8, `transactions.test.js`: 19/19).
- **Real PostgreSQL Integration Tests (`kiyaku_testing`):** 7/7 checks PASS:
  1. `FIXED` recipe HPP & overhead per unit exact match (`6500.00`).
  2. `FIXED` `SALE` completion stores exact `final_hpp_snapshot` (`6500.00`).
  3. `CUSTOM` `SALE` completion stores exact `final_hpp_snapshot` (`4300.00`).
  4. Historical snapshot immutable after recipe cost update (`99999.00` tidak mengubah transaksi selesai).
  5. Pre-009 historical transactions remain valid and readable.
  6. Invalid `final_hpp_snapshot` rejected and rolled back by `trg_zz_validate_transaction_final_hpp`.
  7. Concurrent completion produces exactly 1 `payments`, 1 `account_transactions`, and 1 snapshot.
