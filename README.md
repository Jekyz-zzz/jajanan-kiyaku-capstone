# Jajanan Kiyaku — POS, Financial Management & Analytics System

Aplikasi operasional Point of Sale (POS), perhitungan Harga Pokok Penjualan (HPP), pencatatan keuangan multi-outlet, integrasi WhatsApp Order Reader, dan Dashboard Analitik untuk UMKM **Jajanan Kiyaku**.

---

## 1. Prasyarat Software & Runtime

- **Node.js** `v20+` / `v22+` dan **npm** (untuk `backend/` dan `frontend/`).
- **Python** `3.10+` / `3.11+` dan **pip** (untuk `dashboardAnalitik/`).
- **PostgreSQL 17** / akses database **Testing** (`kiyaku_testing`) yang terotorisasi.
  > **Peringatan Keamanan:** Jangan pernah menggunakan credential atau connection string **Production** untuk pengembangan atau pengujian lokal.

---

## 2. Struktur Project

```text
kiyaku/
├── backend/            # Express REST API, PostgreSQL runtime (kiyaku_app), Analytics API & Gateway
├── frontend/           # React 19 + TypeScript + Vite 8 + Tailwind CSS v4
├── dashboardAnalitik/  # Python + Streamlit Analytics Dashboard (Private Gateway & Preview modes)
├── database/           # Schema PostgreSQL, migrasi 003–011, seeds, & dokumentasi
└── docs/               # Dokumentasi teknis & laporan audit fase
```

---

## 3. Konfigurasi Environment (`.env` dari `.env.example`)

Salin masing-masing `.env.example` menjadi `.env` lokal tanpa melakukan commit file `.env` asli (`.gitignore` sudah melindungi `.env` dan `.env.*` serta mengecualikan `!.env.example`):

1. **Backend (`backend/.env.example` → `backend/.env`):**
   - Wajib lokal/testing: `NODE_ENV=development`, `HOST=localhost`, `PORT=5700`, `DATABASE_URL` (koneksi Testing dengan role least-privilege `kiyaku_app`), `JWT_SECRET` (min. 16 karakter), `CORS_ORIGINS=http://localhost:3001,http://localhost:5173`.
   - Gateway Analitik: `ANALYTICS_GATEWAY_ENABLED=true`, `ANALYTICS_INTERNAL_URL=http://127.0.0.1:8501`, `ANALYTICS_SESSION_SECRET`, `ANALYTICS_SERVICE_SECRET`, `ANALYTICS_COOKIE_SAMESITE=lax`.
   - Opsional AI & Order Reader: `GEMINI_API_KEY=` (simpan hanya di backend / secret manager, **jangan pernah** menaruhnya di `VITE_*`), `ORDER_READER_URL`, `ORDER_READER_API_KEY`.
   - Migration/Seed Testing (hanya saat menjalankan script CLI): `MIGRATION_DATABASE_URL` / `TEST_DATABASE_URL` (jangan taruh `TEST_DATABASE_URL` di environment Production).
2. **Frontend (`frontend/.env.example` → `frontend/.env`):**
   - `VITE_API_BASE_URL=http://localhost:5700/api/v1`
   - `VITE_ANALYTICS_GATEWAY_URL=` (opsional; default memakai `/analytics/` melalui same-origin gateway)
3. **Dashboard Analitik (`dashboardAnalitik/.env.example` → konfigurasi proses Streamlit):**
   - **Mode Production / Gateway (`api`):** `ANALYTICS_MODE=production`, `ANALYTICS_DATA_SOURCE=api`, `KIYAKU_BACKEND_INTERNAL_URL=http://127.0.0.1:5700`, `ANALYTICS_SERVICE_SECRET=<secret>`.
   - **Mode Preview / Development (`preview_dataset`):** `ANALYTICS_MODE=preview`, `ANALYTICS_DATA_SOURCE=preview_dataset` (menggunakan `dataset_dummy_kiyaku.csv`, **tanpa** `DATABASE_URL`, `ANALYTICS_SERVICE_SECRET`, maupun `KIYAKU_BACKEND_INTERNAL_URL`).

---

## 4. Menjalankan Aplikasi Secara Lokal

> Port terverifikasi saat ini: **Frontend `3001`**, **Backend `5700`** (`http://localhost:5700/api/v1`), **Streamlit Privat `8501`**. Port dapat disesuaikan melalui konfigurasi jika diperlukan.

### A. Menjalankan Backend (`backend/`)
```powershell
cd backend
npm install
npm run dev    # atau: npm start
```
Verifikasi cepat: `GET http://localhost:5700/healthz` mengembalikan `200 OK`.

### B. Menjalankan Frontend (`frontend/`)
Jalankan pada port `3001` agar selaras dengan `CORS_ORIGINS` backend (`http://localhost:3001,http://localhost:5173`):
```powershell
cd frontend
npm install
npm run dev -- --port 3001 --strictPort
```

### C. Menjalankan Dashboard Analitik Streamlit (`dashboardAnalitik/`)
```powershell
cd dashboardAnalitik
python -m pip install -r requirements.txt
```
- **Mode Private Gateway (belakang Backend `/analytics`, `ADMIN_PUSAT` only):**
  ```powershell
  python -m streamlit run app.py --server.address 127.0.0.1 --server.port 8501 --server.baseUrlPath analytics --server.headless true
  ```
- **Mode Preview / Development (Dataset Agregat `dataset_dummy_kiyaku.csv`):**
  ```powershell
  $env:ANALYTICS_MODE="preview"; $env:ANALYTICS_DATA_SOURCE="preview_dataset"
  python -m streamlit run app.py --server.headless true
  ```

### Arsitektur Analytics & Status Forecasting
- **Production:** Streamlit hanya membaca Dedicated Analytics API (`/api/v1/analytics/*`) melalui Backend Authentication Gateway (`/analytics`, role `ADMIN_PUSAT` saja). Akses PostgreSQL langsung (`db.py`), fallback ke dataset dummy, unggah CSV manual, dan retraining UI **dinonaktifkan**.
- **Forecasting:** Modul forecasting (`forecast_kiyaku.py` / `joblib.load()`) saat ini **dinonaktifkan** sampai provenance artifact dan kompatibilitas dependency dari tim Data Science dikonfirmasi.

---

## 5. Menjalankan Test

- **Backend (`backend/`):**
  - `npm test` — Menjalankan suite Vitest (`migrate`, `seed-katalog`, `products`, `transactions`, `analytics`, `analytics-gateway`, `reports-ai`)
  - `npm run lint` — Menjalankan ESLint (`eslint .`)
- **Frontend (`frontend/`):**
  - `npm run lint` — TypeScript check (`tsc --noEmit`)
  - `npx tsx --test src/data/__tests__/*.test.ts src/utils/__tests__/*.test.ts` — Unit tests frontend
  - `npm run build` — Production build (`vite build`)
- **Dashboard Analitik (`dashboardAnalitik/`):**
  - `python -m unittest discover -s tests -v` — Unit & isolation tests Dual Data Source dan API client

---

## 6. Perbedaan Testing, Preview/Development, dan Production

| Aspek | Testing (Lokal/QA) | Preview / Development (GitHub/Demo) | Production |
|---|---|---|---|
| **Database** | `kiyaku_testing` (`kiyaku_app`) | Tidak ada (tanpa akses DB) | Database operasional (`kiyaku_app`, `NODE_ENV=production`) |
| **Sumber Data Analitik** | Dedicated Analytics API (`api`) | `dataset_dummy_kiyaku.csv` (`preview_dataset`) | Dedicated Analytics API (`api`, *fail-closed*) |
| **Akses Streamlit** | Gateway lokal `/analytics` (`ADMIN_PUSAT`) | Standalone / dev preview (tanpa secret Production) | Privat di belakang Gateway (`/analytics`, `ADMIN_PUSAT` only) |

---

## 7. Troubleshooting

- **Login gagal dengan HTTP 403 (`ERR_CORS_001`):** Port frontend (mis. `3000`) belum termasuk di `CORS_ORIGINS` pada `backend/.env`. Jalankan frontend di port `3001` (`npm run dev -- --port 3001 --strictPort`) atau tambahkan origin yang sesuai ke `CORS_ORIGINS` lalu restart backend.
- **API base URL salah / tidak terhubung ke backend:** Periksa `VITE_API_BASE_URL` pada `frontend/.env` (pastikan `http://localhost:5700/api/v1` dan diakhiri `/api/v1`).
- **Port sudah digunakan (`EADDRINUSE`):** Periksa proses yang listen di port `3001` / `5700` dan hentikan proses duplikat sebelum menjalankan ulang server.
- **Backend tidak terhubung ke database:** Pastikan `DATABASE_URL` pada `backend/.env` mengarah ke database **Testing** yang valid dan CA/TLS sesuai (`DB_SSL_CA_PATH` / `DB_SSL_CA_PEM`).
- **Analytics Dashboard tidak tersedia:** Pastikan backend berjalan, session `ADMIN_PUSAT` aktif, dan Streamlit berjalan privat di `127.0.0.1:8501` dengan `--server.baseUrlPath analytics` (serta `ANALYTICS_SERVICE_SECRET` cocok antara backend dan Streamlit).
- **Perubahan `.env` frontend belum terbaca Vite:** Hentikan dan jalankan ulang `npm run dev -- --port 3001 --strictPort` karena Vite membaca `VITE_*` saat startup.
