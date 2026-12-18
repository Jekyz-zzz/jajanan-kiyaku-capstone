# Jajanan Kiyaku — Sistem POS, Keuangan, & Analitik UMKM

## 1. Deskripsi Singkat Proyek

**Jajanan Kiyaku** adalah sistem **Point of Sale (POS)** berbasis web terintegrasi nota untuk mengatasi pencatatan manual dan menekan selisih saldo kas pada UMKM kuliner (multi-outlet: outlet pusat dan cabang/stand *Car Free Day*).

### Fitur Unggulan
- **AI Order Reader (CRF v3 — `ai-order-reader/`):** Mengubah pesan pesanan WhatsApp berbahasa Indonesia/Sunda informal menjadi draf item nota secara otomatis (menu, topping, varian, jumlah, dan catatan), lengkap dengan penandaan item ragu (`perlu_dicek`) dan fallback aman ke input manual.
- **POS & Nota Terintegrasi (`frontend/` + `backend/`):** Pembuatan nota baru, *open bill* (`DRAFT`), penyelesaian pembayaran Tunai (dengan kembalian) dan QRIS (`qrisGross`, `qrisAdminFee`, `qrisNet`), koreksi/reversal transaksi, serta cetak nota thermal & kirim struk WhatsApp.
- **Pengelolaan Sesi Kas (`cash-sessions`):** Buka sesi kas awal, pencatatan pengeluaran (`INTERNAL` & `EXTERNAL`), penutupan kas harian dengan perhitungan ekspektasi sistem (Tunai & QRIS), serta ringkasan selisih saldo otomatis.
- **Snapshot HPP & Margin (`009_hpp_overhead_snapshots`):** Perhitungan HPP per produk (`base`, `packaging`, `operational`, dan `final_hpp_snapshot`) yang terkunci pada saat transaksi untuk menjaga akurasi margin historis.
- **Dasbor Analitik Interaktif, Time Series Forecasting Omzet Harian, & Asisten Keuangan Gemini:** Visualisasi tren pemasukan, pengeluaran, dan margin pada **Streamlit** (`dashboardAnalitik/`), **Time Series Forecasting Omzet Harian** (SARIMAX `(1,0,1)(1,0,1,7)` beserta pembanding Ridge & Random Forest), serta Asisten Keuangan berbasis **Gemini API** (`POST /api/v1/ai/ask`) yang membaca ringkasan laporan resmi toko.

---

## 2. Struktur Folder Proyek

```text
kiyaku/
├── ai-order-reader/        # Layanan FastAPI AI Order Reader (CRF v3 + pascaproses katalog + skrip training)
├── backend/                # REST API Express.js + Zod validation + PostgreSQL/Supabase
├── dashboardAnalitik/      # Dashboard analitik interaktif (Python + Streamlit) & notebook DS
├── database/               # Skema baseline (kiyaku_db.sql), migrasi 003-011, seeds, & dokumentasi ERD
├── docs/                   # Panduan pengguna, laporan implementasi, audit, & runbook deploy
├── frontend/               # Aplikasi web POS & manajemen keuangan (React 19 + TypeScript + Vite)
├── .gitignore              # Blokir .env, node_modules/, __pycache__/, venv/, dan binary model ML besar
├── render.yaml             # Konfigurasi deployment Render
└── README.md               # Dokumentasi utama proyek
```

---

## 3. Petunjuk Setup Environment

### Prasyarat
- **Node.js** `v20+` / `v22+` dan **npm**
- **Python** `3.11+` / `3.12+` dan **pip**
- **PostgreSQL 17** (lokal atau Supabase)

### A. Instalasi Dependensi

1. **Back-end (`backend/`):**
   ```bash
   cd backend
   npm install
   ```
2. **Front-end (`frontend/`):**
   ```bash
   cd frontend
   npm install
   ```
3. **Layanan AI Order Reader (`ai-order-reader/`):**
   ```bash
   cd ai-order-reader
   python -m venv venv
   # Windows PowerShell: .\venv\Scripts\Activate.ps1
   # Linux/macOS: source venv/bin/activate
   pip install -r requirements.txt
   ```
   *(Opsional jika ingin melatih/evaluasi ulang model CRF v3)*:
   ```bash
   pip install -r requirements-train.txt
   ```
4. **Dashboard Analitik (`dashboardAnalitik/`, opsional):**
   ```bash
   cd dashboardAnalitik
   pip install -r requirements.txt
   ```

### B. Konfigurasi `.env` dari `.env.example`

Salin setiap `.env.example` menjadi `.env` (jangan pernah commit file `.env` asli):

- **Back-end:** salin `backend/.env.example` ke `backend/.env`, lalu isi:
  - `DATABASE_URL` (dan `MIGRATION_DATABASE_URL` jika menjalankan migrasi DB)
  - `JWT_SECRET` (minimal 16 karakter)
  - `CORS_ORIGINS` (mis. `http://localhost:3000,http://localhost:5173`)
  - `GEMINI_API_KEY` (opsional, untuk fitur Asisten Keuangan `/api/v1/ai/ask`)
  - `ORDER_READER_URL=http://127.0.0.1:8000/parse-order` (untuk mengarahkan ke layanan lokal `ai-order-reader`) dan `ORDER_READER_API_KEY` (opsional)
- **Front-end:** salin `frontend/.env.example` ke `frontend/.env`, lalu pastikan:
  - `VITE_API_BASE_URL=http://localhost:5700/api/v1`
  - `VITE_ANALYTICS_DASHBOARD_URL=http://localhost:8501` *(opsional)*
- **AI Order Reader:** salin `ai-order-reader/.env.example` ke `ai-order-reader/.env` (isi `ORDER_READER_API_KEY` jika ingin mengaktifkan validasi header `X-API-Key`).
- **Dashboard Analitik:** salin `dashboardAnalitik/.env.example` ke `dashboardAnalitik/.env` dan isi `DATABASE_URL`.

### C. Persiapan Database (`kiyaku_db`)

1. Buat database `kiyaku_db` di PostgreSQL 17, lalu impor skema dasar `database/exports/kiyaku_db.sql`.
2. Jalankan migrasi dan seed dari folder `backend/`:
   ```bash
   cd backend
   npm run db:migrate
   npm run seed:master
   npm run seed:katalog -- --apply --outlet 1
   ```

---

## 4. Tautan Model Machine Learning (AI Order Reader & Time Series Forecasting)

File bobot model AI Order Reader ringan produksi (`ai-order-reader/model/crf_kiyaku.json`, ~55 KB) sudah tersedia di repositori agar layanan dapat langsung diuji. Untuk berkas model ML berukuran besar (`.pkl`, `.joblib`, `.crfsuite`, `.bin`, `.h5`) yang diblokir dari Git oleh `.gitignore`, kedua model berikut diunggah ke folder Google Drive:

- **Link Google Drive Folder Model ML:** `https://drive.google.com/drive/folders/1gOHsotipY1UyzgLMHFGhvhGDFE3pvApE?usp=sharing`

### Isi Folder Google Drive & Penempatan di Proyek Lokal
1. **Model AI Order Reader (CRF v3 / pembanding IndoBERT):**
   - Letakkan berkas bobot model di folder `ai-order-reader/model/` (misalnya `ai-order-reader/model/crf_kiyaku.json`).
2. **Model Time Series Forecasting Omzet Harian (`model_forecasting_kiyaku.joblib`):**
   - Letakkan berkas `model_forecasting_kiyaku.joblib` langsung di dalam folder `dashboardAnalitik/` (`dashboardAnalitik/model_forecasting_kiyaku.joblib`).

---

## 5. Cara Menjalankan Aplikasi Secara Lokal

Jalankan masing-masing layanan pada terminal terpisah dari root proyek:

1. **Jalankan Layanan AI Order Reader (`http://127.0.0.1:8000`):**
   ```bash
   cd ai-order-reader
   uvicorn app:app --reload --port 8000
   ```
   - Dokumentasi Swagger tersedia di `http://127.0.0.1:8000/docs`.
   - Cek kesehatan layanan: `GET http://127.0.0.1:8000/health`.
   - Uji skenario lokal: `python uji_lokal.py` atau `python uji_skenario.py`.

2. **Jalankan Server Back-end (`http://localhost:5700`):**
   ```bash
   cd backend
   npm run dev
   ```
   - Menjalankan unit test backend: `npm test`.

3. **Jalankan Aplikasi Front-end (`http://localhost:3000`):**
   ```bash
   cd frontend
   npm run dev
   ```

4. **Jalankan Dashboard Analitik Streamlit (`http://localhost:8501`):**
   ```bash
   cd dashboardAnalitik
   streamlit run app.py --server.port 8501
   ```
   *(Opsional)* Untuk mengimpor dataset historis ke PostgreSQL terlebih dahulu:
   ```bash
   python import_csv_to_pg.py
   ```
   Untuk mengeksplorasi analisis keuangan maupun melatih ulang model **Time Series Forecasting** (`model_forecasting_kiyaku.joblib`), buka dan jalankan notebook `dashboardAnalitik/1_Analisis_Keuangan_Jajanan_Kiyaku.ipynb` atau `Model_Prediksi_Kiyaku.ipynb` (tersedia di branch `main`).

### Cara Menjalankan Skrip Training Model CRF v3 (`ai-order-reader/training/`)
Skrip pelatihan dan evaluasi model tersedia di `ai-order-reader/training/` (membutuhkan dependensi di `requirements-train.txt`):
1. Bangkitkan data latih sintetis berbasis katalog (`katalog_kiyaku.csv`):
   ```bash
   cd ai-order-reader
   python training/generator.py
   ```
2. *(Opsional)* Konversi file anotasi manual ke format BIO dengan `python training/konversi_anotasi.py`.
3. Latih model CRF v3 dan ekspor bobot ke JSON (memerlukan file `train.jsonl`, `dev.jsonl`, dan `dev_reva.jsonl` di folder `ai-order-reader/`):
   ```bash
   python training/latih_crf.py synth_v3.jsonl model/crf_kiyaku.json crf-v3
   ```
4. Evaluasi model pada data uji:
   ```bash
   python training/eval_test.py model/crf_kiyaku.json test.jsonl hasil_eval.json
   ```
   *(Catatan: notebook pelatihan lengkap juga tersedia di `ai-order-reader/notebooks/CRF_v3_Order_Reader.ipynb` dan `IndoBERT_v3_Order_Reader.ipynb`).*
