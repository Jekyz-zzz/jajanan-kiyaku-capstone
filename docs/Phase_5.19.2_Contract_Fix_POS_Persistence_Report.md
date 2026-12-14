# Phase 5.19.2 — Frontend Contract Fix & POS Persistence Report

**Repository:** `C:\ASAH 2026\kiyaku`  
**Branch:** `integrate/backend`  
**Database Target Tested:** Supabase `kiyaku_testing` (`tqbxzncfpikhkvbvuytj`)  

---

## 1. Perbaikan Kontrak API (P0: C1–C7 + Temuan Tambahan)

| Kode | Perbaikan yang Diterapkan | Endpoint & Payload Aktual |
|---|---|---|
| **C1** | `usersApi.create()` mengirim `roleCode` (`ADMIN_PUSAT` \| `KASIR`) dan `outlets: [{ outletId, isOutletAdmin }]` sesuai `CreateUserSchema`. | `POST /api/v1/users` |
| **C2** | `usersApi.updateStatus(id, isActive)` menggantikan `/activate` & `/deactivate`. | `PATCH /api/v1/users/:id/status` (`{ isActive }`) |
| **C3** | `usersApi.assignOutlet`, `updateOutletAdmin`, `removeOutlet` menggantikan `PUT /users/:id/outlets`. | `POST /users/:id/outlets`, `PATCH /users/:id/outlets/:outletId`, `DELETE /users/:id/outlets/:outletId` |
| **C4** | Menghapus `PATCH /users/:id` dari `api.ts`; pada mode edit di `AccountFormModal`, input `name`, `email`, dan `roleCode` dikunci read-only dan hanya penempatan outlet + `isOutletAdmin` yang dapat diperbarui. | Tidak memanggil `PATCH /users/:id` |
| **C5** | Menghapus `referencesApi.roles()` (`GET /references/roles`); menggunakan role aktual `ADMIN_PUSAT` dan `KASIR` langsung. | — |
| **C6** | Menyesuaikan `outletsApi.list()` dan `accountsApi.list()` agar membaca array langsung (`res.data.data`), serta mengoreksi endpoint accounts ke `/accounts/balances` dan `/accounts/:id/mutations`. | `GET /api/v1/outlets`, `GET /api/v1/accounts/balances`, `GET /api/v1/accounts/:id/mutations` |
| **C7** | `ProdukHppPage.tsx` hanya memanggil `ingredientStore.syncFromBackend()` ketika `isAdminPusat === true`. | `GET /api/v1/ingredients` (`ADMIN_PUSAT` only) |
| **Bug E2E** | Memperbaiki `ForbiddenError` di `ai.service.js` dan `user.id ?? user.sub` di `transactions.service.js`, `correction-requests.service.js`, & `reports.service.js` agar `req.user.id` dari `auth.middleware.js` terbaca dengan benar. | `POST /api/v1/transactions`, `POST /api/v1/expenses`, `POST /api/v1/transactions/:id/correction-requests` |

---

## 2. Integrasi POS Persistence (P1) & Navigation RBAC (P2)

- **`NewTransactionModal.tsx`:** Terhubung ke `cashSessionsApi.current(outletId)`, `referencesApi.salesChannels()`, `referencesApi.paymentMethods()`, `transactionsApi.createSale()`, `transactionsApi.updateSale()`, dan `transactionsApi.completeSale()`. Transaksi tidak dianggap berhasil sebelum konfirmasi backend, lalu menyinkronkan `transactionStore.syncFromBackend()`.
- **`NewExpenseModal.tsx`:** Menambahkan pemilih `INTERNAL` (Kas Internal → `OUT` ledger) vs `EXTERNAL` (Dana Eksternal/Pribadi → 0 ledger, 0 payment), terhubung ke `expensesApi.create()` + `expensesApi.complete()`.
- **`ReceiptDetailModal.tsx`:** Menyembunyikan ringkasan HPP & Laba Kotor dari `KASIR`, dan menambahkan aksi pengajuan koreksi (`POST /api/v1/transactions/:id/correction-requests`) khusus untuk `Admin Outlet` / `ADMIN_PUSAT` pada transaksi `COMPLETED`.
- **`TopNavigation.tsx` & `MobileNavigation.tsx`:** Menu `/keuangan` dan `/manajemen-akun` hanya ditampilkan untuk `ADMIN_PUSAT` (selain proteksi rute di `App.tsx` dan RBAC backend).

---

## 3. Status Persistensi Masing-Masing Modul

| Modul | Status Persistensi | Status Akhir |
|---|---|---|
| **Auth (`authStore`, `LoginPage`)** | Backend persisted (JWT `sessionStorage`) | **PASS** |
| **User Management (`ManajemenAkunPage`)** | Backend persisted (`create`, `status`, `outlets`) | **PASS** *(Edit nama/email/password belum tersedia di backend)* |
| **Cash Sessions & Corrections (`CashSessionAndCorrectionsPanel`, `ReceiptDetailModal`)** | Backend persisted | **PASS** |
| **POS SALE & EXPENSE (`NewTransactionModal`, `NewExpenseModal`)** | Backend persisted (`DRAFT`, `PATCH`, `COMPLETE`) | **PASS** |
| **Reports & AI (`DashboardPage`, `LaporanPage`, `KeuanganPage`, `FloatingAiAssistant`)** | Backend read/API grounded | **PASS** |
| **Outlets, Ingredients, Products (`KelolaGeraiPage`, `ProdukHppPage`)** | Backend read + `localStorage` write fallback | **PARTIAL** *(Menunggu endpoint write master backend)* |

**Catatan Migrasi Data `localStorage`:** Data transaksi/draft lama yang mungkin masih tersimpan di `localStorage` pengguna tidak dihapus atau diunggah otomatis secara massal untuk mencegah risiko duplikasi atau kegagalan validasi sesi kas; sinkronisasi backend menggantikan tampilan daftar aktif dengan data resmi database saat login.

---

## 4. Endpoint Backend yang Masih Dibutuhkan (Untuk Fase Lanjutan)

1. `PATCH /api/v1/users/:id` — Pembaruan profil dasar (`name`, `email`, reset password) oleh `ADMIN_PUSAT`.
2. `POST / PATCH / DELETE /api/v1/outlets` — CRUD gerai oleh `ADMIN_PUSAT`.
3. `POST / PATCH / DELETE /api/v1/ingredients` — CRUD bahan baku & update harga beli oleh `ADMIN_PUSAT`.
4. `POST / PATCH / DELETE /api/v1/products` — CRUD produk & resep oleh `ADMIN_PUSAT`.

---

## 5. Perubahan File

- **Frontend:** `src/services/api.ts`, `src/data/outletStore.ts`, `src/pages/ProdukHppPage.tsx`, `src/components/modals/AccountFormModal.tsx`, `src/pages/ManajemenAkunPage.tsx`, `src/components/modals/NewTransactionModal.tsx`, `src/components/modals/NewExpenseModal.tsx`, `src/components/modals/ReceiptDetailModal.tsx`, `src/components/navigation/TopNavigation.tsx`, `src/components/navigation/MobileNavigation.tsx`.
- **Backend (Bugfix dari temuan E2E):** `src/features/ai/ai.service.js`, `src/features/transactions/transactions.service.js`, `src/features/correction-requests/correction-requests.service.js`, `src/features/reports/reports.service.js`.

---

## 6. Hasil Pengujian

- **Frontend TypeScript Check (`npm run lint` / `tsc --noEmit`):** PASS (0 errors).
- **Frontend Production Build (`npm run build` / `vite build`):** PASS (`dist/` built in 1.76s).
- **HTTP + PostgreSQL E2E Contract & Persistence Tests (`kiyaku_testing`):** 5/5 PASS (C1–C7, 401 session check, `SALE DRAFT -> PATCH -> COMPLETE`, `EXPENSE INTERNAL & EXTERNAL`, dan `Correction Request` RBAC + execution).
- **Backend ESLint & Vitest Regression:** Dijalankan ulang setelah perbaikan bug E2E (hasil tercantum di ringkasan akhir).
