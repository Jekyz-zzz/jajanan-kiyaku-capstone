# Phase 5.12.3 — Test Database Connection & Schema Restore Report

- **Repository:** `C:\ASAH 2026\kiyaku`
- **Branch:** `integrate/backend`
- **Tanggal:** 2026-12-15

---

## 1. Langkah 1 — Verifikasi Koneksi (`TEST_DATABASE_URL`)
- **Status:** **BLOCKED**
- Pemeriksaan environment variable proses: `TEST_DATABASE_URL_SET=False`.
- Sesuai aturan keamanan, **tidak ada fallback** ke `DATABASE_URL` maupun `backend/.env` (yang mengarah ke production `ewkbkekynityjhgsjubr`).
- *Catatan Teknis:* Jika `$env:TEST_DATABASE_URL` hanya diset pada satu jendela PowerShell interaktif, variabel tersebut tidak terbawa ke sesi proses baru. Agar terbaca oleh proses baru tanpa menyimpannya ke Git, `TEST_DATABASE_URL` perlu diset sebagai User Environment Variable Windows atau perintah restore dijalankan langsung pada jendela PowerShell interaktif yang sama.

---

## 2. Langkah 2 — Schema Preflight (`kiyaku_testing`)
- **Status:** **NOT TESTED / BLOCKED** (menunggu `TEST_DATABASE_URL` tersedia dan identitas project terverifikasi berbeda dari `ewkbkekynityjhgsjubr`).

---

## 3. Langkah 3 — Restore Schema Resmi (`database/exports/kiyaku_db.sql`)
- **Status:** **NOT TESTED / BLOCKED** (tidak ada restore atau operasi tulis yang dijalankan).

---

## 4. Langkah 4 — Validasi Pasca-Restore
- **Status:** **NOT TESTED / BLOCKED**.

---

## 5. Cara Melanjutkan Secara Aman (Tanpa Mengekspos Kredensial)

### Opsi A — Set `TEST_DATABASE_URL` di User Environment Windows (agar dapat dibaca sesi proses)
Jalankan di PowerShell lokal Anda (masukkan URL `kiyaku_testing`, **bukan** `ewkbkekynityjhgsjubr`):
```powershell
$sec = Read-Host -Prompt "Masukkan TEST_DATABASE_URL (kiyaku_testing)" -AsSecureString
$bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
$val = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
[System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
[Environment]::SetEnvironmentVariable("TEST_DATABASE_URL", $val, "User")
Remove-Variable val
```
*(Setelah seluruh pengujian testing selesai, hapus kembali dengan `[Environment]::SetEnvironmentVariable("TEST_DATABASE_URL", $null, "User")`.)*

### Opsi B — Jalankan Preflight & Restore Langsung di Jendela PowerShell Anda
```powershell
# 1. Verifikasi identitas (pastikan bukan ewkbkekynityjhgsjubr) & preflight schema public kosong
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" "$env:TEST_DATABASE_URL" -c "SELECT current_database(), current_user, version(), current_schema();" -c "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;"

# 2. Hanya jika schema public kosong & disetujui, restore kiyaku_db.sql
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" "$env:TEST_DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f "database\exports\kiyaku_db.sql"
```
