# Production Backup & Rollback Runbook

---

## 1. Strategi & Batasan Backup

Tiga lapisan backup harus dibedakan secara tegas:
1. **Logical Public Schema Backup (`pg_dump --schema=public`):** Mencakup seluruh 28 tabel, data bisnis, index, constraint, function, trigger, view `v_account_balances`, dan `schema_migrations`. Terbukti diuji di `kiyaku_testing` (`362,207 bytes`, restore identik `28|1|7|448000.00`).
2. **Global Roles & Privileges Backup:** `pg_dump --schema=public` **tidak** menyertakan definisi `CREATE ROLE kiyaku_app`, `kiyaku_readonly`, atau `REVOKE anon/authenticated`. Simpan skrip SQL role & grant terpisah di runbook/vault.
3. **Supabase Automated Backup / PITR:** Bergantung pada paket proyek Supabase; **jangan mengklaim PITR aktif** sebelum diverifikasi langsung di dashboard Supabase proyek `ewkbkekynityjhgsjubr`.

---

## 2. Pre-Release Backup & Integrity Verification Checklist

- [ ] Ambil `pg_dump` sebelum maintenance/deployment dimulai.
- [ ] Pastikan ukuran file > 0 bytes dan bebas error stderr.
- [ ] Uji restore ke database/project terisolasi (bukan production) dan verifikasi jumlah tabel (`28`), view (`1`), migrations (`7`), serta `SUM(current_balance)` pada `v_account_balances`.

---

## 3. Prosedur Rollback

| Komponen | Prosedur Rollback | Catatan |
|---|---|---|
| **Frontend SPA** | Redeploy/promote build deployment sebelumnya pada Vercel/Netlify. | Instan (~1 menit), zero downtime. |
| **Backend Express** | Rollback container/release sebelumnya pada Render/Railway/VPS. | Pastikan kontrak API tetap kompatibel dengan schema DB. |
| **Database** | Karena migrations `004`–`009` additive, gunakan **forward-fix** terlebih dahulu; jika diperlukan pemulihan total, restore backup pre-release dalam maintenance mode lalu terapkan ulang skrip role `kiyaku_app` & `REVOKE anon/authenticated`. | Jangan menimpa data transaksi baru tanpa pencatatan selisih. |

---

## 4. Asumsi RPO / RTO & Incident Response

- **Target RPO:** `<= 24 jam` (daily backup) atau `<= 5 menit` bila PITR aktif dan terkonfirmasi.
- **Target RTO:** `<= 1 jam` untuk restore logical dump + verifikasi rekonsiliasi saldo.
- **Incident Response:** Putuskan traffic API (maintenance mode) -> verifikasi `v_account_balances` & `transaction_audit_logs` -> putuskan forward-fix vs restore -> jalankan smoke test `/readyz` dan transaksi sebelum membuka akses pengguna.
