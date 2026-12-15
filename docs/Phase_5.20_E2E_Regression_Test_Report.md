# Phase 5.20 — End-to-End & Regression Testing Report

**Repository:** `C:\ASAH 2026\kiyaku`  
**Branch:** `integrate/backend`  
**Database Target Tested:** Supabase `kiyaku_testing` (`tqbxzncfpikhkvbvuytj`, PostgreSQL 17.12)  
**Production Safety:** Production database (`ewkbkekynityjhgsjubr`) was **not** accessed or modified.

---

## 1. Audit Test Environment & Akun Pengujian

- **Frontend:** Vite dev server (`npm run dev` default port `3000`, otomatis fallback ke `http://localhost:3003` saat port `3000`–`3002` terpakai), `VITE_API_BASE_URL` default ke `http://localhost:5700/api/v1`.
- **Backend:** Express server pada port `5700`, dijalankan dengan `DATABASE_URL` diarahkan ke `TEST_DATABASE_URL` (`kiyaku_testing`) dan `CORS_ORIGINS=http://localhost:3003,http://localhost:3000,http://localhost:5173`.
  - *Temuan Environment:* `backend/.env` saat ini hanya mendaftarkan `http://localhost:3001,http://localhost:5173` pada `CORS_ORIGINS`, sedangkan `frontend/package.json` menjalankan Vite pada port `3000`.
- **Akun Testing pada `kiyaku_testing`** (kredensial tidak dicetak):
  - `e2e-pusat@test.invalid` (`ADMIN_PUSAT`, aktif)
  - `e2e-admin-outlet@test.invalid` (`KASIR`, `is_outlet_admin = TRUE` pada Outlet 1, aktif)
  - `e2e-kasir@test.invalid` (`KASIR`, `is_outlet_admin = FALSE` pada Outlet 1, aktif)

---

## 2. Browser E2E vs HTTP + PostgreSQL Integration Tests

- **Browser Automation E2E (Chrome DevTools):** **BLOCKED**
  - *Penyebab:* Koneksi ke Google Chrome gagal karena remote debugging tidak aktif (`ENOENT: no such file or directory, open 'C:\Users\Suci Aulia Agniani\AppData\Local\Google\Chrome\User Data\DevToolsActivePort'`).
  - *Tindak lanjut:* Untuk menjalankan Browser E2E penuh di sesi berikutnya, aktifkan `chrome://inspect/#remote-debugging` pada Google Chrome terlebih dahulu.
- **HTTP + PostgreSQL End-to-End Integration Tests (`kiyaku_testing`):** **PASS**
  - Seluruh kontrak API P0 (`C1`–`C7`), RBAC (`ADMIN_PUSAT`, `Admin Outlet`, `KASIR`), 401 session check, `SALE DRAFT -> PATCH -> COMPLETE`, `EXPENSE INTERNAL & EXTERNAL`, dan `Correction Request` (submit → approve → reversal + replacement) diverifikasi langsung melalui Express HTTP (`supertest`) terhadap PostgreSQL `kiyaku_testing`.

---

## 3. Financial Reconciliation (`kiyaku_testing`)

Pengujian rekonsiliasi atomik pada sesi kas #15 (`outlet_id = 1`, menggunakan aritmatika presisi `NUMERIC(15,2)` / `BigInt` sen):

| Komponen | Nilai Exact (Rp) | Keterangan / Verifikasi |
|---|---|---|
| **Opening Cash** | `100000.00` | `opening_cash` sesi kas #15 |
| **Opening QRIS** | `0.00` | `opening_qris` sesi kas #15 |
| **SALE Cash (Original — Direversal)** | `24000.00` | `qty = 2`, kemudian dikoreksi |
| **Reversal SALE Cash (`BALANCE_ADJUSTMENT`)** | `-24000.00` | Ledger `OUT` ke akun kas |
| **Replacement SALE Cash (`qty = 1`)** | `+12000.00` | Ledger `IN` ke akun kas + `final_hpp_snapshot` valid |
| **SALE QRIS (`qty = 1`)** | `+12000.00` | Ledger `IN` ke akun QRIS |
| **EXPENSE INTERNAL** | `-10000.00` | Ledger `OUT` dari akun kas, 0 `payments` |
| **EXPENSE EXTERNAL** | `15000.00` (`0.00` ledger) | Tidak mengubah saldo kas/QRIS internal, 0 `payments` |
| **Expected & Actual `system_cash`** | **`102000.00`** | `100000.00 + 12000.00 - 10000.00`, `cash_discrepancy = 0.00` |
| **Expected & Actual `system_qris`** | **`12000.00`** | `0.00 + 12000.00`, `qris_discrepancy = 0.00` |
| **`v_account_balances` Kas Setelah Sesi** | **`288000.00`** | Identik dengan `reportsRepository.getFinancialReport()` |
| **`v_account_balances` QRIS Setelah Sesi** | **`24000.00`** | Identik dengan `reportsRepository.getFinancialReport()` |

---

## 4. Hasil Regression Suite

- **Frontend TypeScript (`npm run lint` / `tsc --noEmit`):** PASS (0 errors).
- **Frontend Production Build (`npm run build` / `vite build`):** PASS (`dist/` built in 1.76s).
- **Backend ESLint (`npm run lint`):** PASS (0 errors).
- **Backend Active Vitest Suites (12 active files):** 88/88 PASS.
  *(Catatan: suite legacy `src/features/notes/__tests__/notes.test.js` masih belum dimigrasi dan tidak termasuk 12 suite aktif.)*
- **PostgreSQL Integration Suites (`kiyaku_testing`):**
  - Phase 5.16.2 (`FINAL HPP SNAPSHOT`): 7/7 PASS.
  - Phase 5.17 (`CORRECTION & REVERSAL`): 5/5 PASS.
  - Phase 5.18 (`REPORTS & AI`): 6/6 PASS.
  - Phase 5.19.2 (`CONTRACT C1-C7 + POS HTTP E2E`): 5/5 PASS.
  - Phase 5.20 (`FINANCIAL RECONCILIATION`): PASS (`0.00` discrepancy).

---

## 5. Fitur yang Masih `localStorage`-Only & Gap Tersisa

- Write operations untuk **Outlets** (`KelolaGeraiPage` create/edit/toggle/delete), **Ingredients** (`IngredientManagerSection` create/update price/delete), dan **Products** (`ProductFormModal` create/edit/delete) masih memakai `localStorage` karena backend belum memiliki endpoint write untuk ketiga master tersebut.
- `profileStore` dan `productCategoryStore` masih memakai `localStorage`.
- `PATCH /api/v1/users/:id` (edit nama/email/password user) belum tersedia di backend.

---

## 6. Status Akhir Setiap Modul

| Modul | Status |
|---|---|
| Authentication & RBAC | **PASS** (HTTP + Unit; Browser E2E **BLOCKED** oleh Chrome remote debugging) |
| User & Outlet Management (`C1`–`C5`) | **PASS** |
| Cash Sessions | **PASS** |
| POS `SALE` & `EXPENSE` (`INTERNAL` / `EXTERNAL`) | **PASS** |
| Correction & Reversal Workflow | **PASS** |
| Final HPP Snapshot (Phase 5.16.2) | **PASS** |
| Reports & Grounded AI Assistant | **PASS** |
| Master Data Write (Outlets / Ingredients / Products) | **PARTIAL** (Read synced; Write `localStorage`-only menunggu endpoint backend) |
| Browser Automation E2E | **BLOCKED** (Chrome `DevToolsActivePort` tidak tersedia di host) |

**Catatan Kesiapan Production:** Aplikasi **belum** dinyatakan siap production sebelum Browser E2E dijalankan langsung dengan Chrome aktif, `CORS_ORIGINS` produksi/lokal disesuaikan, dan migrasi database (`004`–`009`) dieksekusi secara terkontrol pada target database sesuai rencana.
