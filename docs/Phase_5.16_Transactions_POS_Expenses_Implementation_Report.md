# Phase 5.16 — Transactions, POS & Expenses Backend Implementation Report

**Branch:** `integrate/backend`  
**Database Target Tested:** Supabase `kiyaku_testing` (`tqbxzncfpikhkvbvuytj`, PostgreSQL 17.12)  
**Production Safety:** Production database (`ewkbkekynityjhgsjubr`) was **not** accessed or modified. Schema and migrations `003`–`008` were **not** modified.

---

## 1. Summary of Implemented Files

- `backend/src/features/transactions/transactions.schema.js` — Zod validation schemas for `SALE` and `EXPENSE` queries, params, creation, draft updates, and completion.
- `backend/src/features/transactions/transactions.repository.js` — PostgreSQL repository implementing `SALE` & `EXPENSE` draft CRUD, `WHATSAPP` → `OFFLINE` pricing resolution, atomic `SALE` completion (`payments` + `account_transactions` `IN`), atomic `EXPENSE` completion (`INTERNAL` `OUT` vs `EXTERNAL` no ledger), `DRAFT`-only cancellation, `BigInt` cent precision arithmetic, `::text` exact strings, and `sanitizeTransactionForRole()`.
- `backend/src/features/transactions/transactions.service.js` — Business-rule orchestration, `assertOutletAccess()` outlet scoping, `requireOutletAdmin: true` on `cancel`, `INTERNAL`/`EXTERNAL` funding validation, and role-based HPP stripping.
- `backend/src/features/transactions/transactions.controller.js` — Express controllers (`createTransactionsControllers`, `createExpensesControllers`).
- `backend/src/features/transactions/transactions.routes.js` — Express routers (`createTransactionsRouter`, `createExpensesRouter`) mounted at `/api/v1/transactions` and `/api/v1/expenses` with `requireRole('ADMIN_PUSAT', 'KASIR')` and `validateBody`.
- `backend/src/features/transactions/__tests__/transactions.test.js` — 19 Supertest/Vitest unit tests.

---

## 2. API Contract

All endpoints require Bearer JWT with role `ADMIN_PUSAT` or `KASIR`. `KASIR` access is restricted to assigned outlets via `user_outlets`.

### Transactions (POS / `SALE` & Unified Read)
- `GET /api/v1/transactions` — List transactions (filters: `outletId`, `cashSessionId`, `status`, `transactionType`, `salesChannelId`, `startDate`, `endDate`, `limit`, `offset`).
- `GET /api/v1/transactions/:id` — Get transaction detail (`details`, `payments`, `ledger`).
- `POST /api/v1/transactions` — Create `SALE` in `DRAFT` status (requires an `OPEN` cash session for the same `outletId` and active `outlet_products.is_available = TRUE`).
- `PATCH /api/v1/transactions/:id` — Update `DRAFT` `SALE` (`salesChannelId`, `items`, `shippingFee`, `shippingSubsidy`, `platformFee`, `notes`).
- `POST /api/v1/transactions/:id/complete` — Atomically complete `SALE` (`DRAFT` → `COMPLETED`), insert `payments`, and insert `IN` movement in `account_transactions`.
- `POST /api/v1/transactions/:id/cancel` — Cancel `DRAFT` `SALE` (`DRAFT` → `CANCELLED`). Restricted to `ADMIN_PUSAT` or `Admin Outlet` (`user_outlets.is_outlet_admin = TRUE`).

### Expenses (`EXPENSE`)
- `GET /api/v1/expenses` — List `EXPENSE` transactions.
- `GET /api/v1/expenses/:id` — Get `EXPENSE` detail.
- `POST /api/v1/expenses` — Create `EXPENSE` in `DRAFT` status (`INTERNAL` requires `sourceAccountId`; `EXTERNAL` forbids `sourceAccountId`; optional `cashSessionId`).
- `PATCH /api/v1/expenses/:id` — Update `DRAFT` `EXPENSE`.
- `POST /api/v1/expenses/:id/complete` — Atomically complete `EXPENSE` (`DRAFT` → `COMPLETED`). `INTERNAL` posts `OUT` to `account_transactions`; `EXTERNAL` posts no `account_transactions`. Neither creates `payments`.
- `POST /api/v1/expenses/:id/cancel` — Cancel `DRAFT` `EXPENSE` (`DRAFT` → `CANCELLED`). Restricted to `ADMIN_PUSAT` or `Admin Outlet`.

---

## 3. Business & Financial Integrity Rules Verified

1. **IDs & Monetary Precision:** All `BIGINT` IDs are serialized as strings. Monetary fields expose `*Exact` string values directly via PostgreSQL `::text` (`NUMERIC(15,2)`).
2. **HPP Protection for `KASIR`:** `sanitizeTransactionForRole()` strips `hppSnapshotExact`, `baseHppSnapshotExact`, `hppSnapshot`, and `baseHppSnapshot` from `details` (and `items` if present) whenever `role !== 'ADMIN_PUSAT'`.
3. **WhatsApp Pricing & Shipping Separation:** `WHATSAPP` sales resolve unit prices from the active `OFFLINE` `product_prices` row. `shippingFee` is added to `grossAmount`/`netAmount`, while `shippingSubsidy` is stored separately and excluded from `account_transactions`.
4. **Database Immutability & Single-Use Transitions:** `completeSaleAtomic`, `completeExpenseAtomic`, `update*Draft`, and `cancelDraftAtomic` lock rows with `FOR UPDATE` and enforce `status = 'DRAFT'` before transitioning, returning `409 Conflict` on repeated completion or edits to `COMPLETED`/`CANCELLED` records.

---

## 4. HPP Snapshot Limitation (Database Trigger Constraint)

PostgreSQL triggers `fn_set_transaction_detail_base_hpp()` and `fn_validate_transaction_hpp()` (`database/exports/kiyaku_db.sql`) automatically set and enforce:
- For `FIXED` products: `hpp_snapshot = base_hpp_snapshot` (computed from `fn_get_product_base_hpp(product_id, transaction_date)`).
- For `CUSTOM` products: `hpp_snapshot = base_hpp_snapshot + SUM(custom_component_subtotals)`.

Accordingly, frontend batch packaging and operational overhead costs are **not** injected into `transaction_details.hpp_snapshot`, as doing so would violate `fn_validate_transaction_hpp()`. Any future inclusion of packaging/operational overhead in persisted transaction HPP snapshots requires an explicit schema/trigger decision in a later phase.

---

## 5. Verification Results

- **ESLint (`npm run lint`):** PASS (0 errors).
- **Transactions Unit Tests (`src/features/transactions/__tests__/transactions.test.js`):** 19/19 PASS.
- **Active Backend Vitest Suites (11 active files):** 80/80 PASS.  
  *(Note: Legacy prototype suite `src/features/notes/__tests__/notes.test.js` was excluded from active migration scope until Notes module adaptation; when run together, 5/6 tests in `notes.test.js` fail with `401` due to legacy `employee` JWT tokens.)*
- **Real PostgreSQL Integration Verification (`kiyaku_testing` / `tqbxzncfpikhkvbvuytj`):** 10/10 end-to-end checks PASS:
  1. `OFFLINE` `SALE` `DRAFT` creation + trigger `base_hpp_snapshot`/`hpp_snapshot` population + `KASIR` HPP stripping.
  2. `SALE` `DRAFT` update & recalculation.
  3. Atomic `SALE` completion (`payments` + `account_transactions` `IN` + `v_account_balances` delta + `409` on double-complete / post-complete edit).
  4. `WHATSAPP` `SALE` (`OFFLINE` pricing + `shippingFee`/`shippingSubsidy` separation).
  5. `SALE` `DRAFT` cancellation (`CANCELLED`, 0 payments, 0 ledger).
  6. Rejection of invalid/closed `cashSessionId` (`409`) and unavailable outlet product (`400`).
  7. `INTERNAL` `EXPENSE` lifecycle (create → update → complete → `OUT` ledger & `v_account_balances` decrease, 0 payments).
  8. `EXTERNAL` `EXPENSE` lifecycle (create → complete → 0 payments & 0 ledger movement).
  9. `EXPENSE` `DRAFT` cancellation (`CANCELLED`).
  10. Transaction listing & filtering (`outletId`, `transactionType`, `status`).
