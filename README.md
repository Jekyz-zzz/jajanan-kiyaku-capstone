# Jajanan Kiyaku — POS & Financial Management System

Sistem Point of Sale (POS), perhitungan Harga Pokok Penjualan (HPP), dan manajemen keuangan multi-outlet untuk operasional **Jajanan Kiyaku**.

---

## Daftar Isi

- [1. Project Overview](#1-project-overview)
- [2. Project Description](#2-project-description)
- [3. Technology Stack](#3-technology-stack)
- [4. Project Architecture](#4-project-architecture)
- [5. Folder Structure](#5-folder-structure)
- [6. Database Overview](#6-database-overview)
- [7. Database Modules](#7-database-modules)
- [8. Database Features](#8-database-features)
- [9. Database Documentation Links](#9-database-documentation-links)
- [10. Database Setup Requirements](#10-database-setup-requirements)
- [11. Development Status](#11-development-status)
- [12. Future Development](#12-future-development)
- [13. Security Notes](#13-security-notes)

---

## 1. Project Overview

**Jajanan Kiyaku POS & Financial Management System** dirancang untuk membantu pengelolaan penjualan harian, pencatatan arus kas antar akun keuangan, perhitungan HPP produk berbasis resep maupun komponen pilihan pelanggan, serta pelaporan kinerja multi-outlet antara outlet pusat dan outlet cabang CFD (*Car Free Day*).

---

## 2. Project Description

Aplikasi memisahkan pencatatan transaksi operasional toko secara terstruktur:
- **Multi-Outlet & Multi-Kanal:** Mendukung outlet pusat (`CENTRAL`) dan cabang CFD (`BRANCH`), serta kanal penjualan `Offline Store` maupun `Online Store` (`WhatsApp`, `GoFood`, `GrabFood`).
- **Manajemen Akun Keuangan & Ledger:** Mengelola akun **Kas Tunai (`CASH`)**, **Rekening Bank (`BANK`)**, dan **Saldo QRIS (`QRIS`)** beserta pencatatan modal awal, tambahan modal, pengeluaran internal maupun eksternal, transfer antar akun, tabungan, investasi, dan penyesuaian saldo.
- **Perhitungan HPP (`FIXED` & `CUSTOM`):**
  - **FIXED:** Biaya total bahan aktif pada resep aktif dibagi `yield_quantity`.
  - **CUSTOM:** Base HPP opsional dari resep dasar ditambah biaya seluruh komponen pilihan pelanggan (`transaction_custom_details`).
  - **Snapshot HPP:** Nilai HPP dan detail komponen disimpan sebagai snapshot historis pada saat transaksi sehingga perubahan harga bahan di masa depan tidak mengubah laporan laba rugi historis.

> **Catatan Ruang Lingkup:** Pada skema database dan aplikasi saat ini, sistem berfokus pada POS, HPP, transaksi keuangan, ledger akun, dan audit trail (tidak mencakup modul *Inventory* atau *Purchase*).

---

## 3. Technology Stack

| Lapisan | Teknologi | Status |
| :--- | :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router v7, Recharts, Lucide React | Berjalan (menggunakan `localStorage` sementara) |
| **Database** | PostgreSQL `17` (`17.11`), PL/pgSQL (`kiyaku_db`) | Skema, trigger, view, & data master terdokumentasi di `database/` |
| **Backend API** | Node.js + TypeScript | Dalam tahap perencanaan / pengembangan |

### Menjalankan Frontend Secara Lokal

Aplikasi frontend berada di folder [`frontend/`](./frontend/) (konfigurasi script tersedia pada [`frontend/package.json`](./frontend/package.json)):

1. Masuk ke folder `frontend`:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Atur `GEMINI_API_KEY` pada file `.env.local` (mengacu pada `.env.example` di `frontend/`).
4. Jalankan aplikasi dalam mode pengembangan:
   ```bash
   npm run dev
   ```
   Perintah pendukung lain di `frontend/package.json`:
   - `npm run lint` — Pengecekan tipe TypeScript (`tsc --noEmit`)
   - `npm run build` — Build produksi Vite (`vite build`)

---

## 4. Project Architecture

```mermaid
flowchart LR
    UI["Frontend SPA<br/>(React + Vite + TypeScript)"]
    API["Backend REST API<br/>(Node.js + TypeScript — Dalam Pengembangan)"]
    DB[("PostgreSQL 17<br/>kiyaku_db (Asia/Jakarta)")]

    UI -- "Saat ini: localStorage<br/>Target: HTTP/JSON" --> API
    API -- "SQL / Pool" --> DB
```

- **Frontend (`frontend/`):** Menyediakan antarmuka Dashboard, Transaksi POS, Produk & HPP, Keuangan, Outlet, Laporan, dan Pengaturan Profil.
- **Database (`database/`):** Menegakkan integritas finansial dan HPP langsung pada lapisan database melalui `CHECK` constraint, `FOREIGN KEY`, trigger siklus hidup transaksi (`DRAFT -> COMPLETED / CANCELLED`), ledger `account_transactions`, view saldo `v_account_balances`, serta `transaction_audit_logs`.
- **Backend (`Node.js + TypeScript`):** Masih dalam tahap pengembangan untuk menjembatani autentikasi, otorisasi peran/outlet, dan endpoint transaksi antara frontend dan PostgreSQL 17.

---

## 5. Folder Structure

```text
kiyaku/
├── README.md                                  # Dokumentasi utama project
├── .gitignore                                 # Aturan Git root (proteksi kredensial & backup sensitif)
├── docs/
│   └── README.md                              # Indeks pusat dokumentasi proyek
├── database/
│   ├── README.md                              # Ikhtisar arsitektur & inventaris database kiyaku_db
│   ├── exports/
│   │   └── kiyaku_db.sql                      # Arsip dump Plain SQL asli (PostgreSQL 17.11)
│   └── documentation/
│       ├── schema.md                          # Dokumentasi 23 tabel, kolom, constraint, sequence, & ERD
│       ├── functions-triggers.md              # Dokumentasi 13 definisi function & 21 trigger
│       ├── views-indexes.md                   # Dokumentasi view v_account_balances & 18 index eksplisit
│       ├── seeds.md                           # Dokumentasi 7 tabel data master hasil export
│       └── testing.md                         # Catatan status pengujian & skenario verifikasi DB
└── frontend/                                  # Aplikasi frontend React + Vite + TypeScript
    ├── package.json
    └── src/
```

---

## 6. Database Overview

- **Database Name:** `kiyaku_db`
- **DBMS:** PostgreSQL `17` (export dump dibuat menggunakan `pg_dump` `17.11`)
- **Timezone:** `Asia/Jakarta`
- **Sumber Kebenaran Utama:** [`database/exports/kiyaku_db.sql`](./database/exports/kiyaku_db.sql)

| Objek Database | Jumlah Aktual |
| :--- | :---: |
| Tabel | `23` |
| Sequence Identity | `23` |
| Primary Key | `23` |
| Unique Constraint | `21` |
| Foreign Key | `33` |
| Check Constraint | `27` |
| View | `1` (`v_account_balances`) |
| Function | `13` (`12` nama + `1` overload `fn_get_product_base_hpp`) |
| Trigger | `21` |
| Index Eksplisit (`CREATE INDEX`) | `18` |

---

## 7. Database Modules

1. **Akses Pengguna & Outlet (`roles`, `users`, `outlets`, `user_outlets`):** Pembagian peran (`ADMIN_PUSAT`, `KASIR`) dan pemetaan akses ke outlet pusat (`CENTRAL`) maupun cabang CFD (`BRANCH`).
2. **Katalog Produk, Harga Kanal, & Ketersediaan (`categories`, `products`, `outlet_products`, `sales_channels`, `product_prices`):** Pengelolaan harga per kanal penjualan offline/online serta ketersediaan produk per outlet.
3. **Bahan Baku, Resep, & Komponen Custom (`ingredients`, `product_recipes`, `product_recipe_details`, `product_custom_components`):** Pengelolaan resep ber-versi dengan periode efektif (`effective_from` – `effective_until`) dan opsi komponen pilihan untuk produk `CUSTOM`.
4. **Transaksi & Snapshot HPP (`transaction_types`, `transactions`, `transaction_details`, `transaction_custom_details`):** Pencatatan penjualan, modal, pengeluaran, transfer antar akun, tabungan, investasi, dan penyesuaian saldo dengan snapshot HPP tetap saat transaksi.
5. **Pembayaran, Buku Besar & Audit (`payment_methods`, `payments`, `accounts`, `account_transactions`, `expense_categories`, `transaction_audit_logs`, `v_account_balances`):** Satu metode pembayaran per transaksi penjualan, pergerakan saldo `IN`/`OUT`, kalkulasi saldo real-time, dan jejak audit JSONB yang *immutable*.

---

## 8. Database Features

- **Proteksi Siklus Hidup Transaksi:** Perubahan detail item, komponen custom, pembayaran, dan ledger hanya diizinkan saat transaksi berstatus `DRAFT`; transaksi tidak dapat dihapus (`DELETE` ditolak) dan terkunci permanen setelah `COMPLETED` atau `CANCELLED`.
- **Otomatisasi & Validasi HPP (`FIXED` & `CUSTOM`):** Pengisian otomatis `base_hpp_snapshot`, snapshot komponen custom, kalkulasi ulang `hpp_snapshot`, serta validasi akhir sebelum status menjadi `COMPLETED`.
- **Validasi Konsistensi Pembayaran & Ledger:** Setiap `SALE` `COMPLETED` diverifikasi memiliki tepat satu record `payments` sebesar `gross_amount` dan ledger `IN` sebesar `net_amount`; `EXPENSE` `INTERNAL` mengurangi akun sumber, sedangkan `EXPENSE` `EXTERNAL` tercatat pada laporan bisnis tanpa memotong saldo akun internal.
- **Audit Trail Permanen:** Trigger `AFTER INSERT OR UPDATE` mencatat snapshot `old_values` dan `new_values` dalam format `jsonb` ke `transaction_audit_logs` yang dilindungi terhadap `UPDATE`/`DELETE`.

---

## 9. Database Documentation Links

- [Ikhtisar Database (`database/README.md`)](./database/README.md)
- [Skema Tabel & ERD (`database/documentation/schema.md`)](./database/documentation/schema.md)
- [Function & Trigger (`database/documentation/functions-triggers.md`)](./database/documentation/functions-triggers.md)
- [View & Index (`database/documentation/views-indexes.md`)](./database/documentation/views-indexes.md)
- [Data Master & Seed (`database/documentation/seeds.md`)](./database/documentation/seeds.md)
- [Status & Rencana Uji Database (`database/documentation/testing.md`)](./database/documentation/testing.md)
- [File Export SQL Asli (`database/exports/kiyaku_db.sql`)](./database/exports/kiyaku_db.sql)
- [Indeks Dokumentasi Proyek (`docs/README.md`)](./docs/README.md)
- [Folder Aplikasi Frontend (`frontend/`)](./frontend/)

---

## 10. Database Setup Requirements

Untuk menampung atau memulihkan skema `kiyaku_db` pada lingkungan pengembangan lokal:
- **PostgreSQL:** Versi `17` (dump dibuat pada PostgreSQL `17.11` dengan `pg_dump` `17.11`).
- **Nama Database:** `kiyaku_db`.
- **Timezone Server / Session:** `Asia/Jakarta` (`UTC+7`).
- **Encoding:** `UTF8`.
- **Arsip Restore:** Tersedia di [`database/exports/kiyaku_db.sql`](./database/exports/kiyaku_db.sql) (menggunakan perintah standar `psql` pada database kosong `kiyaku_db`; belum dijalankan pada sesi pengorganisasian ini).

---

## 11. Development Status

- **Frontend (`frontend/`):** UI/UX dan modul fungsional berjalan pada sisi klien menggunakan `localStorage`; beberapa penyempurnaan validasi bisnis lanjutan (konsistensi diskon 100%, sumber dana eksternal, validasi harga produk & kalkulator margin) masih berlangsung secara bertahap.
- **Database (`database/`):** Skema PostgreSQL 17 (`23` tabel, `13` function, `21` trigger, `1` view, `18` index eksplisit) dan data master awal sudah dirancang serta didokumentasikan berdasarkan file export aktual.
- **Backend (`Node.js + TypeScript`):** **Belum tersedia / masih dalam tahap pengembangan**, sehingga frontend belum terhubung ke PostgreSQL 17.

---

## 12. Future Development

1. Pengembangan backend REST API menggunakan **Node.js + TypeScript** yang terhubung ke PostgreSQL 17 (`kiyaku_db`).
2. Implementasi autentikasi pengguna berbasis JWT/session menggunakan tabel `users`, `roles`, dan `user_outlets`.
3. Sinkronisasi alur transaksi antara frontend dan backend (termasuk peninjauan aturan `gross_amount > 0` pada trigger/constraint apabila fitur diskon 100% / Rp0 diberlakukan di produksi).
4. Penyusunan skrip migrasi terstruktur dan eksekusi pengujian integrasi database end-to-end.

---

## 13. Security Notes

- **Jangan commit file environment maupun kredensial:** `.env`, `.env.*`, password database, JWT secret, maupun API key dilindungi oleh [`.gitignore`](./.gitignore) root dan [`frontend/.gitignore`](./frontend/.gitignore).
- **Kebersihan Export SQL:** Arsip [`database/exports/kiyaku_db.sql`](./database/exports/kiyaku_db.sql) saat ini tidak memuat data tabel `users` (`password_hash`) maupun catatan transaksi pelanggan; dump atau backup di masa mendatang yang berisi data produksi/PII tidak boleh di-commit ke repository publik.
- **Audit & Integritas Data:** Proteksi trigger database menolak pengubahan/penghapusan riwayat transaksi final (`COMPLETED`/`CANCELLED`) serta melindungi tabel `transaction_audit_logs`.
