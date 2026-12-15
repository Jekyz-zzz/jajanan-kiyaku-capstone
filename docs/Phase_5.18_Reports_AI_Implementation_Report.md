# Phase 5.18 — Reports & AI Backend Implementation Report

**Branch:** `integrate/backend`  
**Database Target Tested:** Supabase `kiyaku_testing` (`tqbxzncfpikhkvbvuytj`, PostgreSQL 17.12)  
**Production Safety:** Production database (`ewkbkekynityjhgsjubr`) was **not** accessed or modified. Migrations `003`–`009` and frontend files were **not** modified.

---

## 1. File yang Diimplementasikan / Diperbarui

- `backend/src/features/reports/reports.schema.js` — Validasi Zod untuk seluruh query laporan (`startDate`, `endDate`, `outletId`, `salesChannelId`, `paymentMethodId`, `expenseCategoryId`, `fundingSource`, `accountId`, `date`, `limit`, `offset`).
- `backend/src/features/reports/reports.repository.js` — Query PostgreSQL aktual untuk seluruh 6 laporan (`getDashboardSummary`, `getSalesReport`, `getExpensesReport`, `getFinancialReport`, `getHppMarginReport`, `getDailySummary`, serta `getProductsHpp` untuk konteks AI).
- `backend/src/features/reports/reports.service.js` — Enforce `assertOutletAccess()` untuk filter `outletId` dan pembatasan role.
- `backend/src/features/reports/reports.controller.js` & `backend/src/features/reports/reports.routes.js` — Endpoint REST `/api/v1/reports/*`.
- `backend/src/features/ai/ai.schema.js`, `ai.controller.js`, & `ai.service.js` — AI Assistant khusus `ADMIN_PUSAT`, terhubung ke laporan terotorisasi (`dailyReport`, `financialSummary` dari `v_account_balances`, dan `productsHpp` berbasis final HPP), menolak dummy data (`503 ERR_AI_001` jika `GEMINI_API_KEY` belum tersedia), dan melarang fabrikasi angka.
- `backend/src/features/reports/__tests__/reports-ai.test.js` — Unit tests otorisasi, outlet isolation, grounded AI prompt, dan unavailable status.

---

## 2. API Contract

### Laporan Operasional (`ADMIN_PUSAT` semua outlet / `KASIR` hanya outlet yang ditugaskan)
1. **`GET /api/v1/reports/dashboard`** (`?startDate&endDate&outletId`)
   - Ringkasan `saleCount`, `expenseCount`, `totalTransactions`, `totalGrossSalesExact`, `totalRevenueExact`, `totalExpenseExact`, `byOutlet`, dan `byPaymentMethod`.
2. **`GET /api/v1/reports/sales`** (`?startDate&endDate&outletId&salesChannelId&paymentMethodId&limit&offset`)
   - Daftar penjualan aktif + `totals` (`totalCount`, `totalGrossExact`, `totalPlatformFeeExact`, `totalNetExact`, `totalShippingFeeExact`, `totalShippingSubsidyExact`).
3. **`GET /api/v1/reports/expenses`** (`?startDate&endDate&outletId&expenseCategoryId&fundingSource&limit&offset`)
   - Daftar pengeluaran `INTERNAL` & `EXTERNAL` + `byCategory`, `byFundingSource`, dan `totals`.
4. **`GET /api/v1/reports/daily`** (`?date&outletId`)
   - Ringkasan harian (`totalIncome`, `totalIncomeExact`, `totalExpense`, `totalExpenseExact`, `netProfit`, `cashIncome`, `qrisIncome`, `saleCount`, `expenseCount`, dan `discrepancyHistory` dari `cash_sessions`).

### Laporan Keuangan & HPP Pusat (`ADMIN_PUSAT` only — `403 ERR_AUTH_002` untuk `KASIR`)
5. **`GET /api/v1/reports/financial`** (`?startDate&endDate&outletId&accountId&limit&offset`)
   - Saldo resmi dari `public.v_account_balances` (`Kas Tunai`, `Rekening Bank`, `QRIS`), `cashFlowSummary` (`totalInExact`, `totalOutExact`, `netCashFlowExact`), dan `mutations` dari `public.account_transactions` (termasuk `BALANCE_ADJUSTMENT` reversal `OUT`/`IN`).
6. **`GET /api/v1/reports/hpp-margin`** (`?startDate&endDate&outletId`)
   - `productPerformance` berbasis `COALESCE(td.final_hpp_snapshot, td.hpp_snapshot)` (`totalBaseHppExact`, `totalPackagingHppExact`, `totalOperationalHppExact`, `totalFinalHppExact`, `grossMarginExact`) dan `channelPricingAndHpp` (harga jual per channel vs `currentFinalHppExact`).

### AI Assistant (`ADMIN_PUSAT` only)
7. **`POST /api/v1/ai/ask`** (`{ question, date?, outletId? }`)
   - Mengirimkan ringkasan terotorisasi ke Gemini API; mengembalikan `503 ERR_AI_001` jika `GEMINI_API_KEY` belum dikonfigurasi.

---

## 3. Bukti Akuntansi Reversal & Anti Double-Counting

Seluruh laporan operasional (`dashboard`, `sales`, `expenses`, `hpp-margin`, `daily`) menerapkan predikat:
```sql
t.status = 'COMPLETED'
AND NOT EXISTS (
  SELECT 1 FROM public.transactions rev
  WHERE rev.reversal_of_transaction_id = t.id
)
```
- `DRAFT` dan `CANCELLED` dikecualikan.
- `BALANCE_ADJUSTMENT` reversal tidak dihitung sebagai `SALE` atau `EXPENSE` baru, tetapi tercatat pada `account_transactions` di `/api/v1/reports/financial`.
- Transaksi asli yang sudah direversal tidak dihitung sebagai penjualan/pengeluaran aktif, sedangkan transaksi `replacement` dihitung tepat satu kali.

---

## 4. Hasil Pengujian

- **ESLint (`npm run lint`):** PASS (0 errors).
- **Active Backend Vitest Suites (12 active files):** 88/88 PASS (`reports-ai.test.js`: 4/4).
- **Real PostgreSQL Integration Tests (`kiyaku_testing` / `tqbxzncfpikhkvbvuytj`):** 6/6 skenario PASS:
  1. Dashboard summary dari PostgreSQL (`saleCount: 14`, `expenseCount: 6`, `totalRevenueExact: "337000.00"`, `totalExpenseExact: "190000.00"`).
  2. Sales report cocok 100% dengan query SQL langsung tanpa double count dan tanpa transaksi asli yang sudah direversal.
  3. Expenses report mencakup `INTERNAL` dan `EXTERNAL` dengan agregasi kategori/sumber dana.
  4. Financial report membaca `v_account_balances` dan mutasi `BALANCE_ADJUSTMENT`.
  5. HPP & Margin report menggunakan `final_hpp_snapshot` beserta overhead packaging/operational.
  6. Daily report dan isolasi outlet `KASIR` terverifikasi (`unassignedKasir` menghasilkan `0` transaksi dan `"0.00"`).
