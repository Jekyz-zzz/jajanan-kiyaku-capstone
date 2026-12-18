# Pembaca Pesanan Jajanan Kiyaku

Layanan AI yang mengubah chat pesanan WhatsApp menjadi draf item nota untuk UMKM Jajanan Kiyaku (Garut).
Bagian dari Capstone ASAH 2026, tim **A26-CS249**: *Pencatatan Keuangan Terintegrasi Nota untuk Mengurangi Selisih Saldo Jajanan Kiyaku*.

- **Live:** https://kiyaku-order-reader-api.vercel.app
- **Swagger (kontrak API):** https://kiyaku-order-reader-api.vercel.app/docs. Endpoint `POST /parse-order` dilindungi API key antar-layanan (header `X-API-Key`). Tanpa key, permintaan ditolak 401. Key hanya disimpan di environment Vercel dan backend, dan untuk demo diberikan lewat kanal terbatas.
- **Dipakai oleh:** backend Kiyaku, endpoint `POST /api/v1/pesanan/baca` (repo `scelyn/kiyaku`)

## Masalah yang diselesaikan

Sebagian besar pesanan Jajanan Kiyaku masuk lewat chat WhatsApp dengan gaya bebas, misalnya "teh mau seblak ceker 2, krupuk oren 3rb pedes lv 2". Kasir harus membaca chat lalu mengetik ulang setiap item ke nota. Proses ini lambat dan rawan salah: ada item yang terlewat, jumlah yang tertukar, atau topping seblak yang tidak tercatat. Akibatnya, total di nota tidak sesuai dengan uang yang diterima. Inilah salah satu sumber **selisih saldo** yang ingin dikurangi proyek ini.

Model ini **membaca chat pesanan dan mengubahnya menjadi draf item nota**, berisi menu, topping, varian, jumlah, dan catatan, yang sudah dicocokkan dengan katalog menu. Pengguna utamanya adalah **kasir**. Kasir tetap memeriksa dan mengoreksi draf sebelum nota disimpan, jadi AI membantu mempercepat input tanpa mengambil alih keputusan.

Secara teknis, tugas ini adalah *named entity recognition* (pelabelan token BIO) pada teks informal berbahasa Indonesia dan Sunda campuran, penuh singkatan dan typo.

## Cara kerja

```
chat WA ──► tokenisasi ──► CRF (label BIO) ──► pascaproses berbasis katalog ──► draf item (JSON)
```

1. **Tokenisasi.** Angka dipisah dari huruf, tanda baca dipisah, dan pergantian baris menjadi token `<NL>`.
2. **CRF** memberi label setiap token: `MENU`, `TOPPING`, `VARIAN`, `JUMLAH`, `NOMINAL`, `CATATAN`, atau `O`.
3. **Pascaproses:**
   - mencocokkan teks ke katalog (fuzzy match)
   - mengubah nominal menjadi jumlah ("krupuk oren 3rb" → 3 porsi)
   - memilih varian
   - menambahkan Seblak implisit kalau pelanggan hanya menyebut topping
   - memisahkan catatan umum
4. **Item yang ragu ditandai `perlu_dicek`** beserta alasannya. AI hanya membaca teks. Harga dihitung backend dari `menu_id`, dan kasir mengonfirmasi sebelum nota disimpan.

## Preprocessing data

Langkah yang sama dipakai saat pelatihan dan saat layanan berjalan (`crf_reader.py`), supaya tidak ada perbedaan antara data latih dan data produksi.

1. **Tokenisasi** dengan regex `\d+(?:[.,]\d+)?[^\W\d_]*|[^\W\d_]+|[^\w\s]`. Angka beserta satuannya tetap satu token ("3rb", "2,5k", "1porsi"). Huruf yang menempel pada angka dipisah ("ayam1" → "ayam", "1"). Tanda baca menjadi token sendiri.
2. **Pergantian baris** menjadi token khusus `<NL>`, karena banyak pesanan ditulis satu item per baris.
3. **Pelabelan BIO.** Setiap token diberi label `B-`/`I-` + entitas, atau `O`. Anotasi manusia (per kata, tanpa BIO) dikonversi otomatis. Tanda baca menjadi `O`, dan angka di dalam nama menu menjadi `JUMLAH`.
4. **Fitur per token untuk CRF:**
   - kata dalam huruf kecil, prefiks dan sufiks
   - pola angka dan uang ("3rb", "15k", "10.000")
   - apakah kata termasuk menu, topping, atau varian di katalog (leksikon)
   - apakah kata "seblak" sudah muncul sebelumnya
   - apakah kata berada di dalam kurung
   - fitur yang sama untuk 2 token sebelum dan sesudahnya
5. **Normalisasi saat pascaproses:** huruf kecil, ejaan umum disamakan (baso→bakso, telor→telur, krupuk→kerupuk), lalu dicocokkan ke katalog dengan `difflib` (ambang kemiripan 0,7).

Skema label: `MENU`, `TOPPING`, `VARIAN`, `JUMLAH`, `NOMINAL` (harga per item), `CATATAN` (level pedas, waktu ambil, permintaan khusus, total budget), dan `O`.

## Endpoint

| Method | Path | Fungsi |
|---|---|---|
| `POST` | `/parse-order` | Teks chat → draf item. `?debug=true` ikut mengembalikan token dan label. |
| `GET` | `/health` | Status layanan, versi model, dan jumlah item katalog bawaan |
| `GET` | `/docs` | Dokumentasi Swagger |

### Request

```json
{
  "text": "teh mau seblak ceker 2, krupuk oren 3rb pedes lv 2\nsama thai tea 1 es nya dikit",
  "menu": [{ "id": "T22", "nama": "Ceker", "jenis": "TOPPING", "kelompok": "Seblak", "harga": 2000, "varian": "" }]
}
```

`menu` diisi daftar menu **aktif** dari database dengan `jenis` berupa `MENU`, `TOPPING`, atau `TAMBAHAN`. Kalau `menu` tidak diisi, layanan memakai katalog bawaan (`katalog_kiyaku.csv`, 80 item), yang cocok untuk uji coba.

### Response (contoh nyata, tanpa `menu`)

```json
{
  "items": [
    {
      "menu_id": "M01", "nama": "Seblak", "teks_asli": "seblak", "jumlah": 1, "varian": null,
      "catatan": "pedes lv 2",
      "topping": [
        { "menu_id": "T22", "nama": "Ceker", "teks_asli": "ceker 2", "jumlah": 2, "nominal": null,
          "varian": null, "perlu_dicek": false, "alasan_dicek": null },
        { "menu_id": "T10", "nama": "Kerupuk Oren", "teks_asli": "krupuk oren 3rb", "jumlah": 3, "nominal": 3000,
          "varian": null, "perlu_dicek": false, "alasan_dicek": null }
      ],
      "perlu_dicek": false, "alasan_dicek": null, "otomatis": false
    },
    {
      "menu_id": "D02", "nama": "Thai Tea", "teks_asli": "thai tea 1", "jumlah": 1, "varian": null,
      "catatan": "es nya dikit", "topping": [], "perlu_dicek": false, "alasan_dicek": null, "otomatis": false
    }
  ],
  "tidak_dikenali": [],
  "catatan_umum": null,
  "model_version": "crf-v3"
}
```

- `otomatis: true` berarti item ditambahkan sistem (misalnya Seblak implisit), bukan diketik pelanggan.
- `tidak_dikenali` berisi teks yang terbaca sebagai pesanan tapi tidak cocok dengan katalog.
- `catatan_umum` berisi catatan untuk seluruh pesanan, misalnya "buat besok", "nanti diambil", atau "totalnya 10rb".

### Error

| Status | `error` | Arti |
|---|---|---|
| 400 | `TEKS_KOSONG` | Teks kosong |
| 401 | `API_KEY_SALAH` | Header `X-API-Key` salah (hanya kalau `ORDER_READER_API_KEY` diisi) |
| 413 | `TEKS_TERLALU_PANJANG` | Lebih dari 1.000 karakter |
| 422 | — | Body JSON tidak valid |
| 503 | `MODEL_TIDAK_TERSEDIA` | Model gagal dimuat. Backend menampilkan "Silakan input manual". |

## Model, data, dan hasil evaluasi

Model produksi adalah **CRF v3** (`model/crf_kiyaku.json`, ±55 KB). Prediksinya memakai Viterbi murni Python tanpa library ML, sehingga ringan di Vercel (±2 ms per pesanan di CPU) dan hasilnya identik dengan python-crfsuite. Metrik yang dipakai adalah **F1 per entitas** (seqeval): sebuah entitas dihitung benar hanya jika batas dan labelnya tepat. Exact match adalah jumlah pesanan yang seluruh labelnya benar.

### Pembagian data

| Set | Isi | Fungsi |
|---|---|---|
| train | 1.000 pesanan **sintetis** dari generator berbasis katalog | Melatih model |
| train-dev | 10% dari data sintetis (dipisah dengan seed 42) | Mendeteksi *variance* (overfit pada data sintetis) |
| dev | 31 chat: 6 chat asli dari pemilik + 25 chat simulasi buatan penulis | Memilih model dan hyperparameter, analisis error |
| test | 85 chat simulasi buatan penulis lain (44 + 41) | **Dijalankan sekali** setelah model dikunci |

Penulis chat simulasi adalah teman/relawan dan anggota tim Data Science yang tidak membuat generator maupun model. Mereka diberi menu asli Kiyaku dan diminta menulis pesanan seperti pelanggan biasa. Pembuat generator tidak menyesuaikan generator memakai data test.

### Keseimbangan label

Jumlah entitas per label (dihitung dari token `B-`):

| Label | Train (sintetis) | Dev | Test |
|---|---|---|---|
| TOPPING | 3.694 | 55 | 47 |
| JUMLAH | 2.331 | 53 | 222 |
| MENU | 1.425 | 46 | 239 |
| NOMINAL | 1.160 | 12 | 23 |
| CATATAN | 1.030 | 28 | 28 |
| VARIAN | 420 | 13 | 40 |

Label O mencakup 41% token di data latih.

**Data latih tidak seimbang.** TOPPING hampir 9× lebih banyak daripada VARIAN, karena mayoritas pesanan sintetis berupa seblak dengan banyak topping. Komposisi chat manusia juga berbeda: di test, MENU dan JUMLAH yang dominan.

Cara menanganinya:
1. **Komposisi diatur di generator, bukan dengan resampling.** Proporsi jenis pesanan (6% pertanyaan stok; sisanya 60% seblak, 25% menu lain, 15% campuran) dan peluang munculnya varian, nominal, dan catatan diatur langsung di `training/generator.py`. Oversampling token tidak dipakai, karena CRF memodelkan urutan label sepanjang kalimat. Menduplikasi potongan kalimat justru akan merusak pola transisinya.
2. **Evaluasi per label**, bukan hanya akurasi token, sehingga label minoritas tetap terpantau. Metriknya F1 per entitas (seqeval) per label beserta macro average, lihat bagian *Rincian test*. Hasilnya, VARIAN sebagai label paling sedikit tetap mendapat F1 0,883. Label terlemah adalah CATATAN (0,556), dan penyebabnya bentuk teksnya yang sangat bebas, bukan jumlah datanya.

### Augmentasi data dan tuning

- **Augmentasi:** karena chat asli sedikit, data latih dibuat dengan generator (`training/generator.py`). Generator menyusun pesanan dari katalog, lengkap dengan variasi ejaan, typo, kata menempel, berbagai format daftar, catatan, dan nominal. Generator dikembangkan bertahap berdasarkan analisis error di dev:
  - **v1:** pola dasar
  - **v2:** "bikin/ambil N", jumlah menempel ("1porsi"), varian mie dan telur, catatan sebelum jumlah, varian seblak
  - **v3:** sapaan "Kiya/Ki", "pengen", catatan waktu ("buat besok", "buat hari kamis"), cara ambil ("nanti diambil", "dianter ke rumah"), dan pertanyaan stok ("masih ada ga? kalo ada mau 6")
- **Tuning:** grid 5 kombinasi regularisasi CRF `(c1, c2)` = (0,01; 0,01), (0,05; 0,05), (0,1; 0,1), (0,25; 0,05), (0,5; 0,01). Kombinasi dipilih dengan F1 dev. Terpilih c1 = 0,25 dan c2 = 0,05. Antar kombinasi, F1 dev hanya bergeser 0,916–0,928, jadi pengaruh regularisasi kecil dibanding pengaruh data.

### Perbandingan model (head to head)

Semua model dilatih dengan data latih yang sama (generator v3, pembagian seed 42). Hyperparameter dipilih **hanya dengan F1 dev**: c1/c2 untuk CRF, learning rate dan epoch untuk IndoBERT. Test dijalankan sekali untuk setiap model. Notebook: `notebooks/CRF_v3_Order_Reader.ipynb` dan `notebooks/IndoBERT_v3_Order_Reader.ipynb`.

| Model | Konfigurasi terpilih | F1 dev (31) | F1 test 44 | F1 test 41 | **F1 test 85** | Exact match 85 | Ukuran | Latensi CPU |
|---|---|---|---|---|---|---|---|---|
| **CRF v3 (produksi)** | c1 = 0,25, c2 = 0,05 | 0,931 | 0,891 | 0,826 | 0,864 | 36/85 | **54 KB** | **1,1 ms** |
| IndoBERT-lite (`indobenchmark/indobert-lite-base-p1`, 11,1 jt parameter) | lr 5e-5, epoch 5 | 0,935 | 0,925 | 0,854 | **0,895** | **39/85** | 44 MB | 101 ms |
| IndoBERT-base (`indobenchmark/indobert-base-p1`, 108,9 jt parameter) | lr 5e-5, epoch 3 | **0,938** | **0,932** | 0,842 | **0,895** | 36/85 | 436 MB | 133 ms |
| CRF v2 (produksi sebelumnya, generator v2) | c1 = 0,05, c2 = 0,05 | 0,901 | 0,917 | 0,856 | 0,892 | 44/85 | 55 KB | ±1 ms |

**Alasan pemilihan model produksi:**
- **Di dev, ketiga model hampir setara** (0,931–0,938, selisih ≤ 0,007 pada 31 chat). Dengan selisih sekecil itu, kriteria penentunya adalah syarat deployment yang sudah ditetapkan sejak awal: layanan harus jalan di serverless gratis (Vercel, batas bundle 500 MB, CPU saja) dan cepat dipanggil setiap kali kasir menempel chat.
- **CRF memenuhi syarat itu:** 54 KB, ±1 ms, tanpa library ML. IndoBERT butuh PyTorch, yang ukurannya saja sudah melebihi batas bundle, dan latensinya ±100× lebih lambat. Karena itu **CRF v3 dipilih sebagai model produksi**, sebelum test dibuka.

**Temuan setelah test dibuka:**
- **IndoBERT unggul +0,031 F1 di test** (0,895 vs 0,864) dan lebih tahan terhadap pola yang tidak ada di data latih, misalnya nomor daftar "1. … 2. …". Kesalahan nomor daftar: CRF v3 40 kasus, IndoBERT-lite 34, IndoBERT-base 16.
- **CRF v3 lebih rendah dari CRF v2 di test** (0,864 vs 0,892), padahal di dev lebih tinggi. v3 lebih baik di CATATAN (F1 0,42 → 0,56), tapi kesalahan nomor daftar naik dari 6 menjadi 40. Artinya, generator v3 yang disesuaikan dengan error di dev membuat **skor dev terlalu optimis**.
- Model produksi **tidak diganti** setelah melihat test, supaya skor test tetap menjadi estimasi yang jujur.
- **Kandidat lanjutan:** IndoBERT-lite (44 MB) diekspor ke ONNX int8 dan dijalankan dengan `onnxruntime` tanpa PyTorch. Cara ini berpotensi muat di serverless dengan akurasi lebih tinggi. Perlu diuji ulang dengan test baru.

**Perbandingan awal** (data latih v1, dev 6 chat asli): CRF v1 0,913, IndoBERT-lite 0,919, IndoBERT-base 0,943. Hasil ini menjadi dasar memilih CRF untuk dikembangkan lebih lanjut, lalu digantikan oleh perbandingan head to head di atas.

### Rincian test (CRF v3)

- per blok: 44 chat F1 0,891, 41 chat F1 0,826
- per jenis pesanan: seblak F1 0,910, non-seblak F1 0,848
- per label: NOMINAL 0,979, JUMLAH 0,892, VARIAN 0,883, MENU 0,878, TOPPING 0,818, CATATAN 0,556
- kesepakatan antar-pelabel (dua pelabel, 17 chat yang tokennya identik): F1 0,74. Pedoman pelabelan masih bisa ditafsirkan berbeda, misalnya apakah "mie ayam kriting bakso iga" satu nama menu.

## Hasil uji layanan

Skenario di bawah dijalankan dengan `python uji_skenario.py`, yang memakai aplikasi FastAPI yang sama dengan versi produksi. Uji API key juga dicoba langsung di layanan live lewat Swagger: tanpa key → 401 `API_KEY_SALAH`, dengan key → 200. Tanggal uji: 15 Desember 2026, model `crf-v3`. **Hasil: 11/12 lulus.**

| No | Skenario | Input | Hasil yang diharapkan | Hasil aktual | Status |
|---|---|---|---|---|---|
| 1 | Alur utama | `teh mau seblak ceker 2, krupuk oren 3rb pedes lv 2⏎sama thai tea 1 es nya dikit` | Seblak + Ceker ×2 + Kerupuk Oren ×3, Thai Tea ×1, catatan terpisah | Seblak ×1 (catatan "pedes lv 2") + Ceker ×2 + Kerupuk Oren ×3; Thai Tea ×1 (catatan "es nya dikit") | Lulus |
| 2 | Typo dan singkatan | `th mau sblk cker 2 krpk oren 3rb, thaitea 1` | Sama seperti no. 1 tanpa catatan | Seblak + Ceker ×2 + Kerupuk Oren ×3; Thai Tea ×1 | Lulus |
| 3 | Seblak implisit | `ceker 2, kwetiaw, krupuk oren 1` | Seblak ditambahkan otomatis sebagai induk topping | Seblak ×1 `otomatis` + Ceker ×2 + Kwetiaw + Kerupuk Oren | Lulus |
| 4 | Varian | `pop ice coklat 2, basreng goang porsi genz 1, wonton chili oil wareug 1` | Varian terbaca dan dicocokkan ke katalog | Pop Ice ×2 (coklat), Basreng (goang porsi genZ), Wonton (wareug) | Lulus |
| 5 | Daftar bernomor | `Rev aku mau beli ini dong⏎1. Udang keju 1⏎2. Matcha 1` | Nomor urut tidak dihitung sebagai jumlah | Udang Keju ×1, Matcha ×1 | Lulus |
| 6 | Menu dengan 2 harga | `udang keju 1` | Ditandai `perlu_dicek` supaya kasir memilih varian 12rb/15rb | Udang Keju ×1 ⚠ | Lulus |
| 7 | Catatan waktu ambil | `Kiya pengen mie ayam kriting 1 sama matcha 1, buat besok ya nanti diambil` | "nanti diambil" menjadi catatan umum | Catatan umum "nanti diambil". "buat besok" masuk catatan Matcha | Lulus (sebagian) |
| 8 | Menu tidak ada di katalog | `teh mau pizza 2 sama thai tea 1` | Pizza ditandai, Thai Tea ×1 | **Thai Tea ×2**. "pizza" diabaikan dan jumlahnya menempel ke Thai Tea | **Gagal** |
| 9 | Teks kosong | `"   "` | Ditolak dengan pesan jelas | 400 `TEKS_KOSONG` | Lulus |
| 10 | Teks terlalu panjang | 1.001 karakter | Ditolak | 413 `TEKS_TERLALU_PANJANG` | Lulus |
| 11 | JSON rusak | body tanpa `}` | Ditolak | 422 | Lulus |
| 12 | Tanpa API key | header `X-API-Key` kosong / salah | Ditolak | 401 `API_KEY_SALAH` (dengan key: 200) | Lulus |

**Tindak lanjut skenario 8:** kata yang bukan menu di katalog dilabeli O oleh model, sehingga angka setelahnya terbaca sebagai jumlah item berikutnya. Kasir tetap melihat dan mengoreksi draf sebelum nota disimpan, jadi kesalahan ini tidak langsung masuk ke nota. Perbaikan lanjutan: tambahkan menu fiktif/di luar katalog ke generator sebagai contoh negatif, dan beri peringatan di pascaproses kalau ada angka yatim di depan item.

**Fallback di sisi aplikasi** (diuji di repo `scelyn/kiyaku`, `backend/src/features/order-reader`, 24 tes):
- Kalau layanan ini gagal atau lebih dari 5 detik, backend membalas 503 `AI_TIDAK_TERSEDIA`, dan frontend menampilkan "AI tidak tersedia, silakan input manual". Form nota tetap bisa dipakai.
- Hasil AI selalu berupa draf. Tidak ada yang tersimpan sebelum kasir mengonfirmasi.

## Sumber data dan library

**Data** (tidak diunggah ke repo, karena berisi chat pelanggan dan data usaha):

| Data | Sumber | Jenis |
|---|---|---|
| Katalog menu (`katalog_kiyaku.csv`, 80 item) | Foto menu dan konfirmasi harga dari pemilik Jajanan Kiyaku (Kak Listy), November 2026 | Primer UMKM, aman dibagikan |
| 6 chat pesanan pilot | Diberikan pemilik Jajanan Kiyaku untuk keperluan proyek | Primer UMKM, privat |
| 1.000 pesanan latih | Dibuat sendiri oleh generator tim (`training/generator.py`) | Sintetis |
| 25 chat dev + 85 chat test | Ditulis teman/relawan berdasarkan menu asli, dilabeli tim (anggota DS dan Gen AI) | Simulasi buatan manusia, bukan data operasional |

**Library dan model:**

| Komponen | Kegunaan |
|---|---|
| [python-crfsuite](https://github.com/scrapinghub/python-crfsuite) / [sklearn-crfsuite](https://github.com/TeamHG-Memex/sklearn-crfsuite) | Melatih CRF |
| [seqeval](https://github.com/chakki-works/seqeval) | F1 per entitas |
| [Hugging Face Transformers](https://github.com/huggingface/transformers) + [PyTorch](https://pytorch.org) | Fine-tuning IndoBERT (pembanding) |
| [indobenchmark/indobert-base-p1](https://huggingface.co/indobenchmark/indobert-base-p1), [indobert-lite-base-p1](https://huggingface.co/indobenchmark/indobert-lite-base-p1) | Model pralatih pembanding (IndoNLU) |
| [FastAPI](https://fastapi.tiangolo.com) + Pydantic | REST API dan Swagger |
| `difflib`, `re`, `json` (pustaka standar Python) | Pencocokan katalog, tokenisasi, dan Viterbi tanpa dependensi |
| [Vercel](https://vercel.com) | Hosting layanan |

Notebook pelatihan (output tersimpan, tanpa file data) ada di folder `notebooks/`. Skrip pendukung ada di folder `training/`:
- `generator.py`: membuat data latih sintetis
- `konversi_anotasi.py`: mengubah anotasi spreadsheet menjadi BIO
- `latih_crf.py`: grid c1/c2, memilih model dengan dev, lalu ekspor JSON
- `eval_test.py`: evaluasi akhir

## Privasi data

Dataset (chat pelanggan, chat simulasi, dan anotasi) **tidak diunggah** ke repo ini. Repo hanya berisi model, katalog menu, kode, dan notebook tanpa data.

## Menjalankan di lokal

```bash
pip install fastapi uvicorn
uvicorn app:app --reload        # buka http://127.0.0.1:8000/docs
python uji_lokal.py             # uji cepat
pip install httpx && python uji_skenario.py   # 12 skenario uji (lihat Hasil uji layanan)
```

## Deploy dan update model

- Deploy ke Vercel tanpa konfigurasi tambahan: `app.py` ada di root, preset FastAPI.
- Isi environment variable opsional `ORDER_READER_API_KEY` di Vercel, jangan di kode.
- Untuk update model, ganti `model/crf_kiyaku.json` dengan hasil ekspor notebook CRF, lalu push. Vercel akan redeploy otomatis. Versi model terbaca di `/health`.

## Keterbatasan

- Nomor daftar berformat "1. … 2. …" sering terbaca sebagai JUMLAH (regresi di v3). Perbaikannya: tambah pola ini di generator v4 atau aturan pascaproses, lalu evaluasi ulang dengan data test baru.
- CATATAN paling lemah karena bentuknya sangat bebas ("pisah aja pedesnya", "campur bebas pokoknya").
- Menu yang tidak ada di katalog masuk ke `tidak_dikenali` atau ditandai `perlu_dicek`.
- Data asli dari pelanggan Kiyaku baru 6 chat. Dev dan test sebagian besar berupa chat simulasi buatan manusia, sehingga performa pada pelanggan nyata belum terukur langsung.
- Selisih antarmodel di dev (31 chat) sangat kecil, sehingga pemilihan model sensitif terhadap ukuran dev. Diperlukan dev dan test yang lebih besar.
- *Future work:* IndoBERT-lite dalam ONNX int8 (lebih akurat di test, berpotensi muat di serverless), distilasi IndoBERT ke model kecil, lebih banyak data asli, dan integrasi langsung ke WhatsApp Business API.
