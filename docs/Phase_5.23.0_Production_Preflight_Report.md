# Phase 5.23.0 — Production Preflight & Deployment Readiness Audit

**Branch:** `integrate/backend`  
**Mode:** READ-ONLY PREFLIGHT (tidak ada perubahan source code, schema, maupun database production)  
**Testing Database Verified:** `kiyaku_testing` (`tqbxzncfpikhkvbvuytj`)  
**Production Database (`ewkbkekynityjhgsjubr`):** Tidak diakses maupun diubah.

---

## 1. Executive Summary

Audit preflight production (read-only) mengonfirmasi seluruh komponen Release 1 (Frontend React/Vite, Backend Express ESM, paket migrasi PostgreSQL `004`–`009`, serta runbook backup/rollback) berada dalam kondisi siap untuk masuk ke tahap eksekusi deployment terkontrol (**Phase 5.23.1**), dengan syarat seluruh langkah mutasi production tetap menunggu persetujuan eksplisit operator.

---

## 2. Git Baseline

- **Branch aktif:** `integrate/backend`
- **Working tree (`git status --short`):** `81` entries (modified frontend/integration files & untracked `backend/`, `database/migrations/004`–`009`, `docs/`), seluruhnya dipertahankan tanpa pembersihan otomatis.
- **Tracked `.env` check (`git ls-files`):** Hanya `dashboardAnalitik/.env.example` dan `frontend/.env.example` yang terlacak Git; `backend/.env`, `frontend/.env`, dan `dashboardAnalitik/.env` tidak terlacak Git.

---

## 3. Database Environment Verification (`kiyaku_testing`)

- **Testing DB Identity (`preflight_5230.mjs`):**
  - `databaseName`: `postgres`
  - `dbRole`: `kiyaku_app` (non-superuser least privilege)
  - `maskedHost`: `***.supabase.com`
  - `envMode`: `development`
- **Pemisahan Kredensial:** `TEST_DATABASE_URL` memakai `kiyaku_app`, sedangkan kredensial `postgres` DDL dipisahkan ke `TEST_MIGRATION_DATABASE_URL` (hanya untuk migrasi/backup, tidak dipakai runtime). Tidak ada fallback otomatis ke production maupun superuser.

---

## 4. Environment Variable Inventory

### Frontend (`frontend/`)
| Variable | Wajib | Digunakan Oleh | Validasi | Tersedia Saat Ini | Diisi Operator Nanti |
|---|---|---|---|---|---|
| `VITE_API_BASE_URL` (atau `VITE_API_URL`) | **Ya** (Prod) | `src/services/api.ts` | HTTPS URL backend prod; fallback `'/api/v1'` di `PROD` | Unset (di `frontend/.env`) | **Ya** |
| `VITE_ANALYTICS_DASHBOARD_URL` | Opsional (Unset di Release 1) | `src/pages/AnalitikPage.tsx` | HTTPS / localhost only; dinonaktifkan di Release 1 | Unset / commented | Tidak (Release 1 off) |

### Backend (`backend/`)
| Variable | Wajib | Digunakan Oleh | Validasi | Tersedia Saat Ini | Diisi Operator Nanti |
|---|---|---|---|---|---|
| `NODE_ENV` | **Ya** | `src/shared/env.js` | `production` saat rilis | Set (`development`) | **Ya** (`production`) |
| `PORT` | **Ya** | `src/server.js` | Integer `1..65535` (default `5700`) | Set | **Ya** (sesuai PaaS) |
| `DATABASE_URL` | **Ya** | `src/shared/db.js` | Role `kiyaku_app.<PROD_REF>` + TLS | Set (lokal testing) | **Ya** (`kiyaku_app` prod) |
| `TEST_DATABASE_URL` | Testing only | Script uji lokal | Tidak boleh ada di env production | Set (`kiyaku_testing`) | Tidak (hanya lokal) |
| `JWT_SECRET` | **Ya** (Prod) | `src/shared/auth.middleware.js` | Min 16 char (disarankan >= 32 char random) | Set | **Ya** (secret baru prod) |
| `JWT_EXPIRES_IN` | Opsional | `src/shared/auth.middleware.js` | Durasi JWT valid (default `1d`) | Set | Opsional |
| `CORS_ORIGINS` | **Ya** | `src/app.js` | Daftar origin HTTPS frontend production | Set (lokal) | **Ya** (domain prod) |
| `GEMINI_API_KEY` | Opsional | `src/features/ai/ai.service.js` | Server-side only (`503 ERR_AI_001` jika unset) | **Unset** | Opsional (jika AI aktif) |

---

## 5. Hosting Compatibility

| Komponen | Root Directory | Build Command | Start Command | Health / Ready | Port & TLS |
|---|---|---|---|---|---|
| **Frontend (React + Vite)** | `frontend/` | `npm run build` (`dist/`) | Static CDN / SPA fallback `/* -> /index.html` | Static asset HTTP `200` | HTTPS platform; tidak butuh persistent storage |
| **Backend (Express ESM)** | `backend/` | `npm ci --omit=dev` | `npm start` (`node ./src/server.js`) | `GET /healthz` (`200`), `GET /readyz` (`200`/`503`) | `PORT` env; HTTPS via reverse proxy/PaaS; stateless |
| **Database (PostgreSQL 17)** | `database/` | — | Supabase managed | DB ping via `/readyz` | TLS `rejectUnauthorized: true` (`certs/prod-ca-2021.crt`) |
| **Analytics (Streamlit)** | `dashboardAnalitik/` | — | **Tidak dipublikasikan pada Release 1** | — | Ditunda sampai auth server-side tersedia |

---

## 6. Migration Risk Assessment (`003`–`009`)

- **Urutan & Status di `kiyaku_testing`:** `003` s.d. `009` seluruhnya berurutan, tanpa duplikat, tanpa ketergantungan prototype UUID lama, dan sudah tercatat di `public.schema_migrations`.
- **Audit DDL/DML (`Select-String` pada `003`–`009`):**
  - `DROP TABLE`: **0** | `DROP COLUMN`: **0** | `TRUNCATE`: **0** | `DELETE`: **0** | `ALTER TYPE`: **0**.
  - `009_hpp_overhead_snapshots.sql` menambahkan function `fn_set_transaction_detail_final_hpp()`, `fn_validate_transaction_final_hpp()`, dan trigger `trg_zz_*` secara additive & backward-compatible.
- **Risiko:** Membutuhkan akun DDL terpisah (`postgres`) serta maintenance window singkat untuk `ALTER TABLE` pada `004`–`009` dan SQL hardening `kiyaku_app` + `REVOKE anon/authenticated/PUBLIC`. Wajib persetujuan eksplisit sebelum eksekusi.

---

## 7. Backup & Rollback Readiness

| Aspek | Status | Keterangan |
|---|---|---|
| **Logical Backup & Isolated Restore (`kiyaku_testing`)** | **READY (Tested)** | `pg_dump --schema=public` (`362,207 bytes`) + restore ke `kiyaku_restore_test` identik (`28|1|7|448000.00`). |
| **Production Pre-Release Backup (`ewkbkekynityjhgsjubr`)** | **NOT VERIFIED** | Belum diambil karena Phase 5.23.0 bersifat read-only; wajib diambil sebelum migration production. |
| **Supabase PITR** | **NOT VERIFIED** | Belum dikonfirmasi pada paket/dashboard Supabase production; jangan diasumsikan aktif sebelum dicek. |
| **App & DB Rollback Plan** | **READY (Documented)** | Rollback frontend/backend via redeploy versi sebelumnya; DB memprioritaskan forward-fix atau restore backup pre-release. |

---

## 8. Security Verification

- **Bundle Scan (`frontend/dist/assets/*.js`):** `localhost:5700=False`, `ewkbkekynityjhgsjubr=False`, `streamlit.app=False`, `DATABASE_URL=False`, `JWT_SECRET=False` (hanya string pesan error `"GEMINI_API_KEY belum tersedia"` yang muncul di UI).
- **Backend Security:** `kiyaku_app` least privilege, `X-Powered-By` nonaktif, security headers, JSON limit `100kb`, rate limiter `/auth/login` & `/ai/ask`, Pino redaction, dan pembatasan RBAC (`ADMIN_PUSAT`, `KASIR`, `is_outlet_admin`) telah terverifikasi pada `kiyaku_testing`.
- **Legacy `notes.test.js`:** 5 test API prototype obsolete (`401`) tetap dipertahankan sesuai kebijakan.

---

## 9. Production Switch Checklist

1. **[APPROVAL WAJIB]** Persetujuan eksplisit deployment production dari pemilik sistem.
2. Verifikasi project Supabase production (`ewkbkekynityjhgsjubr`) & cek status PITR.
3. Ambil pre-release backup production (`pg_dump`) dan verifikasi integritas file backup.
4. Periksa `public.schema_migrations` aktual pada production (`003` baseline).
5. Review ulang dampak SQL `004`–`009` + skrip role `kiyaku_app` & `REVOKE anon/authenticated/PUBLIC`.
6. **[APPROVAL WAJIB]** Persetujuan eksplisit menjalankan migration `004`–`009` pada production.
7. Jalankan migration `004`–`009` menggunakan kredensial DDL `postgres` (bukan `kiyaku_app`).
8. Verifikasi `schema_migrations`, `28` tabel, `1` view `v_account_balances`, serta terapkan `kiyaku_app` + `REVOKE anon/authenticated/PUBLIC`.
9. Konfigurasikan backend runtime env production (`DATABASE_URL` memakai `kiyaku_app`, `NODE_ENV=production`, `JWT_SECRET` baru, `CORS_ORIGINS` production).
10. Konfigurasikan frontend build env (`VITE_API_BASE_URL` HTTPS production; biarkan `VITE_ANALYTICS_DASHBOARD_URL` unset).
11. **[APPROVAL WAJIB]** Deploy backend & verifikasi `/healthz` dan `/readyz`.
12. **[APPROVAL WAJIB]** Deploy frontend SPA & verifikasi asset + SPA routing.
13. Jalankan smoke test production (login, RBAC, master data read, transaksi uji terkontrol/read-only check, AI `503`/live).
14. Verifikasi `transaction_audit_logs`, `v_account_balances`, dan isolasi lintas outlet.

---

## 10. Blockers & Unresolved Decisions

1. Pemilihan provider hosting production (Vercel/Netlify & Render/Railway/VPS) + domain HTTPS resmi belum ditetapkan operator.
2. Ketersediaan `GEMINI_API_KEY` production (opsional: AI tetap graceful `503` bila unset).
3. Verifikasi status automated backup / PITR pada dashboard Supabase production `ewkbkekynityjhgsjubr`.

---

## 11. Final Decision

**`READY FOR PHASE 5.23.1`**

Seluruh preflight teknis, audit keamanan, dan kesiapan paket rilis pada lingkungan staging/testing (`kiyaku_testing`) dinyatakan **READY**. Langkah selanjutnya adalah eksekusi terkontrol sesuai **Production Switch Checklist** setelah konfirmasi hosting dan persetujuan eksplisit operator.
