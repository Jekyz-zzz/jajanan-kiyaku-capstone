# Dokumentasi Database — Jajanan Kiyaku (`kiyaku_db`)

Folder ini mengelola arsip export SQL asli dan dokumentasi teknis lengkap untuk database **PostgreSQL 17 (`kiyaku_db`)** pada sistem **Jajanan Kiyaku POS & Financial Management System**.

---

## Informasi Umum Database

| Properti | Nilai |
| :--- | :--- |
| **Nama Database** | `kiyaku_db` |
| **DBMS & Versi Export** | PostgreSQL `17.11` (`pg_dump` `17.11`) |
| **Schema** | `public` |
| **Timezone** | `Asia/Jakarta` (`+07` pada data dump) |
| **Arsip SQL Asli** | [`exports/kiyaku_db.sql`](./exports/kiyaku_db.sql) |

---

## Ringkasan Inventaris Objek Aktual (`kiyaku_db.sql`)

| Kategori Objek | Jumlah Aktual | Dokumentasi Detail |
| :--- | :---: | :--- |
| **Tabel (`CREATE TABLE`)** | `23` | [`documentation/schema.md`](./documentation/schema.md) |
| **Sequence Identity (`*_id_seq`)** | `23` | [`documentation/schema.md`](./documentation/schema.md) |
| **Primary Key (`PRIMARY KEY`)** | `23` | [`documentation/schema.md`](./documentation/schema.md) |
| **Unique Constraint (`UNIQUE`)** | `21` | [`documentation/schema.md`](./documentation/schema.md) |
| **Foreign Key (`FOREIGN KEY`)** | `33` | [`documentation/schema.md`](./documentation/schema.md) |
| **Check Constraint (`CHECK`)** | `27` | [`documentation/schema.md`](./documentation/schema.md) |
| **Function (`CREATE FUNCTION`)** | `13` (12 nama, 1 overload) | [`documentation/functions-triggers.md`](./documentation/functions-triggers.md) |
| **Trigger (`CREATE TRIGGER`)** | `21` | [`documentation/functions-triggers.md`](./documentation/functions-triggers.md) |
| **View (`CREATE VIEW`)** | `1` (`v_account_balances`) | [`documentation/views-indexes.md`](./documentation/views-indexes.md) |
| **Index Eksplisit (`CREATE INDEX`)** | `18` (`btree`) | [`documentation/views-indexes.md`](./documentation/views-indexes.md) |
| **Tabel Seed Master Terisi** | `7` tabel (`32` baris) | [`documentation/seeds.md`](./documentation/seeds.md) |
| **Catatan Pengujian & Audit DB** | — | [`documentation/testing.md`](./documentation/testing.md) |

---

## Struktur Folder `database/`

- [`exports/kiyaku_db.sql`](./exports/kiyaku_db.sql) — File Plain SQL dump asli dari `pg_dump` `17.11` (dipertahankan utuh sebagai sumber kebenaran tunggal).
- [`documentation/schema.md`](./documentation/schema.md) — Dokumentasi 23 tabel, kolom, tipe data, constraint, sequence, dan diagram ERD.
- [`documentation/functions-triggers.md`](./documentation/functions-triggers.md) — Dokumentasi 13 definisi function PL/pgSQL dan 21 trigger proteksi, validasi, HPP, audit, serta urutan eksekusinya.
- [`documentation/views-indexes.md`](./documentation/views-indexes.md) — Dokumentasi view `v_account_balances` serta 18 index eksplisit dan index unik constraint.
- [`documentation/seeds.md`](./documentation/seeds.md) — Dokumentasi data master awal pada 7 tabel referensi.
- [`documentation/testing.md`](./documentation/testing.md) — Catatan status pengujian dan skenario verifikasi database.

---

## Aturan Pengelolaan File SQL

- File [`exports/kiyaku_db.sql`](./exports/kiyaku_db.sql) tetap disimpan sebagai arsip utuh untuk menjaga urutan dependensi antar tabel, sequence, function, trigger, view, dan constraint.
- Tidak dibuat pemecahan file `.sql` otomatis ataupun file `.sql` kosong sebelum proses migrasi/skrip berurutan diverifikasi langsung pada environment PostgreSQL.
