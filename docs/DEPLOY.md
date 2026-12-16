# Panduan Deploy: Supabase + Render + Vercel

Urutan wajib. Tidak ada secret di repo; semua nilai diisi manual di dashboard masing-masing.

| Layanan | Peran | Config di repo |
|---|---|---|
| Supabase | PostgreSQL | `database/exports/kiyaku_db.sql`, `database/migrations/*.sql` |
| Render | API Express (`backend/`) | `render.yaml` |
| Vercel | Frontend Vite (`frontend/`) | `frontend/vercel.json` |

## 0. Yang perlu diketahui dulu

- **Auth memakai header `Authorization: Bearer <JWT>`** (token disimpan FE di `sessionStorage`), **bukan cookie**. Jadi FE (Vercel) dan API (Render) boleh beda domain tanpa `SameSite=None; Secure`. Yang wajib hanya `CORS_ORIGINS` berisi origin FE yang persis sama.
- FE di mode production memakai `VITE_API_BASE_URL`; bila kosong ia jatuh ke `/api/v1` relatif, yang **tidak** dilayani Vercel. Variabel ini wajib diisi saat build.
- Migrasi dimulai dari `003`. Skema dasar (23 tabel + data master) ada di `kiyaku_db.sql` dan harus di-restore lebih dulu pada database baru.

## 1. Supabase

1. Buat project. Simpan password database di password manager (jangan di chat/commit).
2. Ambil connection string **Direct connection** atau **Session pooler** (port **5432**). Jangan pakai Transaction pooler (6543) untuk migrasi.
3. Unduh *SSL certificate* (Database settings) untuk dipakai sebagai `DB_SSL_CA_PEM` / `DB_SSL_CA_PATH`.
4. **Database baru (kosong)**: restore skema dasar dengan `psql` terbaru (17.x, agar baris `\restrict` dikenali):
   ```
   psql "<MIGRATION_DATABASE_URL>" -f database/exports/kiyaku_db.sql
   ```
   Dump ini sekaligus membawa data master (roles, outlet, metode bayar, akun, kategori pengeluaran, channel, tipe transaksi). Uji dulu di project Supabase cadangan bila ragu.
5. **Database yang sudah dimigrasi manual**: lewati langkah 4 dan gunakan `--baseline` di langkah 2 bagian berikut.

## 2. Migrasi (`npm run db:migrate`)

Dari `backend/`, isi `MIGRATION_DATABASE_URL` (role owner, mis. `postgres`) di `.env` lokal atau env shell:

```
npm ci
npm run db:migrate -- --dry-run     # hanya daftar file yang akan jalan
npm run db:migrate                  # jalankan, berurutan nama, satu transaksi per file
```

- Berhenti di error pertama dengan pesan `Migration <file> failed: <error>`; file itu di-rollback.
- Tercatat di `public.schema_migrations`; aman dijalankan ulang (yang sudah tercatat dilewati).
- DB yang sudah dimigrasi manual: tandai tanpa mengeksekusi, lalu jalankan biasa:
  ```
  npm run db:migrate -- --baseline 009_hpp_overhead_snapshots.sql
  ```
  Ganti nama file dengan migrasi terakhir yang benar-benar sudah diterapkan. Cek dulu isi `schema_migrations` bila ragu.
- Jalur menjalankan SQL lewat SQL Editor Supabase tetap valid, tetapi tidak tercatat oleh runner kecuali pakai `--baseline`.

## 3. Seed data master (`npm run seed:master`)

Jalur data master: dump `kiyaku_db.sql` (langkah 1.4) sudah berisi 7 tabel master; migrasi `008` menambah channel `SHOPEEFOOD`. `seed:master` hanya untuk database yang skemanya ada tetapi master-nya kosong/tidak lengkap. Data disalin dari dump (lihat `database/documentation/seeds.md`), insert-if-not-exists per kode, tidak pernah meng-update, dan **tidak membuat user**.

```
npm run seed:master              # dry-run
npm run seed:master -- --apply
```

**Akun pengguna pertama** tidak dibuat oleh skrip mana pun; buat secara terkontrol oleh Admin Pusat (lihat `docs/Production_Migration_Runbook.md`).

## 4. Seed katalog menu

`npm run seed:katalog -- --apply --outlet <id>` ada di branch `fitur/tempel-pesanan` (bersama migrasi `010`, `011`). Jalankan **setelah** branch itu masuk ke `integrate/backend` dan `db:migrate` sudah menerapkan `011`. Tanpa `--outlet`, produk baru tidak ditautkan ke outlet. Selalu dry-run dulu (tanpa `--apply`).

## 5. Deploy backend di Render

1. New > Blueprint, pilih repo; Render membaca `render.yaml` (service `kiyaku-api`, `rootDir: backend`, health check `/healthz`).
2. Isi env bertanda `sync: false` (tabel di bawah). `PORT` diisi Render otomatis; `HOST=0.0.0.0` sudah diset.
3. Pada deploy pertama `CORS_ORIGINS` boleh sementara `http://localhost:5173`; diperbarui di langkah 7.
4. Catatan plan free: service tidur saat idle, request pertama lambat.

## 6. Deploy frontend di Vercel

1. Import repo, **Root Directory = `frontend`** (preset Vite; `vercel.json` sudah mengatur rewrite SPA).
2. Env: `VITE_API_BASE_URL=https://<service>.onrender.com/api/v1` (wajib, dibaca saat build). Opsional `VITE_ANALYTICS_DASHBOARD_URL` (biarkan kosong di Release 1).
3. Deploy dan catat URL produksinya (mis. `https://kiyaku.vercel.app`).

## 7. Perbarui CORS

Di Render ubah `CORS_ORIGINS` menjadi origin FE persis (skema + host, tanpa `/` di akhir, tanpa path), mis. `https://kiyaku.vercel.app`. Beberapa origin dipisah koma. URL preview Vercel berbeda tiap deploy dan akan ditolak (403 `ERR_CORS_001`) kecuali ditambahkan. Redeploy/restart service.

## 8. Cek kesehatan

```
curl https://<service>.onrender.com/healthz    # {"success":true,"data":{"status":"ok"}}
curl https://<service>.onrender.com/readyz     # database: connected (503 bila DB gagal)
```
Lalu buka FE, login, dan pastikan tab Network tidak menampilkan error CORS.

## Tabel environment per layanan

| Variabel | Layanan | Wajib | Fungsi / catatan |
|---|---|---|---|
| `NODE_ENV` | Render | ya | `production` (diset di `render.yaml`) |
| `HOST` | Render | ya | `0.0.0.0` (diset di `render.yaml`) |
| `PORT` | Render | otomatis | Diinjeksi Render |
| `DATABASE_URL` | Render | ya | Koneksi runtime (role least-privilege), Supabase port 5432 |
| `DB_SSL_CA_PEM` | Render | ya untuk Supabase | Isi sertifikat CA Supabase (PEM) agar TLS terverifikasi |
| `JWT_SECRET` | Render | ya | Min. 16 karakter, acak panjang |
| `JWT_EXPIRES_IN` | Render | tidak | Default `1d` |
| `CORS_ORIGINS` | Render | ya | Origin FE persis, dipisah koma |
| `GEMINI_API_KEY` | Render | tidak | Asisten AI; tanpa ini fitur AI tidak aktif |
| `ORDER_READER_URL`, `ORDER_READER_API_KEY` | Render (`kiyaku-api`) | opsional | Layanan pembaca pesanan WhatsApp |
| `ANALYTICS_GATEWAY_ENABLED` | Render (`kiyaku-api`) | ya (`true`/`false`) | Aktifkan gateway `/analytics` (set `false` jika sidecar Streamlit belum diprovision) |
| `ANALYTICS_INTERNAL_URL` | Render (`kiyaku-api`) | ya jika gateway aktif | URL internal privat `kiyaku-analytics` (`http://<private-host>:<port>`) |
| `ANALYTICS_SESSION_TTL_SECONDS` | Render (`kiyaku-api`) | tidak | Default `900` (60–3600 detik) |
| `ANALYTICS_COOKIE_SAMESITE` | Render (`kiyaku-api`) | ya | `lax` (same-origin) atau `none` (HTTPS cross-site) |
| `ANALYTICS_SESSION_SECRET`, `ANALYTICS_SERVICE_SECRET` | Render (`kiyaku-api`) | ya di Production | Min. 16 karakter acak; `ANALYTICS_SERVICE_SECRET` harus sama dengan `kiyaku-analytics` |
| `ANALYTICS_MODE`, `ANALYTICS_DATA_SOURCE` | Render (`kiyaku-analytics`) | ya | Production wajib `production` & `api` (Preview memakai `preview` & `preview_dataset` tanpa DB/secret) |
| `KIYAKU_BACKEND_INTERNAL_URL` | Render (`kiyaku-analytics`) | ya | URL internal `kiyaku-api` (`http://<private-host>:<port>`); jangan isi `DATABASE_URL` |
| `LOG_LEVEL` | Render | tidak | Default pino |
| `MIGRATION_DATABASE_URL` | lokal / CI | untuk migrasi | Role owner; hanya untuk `db:migrate` dan `seed:master`, jangan di Render |
| `DB_SSL_CA_PATH` | lokal | alternatif | Path file CA (alternatif `DB_SSL_CA_PEM`) |
| `VITE_API_BASE_URL` | Vercel | ya | URL API lengkap, berakhiran `/api/v1`, dibaca saat build |
| `VITE_ANALYTICS_GATEWAY_URL`, `VITE_ANALYTICS_DASHBOARD_URL` | Vercel | tidak | Default `/analytics/` (same-origin gateway); jangan arahkan ke URL publik Streamlit |

> **Catatan Arsitektur Private Streamlit Sidecar (`type: pserv`):** Service `kiyaku-analytics` berjalan privat tanpa URL publik dan hanya dapat diakses melalui gateway `/analytics` milik `kiyaku-api` (`ADMIN_PUSAT` only + HMAC nonce + WebSocket). Render `type: pserv` memerlukan plan `starter` ke atas. Untuk lingkungan **Preview/Development**, jalankan Streamlit terpisah dengan `ANALYTICS_MODE=preview` dan `ANALYTICS_DATA_SOURCE=preview_dataset` tanpa `DATABASE_URL` maupun `ANALYTICS_SERVICE_SECRET`.

## Troubleshooting singkat

- `self-signed certificate in certificate chain`: `DB_SSL_CA_PEM`/`DB_SSL_CA_PATH` belum diisi dengan CA Supabase.
- 403 `ERR_CORS_001`: `CORS_ORIGINS` tidak sama persis dengan origin FE.
- FE memanggil `/api/v1` di domain Vercel (404): `VITE_API_BASE_URL` belum diisi saat build; isi lalu redeploy.
- Render "no open ports": `HOST` bukan `0.0.0.0`.
