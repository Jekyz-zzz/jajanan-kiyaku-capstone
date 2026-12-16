# Dashboard Analitik Kiyaku (Streamlit — Private Gateway Mode)

Modul visualisasi dan analitik keuangan Jajanan Kiyaku berbasis **Python + Streamlit** (`app.py`) yang berjalan pada host/port privat di belakang **Backend Authentication Gateway** (`/analytics`).

## Arsitektur & Keamanan

- **Akses Terbatas (`ADMIN_PUSAT` only):** Dashboard hanya dapat diakses oleh user `ADMIN_PUSAT` melalui halaman `/analitik` pada frontend React dan Backend Authentication Gateway (`/analytics/*`). Port Streamlit tidak boleh diekspos ke publik.
- **Sumber Data Tunggal (Dedicated Analytics API):** Seluruh data diambil secara *read-only* melalui `api_client.py` ke:
  - `GET /api/v1/analytics/overview`
  - `GET /api/v1/analytics/daily-series`
  - `GET /api/v1/analytics/products`
- **Zero Direct PostgreSQL Access:** `db.py` menonaktifkan koneksi PostgreSQL langsung (`DatabaseAccessDisabledError`). Streamlit tidak menggunakan `DATABASE_URL` dan tidak mengakses tabel `analytics_financial_entries` secara langsung.
- **Autentikasi Internal:** Setiap request dari Streamlit ke Dedicated Analytics API ditandatangani dengan `X-Analytics-Service-Signature` + one-time nonce (`X-Analytics-Service-Nonce`) + `X-Analytics-Gateway-Assertion`.
- **Production Read-Only Policy:** Tidak ada fallback ke dataset dummy, tidak ada upload CSV/XLSX, dan tidak ada retraining model dari UI.
- **Status Forecasting:** Modul forecasting (`forecast_kiyaku.py` / `Model_Prediksi_Kiyaku.ipynb`) saat ini **dinonaktifkan** dan tidak memanggil `joblib.load()` hingga verifikasi provenance artifact, SHA-256 resmi, dan kompatibilitas dependency dari tim Data Science selesai (Phase 5.29.7.2).

## Environment Variables (Dual Data Source — Fail-Closed)

- `ANALYTICS_MODE`: `production` (default, fail-closed), `development`, atau `preview`
- `ANALYTICS_DATA_SOURCE`: `api` (default, wajib untuk Production) atau `preview_dataset` (khusus Preview/Development menggunakan `dataset_dummy_kiyaku.csv` tanpa PII & tanpa koneksi DB/API)
- `KIYAKU_BACKEND_INTERNAL_URL`: URL internal Express Backend untuk mode `api` (default `http://127.0.0.1:5700`)
- `ANALYTICS_SERVICE_SECRET`: Secret HMAC service-to-service untuk mode `api` (minimal 16 karakter pada `ANALYTICS_MODE=production`)

> **Aturan Fail-Closed:** `ANALYTICS_MODE=production` menolak `preview_dataset`, dan `preview_dataset` menolak keberadaan `DATABASE_URL`, `TEST_DATABASE_URL`, `ANALYTICS_SERVICE_SECRET`, maupun `KIYAKU_BACKEND_INTERNAL_URL`. Tidak ada fallback otomatis antara API dan dataset preview.

## Menjalankan Secara Lokal (Di Belakang Gateway)

```bash
streamlit run dashboardAnalitik/app.py --server.address 127.0.0.1 --server.port 8501 --server.baseUrlPath analytics --server.headless true
```
