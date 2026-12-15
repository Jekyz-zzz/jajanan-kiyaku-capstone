# Phase 5.21 — Production Readiness & Security Audit

**Branch:** `integrate/backend`  
**Database Production Ref (READ-ONLY / UNTOUCHED):** `ewkbkekynityjhgsjubr`  
**Database Testing Ref (Verified Target):** `tqbxzncfpikhkvbvuytj` (`kiyaku_testing`)

---

## 1. Executive Summary

Audit kesiapan production dan keamanan telah dilakukan terhadap aplikasi **Kiyaku** (Frontend React/Vite, Backend Express, dan PostgreSQL 17 Supabase).
- **Hardening keamanan yang berhasil diterapkan langsung (non-breaking):**
  - HTTP security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Resource-Policy: same-site`) dan `app.disable('x-powered-by')` pada `backend/src/app.js`.
  - Batas ukuran payload JSON eksplisit (`express.json({ limit: '100kb' })`) serta rate limiter pada `/api/v1/auth/login` (`20 req/min/IP`) dan `/api/v1/ai/ask` (`15 req/min/IP`).
  - Redaksi secret tambahan di `backend/src/shared/logger.js` (`DATABASE_URL`, `TEST_DATABASE_URL`, `GEMINI_API_KEY`, `*.password`, `*.token`) dan handler `unhandledRejection`/`uncaughtException` di `backend/src/server.js`.
  - Pencegahan fallback `http://localhost:5700/api/v1` pada production build di `frontend/src/services/api.ts` (menggunakan `'/api/v1'` bila `import.meta.env.PROD` dan env API URL tidak diset).
- **Status Akhir Phase 5.21:** **PARTIAL / CONDITIONALLY READY** — Tidak ada bug otorisasi atau kebocoran secret pada source/Git, namun terdapat temuan operasional/keamanan yang wajib diselesaikan sebelum masuk Phase 5.22 (Deployment):
  1. **HIGH:** `RLS_ENABLED = 0` pada seluruh 28 tabel `public` (perlu revokasi hak `anon`/`authenticated` Supabase atau aktivasi RLS).
  2. **HIGH:** Role runtime backend saat ini di environment testing menggunakan `postgres` (`rolcreaterole`, `rolcreatedb`, `rolbypassrls`); production runtime wajib menggunakan role least-privilege terpisah dari credential migration.
  3. **HIGH:** `npm audit --omit=dev` pada `frontend/` melaporkan 1 kerentanan HIGH pada `zod < 4.6.6` (GHSA-mrhx-c7xc-m3w5).
  4. **BLOCKED (Operasional):** `GEMINI_API_KEY` belum tersedia untuk live LLM test, dan restore test backup production terisolasi belum dieksekusi khusus untuk snapshot backup production terkini.

---

## 2. Git & Environment Baseline

- Branch aktif: `integrate/backend`.
- File `.env` tidak ada yang terlacak Git (`git ls-files` hanya melacak `dashboardAnalitik/.env.example` dan `frontend/.env.example`).
- Scanning source frontend mengonfirmasi tidak ada `ewkbkekynityjhgsjubr`, `DATABASE_URL`, `JWT_SECRET`, atau `GEMINI_API_KEY` yang tertanam di kode/bundle klien.

---

## 3. Backend Security Findings

- **Authentication:** Password di-hash dengan `bcryptjs`, tidak ada public registration, `JWT_SECRET` wajib terisi saat `NODE_ENV=production` (`env.js:41`, `auth.middleware.js:18`), dan JWT memiliki masa berlaku (`JWT_EXPIRES_IN` default `1d`).
- **API Hardening (Diterapkan):**
  - `X-Powered-By` dinonaktifkan; header proteksi MIME-sniffing, clickjacking, referrer, dan permissions ditambahkan.
  - Payload JSON dibatasi `100kb` (HTTP `413` terverifikasi).
  - Rate limiter aktif pada `/api/v1/auth/login` (HTTP `429 ERR_RATE_001` terverifikasi) dan `/api/v1/ai/ask`.
  - Seluruh query PostgreSQL menggunakan parameterized placeholders (`$1`, `$2`, ...); error handler menyembunyikan stack trace (`Internal server error` untuk `status >= 500`).

---

## 4. Authorization Matrix

Seluruh enforcement berada di backend Express (`createAuthenticateMiddleware` + `requireRole` + `assertOutletAccess`):
- **`ADMIN_PUSAT`:** Akses penuh user management, master data CRUD, keuangan pusat, seluruh outlet, laporan harian/finansial/HPP-margin, approval/rejection correction requests, dan AI Assistant.
- **`ADMIN_OUTLET` (`KASIR` + `is_outlet_admin=TRUE`):** Terbatas pada outlet yang ditugaskan (`user_outlets`), mengelola cash session outlet-nya, mengajukan correction request, namun ditolak (`403`) untuk approval correction, keuangan pusat, HPP/recipes, dan AI Assistant.
- **`KASIR`:** Terbatas pada outlet yang ditugaskan; ditolak (`403`) untuk master data write, `/accounts`, `/users`, `/ingredients`, `/products/:id/hpp`, `/products/:id/recipes`, `/reports/financial`, `/reports/hpp-margin`, dan `/ai/ask`.

---

## 5. Database Security Findings (`kiyaku_testing`)

- **RLS & PostgREST (`HIGH`):** `PUBLIC_TABLES=28`, `RLS_ENABLED=0`. Selama akses `anon`/`authenticated` Supabase PostgREST tidak direvoke atau RLS belum diaktifkan, klien yang memegang anon key Supabase berpotensi mengakses tabel `public` jika tidak dibatasi grant-nya.
- **Runtime Privilege (`HIGH`):** `postgres` memiliki `rolcreaterole=true`, `rolcreatedb=true`, `rolbypassrls=true`. Untuk production runtime API, gunakan role aplikasi least-privilege terpisah dari `postgres` migration role; pertahankan `kiyaku_readonly` hanya untuk akses baca analitik/audit.
- **TLS & Precision:** Koneksi menggunakan `pg` TLS (`rejectUnauthorized: true` dengan CA Supabase), `BIGINT` diserialisasi sebagai string, dan nominal uang menggunakan `NUMERIC(15,2)`/`NUMERIC(15,4)` + field `*Exact` string.

---

## 6. Secret Management Audit

- `.env` lokal diabaikan Git.
- `VITE_` variables hanya berisi URL publik/non-rahasia (`VITE_API_BASE_URL`, `VITE_ANALYTICS_DASHBOARD_URL`).
- Backend menggunakan Zod fail-fast (`parseEnv`) yang mewajibkan `DATABASE_URL` (atau `PGHOST`/`PGUSER`/`PGDATABASE`) dan `JWT_SECRET` di `production`.
- Pino `logger.js` meredaksi `req.headers.authorization`, `password`, `passwordHash`, `token`, `DATABASE_URL`, `TEST_DATABASE_URL`, dan `GEMINI_API_KEY`.

---

## 7. Migration Readiness

- Seluruh migrations `003_analytics_historical_tables.sql` hingga `009_hpp_overhead_snapshots.sql` telah tercatat berurutan di `public.schema_migrations` pada `kiyaku_testing`.
- Migrations bersifat additive, transaksional (`BEGIN; ... COMMIT;`), dan idempotent; trigger `fn_protect_final_transaction` serta `fn_set_transaction_detail_final_hpp` menjaga integritas transaksi historis.

---

## 8. Backup & Recovery Assessment

- **Status:** **BLOCKED** untuk verifikasi restore snapshot backup production terbaru.
- **Rekomendasi sebelum Phase 5.22:** Aktifkan/verifikasi automated daily backup (atau PITR) pada Supabase production (`ewkbkekynityjhgsjubr`), buat `pg_dump` pre-release sebelum eksekusi migration `004`–`009`, dan uji restore ke project terisolasi dengan target `RPO <= 24 jam` (atau PITR) dan `RTO <= 1 jam`.

---

## 9. Frontend Deployment Readiness

- `frontend/src/services/api.ts` kini fallback ke `'/api/v1'` pada `import.meta.env.PROD` sehingga production build tidak akan memanggil `http://localhost:5700`.
- Build production (`vite build`) sukses (`2.42s`) dan `tsc --noEmit` bebas error (`0` errors).
- **Dependency (`HIGH`):** `npm audit --omit=dev` di `frontend/` mendeteksi `zod < 4.6.6` (GHSA-mrhx-c7xc-m3w5); `backend/` bersih (`0 vulnerabilities`).

---

## 10. AI Assistant Readiness

- Server-side `GEMINI_API_KEY` handling, RBAC (`ADMIN_PUSAT` only), rate limiting (`15 req/min`), grounding konteks pada laporan resmi, dan graceful error `503 ERR_AI_001` telah terverifikasi **PASS**.
- **Live LLM Verification:** **BLOCKED** karena `GEMINI_API_KEY` belum tersedia pada environment pengujian.

---

## 11. Logging & Monitoring

- Pino structured JSON logging dengan `reqId` (`x-request-id`), `userId`, `action`, `statusCode`, `durationMs`, dan redaksi secret.
- Health (`/healthz`) & readiness (`/readyz` dengan DB ping) tersedia.
- `server.js` menangani `SIGINT`, `SIGTERM`, `unhandledRejection`, dan `uncaughtException`.

---

## 12. Deployment Architecture (Rancangan — Belum Dieksekusi)

- **Frontend:** Static hosting (mis. Vercel/Cloudflare Pages) dengan `VITE_API_BASE_URL` & `VITE_ANALYTICS_DASHBOARD_URL` (HTTPS).
- **Backend:** Node.js LTS host dengan HTTPS reverse proxy, `NODE_ENV=production`, `CORS_ORIGINS=<production-origin>`, `JWT_SECRET` (>= 32 char random), `DATABASE_URL` (Supavisor TLS + role least-privilege), dan `GEMINI_API_KEY`.
- **Urutan Deployment:** Backup DB production -> jalankan migrations `004`–`009` -> deploy backend & verifikasi `/healthz` + `/readyz` -> deploy frontend -> jalankan smoke tests login, RBAC, POS, dan laporan. Rollback aplikasi via redeploy artifact sebelumnya; rollback DB via restore backup pre-release.

---

## 13. Vulnerability & Finding Severity Matrix

| ID | Severity | Temuan | Komponen Terdampak | Dampak | Rekomendasi Perbaikan | Verifikasi |
|---|---|---|---|---|---|---|
| SEC-01 | **HIGH** | RLS nonaktif (`RLS_ENABLED=0`) pada 28 tabel `public` | Supabase `public.*` | Risiko akses PostgREST jika grant `anon`/`authenticated` terbuka | `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;` atau aktifkan RLS | Query `pg_tables` & `role_table_grants` |
| SEC-02 | **HIGH** | Runtime DB masih memakai role `postgres` pada testing | DB role configuration | Pelanggaran least privilege (`rolbypassrls`, `rolcreaterole`) | Buat role runtime khusus aplikasi (`SELECT/INSERT/UPDATE/DELETE`) terpisah dari `postgres` | Query `pg_roles` & `current_user` |
| DEP-01 | **HIGH** | `zod < 4.6.6` DoS vulnerability (GHSA-mrhx-c7xc-m3w5) | `frontend/package.json` | Potensi memory exhaustion pada validasi koleksi besar | Upgrade `zod` ke `>= 4.6.6` dan re-run `npm audit` + `vite build` | `npm audit --omit=dev` |
| SEC-03 | **MEDIUM** | Missing security headers, payload limit, & rate limiter | `backend/src/app.js` | Fingerprinting, brute-force login, DoS AI/payload | **FIXED** (`x-powered-by` off, security headers, `100kb` limit, rate limiters) | `verify_521_security_http.mjs` **PASS** |
| SEC-04 | **MEDIUM** | Fallback `localhost:5700` di production build | `frontend/src/services/api.ts` | Browser production memanggil localhost jika env lupa diset | **FIXED** (fallback `'/api/v1'` saat `PROD`) | `vite build` & grep bundle |
| OPS-01 | **MEDIUM** | `GEMINI_API_KEY` belum diset & backup restore belum diuji | `backend/.env`, Supabase backup | Fitur AI live belum teruji; recovery belum terbukti | Set `GEMINI_API_KEY` & uji restore backup ke project terisolasi | Live `/ai/ask` & restore log |

---

## 14. Required Remediation Sebelum Phase 5.22

1. Revoke privilege `anon`/`authenticated` pada schema `public` (atau aktifkan RLS) di database target.
2. Siapkan role database runtime least-privilege khusus backend Express (terpisah dari `postgres` dan `kiyaku_readonly`).
3. Upgrade `zod` frontend ke `>= 4.6.6` dan verifikasi `npm audit --omit=dev`.
4. Lakukan pre-release backup production + uji restore terisolasi, serta pasang `GEMINI_API_KEY` untuk verifikasi live AI Assistant.

---

## 15. Production Deployment Checklist

- [ ] Backup database production `ewkbkekynityjhgsjubr` & verifikasi restore.
- [ ] Pastikan `anon`/`authenticated` Supabase tidak memiliki akses tulis/baca langsung ke tabel `public`.
- [ ] Jalankan migrations `004`–`009` pada production saat maintenance window.
- [ ] Konfigurasikan role runtime least-privilege, `JWT_SECRET` kuat, `CORS_ORIGINS` production, dan `GEMINI_API_KEY`.
- [ ] Build frontend dengan `VITE_API_BASE_URL` HTTPS production.
- [ ] Verifikasi `/healthz`, `/readyz`, login 3 role, POS SALE, dan laporan setelah deploy.

---

## 16. Quality Verification & Final Decision

- **Frontend TypeScript (`tsc --noEmit`):** **PASS** (0 errors)
- **Frontend Production Build (`vite build`):** **PASS** (`built in 2.42s`)
- **Backend ESLint (`eslint .`):** **PASS** (0 errors)
- **Backend Vitest (`npx vitest run --no-file-parallelism --isolate=false`):** **12/12 active suites PASS (89 PASS, 5 FAIL pada legacy obsolete `notes.test.js`, 0 SKIPPED)**
- **Security HTTP Tests (`verify_521_security_http.mjs`):** **PASS** (5/5: headers, CORS 403, payload 413, SQLi 400, rate limiter 429)
- **Dependency Audit (`npm audit --omit=dev`):** Backend **PASS** (0 vulns); Frontend **FAIL** (1 HIGH `zod < 4.6.6`)
- **Live AI LLM & Production Backup Restore:** **BLOCKED**

**Keputusan Akhir:** **PARTIAL** — Aplikasi belum boleh langsung masuk Phase 5.22 Production Deployment sebelum 3 temuan **HIGH** (`RLS/PostgREST grant`, `least-privilege runtime DB role`, `frontend zod upgrade`) serta verifikasi `backup restore` & `GEMINI_API_KEY` diselesaikan.
