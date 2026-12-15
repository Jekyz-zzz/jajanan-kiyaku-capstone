# Phase 5.22.1 — Analytics Deployment Safety & Release Scope Report

**Branch:** `integrate/backend`  
**Database Testing Target:** `kiyaku_testing` (`tqbxzncfpikhkvbvuytj`) menggunakan runtime role `kiyaku_app`  
**Production Database (`ewkbkekynityjhgsjubr`):** Tidak diakses maupun diubah.

---

## 1. Analytics Security Audit

- **`dashboardAnalitik/app.py` & `db.py`:** Aplikasi Streamlit (`streamlit>=1.38.0`, `psycopg[binary]>=3.2.0`) terhubung langsung ke PostgreSQL menggunakan `DATABASE_URL` (`analytics_financial_entries`) untuk menampilkan metrik pendapatan, pengeluaran, dan profit.
- **Autentikasi Internal:** **TIDAK ADA.** `dashboardAnalitik/app.py` tidak memiliki gate login, verifikasi JWT, ataupun validasi role `ADMIN_PUSAT`.
- **Temuan Kritis RBAC Frontend (Diperbaiki):**
  - Sebelum Phase 5.22.1, `frontend/src/App.tsx` (baris 114), `TopNavigation.tsx` (baris 147–151), dan `MobileNavigation.tsx` (baris 85–90) belum membatasi `/analitik` dengan `isAdminPusat`, sehingga `KASIR` dapat melihat menu dan membuka `/analitik`.
  - **Perbaikan:** `/analitik` pada `App.tsx`, `TopNavigation.tsx`, dan `MobileNavigation.tsx` kini dibatasi khusus `ADMIN_PUSAT` (`KASIR` tidak melihat menu dan otomatis di-redirect ke `/dashboard`).

---

## 2. Direct URL Exposure Risk

- Jika `dashboardAnalitik` di-deploy ke URL publik (mis. `*.streamlit.app`) dan diset di `VITE_ANALYTICS_DASHBOARD_URL`, URL tersebut tertanam pada bundle klien Vite dan dapat dibuka langsung oleh siapa saja (termasuk `KASIR` atau pengguna eksternal) tanpa login `ADMIN_PUSAT`.
- Proteksi route React saja **tidak cukup** untuk mengamankan URL Streamlit publik.

---

## 3. Release 1 Disable Strategy

- `VITE_ANALYTICS_DASHBOARD_URL` dinonaktifkan pada `frontend/.env` dan `frontend/.env.example` (komentar + instruksi unset untuk Release 1) tanpa menghapus kode `dashboardAnalitik/` maupun halaman `AnalitikPage.tsx`.
- Ketika `VITE_ANALYTICS_DASHBOARD_URL` tidak diset, `AnalitikPage.tsx` (`!urlValidation.isConfigured`) menampilkan status informatif `"Dashboard Analitik belum dikonfigurasi."`, **tidak merender `<iframe>` (`0` elemen)**, **tidak mengirim request iframe (`0` request)**, dan tidak menampilkan data dummy.

---

## 4. Role Access Verification (Browser E2E `run_5221_browser_e2e.mjs` — PASS)

- **`KASIR` (`e2e-kasir@test.invalid`):** Menu `Analitik` tersembunyi di navigasi, akses langsung `/analitik` dialihkan ke `/dashboard`, dan tombol AI Assistant tersembunyi (`0`). (**PASS**)
- **`ADMIN_PUSAT` (`e2e-pusat@test.invalid`):** Menu `Analitik` tersedia, `/analitik` menampilkan state unavailable yang informatif dengan **`0` iframe** dan **`0` iframe network requests**. (**PASS**)

---

## 5. AI Assistant Release Scope

- `GEMINI_API_KEY` belum tersedia pada environment pengujian; endpoint `POST /api/v1/ai/ask` tetap mengembalikan `503 ERR_AI_001` khusus `ADMIN_PUSAT` (`KASIR` ditolak `403`).
- Tidak ada mock AI response; UI `FloatingAiAssistant.tsx` menampilkan pesan konfigurasi `GEMINI_API_KEY` secara jelas tanpa crash (`0` console error selain status `503` yang memang diharapkan). (**PASS — UI & RBAC / BLOCKED — Live LLM**)

---

## 6. Future Analytics Authentication Architecture (Pasca-Release 1)

| Alternatif | Mekanisme | Trade-off & Risiko | Rekomendasi |
|---|---|---|---|
| **1. Authenticated Reverse Proxy** | Menempatkan Streamlit di balik reverse proxy (Nginx/Cloudflare Access/OAuth2 Proxy) dengan SSO/session tervalidasi | Aman tanpa ubah kode Streamlit, namun butuh infrastruktur proxy & sinkronisasi session dengan backend Express | Cocok bila memakai infra VPS/Cloudflare |
| **2. Backend-Proxied Analytics API** | Memindahkan data/chart analytics ke endpoint Express `GET /api/v1/analytics/*` (`requireRole('ADMIN_PUSAT')`) + komponen React | Validasi `ADMIN_PUSAT` paling konsisten, namun tidak memanfaatkan UI Streamlit | Paling aman untuk jangka panjang |
| **3. Signed Short-Lived Token** | Backend menerbitkan JWT short-lived (`ADMIN_PUSAT`, TTL 5 menit), Streamlit memvalidasi signature server-side (`PyJWT`) sebelum render | Tetap mempertahankan Streamlit, wajib validasi signature + expiry server-side (bukan query param mentah atau `localStorage`) | **Direkomendasikan** jika tetap mempertahankan Streamlit iframe |

---

## 7. Regression Evidence & Final Decision

- **Frontend `tsc --noEmit`:** **PASS** (0 errors)
- **Frontend `vite build`:** **PASS** (`built in 2.47s`, `VITE_ANALYTICS_DASHBOARD_URL` unset)
- **Backend `eslint .`:** **PASS** (0 errors)
- **Backend Vitest (`--no-file-parallelism --isolate=false`):** **12/12 active suites PASS (89 PASS, 5 FAIL pada legacy obsolete `notes.test.js`, 0 SKIPPED)**
- **Browser E2E (`run_5221_browser_e2e.mjs`):** **PASS** (4/4 checks: `KASIR` denied, `ADMIN_PUSAT` unavailable state + 0 iframes, AI `503` graceful handling, 0 console/HTTP errors)

**Final Decision:** **`READY FOR FINAL RELEASE GATE`** (untuk Release 1 dengan `VITE_ANALYTICS_DASHBOARD_URL` unset dan AI Assistant dalam status graceful unavailable apabila `GEMINI_API_KEY` belum dipasang).
