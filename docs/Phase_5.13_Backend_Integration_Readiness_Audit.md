# Phase 5.13 — Backend Integration Readiness Audit

- **Repository:** `C:\ASAH 2026\kiyaku`
- **Branch:** `integrate/backend`
- **Database Testing Baseline:** Supabase `kiyaku_testing` (`tqbxzncfpikhkvbvuytj`, PostgreSQL 17.12, pasca-migrasi `003`–`008`: 28 tabel, 1 view `v_account_balances`, 13 function, 21 trigger, 5 sales channels)
- **Tanggal Audit:** 2026-12-15

---

## 1. Executive Summary

- **Bisa Langsung Diintegrasikan (`READY` — Read-Only & Auth):**
  - `GET /healthz`, `GET /readyz`
  - `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
  - `GET /api/v1/accounts/balances`, `GET /api/v1/accounts/:id/mutations` *(untuk fitur Tiga Akun Keuangan read-only)*
  - `GET /api/v1/outlets`, `GET /api/v1/outlets/:id`
  - `GET /api/v1/ingredients`, `GET /api/v1/ingredients/:id`
  - `GET /api/v1/products`, `GET /api/v1/products/:id`, `GET /api/v1/products/:id/prices`
  - `GET /api/v1/products/:id/recipes`, `/:recipeId`, `/custom-components`, `/hpp`
- **Harus Diselesaikan Dahulu Sebelum Integrasi Frontend Operasional:**
  - `cash-sessions` (adaptasi ke tabel baru `public.cash_sessions` + gate Admin Outlet `OUTLET_ADMIN_NOT_READY`)
  - `transactions` / `expenses` (adaptasi dari `DELETE` & kolom prototype ke alur atomik `DRAFT → account_transactions → COMPLETED`)
  - `notes` / POS Open Bill (adaptasi dari `order_notes` prototype ke `transactions` `DRAFT → COMPLETED` + `payments` + `shipping_fee`)
  - `reports` & `ai` (adaptasi `reports.repository.js` ke 28 tabel resmi + filter `outletId` + HPP multi-channel)
  - Endpoint CRUD master yang belum ada: pengelolaan `users` & `user_outlets` (Admin Outlet), `categories`, `sales_channels`, `payment_methods`, `expense_categories`, serta `transaction_correction_requests`.
- **Penghambat Utama Integrasi Frontend Saat Ini:**
  1. `frontend/src/data/authStore.ts` masih memakai simulasi `localStorage` (`{ isLoggedIn: true }` default) tanpa JWT Bearer interceptor pada `frontend/src/services/api.ts`.
  2. `frontend/src/services/api.ts` memanggil endpoint placeholder (`/dashboard/sales`, `/transactions/recent`, `/dashboard/ai-insights`) yang belum ada di backend, lalu diam-diam fallback ke `mockData.ts`.
  3. Seluruh operasional POS, keuangan, produk, dan outlet frontend masih memakai `localStorage` store (`transactionStore.ts`, `productStore.ts`, `ingredientStore.ts`, `outletStore.ts`, `productCategoryStore.ts`).

---

## 2. Backend Architecture Status

| Aspek | Status | Bukti & Temuan |
|---|---|---|
| Struktur & ESM (`type: "module"`) | **READY** | Pemisahan `routes → controller → service → repository → schema` konsisten di `backend/src/features/` |
| Express Init & Lifecycle | **READY** | `backend/src/app.js` & `backend/src/server.js` (graceful shutdown `SIGINT`/`SIGTERM` + `pool.end()`) |
| Environment & DB Pool | **READY** | `backend/src/shared/env.js` (Zod), `backend/src/shared/db.js` (`pg.Pool` max 15, TLS `rejectUnauthorized: true` + `prod-ca-2021.crt`) |
| Logging, Validation, Error Envelope | **READY** | Pino (`logger.js`), Zod (`validate.js`), `AppError` envelope (`errors.js`) tanpa membocorkan SQL/stack trace |
| CORS | **READY** | `cors` whitelist dari `env.CORS_ORIGINS` (`ERR_CORS_001`) |
| Security Headers, Rate Limiting, Body Limit | **PARTIAL** | `express.json()` memakai limit default tanpa explicit `limit`, dan belum ada `helmet` maupun rate limiter (`express-rate-limit`) pada `/api/v1/auth/login` |

---

## 3. Authentication & Authorization Status

| Aspek | Status | Bukti |
|---|---|---|
| Login (`POST /api/v1/auth/login`) & `/me` | **READY** | `auth.routes.js`, `auth.service.js`, `auth.repository.js` (query `public.users`, `public.roles`, `public.user_outlets`, `public.outlets`) |
| Password Hashing & Inactive User Block | **READY** | `bcryptjs.compare`, blokir `isActive !== true` (`403 ERR_AUTH_002`) |
| Role Resmi (`ADMIN_PUSAT`, `KASIR`) | **READY** | `ALLOWED_AUTH_ROLES` di `auth.middleware.js`; tidak ada public registration |
| Akun DB Runtime Non-ReadOnly | **BLOCKED** | `backend/.env` memakai `kiyaku_readonly` (cukup untuk read-only, tetapi akan gagal pada endpoint tulis Phase 6; perlu akun runtime `SELECT/INSERT/UPDATE`) |
| Admin Outlet (`is_outlet_admin`) & User Provisioning API | **NOT IMPLEMENTED** | Tabel & kolom sudah ada di `kiyaku_testing` (`004`), tetapi endpoint pembuatan user (`ADMIN_PUSAT`), penetapan `user_outlets.is_outlet_admin`, dan helper `assertOutletAccess` belum diimplementasikan |

---

## 4. Master Data API Matrix

| Resource | Status | Endpoint Tersedia / Keterangan |
|---|---|---|
| **Accounts & Balances** | **READY** (Read) | `GET /api/v1/accounts/balances` (`v_account_balances`), `GET /api/v1/accounts/:id/mutations` (`ADMIN_PUSAT`) |
| **Outlets** | **READY** (Read) | `GET /api/v1/outlets`, `GET /api/v1/outlets/:id` (outlet scoping `KASIR` via `user_outlets`) |
| **Ingredients** | **READY** (Read) | `GET /api/v1/ingredients`, `GET /api/v1/ingredients/:id` (`ADMIN_PUSAT`, `latestUnitCostExact`) |
| **Products & Prices** | **READY** (Read) | `GET /api/v1/products`, `GET /api/v1/products/:id`, `GET /api/v1/products/:id/prices` (scoping `outlet_products` + `user_outlets`) |
| **Recipes & Base HPP** | **READY** (Read) | `GET /api/v1/products/:id/recipes`, `/:recipeId`, `/custom-components`, `/hpp` (`fn_get_product_base_hpp`) |
| **Categories, Sales Channels, Payment Methods, Expense Categories** | **NOT IMPLEMENTED** | Belum ada router/endpoint khusus (baru dipakai lewat JOIN di `products`/`accounts`) |
| **Users & `user_outlets` Management** | **NOT IMPLEMENTED** | Belum ada endpoint CRUD akun & penetapan `is_outlet_admin` oleh `ADMIN_PUSAT` |

---

## 5. Operational API Matrix

| Fitur | Status | Alasan & Bukti |
|---|---|---|
| **Cash Sessions** (`/api/v1/cash-sessions/*`) | **BLOCKED** | Tabel `cash_sessions` sudah ada di `kiyaku_testing` (`005`), tetapi `cash-sessions.routes.js` masih `requireRole('owner')` dan repository memakai query prototype tanpa `outlet_id` & gate `OUTLET_ADMIN_NOT_READY` |
| **Expenses** (`POST /api/v1/expenses`) | **BLOCKED** | `transactions.routes.js` masih `requireRole('owner')` & `transactions.repository.js` menulis ke kolom prototype (`type`, `payment_method`, `amount`) |
| **Transaction Delete** (`DELETE /api/v1/transactions/:id`) | **BLOCKED** | Melakukan hard `DELETE` yang ditolak trigger `fn_protect_final_transaction()`; harus diganti pembatalan `DRAFT → CANCELLED` |
| **POS Notes / Open Bill** (`/api/v1/notes/*`) | **BLOCKED** | `notes.routes.js` masih `requireRole('owner','employee')`; `notes.repository.js` memakai `order_notes`, `order_note_items`, `uuid`, `products.selling_price` |
| **Transaction Correction Workflow** | **NOT IMPLEMENTED** | Tabel `transaction_correction_requests` (`007`) & kolom koreksi (`006`) sudah ada di `kiyaku_testing`, tetapi endpoint pengajuan/approval/eksekusi belum dibuat |
| **WhatsApp `shipping_fee` & `shipping_subsidy`** | **NOT IMPLEMENTED / NEEDS VALIDATION** | Kolom sudah ada di `006`, tetapi belum dipakai di API; perlakuan laporan laba atas `shipping_subsidy` + `EXPENSE` kurir masih `NEEDS TECHNICAL VALIDATION` |

---

## 6. Reports & Analytics Status

| Fitur | Status | Bukti |
|---|---|---|
| `GET /api/v1/reports/daily` | **PARTIAL** (RBAC **READY**, Repo **BLOCKED**) | `reports.routes.js` sudah `requireRole('ADMIN_PUSAT')`, tetapi `reports.repository.js` masih mengquery kolom prototype `transactions.type`, `cash_sessions` lama, dan tanpa filter `outletId` |
| `POST /api/v1/ai/ask` | **PARTIAL** (RBAC **READY**, Deps **BLOCKED**) | `ai.routes.js` sudah `requireRole('ADMIN_PUSAT')`, tetapi `ai.service.js` memanggil `reports.service.js` prototype (`getDailySummary`, `getProductsHpp`) |
| Sales / Expense / Cash Session / Multi-Channel HPP Reports | **NOT IMPLEMENTED** | Belum ada endpoint laporan khusus multi-channel (`OFFLINE`, `WHATSAPP`, `GOFOOD`, `GRABFOOD`, `SHOPEEFOOD`) |
| Analytics Streamlit (`dashboardAnalitik/`) | **READY** | Terpisah & terhubung via `analytics_financial_entries` (`003`) |

---

## 7. Frontend Integration Readiness Matrix

| Modul Frontend (`frontend/src/`) | Status | Keterangan |
|---|---|---|
| `services/api.ts` | **PARTIAL** | Sudah ada Axios instance (`VITE_API_BASE_URL` / `/api/v1`), tetapi belum menyisipkan `Authorization: Bearer` dan memakai path prototype (`/transactions/recent`, `/dashboard/*`) dengan fallback mock |
| `data/authStore.ts` | **BLOCKED** | Masih memakai `localStorage` dengan default `{ isLoggedIn: true }` tanpa JWT |
| `KeuanganPage.tsx` (Tiga Akun Keuangan) | **READY (Backend)** | Backend `GET /api/v1/accounts/balances` & `/:id/mutations` sudah siap langsung disambungkan |
| `KelolaOutletPage` / `ManajemenAkunPage` | **PARTIAL** | Backend `GET /outlets` sudah siap; endpoint CRUD `users` & `user_outlets` belum tersedia |
| `ProdukHppPage` & `BahanBakuPage` | **READY (Read Backend)** | `GET /ingredients`, `GET /products`, `GET /products/:id/prices`, `GET /products/:id/recipes` & `/hpp` siap; perlu menjaga biaya kemasan & operasional frontend agar tidak tertimpa base HPP |
| `TransaksiPage` / `LaporanPage` | **BLOCKED** | Menunggu adaptasi `cash-sessions`, `notes`, `expenses`, dan `reports` backend |

---

## 8. Database Compatibility Findings (`kiyaku_testing` 28 Tabel)
- Seluruh 6 modul Phase 3–5.3 (`auth`, `accounts`, `outlets`, `ingredients`, `products`, `recipes`) sudah kompatibel penuh dengan `BIGINT` (`::text`), `NUMERIC(15,2)` (`*Exact`), `v_account_balances`, dan `fn_get_product_base_hpp(bigint, date)`.
- Seluruh 4 modul legacy (`cash-sessions`, `transactions`, `notes`, `reports`) + `ai` belum kompatibel dengan schema 28 tabel karena masih merujuk `order_notes`, `order_note_items`, `transactions.type`, `products.selling_price`, dan `::uuid[]`.

---

## 9. Security & Financial Integrity Findings
- **Kelebihan:** `auth.middleware.js` ketat membatasi `ADMIN_PUSAT`/`KASIR`, tidak ada public registration, `fn_protect_final_transaction()` & `validate_transaction_completion()` utuh, `db.js` memakai TLS `rejectUnauthorized: true`.
- **Catatan Risiko:**
  1. RLS nonaktif di DB sehingga seluruh query endpoint baru wajib menegakkan `outlet_id` & `is_outlet_admin`.
  2. Belum ada `helmet`, request body size limit eksplisit, atau rate limiting pada `/api/v1/auth/login`.
  3. Diperlukan akun PostgreSQL runtime khusus (`kiyaku_runtime`) sebelum endpoint tulis diaktifkan, terpisah dari `kiyaku_readonly` dan akun migrasi DDL.

---

## 10. Existing Tests and Test Results
- **`npm run lint` (`eslint .` di `backend/`):** **PASS** (`LINT_EXIT=0`).
- **8 Suite Unit Test Aktif (`npx vitest run`):** **PASS — `Test Files 8 passed (8)`, `Tests 53 passed (53)`**:
  - `health.test.js` (`7`), `auth.test.js` (`8`), `accounts.test.js` (`11`), `outlets.test.js` (`5`), `ingredients.test.js` (`5`), `products.test.js` (`6`), `recipes.test.js` (`7`), `reports-ai.test.js` (`4` — memakai in-memory mock repo).
- **Suite Legacy Prototype (`cash-sessions.test.js`, `notes.test.js`, `transactions.test.js`):** **NOT READY / FAIL pada middleware JWT** karena masih memakai token role `owner`/`employee` dan mock schema prototype (tidak dijalankan dalam 8 suite aktif di atas).

---

## 11. Critical Blockers
1. Modul operasional (`cash-sessions`, `transactions`, `notes`, `reports`) masih memakai SQL prototype yang tidak kompatibel dengan 28 tabel `kiyaku_testing`.
2. Belum ada endpoint CRUD `users` & `user_outlets` (untuk provisioning akun & `is_outlet_admin` oleh `ADMIN_PUSAT`).
3. Belum ada data uji `users` & `user_outlets` di `kiyaku_testing` serta belum ada akun DB runtime (`kiyaku_runtime`) non-read-only untuk pengujian tulis.
4. Frontend `authStore.ts` & `api.ts` belum terhubung ke JWT Bearer auth.

---

## 12. Recommended Implementation Order (Paling Efisien)
1. **Tahap 1 — Users, Admin Outlet & Reference Master API:** Tambah endpoint `users` + `user_outlets` (`is_outlet_admin`), `assertOutletAccess()`, serta endpoint master ringan (`categories`, `sales_channels`, `payment_methods`, `expense_categories`).
2. **Tahap 2 — Integrasi Frontend Tahap Awal (Auth + Read-Only):** Sambungkan `LoginPage`/`authStore.ts`/`api.ts` ke JWT `/api/v1/auth/login` + `/me`, lalu sambungkan `KeuanganPage` (Tiga Akun Keuangan), `Outlets`, `Ingredients`, dan `Products/Recipes` read-only.
3. **Tahap 3 — Cash Sessions & Gate Admin Outlet:** Adaptasi `cash-sessions` ke tabel `cash_sessions` + gate `OUTLET_ADMIN_NOT_READY`.
4. **Tahap 4 — Transactions (`EXPENSE`) & Notes (`DRAFT → COMPLETED` + `shipping_fee`):** Adaptasi penuh ke `transactions`, `transaction_details`, `payments`, `account_transactions`, dan pembatalan `DRAFT → CANCELLED`.
5. **Tahap 5 — Transaction Correction Workflow:** Implementasi `transaction_correction_requests` + Full Reversal (`BALANCE_ADJUSTMENT`) + Replacement.
6. **Tahap 6 — Reports & AI Assistant + Integrasi Frontend Penuh:** Tulis ulang `reports.repository.js` (filter `outletId`, multi-channel HPP, `discrepancyHistory`) dan sambungkan seluruh modul operasional frontend + E2E live testing di `kiyaku_testing`.

---

## 13. Daftar File & Endpoint yang Diverifikasi
- **Verified `READY`:** `backend/src/app.js`, `backend/src/server.js`, `backend/src/shared/{env,db,auth.middleware,errors,logger,validate}.js`, `backend/src/features/{auth,accounts,outlets,ingredients,products,recipes}/*` + `GET /healthz`, `/readyz`.
- **Verified `PARTIAL`:** `backend/src/features/reports/reports.routes.js`, `backend/src/features/ai/ai.routes.js`, `frontend/src/services/api.ts`.
- **Verified `BLOCKED` (Prototype SQL/Auth):** `backend/src/features/{cash-sessions,transactions,notes}/*`, `backend/src/features/reports/reports.repository.js`, `frontend/src/data/authStore.ts`.
