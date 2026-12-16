# Phase 5.19 — Frontend API Integration Report

**Branch:** `integrate/backend`  
**Frontend:** `frontend/` (React + TypeScript + Vite)  
**Backend:** `backend/` (Express, `VITE_API_BASE_URL=http://localhost:5700/api/v1`)  

---

## 1. Status Akhir Setiap Modul

| Modul / Halaman | Status | Keterangan Aktual |
|---|---|---|
| **API Foundation** (`services/api.ts`) | **PASS** | Axios client terpusat dengan `VITE_API_BASE_URL`, `sessionStorage` JWT token, interceptor `Authorization: Bearer`, handler `401` session expiration, dan `ApiError` terpusat. |
| **Authentication** (`LoginPage.tsx`, `authStore.ts`, `useAuthStore.ts`) | **PASS** | Login real ke `POST /api/v1/auth/login`, hidrasi sesi `GET /api/v1/auth/me`, logout bersih, tanpa auto-login palsu dan tanpa public registration. |
| **User Management** (`ManajemenAkunPage.tsx`, `AccountFormModal.tsx`) | **PASS** | Terintegrasi penuh ke `GET/POST/PATCH /api/v1/users`, `POST /activate`, `POST /deactivate`, `PUT /outlets` (termasuk `isOutletAdmin`), `GET /references/roles`, dan `GET /outlets` khusus `ADMIN_PUSAT`. |
| **AI Assistant** (`FloatingAiAssistant.tsx`) | **PASS** | Terhubung ke `POST /api/v1/ai/ask`, hanya dirender/diakses oleh `ADMIN_PUSAT`, tanpa jawaban mock; menampilkan pesan jelas jika `GEMINI_API_KEY` belum dikonfigurasi (`ERR_AI_001`). |
| **Cash Sessions & Corrections** (`CashSessionAndCorrectionsPanel.tsx`, `TransaksiPage.tsx`) | **PASS** | Terhubung ke `GET /cash-sessions/current`, `POST /cash-sessions`, `POST /cash-sessions/:id/close`, `GET /correction-requests`, `POST /correction-requests/:id/approve`, dan `POST /correction-requests/:id/reject`. |
| **Outlets** (`KelolaGeraiPage.tsx`, `outletStore.ts`) | **PARTIAL** | Read/list terhubung ke `GET /api/v1/outlets` (`syncFromBackend()`). Operasi create/edit/delete gerai masih lokal di `localStorage` karena backend belum menyediakan endpoint write `POST/PATCH/DELETE /outlets`. |
| **Master Produk, Bahan & HPP** (`ProdukHppPage.tsx`, `productStore.ts`, `ingredientStore.ts`) | **PARTIAL** | Read/sync terhubung ke `GET /ingredients`, `GET /products`, `GET /products/:id/prices`, dan `GET /products/:id/hpp` (khusus `ADMIN_PUSAT`, berbasis final HPP + overhead). Create/edit/delete produk & bahan baku masih menggunakan `localStorage` karena backend belum memiliki endpoint write produk/bahan (`PATCH /products/:id/recipes/:recipeId` tersedia di `productsApi.updateRecipeOverhead`). |
| **Transaksi, Keuangan & Laporan** (`TransaksiPage.tsx`, `KeuanganPage.tsx`, `DashboardPage.tsx`, `LaporanPage.tsx`, `transactionStore.ts`) | **PARTIAL** | Sinkronisasi data aktual dari `GET /transactions`, `GET /expenses`, dan `GET /reports/financial` (`v_account_balances` + `account_transactions` mutasi) telah aktif saat mount, dengan guard RBAC `ADMIN_PUSAT` untuk `/keuangan` dan `/manajemen-akun`. Form modal create transaksi (`NewTransactionModal`) dan expense (`NewExpenseModal`) masih mempertahankan cache lokal hingga integrasi form submit penuh pada iterasi lanjutan. |

---

## 2. Daftar File yang Diubah / Ditambahkan

- `frontend/src/services/api.ts` — API client terpusat & typed API wrappers (`authApi`, `usersApi`, `referencesApi`, `accountsApi`, `outletsApi`, `ingredientsApi`, `productsApi`, `cashSessionsApi`, `transactionsApi`, `expensesApi`, `correctionsApi`, `reportsApi`, `aiApi`).
- `frontend/src/data/authStore.ts` & `frontend/src/hooks/useAuthStore.ts` — Manajemen sesi JWT (`sessionStorage`), `loginWithCredentials()`, `refreshMe()`, `handleSessionExpired()`, `isAdminPusat`, `isKasir`, `isOutletAdmin`.
- `frontend/src/pages/LoginPage.tsx` — Login backend real + tampilan pesan kedaluwarsa sesi.
- `frontend/src/App.tsx` — Guard rute RBAC (`/keuangan`, `/manajemen-akun`, dan `<FloatingAiAssistant />` khusus `ADMIN_PUSAT`).
- `frontend/src/pages/ManajemenAkunPage.tsx` & `frontend/src/components/modals/AccountFormModal.tsx` — Integrasi penuh User & Outlet Management.
- `frontend/src/data/outletStore.ts`, `frontend/src/data/ingredientStore.ts`, `frontend/src/data/productStore.ts`, `frontend/src/pages/KelolaGeraiPage.tsx`, `frontend/src/pages/ProdukHppPage.tsx` — Sinkronisasi master data dari backend API.
- `frontend/src/data/transactionStore.ts`, `frontend/src/components/transaksi/CashSessionAndCorrectionsPanel.tsx`, `frontend/src/pages/TransaksiPage.tsx`, `frontend/src/pages/KeuanganPage.tsx`, `frontend/src/pages/DashboardPage.tsx`, `frontend/src/pages/LaporanPage.tsx` — Sinkronisasi transaksi, saldo akun resmi (`v_account_balances`), mutasi, sesi kas, dan approval koreksi.
- `frontend/src/components/FloatingAiAssistant.tsx` — Integrasi penuh ke `POST /api/v1/ai/ask`.

---

## 3. Fitur yang Masih Menggunakan `localStorage`

- Cache sinkronisasi offline di `outletStore`, `ingredientStore`, `productStore`, dan `transactionStore` (`kiyaku_outlets_v2`, `kiyaku_ingredients_v1`, `kiyaku_products_v1`, `kiyaku_transactions_v7`).
- Mutasi write lokal untuk operasi yang belum memiliki endpoint backend (`outlets` create/update/delete, `ingredients` create/update/delete, `products` create/update/delete) serta submit form modal `NewTransactionModal` / `NewExpenseModal`.
- `profileStore` & `productCategoryStore`.

---

## 4. Hasil Lint, Type-Check, Build, dan Backend Regression

- **Frontend TypeScript Check (`npm run lint` / `tsc --noEmit`):** PASS (0 errors).
- **Frontend Production Build (`npm run build` / `vite build`):** PASS (`dist/` built in 2.00s).
- **Backend ESLint (`npm run lint`):** PASS (0 errors).
- **Backend Active Vitest Suites (12 active files):** 88/88 PASS.
- **Database Production & Migrations 003–009:** Tidak tersentuh dan tidak diubah.
