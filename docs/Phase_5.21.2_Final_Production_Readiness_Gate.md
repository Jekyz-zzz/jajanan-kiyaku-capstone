# Phase 5.21.2 — Final Production Readiness Gate Report

**Branch:** `integrate/backend`  
**Database Testing Target:** `kiyaku_testing` (Project Ref: `tqbxzncfpikhkvbvuytj`)  
**Production Database (`ewkbkekynityjhgsjubr`):** Tidak diakses maupun diubah.

---

## 1. Ringkasan Temuan Phase 5.21 & 5.21.1

| ID | Severity | Temuan | Status Akhir |
|---|---|---|---|
| SEC-01 / H1 | **HIGH** | RLS nonaktif & default grant `anon`/`authenticated`/`PUBLIC` terbuka di schema `public` | **FIXED** di `kiyaku_testing` (wajib diterapkan di production pada Phase 5.22) |
| SEC-02 / H2 | **HIGH** | Runtime backend memakai role `postgres` | **FIXED** (`TEST_DATABASE_URL` kini memakai `kiyaku_app.tqbxzncfpikhkvbvuytj`) |
| DEP-01 / H3 | **HIGH** | Frontend `zod < 4.6.6` (GHSA-mrhx-c7xc-m3w5) | **FIXED** (`zod@4.6.7`, `0 vulnerabilities`) |
| SEC-03 | **MEDIUM** | Missing security headers, body limit, rate limiter | **FIXED** (`backend/src/app.js`) |
| SEC-04 | **MEDIUM** | Fallback `localhost:5700` di production build | **FIXED** (`frontend/src/services/api.ts`, terverifikasi `0` match di `dist/assets/*.js`) |
| OPS-01 | **MEDIUM** | `GEMINI_API_KEY` belum terpasang di environment | **BLOCKED (Live LLM)** — RBAC & `503 ERR_AI_001` **PASS** |

---

## 2. Bukti Runtime Role Aktual (`kiyaku_app`)

- `backend/.env` (`TEST_DATABASE_URL`) telah diperbarui untuk menggunakan `kiyaku_app.tqbxzncfpikhkvbvuytj` (tanpa fallback ke `postgres` atau production `ewkbkekynityjhgsjubr`).
- `backend/src/server.js` memverifikasi identitas database saat startup tanpa mencetak kredensial:
  ```json
  {"level":30,"host":"127.0.0.1","port":5710,"msg":"Kiyaku-be server started"}
  {"level":30,"database":"postgres","dbRole":"kiyaku_app","msg":"Database runtime identity verified"}
  ```
- Role `kiyaku_app` memiliki `rolsuper=false`, `rolcreatedb=false`, `rolcreaterole=false`, `rolbypassrls=false`, serta ditolak (`42501`) saat mencoba `CREATE TABLE` maupun `INSERT` ke `public.schema_migrations`.

---

## 3. Verifikasi Keamanan Database (`kiyaku_testing`)

- **Privilege & PostgREST:** `anon`, `authenticated`, dan `PUBLIC` tidak dapat membaca/menulis tabel bisnis (`SET LOCAL ROLE anon` -> `42501 permission denied`), sequence, maupun function di `public`.
- **Status RLS:** `RLS_ENABLED = 0` dipertahankan secara sadar karena aplikasi mengakses PostgreSQL langsung melalui Express (`kiyaku_app`), sedangkan akses PostgREST (`anon`/`authenticated`) telah dicabut dan isolasi data ditegakkan di backend Express (`requireRole` + `assertOutletAccess`).
- **API Isolation & RBAC:** Unauthenticated (`401`), `KASIR` cross-outlet (`403/404`), `ADMIN_OUTLET` central finance/approval (`403`), dan `ADMIN_PUSAT` penuh (`200`) terverifikasi pada backend `kiyaku_app`.

---

## 4. Backup Coverage Assessment

- **Cakupan `pg_dump --schema=public` (`362,207 bytes`):** Mencakup seluruh 28 tabel + data bisnis, index, constraint, function, trigger, 1 view (`v_account_balances`), dan 7 baris `schema_migrations` (`003`–`009`). Restore ke database uji terisolasi `kiyaku_restore_test` menghasilkan hitungan identik (`28|1|7|448000.00`).
- **Batasan yang Wajib Dipahami untuk Production:**
  - Logical `pg_dump --schema=public` **tidak** mencakup global role/privilege definitions (`pg_dumpall --globals-only` atau skrip `CREATE ROLE` + `GRANT`/`REVOKE`), maupun schema internal Supabase (`auth`, `storage`, extensions).
  - Untuk production (`ewkbkekynityjhgsjubr`), gunakan kombinasi **Supabase automated backup / PITR**, **`pg_dump` pre-release**, serta **skrip SQL role/privilege (`kiyaku_app`, `kiyaku_readonly`, `REVOKE anon/authenticated`)** secara terpisah.

---

## 5. Financial & Master Data Regression (Backend `kiyaku_app`)

- **Financial & RBAC Audit (`verify_5203_pg_audit.mjs` — PASS):**
  - Auth & RBAC matrix + AI `503 ERR_AI_001` (**PASS**).
  - `SALE` (`DRAFT -> QRIS COMPLETED` net after fee + `final_hpp_snapshot`) & `EXPENSE` (`INTERNAL` `OUT` tanpa payment palsu vs `EXTERNAL` 0 ledger/payment) (**PASS**).
  - Correction Full Reversal + Replacement + concurrent approval guard (`Promise.all` -> 1 `200`, 1 rejected) + `transaction_audit_logs` (**PASS**).
  - Rekonsiliasi `GET /reports/financial` vs `public.v_account_balances` & Cash Session ledger isolation (**PASS**).
- **Master Data Audit (`verify_master_data_pg.mjs` — PASS):**
  - RBAC `KASIR` `403`, CRUD Outlets/Ingredients/Products/Prices/Active Recipe/Custom Components, duplikasi `409`, FK protection `409`, dan immutability snapshot HPP transaksi historis (**PASS**).

---

## 6. Dependency, Secret & AI Readiness

- **Dependencies:** `npm audit --omit=dev` -> Backend **`0 vulnerabilities`**, Frontend **`0 vulnerabilities`** (`zod@4.6.7`).
- **Secrets & Bundle:** Tidak ada `.env` yang terlacak Git (`git ls-files`); `frontend/dist/assets/*.js` memiliki **`0`** kemunculan `localhost:5700` maupun credential.
- **AI Readiness:** `GEMINI_API_KEY` belum diset di environment pengujian sehingga live Gemini LLM completion berstatus **BLOCKED**; RBAC (`ADMIN_PUSAT` only), rate limit (`15 req/min`), dan error handling `503 ERR_AI_001` berstatus **PASS**.

---

## 7. Final Regression Results

| Check | Status | Detail |
|---|---|---|
| Frontend TypeScript (`tsc --noEmit`) | **PASS** | `0 errors` |
| Frontend Production Build (`vite build`) | **PASS** | `built in 2.28s` (`0` match `localhost:5700`) |
| Backend ESLint (`eslint .`) | **PASS** | `0 errors` |
| Backend Vitest (`--no-file-parallelism --isolate=false`) | **PASS (12/12 active)** | `89 PASS, 5 FAIL (legacy obsolete notes.test.js), 0 SKIPPED` |
| Security HTTP (`verify_521_security_http.mjs`) | **PASS** | `5/5` (headers, CORS `403`, payload `413`, SQLi `400`, rate limit `429`) |
| Financial & RBAC Audit (`verify_5203_pg_audit.mjs`) | **PASS** | `4/4` blocks PASS under `kiyaku_app` |
| Master Data Audit (`verify_master_data_pg.mjs`) | **PASS** | `4/4` blocks PASS under `kiyaku_app` |
| Browser E2E (`run_5203_browser_e2e.mjs`) | **PASS** | `7/7` browser checks PASS under `kiyaku_app` (AI LLM BLOCKED) |

---

## 8. Deployment Prerequisites & Remaining Risks

1. **Prerequisites Wajib Sebelum Eksekusi Phase 5.22:**
   - Ambil backup production `ewkbkekynityjhgsjubr` sebelum menjalankan perubahan apa pun.
   - Terapkan migrations `004`–`009` serta SQL hardening (`REVOKE` `anon`/`authenticated`/`PUBLIC` dan pembuatan role runtime `kiyaku_app`) pada production.
   - Konfigurasikan `DATABASE_URL` (dengan `kiyaku_app`), `JWT_SECRET` (>= 32 char random), `CORS_ORIGINS` domain production, `VITE_API_BASE_URL` HTTPS production, dan `GEMINI_API_KEY`.
2. **Remaining Risks:** Live AI Gemini completion belum teruji sampai `GEMINI_API_KEY` dipasang; 5 test API pada legacy obsolete `notes.test.js` tetap gagal (`401`).

---

## 9. Final Decision

**READY FOR PHASE 5.22**

Seluruh temuan **CRITICAL/HIGH** telah diselesaikan dan terverifikasi pada `kiyaku_testing` menggunakan role runtime least-privilege `kiyaku_app`, `zod@4.6.7`, tanpa secret leakage, dengan integritas finansial dan Browser E2E yang konsisten.
