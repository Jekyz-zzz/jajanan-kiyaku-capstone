# Kiyaku Deployment Architecture

**Branch:** `integrate/backend`  
**Stack:** React + TypeScript + Vite (`frontend/`) | Express ESM + PostgreSQL (`backend/`) | Streamlit (`dashboardAnalitik/`) | PostgreSQL 17 Supabase (`database/`)

---

## 1. Komponen & Rekomendasi Hosting

| Komponen | Direktori | Rekomendasi Hosting | Alasan Teknis |
|---|---|---|---|
| **Frontend SPA** | `frontend/` | **Vercel** / **Netlify** / Static CDN | Mendukung Vite build (`dist/`), HTTPS otomatis, custom domain, env build-time (`VITE_*`), serta SPA fallback (`/* -> /index.html`). |
| **Backend REST API** | `backend/` | **Render** / **Railway** / VPS Node 24 LTS | Mendukung Node.js ESM (`type: "module"`), persistent env vars, HTTPS, health/readiness probe (`/healthz`, `/readyz`), graceful shutdown (`SIGINT`/`SIGTERM`), dan connection pooling ke Supabase. |
| **Database** | `database/` | **Supabase PostgreSQL 17** | Production Ref `ewkbkekynityjhgsjubr`, koneksi TLS `rejectUnauthorized: true` + CA Supabase (`certs/prod-ca-2021.crt`) melalui role least-privilege `kiyaku_app`. |
| **Analytics Dashboard** | `dashboardAnalitik/` | **Terpisah (Private/Protected Streamlit)** | **Deployment Blocker untuk akses publik:** `app.py` tidak memiliki autentikasi bawaan; wajib dilindungi auth (private app / reverse proxy / signed token) sebelum URL di-embed di `VITE_ANALYTICS_DASHBOARD_URL`. |

> [!IMPORTANT]
> Pemilihan provider berbayar atau pembuatan akun layanan eksternal memerlukan persetujuan eksplisit pemilik sistem sebelum Phase 5.23.

---

## 2. Alur Komunikasi & Batas Keamanan

```
Browser (User)
  │
  ├── HTTPS ──> Frontend SPA (Vercel/Netlify)
  │               └── Memanggil Backend via VITE_API_BASE_URL (CORS allowlist)
  │               └── Embed /analitik hanya jika VITE_ANALYTICS_DASHBOARD_URL aman & terproteksi
  │
  └── HTTPS ──> Backend Express (Node ESM)
                  ├── Auth JWT + RBAC (ADMIN_PUSAT / KASIR + is_outlet_admin)
                  ├── Rate Limiter (/auth/login, /ai/ask) + Security Headers
                  ├── Gemini API (Server-side GEMINI_API_KEY)
                  └── TLS pg.Pool (role: kiyaku_app) ──> Supabase PostgreSQL 17
```

- **Akses langsung Supabase Data API (`anon` / `authenticated`):** Dicabut (`REVOKE ALL`) sehingga seluruh akses bisnis wajib melalui backend Express.
- **Analytics (`dashboardAnalitik/`):** Menggunakan koneksi read-only (`kiyaku_readonly`) ke `analytics_financial_entries` dan **tidak boleh** dibuka ke publik tanpa lapisan autentikasi khusus `ADMIN_PUSAT`.
