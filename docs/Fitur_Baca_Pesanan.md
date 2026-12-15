# Fitur Baca Pesanan (Tempel Pesanan WhatsApp)

Kasir menempel teks chat pesanan. Backend mengirim teks dan menu aktif ke API pembaca pesanan, lalu menghitung harga dari DB dan mengembalikan **draf**. Draf ini **belum** disimpan ke `transactions`. Setelah dikoreksi kasir, draf final disimpan ke log dan bisa dikaitkan ke nota (`transactions`).

## Komponen

| Bagian | File |
| :--- | :--- |
| Migrasi log | `database/migrations/010_log_parse_pesanan.sql` |
| Migrasi jenis & varian produk | `database/migrations/011_menu_item_type_variant.sql` (`products.item_type`, `products.variant`) |
| Seed katalog | `backend/scripts/seed-katalog.js` + `database/seeds/katalog_kiyaku.csv` |
| Endpoint | `backend/src/features/order-reader/` |
| Konfigurasi | `ORDER_READER_URL` (default URL Vercel), `ORDER_READER_API_KEY` (opsional, dikirim sebagai `X-API-Key`) |

## Langkah pemasangan

```bash
# 1. Migrasi (pakai akun DDL/postgres, bukan kiyaku_app)
psql "$MIGRATION_DATABASE_URL" -f database/migrations/010_log_parse_pesanan.sql
psql "$MIGRATION_DATABASE_URL" -f database/migrations/011_menu_item_type_variant.sql

# 2. Seed katalog: dry-run dulu (hanya menampilkan perbedaan), lalu apply
cd backend
npm run seed:katalog
npm run seed:katalog -- --apply

# Opsional: sekalian hubungkan produk BARU ke satu outlet (outlet_products)
npm run seed:katalog -- --outlet <id>            # dry-run, memeriksa outlet ada
npm run seed:katalog -- --apply --outlet <id>
```

Aturan seed:
- Seed **hanya menambah**. Produk yang sudah ada tidak pernah diubah.
- Produk dianggap sudah ada kalau `sku` = `id` CSV, atau kalau nama (tanpa beda huruf besar/kecil) + varian + jenis sama.
- Status pada hasil dry-run:
  - `BARU`: akan ditambahkan.
  - `SAMA`: sudah ada dan identik.
  - `SAMA_BEDA`: sudah ada tapi kelompok/harga/satuan berbeda. Hanya dilaporkan, tidak diubah.
  - `PERLU_DICEK`: nama sama tetapi jenis/varian beda (mis. produk lama `Ceker` berjenis `MENU` karena default migrasi). Baris ini dilewati; rapikan dulu secara manual.
  - `HANYA_DI_DB`: produk di DB yang tidak ada di CSV.
- Produk baru: `sku` = id CSV, kategori = `kelompok` (dibuat bila belum ada), dan harga disimpan di saluran **OFFLINE**. Baris dengan harga kosong (Extra Cabe) tidak diberi harga.
- Secara default seed **tidak** mengisi `outlet_products`. Tanpa itu produk baru tidak muncul di daftar produk untuk KASIR (`GET /api/v1/products`). Endpoint baca pesanan tidak terpengaruh.
- Opsi `--outlet <id>` (id bilangan bulat positif) menambahkan baris `outlet_products` (`is_available = true`) untuk **produk BARU saja**, dalam transaksi yang sama dengan insert produk. Outlet harus ada, kalau tidak seed berhenti sebelum menulis apa pun. Sifatnya hanya menambah (`ON CONFLICT DO NOTHING`): produk yang sudah ada dan tautan outlet yang sudah ada tidak diubah. Untuk beberapa outlet, jalankan ulang dengan outlet lain; produk yang sudah ada tidak ikut ditautkan.

## Aturan harga

- Harga produk diambil dari saluran **WHATSAPP**. Kalau tidak ada, dipakai **OFFLINE**. Kalau keduanya tidak ada, harga `null`.
- Item atau topping dengan `menu_id`: `harga` dari DB, `subtotal = harga × jumlah`.
- Item tanpa `menu_id`: `harga`, `subtotal`, dan `total` bernilai `null` (diisi kasir).
- **Seblak** adalah produk `MENU` yang kategorinya juga berisi produk `TOPPING`. Untuknya `harga = Σ subtotal topping`, `subtotal = harga × jumlah`, dan `harga_dari_topping: true`.
- Topping atau tambahan dihitung **per 1 porsi item induk**. Untuk item non-seblak, `total = (harga + Σ subtotal tambahan) × jumlah`.
- `harga_belum_lengkap: true` muncul kalau ada item atau topping yang harganya masih kosong. `draf.total` hanya menjumlahkan harga yang sudah diketahui.

## Contoh request

Siapkan token terlebih dahulu:

```bash
BASE=http://localhost:5700
TOKEN=$(curl -s -X POST $BASE/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"kasir@contoh.id","password":"<password>"}' | jq -r '.data.token')
```

### 1. POST /api/v1/pesanan/baca

```bash
curl -s -X POST $BASE/api/v1/pesanan/baca \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"text":"teh mau seblak ceker 2, krupuk oren 3rb pedes lv 2\nsama thai tea 1 es nya dikit"}'
```

Respons 200 (dipotong):

```json
{
  "success": true,
  "data": {
    "logId": "1",
    "draf": {
      "items": [
        {
          "menu_id": "1", "nama": "Seblak", "jumlah": 1, "catatan": "pedes lv 2",
          "topping": [
            { "menu_id": "23", "nama": "Ceker", "jumlah": 2, "harga": 2000, "subtotal": 4000 },
            { "menu_id": "11", "nama": "Kerupuk Oren", "jumlah": 3, "nominal": 3000, "harga": 1000, "subtotal": 3000 }
          ],
          "harga": 7000, "harga_dari_topping": true, "subtotal": 7000, "total": 7000,
          "harga_belum_lengkap": false
        },
        { "menu_id": "45", "nama": "Thai Tea", "jumlah": 1, "harga": 10000, "subtotal": 10000, "total": 10000 }
      ],
      "tidak_dikenali": [],
      "catatan_umum": null,
      "model_version": "crf-v2",
      "total": 17000,
      "harga_belum_lengkap": false
    }
  }
}
```

Respons error:

| Status | `error.code` | Kapan |
| :-: | :--- | :--- |
| 400 | `ERR_VAL_001` | `text` kosong, lebih dari 1.000 karakter, atau ada key lain di body |
| 401 | `ERR_AUTH_001` | Tanpa token atau token tidak valid |
| 409 | `ERR_CONFLICT_001` | Belum ada produk aktif (seed belum dijalankan) |
| 503 | `AI_TIDAK_TERSEDIA` (`message: "Silakan input manual"`) | API AI gagal, mengembalikan status non-2xx, responsnya rusak, atau melewati batas **5 detik** |

Menguji 503 secara lokal: jalankan server dengan URL yang tidak bisa dijangkau.

```bash
ORDER_READER_URL=http://127.0.0.1:9/parse-order npm run dev
```

### 2. PATCH /api/v1/pesanan/baca/:logId

```bash
curl -s -X PATCH $BASE/api/v1/pesanan/baca/1 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "notaId": "120",
    "hasilFinal": {
      "items": [
        { "menu_id": "1", "nama": "Seblak", "jumlah": 1, "harga": 7000,
          "topping": [ { "menu_id": "23", "jumlah": 2, "harga": 2000 }, { "menu_id": "11", "jumlah": 3, "harga": 1000 } ] },
        { "menu_id": "45", "nama": "Thai Tea", "jumlah": 1, "harga": 10000 }
      ],
      "total": 17000
    }
  }'
```

- `hasilFinal` wajib dan harus berupa objek JSON (disimpan apa adanya ke `hasil_final`).
- `notaId` opsional dan harus berupa transaksi `SALE` yang tidak `CANCELLED`. Untuk KASIR, outlet transaksi harus termasuk penugasannya.

| Status | Kapan |
| :-: | :--- |
| 200 | Tersimpan; respons berisi `id, notaId, penggunaId, hasilFinal, versiModel, dibuatPada` |
| 400 | Body atau `logId` tidak valid, atau `notaId` bukan transaksi `SALE` |
| 403 | KASIR lain (bukan pembuat log), atau outlet nota di luar penugasan |
| 404 | Log atau nota tidak ditemukan |
| 409 | Log sudah terkait ke nota lain, atau nota sudah `CANCELLED` |

### Cek di database

```sql
SELECT id, nota_id, pengguna_id, versi_model, dibuat_pada,
       jsonb_array_length(hasil_ai->'items') AS item_ai,
       hasil_final IS NOT NULL AS sudah_final
FROM public.log_parse_pesanan ORDER BY id DESC LIMIT 10;
```

## Tes otomatis

```bash
cd backend
NODE_ENV=test npx vitest run src/features/order-reader
```

## Catatan untuk pemilik backend: topping seblak di transaksi

`transaction_details` (kolom `id, transaction_id, product_id, quantity, unit_price, subtotal, hpp_snapshot, …`) **tidak punya** kolom induk seperti `parent_item_id`. `transaction_custom_details` adalah komponen HPP (`product_custom_component_id`), bukan topping yang dijual. Jadi saat ini belum ada cara menandai topping milik item seblak tertentu. Karena itu endpoint ini hanya mengembalikan draf dan **tidak** menulis ke `transactions`. Opsi yang bisa dibahas:

1. Tambah `transaction_details.parent_detail_id BIGINT NULL REFERENCES transaction_details(id)`. Seblak disimpan sebagai baris harga 0, topping sebagai baris anak.
2. Simpan seblak sebagai satu baris dengan harga = total topping, dan rincian topping di kolom JSONB. Cara ini lebih sederhana, tetapi stok/HPP per topping tidak terlacak per baris.
