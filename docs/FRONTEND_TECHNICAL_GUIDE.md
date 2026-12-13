# Jajanan Kiyaku POS — Frontend Technical Knowledge & Integration Readiness

> **Tujuan Dokumen:** Panduan teknis komprehensif untuk memahami arsitektur, alur data, aturan bisnis (*business logic*), serta kesiapan integrasi **Frontend React Jajanan Kiyaku POS** menuju **Backend PostgreSQL** dan **Dashboard Data Science Streamlit**.
>
> **Status Sumber Kebenaran:** Seluruh penjelasan di bawah ini disusun berdasarkan inspeksi langsung terhadap *source code* aktual di `frontend/` dan skema database di `database/exports/kiyaku_db.sql`. Setiap bagian membedakan secara tegas antara hal yang **sudah diimplementasikan**, **sudah disiapkan tetapi belum dipakai**, **masih simulasi/`localStorage`**, dan **belum diimplementasikan / rekomendasi**.

---

## BAGIAN 1 — PROJECT OVERVIEW & TECH STACK

### 1.1 Gambaran Umum Project
**Jajanan Kiyaku POS** adalah aplikasi web operasional F&B berbasis *Single Page Application* (SPA — aplikasi web yang berjalan di satu halaman HTML dan berpindah tampilan lewat JavaScript tanpa *reload* penuh dari server) untuk mengelola penjualan kasir (*Point of Sale*), perhitungan HPP (*Harga Pokok Penjualan*) berbasis resep & bahan baku, arus kas keuangan, laporan laba rugi, manajemen outlet, serta pintu masuk modul analitik Data Science.

Saat ini, frontend berjalan secara mandiri di sisi browser (*client-side*) menggunakan `localStorage` sebagai penyimpanan sementara dan belum terhubung ke server backend maupun database PostgreSQL.

### 1.2 Tech Stack Aktual Frontend

Berdasarkan `frontend/package.json` dan `frontend/vite.config.ts`:

| Kategori | Teknologi & Versi | Apa Itu & Kegunaannya | Mengapa Relevan untuk Kiyaku | Contoh Implementasi Aktual |
|---|---|---|---|---|
| **Bahasa Pemrograman** | **TypeScript** (`~7.0.2`) | Superset JavaScript dengan sistem tipe statis (*static typing*). | Mencegah kesalahan tipe data pada kalkulasi uang, HPP, dan struktur transaksi sebelum aplikasi dijalankan. | `TransactionRecord`, `AccountBalance` di `frontend/src/data/transactionStore.ts` |
| **Frontend Framework** | **React** (`^19.0.1`) & `react-dom` | Library UI berbasis komponen deklaratif. | Memudahkan pemecahan antarmuka POS yang kompleks (kasir, modal, chart, tabel) menjadi komponen terpisah yang *reusable*. | `AuthenticatedApp` di `frontend/src/App.tsx`, `DashboardPage.tsx` |
| **Build Tool & Dev Server** | **Vite** (`^8.3.0`) + `@vitejs/plugin-react` | Bundler dan dev server modern berbasis ES Modules. | Startup server sangat cepat dan mendukung *Hot Module Replacement* (HMR) saat pengembangan. | `frontend/vite.config.ts`, skrip `npm run dev` (port 3000) & `npm run build` |
| **Styling Framework** | **Tailwind CSS v4** (`@tailwindcss/vite@^4.3.3`) | Framework CSS *utility-first*. | Mempercepat pembuatan desain konsisten (warna ungu `#6C47FF`, radius kartu, responsif mobile–desktop) tanpa file CSS terpisah yang besar. | `frontend/src/index.css` & class utility di seluruh `.tsx` |
| **UI Component Library** | **Custom Components** (tanpa library pihak ketiga seperti MUI/AntD) | Komponen UI dibangun sendiri di internal project. | Kontrol penuh atas desain khas Jajanan Kiyaku dan ukuran bundle lebih ramping. | `Modal.tsx`, `PrimaryButton.tsx`, `CustomDropdown.tsx`, `ConfirmDialog.tsx` di `frontend/src/components/common/` |
| **State Management** | **Observer Store Pattern + React Hooks + Context API** | Store berbasis kelas TS (`Set<listener>`) + `useState`/`useEffect` + `ToastContext`. | Ringan, tidak memerlukan boilerplate Redux, dan mudah dimigrasi ke API *fetcher* di tahap integrasi backend. | `transactionStore.ts` + `useTransactionStore.ts`, `ToastContext.tsx` |
| **Routing** | **React Router DOM** (`^7.2.0`) | Library routing client-side untuk SPA. | Mengatur perpindahan halaman `/dashboard`, `/transaksi`, `/keuangan`, `/laporan`, `/analitik`, `/produk-hpp`, `/kelola-gerai` tanpa reload halaman. | `<BrowserRouter>` & `<Routes>` di `frontend/src/App.tsx` |
| **HTTP Client** | **Axios** (`^1.8.2`) | Library untuk melakukan HTTP request ke REST API. | Menyediakan instance terpusat, timeout, dan *interceptor* untuk token/error saat backend sudah siap. | `apiClient` di `frontend/src/services/api.ts` *(disiapkan, belum dipanggil store)* |
| **Charting Library** | **Recharts** (`^2.15.1`) | Library grafik React berbasis SVG/D3. | Menampilkan tren penjualan & arus kas yang responsif (`ResponsiveContainer`) di Dashboard, Keuangan, dan Laporan. | `SalesChartCard.tsx`, `KeuanganPage.tsx`, `LaporanPage.tsx` |
| **Animasi** | **Framer Motion** (`^12.4.7`) / `motion` (`^12.23.24`) | Library animasi deklaratif React. | Memberikan transisi halus pada drawer navigasi mobile dan elemen interaktif. | `MobileNavigation.tsx` |
| **Icon Library** | **Lucide React** (`^0.546.0`) | Koleksi ikon SVG ringan untuk React. | Ikon konsisten untuk menu, tombol POS, status transaksi, dan navigasi mobile. | `TopNavigation.tsx`, `MobileBottomNav.tsx` |
| **Form & Validation Library** | *Dependency terpasang:* `react-hook-form`, `zod`, `@hookform/resolvers` | Library manajemen form & skema validasi. | Tersedia di `package.json`, namun implementasi aktual form saat ini menggunakan *controlled React state* + helper validasi TS murni. | `validateDiscountAndExtraFee` & `validateAndComputeQrisPayment` di `transactionCalculations.ts` |
| **Testing & Script Runner** | **Node `assert` + `tsx`** (`^4.21.0`) | Eksekutor file TypeScript langsung di Node.js. | Menjalankan skrip uji regresi logika bisnis (*store* & *utility*) tanpa mengotori kode produksi. | Skrip uji di direktori *scratch* (belum masuk test runner permanen di `package.json`) |

### 1.3 Arsitektur Frontend Secara Keseluruhan

1. **Startup Aplikasi:** `frontend/index.html` memuat `<div id="root"></div>` dan mengeksekusi `frontend/src/main.tsx`, yang me-render komponen `<App />`.
2. **Providers & Routing:** `App.tsx` membungkus aplikasi dengan `<ToastProvider>` (notifikasi global) dan `<BrowserRouter>`. Di dalam `AuthenticatedApp`, `useAuthStore()` memeriksa status `isLoggedIn`. Jika `false`, hanya rute `/login` yang aktif; jika `true`, `PageContainer` merender navigasi (`TopNavigation`, `MobileNavigation`, `MobileBottomNav`), `<Routes>`, `FloatingAiAssistant`, dan `NewTransactionModal`.
3. **Halaman → Komponen → Hooks → Store:** Setiap halaman (`pages/*.tsx`) mengambil data reaktif melalui custom hook (`hooks/use*Store.ts`), lalu meneruskannya sebagai *props* ke komponen tampilan dan modal.
4. **Store & Persistensi:** Store (`data/*Store.ts`) adalah *singleton class* yang menyimpan state di memori, membaca/menulis ke `localStorage`, dan memanggil `listeners` setiap kali ada perubahan data sehingga seluruh komponen yang *subscribe* langsung diperbarui (*re-render*).

```mermaid
flowchart TD
    A["index.html -> main.tsx"] --> B["App.tsx (ToastProvider + BrowserRouter)"]
    B --> C{"useAuthStore().isLoggedIn?"}
    C -- "false" --> D["LoginPage (/login)"]
    C -- "true" --> E["PageContainer + Navigation (Top / Mobile / Bottom)"]
    E --> F["Routes: Dashboard, ProdukHpp, Transaksi, Keuangan, Laporan, Analitik, KelolaGerai"]
    F --> G["Custom Hooks (useTransactionStore, useProductStore, useOutletStore, dll)"]
    G <--> H["Singleton Stores (data/*Store.ts) + Business Utilities (utils/*.ts)"]
    H <--> I[("Browser localStorage")]
    J["services/api.ts (Axios apiClient)"] -. "Disiapkan, belum dihubungkan ke Store" .-> G
```

### 1.4 Struktur Folder Project (`frontend/src/`)

| Folder | Tanggung Jawab Utama |
|---|---|
| `pages/` | Halaman tingkat rute utama (`DashboardPage`, `ProdukHppPage`, `TransaksiPage`, `KeuanganPage`, `LaporanPage`, `AnalitikPage`, `KelolaGeraiPage`, `LoginPage`). |
| `components/common/` | Komponen UI generik yang dipakai ulang (`Modal`, `PrimaryButton`, `CustomDropdown`, `ConfirmDialog`, `Toast`, `FeedbackStates`, `PageContainer`). |
| `components/navigation/` | Navigasi desktop (`TopNavigation`), drawer mobile (`MobileNavigation`), dan navigasi bawah mobile (`MobileBottomNav`). |
| `components/dashboard/` | Kartu KPI, grafik penjualan, daftar pesanan terkini, header filter, dan kartu AI insights khusus Dashboard. |
| `components/produk-hpp/` | Kartu produk, form produk/resep, manajemen bahan baku, riwayat harga bahan, dan modal hapus produk. |
| `components/modals/` | Modal lintas modul (`NewTransactionModal`, `ReceiptDetailModal`, `NewExpenseModal`, `ExpenseDetailModal`, `AccountDetailModal`, `ExportReportModal`, `OutletFormModal`, `ProfileModal`, `SettingsModal`, dll.). |
| `data/` | Store *singleton* berbasis `localStorage` dan *bridge* state (`transactionStore`, `productStore`, `ingredientStore`, `outletStore`, `authStore`, `profileStore`, `aiRecommendationBridge`). |
| `hooks/` | Custom React hooks pembungkus store (`useTransactionStore`, `useProductStore`, `useIngredientStore`, `useOutletStore`, `useProfileStore`, `useAuthStore`, `useProductCategories`). |
| `utils/` | Fungsi murni (*pure functions*) untuk kalkulasi finansial, HPP, konversi satuan, interval tanggal, dan metrik operasional (`operationalMetrics`, `transactionCalculations`, `priceCalculator`, `unitConverter`, `calculations`). |
| `contexts/` | React Context global (`ToastContext`). |
| `services/` | Konfigurasi HTTP client Axios dan kerangka service API (`api.ts`). |
| `types/` | Definisi tipe TypeScript bersama (`dashboard.ts`). |

**Ringkasan Bagian 1:** Frontend Jajanan Kiyaku dibangun menggunakan stack modern (React 19, Vite 8, TypeScript, Tailwind v4, Recharts, Axios) dengan arsitektur *Store Observer + Custom Hooks* yang bersih dan modular, sehingga siap dihubungkan ke API backend tanpa perlu menulis ulang komponen UI.

---

## BAGIAN 2 — PENJELASAN SETIAP MODUL DAN KOMPONEN

### 1. Modul Dashboard (`/dashboard`)
- **A. Tujuan Modul:** Pusat pemantauan operasional harian secara *real-time* (penjualan, jumlah pesanan, pengeluaran aktif, kas masuk bersih, pesanan terbaru, dan produk terlaris).
- **B. Komponen Penyusun:** `DashboardPage.tsx` (orkestrator halaman), `HeaderBar.tsx` (filter periode), `MetricCards.tsx` (kartu KPI), `SalesChartCard.tsx` (grafik Recharts), `TransactionsSummaryCard.tsx` (5 pesanan terbaru & top 3 produk), `AiInsightsCard.tsx` (kartu masuk ke Asisten Usaha), `operationalMetrics.ts` (kalkulasi metrik & grafik), `FinanceControlBar.tsx` (`computeDashboardPeriodRange`).
- **C. Alur Kerja:** Pengguna membuka `/dashboard` → memilih outlet di `TopNavigation` & periode di `HeaderBar` → `DashboardPage` memanggil `computeOperationalSummary`, `buildOperationalSalesChart`, dan `computeBestSellingProducts` → hasil ditampilkan ke kartu & grafik.
- **D. Data yang Digunakan:** Membaca `transactions` & `expenses` dari `useTransactionStore()`, daftar produk dari `useProductStore()`, serta filter outlet dari `useOutletStore()`. Tidak mengubah data; hanya agregasi baca.
- **E. Business Logic:** Hanya transaksi `selesai`/`lunas` (`isCompletedTransaction`) yang masuk omzet; transaksi `draft`/`menunggu_pembayaran`/`diproses`/`dibatalkan`/`refund` dipisahkan; pengeluaran `Draft`/`Dibatalkan` dikecualikan; pengeluaran `Semua Outlet` hanya masuk jika filter `Semua Outlet` aktif (`isOutletMatch`).
- **F. Kondisi Implementasi:** **Sudah berjalan** (berbasis data lokal `localStorage`).
- **G. Potensi Pertanyaan Advisor:**
  1. *Mengapa Dashboard memisahkan Penjualan Produk dan Ongkir?* Agar ongkir WhatsApp (`extraFee`) tidak menaikkan metrik performa penjualan produk secara semu.
  2. *Bagaimana mencegah transaksi pada jam 06:00 atau 23:59 terhitung ganda atau hilang di grafik?* Dengan interval setengah terbuka `[start, endExclusive)` via `isWithinHalfOpenInterval()`.
  3. *Apakah `AiInsightsCard` membaca database analitik?* Belum; kartu ini berfungsi sebagai pintu masuk ke `FloatingAiAssistant` dengan *prompt* awal (`pendingAiPrompt`).

### 2. Modul Produk & HPP (`/produk-hpp`)
- **A. Tujuan Modul:** Mengelola katalog menu, bahan baku (*ingredients*), resep produksi, kalkulasi HPP otomatis per porsi, serta simulasi margin dan rekomendasi harga jual.
- **B. Komponen Penyusun:** `ProdukHppPage.tsx`, `ProductCard.tsx`, `ProductFormModal.tsx`, `ProductDetailModal.tsx`, `ProductDeleteModal.tsx`, `IngredientManagerSection.tsx`, `IngredientFormModal.tsx`, `IngredientPriceUpdateModal.tsx`, `IngredientPriceHistoryModal.tsx`; store `productStore.ts`, `ingredientStore.ts`, `productCategoryStore.ts`; utility `priceCalculator.ts`, `unitConverter.ts`, `calculations.ts`.
- **C. Alur Kerja:** Pengguna mengelola bahan baku (harga beli & satuan) → membuat/mengedit produk dengan memilih bahan resep + biaya kemasan + biaya operasional → `priceCalculator` mengonversi satuan & menghitung HPP otomatis → pengguna menetapkan harga offline & online → produk tersimpan dan siap dipilih di POS.
- **D. Data yang Digunakan:** Disimpan di `localStorage` melalui `productStore` dan `ingredientStore`. Data produk dikonsumsi oleh `NewTransactionModal` (POS) dan `DashboardPage`. Penghapusan produk yang sudah memiliki riwayat transaksi diblokir oleh validasi proteksi hapus dan diarahkan ke opsi nonaktifkan (`isActive: false`) agar snapshot transaksi historis tidak rusak.
- **E. Business Logic:** Konversi satuan (`gram ↔ kg`, `ml ↔ liter`, `pcs`), perhitungan `hppPerUnit = bahan + kemasan + operasional`, serta perhitungan margin kotor `(harga - HPP) / harga`.
- **F. Kondisi Implementasi:** **Sudah berjalan** (berbasis `localStorage`), dengan catatan manajemen kategori CRUD terpusat masih parsial.
- **G. Potensi Pertanyaan Advisor:**
  1. *Apa yang terjadi pada transaksi lama jika harga bahan baku atau harga jual produk berubah?* Transaksi lama tetap aman karena POS menyimpan snapshot `unitPrice`, `unitHpp`, dan `productName` pada setiap `TransactionItem`.
  2. *Bagaimana jika produk yang sudah pernah terjual ingin dihapus?* Store menolak `deleteProduct()` jika ada riwayat transaksi, dan menyediakan status nonaktif agar produk hilang dari menu POS baru tanpa merusak laporan historis.
  3. *Bagaimana AI Assistant terhubung ke modul ini?* Melalui `aiRecommendationBridge.ts`, yang mengirim draft produk rekomendasi untuk langsung mengisi `ProductFormModal`.

### 3. Modul Transaksi / POS (`/transaksi`)
- **A. Tujuan Modul:** Mencatat pesanan pelanggan (kasir POS), mengelola status pesanan (draft, proses, selesai, batal, refund), memproses pembayaran, dan menerbitkan nota digital/WhatsApp.
- **B. Komponen Penyusun:** `TransaksiPage.tsx`, `NewTransactionModal.tsx`, `ReceiptDetailModal.tsx`, `transactionStore.ts`, `useTransactionStore.ts`, `transactionCalculations.ts`.
- **C. Alur Kerja:** Pengguna klik *Transaksi Baru* → pilih outlet & kanal (`Offline Store` atau `Online Store` seperti `WhatsApp`, `GoFood`, dll.) → pilih produk & topping → isi diskon dan ongkir (khusus WhatsApp) → pilih metode pembayaran (`Tunai`, `QRIS` + `Biaya Admin QRIS`, atau `Transfer`) → simpan sebagai `draft`, `menunggu_pembayaran`, `diproses`, atau `selesai` → jika `selesai`/`lunas`, `transactionStore` otomatis mencatat mutasi saldo akun.
- **D. Data yang Digunakan:** Disimpan di `localStorage` (`kiyaku_transactions_v1`, `kiyaku_drafts_v1`, `kiyaku_accounts_v1`, `kiyaku_mutations_v1`). Dibaca oleh `DashboardPage`, `KeuanganPage`, `LaporanPage`, `ExportReportModal`, dan `AccountDetailModal`.
- **E. Business Logic:** Validasi transisi status (`ALLOWED_STATUS_TRANSITIONS`), proteksi idempoten agar pembayaran & refund tidak pernah mencatat mutasi ganda, pemisahan `cancelTransaction()` vs `refundTransaction()`, dan perhitungan QRIS `qrisNet = qrisGross - qrisAdminFee`.
- **F. Kondisi Implementasi:** **Sudah berjalan** (berbasis `localStorage`; cetak nota `window.print()` belum diverifikasi hasil cetaknya di browser).
- **G. Potensi Pertanyaan Advisor:**
  1. *Apa perbedaan `dibatalkan` dan `refund`?* `dibatalkan` digunakan untuk pesanan yang dibatalkan sebelum/saat proses (jika sudah terlanjur lunas, reversal sebesar dana bersih masuk `qrisNet`), sedangkan `refund` khusus transaksi selesai berbayar dengan alasan & timestamp wajib, mengembalikan dana penuh pelanggan via metode pembayaran asal.
  2. *Mengapa biaya admin QRIS dicatat terpisah?* Karena pelanggan membayar penuh (`qrisGross`), tetapi saldo QRIS bisnis hanya bertambah `qrisNet = qrisGross - qrisAdminFee`.
  3. *Bagaimana jika kasir menekan tombol konfirmasi bayar atau refund dua kali?* Guard lifecycle dan flag/cek mutasi pada `transactionStore` menolak pemanggilan kedua sehingga tidak terjadi *double mutation*.

### 4. Modul Keuangan (`/keuangan`)
- **A. Tujuan Modul:** Memantau saldo setiap akun (`Kas Tunai`, `Saldo QRIS`, `Rekening Bank`), mencatat dan membatalkan pengeluaran operasional, serta menampilkan grafik arus kas dan mutasi ledger.
- **B. Komponen Penyusun:** `KeuanganPage.tsx`, `NewExpenseModal.tsx`, `ExpenseDetailModal.tsx`, `AccountDetailModal.tsx`, `FinanceControlBar.tsx`, `transactionStore.ts`.
- **C. Alur Kerja:** Pengguna melihat 4 kartu ringkasan (Total Saldo, Pendapatan, Pengeluaran, Laba Bersih) → mencatat pengeluaran baru via `NewExpenseModal` (memilih akun sumber dana, kategori, outlet) → `transactionStore.addExpense` mengurangi saldo akun terkait dan mencatat mutasi → grafik arus kas menampilkan pemasukan bersih (`getTransactionCashInflow`) vs pengeluaran aktif.
- **D. Data yang Digunakan:** Membaca dan menulis ke `transactionStore` (`accounts`, `mutations`, `expenses`, `transactions`) di `localStorage`.
- **E. Business Logic:** Pencegahan *double counting* HPP (`totalNonHppExpense` mengecualikan kategori `Bahan Baku` & `Kemasan` saat menghitung `netProfit`, karena HPP sudah memotong `productSales`), pemisahan `totalGrossProfit = totalProductSales - totalHpp`, dan `netProfit = totalGrossProfit + totalExtraFees - totalNonHppExpense`.
- **F. Kondisi Implementasi:** **Sudah berjalan** (`localStorage`), catatan: belum tersedia fitur edit pengeluaran (hanya catat baru & batalkan/reversal).
- **G. Potensi Pertanyaan Advisor:**
  1. *Mengapa pembelian Bahan Baku dan Kemasan tidak ikut dikurangkan di `netProfit`?* Karena biaya bahan dan kemasan sudah diperhitungkan dalam `totalHpp` per produk yang terjual; mengurangkannya lagi sebagai beban operasional akan menyebabkan pemotongan ganda (*double counting*).
  2. *Bagaimana jika pengeluaran dicatat dengan outlet `Semua Outlet`?* Kebijakan sistem menetapkan pengeluaran `Semua Outlet` hanya muncul saat filter global `Semua Outlet` dipilih, tidak dialokasikan ke cabang spesifik.
  3. *Apakah grafik Keuangan menampilkan omzet kotor atau uang masuk bersih?* Uang masuk bersih (`getTransactionCashInflow()`), sehingga transaksi QRIS masuk sebesar `qrisNet` dan transaksi `qrisNet = 0` tidak fallback ke `totalAmount`.

### 5. Modul Laporan (`/laporan`)
- **A. Tujuan Modul:** Menyajikan rekapitulasi performa penjualan produk, kanal penjualan, laporan laba rugi periodik, serta ekspor laporan ke CSV dan HTML print-ready (PDF).
- **B. Komponen Penyusun:** `LaporanPage.tsx`, `ExportReportModal.tsx`, `FinanceControlBar.tsx`, `operationalMetrics.ts`.
- **C. Alur Kerja:** Pengguna memilih periode & outlet → `LaporanPage` menghitung ringkasan penjualan (dikelompokkan berdasarkan `productId || productName`), ringkasan keuangan, dan grafik → pengguna klik *Ekspor Laporan* → `ExportReportModal` menyusun CSV UTF-8 BOM atau halaman HTML cetak PDF.
- **D. Data yang Digunakan:** Membaca `transactions` & `expenses` dari `useTransactionStore()` dan outlet aktif dari `useOutletStore()`.
- **E. Business Logic:** Pengelompokan produk berbasis `productId` agar produk yang berganti nama tetap tergabung dan produk berbeda bernama sama tetap terpisah; pemisahan `Penjualan Produk`, `Pendapatan Ongkir WhatsApp`, `Laba Kotor Produk`, dan `Laba Setelah Biaya Operasional`.
- **F. Kondisi Implementasi:** **Sudah berjalan** (`localStorage`; ekspor PDF berbasis HTML print tab baru).
- **G. Potensi Pertanyaan Advisor:**
  1. *Mengapa `LaporanPage` mengelompokkan produk dengan `productId` bukan `productName`?* Agar integritas historis terjaga saat nama menu diubah dan tidak terjadi penggabungan keliru antar-produk bernama mirip.
  2. *Bagaimana konsistensi angka antara Dashboard, Keuangan, Laporan, dan Export?* Keempatnya memakai definisi status selesai (`isCompletedTransaction`), filter pengeluaran aktif (`isActiveExpense`), matcher outlet (`isOutletMatch`), dan pemisahan `extraFee` yang sama.

### 6. Modul Analitik (`/analitik`)
- **A. Tujuan Modul:** Pintu masuk visualisasi Data Science lanjutan (Python & Streamlit) sebagai pelengkap Dashboard operasional.
- **B. Komponen Penyusun:** `AnalitikPage.tsx` (rute `/analitik`), terhubung dari `TopNavigation.tsx`, `MobileNavigation.tsx`, dan `MobileBottomNav.tsx`.
- **C. Alur Kerja:** `AnalitikPage` membaca `import.meta.env?.VITE_ANALYTICS_DASHBOARD_URL` → memvalidasi protokol (`https:` atau `http://localhost`/`127.0.0.1`) → jika kosong, menampilkan status `Menunggu Integrasi` dan area tunggu ringkas; jika terisi dan valid, melakukan probe `HEAD` dan merender `<iframe>` lebar penuh dengan status `Menghubungkan`, `Terhubung`, `HTTP <kode>`, atau `Gagal Terhubung`.
- **D. Data yang Digunakan:** Hanya membaca environment variable `VITE_ANALYTICS_DASHBOARD_URL`. Belum ada pertukaran data dengan `transactionStore` maupun backend.
- **E. Business Logic:** Validasi keamanan URL iframe (menolak `javascript:`, `http:` non-lokal, dan format rusak) serta pelaporan status endpoint jujur (tanpa kode HTTP buatan).
- **F. Kondisi Implementasi:** **Parsial / Siap Integrasi** — Halaman React, navigasi, dan iframe container sudah siap, namun URL & server Streamlit **belum tersedia**.
- **G. Potensi Pertanyaan Advisor:**
  1. *Apakah jika URL Streamlit diisi, data transaksi POS langsung muncul di Streamlit?* Belum, karena POS masih memakai `localStorage` di browser pengguna, sedangkan Streamlit berjalan di sisi server Python sehingga membutuhkan backend & PostgreSQL bersama.
  2. *Bagaimana jika browser memblokir pembacaan HTTP status iframe lintas origin (CORS)?* `AnalitikPage` tidak mengarang kode error; jika `fetch HEAD` diblokir CORS, status akhir mengikuti event `onLoad`/`onError` elemen `<iframe>`.

### 7. Modul AI Assistant (`FloatingAiAssistant`)
- **A. Tujuan Modul:** Asisten interaktif untuk membantu pengguna mensimulasikan HPP dan rekomendasi harga jual menu baru, lalu menerapkannya ke form Produk & HPP.
- **B. Komponen Penyusun:** `FloatingAiAssistant.tsx`, `AiInsightsCard.tsx`, `aiRecommendationBridge.ts`.
- **C. Alur Kerja:** Pengguna klik tombol/rekomendasi di `AiInsightsCard` atau ikon chat mengambang → mengirim pertanyaan → `FloatingAiAssistant` memproses keyword (`dimsum`, `udang`, `takoyaki`, `matcha`, `cireng`, atau query analitik) → menampilkan kartu rekomendasi HPP → jika pengguna klik terapkan, `aiRecommendationBridge` menyimpan draft dan menavigasi ke `/produk-hpp` untuk membuka `ProductFormModal`.
- **D. Data yang Digunakan:** `MOCK_RECOMMENDATIONS` lokal di `FloatingAiAssistant.tsx`, nama user dari `useProfileStore()`. Tidak membaca data transaksi aktual untuk analitik (secara eksplisit menolak query omzet/penjualan dengan pesan arahkan ke Dashboard/Laporan).
- **E. Business Logic:** Trigger keyword memisahkan query HPP (menghasilkan simulasi) dan query analitik operasional (menolak secara jujur agar tidak menghasilkan angka palsu).
- **F. Kondisi Implementasi:** **Simulasi** — UI dan bridge ke form Produk & HPP berjalan, tetapi respons AI belum terhubung ke Gemini API / LLM backend.
- **G. Potensi Pertanyaan Advisor:**
  1. *Apakah AI Assistant sudah memanggil Gemini API (`@google/genai`)?* Belum. Meskipun `@google/genai` terpasang di `package.json`, `FloatingAiAssistant.tsx` masih memakai `MOCK_RECOMMENDATIONS` lokal.
  2. *Mengapa pertanyaan tentang omzet atau produk terlaris tidak dijawab oleh AI?* Sebagai pengaman agar asisten tidak mengarang angka bisnis palsu sebelum terhubung ke mesin analitik/database backend.

### 8. Modul Settings & Outlet (`/kelola-gerai`, `ProfileModal`, `SettingsModal`)
- **A. Tujuan Modul:** Mengelola cabang/outlet operasional, profil pengguna, dan preferensi aplikasi kasir.
- **B. Komponen Penyusun:** `KelolaGeraiPage.tsx`, `OutletFormModal.tsx`, `OutletDetailModal.tsx`, `outletStore.ts`, `useOutletStore.ts`; `ProfileModal.tsx`, `profileStore.ts`, `useProfileStore.ts`, `imageCompressor.ts`; `SettingsModal.tsx`.
- **C. Alur Kerja:** Outlet dikelola lewat halaman `/kelola-gerai` (tambah, edit, aktivasi/nonaktif, proteksi hapus jika ada transaksi/pengeluaran) dan dipilih secara global di dropdown `TopNavigation` / `MobileNavigation`. Profil & Pengaturan dibuka sebagai modal dari menu header/drawer.
- **D. Data yang Digunakan:** `kiyaku_outlets_v1` (`outletStore`), `kiyaku_user_profile` (`profileStore`), `kiyaku_settings_v1` (`SettingsModal`), seluruhnya di `localStorage`.
- **E. Business Logic:** Isolasi outlet ketat (`isOutletMatch`) untuk mencegah kebocoran pencocokan nama cabang (*substring leakage*), serta pemisahan outlet `Semua Outlet` pada pengeluaran.
- **F. Kondisi Implementasi:** Outlet **sudah berjalan** (`localStorage`); Profil & Settings **parsial** (berbentuk modal, bukan halaman rute tersendiri, dan toggle `autoPrint`/`soundAlert` belum terhubung ke aksi cetak/suara otomatis).
- **G. Potensi Pertanyaan Advisor:**
  1. *Bagaimana profil foto disimpan tanpa backend storage?* `imageCompressor.ts` mengecilkan gambar menjadi Data URL Base64 ukuran maksimal 256×256 dan menyimpannya di `localStorage`.
  2. *Apakah flag `autoPrint` dan `soundAlert` di Settings sudah langsung berfungsi di POS?* Belum; saat ini baru tersimpan ke `kiyaku_settings_v1` di `localStorage`.

### 9. Modul Authentication (`/login`)
- **A. Tujuan Modul:** Mengelola gerbang masuk aplikasi dan status sesi pengguna.
- **B. Komponen Penyusun:** `LoginPage.tsx`, `LogoutConfirmModal.tsx`, `PasswordRecoveryFlow.tsx`, `authStore.ts`, `useAuthStore.ts`.
- **C. Alur Kerja:** `AuthenticatedApp` di `App.tsx` memeriksa `isLoggedIn`. Jika `false`, pengguna diarahkan ke `/login`. Saat login berhasil, `authStore.login(email)` menyimpan `{ isLoggedIn: true, email, loggedInAt }` ke `localStorage` dan membuka akses seluruh rute.
- **D. Data yang Digunakan:** `kiyaku_auth_session` di `localStorage`. Jika kunci tersebut belum ada di `localStorage`, `authStore.load()` mengembalikan default `{ isLoggedIn: true }` agar demo langsung terbuka.
- **E. Business Logic:** Simulasi sesi lokal tanpa verifikasi password server, tanpa JWT, dan tanpa pembatasan role/outlet.
- **F. Kondisi Implementasi:** **Simulasi** — Hanya menjaga flag `isLoggedIn` di `localStorage`.
- **G. Potensi Pertanyaan Advisor:**
  1. *Apakah aplikasi sudah punya proteksi login yang aman?* Belum. Sistem saat ini hanya simulasi UI di `localStorage` dan harus diganti autentikasi JWT/session backend sebelum rilis produksi.
  2. *Bagaimana saat user logout, apakah data transaksi hilang?* Tidak; `authStore.logout()` hanya mengubah `kiyaku_auth_session` menjadi `{ isLoggedIn: false }`.

---

## BAGIAN 3 — DATA FLOW & STATE MANAGEMENT

### 3.1 Arsitektur State Management Aktual

Frontend Jajanan Kiyaku menggunakan kombinasi 4 lapisan state:
1. **Singleton Observer Stores (`frontend/src/data/*Store.ts`):** Menyimpan array/objek utama (`transactions`, `accounts`, `mutations`, `expenses`, `products`, `ingredients`, `outlets`, `profile`, `auth`), menyinkronkannya ke `localStorage`, dan menyiarkan perubahan ke listener (`subscribe`/`notify`).
2. **Custom Hooks (`frontend/src/hooks/use*Store.ts`):** Menjembatani store ke komponen React melalui `useState` + `useEffect` agar setiap komponen yang memakai hook tersebut otomatis *re-render* saat store berubah.
3. **Context API (`ToastContext.tsx`) & Bridge (`aiRecommendationBridge.ts`):** Menyediakan notifikasi global (`showToast`) dan transfer draft rekomendasi HPP lintas rute.
4. **Derived State & Utilities (`useMemo` + `utils/*.ts`):** Metrik Dashboard, filter periode, grafik arus kas, dan laporan tidak disimpan sebagai data mentah baru, melainkan dihitung dinamis dari store menggunakan fungsi murni (`operationalMetrics.ts`, `transactionCalculations.ts`, `priceCalculator.ts`).

### 3.2 Jawaban Alur Data Lintas Modul

1. **Produk → Transaksi:** `productStore` menyimpan katalog & HPP per unit. Saat kasir membuka `NewTransactionModal`, produk aktif (`isActive !== false`) diambil lewat `useProductStore()`. Ketika transaksi dibuat, POS menyalin snapshot `productId`, `productName`, `unitPrice`, `unitHpp`, dan `subtotalHpp` ke `TransactionItem`.
2. **Transaksi → Dashboard:** Setiap `createTransaction()`, `updateTransactionStatus()`, `cancelTransaction()`, atau `refundTransaction()` di `transactionStore` memicu `notify()`, sehingga `useTransactionStore()` di `DashboardPage` langsung menghitung ulang `computeOperationalSummary()` dan `buildOperationalSalesChart()`.
3. **Transaksi → Keuangan & Laporan:** `KeuanganPage` & `LaporanPage` membaca array `transactions`, `expenses`, dan `accounts` dari `useTransactionStore()` yang sama. Grafik Keuangan memakai `getTransactionCashInflow()`, sedangkan Laporan memakai `totalProductSales` + `totalExtraFees` dan `productSalesReport`.
4. **HPP → Perhitungan Keuntungan:** `totalHpp` pada setiap transaksi merupakan penjumlahan snapshot `subtotalHpp` item saat transaksi terjadi. `totalGrossProfit = totalProductSales - totalHpp` (tidak mencakup `extraFee`).
5. **Refund → Saldo Akun:** `refundTransaction(txId, reason)` memvalidasi transaksi selesai & berbayar, membalik saldo penuh (`totalAmount`) pada akun asal pembayaran (`kas_tunai`, `saldo_qris`, atau `rekening_bank`), mencatat `LedgerMutation` bertipe keluar (`refund`) beserta `balanceAfter` terbaru, lalu mengubah status transaksi menjadi `refund`.
6. **Outlet → Filter & Tampilan:** `useOutletStore()` menyimpan `activeOutletId` & `activeOutletName`. Seluruh halaman analitik & laporan menyaring transaksi/pengeluaran memakai `isOutletMatch(record.outlet, activeOutletName)`.
7. **Potensi Data Tidak Sinkron Antar-Store:**
   - **Saat ini (Single Tab):** Minim risiko inkonsistensi karena seluruh halaman membaca dari singleton store yang sama di memori.
   - **Risiko:** Jika pengguna membuka 2 tab browser bersamaan, `localStorage` tidak memiliki listener event `window.addEventListener('storage', ...)` di store sehingga perubahan di Tab A tidak otomatis memicu *re-render* Tab B sampai halaman di-refresh. Selain itu, saat beralih ke REST API, *in-memory singleton* harus diperbarui via fetch/refetch agar tidak menyimpan *stale cache*.
8. **Persistensi Saat Refresh:** Setiap mutasi di store langsung memanggil `localStorage.setItem(...)`. Saat browser di-refresh, konstruktor store memanggil `loadFromStorage()` untuk memulihkan seluruh data.

```mermaid
flowchart LR
    P["productStore / ingredientStore"] -- "Snapshot harga & HPP" --> POS["NewTransactionModal / POS"]
    O["outletStore (Filter Outlet)"] --> POS
    O --> D["DashboardPage"]
    O --> K["KeuanganPage"]
    O --> L["LaporanPage"]
    POS -- "createTransaction / updateStatus / refund" --> TS["transactionStore (Source of Truth Lokal)"]
    EXP["NewExpenseModal / ExpenseDetailModal"] -- "addExpense / cancelExpense" --> TS
    TS -- "transactions, accounts, mutations, expenses" --> D
    TS --> K
    TS --> L
    L --> EX["ExportReportModal (CSV / Print PDF)"]
    TS <--> LS[("localStorage")]
```

**Klasifikasi Data Saat Ini:**
- **Source of Truth Lokal:** `transactionStore`, `productStore`, `ingredientStore`, `outletStore`, `profileStore`, `authStore` (tersimpan permanen di `localStorage` browser).
- **Data Hasil Perhitungan (*Derived State*):** `grossSales`, `productSales`, `extraFees`, `netCashInflow`, `totalGrossProfit`, `netProfit`, `chartData`, `productSalesReport`.
- **Data yang Hanya Ditampilkan:** Ringkasan metrik UI, badge status, dan halaman `AnalitikPage` (empty state / iframe).

**Ringkasan Bagian 3:** Seluruh modul berbagi *source of truth* yang terpusat di singleton stores (`localStorage`) dan memakai utility perhitungan yang sama, sehingga konsistensi angka antarhalaman terjaga sebelum migrasi ke backend.

---

## BAGIAN 4 — API, ENDPOINT, DAN BACKEND READINESS

### 4.1 Audit `services/api.ts` dan Kesiapan HTTP Client

Berdasarkan inspeksi [api.ts](../frontend/src/services/api.ts):
1. **Sudah berkomunikasi dengan backend?** **Belum.** Seluruh store dan halaman masih membaca/menulis ke `localStorage`.
2. **Apakah Axios sudah digunakan atau baru dikonfigurasi?** **Baru dikonfigurasi.** `apiClient = axios.create({ baseURL: API_BASE_URL, timeout: 8000, headers: ... })` dengan *response interceptor* sudah tersedia, namun **tidak ada satu pun store atau halaman yang meng-import `services/api.ts`**.
3. **Service yang tersedia tapi belum dipakai:** `dashboardService` (`getSalesChartData`, `getRecentTransactions`, `getOutlets`, `getAiInsights`) dan `productHppService` (`getProducts`, `getIngredients`, `syncPriceToPos`). Semua method tersebut saat ini membungkus blok `try/catch` yang langsung *fallback* ke `wrapMock(...)` (`mockData.ts` / `productHppData.ts`) ketika request gagal.
4. **Endpoint aktual yang dapat dipanggil:** **Belum ada**, karena server backend belum tersedia di repository ini (`API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || import.meta.env?.VITE_API_URL || '/api/v1'`). Satu-satunya pemanggilan `fetch()` aktif di luar Axios hanyalah probe `HEAD` pada `AnalitikPage.tsx` untuk mengecek URL Streamlit jika dikonfigurasi.
5. **Penanganan Loading, Success, Error:** Komponen UI generik (`LoadingState`, `ErrorState`, `EmptyState` di `FeedbackStates.tsx`, dan `ToastContext`) **sudah disiapkan**, tetapi belum disambungkan ke alur pemanggilan API asinkron di store/halaman.
6. **Struktur Respons API yang Diharapkan:** Wrapper standar seperti `{ data: T, status: 'success' | 'error', message?: string }` (dan metadata paginasi/summary bila relevan), dengan interceptor untuk menyisipkan `Authorization: Bearer <token>` dan menangani status `401 Unauthorized` / `403 Forbidden`.
7. **Persiapan Sebelum Integrasi Backend:** Mengonfigurasi `VITE_API_BASE_URL` di `.env.example`, menambahkan request interceptor JWT pada `apiClient`, memindahkan operasi sinkron `localStorage` di store menjadi service calls asinkron dengan loading/error state, serta menyamakan skema payload DTO frontend dengan PostgreSQL.

### 4.2 Tabel API Readiness Aktual

| Modul | Service Tersedia di `api.ts` | Endpoint Aktual | Sudah Dipanggil? | Sumber Data Saat Ini | Status |
|---|---|---|---|---|---|
| **Dashboard** | `dashboardService` | Tidak ada (backend belum ada) | **Belum** | `transactionStore` (`localStorage`) | Siap secara UI, belum terhubung API |
| **Produk & HPP** | `productHppService` | Tidak ada | **Belum** | `productStore` & `ingredientStore` (`localStorage`) | Service kerangka ada, belum dipakai |
| **Transaksi / POS** | Tidak ada | Tidak ada | **Belum** | `transactionStore` (`localStorage`) | Belum ada service API |
| **Keuangan & Akun** | Tidak ada | Tidak ada | **Belum** | `transactionStore` (`localStorage`) | Belum ada service API |
| **Laporan & Export** | Tidak ada | Tidak ada | **Belum** | `transactionStore` (`localStorage`) | Belum ada service API |
| **Outlet** | `dashboardService.getOutlets` | Tidak ada | **Belum** | `outletStore` (`localStorage`) | Service kerangka ada, belum dipakai |
| **Auth & Profil** | Tidak ada | Tidak ada | **Belum** | `authStore` & `profileStore` (`localStorage`) | Simulasi lokal |
| **AI Assistant** | Tidak ada | Tidak ada | **Belum** | `MOCK_RECOMMENDATIONS` lokal | Simulasi lokal |
| **Analitik (Streamlit)** | Probe `fetch HEAD` di `AnalitikPage` | Mengacu `VITE_ANALYTICS_DASHBOARD_URL` | Ya (jika env diisi) | Belum terhubung (empty state) | Menunggu deployment Streamlit |

### 4.3 REKOMENDASI KONTRAK API UNTUK BACKEND

> **Catatan:** Seluruh endpoint berikut adalah **REKOMENDASI** rancangan untuk tahap integrasi backend (bukan endpoint yang sudah aktif saat ini).

| Kelompok | Method | Path Rekomendasi | Tujuan | Body / Query Utama | Respons Diharapkan | Role Diizinkan | Outlet-Based Access Control |
|---|---|---|---|---|---|---|---|
| **Authentication** | `POST` | `/api/v1/auth/login` | Login user & terbitkan JWT | `{ email, password }` | `{ accessToken, refreshToken?, user: { id, name, role, outletIds } }` | Public | Tidak |
| **Authentication** | `POST` | `/api/v1/auth/refresh` | Perbarui access token | `{ refreshToken }` | `{ accessToken }` | Authenticated | Tidak |
| **Authentication** | `POST` | `/api/v1/auth/logout` | Cabut sesi / refresh token | `{ refreshToken? }` | `{ status: 'success' }` | Authenticated | Tidak |
| **Users & Roles** | `GET` | `/api/v1/users/me` | Ambil profil & hak akses user aktif | — | `{ id, name, email, phone, role, outlets }` | Super Admin, Admin | Ya (sesuai assignment) |
| **Users & Roles** | `PATCH` | `/api/v1/users/me` | Update profil & foto | `{ name, phone, city, avatarUrl, compactMode }` | `{ user }` | Super Admin, Admin | Tidak |
| **Users & Roles** | `GET/POST` | `/api/v1/users` | Kelola akun admin & role | `{ name, email, roleId, outletIds }` | `{ data: User[] }` | Super Admin | Tidak |
| **Outlets** | `GET` | `/api/v1/outlets` | Daftar outlet sesuai hak akses user | `?isActive=true` | `{ data: Outlet[] }` | Super Admin, Admin | Ya (Admin hanya outletnya) |
| **Outlets** | `POST/PATCH` | `/api/v1/outlets` / `/:id` | Tambah, edit, aktivasi/nonaktif outlet | `{ name, address, phone, isActive }` | `{ data: Outlet }` | Super Admin | Tidak |
| **Categories** | `GET/POST/PATCH` | `/api/v1/categories` | Kelola kategori produk | `{ name }` | `{ data: Category[] }` | Super Admin, Admin (GET) | Tidak |
| **Ingredients** | `GET/POST/PATCH` | `/api/v1/ingredients` / `/:id` | Kelola bahan baku & riwayat harga beli | `{ name, unit, purchasePrice, ... }` | `{ data: Ingredient[] }` | Super Admin, Admin (GET) | Tidak |
| **Products & HPP** | `GET/POST/PATCH/DELETE` | `/api/v1/products` / `/:id` | CRUD produk & komposisi resep/HPP | `{ name, categoryId, recipes[], prices[] }` | `{ data: Product }` | Super Admin, Admin (GET/POS) | Opsional via `outlet_products` |
| **Recipes & HPP** | `PUT` | `/api/v1/products/:id/recipe` | Simpan resep bahan & hitung HPP server | `{ items: [{ ingredientId, qty, unit }], packagingCost, operationalCost }` | `{ hppPerUnit, grossMargin }` | Super Admin | Tidak |
| **Transactions** | `GET/POST` | `/api/v1/transactions` | List & buat transaksi POS (atomik) | Query: `?outletId&start&end&status` / Body: `{ outletId, channelId, items[], discount, extraFee, status }` | `{ data: Transaction }` | Super Admin, Admin | **Wajib** |
| **Transactions** | `PATCH` | `/api/v1/transactions/:id/status` | Validasi transisi status (`diproses`/`selesai`/`dibatalkan`) | `{ status, reason?, payment? }` | `{ data: Transaction }` | Super Admin, Admin | **Wajib** |
| **Payments** | `POST` | `/api/v1/transactions/:id/payments` | Catat pembayaran Tunai/QRIS/Transfer | `{ method, accountId, qrisGross, qrisAdminFee, qrisNet }` | `{ payment, accountTransaction }` | Super Admin, Admin | **Wajib** |
| **Refunds** | `POST` | `/api/v1/transactions/:id/refund` | Refund penuh ke metode & akun asal | `{ reason }` | `{ transaction, accountTransaction }` | Super Admin, Admin (sesuai izin) | **Wajib** |
| **Finance & Accounts** | `GET` | `/api/v1/accounts` & `/accounts/:id/mutations` | Saldo akun & riwayat mutasi ledger | `?start&end&accountId` | `{ accounts, mutations }` | Super Admin (pusat), Admin (terbatas) | **Wajib** (keuangan pusat khusus Super Admin) |
| **Finance & Accounts** | `POST` | `/api/v1/accounts/transfers` | Transfer antar-akun atomik | `{ fromAccountId, toAccountId, amount, note }` | `{ outMutation, inMutation }` | Super Admin | Tidak |
| **Expenses** | `GET/POST/PATCH` | `/api/v1/expenses` / `/:id/cancel` | Catat, list, edit/batalkan pengeluaran | `{ title, categoryId, amount, accountId, outletId, date }` | `{ data: Expense }` | Super Admin, Admin | **Wajib** (outlet spesifik; `Semua Outlet` hanya Super Admin) |
| **Reports** | `GET` | `/api/v1/reports/summary` | Ringkasan penjualan, HPP, ongkir, laba | `?outletId&start&end` | `{ productSales, extraFees, totalHpp, grossProfit, netProfit }` | Super Admin, Admin | **Wajib** |
| **Analytics** | `GET` | `/api/v1/analytics/embed-token` | Token/URL sesi aman untuk iframe Streamlit | `?outletId` | `{ embedUrl, expiresAt }` | Super Admin, Admin | **Wajib** |
| **AI Assistant** | `POST` | `/api/v1/ai/chat` | Konsultasi HPP & insight bisnis via LLM | `{ message, outletId? }` | `{ reply, recommendation? }` | Super Admin, Admin | **Wajib** |

**Ringkasan Bagian 4:** Konfigurasi Axios (`apiClient`) sudah tersedia di `services/api.ts`, namun belum dipakai oleh store mana pun. Integrasi backend membutuhkan implementasi kontrak API REST di atas untuk menggantikan `localStorage`.

---

## BAGIAN 5 — DATABASE READINESS & MAPPING FRONTEND

Berdasarkan inspeksi `database/exports/kiyaku_db.sql` (23 tabel PostgreSQL pada skema `public`), berikut pemetaan aktual dengan struktur data frontend:

### 5.1 Tabel Mapping Frontend ↔ PostgreSQL

| Struktur / Store Frontend | Tabel PostgreSQL (`public.*`) | Hubungan & Catatan |
|---|---|---|
| `authStore` & `profileStore` | `users`, `roles`, `user_outlets` | User, role (`Super Admin`/`Admin`), dan hak akses cabang. |
| `outletStore` (`OutletItem`) | `outlets` | Master data outlet (`Warung Pusat Rumah`, `Stand 1`, `Stand 2`, dll.). |
| `productCategoryStore` | `categories` | Kategori produk (`Makanan`, `Minuman`, dll.). |
| `ingredientStore` (`IngredientItem`) | `ingredients` | Master bahan baku, satuan beli, dan harga per unit. |
| `productStore` (`ProductItem`) | `products`, `product_recipes`, `product_recipe_details`, `product_prices`, `outlet_products` | Produk, resep komposisi bahan, harga offline/online, dan ketersediaan per outlet. |
| `transactionStore.transactions` | `transactions` | Header transaksi (kode, outlet, sales channel, subtotal, diskon, `extra_fee`, `total_amount`, `total_hpp`, status). |
| `TransactionRecord.items` | `transaction_details`, `transaction_custom_details`, `product_custom_components` | Rincian snapshot item produk & topping pada transaksi. |
| `TransactionRecord.payment` | `payments`, `payment_methods` | Detail metode pembayaran (`tunai`, `qris`, `transfer`, `qris_gross`, `qris_admin_fee`, `qris_net`). |
| `transactionStore.accounts` | `accounts` | Akun keuangan (`kas_tunai`, `saldo_qris`, `rekening_bank`). |
| `transactionStore.mutations` & `expenses` | `account_transactions`, `transaction_types`, `expense_categories` | Mutasi kas masuk/keluar, pengeluaran operasional, transfer, modal, dan refund. |
| Riwayat pembatalan & refund | `transaction_audit_logs` | Log audit perubahan status, alasan batal/refund, dan waktu pencatatan. |
| Kanal penjualan (`Offline`/`Online`) | `sales_channels` | Referensi kanal penjualan (`Offline Store`, `WhatsApp`, `GoFood`, `GrabFood`, `ShopeeFood`, dll.). |
| `SettingsModal` (`kiyaku_settings_v1`) | *(Belum ada tabel khusus)* | Preferensi lokal kasir (`autoPrint`, `soundAlert`) belum memiliki tabel tujuan di SQL. |

### 5.2 Analisis Kecocokan & Tantangan Integrasi Database

1. **Kecocokan Struktur:** Secara konseptual, desain frontend sudah sangat selaras dengan skema PostgreSQL (terutama pemisahan `transactions`, `transaction_details`, `payments`, `accounts`, `account_transactions`, dan `transaction_audit_logs`).
2. **Perbedaan Penamaan & Tipe Data:** Frontend memakai *camelCase* (`totalAmount`, `extraFee`, `qrisNet`, `sellingPriceOffline`) dan string/kode ID lokal (`TX-...`, `kas_tunai`), sedangkan PostgreSQL memakai *snake_case* (`total_amount`, `extra_fee`, `qris_net`) dan relasi *foreign key* (`outlet_id`, `channel_id`, `payment_method_id`, `user_id`). Diperlukan *mapper/serializer* di backend atau adapter di `services/api.ts`.
3. **Data Frontend Tanpa Tabel Tujuan:** Preferensi UI lokal (`kiyaku_settings_v1` dan `compactMode` pada `profileStore`).
4. **Tabel Database yang Belum Dipakai Frontend:** `roles`, `user_outlets`, `transaction_audit_logs` (di frontend masih tersimpan sebagai field inline `refundReason`/`cancelledAt`), `outlet_products`, dan `product_prices` (terpisah dari `products`).
5. **Operasi Multi-Tabel (*Database Transaction & Atomicity*):** Satu aksi di POS (misal membuat transaksi `selesai` atau memproses `refundTransaction`) harus mengeksekusi beberapa query sekaligus: *insert/update* `transactions` + `transaction_details` + `payments` + *insert* `account_transactions` + *update* saldo `accounts` + `transaction_audit_logs`. Seluruh rangkaian ini **wajib dibungkus dalam satu transaksi database (`BEGIN ... COMMIT / ROLLBACK`)** di backend agar tidak pernah terjadi saldo berubah tanpa catatan transaksi (atau sebaliknya).
6. **Risiko Migrasi `localStorage` → API:** Perbedaan *latency* (sinkron ke asinkron), potensi data lama di `localStorage` pengguna tidak ikut bermigrasi ke PostgreSQL jika tidak ada skrip import, serta risiko *race condition* jika dua kasir memodifikasi saldo akun yang sama secara bersamaan tanpa locking/transaksi atomik di PostgreSQL.

**Ringkasan Bagian 5:** Skema 23 tabel PostgreSQL di `kiyaku_db.sql` sudah mencakup hampir seluruh kebutuhan frontend; tantangan utama saat integrasi adalah pemetaan *camelCase ↔ snake_case*, pengisian tabel relasi (`user_outlets`, `roles`), dan eksekusi mutasi keuangan secara atomik di backend.

---

## BAGIAN 6 — AUTHENTICATION, ROLE & AUTHORIZATION READINESS

### 6.1 Audit Kondisi Aktual

1. **Login via Backend?** **Belum.** `LoginPage.tsx` memanggil `authStore.login(email)` yang hanya menyimpan ke `localStorage`.
2. **Penyimpanan Info User:** `kiyaku_auth_session` menyimpan `{ isLoggedIn, email, loggedInAt }`; `kiyaku_user_profile` menyimpan profil lokal (`role: 'Pemilik Jajanan Kiyaku'`).
3. **Penentuan Role:** **Belum ada.** Tidak ada pembedaan `Super Admin` dan `Admin` di kode frontend.
4. **Pembatasan Menu / Halaman:** **Belum ada.** Semua user yang `isLoggedIn === true` dapat membuka seluruh rute (`/keuangan`, `/laporan`, `/kelola-gerai`, `/analitik`, dll.).
5. **Outlet Assignment:** **Belum ada.** Dropdown outlet di `TopNavigation` menampilkan seluruh outlet aktif kepada siapa saja.
6. **Route Guard:** Hanya guard sederhana `if (!isLoggedIn) return <Routes><Route path="/login" ... /><Route path="*" element={<Navigate to="/login" />} /></Routes>` di `App.tsx`.
7. **Token & JWT:** **Belum ada.** Tidak ada access token, refresh token, maupun header `Authorization` di `apiClient`.
8. **Logout & Session Persistence:** `authStore.logout()` mengubah `isLoggedIn` menjadi `false` di `localStorage` tanpa memanggil endpoint server.

### 6.2 Rancangan Integrasi yang Direkomendasikan

1. **Autentikasi JWT Backend:** Saat login (`POST /api/v1/auth/login`), backend memverifikasi password (`bcrypt`/`argon2`) terhadap tabel `users`, membaca `roles` dan `user_outlets`, lalu mengembalikan **Access Token** (bermasa berlaku singkat, mis. 15–60 menit) dan **Refresh Token** (disarankan disimpan di **HttpOnly Secure Cookie** agar aman dari XSS; jika memakai header Bearer untuk access token, simpan access token di memori/session dengan interceptor auto-refresh).
2. **RBAC (Role-Based Access Control) & Outlet-Based Access Control (OBAC):**
   - **Super Admin:** Akses penuh seluruh modul, dapat memilih `Semua Outlet`, melihat Keuangan Pusat (`accounts`, transfer antar-akun, modal), dan mengelola outlet/user.
   - **Admin (Cabang):** Hanya dapat mengakses data transaksi, produk, dan pengeluaran milik `outlet_id` yang terdaftar pada tabel `user_outlets` miliknya; akses ke Keuangan Pusat / transfer akun diblokir di backend (`403 Forbidden`) dan disembunyikan di menu frontend.
3. **Wajib Validasi di Backend:** Pembatasan menu di React hanya untuk UX. Setiap endpoint API wajib memiliki *middleware* autentikasi JWT dan otorisasi role/outlet sehingga Admin Cabang tidak bisa mengakses data outlet lain meskipun memanggil API secara langsung.

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant FE as React Frontend
    participant API as Backend API + Auth Middleware
    participant DB as PostgreSQL (users, roles, user_outlets)

    U->>FE: Input email & password di LoginPage
    FE->>API: POST /api/v1/auth/login
    API->>DB: Verifikasi hash password + ambil role & outletIds
    DB-->>API: Role = Admin, outletIds = [Stand 1]
    API-->>FE: Access Token (JWT) + User Context
    FE->>FE: Tampilkan menu sesuai Role & kunci filter ke Stand 1
    FE->>API: GET /api/v1/transactions?outletId=Stand2 (Header: Bearer JWT)
    API->>API: Cek Middleware OBAC: Stand 2 tidak ada di outletIds token
    API-->>FE: 403 Forbidden (Ditolak di server)
```

**Ringkasan Bagian 6:** Saat ini autentikasi dan otorisasi masih simulasi penuh di `localStorage` tanpa role `Super Admin`/`Admin` maupun pembatasan outlet; integrasi backend wajib menerapkan JWT + middleware RBAC/OBAC di sisi server.


---

## BAGIAN 7 — REACT & STREAMLIT INTEGRATION READINESS

### 7.1 Kondisi Aktual pada Frontend

1. **Apa yang sudah disiapkan pada React:** Halaman [AnalitikPage.tsx](../frontend/src/pages/AnalitikPage.tsx) sudah dibuat di rute `/analitik` dan terhubung dari `TopNavigation`, `MobileNavigation`, serta `MobileBottomNav`.
2. **Cara kerja `iframe` & `VITE_ANALYTICS_DASHBOARD_URL`:** `AnalitikPage` membaca `import.meta.env?.VITE_ANALYTICS_DASHBOARD_URL`. Jika kosong, tampil status **`Menunggu Integrasi`** dengan pesan ringkas tanpa data dummy.
3. **Validasi URL:** `validateAnalyticsDashboardUrl()` memastikan URL hanya boleh menggunakan `https:` (produksi) atau `http://localhost` / `http://127.0.0.1` (lokal), menolak `javascript:` atau format rusak.
4. **Status Loading/Error:** Melakukan `fetch(url, { method: 'HEAD' })` untuk mendeteksi kode HTTP aktual (mis. `HTTP 503`). Jika CORS lintas origin memblokir pembacaan header `fetch`, status mengikuti event `onLoad`/`onError` pada `<iframe>` secara jujur.
5. **Apakah `iframe` berarti data React otomatis terhubung ke Streamlit?** **Tidak.** `<iframe>` hanyalah jendela tampilan (*embed*) ke server Streamlit yang terpisah.
6. **Mengapa `localStorage` React tidak bisa dibaca Streamlit?** `localStorage` tersimpan secara privat di dalam browser milik masing-masing pengguna (client-side), sedangkan Streamlit adalah aplikasi Python yang berjalan di server terpisah. Server Python tidak memiliki akses ke `localStorage` browser pengguna.

### 7.2 Rancangan Arsitektur & Perbandingan Akses Data Streamlit

```mermaid
flowchart LR
    R["React POS (Operasional Kasir)"] <-->|"REST API + JWT"| API["Backend API (Node / Python)"]
    API <-->|"ACID Transactions"| PG[("PostgreSQL (Source of Truth)")]
    PG -->|"Opsi A: Read-Only SQL View"| ST["Streamlit Data Science"]
    API -.->|"Opsi B: Analytics REST Endpoint"| ST
    ST -->|"Embed via HTTPS iframe"| AN["React AnalitikPage (/analitik)"]
```

| Aspek | Opsi A: Streamlit Langsung ke PostgreSQL (Read-Only User + Views) | Opsi B: Streamlit via Backend REST API | Opsi C: Data Mart / Tabel Agregasi Terjadwal |
|---|---|---|---|
| **Kelebihan** | Query analitik fleksibel (pandas/SQL), cepat untuk agregasi besar. | Mengikuti seluruh aturan RBAC/OBAC & logika bisnis backend secara terpusat. | Beban analitik berat tidak mengganggu performa POS operasional. |
| **Kekurangan** | Harus menjaga konsistensi rumus bisnis agar sama dengan backend/React. | Membutuhkan pembuatan endpoint khusus dataset analitik di backend. | Membutuhkan job ETL/cron sehingga data tidak seketika *real-time*. |
| **Keamanan** | Wajib memakai user DB *read-only* & jaringan privat (VPC). | Aman karena melewati token API & validasi role. | Aman jika terpisah dari DB transaksi utama. |
| **Rekomendasi untuk Jajanan Kiyaku** | **Paling masuk akal untuk tahap awal** menggunakan *Database Views* PostgreSQL (mis. `v_completed_sales`, `v_product_performance`) dengan akun PostgreSQL **read-only**. | Disarankan jika nantinya akses iframe per-cabang memakai token user dinamis. | Baru diperlukan jika volume transaksi sudah puluhan/ratusan ribu baris per bulan. |

### 7.3 Pertimbangan Teknis Tambahan
- **Autentikasi Iframe & Keamanan:** Agar dashboard Streamlit tidak terbuka untuk publik bebas, gunakan URL bertoken sementara (`embed-token`) dari backend atau VPN/SSO internal, dan konfigurasikan header `Content-Security-Policy: frame-ancestors 'self' https://<domain-react>` pada server Streamlit (karena default Streamlit sering memblokir iframe lintas domain dengan `X-Frame-Options`).
- **Sinkronisasi, Caching & Refresh:** Gunakan `@st.cache_data(ttl=300)` di Streamlit agar query tidak membebani PostgreSQL setiap klik filter, serta tombol `Muat Ulang` di `AnalitikPage` untuk menyegarkan tampilan bila diperlukan.
- **CORS & Deployment Terpisah:** React dan Streamlit di-deploy pada layanan/port terpisah (mis. Vercel/Nginx untuk React, Cloud Run/Streamlit Server untuk Python), dihubungkan lewat `VITE_ANALYTICS_DASHBOARD_URL` HTTPS.

**Ringkasan Bagian 7:** Frontend siap menampilkan Streamlit via `iframe`, namun integrasi data nyata baru dapat berjalan setelah React dan Streamlit sama-sama terhubung ke PostgreSQL melalui backend.

---

## BAGIAN 8 — BUSINESS LOGIC PENTING YANG HARUS SAYA PAHAMI

| No. | Aturan Bisnis | Rumus / Logika Aktual | Lokasi Implementasi | Contoh Kasus Kiyaku | Dampak & Risiko Jika Salah |
|---:|---|---|---|---|---|
| 1 | **HPP Produk** | `hppPerUnit = Σ(takaranKonversi × hargaBahan) + packagingCost + operationalCost` | `priceCalculator.ts`, `unitConverter.ts`, `productStore.ts` | 1 porsi Dimsum: kulit + ayam + kemasan Rp500 + ops Rp500 = HPP Rp5.200. | Salah konversi `kg ↔ gram` membuat HPP meleset 1000× dan harga jual rugi. *(Wajib divalidasi ulang di backend).* |
| 2 | **Subtotal, Diskon, Total** | `productSales = max(0, subtotal - discountAmount)`; `totalAmount = max(0, productSales + extraFee)` | [transactionCalculations.ts](../frontend/src/utils/transactionCalculations.ts#L131-L172) | Subtotal Rp50.000, diskon Rp10.000, ongkir Rp8.000 → `productSales` Rp40.000, `totalAmount` Rp48.000. | Diskon melebihi subtotal atau negatif bisa menghasilkan total negatif. *(Wajib divalidasi backend).* |
| 3 | **Pemisahan `extraFee` (Ongkir WA)** | `extraFee` hanya diinput untuk `Online Store` + `WhatsApp`; masuk `totalAmount` & pendapatan operasional lainnya, **tidak** masuk `productSales` atau `grossProfit` produk (`productSales - totalHpp`). | `NewTransactionModal.tsx`, `operationalMetrics.ts`, `KeuanganPage.tsx`, `LaporanPage.tsx`, `ExportReportModal.tsx` | Jual Rp50.000 (HPP Rp20.000) + ongkir WA Rp12.000 → Gross Profit Produk tetap **Rp30.000**; Laba Setelah Biaya Ops = `30.000 + 12.000 - bensin aktual`. | Jika ongkir masuk `grossProfit` produk, margin produk terlihat tinggi palsu; jika dihilangkan dari `netProfit`, laba operasional kurang. |
| 4 | **Metode Pembayaran** | Satu transaksi memiliki 1 objek `payment` yang memetakan ke akun: `tunai → kas_tunai`, `qris → saldo_qris`, `transfer → rekening_bank`. | `transactionStore.ts` (`recordPaymentMutation`) | Pelanggan bayar Transfer BCA Rp62.000 → hanya `rekening_bank` yang bertambah Rp62.000. | Salah mapping akun menyebabkan saldo Kas Tunai dan Bank tidak cocok dengan uang fisik. |
| 5 | **QRIS Gross, Admin Fee, Net** | `qrisNet = qrisGross - qrisAdminFee` (manual input kasir, `0 <= adminFee <= totalAmount`). Saldo QRIS bertambah sebesar `qrisNet`. | `validateAndComputeQrisPayment` (`transactionCalculations.ts`), `getTransactionCashInflow` (`operationalMetrics.ts`) | Belanja Rp50.000, admin QRIS Rp350 → pelanggan bayar Rp50.000, `saldo_qris` bertambah **Rp49.650**. | Menggunakan `qrisNet \|\| totalAmount` membuat `qrisNet = 0` dianggap Rp50.000 (bug falsy yang sudah diperbaiki). |
| 6 | **Refund Penuh** | Hanya untuk transaksi `selesai`/`lunas` berbayar, wajib alasan, hanya bisa 1×. Mengembalikan penuh `totalAmount` pelanggan dari akun asal pembayaran & mencatat mutasi keluar. | `transactionStore.refundTransaction()` | Refund QRIS Rp50.000 (dulu masuk net Rp49.650) → pelanggan tetap terima penuh **Rp50.000** dari `saldo_qris`; selisih MDR Rp350 tercatat transparan. | Tanpa guard idempoten, klik 2× akan memotong saldo akun dua kali. *(Wajib atomik di backend).* |
| 7 | **Pembatalan Transaksi** | Transaksi belum dibayar → batal tanpa mutasi saldo. Jika terlanjur lunas lalu dibatalkan via `cancelTransaction`, membalik sebesar dana bersih masuk (`qrisNet` pada QRIS). | `transactionStore.cancelTransaction()` | Pesanan `menunggu_pembayaran` dibatalkan → saldo kas tidak berubah. | Membalik saldo pada transaksi yang belum pernah dibayar akan membuat saldo minus/bocor. |
| 8 | **Saldo Akun Keuangan** | `currentBalance` setiap akun (`kas_tunai`, `saldo_qris`, `rekening_bank`) diperbarui setiap ada mutasi dan menyimpan `balanceAfter` pada tiap `LedgerMutation`. | `transactionStore.ts` | Saldo awal Rp100.000 + masuk Rp49.650 - keluar Rp20.000 = Rp129.650. | Jika tidak ditangani dalam transaksi database atomik di backend, saldo bisa tidak sinkron dengan riwayat mutasi. |
| 9 | **Modal Awal & Tambahan Modal** | Modal adalah setoran ke akun kas/bank, **bukan** pendapatan penjualan dan tidak masuk grafik penjualan/omzet. | `transactionStore.ts` (`openingBalance`, mutasi modal) | Setor modal Rp1.000.000 → `kas_tunai` naik, omzet Dashboard tetap Rp0. | Jika masuk ke penjualan, laporan omzet dan laba rugi akan membengkak palsu. |
| 10 | **Transfer Antar Akun** | Mengurangi akun sumber dan menambah akun tujuan dengan nominal sama secara berpasangan; bukan penjualan maupun pengeluaran. | `transactionStore.ts` (mutasi transfer) | Setor tunai Rp500.000 dari `kas_tunai` ke `rekening_bank` → total saldo keseluruhan tetap sama. | Jika salah satu sisi gagal di backend tanpa rollback, uang hilang atau bertambah ganda. |
| 11 | **Pengeluaran Operasional** | Hanya pengeluaran aktif (`status !== 'Dibatalkan' && status !== 'Draft'`) yang dihitung; pembatalan membalik saldo akun sumber. Untuk `netProfit`, kategori `Bahan Baku` & `Kemasan` dikecualikan agar tidak *double counting* dengan HPP. Biaya bensin/parkir pengantaran dicatat aktual di sini (tidak otomatis dari ongkir). | `isActiveExpense`, `KeuanganPage.tsx`, `LaporanPage.tsx` | Beli bensin Rp5.000 pakai `kas_tunai` → saldo turun Rp5.000, masuk `totalNonHppExpense`. | Menghitung `Bahan Baku` lagi di `netProfit` akan memotong modal bahan dua kali. |
| 12 | **Filter Outlet** | Pencocokan ketat via `isOutletMatch()` (mengatasi alias `Warung Pusat Rumah` & isolasi `Stand 1`/`Stand 2`). Pengeluaran `Semua Outlet` hanya tampil saat filter `Semua Outlet` aktif. | `outletStore.ts` (`isOutletMatch`), `FinanceControlBar.tsx` | Filter `Stand 1` tidak boleh ikut menjumlahkan pengeluaran `Semua Outlet` atau `Stand 10`. | Pencocokan substring naif atau alokasi sembarangan akan merusak laporan profitabilitas cabang. |
| 13 | **Dashboard & Laporan** | Agregasi memakai batas waktu `[start, endExclusive)` via `isWithinHalfOpenInterval()`; produk di Laporan & Export dikelompokkan berdasarkan `productId \|\| productName`. | `operationalMetrics.ts`, `KeuanganPage.tsx`, `LaporanPage.tsx`, `ExportReportModal.tsx` | Transaksi pukul `06:00:00.000` hanya masuk slot `06:00–09:00`; transaksi `23:59:59.999` masuk slot terakhir hari itu. | Batas `<=` inklusif menyebabkan transaksi di jam batas terhitung dua kali di dua slot grafik. |

> **Catatan Keamanan Backend:** Seluruh validasi & kalkulasi di frontend (`totalAmount`, `hpp`, `grossProfit`, `qrisNet`, transisi status, dan mutasi saldo) hanya berfungsi untuk UX instan. **Backend wajib menghitung ulang dan memvalidasi semua nominal di server** sebelum menyimpan ke PostgreSQL agar data tidak bisa dimanipulasi dari browser.

**Ringkasan Bagian 8:** Aturan bisnis finansial Jajanan Kiyaku (pemisahan ongkir, QRIS net, anti-double-counting HPP, refund penuh, dan interval `[start, endExclusive)`) sudah terdefinisi jelas di frontend dan harus direplikasi serta divalidasi ulang di backend.

---

## BAGIAN 9 — TESTING, VALIDATION & RESPONSIVENESS

### 9.1 Audit Kondisi Pengujian Aktual
1. **Unit Testing:** Belum ada framework permanen (Vitest/Jest) di `package.json`, namun sudah dibuat berbagai skrip pengujian logika murni berbasis Node `assert` + `npx tsx` di direktori *scratch* agen.
2. **Integration Testing:** Belum ada pengujian integrasi API backend (karena backend belum terhubung).
3. **E2E Testing:** Belum ada (Playwright/Cypress belum terpasang).
4. **TypeScript & Production Build:** Dijalankan langsung melalui `npx tsc --noEmit` (0 error) dan `npm run build` (`vite build` sukses).
5. **Daftar Skrip Pengujian yang Pernah Dijalankan (Scratch):**
   - `test_dashboard_cleanup.ts` (6/6 PASS — metrik Dashboard, interval grafik, top products, periode).
   - `test_tahap2_2_high_fixes.ts` (2/2 PASS — isolasi `isOutletMatch` & pengeluaran `Semua Outlet`).
   - `verify_delete_protection.ts` (8/8 PASS — proteksi hapus produk, bahan, akun, outlet).
   - `test_tahap4_1_refund.ts` (12/12 PASS — validasi transisi status & refund penuh tanpa mutasi ganda).
   - `test_tahap4_3_1_qris.ts` (15 blocks / 18 skenario PASS — input QRIS, konfirmasi ganda, pembatalan QRIS lama).
   - `test_tahap4_4_1_consistency.ts` (20/20 PASS — QRIS `qrisNet=0`, interval `[start, endExclusive)`, grouping `productId`, rekonsiliasi lintas modul).
   - `test_tahap4_4_2_extrafee.ts` (10/10 PASS — pemisahan ongkir WA, non-WA, `grossProfit` produk, `netProfit`).
   - `test_tahap5_analitik.ts` (6/6 PASS — validasi URL Streamlit, rute `/analitik`, empty state, `MobileBottomNav`).
   - `debug_blank_screen.ts` & `debug_components.ts` (SSR `renderToString` 10 halaman & 4 komponen layout PASS).
6. **Status Verifikasi Browser & Responsiveness:**
   - **Headless Chrome (`--dump-dom`):** Pernah memverifikasi render awal tanpa console error untuk `/`, `/keuangan`, dan `/analitik`.
   - **Chrome DevTools Interaktif (Desktop/Tablet/Mobile):** **BELUM TERVERIFIKASI** karena remote debugging Chrome (`DevToolsActivePort`) tidak tersedia pada environment host.

### 9.2 Ringkasan Status Pengujian

| Kategori | Daftar Item |
|---|---|
| **Sudah Teruji** | `tsc --noEmit`, `npm run build`, SSR `renderToString` seluruh halaman, kalkulasi QRIS, lifecycle & refund, proteksi hapus, filter outlet, interval grafik `[start, endExclusive)`, pemisahan `extraFee`, validasi URL Analitik. |
| **Teruji Sebagian** | Render DOM awal di headless Chrome (`/` & `/keuangan`), fungsi validasi form (teruji di level helper, belum interaksi DOM browser). |
| **Belum Teruji** | Uji visual & klik interaktif di browser nyata pada viewport Desktop, Tablet, dan Mobile (`MobileBottomNav`, drawer, scroll modal, cetak struk `window.print()`, ekspor PDF, iframe Streamlit live, dan komunikasi API backend). |
| **Risiko yang Perlu Diperhatikan** | Skrip test di *scratch* belum tersimpan di dalam repository Git (`frontend/`), sehingga rekan tim atau CI/CD tidak bisa menjalankannya secara otomatis sebelum dipindahkan ke test runner project (mis. Vitest). |

**Ringkasan Bagian 9:** Logika bisnis dan integritas TypeScript/build frontend sudah teruji sangat baik melalui skrip regresi, tetapi pengujian visual browser (khususnya tablet/mobile) dan integrasi API nyata masih perlu dilakukan.

---

## BAGIAN 10 — TECHNICAL DEBT & ROADMAP

### A. Sudah Siap (Pertahankan)
- Struktur aplikasi React + TypeScript + Vite + Tailwind yang modular.
- Seluruh halaman operasional (`Dashboard`, `Produk & HPP`, `Transaksi`, `Keuangan`, `Laporan`, `Kelola Gerai`, `Analitik`) beserta komponen UI & modalnya.
- Seluruh utility logika bisnis murni (`operationalMetrics`, `transactionCalculations`, `priceCalculator`, `unitConverter`).

### B. Perlu Diperbaiki (Keterbatasan Saat Ini)
- `services/api.ts` masih berisi mock fallback dan belum terhubung ke store mana pun.
- `SettingsModal` menyimpan `autoPrint` & `soundAlert` ke `localStorage`, tetapi belum berdampak ke perilaku POS.
- Belum ada fitur edit pengeluaran (`ExpenseDetailModal`) dan manajemen CRUD kategori produk tersendiri.
- Test regresi masih di direktori scratch, belum menjadi suite Vitest/Jest permanen di `frontend/`.

### C. Belum Tersedia
- Backend REST API & koneksi ke database PostgreSQL (`database/exports/kiyaku_db.sql`).
- Autentikasi JWT, Role (`Super Admin` / `Admin`), dan Outlet-Based Access Control (OBAC).
- Aplikasi Streamlit Data Science live & variabel `VITE_ANALYTICS_DASHBOARD_URL` yang terhubung ke PostgreSQL.
- Integrasi AI Assistant ke Gemini API / LLM backend nyata.

### D. Risiko Teknis Saat Integrasi
1. **Pergeseran Sinkron → Asinkron:** Store `localStorage` saat ini bekerja sinkron; saat diubah ke API call, UI harus menangani state *loading*, *optimistic/pessimistic update*, dan *error recovery* agar tidak crash atau double-submit.
2. **Perbedaan Skema Data:** Mapping *camelCase* frontend ↔ *snake_case* & relasi *foreign key* PostgreSQL.
3. **Konkurensi & Atomicity Saldo:** Operasi multi-tabel transaksi + mutasi saldo wajib atomik di backend (`BEGIN...COMMIT`).
4. **Kebijakan Embedding Iframe:** Server Streamlit wajib dikonfigurasi `CSP frame-ancestors` agar tidak diblokir browser di halaman `/analitik`.

### E. Roadmap Pengembangan yang Disarankan

```mermaid
flowchart LR
    S1["1. Finalisasi Kontrak API & DTO"] --> S2["2. Setup Backend + PostgreSQL"]
    S2 --> S3["3. Auth JWT, RBAC & OBAC"]
    S3 --> S4["4. Migrasi Store: API & Loading/Error"]
    S4 --> S5["5. Integrasi Modul POS, Keuangan, Laporan"]
    S5 --> S6["6. Setup Streamlit + DB Views + Iframe"]
    S5 --> S7["7. Integrasi AI Assistant (Gemini/LLM)"]
    S6 --> S8["8. Integration, E2E & Mobile Browser Testing"]
    S7 --> S8
    S8 --> S9["9. Deployment Terpisah (React, API, DB, Streamlit)"]
```

1. **Finalisasi Kontrak API** (menyamakan payload DTO & status transaksi dengan skema `kiyaku_db.sql`).
2. **Persiapan Backend & PostgreSQL** (implementasi transaksi database atomik untuk POS, pembayaran, refund, pengeluaran, dan transfer).
3. **Authentication & Authorization** (JWT + RBAC `Super Admin`/`Admin` + OBAC `user_outlets`).
4. **Migrasi Data Operasional & Integrasi Store** (menghubungkan `services/api.ts` ke `outletStore`, `productStore`, `ingredientStore`, `transactionStore`, beserta `LoadingState`/`ErrorState`).
5. **Integrasi Streamlit Data Science** (membuat dashboard Streamlit membaca PostgreSQL *read-only views*, mengatur CORS/CSP iframe, dan mengisi `VITE_ANALYTICS_DASHBOARD_URL`).
6. **Integrasi AI Assistant** (menghubungkan `FloatingAiAssistant` ke Gemini API/backend).
7. **Testing Terpadu & Verifikasi Browser** (Vitest/Playwright + uji responsif Desktop/Tablet/Mobile).
8. **Deployment Produksi** (deploy terpisah dengan HTTPS dan environment variable terkonfigurasi).


---

## BAGIAN 11 — ADVISOR DISCUSSION PREPARATION

### A. Penjelasan Project dalam 2 Menit (Gaya Lisan Natural)

> *"Jadi project yang saya bangun ini namanya **Jajanan Kiyaku POS**, sebuah aplikasi kasir dan operasional usaha F&B berbasis web. Di sisi frontend, kami memakai **React, TypeScript, Vite, dan Tailwind CSS**, lalu **Recharts** untuk grafik keuangan dan penjualan, serta **Axios** yang sudah kami siapkan untuk koneksi API ke depannya.*
>
> *Secara arsitektur, frontend-nya berbentuk Single Page Application. Semua halaman seperti Dashboard, Produk & HPP, Kasir POS, Keuangan, Laporan, Kelola Outlet, dan Analitik terhubung lewat React Router. Untuk pengelolaan data di frontend, kami memakai pola Observer Store dengan custom hooks. Jadi setiap kali kasir mencatat transaksi, pengeluaran, atau refund, seluruh halaman lain seperti Dashboard, Keuangan, dan Laporan langsung ikut ter-update secara konsisten.*
>
> *Untuk penyimpanan data saat ini, aplikasi memang masih berjalan mandiri di browser menggunakan `localStorage` sambil kami mematangkan seluruh aturan bisnisnya—seperti perhitungan HPP otomatis dari resep bahan baku, pemisahan ongkir WhatsApp (`extraFee`) dari laba kotor produk, pencatatan QRIS net setelah biaya admin, sampai mekanisme refund penuh.*
>
> *Tahap berikutnya adalah mengintegrasikan frontend ini dengan backend REST API dan database **PostgreSQL**—yang skema 23 tabelnya sudah kami siapkan—sekaligus menerapkan login berbasis JWT dan pembatasan akses per role (Super Admin dan Admin cabang). Setelah data operasional tersimpan di PostgreSQL, tim Data Science akan menghubungkan dashboard **Streamlit** ke database tersebut, dan hasilnya akan langsung tampil di halaman Analitik React kami melalui `iframe` yang dikonfigurasi lewat environment variable."*

---

### B. 30 Pertanyaan Teknis yang Mungkin Ditanyakan Advisor

#### 1. Tech Stack (Q1–Q3)

**Q1. Kenapa memilih React + Vite + TypeScript dibanding Next.js atau framework lain?**
1. **Jawaban singkat:** Karena aplikasi POS ini fokus sebagai aplikasi operasional SPA yang interaktif dan cepat tanpa kebutuhan SEO *server-side rendering*.
2. **Penjelasan detail:** Vite menawarkan *dev server* dan *build* yang sangat cepat, sementara TypeScript menjaga keamanan tipe data pada perhitungan uang dan HPP yang sensitif.
3. **Konteks project:** Terkonfigurasi di `frontend/package.json` (`react@^19.0.1`, `vite@^8.3.0`, `typescript@^7.0.2`).

**Q2. Kenapa memakai Tailwind CSS dan membangun komponen UI sendiri tanpa library seperti Material UI?**
1. **Jawaban singkat:** Supaya ukuran aplikasi ringan dan desain khas Jajanan Kiyaku lebih fleksibel dikontrol.
2. **Penjelasan detail:** Dengan Tailwind CSS v4, kami cukup menyusun komponen reusable sendiri di `components/common/` (`Modal`, `PrimaryButton`, `CustomDropdown`, `ConfirmDialog`) tanpa terikat gaya bawaan library eksternal.
3. **Konteks project:** Seluruh halaman memakai warna utama `#6C47FF`, font Plus Jakarta Sans, dan komponen di `frontend/src/components/common/`.

**Q3. Library apa yang dipakai untuk visualisasi grafik dan HTTP request?**
1. **Jawaban singkat:** Grafik memakai Recharts, sedangkan HTTP client sudah disiapkan memakai Axios.
2. **Penjelasan detail:** Recharts mendukung grafik responsif berbasis komponen React, dan Axios menyediakan instance terpusat (`apiClient`) lengkap dengan timeout dan interceptor untuk koneksi ke backend nanti.
3. **Konteks project:** Recharts dipakai di `SalesChartCard.tsx`, `KeuanganPage.tsx`, dan `LaporanPage.tsx`; Axios disiapkan di `frontend/src/services/api.ts` (belum aktif dipakai store).

#### 2. Arsitektur Frontend (Q4–Q6)

**Q4. Bagaimana alur aplikasi dari pertama kali dibuka sampai halaman tampil?**
1. **Jawaban singkat:** `index.html` memanggil `main.tsx` yang me-render `App.tsx`, lalu `BrowserRouter` dan `AuthenticatedApp` menentukan apakah user melihat `LoginPage` atau halaman utama.
2. **Penjelasan detail:** `App.tsx` membungkus seluruh aplikasi dengan `ToastProvider` untuk notifikasi global, lalu mengecek `useAuthStore().isLoggedIn` sebelum merender navigasi dan rute modul.
3. **Konteks project:** Implementasi ada di `frontend/index.html`, `frontend/src/main.tsx`, dan `frontend/src/App.tsx`.

**Q5. Bagaimana cara kalian memisahkan tampilan UI dengan logika perhitungan bisnis?**
1. **Jawaban singkat:** Semua rumus kompleks ditaruh di file utility terpisah di folder `utils/`, bukan ditulis berulang di komponen UI.
2. **Penjelasan detail:** Dengan memisahkan fungsi murni (*pure functions*) di `utils/`, rumus yang sama bisa dipakai ulang oleh Dashboard, Keuangan, Laporan, dan Export sekaligus mudah diuji secara terpisah.
3. **Konteks project:** `operationalMetrics.ts`, `transactionCalculations.ts`, dan `priceCalculator.ts`.

**Q6. Bagaimana aplikasi menangani perpindahan halaman di desktop dan mobile?**
1. **Jawaban singkat:** Desktop memakai bar navigasi horizontal di atas, sedangkan mobile memakai kombinasi bottom navigation 5 menu, tombol hamburger, dan slide-over drawer.
2. **Penjelasan detail:** `TopNavigation` tampil di layar `md:` ke atas, sedangkan layar kecil memakai `MobileBottomNav` untuk akses cepat (`Dashboard`, `Produk`, `+`, `Transaksi`, `Analitik`) dan `MobileNavigation` drawer untuk menu lengkap termasuk `Keuangan`, `Laporan`, dan `Kelola Outlet`.
3. **Konteks project:** `TopNavigation.tsx`, `MobileBottomNav.tsx`, `MobileNavigation.tsx`.

#### 3. State Management (Q7–Q9)

**Q7. Kenapa tidak memakai Redux atau Zustand untuk state management?**
1. **Jawaban singkat:** Karena untuk skala aplikasi saat ini, pola Observer Store dengan TypeScript class + custom hooks sudah cukup ringan dan tanpa boilerplate berlebih.
2. **Penjelasan detail:** Setiap store punya daftar `listeners` (`Set<() => void>`). Ketika data berubah, store memanggil `notify()`, dan custom hook (`useTransactionStore`, dll.) memicu *re-render* komponen yang berlangganan.
3. **Konteks project:** `data/transactionStore.ts` + `hooks/useTransactionStore.ts`.

**Q8. Bagaimana menjaga agar angka di Dashboard, Keuangan, dan Laporan selalu sama?**
1. **Jawaban singkat:** Semuanya membaca dari satu sumber data yang sama (`transactionStore`) dan memakai helper perhitungan yang sama.
2. **Penjelasan detail:** Kami tidak menyimpan angka ringkasan secara terpisah. Metrik seperti `grossSales`, `productSales`, `netCashInflow`, dan `totalExpenses` selalu dihitung ulang (*derived state*) memakai `operationalMetrics.ts`.
3. **Konteks project:** `computeOperationalSummary`, `getTransactionCashInflow`, dan `isWithinHalfOpenInterval` di `operationalMetrics.ts`.

**Q9. Apa kelemahan penyimpanan `localStorage` saat ini jika dipakai multi-kasir?**
1. **Jawaban singkat:** Data hanya tersimpan di browser perangkat tersebut, jadi tidak bisa diakses kasir di HP atau laptop lain.
2. **Penjelasan detail:** `localStorage` bersifat lokal per browser/origin dan tidak mendukung sinkronisasi antar-perangkat maupun query server seperti Streamlit.
3. **Konteks project:** Saat ini seluruh store masih berbasis `localStorage` (`kiyaku_transactions_v1`, dll.) dan rencananya akan dimigrasikan ke PostgreSQL lewat REST API.

#### 4. API dan Backend (Q10–Q12)

**Q10. Apakah frontend sudah terhubung ke backend REST API?**
1. **Jawaban singkat:** Belum; konfigurasi Axios dan kerangka service sudah dibuat di `services/api.ts`, tetapi belum dipanggil oleh store.
2. **Penjelasan detail:** Saat ini `dashboardService` dan `productHppService` di `api.ts` masih memiliki fallback ke `mockData` dan belum di-import oleh komponen atau store mana pun.
3. **Konteks project:** `frontend/src/services/api.ts` (`apiClient`, `VITE_API_BASE_URL || VITE_API_URL || '/api/v1'`).

**Q11. Bagaimana cara migrasi dari `localStorage` ke API tanpa merombak seluruh UI?**
1. **Jawaban singkat:** Cukup mengganti implementasi di dalam store dan hook (`data/*Store.ts` & `hooks/use*Store.ts`) dari operasi sinkron `localStorage` menjadi panggilan asinkron ke `services/api.ts`.
2. **Penjelasan detail:** Karena komponen halaman hanya berkomunikasi lewat custom hooks (`useTransactionStore`, `useProductStore`), perubahan internal store menjadi API call tidak akan merusak komponen UI, tinggal menambahkan state `loading` dan `error`.
3. **Konteks project:** `FeedbackStates.tsx` (`LoadingState`, `ErrorState`) sudah disiapkan untuk kebutuhan tersebut.

**Q12. Apa hal paling krusial yang harus dilakukan backend saat menerima transaksi dari frontend?**
1. **Jawaban singkat:** Backend tidak boleh percaya 100% pada angka total yang dikirim frontend, melainkan harus menghitung ulang dan memvalidasi semuanya di server.
2. **Penjelasan detail:** Frontend hanya mengirim daftar `productId`, `quantity`, `discount`, `extraFee`, dan detail pembayaran; backend harus mengambil harga & HPP resmi dari database, menghitung `totalAmount`, lalu memperbarui saldo akun secara atomik.
3. **Konteks project:** Kontrak rekomendasi `POST /api/v1/transactions` pada Bagian 4.

#### 5. PostgreSQL (Q13–Q15)

**Q13. Apakah struktur data frontend sudah sesuai dengan skema PostgreSQL yang dirancang?**
1. **Jawaban singkat:** Secara konsep dan relasi entitas sudah sangat cocok, hanya berbeda di konvensi penamaan field (*camelCase* vs *snake_case*).
2. **Penjelasan detail:** Pemisahan transaksi (`transactions`), item (`transaction_details`), pembayaran (`payments`), akun (`accounts`), mutasi (`account_transactions`), dan log audit (`transaction_audit_logs`) di `kiyaku_db.sql` mencerminkan struktur di `transactionStore.ts`.
3. **Konteks project:** `database/exports/kiyaku_db.sql` (23 tabel) dibandingkan dengan `frontend/src/data/transactionStore.ts`.

**Q14. Bagaimana menjaga konsistensi saldo akun saat refund atau pembatalan di PostgreSQL?**
1. **Jawaban singkat:** Dengan membungkus update status transaksi, pencatatan mutasi keluar, dan pengurangan saldo akun dalam satu *database transaction* yang atomik (`BEGIN ... COMMIT`).
2. **Penjelasan detail:** Jika salah satu query gagal, `ROLLBACK` membatalkan seluruh perubahan sehingga tidak ada saldo terpotong tanpa catatan mutasi atau refund tercatat dua kali.
3. **Konteks project:** Di frontend sudah ada simulasi guard idempoten pada `refundTransaction()` di `transactionStore.ts`; di backend wajib diperkuat dengan transaksi ACID + row locking.

**Q15. Kenapa transaksi di POS menyimpan snapshot nama dan HPP produk?**
1. **Jawaban singkat:** Supaya laporan penjualan dan laba di masa lalu tidak ikut berubah ketika harga jual, nama menu, atau harga bahan baku diperbarui di masa depan.
2. **Penjelasan detail:** Di `transaction_details`, harga dan HPP saat transaksi terjadi disimpan permanen. Di frontend pun `TransactionItem` menyimpan `productName`, `unitPrice`, dan `unitHpp` snapshot.
3. **Konteks project:** `TransactionItem` di `transactionStore.ts` & grouping `productId` di `LaporanPage.tsx`.

#### 6. Authentication dan JWT (Q16–Q18)

**Q16. Bagaimana mekanisme login saat ini di frontend?**
1. **Jawaban singkat:** Saat ini masih simulasi di `localStorage` (`kiyaku_auth_session`) tanpa verifikasi password atau token dari server.
2. **Penjelasan detail:** `authStore.ts` hanya menyimpan flag `isLoggedIn`, `email`, dan `loggedInAt`. Belum ada validasi kredensial backend maupun JWT.
3. **Konteks project:** `frontend/src/data/authStore.ts` dan `frontend/src/pages/LoginPage.tsx`.

**Q17. Bagaimana rencana penggunaan JWT (*Access Token* & *Refresh Token*) saat backend siap?**
1. **Jawaban singkat:** Setelah login berhasil, backend memberi *Access Token* berdurasi singkat untuk otorisasi tiap request API, dan *Refresh Token* untuk memperpanjang sesi tanpa login ulang.
2. **Penjelasan detail:** Axios interceptor di `api.ts` akan otomatis menyisipkan header `Authorization: Bearer <accessToken>` dan menangani error `401` dengan me-refresh token secara aman (idealnya refresh token disimpan dalam *HttpOnly Cookie*).
3. **Konteks project:** Rencana integrasi pada `apiClient` (`services/api.ts`) & `authStore.ts` (belum diimplementasikan).

**Q18. Kenapa token tidak disarankan langsung ditaruh sembarangan di `localStorage` jika memakai Refresh Token?**
1. **Jawaban singkat:** Karena `localStorage` bisa diakses oleh JavaScript jika terjadi celah XSS (*Cross-Site Scripting*).
2. **Penjelasan detail:** Menyimpan Refresh Token di *HttpOnly Secure Cookie* mencegah JavaScript membacanya, sementara Access Token berumur pendek cukup disimpan di memori atau dikelola ketat oleh interceptor.
3. **Konteks project:** Rekomendasi keamanan untuk tahap integrasi backend (Bagian 6).

#### 7. RBAC dan Outlet Access (Q19–Q21)

**Q19. Bagaimana pembagian hak akses antara Super Admin dan Admin Cabang yang direncanakan?**
1. **Jawaban singkat:** Super Admin bisa mengakses seluruh outlet dan keuangan pusat, sedangkan Admin Cabang hanya bisa mengakses transaksi dan operasional outlet yang ditugaskan kepadanya.
2. **Penjelasan detail:** Tabel `roles` dan `user_outlets` di PostgreSQL sudah disiapkan untuk menyimpan relasi user ke outlet tertentu.
3. **Konteks project:** Saat ini belum diimplementasikan di frontend; seluruh user masih melihat semua outlet dan halaman Keuangan.

**Q20. Apakah menyembunyikan menu Keuangan di React saja sudah cukup untuk membatasi Admin Cabang?**
1. **Jawaban singkat:** Tidak cukup; itu hanya untuk tampilan UI. Pembatasan wajib ditegakkan di backend API.
2. **Penjelasan detail:** User yang paham teknis bisa memanggil endpoint API secara langsung lewat Postman/cURL. Backend harus memverifikasi `role` dan `outletIds` dari JWT di setiap request (`403 Forbidden` jika tidak berhak).
3. **Konteks project:** Rancangan middleware RBAC & OBAC pada Bagian 6.

**Q21. Bagaimana frontend saat ini memfilter data antar-outlet agar tidak bocor?**
1. **Jawaban singkat:** Menggunakan fungsi `isOutletMatch()` dengan pencocokan ketat dan aturan khusus untuk pengeluaran `Semua Outlet`.
2. **Penjelasan detail:** Pengeluaran bertanda `Semua Outlet` hanya dihitung ketika filter global `Semua Outlet` aktif, sehingga pengeluaran pusat tidak mengotori laporan laba rugi cabang seperti `Stand 1` atau `Stand 2`.
3. **Konteks project:** `isOutletMatch` di `outletStore.ts` (teruji di `test_tahap2_2_high_fixes.ts`).

#### 8. React dan Streamlit (Q22–Q24)

**Q22. Kenapa tidak membuat semua chart analitik lanjutan langsung di React saja, kenapa pakai Streamlit?**
1. **Jawaban singkat:** Supaya tugas operasional POS di React tetap ringan, sementara analisis data mendalam & *forecasting* dikerjakan tim Data Science di ekosistem Python/Streamlit.
2. **Penjelasan detail:** React fokus pada transaksi cepat harian, sedangkan Streamlit mempermudah tim Data Science mengolah data dengan Pandas/Scikit-learn tanpa harus menulis ulang algoritma statistik di JavaScript.
3. **Konteks project:** Pembagian peran Dashboard Operasional (`DashboardPage.tsx`) vs Analitik (`AnalitikPage.tsx`).

**Q23. Apakah halaman `AnalitikPage` di React saat ini sudah menampilkan dashboard Streamlit?**
1. **Jawaban singkat:** Belum; halaman dan kontainer `iframe`-nya sudah siap di `/analitik`, namun saat ini menampilkan status *Menunggu Integrasi* karena server Streamlit belum di-deploy dan `VITE_ANALYTICS_DASHBOARD_URL` masih kosong.
2. **Penjelasan detail:** Kami juga menambahkan validasi URL (`https:` atau `localhost`) dan deteksi status koneksi jujur agar halaman tidak menampilkan status palsu.
3. **Konteks project:** `frontend/src/pages/AnalitikPage.tsx` dan `frontend/.env.example`.

**Q24. Bagaimana cara agar Streamlit bisa membaca data transaksi dari React?**
1. **Jawaban singkat:** Tidak bisa langsung dari `localStorage` React; React harus menyimpan transaksi ke PostgreSQL lewat backend terlebih dahulu, baru Streamlit membaca dari PostgreSQL yang sama.
2. **Penjelasan detail:** Karena Streamlit berjalan di server Python terpisah, ia memerlukan sumber data terpusat (PostgreSQL read-only views atau REST API).
3. **Konteks project:** Arsitektur `React → Backend API → PostgreSQL → Streamlit` (Bagian 7).

#### 9. Data Science & Business Logic (Q25–Q27)

**Q25. Bagaimana penanganan `extraFee` (ongkir WhatsApp) agar tidak mengacaukan analisis profitabilitas Data Science?**
1. **Jawaban singkat:** `extraFee` dipisahkan dari `productSales` dan tidak dimasukkan ke HPP maupun `grossProfit` produk; ongkir dicatat sebagai pendapatan operasional lainnya, sedangkan bensin/parkir aktual dicatat di Pengeluaran.
2. **Penjelasan detail:** Karena pengantaran dilakukan internal (keluarga), biaya bensin aktual tidak selalu sama dengan ongkir pelanggan. Dengan memisahkan keduanya, analisis margin produk tetap murni dan laba bersih usaha tetap akurat.
3. **Konteks project:** `operationalMetrics.ts`, `transactionCalculations.ts`, `KeuanganPage.tsx`, `LaporanPage.tsx`, `ExportReportModal.tsx`.

**Q26. Bagaimana sistem memastikan data QRIS tidak membuat selisih antara omzet penjualan dan saldo bank/QRIS?**
1. **Jawaban singkat:** Sistem menyimpan 3 angka eksplisit: `qrisGross` (dibayar pelanggan), `qrisAdminFee` (potongan MDR), dan `qrisNet` (uang bersih masuk ke `saldo_qris`).
2. **Penjelasan detail:** Grafik arus kas dan saldo akun bertambah sebesar `qrisNet`, sedangkan laporan omzet penjualan tetap mencatat nilai bruto transaksi, dan jika terjadi refund pelanggan tetap menerima `totalAmount` penuh.
3. **Konteks project:** `validateAndComputeQrisPayment` (`transactionCalculations.ts`) & `getTransactionCashInflow` (`operationalMetrics.ts`).

**Q27. Bagaimana mencegah transaksi di batas pergantian jam atau hari terhitung dua kali di grafik?**
1. **Jawaban singkat:** Menggunakan interval setengah terbuka `[start, endExclusive)` via helper `isWithinHalfOpenInterval()`.
2. **Penjelasan detail:** Batas awal slot bersifat inklusif (`>=`) dan batas akhir bersifat eksklusif (`<`), sehingga transaksi tepat pukul `06:00:00.000` hanya masuk slot `06:00–09:00`, dan transaksi `23:59:59.999` tetap masuk slot terakhir hari itu sebelum `00:00:00.000` hari berikutnya.
3. **Konteks project:** `isWithinHalfOpenInterval()` di `operationalMetrics.ts`, dipakai di Dashboard, Keuangan, dan Laporan.

#### 10. Testing dan Deployment (Q28–Q30)

**Q28. Pengujian apa saja yang sudah dilakukan di frontend sejauh ini?**
1. **Jawaban singkat:** TypeScript check (`tsc --noEmit`), production build (`vite build`), SSR render check seluruh halaman, serta 8 skrip uji regresi logika bisnis (QRIS, refund, ongkir, outlet, interval grafik, proteksi hapus, Analitik).
2. **Penjelasan detail:** Seluruh skrip uji logika lolos 100%, namun masih berjalan sebagai skrip sementara (`npx tsx` di scratch) dan belum ada pengujian interaktif browser penuh untuk viewport tablet/mobile.
3. **Konteks project:** Ringkasan verifikasi di Bagian 9.

**Q29. Apa yang belum teruji dan menjadi fokus sebelum produksi?**
1. **Jawaban singkat:** Pengujian visual & interaksi langsung di browser mobile/tablet, cetak nota fisik/PDF di browser, serta pengujian integrasi API frontend–backend–PostgreSQL.
2. **Penjelasan detail:** Saat ini Chrome DevTools remote debugging belum terhubung di environment pengembangan sehingga inspeksi viewport mobile interaktif masih berstatus *Belum Terverifikasi*.
3. **Konteks project:** Poin `FE-11` dan `FE-09` pada audit IST.

**Q30. Bagaimana rencana deployment frontend, backend, database, dan Streamlit nanti?**
1. **Jawaban singkat:** Keempatnya di-deploy sebagai layanan terpisah yang saling terhubung melalui environment variable HTTPS (`VITE_API_BASE_URL` untuk backend dan `VITE_ANALYTICS_DASHBOARD_URL` untuk Streamlit).
2. **Penjelasan detail:** React build (`dist/`) disajikan sebagai static/CDN web, backend API + PostgreSQL berjalan di server/cloud terproteksi, dan Streamlit berjalan di container Python dengan header `CSP frame-ancestors` yang mengizinkan origin frontend React.
3. **Konteks project:** `frontend/.env.example` dan arsitektur Bagian 7 & 10.

---

### C. Glosarium Istilah Teknis

| Istilah | Penjelasan Sederhana & Analogi | Contoh di Jajanan Kiyaku |
|---|---|---|
| **SPA (Single Page Application)** | Web app yang hanya memuat 1 halaman HTML awal, lalu berpindah tampilan via JavaScript tanpa *reload* penuh (seperti aplikasi desktop/HP). | Berpindah dari `/dashboard` ke `/transaksi` di `App.tsx` terasa instan tanpa kedip halaman. |
| **Component** | Potongan bangunan UI yang berdiri sendiri dan bisa dipakai ulang (seperti cetakan kue). | `ProductCard`, `PrimaryButton`, `NewTransactionModal`. |
| **Props** | Data atau fungsi yang dikirim dari komponen induk ke komponen anak (seperti bahan yang dimasukkan ke cetakan). | `<DashboardPage onOpenAiAssistant={...} />`. |
| **Hooks** | Fungsi khusus React (`useState`, `useEffect`, `useMemo`, atau custom hook `useTransactionStore`) untuk menyimpan state dan efek samping di komponen fungsional. | `useTransactionStore()` di `KeuanganPage.tsx`. |
| **State** | Data yang bisa berubah seiring interaksi pengguna (seperti isi keranjang belanja kasir saat ini). | `cartItems`, `discountValueInput` di `NewTransactionModal.tsx`. |
| **Store** | Gudang penyimpanan state terpusat di frontend yang bisa diakses banyak halaman sekaligus. | `transactionStore.ts`, `productStore.ts`, `outletStore.ts`. |
| **State Management** | Cara aplikasi mengatur, memperbarui, dan menyinkronkan perubahan data ke seluruh tampilan UI. | Pola Observer (`subscribe`/`notify`) pada store + hooks. |
| **LocalStorage** | Penyimpanan data kecil di dalam browser pengguna yang tidak hilang meski halaman di-refresh (seperti buku catatan pribadi di meja kasir). | Key `kiyaku_transactions_v1` menyimpan riwayat pesanan di browser. |
| **REST API** | Jembatan komunikasi standar antara frontend dan backend menggunakan HTTP/JSON (seperti pelayan yang mengantar pesanan dari kasir ke dapur/gudang). | Rancangan `POST /api/v1/transactions`. |
| **Endpoint** | Alamat URL spesifik pada backend untuk melakukan satu tugas tertentu. | `/api/v1/products`, `/api/v1/auth/login`. |
| **HTTP Method** | Jenis perintah pada API: `GET` (ambil data), `POST` (buat baru), `PATCH`/`PUT` (ubah), `DELETE` (hapus). | `POST` untuk simpan transaksi baru; `GET` untuk ambil laporan. |
| **Request dan Response** | *Request* adalah permintaan yang dikirim frontend ke server; *Response* adalah jawaban/data yang dikirim balik oleh server. | Request buat transaksi → Response status 201 + data transaksi tersimpan. |
| **Axios** | Library JavaScript untuk mengirim HTTP Request ke API dengan fitur lebih rapi daripada `fetch` bawaan. | `apiClient` di `frontend/src/services/api.ts`. |
| **Interceptor** | Penjaga gerbang pada Axios yang otomatis mencegat setiap Request (mis. menempelkan token login) atau Response (mis. menangani error `401`). | `apiClient.interceptors.response.use(...)` di `api.ts`. |
| **JWT (JSON Web Token)** | Kartu identitas digital bertanda tangan kriptografi dari server yang membuktikan user sudah login dan siapa rolenya. | Token yang akan dikembalikan saat `POST /api/v1/auth/login`. |
| **Access Token** | Tiket masuk berumur singkat (mis. 15–60 menit) yang dikirim di setiap request API agar server tahu identitas pengirimnya. | Header `Authorization: Bearer <accessToken>`. |
| **Refresh Token** | Tiket cadangan berumur lebih panjang untuk meminta Access Token baru tanpa menyuruh kasir login ulang terus-menerus. | Disimpan aman di HttpOnly Cookie saat backend aktif. |
| **Authentication** | Proses memverifikasi **siapa** pengguna (cek email & password saat login). | `LoginPage.tsx` → nanti memanggil `/api/v1/auth/login`. |
| **Authorization** | Proses memverifikasi **apa yang boleh dilakukan** pengguna setelah login. | Kasir cabang tidak boleh membuka menu Keuangan Pusat. |
| **RBAC (Role-Based Access Control)** | Pembatasan hak akses berdasarkan peran/jabatan pengguna. | Role `Super Admin` vs `Admin`. |
| **Outlet-Based Access Control** | Pembatasan hak akses data berdasarkan cabang/outlet yang ditugaskan ke pengguna tersebut. | Admin `Stand 1` hanya boleh melihat transaksi `Stand 1` (tabel `user_outlets`). |
| **Middleware** | Lapisan kode perantara di backend yang memeriksa token dan hak akses *sebelum* request masuk ke logika utama endpoint. | Middleware JWT & cek `outletId` sebelum query transaksi. |
| **ORM (Object-Relational Mapping)** | Alat di backend (mis. Prisma, Drizzle, SQLAlchemy) yang menerjemahkan tabel SQL menjadi objek kode agar query lebih aman dan rapi. | Pemetaan tabel `public.transactions` ke objek backend. |
| **Database Transaction** | Pengelompokan beberapa perintah database menjadi satu paket "semua berhasil atau semua batal". | Insert `transactions` + `payments` + update `accounts` saat pembayaran. |
| **Atomicity** | Sifat transaksi database yang tidak bisa berjalan setengah-setengah (prinsip *all-or-nothing*). | Mencegah saldo `kas_tunai` bertambah jika pencatatan transaksi gagal. |
| **CORS (Cross-Origin Resource Sharing)** | Aturan keamanan browser yang mengatur apakah sebuah domain frontend boleh mengakses API atau resource di domain/port lain. | Browser memblokir `fetch` ke URL Streamlit lintas origin jika server tidak mengirim header izin CORS. |
| **Iframe** | Elemen HTML untuk menyematkan/menampilkan halaman web lain di dalam halaman web kita (seperti layar TV di dalam ruangan). | `AnalitikPage.tsx` menyematkan dashboard Streamlit via `<iframe src={...} />`. |
| **Caching** | Menyimpan hasil perhitungan/query sementara agar tidak perlu menghitung ulang terus-menerus dari awal. | `@st.cache_data` di Streamlit atau memoization `useMemo` di React. |
| **Data Warehouse** | Gudang data terpusat berskala besar yang menggabungkan histori data dari berbagai sumber untuk keperluan analitik jangka panjang. | Tahap lanjutan jika data POS, stok, dan eksternal digabung skala besar. |
| **Data Mart** | Bagian kecil dari Data Warehouse (atau tabel/view ringkas) yang disiapkan khusus untuk satu kebutuhan analisis tertentu. | View SQL khusus penjualan & margin untuk dikonsumsi Streamlit. |
| **Unit Testing** | Menguji satu fungsi atau rumus kecil secara terisolasi. | Menguji `validateAndComputeQrisPayment(50000, '350') === 49650`. |
| **Integration Testing** | Menguji apakah beberapa modul/komponen bekerja selaras saat digabungkan (mis. frontend + API + database). | Menguji alur buat transaksi di POS sampai saldo di PostgreSQL bertambah. |
| **E2E (End-to-End) Testing** | Menguji alur lengkap pengguna dari awal sampai akhir di browser nyata (klik tombol, isi form, cek hasil di layar). | Menguji login → buat transaksi QRIS → cek struk → cek Dashboard via Playwright. |
| **Deployment** | Proses menerbitkan aplikasi ke server/cloud agar bisa diakses pengguna secara online. | Deploy hasil `npm run build` (`dist/`) ke hosting/server produksi. |
| **Environment Variable** | Variabel konfigurasi di luar source code (`.env`) yang berbeda antara laptop lokal dan server produksi. | `VITE_ANALYTICS_DASHBOARD_URL` & `VITE_API_BASE_URL` di `.env.example` / `api.ts`. |
