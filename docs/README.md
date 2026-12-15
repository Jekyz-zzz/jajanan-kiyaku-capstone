# Dokumentasi Proyek — Jajanan Kiyaku POS & Financial Management System

Pusat navigasi dokumentasi teknis untuk proyek **Jajanan Kiyaku POS & Financial Management System**.

---

## Indeks Dokumentasi

### 1. Dokumentasi Utama & Frontend
- [README Utama Proyek](../README.md) — Gambaran umum sistem, arsitektur, cara instalasi, dan panduan menjalankan aplikasi.
- [Panduan Teknis Frontend (`docs/FRONTEND_TECHNICAL_GUIDE.md`)](./FRONTEND_TECHNICAL_GUIDE.md) — Penjelasan arsitektur React, store lokal, hooks, layanan API, dan integrasi iframe analitik.
- [Pemetaan Data Analitik (`docs/ANALYTICS_DATA_MAPPING.md`)](./ANALYTICS_DATA_MAPPING.md) — Pemetaan kolom dataset historis `dataset_final_kiyaku.csv` ke tabel PostgreSQL `analytics_csv_staging` dan `analytics_financial_entries`.
- [Konfigurasi & Script Frontend (`frontend/package.json`)](../frontend/package.json) — Daftar dependensi dan script pengembangan frontend.

### 2. Dokumentasi Database (`PostgreSQL 17 — kiyaku_db`)
- [Ikhtisar Database (`database/README.md`)](../database/README.md)
- [Skema Tabel & ERD (`database/documentation/schema.md`)](../database/documentation/schema.md)
- [Function & Trigger (`database/documentation/functions-triggers.md`)](../database/documentation/functions-triggers.md)
- [View & Index (`database/documentation/views-indexes.md`)](../database/documentation/views-indexes.md)
- [Seed & Data Master (`database/documentation/seeds.md`)](../database/documentation/seeds.md)
- [Status & Rencana Uji Database (`database/documentation/testing.md`)](../database/documentation/testing.md)
- [Arsip SQL Schema Utama (`database/exports/kiyaku_db.sql`)](../database/exports/kiyaku_db.sql)
- [Migrasi Tabel Historis Analitik (`database/migrations/003_analytics_historical_tables.sql`)](../database/migrations/003_analytics_historical_tables.sql)
