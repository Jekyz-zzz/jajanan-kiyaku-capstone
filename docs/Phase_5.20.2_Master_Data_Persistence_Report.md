# Phase 5.20.2 — Master Data Backend Persistence Report

**Branch:** `integrate/backend`  
**Database Target:** Supabase `kiyaku_testing` (`tqbxzncfpikhkvbvuytj`) — tidak menyentuh production (`ewkbkekynityjhgsjubr`).

---

## 1. Audit Sebelum Implementasi

| Domain | Kondisi Sebelumnya (Frontend & Backend) | Gap / Masalah |
|---|---|---|
| **Outlets** (`public.outlets`) | Backend hanya menyediakan `GET /api/v1/outlets` & `GET /api/v1/outlets/:id`. Frontend `outletStore` membaca/menulis `localStorage` (`kiyaku_outlets_v2`) untuk `add`, `update`, `toggleStatus`, `deleteOutlet`. | Belum ada endpoint `POST/PATCH/DELETE`, mutasi hanya di `localStorage`. Juga ditemukan bug pre-existing Rules of Hooks pada `OutletFormModal.tsx` (`if (!isOpen) return null;` sebelum hook). |
| **Ingredients** (`public.ingredients`) | Backend hanya menyediakan `GET /api/v1/ingredients` & `GET /api/v1/ingredients/:id`. Frontend `ingredientStore` membaca/menulis `localStorage` (`kiyaku_ingredients_v1`) untuk `addIngredient`, `updateIngredient`, `updateIngredientPrice`, `deleteIngredient`. | Belum ada endpoint `POST/PATCH/DELETE`, mutasi hanya di `localStorage`. |
| **Products & Prices** (`public.products`, `categories`, `product_prices`, `outlet_products`) | Backend hanya menyediakan `GET /api/v1/products`, `GET /api/v1/products/:id`, `GET /api/v1/products/:id/prices`. Frontend `productStore` membaca/menulis `localStorage` (`kiyaku_products_v1`) untuk `addProduct`, `updateProduct`, `toggleProductActive`, `deleteProductSafe`. | Belum ada endpoint `POST/PATCH/PUT prices/DELETE`, dan `syncFromBackend()` belum memuat detail resep aktif maupun komponen custom. |
| **Recipes & Overhead HPP** (`public.product_recipes`, `product_recipe_details`, `product_custom_components`) | Backend sudah memiliki `GET` recipes/details/custom-components/hpp serta `PATCH /api/v1/products/:id/recipes/:recipeId` (overhead saja). | Belum ada endpoint untuk menyimpan komposisi resep (`product_recipe_details` + yield + overhead) maupun sinkronisasi `product_custom_components` dari UI `ProductFormModal`. |

---

## 2. Endpoint yang Ditambahkan atau Diperbaiki

Seluruh endpoint write dibatasi untuk role **`ADMIN_PUSAT`** dan mengikuti skema resmi `database/exports/kiyaku_db.sql` + migrations `003`–`009`:

- **Outlets (`/api/v1/outlets`):**
  - `POST /api/v1/outlets` — Buat gerai baru (auto-generate `code` bila tidak diisi, validasi duplikasi `code` -> `409 ERR_CONFLICT_001`).
  - `PATCH /api/v1/outlets/:id` — Perbarui data gerai; menolak penonaktifan gerai aktif terakhir (`409`).
  - `PATCH /api/v1/outlets/:id/status` — Aktifkan / nonaktifkan gerai.
  - `DELETE /api/v1/outlets/:id` — Safe delete (menolak `409` jika sudah direferensikan oleh `transactions`, `cash_sessions`, `user_outlets`, atau `outlet_products`, atau jika gerai aktif terakhir).
- **Ingredients (`/api/v1/ingredients`):**
  - `POST /api/v1/ingredients` — Buat bahan baku (`latest_unit_cost` `NUMERIC(15,4)`, validasi duplikasi nama/kode -> `409`).
  - `PATCH /api/v1/ingredients/:id` — Perbarui nama, satuan, harga satuan, atau status aktif.
  - `DELETE /api/v1/ingredients/:id` — Safe delete (menolak `409` jika digunakan di `product_recipe_details` atau `product_custom_components`).
- **Products & Prices (`/api/v1/products`):**
  - `POST /api/v1/products` — Buat produk atomik beserta kategori (`categories`), visibilitas outlet (`outlet_products`), dan harga per channel (`product_prices`).
  - `PATCH /api/v1/products/:id` — Perbarui metadata produk & upsert harga channel.
  - `PATCH /api/v1/products/:id/status` — Aktifkan / nonaktifkan produk.
  - `PUT /api/v1/products/:id/prices` — Upsert harga jual per `sales_channel`.
  - `DELETE /api/v1/products/:id` — Safe delete (menolak `409` jika produk memiliki `transaction_details` historis).
- **Recipes & Custom Components (`/api/v1/products/:id/...`):**
  - `PUT /api/v1/products/:id/recipes/active` — Simpan/perbarui resep aktif (`yield_quantity`, `yield_unit`, `batch_packaging_cost`, `batch_operational_cost`, serta `product_recipe_details`).
  - `PUT /api/v1/products/:id/custom-components` — Sinkronisasi komponen custom (`product_custom_components`); komponen yang sudah direferensikan `transaction_custom_details` dinonaktifkan (`is_active = FALSE`) agar tidak merusak data historis.

---

## 3. File Backend & Frontend yang Berubah

- **Backend:**
  - `backend/src/features/outlets/` (`outlets.schema.js`, `outlets.repository.js`, `outlets.service.js`, `outlets.controller.js`, `outlets.routes.js`)
  - `backend/src/features/ingredients/` (`ingredients.schema.js`, `ingredients.repository.js`, `ingredients.service.js`, `ingredients.controller.js`, `ingredients.routes.js`)
  - `backend/src/features/products/` (`products.schema.js`, `products.repository.js`, `products.service.js`, `products.controller.js`, `products.routes.js`)
  - `backend/src/features/recipes/` (`recipes.schema.js`, `recipes.repository.js`, `recipes.service.js`, `recipes.controller.js`, `recipes.routes.js`)
- **Frontend:**
  - `frontend/src/services/api.ts` (penambahan method CRUD pada `outletsApi`, `ingredientsApi`, `productsApi`)
  - `frontend/src/data/outletStore.ts`, `frontend/src/hooks/useOutletStore.ts` (menghapus `localStorage` `kiyaku_outlets_v2` sebagai source of truth, menambah `*Async` API mutations)
  - `frontend/src/data/ingredientStore.ts`, `frontend/src/hooks/useIngredientStore.ts` (menghapus `localStorage` `kiyaku_ingredients_v1` sebagai source of truth, menambah `*Async` API mutations)
  - `frontend/src/data/productStore.ts`, `frontend/src/hooks/useProductStore.ts` (menghapus `localStorage` `kiyaku_products_v1` sebagai source of truth, sinkronisasi resep & komponen custom dari backend, menambah `*Async` API mutations)
  - `frontend/src/pages/KelolaGeraiPage.tsx`, `frontend/src/pages/ProdukHppPage.tsx`
  - `frontend/src/components/modals/OutletFormModal.tsx` (dukungan async `onSave` + perbaikan bug Rules of Hooks `if (!isOpen) return null`)
  - `frontend/src/components/produk-hpp/IngredientManagerSection.tsx`, `IngredientFormModal.tsx`, `IngredientPriceUpdateModal.tsx`, `ProductFormModal.tsx`, `ProductDeleteModal.tsx`

---

## 4. Bukti Pengujian PostgreSQL (`kiyaku_testing`)

Script `verify_master_data_pg.mjs` dijalankan terhadap backend `http://localhost:5700` yang terhubung ke `kiyaku_testing` (`tqbxzncfpikhkvbvuytj`) — exit code `0`:
1. **RBAC `KASIR`:** `POST /outlets`, `POST /ingredients`, `POST /products` ditolak dengan `403`. (**PASS**)
2. **Outlets CRUD & FK:** Create (`201`), duplicate code (`409`), update (`200`), status toggle (`200`), proteksi FK delete outlet `1` (`409`), delete outlet uji bersih di DB. (**PASS**)
3. **Ingredients CRUD & Duplicate:** Create (`201`), duplicate nama case-insensitive (`409`), update `latestUnitCost` `NUMERIC(15,4)` (`200`). (**PASS**)
4. **Products, Prices, Active Recipe, HPP & Snapshot Immutability:**
   - Create produk `CUSTOM` dengan harga `OFFLINE` & `SHOPEEFOOD` (`201`).
   - Simpan resep aktif (`yieldQuantity: 2`, `batchPackagingCost: 2000`, `batchOperationalCost: 1000`, `100 gram` bahan uji @ `20.0000`) -> `GET /products/:id/hpp` menghasilkan `baseHppExact: '1000.00'`, `packagingHppExact: '1000.00'`, `operationalHppExact: '500.00'`, `finalHppExact: '2500.00'`. (**PASS**)
   - Proteksi FK delete bahan baku yang dipakai resep (`409`) dan produk yang punya `transaction_details` historis (`409`). (**PASS**)
   - Update resep & overhead tidak mengubah `base_hpp_snapshot`, `hpp_snapshot`, dan `final_hpp_snapshot` pada `transaction_details` transaksi `COMPLETED` historis. (**PASS**)

---

## 5. Hasil Browser E2E (Playwright + Chrome)

Script `run_master_e2e.mjs` dijalankan terhadap `http://127.0.0.1:3005` + `http://localhost:5700` (`kiyaku_testing`) — exit code `0`:
1. **Outlet Create + PostgreSQL + Reload Persistence + No `localStorage`:** Buat outlet via UI `/kelola-gerai`, terverifikasi di `public.outlets`, `localStorage` tidak menyimpan `kiyaku_outlets_v2`, `kiyaku_ingredients_v1`, maupun `kiyaku_products_v1`, dan tetap tampil setelah `page.reload()`. (**PASS**)
2. **Ingredient Create + PostgreSQL Persistence:** Buat bahan baku via UI `/produk-hpp` tab Bahan Baku, terverifikasi di `public.ingredients`. (**PASS**)
3. **Product Create + Recipe + Re-Login Persistence:** Buat produk baru beserta baris resep dan harga jual via `ProductFormModal`, terverifikasi di `public.products`, `product_recipes`, dan `product_recipe_details`, lalu `sessionStorage.clear()` + login ulang `ADMIN_PUSAT` dan verifikasi produk & outlet tetap dimuat dari PostgreSQL. (**PASS**)
4. **Zero Console Errors & Unexpected HTTP >= 400:** `0` console errors, `0` unexpected HTTP >= 400. (**PASS**)

---

## 6. Regression Test & Keputusan atas `notes.test.js`

1. **Frontend TypeScript Check (`npm run lint` / `tsc --noEmit`):** **PASS** (0 errors)
2. **Frontend Vite Build (`npm run build`):** **PASS** (`built in 4.10s`)
3. **Backend ESLint (`npm run lint` / `eslint .`):** **PASS** (exit code `0`)
4. **Backend Vitest (`npx vitest run --no-file-parallelism`):**
   - **12/12 active suites PASS (89/94 total tests PASS):** `auth.test.js` (8/8), `users.test.js` (5/5), `accounts.test.js` (11/11), `transactions.test.js` (19/19), `recipes.test.js` (8/8), `correction-requests.test.js` (7/7), `reports-ai.test.js` (4/4), `products.test.js` (6/6), `cash-sessions.test.js` (3/3), `ingredients.test.js` (5/5), `outlets.test.js` (5/5), `health.test.js` (7/7), serta 1 parser unit test pada `notes.test.js`.
   - **Keputusan atas 5 kegagalan `src/features/notes/__tests__/notes.test.js`:**
     - Hasil audit pada `notes.routes.js` (baris 17: `requireRole('owner', 'employee')`) dan `notes.repository.js` (query ke tabel prototype UUID `order_notes`, `order_note_items`, `products.selling_price`, `id = ANY($1::uuid[])`, `findOpenCashSession`) membuktikan modul `notes` adalah **prototype lama yang sudah obsolete**.
     - Alur nota belum dibayar telah digantikan secara resmi oleh `transactions` berstatus `DRAFT` (Phase 5.16: `POST /api/v1/transactions`, `POST /api/v1/transactions/:id/complete`, `PATCH /api/v1/transactions/:id/cancel`), dan frontend tidak pernah memanggil `/api/v1/notes`.
     - Sesuai instruksi, `notes.test.js` **tidak dihapus dan tidak dikecualikan**; kegagalan 5 test tersebut didokumentasikan sebagai sisa test modul prototype obsolete.

---

## 7. Sisa Gap & Risiko

- Riwayat perubahan harga bahan baku (`ingredientStore.priceHistory`) masih bersifat in-memory sesi saat ini karena skema resmi `kiyaku_db.sql` tidak memiliki tabel `ingredient_price_histories` (hanya menyimpan `ingredients.latest_unit_cost`).
- Koneksi pooler Supabase testing sesekali dapat mengalami `ECONNRESET` pada koneksi idle apabila tidak di-retry di level client; penambahan retry ringan atau keepalive dapat dipertimbangkan sebelum deployment production.

---

## 8. Status Akhir

**PASS** — Seluruh operasi CRUD Master Data (`Outlets`, `Ingredients`, `Products`, `Product Prices`, `Recipes & Overhead HPP`, `Custom Components`) telah terintegrasi penuh ke backend Express dan terpersistensi di PostgreSQL `kiyaku_testing` tanpa mengandalkan `localStorage` sebagai sumber kebenaran.
