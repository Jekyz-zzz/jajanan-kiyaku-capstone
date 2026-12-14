# Backend Integration Blueprint & Technical Design Closure — Kiyaku

- **Repository:** `C:\ASAH 2026\kiyaku`
- **Branch:** `integrate/backend`
- **Sumber Kebenaran Database:** `database/exports/kiyaku_db.sql` (PostgreSQL 17, 23 tabel `BIGINT`, 1 view `v_account_balances`, 13 fungsi/trigger)
- **Lingkup Dokumen:** Konsolidasi audit Phase 5.0–5.5 & Technical Design Closure Phase 5.6

> **Label Status Desain:**
> - `FINAL DESIGN` — desain teknis direkomendasikan dan siap dijadikan acuan implementasi.
> - `NEEDS CONFIRMATION` — masih membutuhkan persetujuan keputusan bisnis.
> - `NEEDS SCHEMA CHANGE` — membutuhkan perubahan database melalui migration terkendali.
> - `READY FOR MIGRATION` — spesifikasi teknis cukup lengkap untuk dibuatkan migration SQL.

---

## 1. Executive Summary

Dokumen ini menjadi acuan tunggal integrasi backend Express (`backend/`) dengan database PostgreSQL resmi Kiyaku (`database/exports/kiyaku_db.sql`), frontend React (`frontend/`), dan dashboard analitik (`dashboardAnalitik/`).

- **Modul Siap (`READY`):** `auth`, `accounts` (read-only), `outlets`, `ingredients`, `products` & `prices`, `recipes` & `base HPP`, `healthz`/`readyz` telah selaras dengan 23 tabel resmi, memakai role `ADMIN_PUSAT` dan `KASIR`, serialisasi ID `BIGINT` string, nilai `NUMERIC::text` exact, TLS terverifikasi, serta lulus ESLint dan `8/8` suite unit test aktif (`53/53` PASS).
- **Penutupan 4 Keputusan Desain Teknis (Phase 5.6):**
  - **Topik A (Outlet Responsibility):** Penambahan `is_outlet_admin BOOLEAN NOT NULL DEFAULT FALSE` pada `public.user_outlets` + partial unique index maksimal 1 PIC per outlet (`FINAL DESIGN`, `NEEDS SCHEMA CHANGE`, `READY FOR MIGRATION`).
  - **Topik B (Cash Session):** Pembuatan tabel `public.cash_sessions` per `outlet_id` + relasi `cash_session_id` nullable pada `public.transactions` (`FINAL DESIGN`, `NEEDS SCHEMA CHANGE`, `READY FOR MIGRATION`).
  - **Topik C (Completed Transaction Correction & Audit Log):** Alur persetujuan (`transaction_correction_requests`: PIC outlet mengajukan → `ADMIN_PUSAT` approve/reject) + **Full Reversal + Replacement** dengan `corrected_from_transaction_id`, `reversal_of_transaction_id`, & `correction_reason` pada `transactions` serta `outlet_id` & `reason` pada `transaction_audit_logs` (`FINAL DESIGN`, `NEEDS SCHEMA CHANGE`, `READY FOR MIGRATION`).
  - **Topik D (WhatsApp Shipping Fee):** Penambahan `shipping_fee` (dibayar pelanggan) dan `shipping_subsidy` (ditanggung penjual) pada `public.transactions` (`FINAL DESIGN`, `NEEDS SCHEMA CHANGE`, `READY FOR MIGRATION`; perlakuan ledger keluar kas untuk `shipping_subsidy` ditandai `NEEDS TECHNICAL VALIDATION`).

---

## 2. Final Business Rules

1. **Role Resmi:** Hanya `ADMIN_PUSAT` dan `KASIR` (sesuai `public.roles`).
2. **Otorisasi `EXPENSE`:** `KASIR` diperbolehkan membuat transaksi `EXPENSE` (`INTERNAL` dan `EXTERNAL`) pada outlet yang ditugaskan.
3. **Pembatalan `DRAFT`:** Hanya oleh penanggung jawab/admin outlet (`user_outlets.is_outlet_admin = TRUE`) pada outlet terkait atau `ADMIN_PUSAT`. Tidak semua `KASIR` berhak membatalkan `DRAFT`.
4. **Notes / Pesanan Belum Dibayar:** Disimpan sebagai `transactions.status = 'DRAFT'` (`transaction_details` + `transaction_custom_details`); wajib ada sesi kas `OPEN` di outlet tersebut; satu transaksi milik tepat satu `outlet_id`; nama pelanggan & level pedas tidak memerlukan kolom terstruktur khusus.
5. **Anti-Hard-Delete:** Pembatalan `DRAFT` mengubah status menjadi `'CANCELLED'`; `DELETE` pada `transactions` dilarang oleh trigger `fn_protect_final_transaction()`.
6. **Koreksi `COMPLETED`:** Nota `COMPLETED` dikoreksi melalui mekanisme revisi immutable (Full Reversal + Replacement) + audit log lengkap, tanpa mengedit baris `COMPLETED` secara langsung dan tanpa membocorkan HPP/biaya bahan baku ke `KASIR`.
7. **Laporan Harian `ADMIN_PUSAT`:** Wajib mendukung filter `outletId` (default seluruh outlet); hanya `COMPLETED` (`SALE` & `EXPENSE`) yang dihitung sebagai realisasi; `DRAFT`, `CANCELLED`, modal, transfer, tabungan, investasi, dan adjustment dikecualikan dari omzet; saldo mengacu pada `v_account_balances`.
8. **Harga & Channel:** `OFFLINE` harga dasar; `WHATSAPP` harga produk sama dengan `OFFLINE` + ongkir kondisional terpisah; marketplace (`GOFOOD`, `GRABFOOD`, `SHOPEEFOOD`, dll.) menggunakan harga per channel masing-masing pada `product_prices`; penjualan online memakai outlet pusat (`CENTRAL`).
9. **HPP & QRIS:** `fn_get_product_base_hpp` hanya menghitung base HPP bahan baku; `net_amount = gross_amount - platform_fee` (biaya admin tidak dikurangkan dua kali); ID `BIGINT` sebagai `string` dan `NUMERIC` menyertakan `*Exact` `::text`.

---

## 3. Role & Outlet Authorization Matrix (TOPIK A — `FINAL DESIGN`, `NEEDS SCHEMA CHANGE`, `READY FOR MIGRATION`)

### 3.1 Desain Schema `public.user_outlets`
- Saat ini `public.user_outlets` memiliki `(id, user_id, outlet_id, created_at)` dengan `UNIQUE (user_id, outlet_id)` (`user_outlets_user_id_outlet_id_key`).
- **Rekomendasi Perubahan:**
  ```sql
  ALTER TABLE public.user_outlets
    ADD COLUMN is_outlet_admin BOOLEAN NOT NULL DEFAULT FALSE;
  ```
- **Constraint & Index:**
  - Pertahankan `UNIQUE (user_id, outlet_id)`.
  - Satu pengguna **boleh** menjadi penanggung jawab (`is_outlet_admin = TRUE`) di lebih dari satu outlet (mis. supervisor area).
  - Maksimal **satu** penanggung jawab aktif per outlet (dikunci dengan partial unique index):
    ```sql
    CREATE UNIQUE INDEX IF NOT EXISTS uq_user_outlets_one_admin_per_outlet
      ON public.user_outlets (outlet_id)
      WHERE is_outlet_admin = TRUE;
    ```
  - **Prinsip Penting:** `ADMIN_PUSAT` tidak otomatis diasumsikan ada di `user_outlets`; kewenangan pusatnya berasal dari role `ADMIN_PUSAT`, sedangkan kewenangan `KASIR` (reguler & penanggung jawab outlet) wajib diverifikasi melalui `user_outlets`.

### 3.2 Matriks Otorisasi

| Aksi | `ADMIN_PUSAT` | `KASIR` (`is_outlet_admin = FALSE`) | `KASIR` (`is_outlet_admin = TRUE`) |
|---|---|---|---|
| Lihat transaksi outlet | Semua outlet (filter `outletId`) | Hanya outlet di `user_outlets` | Hanya outlet di `user_outlets` |
| Buat transaksi `EXPENSE` | Ya (pilih outlet) | Ya (hanya outlet di `user_outlets`) | Ya (hanya outlet di `user_outlets`) |
| Buat & bayar `Notes` (`DRAFT → COMPLETED`) | Ya (outlet dengan sesi `OPEN`) | Ya (hanya outlet di `user_outlets` dengan sesi `OPEN`) | Ya (hanya outlet di `user_outlets` dengan sesi `OPEN`) |
| Batalkan `DRAFT` (`CANCELLED`) | Ya | **Ditolak (`403`)** | **Ya** (hanya outlet di `user_outlets` dengan `is_outlet_admin = TRUE`) |
| Ajukan koreksi `COMPLETED` | Ya | **Ditolak (`403`)** | **Ya** (outlet sendiri, tanpa akses HPP) |
| Setujui / tolak koreksi `COMPLETED` | **Ya** | **Ditolak (`403`)** | **Ditolak (`403`)** |
| Laporan harian pusat & AI | Ya | **Ditolak (`403`)** | **Ditolak (`403`)** |

### 3.3 Pseudocode Authorization Flow
```js
async function assertOutletAccess(user, targetOutletId, { requireOutletAdmin = false } = {}) {
  if (user.role === 'ADMIN_PUSAT') return true;
  if (user.role !== 'KASIR') throw new ForbiddenError('Role not permitted');

  const assignment = await userOutletsRepo.findAssignment(user.id, targetOutletId);
  if (!assignment) throw new ForbiddenError('Outlet is outside user assignment');
  if (requireOutletAdmin && !assignment.isOutletAdmin) {
    throw new ForbiddenError('Outlet admin responsibility required');
  }
  return true;
}
```
- **Risiko Akses Lintas Outlet:** Karena RLS nonaktif di DB, seluruh query endpoint transaksi/notes/expense/cash-session wajib memfilter `outlet_id` dari token/penugasan `user_outlets`, bukan mempercayai input klien tanpa verifikasi `assertOutletAccess()`.

### 3.4 Admin Outlet Account Provisioning & Lifecycle Validation (`FINAL DESIGN`)
- **Pemetaan Istilah & Role:**
  - *Super Admin* dalam pembahasan bisnis dipetakan ke role database **`ADMIN_PUSAT`**.
  - *Admin Outlet* / *Penanggung Jawab Outlet* menggunakan role database **`KASIR`** dengan penanda `user_outlets.is_outlet_admin = TRUE` (tanpa membuat role baru).
- **Larangan Registrasi Mandiri:** Tidak ada endpoint registrasi publik (`/register`, `/signup`, `/activate-account` tidak disediakan di backend). Seluruh akun dibuat dan dikelola oleh `ADMIN_PUSAT` melalui fitur pengelolaan pengguna.
- **Alur Provisioning & Aktivasi (`users.is_active` existing):**
  1. `ADMIN_PUSAT` membuat akun pada `public.users` (identitas, email, hash password awal, `role_id` = `KASIR`, `is_active = FALSE` selama setup belum selesai).
  2. `ADMIN_PUSAT` menetapkan outlet pada `public.user_outlets` (jika ditetapkan sebagai Admin Outlet, set `is_outlet_admin = TRUE`).
  3. `ADMIN_PUSAT` mengaktifkan akun (`users.is_active = TRUE`) setelah penetapan selesai.
  4. `POST /api/v1/auth/login` hanya mengizinkan login jika kredensial valid, `users.is_active = TRUE` (`403 ERR_AUTH_002` jika nonaktif), dan role termasuk `ADMIN_PUSAT` atau `KASIR`.
- **Validasi Aturan Satu Admin Outlet (Maksimal 1 vs Minimal 1):**
  - Partial unique index `uq_user_outlets_one_admin_per_outlet` menjamin **maksimal 1** Admin Outlet per outlet (`23505` → `409 Conflict` bila menetapkan Admin Outlet kedua), tetapi **tidak menjamin minimal 1** Admin Outlet.
  - Oleh karena itu, backend wajib menyediakan kontrol aplikasi:
    1. **Visibilitas Outlet Tanpa PIC:** Daftar outlet/akun untuk `ADMIN_PUSAT` menandai outlet yang belum memiliki Admin Outlet aktif (`is_outlet_admin = TRUE` dengan `users.is_active = TRUE`).
    2. **Proteksi Penetapan Ganda:** Menolak penetapan `is_outlet_admin = TRUE` jika outlet sudah memiliki Admin Outlet aktif (`409 Conflict`).
    3. **Proteksi Penonaktifan / Pencabutan:** Saat `ADMIN_PUSAT` menonaktifkan akun Admin Outlet (`is_active = FALSE`), mencabut `is_outlet_admin`, atau memindahkan outlet-nya, sistem wajib memberi peringatan bahwa outlet akan kehilangan penanggung jawab dan memandu proses penggantian terlebih dahulu.
    4. **Gate Operasional Kasir (`FINAL DESIGN — LOCKED`):** `POST /api/v1/cash-sessions/open` **WAJIB MEMBLOKIR** (`409 Conflict`, kode `OUTLET_ADMIN_NOT_READY`) apabila outlet belum memiliki tepat 1 Admin Outlet aktif (`roles.code = 'KASIR'`, `user_outlets.is_outlet_admin = TRUE`, `users.is_active = TRUE`). Validasi dijalankan dalam transaksi DB dengan urutan kunci konsisten (`outlets` → `user_outlets` `FOR UPDATE` → `cash_sessions`) untuk mencegah race condition/deadlock.

---

## 4. Database Architecture Mapping

- **23 Tabel Resmi (`kiyaku_db.sql`):**
  - *Akses & Outlet:* `users`, `roles`, `outlets`, `user_outlets`.
  - *Produk & Harga:* `categories`, `products`, `outlet_products`, `sales_channels`, `product_prices`.
  - *Resep & HPP:* `ingredients`, `product_recipes`, `product_recipe_details`, `product_custom_components`.
  - *Transaksi & Ledger:* `transaction_types`, `transactions`, `transaction_details`, `transaction_custom_details`, `payment_methods`, `payments`, `accounts`, `account_transactions`, `expense_categories`.
  - *Audit:* `transaction_audit_logs`.
- **View & Function:** `v_account_balances`, `fn_get_product_base_hpp(bigint)`, `fn_get_product_base_hpp(bigint, date)`.

---

## 5. Cash Session Design (TOPIK B — `FINAL DESIGN`, `NEEDS SCHEMA CHANGE`, `READY FOR MIGRATION`)

### 5.1 Rancangan DDL Konseptual `public.cash_sessions` & Relasi `transactions`
```sql
CREATE TABLE public.cash_sessions (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  outlet_id        BIGINT NOT NULL REFERENCES public.outlets(id),
  opened_by        BIGINT NOT NULL REFERENCES public.users(id),
  closed_by        BIGINT REFERENCES public.users(id),
  opening_cash     NUMERIC(15,2) NOT NULL CHECK (opening_cash >= 0),
  opening_qris     NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (opening_qris >= 0),
  system_cash      NUMERIC(15,2),
  system_qris      NUMERIC(15,2),
  actual_cash      NUMERIC(15,2) CHECK (actual_cash IS NULL OR actual_cash >= 0),
  actual_qris      NUMERIC(15,2) CHECK (actual_qris IS NULL OR actual_qris >= 0),
  cash_discrepancy NUMERIC(15,2),
  qris_discrepancy NUMERIC(15,2),
  opening_notes    TEXT,
  closing_notes    TEXT,
  status           VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED')),
  opened_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at        TIMESTAMPTZ,
  CONSTRAINT cash_sessions_close_consistency CHECK (
    (status = 'OPEN' AND closed_at IS NULL AND closed_by IS NULL)
    OR (status = 'CLOSED' AND closed_at IS NOT NULL AND closed_by IS NOT NULL
        AND actual_cash IS NOT NULL AND actual_qris IS NOT NULL)
  )
);

CREATE UNIQUE INDEX uq_cash_sessions_one_open_per_outlet
  ON public.cash_sessions (outlet_id)
  WHERE status = 'OPEN';

CREATE INDEX idx_cash_sessions_outlet_status
  ON public.cash_sessions (outlet_id, status, opened_at DESC);

ALTER TABLE public.transactions
  ADD COLUMN cash_session_id BIGINT REFERENCES public.cash_sessions(id);

CREATE INDEX idx_transactions_cash_session
  ON public.transactions (cash_session_id, status);
```
- **Alasan `cash_session_id` di `transactions` (bukan di `payments`/`account_transactions`):** Satu transaksi hanya dimiliki satu outlet dan satu sesi saat dibuat, transaksi `COMPLETED` tetap dapat ditelusuri ke sesi asalnya setelah sesi `CLOSED`, transaksi `DRAFT` terikat sesi tetapi tidak dihitung sebagai realisasi keuangan, dan penutupan sesi tidak mengubah histori transaksi.

### 5.2 Diagram Relasi & Alur Cash Session
```mermaid
erDiagram
  outlets ||--o{ cash_sessions : "has sessions"
  users ||--o{ cash_sessions : "opens/closes"
  cash_sessions ||--o{ transactions : "groups"
  transactions ||--o{ payments : "paid via"
  transactions ||--o{ account_transactions : "posts ledger"
```

### 5.3 Alur Open, Transaksi, dan Close Session + Rumus Rekonsiliasi
1. **Open Session:** `assertOutletAccess(user, outletId)` → pastikan tidak ada sesi `OPEN` pada `outlet_id` → jika `useCarryOver`, ambil `actual_cash` dari sesi `CLOSED` terakhir pada `outlet_id` yang sama → `INSERT cash_sessions (status = 'OPEN')`.
2. **Selama Sesi:** `Notes` (`DRAFT`) wajib menyertakan `cash_session_id` yang berstatus `OPEN` pada `outlet_id` yang sama; pelunasan (`COMPLETED`) dan `EXPENSE` (`COMPLETED`) menautkan `cash_session_id` sesi aktif.
3. **Close Session & Rumus Penutupan (Sumber: `transactions.status = 'COMPLETED'` + `account_transactions`):**
   - `cash_in = SUM(at.amount WHERE a.account_type = 'CASH' AND at.movement_type = 'IN' AND t.status = 'COMPLETED' AND t.cash_session_id = session.id)`
   - `cash_out = SUM(at.amount WHERE a.account_type = 'CASH' AND at.movement_type = 'OUT' AND t.status = 'COMPLETED' AND t.cash_session_id = session.id)`
   - `qris_in = SUM(at.amount WHERE a.account_type = 'QRIS' AND at.movement_type = 'IN' AND t.status = 'COMPLETED' AND t.cash_session_id = session.id)`
   - `qris_out = SUM(at.amount WHERE a.account_type = 'QRIS' AND at.movement_type = 'OUT' AND t.status = 'COMPLETED' AND t.cash_session_id = session.id)`
   - `system_cash = opening_cash + cash_in - cash_out`
   - `system_qris = opening_qris + qris_in - qris_out`
   - `cash_discrepancy = actual_cash - system_cash`
   - `qris_discrepancy = actual_qris - system_qris`
   - Sertakan warning daftar nota `DRAFT` yang masih terbuka pada `cash_session_id` tersebut.

---

## 6. Transaction Integrity & Financial Ledger Rules

1. **Urutan Atomik Wajib (`BEGIN ... COMMIT`):**
   - `INSERT public.transactions (..., status = 'DRAFT', outlet_id, cash_session_id, created_by)`
   - `INSERT` child records (`transaction_details`, `transaction_custom_details`, `payments` khusus `SALE`, `account_transactions` `IN` untuk `SALE` atau `OUT` untuk `EXPENSE INTERNAL`) saat induk masih `'DRAFT'`.
   - `UPDATE public.transactions SET status = 'COMPLETED'` untuk memicu `validate_transaction_completion()` dan `fn_validate_transaction_hpp()`.
2. **Larangan Mutlak:** Dilarang `DELETE FROM transactions`, dilarang `payments` pada `EXPENSE`, dilarang `account_transactions` pada `EXPENSE EXTERNAL`, dan dilarang mengubah baris `COMPLETED`/`CANCELLED`.

---

## 7. Completed Transaction Correction & Audit Log (TOPIK C — `FINAL DESIGN`, `NEEDS SCHEMA CHANGE`, `READY FOR MIGRATION`)

### 7.1 Perbandingan Dua Pendekatan

| Kriteria | Pendekatan 1 — Full Reversal + Replacement | Pendekatan 2 — Adjustment by Difference |
|---|---|---|
| **Integritas Keuangan** | Tinggi: saldo `v_account_balances` & nota tetap 100% sinkron | Tinggi untuk saldo, tetapi detail item & `sales_channel` sulit direkonsiliasi |
| **Kompatibilitas Trigger** | Mematuhi `fn_protect_final_transaction()` tanpa melemahkan trigger | Mematuhi trigger, tetapi `BALANCE_ADJUSTMENT` tidak punya `transaction_details` |
| **Dampak Laporan & HPP** | Nota lama ditandai `is_corrected = TRUE` (dikecualikan dari omzet bersih, tetap ada di histori); nota baru punya detail, `product_prices`, & `hpp_snapshot` valid | Laporan omzet per produk/channel & HPP menjadi terpecah karena adjustment tidak membawa item produk |
| **Kemudahan Audit** | Sangat jelas: ada jejak nota lama, transaksi pembalik, dan nota pengganti | Kurang intuitif untuk audit nota kasir per item |
| **Kompleksitas** | Sedang (1 DB transaction atomik) | Tinggi (butuh tabel versi nota terpisah) |

### 7.2 Rekomendasi Final & Rancangan Perubahan Schema
- **Rekomendasi:** **Pendekatan 1 — Full Reversal + Replacement** dengan alur **Approval Workflow** (`FINAL DESIGN`).
  - Penanggung jawab outlet (`is_outlet_admin = TRUE`) **mengajukan** permintaan koreksi (`PENDING`) beserta alasan dan `proposed_payload`.
  - `ADMIN_PUSAT` **menyetujui atau menolak** permintaan tersebut (`APPROVED`/`REJECTED` → eksekusi atomik menjadi `EXECUTED`).
- **Tambahan Kolom pada `public.transactions` (`006_transaction_extensions.sql`):**
  ```sql
  ALTER TABLE public.transactions
    ADD COLUMN IF NOT EXISTS corrected_from_transaction_id BIGINT REFERENCES public.transactions(id),
    ADD COLUMN IF NOT EXISTS reversal_of_transaction_id BIGINT REFERENCES public.transactions(id),
    ADD COLUMN IF NOT EXISTS correction_reason TEXT;
  ```
- **Tabel Pengajuan Koreksi `public.transaction_correction_requests` & Enrich `transaction_audit_logs` (`007_correction_workflow_and_audit.sql`):**
  - `transaction_correction_requests` menyimpan `original_transaction_id`, `outlet_id`, `requested_by`, `reviewed_by`, `reason`, `proposed_payload`, `status` (`PENDING`/`APPROVED`/`REJECTED`/`EXECUTED`), `reversal_transaction_id`, `replacement_transaction_id`, dan partial unique index `uq_tx_corr_req_one_pending_per_tx`.
  - `transaction_audit_logs` ditambah `outlet_id BIGINT REFERENCES public.outlets(id)` dan `reason TEXT`, dengan tetap mempertahankan `trg_protect_audit_logs` (immutable).
  - Laporan `SALE` mengecualikan nota asal yang sudah memiliki pengganti (`NOT EXISTS (SELECT 1 FROM transactions c WHERE c.corrected_from_transaction_id = t.id)`) sehingga trigger `fn_protect_final_transaction()` tidak perlu dilemahkan.

### 7.3 Alur & Pseudocode Koreksi Atomik
```js
// Dalam 1 DB transaction (BEGIN ... COMMIT)
// 1. Kunci nota lama: SELECT * FROM transactions WHERE id = $oldId FOR UPDATE
//    Pastikan status === 'COMPLETED' dan belum pernah dikoreksi (NOT EXISTS corrected_from_transaction_id = $oldId)
// 2. Untuk setiap account_transactions pada nota lama (mis. IN ke QRIS/CASH):
//    Buat transaksi BALANCE_ADJUSTMENT (DRAFT) dengan source_account_id = akun lama,
//    insert account_transactions ('OUT', amount_lama), lalu UPDATE status = 'COMPLETED'.
// 3. Buat transaksi pengganti (SALE, DRAFT) dengan corrected_from_transaction_id = $oldId,
//    correction_reason = $reason, outlet_id = oldTx.outlet_id, cash_session_id = activeSession.id,
//    insert transaction_details, payments, account_transactions ('IN', new_net_amount),
//    lalu UPDATE status = 'COMPLETED'.
// 4. Insert ke transaction_audit_logs (transaction_id = $oldId, user_id = req.user.id,
//    outlet_id = oldTx.outlet_id, action = 'CORRECT', reason = $reason,
//    old_values = snapshotLamaJson, new_values = snapshotBaruJson).
```
- **Contoh Payload Audit Log (`old_values` & `new_values`):**
  - `old_values`: `{ "transactionId": "101", "grossAmount": "30000.00", "netAmount": "30000.00", "items": [{"productId": "5", "qty": 2}] }`
  - `new_values`: `{ "replacementTransactionId": "103", "reversalTransactionId": "102", "grossAmount": "15000.00", "netAmount": "15000.00", "items": [{"productId": "5", "qty": 1}] }`
- **Dampak Laporan & HPP:** Laporan omzet (`SALE`) mengecualikan transaksi yang sudah memiliki pengganti (`NOT EXISTS (SELECT 1 FROM transactions c WHERE c.corrected_from_transaction_id = t.id)`) dan mengecualikan `BALANCE_ADJUSTMENT`, sementara `v_account_balances` tetap 100% akurat karena transaksi pembalik (`OUT`) dan transaksi baru (`IN`) sama-sama tercatat di `account_transactions`.
- **Otorisasi (`FINAL DESIGN`):** Penanggung jawab outlet (`is_outlet_admin = TRUE`) hanya dapat **mengajukan** koreksi pada outlet-nya sendiri tanpa akses `hpp_snapshot`/`base_hpp_snapshot` di payload maupun audit log; **hanya `ADMIN_PUSAT`** yang berwenang menyetujui/menolak dan mengeksekusi koreksi `COMPLETED`.

---

## 8. Sales Channel & WhatsApp Shipping Fee Rules (TOPIK D — `FINAL DESIGN`, `NEEDS SCHEMA CHANGE`, `READY FOR MIGRATION`)

### 8.1 Desain Data `shipping_fee` dan `shipping_subsidy`
- **Rekomendasi (`FINAL DESIGN`):** Tambahkan dua kolom terpisah pada `public.transactions` (`006_transaction_extensions.sql`):
  ```sql
  ALTER TABLE public.transactions
    ADD COLUMN IF NOT EXISTS shipping_fee NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
    ADD COLUMN IF NOT EXISTS shipping_subsidy NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (shipping_subsidy >= 0);
  ```
- **Alasan:** Ongkir yang dibayar pelanggan (`shipping_fee`) dan subsidi ongkir penjual (`shipping_subsidy`) terpisah tegas dari `transaction_details.unit_price`, `base_hpp_snapshot`, dan `platform_fee`. Transaksi `WHATSAPP` tanpa ongkir serta `OFFLINE`/marketplace tetap memakai nilai `0.00`.
- **Validasi Bisnis di Backend:** `shipping_fee > 0` atau `shipping_subsidy > 0` hanya diizinkan pada channel `WHATSAPP` (`OFFLINE` dan marketplace wajib `0`).
- **Perlakuan Akuntansi Subsidi (`NEEDS TECHNICAL VALIDATION`):** `shipping_subsidy` pada `SALE` tidak otomatis membuat `account_transactions (OUT)`. Jika kas outlet berkurang untuk membayar kurir, dicatat 1 transaksi `EXPENSE` (`INTERNAL`) terpisah, dan laporan laba tidak boleh mengurangkan `shipping_subsidy` dua kali bersama `EXPENSE` tersebut. Untuk kasus potongan subsidi oleh settlement pihak ketiga di luar `platform_fee` marketplace, diperlukan validasi teknis terhadap `validate_transaction_completion()` (`net_amount = gross_amount - platform_fee`).

### 8.2 Contoh 5 Kasus Perhitungan & Rumus
- **Rumus Umum:**
  - `items_subtotal = SUM(transaction_details.subtotal)`
  - `gross_amount = items_subtotal + shipping_fee` *(total tagihan ke pelanggan)*
  - `net_amount = gross_amount - platform_fee` *(total kas/saldo masuk ke akun `CASH`/`BANK`/`QRIS`)*
  - `product_revenue = gross_amount - shipping_fee` *(omzet murni produk tanpa ongkir)*
- **Kasus 1 — WhatsApp Tanpa Ongkir:** 2× Seblak (`15.000`) → `items_subtotal = 30.000`, `shipping_fee = 0`, `shipping_subsidy = 0`, `platform_fee = 0`, `gross_amount = 30.000`, `net_amount = 30.000`, `account_transactions IN = 30.000`.
- **Kasus 2 — WhatsApp Ongkir Dibayar Penuh Pelanggan (`8.000`):** 2× Seblak (`15.000`) + ongkir `8.000` → `shipping_fee = 8.000`, `shipping_subsidy = 0`, `gross_amount = 38.000`, `net_amount = 38.000`, `account_transactions IN = 38.000`, `product_revenue = 30.000`.
- **Kasus 3 — WhatsApp Subsidi Sebagian (`total ongkir 10.000`: pelanggan `5.000`, subsidi `5.000`):** `shipping_fee = 5.000`, `shipping_subsidy = 5.000`, `gross_amount = 35.000`, `net_amount = 35.000`, `account_transactions IN = 35.000`, `product_revenue = 30.000`.
- **Kasus 4 — WhatsApp Subsidi Penuh Penjual (`pelanggan 0`, subsidi `10.000`):** `shipping_fee = 0`, `shipping_subsidy = 10.000`, `gross_amount = 30.000`, `net_amount = 30.000`, `account_transactions IN = 30.000`, `product_revenue = 30.000`.
- **Kasus 5 — Marketplace (GoFood):** 2× Seblak harga GoFood (`19.000`), `platform_fee = 7.600` (`20%`) → `items_subtotal = 38.000`, `shipping_fee = 0`, `shipping_subsidy = 0`, `gross_amount = 38.000`, `net_amount = 30.400`, `account_transactions IN = 30.400`, `product_revenue = 38.000`.

---

## 9. Reports & HPP Calculation Rules

- **Laporan Harian (`ADMIN_PUSAT` only):** Filter wajib `outletId` opsional (default semua outlet); hanya `COMPLETED` (`SALE` & `EXPENSE`), mengecualikan transaksi yang sudah tergantikan koreksi (`corrected_from_transaction_id`) serta mengecualikan `DRAFT`, `CANCELLED`, modal, transfer, tabungan, investasi, dan adjustment; memisahkan `productRevenue` dan `shippingFeeTotal`; saldo dari `v_account_balances`.
- **Laporan HPP & Margin Multi-Channel (`ADMIN_PUSAT` only):** Memakai `fn_get_product_base_hpp(p.id, date)` (diberi label eksplisit **Base HPP Bahan Baku**, bukan Final HPP), membandingkannya dengan harga per channel pada `product_prices` (`WHATSAPP` memakai harga `OFFLINE` tanpa ongkir; `GOFOOD`/`GRABFOOD`/`SHOPEEFOOD` memakai harga masing-masing channel).

---

## 10. API Contract dan Endpoint Readiness

- **Siap (`READY`):** `/healthz`, `/readyz`, `/api/v1/auth/*`, `/api/v1/accounts/*`, `/api/v1/outlets/*`, `/api/v1/ingredients/*`, `/api/v1/products/*`, `/api/v1/products/:id/{recipes,custom-components,hpp}`.
- **Menunggu Migration & Adaptasi:** `/api/v1/cash-sessions/*` (`READY FOR MIGRATION`), `/api/v1/notes/*`, `/api/v1/expenses`, `/api/v1/transactions/:id/{cancel,correct}`, `/api/v1/reports/daily`, `/api/v1/ai/ask`.

---

## 11. Database Schema Change Requirements (`READY FOR MIGRATION`)

Rincian lengkap dan urutan eksekusi terdokumentasi di [`docs/Phase_6_Database_Migration_Plan.md`](./Phase_6_Database_Migration_Plan.md):

1. **`004_outlet_responsibility.sql` (`public.user_outlets`):** `ADD COLUMN is_outlet_admin BOOLEAN NOT NULL DEFAULT FALSE` + `CREATE UNIQUE INDEX uq_user_outlets_one_admin_per_outlet ON public.user_outlets (outlet_id) WHERE is_outlet_admin = TRUE`.
2. **`005_cash_sessions.sql` (`public.cash_sessions`):** Tabel baru per `outlet_id` + `uq_cash_sessions_one_open_per_outlet`.
3. **`006_transaction_extensions.sql` (`public.transactions`):** `ADD COLUMN cash_session_id, corrected_from_transaction_id, reversal_of_transaction_id, correction_reason, shipping_fee, shipping_subsidy`.
4. **`007_correction_workflow_and_audit.sql` (`public.transaction_audit_logs` & `public.transaction_correction_requests`):** `ADD COLUMN outlet_id, reason` pada audit log + tabel approval permintaan koreksi `COMPLETED`.
5. **`008_sales_channel_shopeefood.sql` (`public.sales_channels`):** Idempotent `INSERT` channel `SHOPEEFOOD`.

---

## 12. Security & Data Access Matrix

- `ADMIN_PUSAT`: Akses pusat penuh (laporan, akun, bahan baku, resep, base HPP, seluruh outlet).
- `KASIR`: Hanya outlet pada `user_outlets`; dilarang melihat `hpp_snapshot`, `base_hpp_snapshot`, `latest_unit_cost`, dan saldo pusat; pembatalan `DRAFT` hanya jika `is_outlet_admin = TRUE`.
- Seluruh query wajib menegakkan isolasi `outlet_id` di backend karena RLS database nonaktif.

---

## 13. Implementation Readiness Matrix

| Modul / Fitur | Status | Keterangan |
|---|---|---|
| Auth, Accounts (Read), Outlets, Ingredients, Products & Prices, Recipes & Base HPP | **READY** | Kompatibel dengan 23 tabel & teruji `53/53` |
| Topik A — `user_outlets.is_outlet_admin` & PIC Auth | **FINAL DESIGN / NEEDS SCHEMA CHANGE / READY FOR MIGRATION** | Siap dibuatkan migration (`1` kolom + opsional partial unique index) |
| Topik B — `cash_sessions` + `transactions.cash_session_id` | **FINAL DESIGN / NEEDS SCHEMA CHANGE / READY FOR MIGRATION** | Spesifikasi DDL, constraint, dan rumus penutupan lengkap |
| Topik C — Koreksi `COMPLETED` (Approval + Full Reversal + Replacement) & Audit Log | **FINAL DESIGN / NEEDS SCHEMA CHANGE / READY FOR MIGRATION** | Draft `006` & `007` siap direview; kewenangan PIC mengajukan & `ADMIN_PUSAT` menyetujui sudah dikunci |
| Topik D — WhatsApp `shipping_fee` & `shipping_subsidy` | **FINAL DESIGN / NEEDS SCHEMA CHANGE / READY FOR MIGRATION** | Kolom & 5 kasus perhitungan siap; perlakuan ledger keluar kas `shipping_subsidy` berstatus `NEEDS TECHNICAL VALIDATION` |
| Reports Multi-Channel & AI Assistant | **NEEDS DESIGN** (Adaptasi Kode) | Tidak butuh perubahan tabel baru lagi setelah `cash_sessions` & `shipping_fee` ada |

---

## 14. Implementation Roadmap

1. **Migration Database Terkendali (Phase 6.0):** Terapkan perubahan Bagian 11 pada database tanpa merusak 23 tabel & trigger existing.
2. **Backend Phase 6.1:** Middleware/helper `assertOutletAccess` + `cash-sessions` API.
3. **Backend Phase 6.2:** Adaptasi `transactions` (`EXPENSE` `INTERNAL`/`EXTERNAL`) & `notes` (`DRAFT → COMPLETED`, pembatalan `DRAFT → CANCELLED`, `shipping_fee` WhatsApp).
4. **Backend Phase 6.3:** Implementasi koreksi `COMPLETED` (Full Reversal + Replacement) & audit log.
5. **Backend Phase 6.4:** Adaptasi `reports` (filter `outletId`, HPP multi-channel) & `ai`.
6. **Phase 7:** Integrasi frontend React, seed data uji, live E2E & security regression testing.

---

## 15. Risk Register

- **Trigger `fn_protect_final_transaction()`:** Tetap utuh; koreksi tidak mengedit baris `COMPLETED` secara langsung.
- **Double Counting Omzet saat Koreksi:** Dicegah dengan mengecualikan transaksi yang sudah memiliki `corrected_from_transaction_id` di tabel `transactions` pada query laporan `SALE`.
- **Campur Aduk Harga WhatsApp & Ongkir:** Dicegah dengan memisahkan `shipping_fee` dari `transaction_details.unit_price`.
- **Akses Lintas Outlet:** Dicegah dengan `assertOutletAccess()` di setiap endpoint operasional.

---

## 16. Open Technical Decisions (`NEEDS TECHNICAL VALIDATION`)

Keempat keputusan bisnis utama (Outlet Responsibility, Cash Session, Approval-Based Completed Correction, dan pemisahan `shipping_fee` / `shipping_subsidy` WhatsApp) telah **DIKUNCI (`FINAL DESIGN`)**. Sisa catatan validasi teknis sebelum implementasi kode Phase 6B:
1. **Perlakuan Ledger `shipping_subsidy` (`NEEDS TECHNICAL VALIDATION`):** Menentukan apakah pembayaran tunai subsidi ongkir kurir dari kas outlet cukup dicatat di kolom `transactions.shipping_subsidy` sebagai pengurang margin analitik atau juga harus membentuk transaksi `EXPENSE` terpisah (`INTERNAL`/`EXTERNAL`) agar selaras dengan kas fisik di `cash_sessions`.

---

## 17. Cross-Module Consistency Check

1. **Cash Session ↔ Outlet & Transaksi:** Terjamin melalui `cash_sessions.outlet_id` + `transactions.cash_session_id` + pengecekan `session.outlet_id === tx.outlet_id`.
2. **Pembatalan `DRAFT` ↔ Outlet Responsibility:** Terjamin melalui `user_outlets.is_outlet_admin = TRUE` pada `outlet_id` milik `DRAFT`.
3. **Koreksi `COMPLETED` ↔ Ledger & Audit Log:** Terjamin melalui reversal `BALANCE_ADJUSTMENT` + nota replacement `COMPLETED` + `transaction_audit_logs` (`outlet_id`, `reason`, `old_values`, `new_values`).
4. **Shipping Fee ↔ WhatsApp & Laporan:** Terjamin melalui `transactions.shipping_fee` terpisah dari `transaction_details.unit_price`, `base_hpp_snapshot`, dan `platform_fee`.
5. **Anti Double Counting:** Laporan mengecualikan `DRAFT`, `CANCELLED`, nota yang sudah digantikan koreksi, modal, dan transfer; QRIS `net_amount = gross_amount - platform_fee`.
6. **HPP:** `fn_get_product_base_hpp` dilabeli **Base HPP Bahan Baku**, dibedakan dari final HPP frontend.
7. **Least Privilege `KASIR`:** `KASIR` (termasuk `is_outlet_admin`) tidak pernah menerima field HPP/biaya bahan baku maupun akses laporan pusat.
8. **Tipe Data:** Seluruh ID `BIGINT` diserialisasi string dan nominal `NUMERIC(15,2)` menyediakan exact string `::text`.
