# Frontend — Jajanan Kiyaku POS & Financial Management

Antarmuka web SPA (*Single Page Application*) untuk sistem Point of Sale (POS), manajemen produk & HPP, keuangan, multi-outlet, dan laporan usaha **Jajanan Kiyaku**.

---

## 1. Frontend Stack

Berdasarkan `frontend/package.json`, `frontend/package-lock.json`, `vite.config.ts`, `tsconfig.json`, dan `src/index.css`:

- **React:** `^19.0.1` (versi ter-lock `19.3.1`) + `react-dom` `^19.0.1` (`19.3.1`)
- **TypeScript:** `^7.0.2` (versi ter-lock `7.0.2`), mode bundler dengan `"target": "ES2022"`, `"jsx": "react-jsx"`, `"noEmit": true`
- **Vite:** `^8.3.0` (versi ter-lock `8.3.5`) dengan `@vitejs/plugin-react` `^6.1.1` (`6.1.2`)
- **Tailwind CSS:** `^4.3.3` (versi ter-lock `4.3.3`) melalui plugin `@tailwindcss/vite` `^4.3.3` (`@import "tailwindcss";` pada `src/index.css`)
- **Routing:** `react-router-dom` `^7.2.0` (`7.18.5`)
- **Visualisasi Data:** `recharts` `^2.15.1` (`2.15.4`)
- **Ikon & Animasi UI:** `lucide-react` `^0.546.0` dan `framer-motion` `^12.4.7` (`12.43.0`)
- **Form, Validasi, & HTTP Client:** `react-hook-form` `^7.54.2` (`7.91.0`), `zod` `^3.24.2` (`3.25.76`), `@hookform/resolvers` `^4.1.0` (`4.1.3`), dan `axios` `^1.8.2` (`1.21.0`)

---

## 2. Dependencies

Daftar seluruh package sesuai `frontend/package.json` beserta status penggunaannya pada source code aktual (`src/` dan `vite.config.ts`):

### Dependencies

| Package | Version Range (`package.json`) | Versi Ter-lock (`package-lock.json`) | Fungsi / Kegunaan Aktual |
| :--- | :--- | :--- | :--- |
| `react` | `^19.0.1` | `19.3.1` | Library inti komponen dan state UI |
| `react-dom` | `^19.0.1` | `19.3.1` | Mounting aplikasi React ke elemen `#root` (`src/main.tsx`) |
| `react-router-dom` | `^7.2.0` | `7.18.5` | Routing halaman aplikasi (`BrowserRouter`, `Routes`, `useNavigate`, dll.) |
| `recharts` | `^2.15.1` | `2.15.4` | Grafik penjualan & arus keuangan di Dashboard, Keuangan, dan Laporan |
| `lucide-react` | `^0.546.0` | `0.546.0` | Ikon antarmuka di seluruh halaman dan modal |
| `framer-motion` | `^12.4.7` | `12.43.0` | Animasi transisi pada `Modal`, `Toast`, `MobileNavigation`, dan `DashboardPage` |
| `axios` | `^1.8.2` | `1.21.0` | HTTP client pada `src/services/api.ts` (saat ini fallback ke mock karena backend belum terhubung) |
| `react-hook-form` | `^7.54.2` | `7.91.0` | Manajemen state form pada `src/components/produk-hpp/AddRecipeModal.tsx` |
| `zod` | `^3.24.2` | `3.25.76` | Definisi skema validasi form pada `AddRecipeModal.tsx` |
| `@hookform/resolvers` | `^4.1.0` | `4.1.3` | Penghubung skema `zod` dengan `react-hook-form` |
| `vite` | `^8.3.0` | `8.3.5` | Bundler, dev server, dan build produksi |
| `@vitejs/plugin-react` | `^6.1.1` | `6.1.2` | Dukungan React JSX/Fast Refresh pada `vite.config.ts` |
| `@tailwindcss/vite` | `^4.3.3` | `4.3.3` | Plugin integrasi Tailwind CSS v4 pada `vite.config.ts` |
| `@google/genai` | `^2.4.0` | `2.31.0` | Tercantum di `package.json`, belum di-import pada `src/` |
| `dotenv` | `^17.2.3` | `17.4.2` | Tercantum di `package.json`, tidak di-import pada `src/` |
| `express` | `^4.21.2` | `4.22.3` | Tercantum di `package.json`, tidak digunakan di kode frontend saat ini |
| `motion` | `^12.23.24` | `12.43.0` | Tercantum di `package.json`, tidak di-import (UI memakai `framer-motion`) |

### DevDependencies

| Package | Version Range (`package.json`) | Versi Ter-lock (`package-lock.json`) | Fungsi / Kegunaan Aktual |
| :--- | :--- | :--- | :--- |
| `typescript` | `^7.0.2` | `7.0.2` | Type-checking TypeScript (`npm run lint` / `tsc --noEmit`) |
| `tailwindcss` | `^4.3.3` | `4.3.3` | Utility-first CSS framework v4 (`@import "tailwindcss";` di `src/index.css`) |
| `autoprefixer` | `^10.4.21` | `10.6.2` | Tercantum di `devDependencies` (konfigurasi PostCSS terpisah tidak digunakan) |
| `@types/react` | `^19.3.0` | `19.3.0` | Definisi tipe TypeScript untuk React |
| `@types/react-dom` | `^19.3.0` | `19.3.0` | Definisi tipe TypeScript untuk React DOM |
| `@types/node` | `^22.14.0` | `22.20.5` | Tipe Node.js (antara lain `path` & `process.env` pada `vite.config.ts`) |
| `@types/express` | `^4.17.21` | `4.17.25` | Definisi tipe untuk `express` (belum digunakan di frontend) |
| `tsx` | `^4.21.0` | `4.23.15` | Runner TypeScript Node.js (terpasang di `devDependencies`, tidak dipakai di scripts) |

---

## 3. Installation

Pastikan Node.js dan npm sudah terpasang, lalu jalankan dari folder `frontend/`:

```bash
cd frontend
npm install
```

---

## 4. Development

Menjalankan Vite development server (berjalan di `http://localhost:3000` dengan `--port=3000 --host=0.0.0.0` sesuai script `"dev"`):

```bash
npm run dev
```

Pengecekan tipe TypeScript (`tsc --noEmit` sesuai script `"lint"`):

```bash
npm run lint
```

---

## 5. Build & Preview

Build bundle produksi ke direktori `dist/` (`vite build` sesuai script `"build"`):

```bash
npm run build
```

Menjalankan preview hasil build produksi secara lokal (`vite preview` sesuai script `"preview"`):

```bash
npm run preview
```

Membersihkan hasil build (`rm -rf dist server.js` sesuai script `"clean"` pada shell POSIX/Git Bash):

```bash
npm run clean
```

---

## 6. Project Structure

```text
frontend/
├── index.html                    # Entry HTML, Google Fonts (Plus Jakarta Sans & JetBrains Mono), root mount
├── package.json                  # Scripts & daftar dependensi frontend
├── package-lock.json             # Lockfile npm (lockfileVersion: 3)
├── tsconfig.json                 # Konfigurasi TypeScript (ES2022, bundler, react-jsx, noEmit)
├── vite.config.ts                # Konfigurasi Vite (@vitejs/plugin-react, @tailwindcss/vite, alias @)
├── .env.example                  # Contoh variabel environment bawaan template
├── .gitignore                    # Pengecualian node_modules, dist, log, dan .env*
├── public/                       # Aset statis publik (logo & favicon)
└── src/
    ├── main.tsx                  # Bootstrap ReactDOM ke #root
    ├── App.tsx                   # Definisi routing halaman & state modal global
    ├── index.css                 # Entry Tailwind CSS v4, custom scrollbar, & CSS cetak struk (@media print)
    ├── pages/                    # Halaman utama: Dashboard, Transaksi, Keuangan, Produk & HPP, Outlet, Laporan, Login
    ├── components/
    │   ├── ai/                   # Asisten AI mengambang (simulasi lokal)
    │   ├── auth/                 # Alur pemulihan kata sandi (simulasi frontend)
    │   ├── common/               # Komponen UI reusable (Modal, PrimaryButton, CustomDropdown, Toast, dll.)
    │   ├── dashboard/            # HeaderBar, MetricCards, SalesChartCard, TransactionsSummaryCard, AiInsightsCard
    │   ├── keuangan/             # Kontrol periode & filter halaman keuangan/dashboard
    │   ├── modals/               # Modal POS transaksi baru, struk digital, pengeluaran, ekspor laporan, profil, outlet
    │   ├── navigation/           # Navigasi desktop & mobile
    │   └── produk-hpp/           # Kartu, tabel, dan modal manajemen produk, resep, & perhitungan HPP
    ├── data/                     # Store berbasis localStorage (transaksi, akun, pengeluaran, produk, outlet, auth, profil)
    ├── hooks/                    # Custom React hooks penghubung komponen dengan store
    ├── services/
    │   └── api.ts                # Lapisan service Axios dengan fallback data lokal
    ├── types/
    │   └── dashboard.ts          # Definisi tipe data dashboard & filter periode
    └── utils/                    # Utilitas kalkulasi, format angka/tanggal, pemetaan grafik, & kompresi gambar
```

---

## 7. Environment Variables

- **Konfigurasi backend/API yang aktif belum tersedia.**
- Pada `src/services/api.ts`, client Axios membaca `import.meta.env.VITE_API_URL` dengan nilai default `'/api/v1'`.
- Pada `vite.config.ts`, `process.env.DISABLE_HMR` dipakai untuk menonaktifkan HMR apabila bernilai `'true'`.
- File `frontend/.env.example` masih berisi placeholder `GEMINI_API_KEY` dan `APP_URL` dari template awal; kedua variabel tersebut tidak dibaca langsung oleh kode runtime di `src/`.

---

## 8. Development Notes

- **Integrasi backend belum tersedia:** Aplikasi frontend saat ini berjalan mandiri pada sisi klien menggunakan `localStorage` melalui store di `src/data/` (`transactionStore.ts`, `productStore.ts`, `outletStore.ts`, `authStore.ts`, `profileStore.ts`, `productCategoryStore.ts`).
- **Lapisan API (`src/services/api.ts`):** Sudah menyediakan kerangka `axios` (`apiClient`), namun ketika endpoint backend belum terhubung, service melakukan *fallback* ke data ilustratif lokal.
- **Alur autentikasi & AI:** Halaman login, pemulihan kata sandi, dan asisten AI pada frontend saat ini masih berupa simulasi sisi klien dan belum terhubung ke layanan autentikasi backend maupun API eksternal.
