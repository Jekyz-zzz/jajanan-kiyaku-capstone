# Dokumentasi Proyek — Jajanan Kiyaku POS & Financial Management System

Pusat navigasi dokumentasi teknis untuk proyek **Jajanan Kiyaku POS & Financial Management System**.

---

## Indeks Dokumentasi

### 1. Dokumentasi Utama Proyek
- [README Utama Proyek](../README.md) — Gambaran umum sistem, arsitektur, tech stack, setup lokal, dan status pengembangan.
- [Konfigurasi & Script Frontend (`frontend/package.json`)](../frontend/package.json) — Daftar dependensi dan script pengembangan frontend.

### 2. Dokumentasi Database (`PostgreSQL 17 — kiyaku_db`)
- [Ikhtisar Database (`database/README.md`)](../database/README.md)
- [Skema Tabel & ERD (`database/documentation/schema.md`)](../database/documentation/schema.md)
- [Function & Trigger (`database/documentation/functions-triggers.md`)](../database/documentation/functions-triggers.md)
- [View & Index (`database/documentation/views-indexes.md`)](../database/documentation/views-indexes.md)
- [Seed & Data Master (`database/documentation/seeds.md`)](../database/documentation/seeds.md)
- [Status & Rencana Uji Database (`database/documentation/testing.md`)](../database/documentation/testing.md)
- [Arsip SQL Export Asli (`database/exports/kiyaku_db.sql`)](../database/exports/kiyaku_db.sql)

---

## Ringkasan Arsitektur Saat Ini

- **Frontend (`frontend/`):** Aplikasi SPA React + Vite + TypeScript + Tailwind CSS v4 (masih menggunakan persistensi lokal `localStorage` sebelum integrasi API backend).
- **Database (`database/`):** Skema relasional PostgreSQL 17.11 (`kiyaku_db`, timezone `Asia/Jakarta`) telah dirancang dan diekspor beserta proteksi trigger transaksi, ledger saldo, HPP `FIXED`/`CUSTOM`, serta audit log.
- **Backend (`Node.js + TypeScript`):** Masih dalam tahap pengembangan/perencanaan; integrasi penuh antara frontend dan PostgreSQL 17 akan dihubungkan melalui REST API backend pada tahap berikutnya.
