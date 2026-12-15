# Phase 5.17 — Transaction Correction & Reversal Workflow Implementation Report

**Branch:** `integrate/backend`  
**Database Target Tested:** Supabase `kiyaku_testing` (`tqbxzncfpikhkvbvuytj`, PostgreSQL 17.12)  
**Production Safety:** Production database (`ewkbkekynityjhgsjubr`) was **not** accessed or modified. Migrations `003`–`009` and frontend files were **not** modified.

---

## 1. Hasil Investigasi Schema (Pre-Implementation)

Verifikasi terhadap `database/exports/kiyaku_db.sql` dan Migration `006`, `007`, serta `009` mengonfirmasi bahwa seluruh kebutuhan atomic reversal + replacement sudah didukung penuh tanpa perlu migrasi baru:

- **`transaction_correction_requests` (Migration 007):** Menyimpan `original_transaction_id`, `outlet_id`, `requested_by`, `reviewed_by`, `reason`, `proposed_payload` (`JSONB`), `status` (`PENDING`, `APPROVED`, `REJECTED`, `EXECUTED`), `reversal_transaction_id` (nullable untuk `EXPENSE EXTERNAL`), `replacement_transaction_id` (`NOT NULL` saat `EXECUTED`), serta partial unique index `uq_tx_corr_req_one_pending_per_tx`.
- **`transactions` (Migration 006):** Memiliki `corrected_from_transaction_id` (`uq_transactions_one_replacement_per_original`) dan `reversal_of_transaction_id` (`uq_transactions_one_reversal_per_original`), plus `correction_reason` dan `cash_session_id`.
- **`validate_transaction_completion()` (`kiyaku_db.sql`):** Tipe transaksi `BALANCE_ADJUSTMENT` sudah mendukung:
  - Penyesuaian turun (`source_account_id` + `account_transactions` `OUT`) untuk membalik `SALE`.
  - Penyesuaian naik (`destination_account_id` + `account_transactions` `IN`) untuk membalik `EXPENSE INTERNAL`.
- **`fn_protect_final_transaction()`:** Melarang modifikasi/penghapusan transaksi `COMPLETED`; transaksi asli tetap utuh sebagai histori.
- **`transaction_audit_logs` (Migration 007):** Menyediakan `transaction_id`, `outlet_id`, `user_id`, `action`, `reason`, `old_values`, dan `new_values`.

---

## 2. File yang Diimplementasikan / Diperbarui

- `backend/src/features/correction-requests/correction-requests.schema.js` — Validasi Zod untuk pengajuan (`CreateCorrectionRequestSchema`), query (`ListCorrectionRequestsQuerySchema`), approve (`ApproveCorrectionRequestSchema`), dan reject (`RejectCorrectionRequestSchema`).
- `backend/src/features/correction-requests/correction-requests.repository.js` — Repository dengan transaksi atomik (`FOR UPDATE` row locking):
  - `createCorrectionRequest()`: memvalidasi `COMPLETED`, tipe `SALE`/`EXPENSE`, belum pernah direversal/dikoreksi, belum ada request `PENDING`, dan mencatat audit log `CORRECTION_REQUESTED`.
  - `approveCorrectionRequestAtomic()`: mengunci request & transaksi asli, mengeksekusi **Full Reversal** (`BALANCE_ADJUSTMENT` `OUT` untuk `SALE`, `BALANCE_ADJUSTMENT` `IN` untuk `EXPENSE INTERNAL`, atau `null` untuk `EXPENSE EXTERNAL`), mengeksekusi **Replacement** (`SALE` lengkap dengan `payments`, `account_transactions`, dan HPP snapshot Phase 5.16.2; atau `EXPENSE`), memperbarui status request menjadi `EXECUTED`, dan mencatat audit log `CORRECTION_EXECUTED`.
  - `rejectCorrectionRequestAtomic()`: memvalidasi `PENDING`, mengubah status menjadi `REJECTED`, dan mencatat audit log `CORRECTION_REJECTED`.
  - **Perlindungan Sesi Kas `CLOSED`:** Jika `cash_session_id` asal sudah `CLOSED`, reversal dan replacement **tidak pernah** ditautkan ke sesi `CLOSED`; replacement mencari/memvalidasi sesi `OPEN` aktif untuk outlet tersebut (wajib untuk `SALE`).
- `backend/src/features/correction-requests/correction-requests.service.js` — Enforcing `assertOutletAccess(..., { requireOutletAdmin: true })` untuk pengajuan koreksi (`Admin Outlet` / `ADMIN_PUSAT`, menolak `KASIR` biasa dengan `403`).
- `backend/src/features/correction-requests/correction-requests.controller.js` — Controller HTTP.
- `backend/src/features/correction-requests/correction-requests.routes.js` — Router `/api/v1/correction-requests` (`GET /`, `GET /:id`, `POST /:id/approve`, `POST /:id/reject` khusus `ADMIN_PUSAT`).
- `backend/src/features/transactions/transactions.routes.js` — Menambahkan `POST /api/v1/transactions/:id/correction-requests`.
- `backend/src/app.js` — Mendaftarkan `/api/v1/correction-requests` dan meneruskan `correctionRequestsDeps`.
- `backend/src/features/correction-requests/__tests__/correction-requests.test.js` — 7 unit tests.

---

## 3. Endpoint API

- `POST /api/v1/transactions/:id/correction-requests` (`ADMIN_PUSAT` / `Admin Outlet`)
- `GET /api/v1/correction-requests` (`ADMIN_PUSAT` / `KASIR` scoped to assigned outlets)
- `GET /api/v1/correction-requests/:id` (`ADMIN_PUSAT` / `KASIR` scoped to assigned outlet)
- `POST /api/v1/correction-requests/:id/approve` (`ADMIN_PUSAT` only)
- `POST /api/v1/correction-requests/:id/reject` (`ADMIN_PUSAT` only)

---

## 4. Hasil Pengujian

- **ESLint (`npm run lint`):** PASS (0 errors).
- **Active Backend Vitest Suites (12 active files):** 88/88 PASS (`correction-requests.test.js`: 7/7).
- **Real PostgreSQL Integration Tests (`kiyaku_testing` / `tqbxzncfpikhkvbvuytj`):** 5/5 skenario end-to-end PASS:
  1. `SALE` Full Reversal (`BALANCE_ADJUSTMENT` `OUT`) + Replacement (`SALE` `COMPLETED` + `final_hpp_snapshot`) + saldo `v_account_balances` net akurat tanpa double counting + audit trail lengkap.
  2. Concurrent double-approval pada request yang sama ditolak atomik (1 berhasil, 1 ditolak).
  3. `EXPENSE INTERNAL` Reversal (`BALANCE_ADJUSTMENT` `IN`) + Replacement (`OUT`) dengan saldo akurat.
  4. `EXPENSE EXTERNAL` tidak menghasilkan transaksi reversal ledger palsu (`reversalTransactionId = null`).
  5. Kegagalan pada replacement melakukan rollback penuh (`status` tetap `PENDING`, `replacementTransactionId = null`).
