# Phase 5.11 — Transaction Reversal & Reporting Validation

- **Repository:** `C:\ASAH 2026\kiyaku`
- **Branch:** `integrate/backend`
- **Acuan SQL:** `database/exports/kiyaku_db.sql`, `database/migrations/006_transaction_extensions.sql`, `database/migrations/007_correction_workflow_and_audit.sql`
- **Sifat Simulasi:** Simulasi konseptual yang diverifikasi baris demi baris terhadap fungsi, trigger, constraint, dan view pada `kiyaku_db.sql` (bukan eksekusi pada database live; pengujian DB terisolasi tetap diperlukan sebelum produksi).

---

## 1. Ringkasan Audit

- **Reversal `SALE`, `EXPENSE INTERNAL`, dan `EXPENSE EXTERNAL`:** Ketiganya dapat dijalankan tanpa mengubah `fn_protect_final_transaction()` maupun `validate_transaction_completion()` di `kiyaku_db.sql`.
- **Fakta Penting Multi-Payment:** Pada `validate_transaction_completion()` ([`kiyaku_db.sql`](file:///c:/ASAH%202026/kiyaku/database/exports/kiyaku_db.sql#L702-L709)), `SALE` **wajib memiliki tepat 1 baris `payments`** (`IF v_payment_count <> 1 THEN RAISE EXCEPTION 'Penjualan wajib memiliki tepat satu pembayaran';`). Dengan demikian, pada schema aktual tidak ada split/multi-payment per satu transaksi `SALE`, sehingga 1 transaksi `BALANCE_ADJUSTMENT` sudah membalik seluruh `account_transactions` transaksi asal secara eksak tanpa pembulatan. *(Jika multi-payment didukung di masa depan, `validate_transaction_completion()` perlu diubah dan reversal dilakukan per `account_id` dari `account_transactions`.)*
- **Celah Idempotency yang Ditemukan & Diperbaiki:** `006_transaction_extensions.sql` sebelumnya baru memiliki unique partial index pada `corrected_from_transaction_id`, belum pada `reversal_of_transaction_id`. Telah diperbaiki dengan mengganti `idx_transactions_reversal_of` menjadi `uq_transactions_one_reversal_per_original`.

---

## 2. Simulasi `SALE` (Rp100.000 Bank → Koreksi Rp80.000)

1. **Kondisi Awal (`tx #101`, `SALE`, `COMPLETED`):**
   - `gross_amount = 100000.00`, `platform_fee = 0.00`, `net_amount = 100000.00`
   - `payments`: `account_id = 2 (BANK)`, `amount = 100000.00`
   - `account_transactions`: `account_id = 2 (BANK)`, `movement_type = 'IN'`, `amount = 100000.00`
   - `v_account_balances` (`BANK`): `+100000.00`
2. **Transaksi Reversal (`tx #102`, `BALANCE_ADJUSTMENT`):**
   - `INSERT transactions` (`status = 'DRAFT'`, `transaction_type_id = 8 (BALANCE_ADJUSTMENT)`, `source_account_id = 2 (BANK)`, `destination_account_id = NULL`, `gross_amount = 100000.00`, `reversal_of_transaction_id = 101`, `outlet_id = 101.outlet_id`)
   - `INSERT account_transactions` (`transaction_id = 102`, `account_id = 2 (BANK)`, `movement_type = 'OUT'`, `amount = 100000.00`)
   - `UPDATE transactions SET status = 'COMPLETED' WHERE id = 102` → Lulus `validate_transaction_completion()` ([`kiyaku_db.sql`](file:///c:/ASAH%202026/kiyaku/database/exports/kiyaku_db.sql#L857-L870)) dan melewati `fn_validate_transaction_hpp()` ([`kiyaku_db.sql`](file:///c:/ASAH%202026/kiyaku/database/exports/kiyaku_db.sql#L555-L562)).
3. **Transaksi Replacement (`tx #103`, `SALE`):**
   - `INSERT transactions` (`status = 'DRAFT'`, `transaction_type_id = 1 (SALE)`, `gross_amount = 80000.00`, `platform_fee = 0.00`, `net_amount = 80000.00`, `corrected_from_transaction_id = 101`, `correction_reason = '...'`)
   - `INSERT transaction_details` (item baru senilai `80000.00`)
   - `INSERT payments` (`account_id = 2 (BANK)`, `amount = 80000.00`)
   - `INSERT account_transactions` (`account_id = 2 (BANK)`, `movement_type = 'IN'`, `amount = 80000.00`)
   - `UPDATE transactions SET status = 'COMPLETED' WHERE id = 103` → Lulus `validate_transaction_completion()` dan `fn_validate_transaction_hpp()`.
4. **Hasil Akhir:**
   - Histori `tx #101` (`COMPLETED`) utuh (`fn_protect_final_transaction()` tidak tersentuh).
   - `v_account_balances` (`BANK`): `+100000.00 - 100000.00 + 80000.00 = +80000.00`.
   - Laporan penjualan (mengecualikan `tx #101` karena ada `tx #103.corrected_from_transaction_id = 101`, serta mengecualikan `BALANCE_ADJUSTMENT` `tx #102`): **Rp80.000**, bukan Rp180.000.

---

## 3. Simulasi `EXPENSE INTERNAL` (Rp100.000 Kas Tunai → Koreksi Rp80.000)

1. **Kondisi Awal (`tx #201`, `EXPENSE`, `INTERNAL`, `COMPLETED`):**
   - `source_account_id = 1 (CASH)`, `gross_amount = 100000.00`, `account_transactions (OUT, CASH, 100000.00)`.
   - `v_account_balances` (`CASH`): `-100000.00`.
2. **Transaksi Reversal (`tx #202`, `BALANCE_ADJUSTMENT`):**
   - `destination_account_id = 1 (CASH)`, `source_account_id = NULL`, `gross_amount = 100000.00`, `reversal_of_transaction_id = 201`.
   - `account_transactions (IN, CASH, 100000.00)` → `UPDATE status = 'COMPLETED'` → Lulus `validate_transaction_completion()` ([`kiyaku_db.sql`](file:///c:/ASAH%202026/kiyaku/database/exports/kiyaku_db.sql#L841-L854)).
3. **Transaksi Replacement (`tx #203`, `EXPENSE`, `INTERNAL`):**
   - `source_account_id = 1 (CASH)`, `gross_amount = 80000.00`, `corrected_from_transaction_id = 201`.
   - `account_transactions (OUT, CASH, 80000.00)` → `UPDATE status = 'COMPLETED'` → Lulus `validate_transaction_completion()` ([`kiyaku_db.sql`](file:///c:/ASAH%202026/kiyaku/database/exports/kiyaku_db.sql#L750-L768)).
4. **Hasil Akhir:**
   - Saldo Kas Tunai (`v_account_balances`): `-100000.00 + 100000.00 - 80000.00 = -80000.00`.
   - Laporan pengeluaran bersih (mengecualikan `tx #201` dan `BALANCE_ADJUSTMENT` `tx #202`): **Rp80.000**.

---

## 4. Simulasi `EXPENSE EXTERNAL` (Rp100.000 → Koreksi Rp80.000)

1. **Kondisi Awal (`tx #301`, `EXPENSE`, `EXTERNAL`, `COMPLETED`):**
   - `source_account_id = NULL`, `gross_amount = 100000.00`, `0` baris `account_transactions` ([`kiyaku_db.sql`](file:///c:/ASAH%202026/kiyaku/database/exports/kiyaku_db.sql#L769-L775)).
2. **Reversal Ledger:** **Tidak dibuat** (`reversal_transaction_id = NULL`), karena tidak ada saldo internal yang berubah dan `BALANCE_ADJUSTMENT` tidak mengizinkan nominal `0` maupun tanpa akun.
3. **Transaksi Replacement (`tx #302`, `EXPENSE`, `EXTERNAL`):**
   - `source_account_id = NULL`, `gross_amount = 80000.00`, `corrected_from_transaction_id = 301` → `UPDATE status = 'COMPLETED'`.
4. **Request Status (`transaction_correction_requests`):**
   - `status = 'EXECUTED'`, `reversal_transaction_id = NULL`, `replacement_transaction_id = 302`, `executed_at = NOW()` — valid di `tx_corr_req_execution_consistency` (`007`).
5. **Hasil Akhir:** Saldo akun internal tetap `0` perubahan; histori `301 → 302` tertelusur; laporan pengeluaran bersih menjadi **Rp80.000**.

---

## 5. Audit Atomicity dan Idempotency

Satu transaksi DB atomik (`BEGIN ... COMMIT`) untuk approval & eksekusi koreksi:
1. `SELECT * FROM public.transaction_correction_requests WHERE id = $reqId FOR UPDATE` → pastikan `status = 'PENDING'`.
2. `SELECT * FROM public.transactions WHERE id = req.original_transaction_id FOR UPDATE` → pastikan `status = 'COMPLETED'`.
3. Cek `NOT EXISTS (SELECT 1 FROM public.transactions WHERE corrected_from_transaction_id = original.id)`.
4. Jika `original` memiliki `account_transactions`, buat `BALANCE_ADJUSTMENT` (`DRAFT` → `account_transactions` balik → `COMPLETED`).
5. Buat replacement (`DRAFT` → details / payment / `account_transactions` → `COMPLETED`).
6. `UPDATE public.transaction_correction_requests SET status = 'EXECUTED', reviewed_by = $adminId, reviewed_at = NOW(), executed_at = NOW(), reversal_transaction_id = $revId, replacement_transaction_id = $repId WHERE id = $reqId`.
7. `INSERT INTO public.transaction_audit_logs (transaction_id, user_id, outlet_id, action, reason, old_values, new_values) ...`.
8. `COMMIT` (jika langkah mana pun gagal → `ROLLBACK` otomatis membatalkan seluruh langkah 1–7).

**Pertahanan Ganda DB-Level:**
- `uq_tx_corr_req_one_pending_per_tx` (`007`) mencegah 2 pengajuan `PENDING`.
- `uq_transactions_one_replacement_per_original` (`006`) mencegah 2 replacement untuk 1 transaksi asal.
- `uq_transactions_one_reversal_per_original` (`006`) mencegah 2 reversal untuk 1 transaksi asal.

---

## 6. Audit Laporan Keuangan *(Rancangan Query — Belum Diimplementasikan di Kode)*

```sql
-- Transaksi efektif (mengecualikan nota lama yang sudah dikoreksi/digantikan)
WHERE t.status = 'COMPLETED'
  AND NOT EXISTS (
    SELECT 1 FROM public.transactions rep
    WHERE rep.corrected_from_transaction_id = t.id
  )
```
- **Total Penjualan (`SALE`):** Filter `tt.code = 'SALE'` (memisahkan `product_revenue = gross_amount - shipping_fee`, `shipping_fee`, `platform_fee`, `net_amount`).
- **Total Pengeluaran (`EXPENSE`):** Filter `tt.code = 'EXPENSE'` (dipisahkan `INTERNAL` vs `EXTERNAL`).
- **Saldo Kas / Rekening / QRIS:** Langsung dari `public.v_account_balances` (otomatis menghitung seluruh `account_transactions` `IN`/`OUT` termasuk `BALANCE_ADJUSTMENT` reversal).
- **Riwayat Transaksi & Koreksi:** Menampilkan seluruh baris termasuk yang tergantikan beserta status/relasi `corrected_from_transaction_id` & `reversal_of_transaction_id` untuk jejak audit.

---

## 7. Audit Shipping Subsidy (`NEEDS TECHNICAL VALIDATION`)
- **Subsidi dibayar dari kas outlet:** Pada transaksi `SALE`, `shipping_subsidy` tidak memotong `account_transactions`. Jika kas outlet keluar membayar kurir, dicatat `EXPENSE INTERNAL` terpisah; **perlu validasi akuntansi laporan laba** agar laporan tidak mengurangkan `shipping_subsidy` sekaligus `EXPENSE` kurir tersebut secara ganda.
- **Subsidi dipotong settlement pihak ketiga:** Pada `validate_transaction_completion()`, `SALE` hanya mengenal `net_amount = gross_amount - platform_fee`. Jika potongan subsidi settlement WhatsApp ingin dipisahkan dari `platform_fee` marketplace pada level trigger DB, diperlukan penyesuaian trigger/kolom (`NEEDS TECHNICAL VALIDATION`).

---

## 8. Temuan Kritis & Perbaikan Desain
1. **Ditemukan & Diperbaiki (`006`):** `idx_transactions_reversal_of` sebelumnya bukan unique index → diubah menjadi `uq_transactions_one_reversal_per_original` (`UNIQUE`) agar reversal tidak pernah dibuat dua kali untuk transaksi asal yang sama.
2. **Fakta Schema (`kiyaku_db.sql`):** `validate_transaction_completion()` mewajibkan tepat 1 `payments` per `SALE` (tidak mendukung split payment pada schema saat ini).

---

## 9. Readiness Matrix Phase 6

| Komponen | Status | Catatan |
|---|---|---|
| Mekanisme Reversal `SALE`, `EXPENSE INTERNAL`, `EXPENSE EXTERNAL` | **READY FOR REVIEW** | Terbukti selaras dengan `validate_transaction_completion()` |
| Idempotency & Atomicity (`006` + `007`) | **READY FOR REVIEW** | Dilindungi `FOR UPDATE` + 3 partial unique index |
| Rancangan Query Laporan Keuangan | **NEEDS IMPLEMENTATION** | Belum diimplementasikan di `reports.repository.js` |
| Akuntansi `shipping_subsidy` (Kasus 3 & 4) | **NEEDS TECHNICAL VALIDATION** | Menunggu keputusan final pelaporan laba & settlement |
| Eksekusi Migration ke DB | **BLOCKED** | Menunggu uji DB test terisolasi, backup, akun DDL, dan persetujuan eksplisit |
