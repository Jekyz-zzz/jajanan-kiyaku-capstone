# Jajanan Kiyaku — POS, Financial Management & Analytics System

Aplikasi operasional Point of Sale (POS), perhitungan Harga Pokok Penjualan (HPP), pencatatan keuangan multi-outlet, dan dashboard analitik usaha untuk UMKM **Jajanan Kiyaku**.

---

## 1. Latar Belakang & Tujuan

**Jajanan Kiyaku** membutuhkan sistem terstruktur untuk memisahkan pencatatan transaksi harian antar-outlet (outlet pusat dan cabang/stand *Car Free Day*), memantau arus kas pada tiga akun keuangan (**Kas Tunai**, **Saldo QRIS**, dan **Rekening Bank**), serta menganalisis tren performa penjualan dan pengeluaran usaha secara historis.

---

## 2. Fitur Utama Frontend

- **Dashboard Operasional:** Ringkasan KPI penjualan, grafik tren omzet, status transaksi terbaru, dan ekspor laporan terpadu.
- **Transaksi / POS:** Pembuatan nota baru, draft / *open bill*, pembayaran tunai (termasuk kembalian) dan QRIS (`qrisGross`, `qrisAdminFee`, `qrisNet`), pembatalan, refund, dan cetak nota thermal.
- **Produk & HPP:** Katalog menu, manajemen bahan baku, kalkulator HPP (`FIXED` & `CUSTOM`), dan simulasi margin harga jual.
- **Keuangan:** Pemantauan saldo akun, pencatatan pengeluaran operasional per outlet, mutasi kas, dan ekspor rekap keuangan.
- **Laporan:** Rekapitulasi periode & outlet, rincian penjualan per produk, serta ekspor **CSV** (kompatibel Excel) dan **PDF Print Ready**.
- **Kelola Outlet & Manajemen Akun:** Manajemen daftar outlet aktif dan UI pengelolaan akun Admin (berbasis mock state lokal sebelum integrasi backend).
- **Analitik:** Halaman terintegrasi iframe menuju dashboard analitik **Streamlit** (`dashboardAnalitik/`).

---

## 3. Arsitektur Sistem Saat Ini

```mermaid
flowchart LR
    FE["Frontend Web<br/>React + TypeScript + Vite"]
    BE["Backend REST API<br/>Express (Pengembangan Terpisah — Belum Terintegrasi)"]
    DB[("PostgreSQL 17<br/>kiyaku_db")]
    ST["Dashboard Analitik<br/>Python + Streamlit"]

    FE -. "Target: REST API + HttpOnly Cookie<br/>Saat ini: localStorage & state lokal" .-> BE
    BE -. "SQL" .-> DB
    ST -- "Read-Only (psycopg v3)<br/>analytics_financial_entries" --> DB
    FE -- "Iframe (VITE_ANALYTICS_DASHBOARD_URL)" --> ST
```

- **Frontend (`frontend/`):** React `19`, TypeScript, Vite `8`, Tailwind CSS `v4`, React Router `v7`, Axios, Recharts, dan Lucide React. Saat ini masih berjalan mandiri menggunakan `localStorage` dan mock state lokal untuk data operasional.
- **Backend API:** Dikembangkan secara terpisah pada branch lain; integrasi endpoint REST Express ke frontend belum dijalankan secara end-to-end.
- **Database (`database/`):** Skema relasional PostgreSQL `17.11` (`kiyaku_db`, timezone `Asia/Jakarta`) berisi 23 tabel operasional beserta constraint, trigger immutability/HPP/audit, view `v_account_balances`, serta migrasi tabel historis analitik `003_analytics_historical_tables.sql`.
- **Dashboard Analitik (`dashboardAnalitik/`):** Aplikasi Python + Streamlit yang terhubung *read-only* ke tabel `analytics_financial_entries` di PostgreSQL (`kiyaku_db`), dengan opsi unggah CSV/XLSX manual sebagai *override*.

> **Batasan Dataset Historis Analitik:** Data pada `dashboardAnalitik/dataset_final_kiyaku.csv` (207 baris pada `analytics_financial_entries`) adalah **catatan keuangan historis tingkat buku kas harian**, bukan transaksi POS individual per item/menu. Karena itu, analitik historis dipisahkan dari tabel operasional POS (`transactions`, `transaction_details`, `payments`).

---

## 4. Struktur Folder Utama Repository

```text
kiyaku/
├── .gitignore                                       # Proteksi file sensitif (.env, .venv, backups, cache)
├── README.md                                        # Panduan utama proyek
├── frontend/                                        # Aplikasi web operasional (React + Vite + TS)
│   ├── .env.example
│   ├── package.json
│   ├── public/                                      # Aset logo & favicon resmi Kiyaku
│   └── src/
├── dashboardAnalitik/                               # Dashboard analitik (Python + Streamlit)
│   ├── .env.example
│   ├── .streamlit/config.toml
│   ├── assets/
│   ├── app.py                                       # Entry point Streamlit
│   ├── db.py                                        # Data access layer read-only PostgreSQL
│   ├── import_csv_to_pg.py                          # Script import CSV historis ke PostgreSQL
│   ├── dataset_final_kiyaku.csv                     # Dataset historis baseline (207 baris)
│   └── requirements.txt
├── database/                                        # Arsip schema, migrasi, & dokumentasi PostgreSQL
│   ├── README.md
│   ├── documentation/                               # schema.md, functions-triggers.md, views-indexes.md, seeds.md, testing.md, erd.png
│   ├── exports/kiyaku_db.sql                        # Baseline schema PostgreSQL 17.11
│   └── migrations/003_analytics_historical_tables.sql
└── docs/                                            # Dokumentasi teknis proyek
    ├── README.md
    ├── FRONTEND_TECHNICAL_GUIDE.md
    └── ANALYTICS_DATA_MAPPING.md
```

---

## 5. Persyaratan Instalasi

- **Node.js** (disarankan v20+ / v22+) dan **npm** untuk menjalankan `frontend/`.
- **Python** (3.11+ / 3.12+) dan **pip** untuk menjalankan `dashboardAnalitik/`.
- **PostgreSQL 17** (`psql` / `pg_restore`) apabila ingin menjalankan database lokal dan koneksi PostgreSQL dashboard analitik.

---

## 6. Konfigurasi Environment Variable

Salin file contoh `.env.example` pada masing-masing modul tanpa memasukkan file `.env` asli ke Git:

1. **Frontend (`frontend/.env.example` → `frontend/.env`):**
   - `VITE_API_BASE_URL=http://localhost:5700/api/v1` — Base URL target API backend (opsional sebelum backend berjalan).
   - `VITE_ANALYTICS_DASHBOARD_URL=http://localhost:8501` — URL lokal Streamlit agar dapat ditampilkan melalui iframe pada halaman `/analitik` (kosongkan jika tidak dipakai).
   - `APP_URL` — URL publik aplikasi (opsional).
2. **Dashboard Analitik (`dashboardAnalitik/.env.example` → `dashboardAnalitik/.env`):**
   - `DATABASE_URL=postgres://<db_user>:<db_password>@localhost:5432/kiyaku_db` — String koneksi PostgreSQL lokal milik pengguna untuk `db.py` dan `import_csv_to_pg.py`.

---

## 7. Persiapan Database (`kiyaku_db`)

1. Buat database kosong `kiyaku_db` di PostgreSQL 17 lokal.
2. Impor skema baseline dari [database/exports/kiyaku_db.sql](./database/exports/kiyaku_db.sql).
3. Jalankan migrasi tabel historis analitik [database/migrations/003_analytics_historical_tables.sql](./database/migrations/003_analytics_historical_tables.sql) untuk membuat tabel `analytics_csv_staging` dan `analytics_financial_entries`.
4. *(Opsional untuk mengisi 207 baris dataset historis analitik)* Setelah `dashboardAnalitik/.env` terkonfigurasi:
   ```powershell
   cd "dashboardAnalitik"
   python import_csv_to_pg.py
   ```
   *(Gunakan parameter `--dry-run` jika ingin memeriksa hasil parsing CSV tanpa menulis ke database).*

---

## 8. Cara Menjalankan Frontend (Windows PowerShell)

```powershell
cd "frontend"
npm install
npm run dev
```

- Secara default (`frontend/package.json`), Vite berjalan pada `http://localhost:3000` (atau port berikutnya jika `3000` sedang dipakai).
- Perintah verifikasi di `frontend/`:
  - `npm run lint` — TypeScript typecheck (`tsc --noEmit`).
  - `npm run build` — Build produksi (`vite build`).

---

## 9. Cara Menjalankan Dashboard Analitik Streamlit (Windows PowerShell)

```powershell
cd "dashboardAnalitik"
python -m pip install -r requirements.txt
python -m streamlit run app.py
```

- Secara default Streamlit berjalan pada `http://localhost:8501`.
- Jika `VITE_ANALYTICS_DASHBOARD_URL=http://localhost:8501` diatur pada `frontend/.env`, halaman `/analitik` di aplikasi React akan menampilkan dashboard Streamlit ini melalui iframe.
- Apabila PostgreSQL lokal belum terhubung, dashboard tetap menyediakan pengunggahan manual file `.csv` / `.xlsx` (mis. `dataset_final_kiyaku.csv`) pada sidebar.

---

## 10. Dokumentasi Teknis Lanjutan

- [Indeks Dokumentasi (`docs/README.md`)](./docs/README.md)
- [Panduan Teknis Frontend (`docs/FRONTEND_TECHNICAL_GUIDE.md`)](./docs/FRONTEND_TECHNICAL_GUIDE.md)
- [Pemetaan Dataset Analitik (`docs/ANALYTICS_DATA_MAPPING.md`)](./docs/ANALYTICS_DATA_MAPPING.md)
- [Dokumentasi Database (`database/README.md`)](./database/README.md)
