# Deployment Environment Configuration

Dokumen ini memetakan seluruh environment variable untuk `frontend/`, `backend/`, dan `dashboardAnalitik/`. **Jangan pernah mengisi atau meng-commit nilai secret aktual ke repository.**

---

## 1. Backend (`backend/.env` — Server-Side Only)

| Variable | Wajib | Sifat | Development / Staging | Production | Perilaku Jika Hilang / Salah |
|---|---|---|---|---|---|
| `NODE_ENV` | Ya | Non-secret | `development` / `production` (staging sim) | `production` | Default `development`; wajib `production` di prod |
| `HOST` | Ya | Non-secret | `127.0.0.1` | `0.0.0.0` (container/PaaS) | Default `localhost` |
| `PORT` | Ya | Non-secret | `5700` | `5700` / env platform | Default `5700` |
| `DATABASE_URL` | Ya (jika tidak pakai `PG*`) | **SECRET** | Tidak fallback ke prod | `postgres://kiyaku_app.<PROD_REF>:<PWD>@...` | Startup gagal (`Invalid environment configuration`) |
| `TEST_DATABASE_URL` | Testing only | **SECRET** | `postgres://kiyaku_app.<TEST_REF>:<PWD>@...` | **TIDAK BOLEH ADA** | Hanya untuk script testing |
| `JWT_SECRET` | **Wajib di Prod** | **SECRET** | Min 16 char (dev fallback diblokir di prod) | Random >= 32 char | **Startup/sign gagal di `production`** |
| `JWT_EXPIRES_IN` | Opsional | Non-secret | `1d` | `1d` (atau sesuai kebijakan) | Default `1d` |
| `CORS_ORIGINS` | Ya | Non-secret | `http://127.0.0.1:4173,http://localhost:4173` | Origin HTTPS frontend production saja | Origin lain ditolak `403 ERR_CORS_001` |
| `DB_SSL_CA_PATH` | Opsional | Non-secret | `./certs/prod-ca-2021.crt` | `./certs/prod-ca-2021.crt` | Fallback ke default CA path / system TLS |
| `GEMINI_API_KEY` | Opsional (Wajib untuk AI) | **SECRET** | Unset -> AI returns `503 ERR_AI_001` | Key valid server-side | Endpoint `/ai/ask` mengembalikan `503` |

---

## 2. Frontend (`frontend/.env` — Public Build-Time Only)

> [!WARNING]
> Semua variabel `VITE_*` tertanam di bundle JavaScript klien. **DILARANG** menaruh `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, atau password pada variabel `VITE_*`.

| Variable | Wajib | Development / Staging | Production | Catatan |
|---|---|---|---|---|
| `VITE_API_BASE_URL` | **Ya** | `http://127.0.0.1:5710/api/v1` | `https://<api-domain>/api/v1` | Pada `PROD`, jika kosong fallback ke `'/api/v1'` (tidak pernah `localhost:5700`). |
| `VITE_ANALYTICS_DASHBOARD_URL` | Opsional | `http://localhost:8501` | Kosongkan sampai Streamlit terproteksi auth | Harus HTTPS + `?embed=true` jika memakai Streamlit Cloud. |

---

## 3. Analytics (`dashboardAnalitik/.env` — Server-Side Only)

| Variable | Wajib | Sifat | Keterangan |
|---|---|---|---|
| `DATABASE_URL` | Ya | **SECRET** | Wajib menggunakan role read-only (`kiyaku_readonly.<REF>`), bukan `postgres`. |
