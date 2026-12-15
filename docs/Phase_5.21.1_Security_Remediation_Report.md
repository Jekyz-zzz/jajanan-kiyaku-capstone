# Phase 5.21.1 — High Security Findings Remediation Report

**Branch:** `integrate/backend`  
**Database Testing Target:** `kiyaku_testing` (Project Ref: `tqbxzncfpikhkvbvuytj`)  
**Production Database (`ewkbkekynityjhgsjubr`):** Tidak diakses maupun diubah.

---

## 1. Baseline

- Branch aktif: `integrate/backend` (tidak ada commit, push, reset, atau checkout dilakukan).
- Tiga temuan **HIGH** dari Phase 5.21 yang ditindaklanjuti:
  - **H1:** Seluruh 28 tabel `public` memiliki `RLS_ENABLED = 0` dan `anon`/`authenticated` memiliki 203 grant (`SELECT, INSERT, UPDATE, DELETE, TRUNCATE, TRIGGER, REFERENCES`), 27 sequence grant, 15 function `EXECUTE` grant, serta `DEFAULT_ACL` otomatis untuk objek baru.
  - **H2:** Runtime backend di environment testing masih memakai role `postgres` (`rolcreaterole=true`, `rolcreatedb=true`, `rolbypassrls=true`).
  - **H3:** Dependency `frontend/package.json` menggunakan `zod@3.25.76` (`< 4.6.6`, kerentanan HIGH GHSA-mrhx-c7xc-m3w5).

---

## 2. Remediation & Evidence (Sebelum vs Sesudah)

### H1 — Database Privileges & Direct PostgREST Exposure (`FIXED` di `kiyaku_testing`)
- **Root Cause:** Aplikasi menggunakan Express + `pg` secara langsung (tidak memakai PostgREST client), namun default privilege Supabase pada schema `public` memberikan akses penuh ke `anon`, `authenticated`, dan `PUBLIC`.
- **Remediation:**
  - `REVOKE ALL ON SCHEMA public FROM anon, authenticated;` dan `REVOKE CREATE ON SCHEMA public FROM PUBLIC;`
  - `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated, PUBLIC;`
  - `REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated, PUBLIC;`
  - `REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated, PUBLIC;`
  - `ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ... FROM anon, authenticated, PUBLIC;`
- **Evidence:**
  - Sebelum: `anon` & `authenticated` masing-masing memiliki `203` table grants, `27` sequence grants, `15` function grants.
  - Sesudah: `SET LOCAL ROLE anon; SELECT id FROM public.users LIMIT 1;` -> ditolak PostgreSQL `42501 permission denied` (`ANON_BLOCKED: true`).

### H2 — Database Runtime Least Privilege (`FIXED` di `kiyaku_testing`)
- **Root Cause:** Koneksi runtime backend memakai akun `postgres` yang juga memiliki hak migrasi/DDL.
- **Remediation:**
  - Membuat role runtime khusus `kiyaku_app` pada `kiyaku_testing` dengan atribut: `LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS`.
  - Memberikan hanya `USAGE ON SCHEMA public`, `SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public`, `USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public`, dan `EXECUTE ON ALL FUNCTIONS IN SCHEMA public`; mencabut `INSERT, UPDATE, DELETE ON public.schema_migrations FROM kiyaku_app`.
  - Menyimpan `TEST_RUNTIME_DATABASE_URL` di `backend/.env` (tanpa mencetak secret) dan memperbarui dokumentasi `backend/.env.example`.
- **Evidence (`verify_5211_runtime_role.mjs` & `verify_5211_all_apis_runtime.mjs`):**
  - `current_user = 'kiyaku_app'`, `rolsuper = false`, `rolcreatedb = false`, `rolcreaterole = false`, `rolbypassrls = false`.
  - `CREATE TABLE` (`42501`) dan `INSERT INTO public.schema_migrations` (`42501`) ditolak.
  - Seluruh endpoint API aktif (`auth`, `users`, `accounts/balances`, `outlets`, `ingredients`, `products`, `hpp`, `recipes`, `cash-sessions`, `transactions`, `correction-requests`, `reports/daily`, `reports/financial`, `reports/hpp-margin`, dan RBAC `KASIR` `403`) berjalan **PASS** dengan `kiyaku_app`.

### H3 — Frontend `zod` Dependency Upgrade (`FIXED`)
- **Root Cause:** `frontend/package.json` mencantumkan `zod@3.25.76` (tidak diimpor langsung oleh source `frontend/src/`).
- **Remediation:** `npm install zod@^4.6.6` tanpa `--force` dan tanpa menghapus lockfile.
- **Evidence:**
  - Sebelum: `npm audit --omit=dev` -> `1 high severity vulnerability` (`zod < 4.6.6`).
  - Sesudah: `npm audit --omit=dev` -> **`found 0 vulnerabilities`**.

### Backup & Recovery Simulation — Testing Only (`PASS`)
- **Backup:** `pg_dump.exe` terhadap schema `public` `kiyaku_testing` menghasilkan `kiyaku_testing_backup.sql` (`362,207 bytes`, exit code `0`).
- **Isolated Restore:** Restore ke database sementara `kiyaku_restore_test` dengan `psql -v ON_ERROR_STOP=1` (lalu dihapus kembali dengan `DROP DATABASE IF EXISTS kiyaku_restore_test WITH (FORCE)`).
- **Konsistensi Data:**
  - `RESTORE_COUNTS = 28|1|7|448000.00` (28 tabel, 1 view `v_account_balances`, 7 baris `schema_migrations`, total `v_account_balances` = `448000.00`)
  - `ORIG_COUNTS    = 28|1|7|448000.00` (**100% cocok**).

---

## 3. File & Database Objects Terdampak

- **Database Testing (`kiyaku_testing`):**
  - Grants pada schema `public` (tables, views, sequences, functions, default privileges).
  - Role baru `kiyaku_app` (non-superuser, least-privilege runtime).
- **Repository Files:**
  - `frontend/package.json` & `frontend/package-lock.json` (`zod` upgraded to `>= 4.6.6`).
  - `backend/.env.example` (dokumentasi pemisahan runtime role `kiyaku_app.<PROJECT_REF>` dan `TEST_RUNTIME_DATABASE_URL`).
  - `backend/.env` (lokal untracked: ditambahkan `TEST_RUNTIME_DATABASE_URL`).
  - `docs/Phase_5.21.1_Security_Remediation_Report.md`.

---

## 4. Regression Verification Results

| Check | Status | Detail |
|---|---|---|
| Frontend `npm audit --omit=dev` | **PASS** | `0 vulnerabilities` |
| Frontend TypeScript (`tsc --noEmit`) | **PASS** | `0 errors` |
| Frontend Vite Build (`npm run build`) | **PASS** | `built in 2.71s` |
| Backend ESLint (`eslint .`) | **PASS** | `0 errors` |
| Backend Vitest (`--no-file-parallelism --isolate=false`) | **PASS (12/12 active)** | `89 PASS, 5 FAIL (legacy obsolete notes.test.js), 0 SKIPPED` |
| Security HTTP Tests (`verify_521_security_http.mjs`) | **PASS** | `5/5` (headers, CORS `403`, payload `413`, SQLi `400`, rate limit `429`) |
| Runtime Role Least Privilege (`verify_5211_runtime_role.mjs`) | **PASS** | `kiyaku_app` non-superuser, DDL & `schema_migrations` write ditolak (`42501`) |
| All Active APIs under `kiyaku_app` (`verify_5211_all_apis_runtime.mjs`) | **PASS** | Seluruh endpoint aktif & RBAC berjalan normal |
| Backup & Isolated Restore (`pg_dump` + `psql`) | **PASS** | `28|1|7|448000.00` identik |

---

## 5. Remaining Risks & Production Restrictions

1. **Production Database (`ewkbkekynityjhgsjubr`) Belum Diubah:** Remediation H1 (`REVOKE` `anon`/`authenticated`/`PUBLIC`) dan H2 (pembuatan role runtime `kiyaku_app`) baru diterapkan pada `kiyaku_testing`. Prosedur yang sama wajib dieksekusi pada production saat Phase 5.22 dengan persetujuan eksplisit.
2. **AI Assistant (`GEMINI_API_KEY`):** Live LLM generation masih belum teruji karena `GEMINI_API_KEY` belum dipasang di `.env`.
3. **Legacy `notes.test.js`:** Tetap dipertahankan dengan 5 failure `401` sesuai kebijakan audit agar tidak menyembunyikan riwayat modul prototype obsolete.

---

## 6. Status Akhir

**PASS (pada lingkungan testing `kiyaku_testing`)** — Seluruh temuan HIGH (H1, H2, H3) serta simulasi backup & isolated restore telah diremediasi dan terverifikasi pada `kiyaku_testing`, siap untuk dilanjutkan ke rencana eksekusi production pada Phase 5.22 setelah persetujuan.
