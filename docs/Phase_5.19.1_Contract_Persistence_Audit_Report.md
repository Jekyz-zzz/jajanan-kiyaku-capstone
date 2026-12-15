# Phase 5.19.1 — Frontend/Backend Contract & Persistence Audit Report

**Repository:** `C:\ASAH 2026\kiyaku`  
**Branch:** `integrate/backend`  
**Mode:** READ-ONLY Audit (Tidak ada perubahan source code selama audit)

---

## 1. Ringkasan Eksekutif

Audit menyeluruh terhadap kontrak endpoint, persistensi data, isolasi role/outlet, serta konsistensi POS & keuangan menemukan **7 ketidakcocokan kontrak API (Contract Mismatch)** pada integrasi Phase 5.19 serta beberapa modul operasional yang masih mengandalkan `localStorage` untuk operasi tulis (*write*). Seluruh temuan didokumentasikan secara rinci di bawah ini untuk dijadikan acuan perbaikan prioritas pada **Phase 5.19.2**.

---

## 2. Audit Endpoint Contract (Temuan Mismatch)

Perbandingan antara `frontend/src/services/api.ts` (+ halaman pemanggil) dengan route aktual backend Express:

| No | Area | Panggilan Frontend Saat Ini | Route / Kontrak Backend Aktual | Dampak |
|---|---|---|---|---|
| **C1** | **User Creation (`POST /users`)** | Mengirim `{ name, email, password, roleId, isActive, outletAssignments }` | `CreateUserSchema` (`users.schema.js`) hanya menerima `{ name, email, password, roleCode: 'ADMIN_PUSAT' \| 'KASIR', isActive, outlets: [{ outletId, isOutletAdmin }] }` (`.strict()`). | **400 ValidationError** saat membuat user baru. |
| **C2** | **User Activation / Deactivation** | `POST /users/:id/activate` dan `POST /users/:id/deactivate` | `PATCH /api/v1/users/:id/status` dengan body `{ isActive: boolean }` (`users.routes.js:26`). | **404 Route Not Found**. |
| **C3** | **User Outlet Assignment** | `PUT /users/:id/outlets` (`{ outletAssignments }`) | `POST /api/v1/users/:id/outlets` (`{ outletId, isOutletAdmin }`), `PATCH /api/v1/users/:id/outlets/:outletId` (`{ isOutletAdmin }`), dan `DELETE /api/v1/users/:id/outlets/:outletId` (`users.routes.js:27-33`). | **404 Route Not Found**. |
| **C4** | **User Profile Update (`PATCH /users/:id`)** | `usersApi.update(id, payload)` memanggil `PATCH /users/:id` | Backend **tidak memiliki** route `PATCH /api/v1/users/:id` (hanya `status` dan `outlets`). | **404 Route Not Found** saat edit nama/email/password user. |
| **C5** | **References Roles (`GET /references/roles`)** | `ManajemenAkunPage` memanggil `referencesApi.roles()` (`GET /references/roles`) dalam `Promise.all` | `references.routes.js` hanya menyediakan `/categories`, `/sales-channels`, `/payment-methods`, `/expense-categories`. | **404 Route Not Found** — memblokir loading awal `ManajemenAkunPage`. |
| **C6** | **Response Shape `GET /outlets` & `GET /accounts`** | `outletsApi.list()` mengharapkan `{ outlets: [] }`; `accountsApi.list()` mengharapkan `{ accounts: [] }` | `outlets.controller.js` mengembalikan `data: [...]` (array langsung); `accounts.controller.js` mengembalikan `data: [...]` (array langsung). | `outletStore.syncFromBackend()` menerima `outlets = undefined`. |
| **C7** | **Ingredients Authorization (`GET /ingredients`)** | `ProdukHppPage` memanggil `ingredientStore.syncFromBackend()` untuk semua role | `ingredients.routes.js:14` membatasi `requireRole('ADMIN_PUSAT')`. | `KASIR` memicu **403** di background saat membuka `/produk-hpp`. |

**Endpoint yang Sudah Cocok Kontraknya:**
- `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- `GET /api/v1/products`, `GET /api/v1/products/:id`, `GET /api/v1/products/:id/prices`, `GET /api/v1/products/:id/recipes`, `PATCH /api/v1/products/:id/recipes/:recipeId`, `GET /api/v1/products/:id/hpp`
- `GET /api/v1/cash-sessions/current`, `POST /api/v1/cash-sessions`, `POST /api/v1/cash-sessions/:id/close`
- `GET /api/v1/transactions`, `POST /api/v1/transactions`, `POST /api/v1/transactions/:id/complete`, `POST /api/v1/transactions/:id/cancel`, `POST /api/v1/transactions/:id/correction-requests`
- `GET /api/v1/expenses`, `POST /api/v1/expenses`, `POST /api/v1/expenses/:id/complete`, `POST /api/v1/expenses/:id/cancel`
- `GET /api/v1/correction-requests`, `GET /api/v1/correction-requests/:id`, `POST /api/v1/correction-requests/:id/approve`, `POST /api/v1/correction-requests/:id/reject`
- `GET /api/v1/reports/dashboard`, `/sales`, `/expenses`, `/daily`, `/financial`, `/hpp-margin`, dan `POST /api/v1/ai/ask`.

---

## 3. Audit Persistence (Klasifikasi Operasi)

| Komponen / Store | Operasi | Klasifikasi Aktual | Catatan Risiko |
|---|---|---|---|
| **AuthSession (`authStore`)** | Login, `/auth/me`, Logout | **Backend persisted** (JWT di `sessionStorage`) | Aman; tidak ada auto-login palsu. |
| **ManajemenAkunPage** | List, Create, Status, Outlets | **Backend persisted (TERBLOKIR C1–C5)** | Saat ini gagal karena mismatch route/payload. |
| **CashSessionAndCorrectionsPanel** | Open/Close Session, Approve/Reject Correction | **Backend persisted** | Terhubung penuh ke PostgreSQL. |
| **outletStore / KelolaGeraiPage** | List (`syncFromBackend`) | **Backend read (TERBLOKIR C6)** | `outlets` undefined karena array langsung. |
| **outletStore / KelolaGeraiPage** | Create, Edit, Toggle, Delete Outlet | **LocalStorage only** | Belum ada endpoint write backend. |
| **ingredientStore / ProdukHppPage** | List (`syncFromBackend`) | **Backend read (`ADMIN_PUSAT`)** | `KASIR` memicu 403 jika tidak diguard (`C7`). |
| **ingredientStore / ProdukHppPage** | Create, Update Price, Delete | **LocalStorage only** | Belum ada endpoint write backend. |
| **productStore / ProdukHppPage** | List, Prices, HPP (`ADMIN_PUSAT`) | **Backend read** | Sinkron dengan `finalHpp` backend. |
| **productStore / ProdukHppPage** | Create, Edit, Delete, Overhead Update UI | **LocalStorage only** | `productsApi.updateRecipeOverhead` tersedia di `api.ts` tetapi belum dipanggil dari modal form produk. |
| **transactionStore** | `syncFromBackend()` | **Backend read** | Mengambil `transactions`, `expenses`, dan `reports/financial`. |
| **NewTransactionModal** | `createTransaction()`, `updateDraft()` | **LocalStorage only** | Masih memanggil `useTransactionStore().createTransaction` lokal, **belum** memanggil `transactionsApi.createSale()` + `completeSale()`! |
| **NewExpenseModal** | `recordExpense()` | **LocalStorage only** | Masih memanggil `useTransactionStore().recordExpense` lokal, **belum** memanggil `expensesApi.create()` + `complete()`! |
| **FloatingAiAssistant** | `askFinancialAssistant` | **Backend persisted / live API** | Terhubung ke `POST /api/v1/ai/ask`. |

**Risiko Utama Ketidakkonsistenan Data:**
- Karena `NewTransactionModal` dan `NewExpenseModal` masih menulis ke `localStorage`, transaksi baru yang dibuat lewat modal tidak tersimpan di PostgreSQL dan akan hilang/tertimpa saat `transactionStore.syncFromBackend()` dijalankan.

---

## 4. Audit Role & Data Isolation

- **Terpenuhi di Route & Backend:**
  - `App.tsx` memblokir `/keuangan` dan `/manajemen-akun` untuk `KASIR`, serta hanya merender `<FloatingAiAssistant />` untuk `ADMIN_PUSAT`.
  - `DashboardPage.tsx` menyembunyikan `<AiInsightsCard />` untuk `KASIR`.
  - Backend menolak akses `KASIR` pada `/accounts`, `/ingredients`, `/recipes`, `/reports/financial`, `/reports/hpp-margin`, dan `/ai/ask` (`403 ERR_AUTH_002`).
- **Temuan UI Minor:**
  - `TopNavigation.tsx` dan `MobileNavigation.tsx` masih menampilkan link menu `/keuangan` dan `/manajemen-akun` kepada `KASIR` (walau saat diklik langsung diarahkan ulang ke `/dashboard`). Sebaiknya disembunyikan berdasarkan `isAdminPusat`.
- **Keamanan Storage:** Password tidak pernah disimpan di `sessionStorage` maupun `localStorage`.

---

## 5. Audit POS & Financial Consistency

- **Backend:** Seluruh aturan cash session wajib `OPEN`, `SALE`/`EXPENSE` atomik, `DRAFT`/`CANCELLED` tidak dihitung, reversal + replacement tanpa double count, `final_hpp_snapshot` termasuk overhead, WhatsApp menggunakan harga `OFFLINE` dengan ongkir terpisah, dan saldo resmi dari `v_account_balances` **sudah terverifikasi PASS** pada Phase 5.15–5.18.
- **Frontend Gap:**
  - `NewTransactionModal` dan `NewExpenseModal` belum disambungkan ke `transactionsApi` dan `expensesApi`.
  - `ReceiptDetailModal` belum memiliki tombol pengajuan koreksi (`POST /api/v1/transactions/:id/correction-requests`) untuk `Admin Outlet` pada transaksi `COMPLETED`.

---

## 6. Hasil Test Baseline (Sebelum Perbaikan)

- **Frontend `tsc --noEmit` (`npm run lint`):** PASS (0 errors).
- **Frontend `vite build` (`npm run build`):** PASS (`dist/` built in 2.00s).
- **Backend `eslint .` (`npm run lint`):** PASS (0 errors).
- **Backend Active Vitest Suites (12 active files):** 88/88 PASS.

---

## 7. Daftar Perbaikan Berdasarkan Prioritas (Untuk Phase 5.19.2)

1. **Prioritas P0 (Contract Fixes):**
   - Perbaiki `usersApi` di `api.ts` dan `ManajemenAkunPage.tsx` + `AccountFormModal.tsx`:
     - `create`: kirim `{ name, email, password, roleCode, isActive, outlets }` (hapus pemanggilan `GET /references/roles`, gunakan konstanta `ADMIN_PUSAT` / `KASIR`).
     - `updateStatus`: gunakan `PATCH /users/:id/status` (`{ isActive }`).
     - `assignOutlet` / `updateOutletAdmin` / `removeOutlet`: gunakan `POST /users/:id/outlets`, `PATCH /users/:id/outlets/:outletId`, dan `DELETE /users/:id/outlets/:outletId`.
     - Hilangkan asumsi `PATCH /users/:id` karena backend tidak menyediakannya (atau tampilkan info bahwa edit profil user belum didukung backend).
   - Perbaiki `outletsApi.list()` dan `accountsApi.list()` di `api.ts` & `outletStore.ts` agar membaca array langsung dari `res.data.data`.
   - Guard `ingredientStore.syncFromBackend()` di `ProdukHppPage.tsx` agar hanya dipanggil ketika `isAdminPusat === true`.
2. **Prioritas P1 (POS & Expense Persistence):**
   - Hubungkan `NewTransactionModal.tsx` ke `transactionsApi.createSale()` (+ `completeSale()` jika bukan draft) menggunakan `cashSessionsApi.current(outletId)` dan `referencesApi.salesChannels()` / `paymentMethods()`.
   - Hubungkan `NewExpenseModal.tsx` ke `expensesApi.create()` + `expensesApi.complete()`.
   - Tambahkan aksi pengajuan koreksi (`transactionsApi.submitCorrection()`) pada `ReceiptDetailModal.tsx` untuk `Admin Outlet` / `ADMIN_PUSAT`.
3. **Prioritas P2 (UI RBAC Navigation Polish):**
   - Sembunyikan menu `/keuangan` dan `/manajemen-akun` pada `TopNavigation.tsx` dan `MobileNavigation.tsx` ketika `!isAdminPusat`.
