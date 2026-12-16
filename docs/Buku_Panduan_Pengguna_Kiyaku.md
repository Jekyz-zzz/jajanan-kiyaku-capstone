JAJANAN KIYAKU

# BUKU PANDUAN PENGGUNA APLIKASI KIYAKU

Panduan Operasional Harian, Pengelolaan Produk & HPP, Pencatatan Keuangan, Laporan Usaha, dan Dashboard Analitik

| Informasi Dokumen | Keterangan |
| --- | --- |
| Nama Aplikasi | Aplikasi Operasional & Analitik Jajanan Kiyaku |
| Jenis Dokumen | Master Dokumen Buku Panduan Pengguna (Siap Desain Canva) |
| Sasaran Pembaca | Pemilik Usaha, Admin Pusat, dan Petugas Kasir / Operasional |
| Status Sistem Acuan | Frontend Operasional (localStorage) & Dashboard Analitik Streamlit (Supabase PostgreSQL) |
| Tanggal Penyusunan | Desember 2026 |

# Kata Pengantar

Puji syukur kami panjatkan atas tersusunnya Buku Panduan Pengguna Aplikasi Kiyaku. Dokumen ini disusun sebagai acuan praktis bagi pemilik usaha, admin, dan kasir dalam mengoperasikan aplikasi Jajanan Kiyaku secara tertib, konsisten, dan akurat.

Seluruh materi di dalam panduan ini disusun berdasarkan alur kerja nyata di lapangan—mulai dari pengaturan outlet, pencatatan bahan baku dan resep, perhitungan Harga Pokok Penjualan (HPP), pencatatan transaksi kasir, pemantauan keuangan dan laporan usaha, hingga pembacaan grafik analitik.

Selain menjelaskan fitur yang sudah aktif digunakan, buku ini juga menyampaikan secara jujur fitur-fitur yang masih berada pada tahap pengembangan atau menunggu integrasi server agar pengguna tidak keliru dalam mengoperasikan aplikasi.

# Daftar Isi

*(Daftar Isi otomatis tersedia di dokumen Word)*

# Tentang Aplikasi Kiyaku

Aplikasi Kiyaku adalah sistem digital yang dirancang khusus untuk membantu operasional usaha kuliner Jajanan Kiyaku. Aplikasi ini menggabungkan pencatatan operasional harian (kasir, stok bahan baku, resep, keuangan, dan laporan) dengan dashboard analitik visual untuk membantu pemilik usaha mengambil keputusan.

# Tujuan dan Ruang Lingkup Panduan

- Memberikan petunjuk langkah demi langkah yang mudah diikuti oleh pengguna non-teknis.
- Menjelaskan keterkaitan antarfitur mulai dari bahan baku, resep, HPP, transaksi POS, hingga laporan keuangan.
- Membedakan secara jelas fitur yang sudah berjalan aktif dan fitur yang masih dalam tahap pengembangan.
- Menjadi master naskah yang rapi dan terstruktur sebelum ditata secara visual di Canva.
# Mengenal Dua Bagian Aplikasi: Operasional dan Analitik

Aplikasi Kiyaku memiliki dua bagian utama yang saling melengkapi tetapi memiliki fungsi dan sumber data berbeda:

| Aspek | Aplikasi Operasional (React) | Dashboard Analitik (Streamlit — Menu Analitik) |
| --- | --- | --- |
| Tujuan Utama | Mencatat aktivitas harian kasir, produk, bahan baku, pengeluaran, dan laporan berjalan. | Mengeksplorasi data historis buku kas usaha dalam grafik interaktif. |
| Sumber Data Saat Ini | Penyimpanan lokal browser (localStorage) pada perangkat yang digunakan. | Database PostgreSQL Supabase (tabel public.analytics_financial_entries) atau file CSV/XLSX unggahan manual. |
| Contoh Aktivitas | Buat pesanan baru, bayar Tunai/QRIS, catat pengeluaran, hitung HPP, unduh laporan. | Melihat tren omzet bulanan, kontribusi tiap lokasi, 10 pos pengeluaran terbesar, dan buku kas. |

# Catatan Kondisi Sistem Saat Ini

Sebelum menggunakan aplikasi, pengguna perlu memahami kondisi sistem pada versi saat ini:

- Seluruh data operasional (outlet, bahan baku, produk, transaksi, akun kas, mutasi, dan pengeluaran) tersimpan di browser perangkat (localStorage), belum tersinkronisasi ke server database backend.
- Karena data operasional tersimpan di browser masing-masing perangkat, membersihkan data browser atau berpindah perangkat akan membuat data operasional tidak otomatis terbawa.
- Dashboard Analitik pada menu Analitik sudah terhubung secara baca-saja (read-only) ke database historis PostgreSQL di Supabase.
- Fitur Login, Aktivasi Akun, Lupa Kata Sandi, Manajemen Akun persisten, Tutup Kas Harian, dan tanya-jawab keuangan live pada Asisten Usaha masih menunggu integrasi layanan backend.
# BAB I — MEMULAI PENGGUNAAN KIYAKU

Bab ini membantu pengguna mengenal tampilan dasar aplikasi Kiyaku, cara berpindah antarhalaman, memilih outlet aktif, mengatur profil, serta memahami status fitur login dan logout saat ini.

## 1.1 Mengenal Tampilan Aplikasi

**1. Tujuan:** Memahami area kerja utama aplikasi Kiyaku saat pertama kali dibuka.

**2. Persiapan:** Browser modern (Chrome/Edge) sudah terbuka pada alamat aplikasi Kiyaku.

3. Langkah Penggunaan:

1. Buka aplikasi Kiyaku di browser.

2. Amati bagian atas layar (Header) yang berisi logo Kiyaku, menu navigasi utama, pemilih outlet aktif, tombol + Pesanan Baru, dan ikon profil.

3. Amati area konten utama di tengah layar yang menampilkan ringkasan Dashboard.

4. Perhatikan tombol bulat Asisten Usaha di pojok kanan bawah layar.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot layar penuh halaman /dashboard pada tampilan desktop yang menampilkan header, pemilih outlet, kartu ringkasan, dan grafik penjualan.*

*Gambar 1.1 — Tampilan Awal Halaman Dashboard Aplikasi Kiyaku*

**5. Hasil:** Pengguna dapat mengenali posisi menu utama, tombol aksi cepat, dan area informasi.

**6. Catatan:** Pada tampilan awal saat ini, aplikasi langsung membuka halaman Dashboard tanpa meminta login server karena layanan autentikasi backend belum aktif.

## 1.2 Mengenal Navigasi

**1. Tujuan:** Berpindah antarhalaman operasional dengan cepat baik di komputer maupun ponsel.

**2. Persiapan:** Aplikasi sudah terbuka pada halaman mana pun.

3. Langkah Penggunaan:

1. Pada layar komputer (desktop), klik salah satu tab menu di bilah atas: Dashboard, Produk & HPP, Transaksi, Keuangan, Laporan, atau Analitik.

2. Untuk membuka Kelola Outlet atau Manajemen Akun, klik ikon/nama profil di pojok kanan atas lalu pilih menu yang diinginkan.

3. Pada layar ponsel (mobile), gunakan bilah navigasi bawah untuk akses cepat atau ketuk tombol menu garis tiga (hamburger) untuk melihat seluruh daftar halaman.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot bilah navigasi atas (desktop) dan popover menu profil yang menampilkan opsi Kelola Outlet serta Manajemen Akun.*

*Gambar 1.2 — Menu Navigasi Desktop dan Tampilan Menu Mobile*

**5. Hasil:** Halaman berpindah secara instan tanpa memuat ulang seluruh browser.

**6. Catatan:** Saat ini seluruh menu dapat dibuka langsung karena pembatasan hak akses per peran (role) belum diterapkan oleh server backend.

## 1.3 Memilih Outlet Aktif

**1. Tujuan:** Menyaring data Dashboard, Transaksi, Keuangan, dan Laporan berdasarkan cabang/outlet tertentu atau gabungan semua outlet.

**2. Persiapan:** Minimal satu outlet sudah tersedia pada daftar outlet.

3. Langkah Penggunaan:

1. Klik dropdown Pemilih Outlet di bilah navigasi atas.

2. Pilih 'Semua Outlet' untuk melihat gabungan seluruh cabang, atau pilih nama outlet tertentu (misalnya Pusat, Kerkof, atau CFD).

3. Periksa kembali angka ringkasan dan daftar transaksi yang ditampilkan.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot dropdown pemilih outlet di TopNavigation saat terbuka menampilkan pilihan Semua Outlet dan daftar cabang.*

*Gambar 1.3 — Dropdown Pemilih Outlet Aktif di Header*

**5. Hasil:** Seluruh angka ringkasan, grafik, dan tabel pada halaman operasional langsung menyesuaikan outlet yang dipilih.

**6. Catatan:** Pilihan outlet aktif tersimpan otomatis di browser (localStorage) sehingga tetap diingat saat halaman dimuat ulang.

## 1.4 Mengenal Profil dan Pengaturan

**1. Tujuan:** Memperbarui identitas pengguna dan preferensi tampilan aplikasi di perangkat lokal.

**2. Persiapan:** Aplikasi sudah terbuka dan pengguna berada di halaman operasional.

3. Langkah Penggunaan:

1. Klik ikon profil di pojok kanan atas layar.

2. Pilih 'Profil Saya' untuk melihat atau mengubah nama, email, nomor HP, kota, atau foto profil, lalu klik 'Simpan Perubahan' dan konfirmasi 'Ya, simpan'.

3. Untuk pengaturan tampilan/cetak nota otomatis, buka menu 'Pengaturan' dari popover profil, ubah opsi yang diinginkan, lalu klik 'Simpan Pengaturan'.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot jendela Modal Profil Saya (tab Informasi Profil) dan Modal Pengaturan.*

*Gambar 1.4 — Modal Profil Saya dan Modal Pengaturan*

**5. Hasil:** Perubahan profil dan pengaturan tersimpan di browser dan langsung diperbarui pada tampilan header.

**6. Catatan:** Tab ubah kata sandi pada Profil Saya bersifat antarmuka lokal dan belum mengubah kata sandi pada server backend.

## 1.5 Login dan Logout (Status Implementasi Saat Ini)

**1. Tujuan:** Memahami cara keluar dari sesi simulasi dan kondisi halaman Login saat backend belum terhubung.

**2. Persiapan:** Pengguna sedang berada di halaman operasional.

3. Langkah Penggunaan:

1. Untuk keluar ke halaman Login, klik ikon profil di pojok kanan atas lalu pilih 'Keluar' dan konfirmasi pada dialog yang muncul.

2. Aplikasi akan mengarahkan layar ke halaman /login.

3. Jika mencoba masuk kembali melalui form Login dengan mengisi email/HP dan kata sandi (minimal 6 karakter), klik tombol Masuk.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot halaman /login beserta pesan pemberitahuan ketika tombol Masuk ditekan.*

*Gambar 1.5 — Halaman Login dan Pesan Status Layanan Autentikasi*

**5. Hasil:** Sistem memvalidasi format email/HP dan panjang sandi, lalu menampilkan pesan bahwa layanan autentikasi backend belum tersedia sehingga kredensial belum dapat diverifikasi.

**6. Catatan:** Data operasional yang sudah dicatat di localStorage tidak terhapus saat pengguna menekan Keluar. Halaman Aktivasi Akun (/activate-account) dan Lupa Kata Sandi (/forgot-password) juga masih menunggu integrasi backend.

# BAB II — MENGELOLA DATA DASAR

Data dasar merupakan fondasi sebelum transaksi penjualan dicatat. Perubahan harga bahan baku akan memengaruhi perhitungan HPP produk, dan daftar outlet memengaruhi pencatatan transaksi serta laporan.

## 2.1 Mengelola Outlet

**1. Tujuan:** Menambah, mengubah, menonaktifkan, atau menghapus data cabang usaha.

**2. Persiapan:** Buka menu Profil → Kelola Outlet (rute /kelola-gerai atau /kelola-outlet).

3. Langkah Penggunaan:

1. Klik tombol '+ Tambah Outlet' untuk mendaftarkan cabang baru.

2. Isi nama outlet, tipe (Pusat/Cabang), alamat, kota, dan penanggung jawab, lalu simpan.

3. Gunakan tombol ikon lihat detail, edit, nonaktifkan/aktifkan, atau hapus pada kartu/baris outlet yang ingin diubah.

4. Konfirmasi tindakan pada dialog yang muncul di tengah layar.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot halaman Kelola Outlet yang menampilkan daftar gerai dan tombol Tambah Outlet.*

*Gambar 2.1 — Halaman Kelola Outlet dan Modal Tambah/Edit Outlet*

**5. Hasil:** Outlet baru langsung muncul pada daftar dan tersedia di dropdown Pemilih Outlet di bagian atas aplikasi.

**6. Catatan:** Nonaktifkan outlet yang sudah tidak beroperasi daripada menghapusnya jika outlet tersebut masih ingin dijadikan referensi histori.

## 2.2 Mengenal Bahan Baku

**1. Tujuan:** Melihat daftar seluruh bahan baku, stok, satuan dasar, dan harga satuan terkini.

**2. Persiapan:** Buka menu Produk & HPP pada navigasi atas.

3. Langkah Penggunaan:

1. Pada halaman Produk & HPP (/produk-hpp), klik tab 'Bahan Baku'.

2. Gunakan kotak pencarian atau filter kategori untuk menemukan bahan tertentu.

3. Perhatikan informasi harga beli terakhir, satuan beli, dan biaya per satuan dasar (misalnya per gram atau per ml).

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot halaman /produk-hpp dengan tab Bahan Baku aktif.*

*Gambar 2.2 — Tab Bahan Baku pada Halaman Produk & HPP*

**5. Hasil:** Daftar bahan baku tampil lengkap beserta biaya per satuan dasarnya.

**6. Catatan:** Biaya per satuan dasar inilah yang dipakai sistem saat menghitung HPP resep produk.

## 2.3 Menambahkan dan Mengubah Bahan Baku

**1. Tujuan:** Mendaftarkan bahan baku baru atau memperbaiki data bahan yang sudah ada.

**2. Persiapan:** Berada di halaman Produk & HPP → tab Bahan Baku.

3. Langkah Penggunaan:

1. Klik tombol '+ Tambah Bahan Baku'.

2. Masukkan nama bahan, kategori, harga beli, jumlah beli, satuan beli (mis. kg, gram, liter, ml, pcs), serta stok awal bila diperlukan.

3. Klik Simpan untuk menambahkan bahan baku ke daftar.

4. Untuk mengubah data bahan yang sudah ada, klik tombol Edit pada baris bahan tersebut.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot modal form tambah bahan baku yang memperlihatkan input satuan dan harga beli.*

*Gambar 2.3 — Modal Form Tambah/Edit Bahan Baku*

**5. Hasil:** Bahan baku baru tersimpan di browser dan siap dipilih sebagai komponen resep produk.

**6. Catatan:** Pastikan satuan beli sesuai dengan kemasan saat membeli agar konversi otomatis ke gram/ml akurat.

## 2.4 Memperbarui Harga Bahan Baku

**1. Tujuan:** Mencatat kenaikan atau penurunan harga beli bahan baku sekaligus memperbarui HPP produk terkait secara otomatis.

**2. Persiapan:** Bahan baku sudah terdaftar pada tab Bahan Baku.

3. Langkah Penggunaan:

1. Pada baris bahan baku yang harganya berubah, klik tombol 'Update Harga'.

2. Masukkan harga beli terbaru, jumlah beli, dan satuannya.

3. Simpan perubahan harga.

4. Klik tombol 'Riwayat Harga' pada bahan yang sama jika ingin melihat catatan perubahan harga sebelumnya.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot modal Update Harga Bahan Baku dan modal Riwayat Harga.*

*Gambar 2.4 — Modal Update Harga Bahan Baku dan Riwayat Harga*

**5. Hasil:** Sistem menyimpan riwayat perubahan harga dan secara otomatis menghitung ulang HPP seluruh produk yang menggunakan bahan tersebut.

**6. Catatan:** Transaksi penjualan lama tetap aman karena menyimpan snapshot HPP saat transaksi terjadi.

## 2.5 Mengenal Produk

**1. Tujuan:** Melihat katalog produk yang dijual beserta harga jual offline, harga jual online, HPP, dan margin keuntungan.

**2. Persiapan:** Buka menu Produk & HPP → tab Produk.

3. Langkah Penggunaan:

1. Lihat daftar produk dalam tampilan Grid (kartu) atau Tabel menggunakan tombol pengubah tampilan.

2. Gunakan kotak pencarian 'Cari nama produk cemilan...' atau filter kategori untuk menyaring daftar.

3. Klik salah satu produk untuk membuka detail HPP, resep, dan marginnya.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot halaman /produk-hpp tab Produk dalam tampilan grid/kartu.*

*Gambar 2.5 — Tab Produk pada Halaman Produk & HPP*

**5. Hasil:** Pengguna dapat memantau produk mana yang memiliki margin sehat atau margin tipis.

**6. Catatan:** Produk yang dinonaktifkan tetap ada di daftar produk nonaktif tetapi tidak muncul saat membuat pesanan baru.

## 2.6 Menambahkan dan Mengedit Produk

**1. Tujuan:** Menambah menu baru atau memperbarui informasi produk yang dijual.

**2. Persiapan:** Bahan baku yang diperlukan dalam resep sebaiknya sudah terdaftar.

3. Langkah Penggunaan:

1. Pada tab Produk, klik tombol '+ Tambah Produk'.

2. Isi nama produk, kategori, satuan jual, metode HPP (FIXED atau CUSTOM), lalu lanjutkan ke pengisian resep dan harga jual.

3. Klik Simpan setelah seluruh kolom wajib terisi.

4. Untuk mengubah produk, klik ikon Edit pada kartu/baris produk.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot modal form produk bagian informasi dasar dan pilihan metode HPP.*

*Gambar 2.6 — Modal Form Tambah/Edit Produk*

**5. Hasil:** Produk baru langsung muncul di katalog dan siap dipilih di halaman Transaksi POS.

**6. Catatan:** Jika produk sudah pernah memiliki riwayat transaksi, sistem akan memblokir penghapusan permanen dan mengarahkan pengguna untuk menonaktifkan produk saja agar riwayat struk tetap utuh.

## 2.7 Mengelola Resep dan Komponen Produk

**1. Tujuan:** Menyusun komposisi bahan baku untuk setiap porsi produk agar HPP terhitung otomatis.

**2. Persiapan:** Sedang membuka form Tambah/Edit Produk dan bahan baku sudah tersedia.

3. Langkah Penggunaan:

1. Pada bagian Resep / Komponen di form produk, pilih bahan baku dari daftar.

2. Masukkan takaran pemakaian per porsi beserta satuannya (misalnya gram atau ml).

3. Tambahkan seluruh bahan yang dipakai hingga komposisi lengkap, lalu isi biaya kemasan dan biaya operasional per porsi bila ada.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot bagian pengisian resep bahan baku, biaya kemasan, dan biaya operasional di dalam modal produk.*

*Gambar 2.7 — Bagian Input Resep dan Komponen pada Form Produk*

**5. Hasil:** Total biaya bahan, kemasan, dan operasional langsung dijumlahkan menjadi HPP per unit.

**6. Catatan:** Perubahan takaran atau bahan di resep akan langsung memperbarui nilai HPP produk tersebut.

## 2.8 Memahami Perhitungan HPP

**1. Tujuan:** Memahami cara aplikasi menghitung modal per unit produk secara transparan.

**2. Persiapan:** Produk sudah memiliki resep bahan baku, biaya kemasan, dan biaya operasional.

3. Langkah Penggunaan:

1. Buka Detail Produk pada halaman Produk & HPP.

2. Periksa rincian perhitungan: Total Biaya Bahan Baku (hasil konversi satuan) + Biaya Kemasan + Biaya Operasional.

3. Bandingkan nilai HPP per unit dengan harga jual untuk melihat persentase margin keuntungan.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot modal detail produk yang menampilkan rincian HPP dan margin keuntungan.*

*Gambar 2.8 — Modal Detail Produk dan Rincian Perhitungan HPP*

**5. Hasil:** Pengguna mengetahui modal pasti setiap porsi sebelum menetapkan harga jual.

**6. Catatan:** Rumus yang digunakan sistem: HPP per unit = Jumlah (Takaran Konversi × Biaya Satuan Bahan) + Biaya Kemasan + Biaya Operasional.

## 2.9 Mengelola Harga Jual Offline dan Online

**1. Tujuan:** Menetapkan harga jual berbeda untuk saluran penjualan langsung (Offline) dan saluran daring (Online).

**2. Persiapan:** Nilai HPP produk sudah diketahui.

3. Langkah Penggunaan:

1. Buka form Tambah atau Edit Produk.

2. Masukkan Harga Jual Offline (mis. untuk kasir toko/CFD) dan Harga Jual Online (mis. GoFood/GrabFood/WhatsApp).

3. Periksa estimasi laba kotor dan margin yang tampil otomatis, lalu klik Simpan.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot input harga jual offline dan online beserta indikator margin pada modal produk.*

*Gambar 2.9 — Bagian Pengaturan Harga Jual Offline dan Online*

**5. Hasil:** Harga yang sesuai saluran akan otomatis dipakai ketika kasir memilih channel Offline atau Online pada saat membuat pesanan baru.

**6. Catatan:** Menetapkan harga online terpisah membantu menjaga margin tetap aman saat ada potongan platform atau biaya pengemasan tambahan.

# BAB III — MELAKUKAN TRANSAKSI PENJUALAN

Bab ini menjelaskan seluruh alur kasir (Point of Sale / POS), mulai dari membuat pesanan baru, menyimpan draft, menerima pembayaran Tunai/QRIS/Transfer, mencetak struk, hingga pembatalan dan refund.

## 3.1 Mengenal Halaman POS (Transaksi)

**1. Tujuan:** Memantau daftar pesanan, kartu ringkasan penjualan, dan memulai pencatatan pesanan baru.

**2. Persiapan:** Minimal satu outlet dan satu produk aktif sudah tersedia.

3. Langkah Penggunaan:

1. Klik menu 'Transaksi' di bilah navigasi atas (/transaksi).

2. Lihat kartu ringkasan di bagian atas (Total Penjualan, Offline, Online, Total Pesanan).

3. Gunakan kolom pencarian atau filter status untuk melihat pesanan yang sedang berjalan, draft, selesai, dibatalkan, atau refund.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot halaman /transaksi secara penuh yang memperlihatkan kartu ringkasan, filter status, dan tabel daftar transaksi.*

*Gambar 3.1 — Halaman Transaksi (POS)*

**5. Hasil:** Pengguna dapat melihat seluruh aktivitas penjualan sesuai outlet dan periode yang dipilih.

**6. Catatan:** Klik pada salah satu kartu ringkasan di atas dapat digunakan untuk menyaring daftar transaksi dengan cepat.

## 3.2 Membuat Pesanan Baru

**1. Tujuan:** Membuka form pencatatan pesanan pelanggan baru.

**2. Persiapan:** Pengguna berada di halaman mana pun (melalui tombol header) atau di halaman Transaksi.

3. Langkah Penggunaan:

1. Klik tombol '+ Pesanan Baru' di header atas atau di halaman Transaksi.

2. Pilih Outlet tempat transaksi berlangsung.

3. Pilih Kategori Channel (Offline Store atau Online Store) dan sumber pesanan (mis. Kasir Toko, Dine-In, Takeaway, WhatsApp, GoFood, GrabFood, ShopeeFood).

4. Isi nama pelanggan dan catatan pesanan bila diperlukan.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot bagian atas Modal Pesanan Baru yang menampilkan pilihan outlet, channel, dan nama pelanggan.*

*Gambar 3.2 — Modal Pesanan Baru (Pemilihan Outlet dan Channel)*

**5. Hasil:** Form siap menerima pilihan produk sesuai harga channel yang dipilih.

**6. Catatan:** Nama pelanggan dan nomor kontak opsional untuk pesanan toko, namun sangat membantu untuk pesanan WhatsApp/katering.

## 3.3 Memilih Produk dan Jumlah Pesanan

**1. Tujuan:** Menambahkan item menu beserta jumlah porsi ke dalam keranjang pesanan.

**2. Persiapan:** Modal Pesanan Baru sudah terbuka dan channel sudah dipilih.

3. Langkah Penggunaan:

1. Cari dan klik produk aktif yang dipesan pelanggan.

2. Atur jumlah (kuantitas) pesanan menggunakan tombol tambah (+) atau kurang (-).

3. Periksa subtotal harga per item dan total sementara pesanan.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot daftar produk dan ringkasan item keranjang pada Modal Pesanan Baru.*

*Gambar 3.3 — Pemilihan Produk dan Keranjang pada Modal Pesanan Baru*

**5. Hasil:** Subtotal pesanan terhitung otomatis berdasarkan harga jual produk sesuai channel yang dipilih.

**6. Catatan:** Produk yang berstatus nonaktif tidak akan muncul pada daftar pilihan produk kasir.

## 3.4 Mengatur Diskon dan Ongkir

**1. Tujuan:** Menerapkan potongan harga (nominal atau persen) serta biaya ongkir khusus saluran Online/WhatsApp.

**2. Persiapan:** Minimal satu item produk sudah masuk ke keranjang pesanan.

3. Langkah Penggunaan:

1. Pilih jenis diskon (Nominal Rp atau Persen %) lalu masukkan nilainya jika ada promo/potongan.

2. Khusus pesanan Online Store / WhatsApp dengan pengiriman, masukkan nilai Ongkir (extraFee) pada kolom biaya tambahan.

3. Periksa kembali total akhir yang harus dibayar pelanggan.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot bagian diskon (nominal/persen) dan input ongkir pada Modal Pesanan Baru.*

*Gambar 3.4 — Pengaturan Diskon dan Ongkir pada Modal Pesanan Baru*

**5. Hasil:** Sistem menghitung Penjualan Produk = Subtotal - Diskon (minimal Rp0), dan Total Akhir = Penjualan Produk + Ongkir.

**6. Catatan:** Ongkir (extraFee) dicatat terpisah dari laba produk agar margin penjualan produk pada Dashboard dan Laporan tidak ikut terdistorsi.

## 3.5 Menyimpan Draft Pesanan

**1. Tujuan:** Menyimpan pesanan sementara (belum dibayar/belum selesai) agar dapat dilanjutkan kemudian.

**2. Persiapan:** Pesanan sudah memiliki item produk.

3. Langkah Penggunaan:

1. Pada Modal Pesanan Baru, pilih opsi untuk menyimpan sebagai Draft.

2. Pastikan notifikasi 'Draft pesanan disimpan.' muncul di layar.

3. Untuk melanjutkan draft tersebut, buka halaman Transaksi, klik baris transaksi berstatus Draft, lalu lengkapi atau lanjutkan ke pembayaran.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot tabel transaksi yang menampilkan badge status Draft.*

*Gambar 3.5 — Daftar Transaksi dengan Status Draft*

**5. Hasil:** Pesanan tersimpan dengan status Draft tanpa memengaruhi saldo kas maupun angka penjualan selesai.

**6. Catatan:** Hanya transaksi berstatus Selesai/Lunas yang dihitung ke dalam omzet dan saldo keuangan.

## 3.6 Memproses Pembayaran Tunai

**1. Tujuan:** Menyelesaikan pembayaran pesanan yang dibayar langsung dengan uang tunai.

**2. Persiapan:** Pesanan sudah siap dibayar pada Modal Pesanan Baru atau Modal Detail Struk (untuk pesanan menunggu pembayaran).

3. Langkah Penggunaan:

1. Pilih metode pembayaran 'Tunai'.

2. Periksa kesesuaian nominal yang diterima dari pelanggan.

3. Klik tombol konfirmasi pembayaran / selesaikan pesanan.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot opsi pembayaran Tunai sebelum tombol simpan/bayar ditekan.*

*Gambar 3.6 — Pemilihan Metode Pembayaran Tunai*

**5. Hasil:** Status transaksi menjadi Selesai, dan saldo akun 'Kas Tunai' otomatis bertambah sebesar total transaksi.

**6. Catatan:** Pastikan metode pembayaran sesuai dengan bentuk uang yang diterima agar saldo Kas Tunai tetap cocok dengan uang fisik.

## 3.7 Memproses Pembayaran QRIS

**1. Tujuan:** Mencatat pembayaran via QRIS sekaligus memisahkan potongan biaya admin/MDR QRIS agar saldo QRIS akurat.

**2. Persiapan:** Pelanggan membayar menggunakan scan QRIS.

3. Langkah Penggunaan:

1. Pilih metode pembayaran 'QRIS'.

2. Masukkan nominal Biaya Admin QRIS (MDR) jika ada potongan penyedia QRIS (isi 0 jika tanpa potongan).

3. Periksa nilai Net QRIS yang dihitung otomatis (Total Bayar - Biaya Admin QRIS), lalu selesaikan pembayaran.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot bagian pembayaran QRIS yang memperlihatkan input biaya admin QRIS dan perhitungan nominal net.*

*Gambar 3.7 — Input Pembayaran QRIS dengan Biaya Admin (MDR)*

**5. Hasil:** Status transaksi menjadi Selesai, dan akun 'Saldo QRIS' bertambah sebesar nominal Net (setelah dikurangi admin fee).

**6. Catatan:** Biaya admin QRIS tidak boleh melebihi total tagihan pelanggan.

## 3.8 Memproses Pembayaran Transfer

**1. Tujuan:** Mencatat pembayaran pesanan melalui transfer bank.

**2. Persiapan:** Pelanggan telah melakukan transfer ke rekening usaha.

3. Langkah Penggunaan:

1. Pilih metode pembayaran 'Transfer'.

2. Pastikan bukti transfer dari pelanggan sudah sesuai dengan total tagihan.

3. Klik tombol selesaikan pembayaran.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot opsi pembayaran Transfer pada form pembayaran transaksi.*

*Gambar 3.8 — Pemilihan Metode Pembayaran Transfer*

**5. Hasil:** Status transaksi menjadi Selesai dan saldo akun 'Rekening Bank' bertambah sebesar total tagihan.

**6. Catatan:** Gunakan metode ini hanya untuk pembayaran yang masuk ke rekening bank usaha.

## 3.9 Melihat dan Mencetak Struk

**1. Tujuan:** Menampilkan rincian transaksi lengkap dan mencetak nota/struk belanja pelanggan.

**2. Persiapan:** Transaksi sudah tercatat di halaman Transaksi.

3. Langkah Penggunaan:

1. Pada halaman Transaksi, klik baris transaksi atau ikon detail/struk untuk membuka Modal Detail Struk.

2. Periksa nomor nota, waktu, daftar item, diskon, ongkir, metode bayar, dan total.

3. Klik tombol Cetak Struk untuk membuka dialog cetak browser.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot Modal Detail Struk (ReceiptDetailModal) yang menampilkan rincian pesanan dan tombol aksi.*

*Gambar 3.9 — Modal Detail Struk Transaksi*

**5. Hasil:** Dialog cetak browser terbuka dengan tampilan struk siap cetak/simpan PDF.

**6. Catatan:** Jika fitur 'Cetak Nota Otomatis' diaktifkan di Pengaturan, dialog cetak dapat terbuka otomatis setelah transaksi selesai.

## 3.10 Membatalkan Transaksi dan Melakukan Refund

**1. Tujuan:** Membatalkan pesanan yang belum selesai atau mengembalikan dana pelanggan (refund penuh) untuk transaksi yang sudah lunas.

**2. Persiapan:** Transaksi sudah ada pada daftar di halaman Transaksi.

3. Langkah Penggunaan:

1. Buka Modal Detail Struk pada transaksi yang ingin dibatalkan atau di-refund.

2. Untuk pesanan yang belum selesai (Draft/Menunggu Pembayaran/Diproses), pilih Batalkan Transaksi dan konfirmasi.

3. Untuk transaksi yang sudah Selesai/Lunas, klik tombol Refund, masukkan alasan refund (wajib diisi), lalu konfirmasi pada dialog konfirmasi.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot bagian aksi Refund beserta input alasan refund dan dialog konfirmasinya.*

*Gambar 3.10 — Dialog Konfirmasi Pembatalan dan Form Alasan Refund*

**5. Hasil:** Transaksi berubah status menjadi Dibatalkan atau Refund. Khusus Refund, sistem otomatis mengurangi saldo akun asal sebesar nominal penuh yang dikembalikan ke pelanggan dan mencatat mutasi keluar.

**6. Catatan:** Refund hanya dapat dilakukan 1 (satu) kali per transaksi selesai dan alasan refund wajib diisi.

# BAB IV — MENGELOLA KEUANGAN

Halaman Keuangan menyajikan posisi saldo uang usaha berdasarkan akun penyimpanannya serta mencatat seluruh arus kas masuk dan pengeluaran operasional.

## 4.1 Mengenal Halaman Keuangan

**1. Tujuan:** Memahami ringkasan arus kas, saldo tiap akun, mutasi, dan daftar pengeluaran pada satu halaman.

**2. Persiapan:** Pengguna membuka menu 'Keuangan' di bilah navigasi atas (/keuangan).

3. Langkah Penggunaan:

1. Buka halaman Keuangan.

2. Atur filter periode dan pastikan outlet aktif di header sudah sesuai.

3. Amati bagian kartu saldo akun, grafik arus kas, serta tabel mutasi/pengeluaran di bagian bawah.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot halaman /keuangan secara lengkap.*

*Gambar 4.1 — Tampilan Utama Halaman Keuangan*

**5. Hasil:** Pengguna melihat gambaran menyeluruh uang masuk, uang keluar, dan saldo terkini.

**6. Catatan:** Fitur buka/tutup kas harian (cash session & selisih kas fisik) belum tersedia pada antarmuka saat ini.

## 4.2 Memahami Tiga Akun Keuangan

**1. Tujuan:** Membedakan tiga tempat penyimpanan dana operasional usaha pada aplikasi Kiyaku.

**2. Persiapan:** Berada di halaman Keuangan.

3. Langkah Penggunaan:

1. Perhatikan tiga kartu akun utama di bagian atas halaman Keuangan: Kas Tunai, Rekening Bank, dan Saldo QRIS.

2. Kas Tunai menampung transaksi tunai; Rekening Bank menampung transaksi transfer; Saldo QRIS menampung hasil bersih pembayaran QRIS.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot tiga kartu saldo akun pada halaman Keuangan.*

*Gambar 4.2 — Kartu Tiga Akun Keuangan (Kas Tunai, Rekening Bank, Saldo QRIS)*

**5. Hasil:** Pengguna memahami pemisahan dana tunai dan non-tunai sehingga mudah dicocokkan dengan kondisi nyata.

**6. Catatan:** Semua saldo akun ini bersumber dari aktivitas yang tercatat di localStorage perangkat saat ini.

## 4.3 Memantau Saldo Akun

**1. Tujuan:** Melihat rincian saldo serta daftar mutasi spesifik milik satu akun tertentu.

**2. Persiapan:** Berada di halaman Keuangan.

3. Langkah Penggunaan:

1. Klik salah satu kartu akun (misalnya Kas Tunai, Rekening Bank, atau Saldo QRIS).

2. Amati jendela Detail Akun yang terbuka untuk melihat rincian mutasi akun tersebut.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot Modal Detail Akun saat salah satu kartu akun diklik.*

*Gambar 4.3 — Modal Detail Akun Keuangan*

**5. Hasil:** Daftar seluruh transaksi masuk dan keluar pada akun tersebut ditampilkan secara terurut.

**6. Catatan:** Gunakan tampilan ini saat mencocokkan uang fisik di laci kasir atau mutasi rekening bank.

## 4.4 Memahami Mutasi Akun

**1. Tujuan:** Melacak setiap penambahan (masuk) dan pengurangan (keluar) saldo beserta sumbernya.

**2. Persiapan:** Terdapat transaksi penjualan, refund, atau pengeluaran yang sudah tercatat.

3. Langkah Penggunaan:

1. Pada halaman Keuangan, gulir ke bagian tabel riwayat mutasi / transaksi keuangan.

2. Gunakan kolom pencarian 'Cari transaksi...' atau filter jenis mutasi untuk menyaring catatan.

3. Klik salah satu baris untuk melihat detail transaksi atau pengeluaran asalnya.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot tabel mutasi/arus kas pada halaman Keuangan beserta filter pencariannya.*

*Gambar 4.4 — Tabel Riwayat Mutasi dan Arus Kas pada Halaman Keuangan*

**5. Hasil:** Setiap perubahan saldo dapat ditelusuri penyebabnya (penjualan lunas, refund, atau pengeluaran).

**6. Catatan:** Mutasi tercatat otomatis setiap kali transaksi selesai, di-refund, atau pengeluaran baru disimpan.

## 4.5 Mencatat Pengeluaran

**1. Tujuan:** Mencatat biaya operasional usaha seperti belanja bahan, gas, kemasan, listrik, atau transportasi.

**2. Persiapan:** Berada di halaman Keuangan (/keuangan).

3. Langkah Penggunaan:

1. Klik tombol '+ Catat Pengeluaran' di halaman Keuangan.

2. Pilih Kategori Pengeluaran, isi Keterangan / Judul Pengeluaran (wajib diisi), serta Nominal Pengeluaran (harus lebih besar dari Rp0).

3. Isi catatan tambahan jika perlu, lalu klik Simpan.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot Modal Catat Pengeluaran Baru (NewExpenseModal) dengan seluruh kolomnya.*

*Gambar 4.5 — Modal Catat Pengeluaran Baru*

**5. Hasil:** Notifikasi berhasil muncul, pengeluaran masuk ke daftar riwayat, dan langsung mengurangi laba bersih pada Laporan.

**6. Catatan:** Sistem menolak penyimpanan jika judul pengeluaran kosong atau nominal Rp0.

## 4.6 Memilih Sumber Dana Pengeluaran

**1. Tujuan:** Memastikan pengeluaran dipotong dari akun kas yang benar (Kas Tunai, Rekening Bank, atau Saldo QRIS).

**2. Persiapan:** Modal Catat Pengeluaran Baru sedang terbuka.

3. Langkah Penggunaan:

1. Pada form pengeluaran, pilih Sumber Dana / Akun Pembayaran yang digunakan untuk membayar biaya tersebut (default: Kas Tunai).

2. Periksa kembali nominal dan akun yang dipilih sebelum menekan Simpan.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot bagian pilihan akun sumber dana (Kas Tunai / Rekening Bank / Saldo QRIS) pada modal pengeluaran.*

*Gambar 4.6 — Pilihan Akun Sumber Dana pada Modal Pengeluaran*

**5. Hasil:** Saldo akun yang dipilih otomatis berkurang dan mutasi keluar tercatat pada akun tersebut.

**6. Catatan:** Memilih sumber dana dengan tepat mencegah selisih saldo antara catatan aplikasi dan uang nyata.

# BAB V — MEMAHAMI LAPORAN USAHA

Halaman Laporan menyajikan rekapitulasi performa penjualan dan keuangan usaha secara terstruktur dan menyediakan fitur unduh CSV serta cetak laporan.

## 5.1 Mengenal Laporan Usaha

**1. Tujuan:** Membuka halaman laporan dan memahami tiga tab laporan yang tersedia.

**2. Persiapan:** Sudah ada data transaksi atau pengeluaran yang tercatat.

3. Langkah Penggunaan:

1. Klik menu 'Laporan' pada bilah navigasi atas (/laporan).

2. Perhatikan tiga tab utama di halaman Laporan: Ringkasan, Penjualan, dan Keuangan.

3. Perhatikan tombol Export Laporan di pojok kanan atas halaman.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot halaman /laporan yang menampilkan header, tombol Export, dan tiga tab laporan.*

*Gambar 5.1 — Tampilan Utama Halaman Laporan*

**5. Hasil:** Pengguna dapat memilih sudut pandang laporan sesuai kebutuhan evaluasi.

**6. Catatan:** Seluruh angka pada Laporan dihitung menggunakan rumus yang konsisten dengan halaman Dashboard dan Keuangan.

## 5.2 Melihat Ringkasan Usaha

**1. Tujuan:** Melihat gambaran gabungan omzet, HPP, laba kotor, pengeluaran, dan laba bersih.

**2. Persiapan:** Berada di halaman Laporan → tab Ringkasan.

3. Langkah Penggunaan:

1. Pastikan tab 'Ringkasan' aktif.

2. Baca kartu metrik utama serta grafik ringkasan yang ditampilkan.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot isi tab Ringkasan pada halaman /laporan.*

*Gambar 5.2 — Tab Ringkasan pada Halaman Laporan*

**5. Hasil:** Pengguna langsung mengetahui apakah usaha menghasilkan laba bersih positif pada periode terpilih.

**6. Catatan:** Jika terdapat biaya ongkir WhatsApp (extraFee), ongkir dipisahkan dari laba kotor produk dan dihitung ke pendapatan operasional.

## 5.3 Melihat Laporan Penjualan

**1. Tujuan:** Mengevaluasi performa penjualan per produk, saluran penjualan (Offline vs Online), dan rincian omzet.

**2. Persiapan:** Berada di halaman Laporan.

3. Langkah Penggunaan:

1. Klik tab 'Penjualan' pada halaman Laporan.

2. Periksa rincian penjualan per produk, jumlah porsi terjual, nilai penjualan, dan kontribusinya.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot isi tab Penjualan pada halaman /laporan.*

*Gambar 5.3 — Tab Penjualan pada Halaman Laporan*

**5. Hasil:** Pengguna dapat mengidentifikasi menu paling laris serta membandingkan penjualan Offline dan Online.

**6. Catatan:** Pesanan berstatus Draft atau Dibatalkan tidak dihitung sebagai penjualan selesai.

## 5.4 Melihat Laporan Keuangan

**1. Tujuan:** Memeriksa rincian arus kas masuk, pengeluaran per kategori, dan posisi keuangan bersih.

**2. Persiapan:** Berada di halaman Laporan.

3. Langkah Penggunaan:

1. Klik tab 'Keuangan' pada halaman Laporan.

2. Tinjau ringkasan pemasukan, total pengeluaran operasional, dan rincian biaya.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot isi tab Keuangan pada halaman /laporan.*

*Gambar 5.4 — Tab Keuangan pada Halaman Laporan*

**5. Hasil:** Pengguna memperoleh rincian komponen biaya yang memengaruhi laba bersih usaha.

**6. Catatan:** Pastikan seluruh pengeluaran periode berjalan sudah dicatat agar laporan keuangan mencerminkan kondisi sebenarnya.

## 5.5 Mengatur Periode dan Outlet

**1. Tujuan:** Menyesuaikan rentang tanggal dan cabang outlet agar laporan menampilkan data yang diinginkan.

**2. Persiapan:** Berada di halaman Laporan.

3. Langkah Penggunaan:

1. Pilih outlet pada dropdown Pemilih Outlet di header atas.

2. Gunakan kontrol filter periode di halaman Laporan untuk memilih rentang waktu (misalnya Hari Ini, 7 Hari, 30 Hari, atau Rentang Tanggal Kustom).

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot bar filter periode dan pemilih outlet pada halaman Laporan.*

*Gambar 5.5 — Kontrol Filter Periode pada Halaman Laporan*

**5. Hasil:** Seluruh tab laporan langsung diperbarui mengikuti outlet dan rentang tanggal yang dipilih.

**6. Catatan:** Filter outlet dan periode yang sedang aktif juga akan menentukan isi file saat laporan diekspor ke CSV.

## 5.6 Mengunduh Laporan CSV

**1. Tujuan:** Menyimpan data laporan menjadi file .csv yang dapat dibuka langsung di Microsoft Excel.

**2. Persiapan:** Berada di halaman Laporan, Dashboard, atau Keuangan.

3. Langkah Penggunaan:

1. Klik tombol 'Export' / 'Export Laporan'.

2. Pada modal Export Laporan, pilih cakupan laporan (Semua, Penjualan, atau Keuangan).

3. Klik tombol unduh CSV.

4. Buka file .csv hasil unduhan menggunakan Microsoft Excel.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot Modal Export Laporan (ExportReportModal) dengan pilihan cakupan export.*

*Gambar 5.6 — Modal Export Laporan*

**5. Hasil:** File Laporan_Kiyaku_<cakupan>_<periode>.csv terunduh ke perangkat dengan format UTF-8 BOM dan pemisah koma yang rapi saat dibuka di Excel.

**6. Catatan:** Proses export hanya membaca data dan tidak mengubah atau menghapus data transaksi.

## 5.7 Mencetak Laporan

**1. Tujuan:** Mencetak laporan usaha ke kertas atau menyimpannya sebagai dokumen PDF melalui browser.

**2. Persiapan:** Berada di Modal Export Laporan.

3. Langkah Penggunaan:

1. Buka Modal Export Laporan dari halaman Laporan, Dashboard, atau Keuangan.

2. Pilih opsi Cetak Laporan / Print.

3. Pada dialog cetak browser, pilih printer atau 'Save as PDF' lalu cetak/simpan.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot dialog/tombol Cetak Laporan pada Modal Export Laporan.*

*Gambar 5.7 — Pratinjau Cetak Laporan*

**5. Hasil:** Browser menampilkan tata letak cetak yang rapi untuk keperluan arsip atau diskusi laporan.

**6. Catatan:** Pastikan orientasi kertas dan skala cetak sudah sesuai pada pratinjau printer browser.

# BAB VI — MENGGUNAKAN DASHBOARD ANALITIK

Menu Analitik menampilkan Dashboard Analitik berbasis Streamlit yang terhubung secara baca-saja (read-only) ke database PostgreSQL di Supabase (atau file CSV/XLSX unggahan manual).

## 6.1 Perbedaan Dashboard Operasional dan Dashboard Analitik

**1. Tujuan:** Memahami kapan membuka menu Dashboard dan kapan membuka menu Analitik agar tidak salah membaca angka.

**2. Persiapan:** Pengguna memahami adanya dua menu berbeda di navigasi utama.

3. Langkah Penggunaan:

1. Gunakan menu 'Dashboard' untuk melihat transaksi kasir harian terbaru yang dicatat di perangkat.

2. Gunakan menu 'Analitik' untuk mengeksplorasi data historis buku kas usaha (tren jangka panjang, lokasi penjualan, pos pengeluaran, dan buku kas lengkap).

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot menu navigasi yang memperlihatkan letak menu Dashboard dan menu Analitik.*

*Gambar 6.1 — Perbandingan Menu Dashboard dan Menu Analitik*

**5. Hasil:** Pengguna tidak bingung apabila angka transaksi kasir baru di localStorage belum muncul di Dashboard Analitik historis.

**6. Catatan:** Dashboard Analitik membaca tabel historis analytics_financial_entries di Supabase (207 entri buku kas historis).

## 6.2 Membuka Halaman Analitik

**1. Tujuan:** Mengakses dashboard Streamlit secara langsung di dalam aplikasi Kiyaku.

**2. Persiapan:** Aplikasi React memiliki konfigurasi VITE_ANALYTICS_DASHBOARD_URL yang valid (misalnya http://localhost:8501 untuk lokal atau URL .streamlit.app/?embed=true untuk cloud).

3. Langkah Penggunaan:

1. Klik menu 'Analitik' pada bilah navigasi (/analitik).

2. Tunggu beberapa detik hingga indikator 'Memuat Dashboard Analitik...' selesai dan grafik muncul.

3. Jika halaman gagal dimuat atau belum diperbarui, klik tombol 'Muat Ulang' di kanan atas halaman Analitik.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot halaman /analitik saat dashboard Streamlit berhasil termuat di dalam iframe.*

*Gambar 6.2 — Halaman Analitik dengan Dashboard Streamlit Tersemat*

**5. Hasil:** Seluruh filter sidebar dan 5 tab analitik dapat langsung digunakan tanpa berpindah tab browser.

**6. Catatan:** Jika muncul pesan 'Dashboard Analitik belum dikonfigurasi', berarti variabel VITE_ANALYTICS_DASHBOARD_URL di lingkungan frontend belum diisi.

## 6.3 Mengenal Filter Data (Sidebar)

**1. Tujuan:** Menyaring seluruh grafik dan KPI di Dashboard Analitik berdasarkan waktu, kategori, lokasi, dan status.

**2. Persiapan:** Dashboard Analitik sudah termuat.

3. Langkah Penggunaan:

1. Buka panel Sidebar di sisi kiri Dashboard Analitik (klik tanda panah '>' di kiri atas jika sidebar tertutup).

2. Pilih filter Bulan, Rentang Tanggal, Kategori Transaksi, Lokasi Penjualan, atau Status Transaksi.

3. Gunakan tombol reset filter jika ingin mengembalikan tampilan ke seluruh data.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot sidebar Dashboard Analitik yang memperlihatkan seluruh filter dan tombol kontrol.*

*Gambar 6.3 — Sidebar Filter Dashboard Analitik*

**5. Hasil:** Seluruh KPI, grafik, dan tabel pada ke-5 tab langsung berubah mengikuti filter aktif.

**6. Catatan:** Filter bersifat interaktif namun hanya mengubah tampilan, tidak mengubah data di database.

## 6.4 Tab Ringkasan

**1. Tujuan:** Membaca kesehatan arus kas keseluruhan, komposisi pemasukan, dan pergerakan saldo harian.

**2. Persiapan:** Berada di Dashboard Analitik.

3. Langkah Penggunaan:

1. Klik tab 'Ringkasan'.

2. Periksa kartu KPI utama di bagian atas tab.

3. Amati 4 grafik utama: Tren Arus Kas & Omzet Penjualan (Harian/Mingguan/Bulanan), Komposisi Sumber Pemasukan, Pergerakan Saldo Kas Harian, dan Komposisi Pembentuk Arus Kas Bersih.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot isi tab Ringkasan pada Dashboard Analitik Streamlit.*

*Gambar 6.4 — Tab Ringkasan Dashboard Analitik*

**5. Hasil:** Pengguna memahami pola naik-turun omzet dan pergerakan saldo kas dari waktu ke waktu.

**6. Catatan:** Arahkan kursor (hover) ke titik atau batang grafik untuk melihat angka detailnya.

## 6.5 Tab Penjualan

**1. Tujuan:** Membandingkan performa penjualan antar lokasi dan melihat sebaran nilai transaksi.

**2. Persiapan:** Berada di Dashboard Analitik.

3. Langkah Penggunaan:

1. Klik tab 'Penjualan'.

2. Periksa grafik Kontribusi Omzet Penjualan per Lokasi, Frekuensi Transaksi per Lokasi, Rata-Rata Omzet per Lokasi, Rata-Rata Omzet Harian & Jumlah Transaksi, serta Sebaran Nominal Transaksi Penjualan.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot isi tab Penjualan pada Dashboard Analitik Streamlit.*

*Gambar 6.5 — Tab Penjualan Dashboard Analitik*

**5. Hasil:** Pengguna mengetahui lokasi mana yang menyumbang omzet terbesar dan seberapa sering transaksi terjadi.

**6. Catatan:** Nilai di tab ini mengikuti filter kategori, lokasi, dan tanggal yang aktif di sidebar.

## 6.6 Tab Pengeluaran

**1. Tujuan:** Melihat pos biaya terbesar dan tren pengeluaran bulanan usaha.

**2. Persiapan:** Berada di Dashboard Analitik.

3. Langkah Penggunaan:

1. Klik tab 'Pengeluaran'.

2. Amati grafik Total Pengeluaran per Kategori Transaksi, 10 Pos Pengeluaran Terbesar, dan Tren Pengeluaran Bulanan per Kategori Utama.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot isi tab Pengeluaran pada Dashboard Analitik Streamlit.*

*Gambar 6.6 — Tab Pengeluaran Dashboard Analitik*

**5. Hasil:** Pengguna dapat mengidentifikasi kategori biaya yang paling menyedot kas usaha.

**6. Catatan:** Gunakan temuan pada tab ini untuk mengevaluasi efisiensi pembelian bahan atau biaya operasional.

## 6.7 Tab Pemeriksaan Data

**1. Tujuan:** Meninjau catatan anomali (transaksi khusus, nilai negatif, atau penyesuaian) dan melakukan simulasi koreksi tampilan.

**2. Persiapan:** Berada di Dashboard Analitik.

3. Langkah Penggunaan:

1. Klik tab 'Pemeriksaan Data'.

2. Tinjau tabel pemeriksaan/anomali yang ditampilkan.

3. Jika ingin menguji koreksi pada tampilan, edit sel pada tabel 'Pemeriksaan & Koreksi Data' lalu klik tombol 'Simpan Koreksi'.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot tab Pemeriksaan Data pada Dashboard Analitik Streamlit.*

*Gambar 6.7 — Tab Pemeriksaan Data dan Tabel Koreksi*

**5. Hasil:** Koreksi yang disimpan langsung memperbarui angka analisis pada sesi tampilan saat itu.

**6. Catatan:** PENTING: Tombol 'Simpan Koreksi' hanya menyimpan perubahan sementara di memori sesi browser (session_state), TIDAK menulis atau mengubah data asli di database PostgreSQL Supabase.

## 6.8 Tab Buku Kas

**1. Tujuan:** Mencari, menyaring, mengurutkan, dan membaca daftar entri buku kas secara rinci.

**2. Persiapan:** Berada di Dashboard Analitik.

3. Langkah Penggunaan:

1. Klik tab 'Buku Kas'.

2. Ketik kata kunci pada kotak pencarian uraian transaksi.

3. Pilih Filter Kategori dan opsi Urutan (Sort) untuk menampilkan baris yang relevan.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot tab Buku Kas yang memperlihatkan kotak pencarian, filter kategori, dan tabel buku kas.*

*Gambar 6.8 — Tab Buku Kas pada Dashboard Analitik*

**5. Hasil:** Tabel buku kas menampilkan seluruh entri historis yang cocok dengan kriteria pencarian dan filter.

**6. Catatan:** Menghapus teks pencarian akan menampilkan kembali seluruh entri sesuai filter sidebar.

## 6.9 Memuat Ulang Data dari Database

**1. Tujuan:** Mengambil data terbaru dari database PostgreSQL tanpa menunggu masa simpan cache (60 detik) habis.

**2. Persiapan:** Dashboard Analitik terhubung ke PostgreSQL.

3. Langkah Penggunaan:

1. Buka Sidebar di Dashboard Analitik.

2. Klik tombol 'Muat Ulang Data DB'.

3. Tunggu pesan konfirmasi bahwa data terbaru dari PostgreSQL berhasil dimuat.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot tombol Muat Ulang Data DB pada sidebar Streamlit.*

*Gambar 6.9 — Tombol Muat Ulang Data DB di Sidebar Analitik*

**5. Hasil:** Cache data dibersihkan dan dashboard membaca ulang data terbaru dari Supabase tanpa mereset filter aktif.

**6. Catatan:** Koneksi ke PostgreSQL berjalan dalam mode baca-saja (read-only).

## 6.10 Mengunggah File CSV/XLSX Pembanding

**1. Tujuan:** Menampilkan data dari file CSV atau Excel lokal sebagai sumber sementara tanpa mengubah database.

**2. Persiapan:** Memiliki file .csv atau .xlsx dengan format kolom yang sesuai.

3. Langkah Penggunaan:

1. Pada Sidebar Dashboard Analitik, cari kotak unggah file (File Uploader).

2. Pilih atau seret file .csv atau .xlsx dari komputer.

3. Tunggu hingga indikator sumber data berubah mengikuti file yang diunggah.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot komponen file uploader pada sidebar Streamlit.*

*Gambar 6.10 — Area Unggah Dataset CSV/XLSX pada Sidebar Analitik*

**5. Hasil:** Seluruh grafik dan tab analitik sementara membaca data dari file yang baru diunggah.

**6. Catatan:** Untuk kembali ke data database Supabase, hapus file unggahan (klik ikon 'x' pada nama file di uploader).

## 6.11 Mengunduh Data Analitik

**1. Tujuan:** Menyimpan data buku kas hasil filter atau ringkasan analitik ke komputer dalam format CSV/Excel.

**2. Persiapan:** Berada di tab Buku Kas atau sidebar Dashboard Analitik.

3. Langkah Penggunaan:

1. Atur filter sesuai data yang ingin diunduh.

2. Klik tombol Unduh (Download CSV / Excel) yang tersedia pada tab Buku Kas atau sidebar.

3. Simpan file ke folder komputer Anda.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot tombol unduh CSV/Excel di tab Buku Kas Dashboard Analitik.*

*Gambar 6.11 — Tombol Unduh Data pada Tab Buku Kas*

**5. Hasil:** File hasil filter terunduh secara lokal untuk dokumentasi atau olahan lanjutan.

**6. Catatan:** Mengunduh data tidak memengaruhi data yang tersimpan di Supabase.

## 6.12 Memahami Keterbatasan Data Historis

**1. Tujuan:** Menghindari salah tafsir saat membaca angka di Dashboard Analitik.

**2. Persiapan:** Pengguna sedang membaca grafik atau buku kas di menu Analitik.

3. Langkah Penggunaan:

1. Periksa rentang tanggal dan sumber data yang tertera pada Dashboard Analitik.

2. Gunakan angka ini sebagai gambaran tren buku kas historis harian/bulanan, bukan rincian item menu per struk kasir.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot bagian informasi sumber data/rentang tanggal pada Dashboard Analitik.*

*Gambar 6.12 — Ringkasan Sumber Data Historis pada Dashboard Analitik*

**5. Hasil:** Pengguna dapat memaknai laporan analitik secara tepat bersama catatan operasional harian.

**6. Catatan:** Catatan pada tabel historis analytics_financial_entries adalah ringkasan buku kas (207 baris), sehingga tidak berisi detail per porsi menu seperti pada halaman Transaksi POS.

# BAB VII — FITUR TAMBAHAN DAN PENGEMBANGAN

Bab ini menjelaskan fitur pendukung yang saat ini sudah memiliki antarmuka di aplikasi, namun sebagian atau seluruh proses penyimpanannya masih menunggu integrasi server backend.

## 7.1 Manajemen Akun

**1. Tujuan:** Melihat dan mengelola daftar akun Admin cabang serta penugasan outletnya (saat ini masih simulasi).

**2. Persiapan:** Buka menu Profil di kanan atas → pilih 'Manajemen Akun' (/manajemen-akun).

3. Langkah Penggunaan:

1. Amati kartu ringkasan (Total Admin, Akun Aktif, Menunggu Aktivasi, Akun Nonaktif).

2. Gunakan pencarian, filter status, dan filter outlet untuk menyaring daftar akun contoh.

3. Klik '+ Tambah Akun Admin' atau tombol Edit/Nonaktifkan pada baris akun untuk melihat alur form dan konfirmasi.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot halaman /manajemen-akun beserta modal Tambah Akun Admin.*

*Gambar 7.1 — Halaman Manajemen Akun (Status Simulasi Lokal)*

**5. Hasil:** Antarmuka dapat dicoba untuk melihat alur manajemen akun, namun data awal berasal dari daftar contoh (mock) dan tidak tersimpan permanen di database.

**6. Catatan:** Ketika halaman di-refresh, data akan kembali ke daftar contoh awal. Pembatasan hak akses antar role juga akan ditegakkan setelah backend aktif.

## 7.2 Asisten Usaha

**1. Tujuan:** Mengenal tombol bantuan interaktif di pojok kanan bawah untuk simulasi rekomendasi HPP.

**2. Persiapan:** Aplikasi operasional sudah terbuka.

3. Langkah Penggunaan:

1. Klik tombol bulat Asisten Usaha di pojok kanan bawah layar.

2. Pilih salah satu contoh pertanyaan rekomendasi HPP (misalnya 'Rekomendasi HPP Dimsum Mentai') atau ketik pertanyaan.

3. Baca jawaban yang muncul pada panel obrolan.

4. Ilustrasi:

> **[TEMPELKAN SCREENSHOT DI SINI]**  
> *Panduan Pengambilan Gambar: Ambil screenshot jendela Asisten Usaha saat terbuka dan menampilkan contoh rekomendasi HPP.*

*Gambar 7.2 — Panel Asisten Usaha (Floating AI Assistant)*

**5. Hasil:** Asisten memberikan jawaban simulasi untuk pertanyaan rekomendasi HPP produk contoh. Jika ditanya mengenai omzet/penjualan/pengeluaran/outlet aktual, asisten akan mengarahkan pengguna untuk melihat halaman Dashboard, Transaksi, Keuangan, atau Laporan.

**6. Catatan:** Integrasi Asisten Usaha dengan data keuangan live dari server backend & layanan AI masih berada pada tahap pengembangan.

## 7.3 Daftar Fitur yang Masih Menunggu Integrasi Backend

| Fitur | Kondisi Saat Ini | Dampak bagi Pengguna |
| --- | --- | --- |
| Login, Aktivasi Akun, & Lupa Kata Sandi | Tampilan & validasi form sudah ada; verifikasi server belum aktif. | Pengguna belum bisa login menggunakan akun database pribadi. |
| Manajemen Akun & Pembatasan Role | Menggunakan mock array lokal di halaman /manajemen-akun. | Data akun baru tidak tersimpan permanen dan semua menu masih terbuka. |
| Sinkronisasi Data POS ke PostgreSQL | Seluruh data operasional tersimpan di localStorage browser. | Data antar perangkat/kasir belum tersinkronisasi otomatis. |
| Tutup Kas Harian (Cash Session) | Belum tersedia antarmuka buka/tutup kas harian di frontend. | Pencatatan selisih kas fisik harian dilakukan secara manual. |
| Asisten Usaha Analitik Live | Baru mendukung simulasi rekomendasi HPP lokal. | Belum dapat menjawab omzet atau laba aktual dari database. |

## 7.4 Batasan Penggunaan Fitur yang Belum Aktif

- Jangan mengandalkan halaman Manajemen Akun untuk membuat akun karyawan sungguhan sebelum integrasi backend selesai.
- Jangan membersihkan cache/site data browser pada perangkat kasir jika data operasional di localStorage belum diekspor ke CSV.
- Jangan menganggap koreksi di tab Pemeriksaan Data Streamlit mengubah data di database Supabase.
# FAQ (Pertanyaan yang Sering Diajukan)

| Pertanyaan | Jawaban Singkat |
| --- | --- |
| Mengapa saat menekan Masuk di halaman Login muncul pesan layanan backend belum tersedia? | Karena layanan autentikasi server backend memang belum diaktifkan pada versi ini. Untuk akses operasional lokal, aplikasi membuka Dashboard secara default. |
| Mengapa data transaksi di komputer A tidak muncul di komputer B? | Karena transaksi operasional masih disimpan di penyimpanan lokal browser (localStorage) masing-masing perangkat, belum di server database terpusat. |
| Mengapa produk yang sudah pernah terjual tidak bisa dihapus? | Sistem melindungi riwayat transaksi agar nota lama dan laporan historis tidak rusak. Gunakan tombol Nonaktifkan agar produk tidak muncul lagi di kasir. |
| Apakah transaksi baru di menu Transaksi langsung muncul di menu Analitik? | Belum. Menu Transaksi menyimpan data di browser lokal, sedangkan menu Analitik (Streamlit) membaca data buku kas historis dari database Supabase. |
| Apakah mengklik Simpan Koreksi di tab Pemeriksaan Data Analitik mengubah database Supabase? | Tidak. Koreksi tersebut hanya berlaku sementara selama sesi tampilan di browser berjalan. |

# Penanganan Kendala Umum

| Kendala yang Muncul | Kemungkinan Penyebab | Langkah Penanganan |
| --- | --- | --- |
| Form pengeluaran tidak mau disimpan | Judul pengeluaran kosong atau nominal masih Rp0. | Isi keterangan pengeluaran dan pastikan nominal lebih besar dari Rp0. |
| File CSV terbuka menjadi satu kolom di Excel | Versi lama atau pengaturan pemisah di Excel berbeda. | Gunakan tombol Export terbaru dari aplikasi (sudah memakai UTF-8 BOM), atau di Excel gunakan menu Data → From Text/CSV. |
| Halaman Analitik menampilkan 'Dashboard Analitik belum dikonfigurasi' | Alamat dashboard Streamlit (VITE_ANALYTICS_DASHBOARD_URL) belum diatur. | Hubungi pengelola teknis untuk mengisi konfigurasi URL Streamlit dan memuat ulang server frontend. |
| Halaman Analitik terus memuat atau error redirect | Server Streamlit belum berjalan, aplikasi berstatus Private, atau URL cloud belum memakai ?embed=true. | Pastikan Streamlit aktif, visibilitas aplikasi Public, dan URL memakai format .streamlit.app/?embed=true lalu klik Muat Ulang. |
| Tabel Analitik menampilkan pesan database kosong / tabel belum tersedia | Database tujuan belum dimigrasi atau belum diisi data historis. | Hubungi pengelola teknis untuk memastikan migrasi dan impor data Supabase selesai, atau unggah file CSV/XLSX manual di sidebar sebagai alternatif sementara. |

# Glosarium

| Istilah | Penjelasan Sederhana |
| --- | --- |
| HPP (Harga Pokok Penjualan) | Total biaya modal untuk membuat satu porsi produk (bahan baku + kemasan + biaya operasional per unit). |
| Outlet / Gerai | Lokasi atau cabang usaha tempat penjualan berlangsung (misalnya Pusat, Kerkof, atau CFD). |
| Draft | Pesanan yang sudah dicatat tetapi belum diselesaikan/dibayar. |
| extraFee (Ongkir) | Biaya tambahan pengiriman pada pesanan Online/WhatsApp yang dicatat terpisah dari laba produk. |
| MDR / Admin Fee QRIS | Biaya potongan layanan penyedia QRIS sehingga saldo bersih yang masuk adalah Nominal Bayar dikurangi Biaya Admin. |
| Refund | Pengembalian dana penuh kepada pelanggan atas transaksi yang sudah selesai. |
| Mutasi Akun | Catatan setiap uang masuk dan uang keluar pada Kas Tunai, Rekening Bank, atau Saldo QRIS. |
| localStorage | Tempat penyimpanan data sementara di dalam browser perangkat yang digunakan saat ini. |
| CSV | Format file tabel teks yang dapat dibuka dan diolah menggunakan Microsoft Excel. |

# Penutup

Buku Panduan Pengguna Aplikasi Kiyaku ini diharapkan dapat menjadi pegangan operasional sehari-hari bagi seluruh tim Jajanan Kiyaku sekaligus menjadi master naskah yang siap ditata ke dalam desain visual di Canva. Apabila di tahap berikutnya integrasi backend PostgreSQL dan autentikasi server telah selesai diterapkan, bagian Catatan Kondisi Sistem dan Bab VII dapat diperbarui mengikuti rilis terbaru.
