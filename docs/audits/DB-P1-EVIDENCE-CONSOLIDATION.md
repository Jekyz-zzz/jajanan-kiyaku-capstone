# DB-P1 Evidence Consolidation — Corrected `EXPENSE EXTERNAL` Double Counting

**Decision:** `DB-P1 — PASS / CLOSED FOR TESTING`  
**Bug Status:** `RESOLVED IN TESTING`  
**Branch / HEAD:** `main` (`2cdae3d307c127a91163996b3c7b720624f2a224`)  
**Testing Target:** Supabase project ref `tqbxzncfpikhkvbvuytj` (`PostgreSQL 17.12`, runtime role `kiyaku_app`)

---

## 1. Executive Summary
Audit integritas data DB-P1 dan investigasi terarah DB-P1.1 mengonfirmasi bug **CRITICAL (`DBP11-CRIT-01`)** berupa double counting pada `EXPENSE EXTERNAL` yang telah dikoreksi. Karena `EXPENSE EXTERNAL` tidak memiliki mutasi saldo rekening internal, proses koreksi tidak membuat transaksi `BALANCE_ADJUSTMENT` (`reversal_of_transaction_id`), sementara predicate laporan aktif `ACTIVE_NON_REVERSED` sebelumnya hanya mengecualikan transaksi yang memiliki `reversal_of_transaction_id`. Akibatnya, original (`Rp 40.000,00`) dan replacement (`Rp 45.000,00`) sama-sama dihitung (`13` transaksi / `Rp 232.000,00` vs seharusnya `12` transaksi / `Rp 192.000,00`).

Perbaikan terkontrol pada `reports.repository.js` dan `analytics.repository.js` (DB-P1.3) serta verifikasi langsung terhadap Testing DB (DB-P1.4) membuktikan bahwa agregat `EXPENSE EXTERNAL` kini tepat **12 transaksi / Rp 192.000,00**, tanpa mengubah `SALE`, `EXPENSE INTERNAL`, saldo rekening, maupun transaksi historis.

---

## 2. Scope dan Batasan Audit
- **Scope:** Rangkaian DB-P1.1 s.d. DB-P1.4 pada Testing PostgreSQL 17 (`tqbxzncfpikhkvbvuytj`) dan source code `backend/src/features/reports/` serta `backend/src/features/analytics/`.
- **Batasan:**
  - Fix dan verifikasi berlaku untuk lingkungan **Testing**; **tidak ada akses, migrasi, maupun deployment ke Production** (`ewkbkekynityjhgsjubr`).
  - Tidak ada perubahan DDL, DML, data historis, ledger, maupun alur pembuatan koreksi.
  - Tidak ada persetujuan Production deployment yang diberikan oleh penutupan fase ini.

---

## 3. Timeline DB-P1.1 sampai DB-P1.4
1. **DB-P1 (Data Integrity & Financial Ledger Audit — PASS WITH FINDINGS):** Mengaudit `89` transaksi, `3` akun, `4` cash session, `83` produk; memverifikasi ledger `Rp 492.000,00` (`v_account_balances` 0 mismatch), serta mengidentifikasi selisih `12` reversal vs `13` replacement.
2. **DB-P1.1 (Targeted External Expense Replacement Verification — BLOCKED):** Membuktikan double counting `EXPENSE EXTERNAL`: `13` transaksi (`Rp 232.000,00`) alih-alih `12` (`Rp 192.000,00`), overstatement `+Rp 40.000,00`.
3. **DB-P1.2 (Reporting Correction Logic Impact Audit — READY FOR IMPLEMENTATION):** Memetakan seluruh call site laporan & analitik, memverifikasi `cash_sessions` & ledger cashflow tidak terdampak, serta merancang predicate `ACTIVE_NON_REVERSED` baru beserta matriks regresi 10 skenario.
4. **DB-P1.3 (Controlled Implementation & Regression Tests — PASS):** Menerapkan predicate baru pada `reports.repository.js` dan `analytics.repository.js` + menambahkan regression tests; Vitest `19/19` file (`198/198` tests) lulus, ESLint `0` errors.
5. **DB-P1.4 (Post-Fix Testing DB Verification — PASS):** Memverifikasi langsung terhadap Testing DB (`tqbxzncfpikhkvbvuytj`) bahwa `EXPENSE EXTERNAL` turun menjadi `12` transaksi / `Rp 192.000,00`, `SALE` & `EXPENSE INTERNAL` tetap, ledger tetap `Rp 492.000,00`, dan `EXPLAIN` memakai index scan.

---

## 4. Root Cause
- `correction-requests.repository.js` (`approveCorrectionRequestAtomic`) hanya membuat transaksi `BALANCE_ADJUSTMENT` (`reversal_of_transaction_id`) untuk `SALE` dan `EXPENSE INTERNAL`. Untuk `EXPENSE EXTERNAL`, original tetap berstatus `COMPLETED` tanpa reversal, sedangkan replacement dibuat `COMPLETED` dengan `corrected_from_transaction_id = orig.id`.
- `ACTIVE_NON_REVERSED` pada `reports.repository.js` dan `analytics.repository.js` sebelumnya hanya memeriksa `NOT EXISTS (SELECT 1 FROM public.transactions rev WHERE rev.reversal_of_transaction_id = t.id)`, sehingga original `EXPENSE EXTERNAL` yang sudah digantikan tetap lolos filter laporan aktif.

---

## 5. SQL Predicate Sebelum dan Sesudah

**Sebelum:**
```sql
const ACTIVE_NON_REVERSED = `
  t.status = 'COMPLETED'
  AND NOT EXISTS (
    SELECT 1 FROM public.transactions rev
    WHERE rev.reversal_of_transaction_id = t.id
  )
`;
```

**Sesudah (Diterapkan & Terverifikasi):**
```sql
const ACTIVE_NON_REVERSED = `
  t.status = 'COMPLETED'
  AND NOT EXISTS (
    SELECT 1 FROM public.transactions rev
    WHERE rev.reversal_of_transaction_id = t.id
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.transactions rep
    WHERE rep.corrected_from_transaction_id = t.id
      AND rep.status = 'COMPLETED'
  )
`;
```

**Semantik:**
1. Hanya transaksi `COMPLETED` yang eligible.
2. Original yang memiliki reversal (`reversal_of_transaction_id`) dikecualikan.
3. Original yang memiliki replacement `COMPLETED` (`corrected_from_transaction_id`) dikecualikan.
4. Replacement tetap dihitung satu kali selama belum memiliki reversal atau replacement `COMPLETED` berikutnya (termasuk koreksi berantai `tx1 → tx2 → tx3`).
5. Replacement `DRAFT`/`CANCELLED` tidak menyembunyikan original yang masih sah.

---

## 6. Source Files yang Diubah
1. `backend/src/features/reports/reports.repository.js` (+5 baris pada `ACTIVE_NON_REVERSED`)
2. `backend/src/features/analytics/analytics.repository.js` (+5 baris pada `ACTIVE_NON_REVERSED`)
3. `backend/src/features/analytics/__tests__/analytics.test.js` (+62 baris regression test)
4. `backend/src/features/reports/__tests__/reports-ai.test.js` (+31/-1 baris regression test)

---

## 7. Regression Test Evidence
- `cd backend; npx vitest run --pool=threads`: **19/19 test files, 198/198 tests passed** (`analytics.test.js` 11/11, `reports-ai.test.js` 6/6).
- `cd backend; npx eslint .`: **0 errors**.
- Skenario terverifikasi: `COMPLETED` normal, original `SALE` + reversal/replacement, original `EXPENSE INTERNAL`, original `EXPENSE EXTERNAL` tanpa reversal, replacement `COMPLETED` (1×), replacement `DRAFT`, replacement `CANCELLED`, koreksi berantai `tx1 → tx2 → tx3`, `DRAFT`/`CANCELLED` tanpa koreksi, serta filter tanggal/outlet.

---

## 8. Testing DB Aggregate Reconciliation (`tqbxzncfpikhkvbvuytj`)

| Metrik | Baseline (DB-P1.1) | Hasil Setelah Fix (DB-P1.4) |
|---|---:|---:|
| Active `SALE` | 33 / Rp 607.000,00 | 33 / Rp 607.000,00 |
| Active `EXPENSE INTERNAL` | 11 / Rp 115.000,00 | 11 / Rp 115.000,00 |
| Active `EXPENSE EXTERNAL` | 13 / Rp 232.000,00 | **12 / Rp 192.000,00** |
| Ledger `IN` | Rp 909.000,00 | Rp 909.000,00 |
| Ledger `OUT` | Rp 417.000,00 | Rp 417.000,00 |
| Net Ledger / `v_account_balances` | Rp 492.000,00 | Rp 492.000,00 |

Seluruh fungsi aktif pada `reportsRepository` (`getDashboardSummary`, `getExpensesReport`, `getDailySummary`) dan `analyticsRepository` (`getOverview`, `getDailySeries`, `getProducts`) menghasilkan agregat yang konsisten, termasuk filter `outletId: '1'` dan rentang tanggal `2026-12-01` s.d. `2026-12-16`.

---

## 9. Bukti Original/Replacement dan Audit Trail
- Original `EXPENSE EXTERNAL` terkoreksi: `status = 'COMPLETED'`, nominal `40000.00`, `orig_has_rev = false`, **`orig_in_active = false`** (dikecualikan dari laporan aktif).
- Replacement `EXPENSE EXTERNAL`: `status = 'COMPLETED'`, nominal `45000.00`, `rep_linked = true` (`corrected_from_transaction_id`), **`rep_in_active = true`** (dihitung tepat satu kali).
- Audit log `CORRECTION_EXECUTED` (`audit_cnt = 1`) dan riwayat transaksi tetap utuh tanpa reversal baru.

---

## 10. Ledger Reconciliation
- `account_transactions` `IN`: `Rp 909.000,00`; `OUT`: `Rp 417.000,00`; net: `Rp 492.000,00`.
- `v_account_balances` total: `Rp 492.000,00` (`0` mismatch terhadap kalkulasi independen; `EXPENSE EXTERNAL` tetap memiliki `0` mutasi ledger internal).

---

## 11. Query Plan / Index Evidence
- Index parsial `uq_transactions_one_replacement_per_original` (`CREATE UNIQUE INDEX ... ON public.transactions USING btree (corrected_from_transaction_id) WHERE (corrected_from_transaction_id IS NOT NULL)`) sudah tersedia di Testing DB.
- `EXPLAIN` (tanpa `ANALYZE`) menunjukkan planner PostgreSQL 17 memakai `Merge Anti Join` dan `Index Scan using uq_transactions_one_replacement_per_original`. Tidak diperlukan index atau migrasi tambahan.

---

## 12. Finding Status Matrix

### Temuan DB-P1 (Bug Double Counting)
| Finding | Status | Keterangan |
|---|---|---|
| Double counting corrected `EXPENSE EXTERNAL` (`DBP11-CRIT-01`) | **RESOLVED IN TESTING** | Source fix dan verifikasi Testing DB PASS |
| Konsistensi reports dan analytics | **RESOLVED IN TESTING** | Agregat `reportsRepository` & `analyticsRepository` selaras |
| Ledger integrity untuk kasus ini | **VERIFIED UNCHANGED** | Saldo tetap `Rp 492.000,00` |
| Historical transaction integrity | **VERIFIED UNCHANGED** | Original, replacement, dan audit log tetap utuh |
| Performance index replacement lookup | **VERIFIED PRESENT** | `uq_transactions_one_replacement_per_original` tersedia |

### Temuan Audit Lain yang Tetap OPEN
| Finding | Status | Sumber |
|---|---|---|
| 3 outlet CFD belum memiliki Admin Outlet aktif | **OPEN** | DB-P1 |
| 3 historical `TEST%` detail memiliki `final_hpp_snapshot` NULL | **OPEN / LOW** | DB-P1 |
| 1 `transaction_correction_requests` masih `PENDING` | **INFORMATIONAL / MONITOR** | DB-P1 |
| Official dump `kiyaku_db.sql` tertinggal dari migrasi `003`–`011` | **OPEN** | DB-P0.1 |
| Runtime role `kiyaku_app` memiliki privilege `DELETE` pada tabel | **OPEN** | DB-P0.1 / DB-P0.2 |
| RLS nonaktif pada 28 tabel `public` (dengan `0` grant `anon`/`authenticated`) | **OPEN / REVIEW** | DB-P0.1 |
| Error mapping PG belum mencakup `40001` dan `40P01` | **OPEN** | DB-P0.2 |
| Unused `findOpenCashSession()` memakai status lowercase `'open'` | **OPEN / LOW** | DB-P0.2 |

---

## 13. Git Preservation Statement
Seluruh existing changes pada branch `main` (`2cdae3d307c127a91163996b3c7b720624f2a224`) dipertahankan utuh (`backend/src/server.js`, `frontend/vite.config.ts`, `dashboardAnalitik/.streamlit/config.toml`, `dashboardAnalitik/app.py`, `frontend/src/components/modals/NewTransactionModal.tsx`, `frontend/src/utils/orderDraft.ts`, `frontend/src/utils/__tests__/orderDraft.test.ts`, `docs/*`, `scratch/*`). Tidak ada commit, push, merge, checkout, reset, stash, maupun rebase yang dijalankan.

---

## 14. Explicit No-Production-Access Statement
Seluruh audit, implementasi, dan verifikasi DB-P1.1 s.d. DB-P1.5 dilakukan tanpa mengakses, memodifikasi, ataupun mendeploy ke Production DB (`ewkbkekynityjhgsjubr`). Tidak ada DDL, DML, migration, maupun seed yang dijalankan.

---

## 15. Final Closure Decision
**DB-P1 — PASS / CLOSED FOR TESTING**  
**Bug Status: RESOLVED IN TESTING**
