"""Uji skenario layanan pembaca pesanan (catatan uji untuk README dan Project Brief).

Menjalankan aplikasi FastAPI yang sama dengan yang di-deploy, langsung di lokal (tanpa jaringan):
    pip install fastapi httpx
    python uji_skenario.py

Setiap skenario punya hasil yang diharapkan. Skrip mencetak LULUS/GAGAL dan ringkasan hasil aktual.
"""
import os

os.environ.pop("ORDER_READER_API_KEY", None)        # uji fungsi; uji API key dilakukan terpisah di bawah
from fastapi.testclient import TestClient            # noqa: E402
import app as A                                      # noqa: E402

c = TestClient(A.app)


def ringkas(d):
    out = []
    for it in d["items"]:
        s = f'{it["nama"]} x{it["jumlah"]}'
        if it["varian"]:
            s += f' ({it["varian"]})'
        if it["catatan"]:
            s += f' [catatan: {it["catatan"]}]'
        if it["otomatis"]:
            s += " [otomatis]"
        if it["perlu_dicek"]:
            s += " ⚠"
        for t in it["topping"]:
            s += f' + {t["nama"]} x{t["jumlah"]}'
        out.append(s)
    if d.get("catatan_umum"):
        out.append(f'catatan umum: {d["catatan_umum"]}')
    return "; ".join(out)


def nama_jumlah(d):
    return {(it["nama"], it["jumlah"]) for it in d["items"]}


SKENARIO = [
    ("Alur utama: seblak + topping + minuman",
     "teh mau seblak ceker 2, krupuk oren 3rb pedes lv 2\nsama thai tea 1 es nya dikit",
     lambda r, d: r.status_code == 200 and ("Seblak", 1) in nama_jumlah(d) and ("Thai Tea", 1) in nama_jumlah(d)
     and {(t["nama"], t["jumlah"]) for t in d["items"][0]["topping"]} == {("Ceker", 2), ("Kerupuk Oren", 3)}),
    ("Typo dan singkatan",
     "th mau sblk cker 2 krpk oren 3rb, thaitea 1",
     lambda r, d: r.status_code == 200 and ("Seblak", 1) in nama_jumlah(d) and ("Thai Tea", 1) in nama_jumlah(d)),
    ("Topping tanpa kata 'seblak' (seblak implisit)",
     "ceker 2, kwetiaw, krupuk oren 1",
     lambda r, d: r.status_code == 200 and d["items"][0]["nama"] == "Seblak" and d["items"][0]["otomatis"]),
    ("Varian rasa / porsi",
     "pop ice coklat 2, basreng goang porsi genz 1, wonton chili oil wareug 1",
     lambda r, d: r.status_code == 200 and {(it["nama"], it["varian"]) for it in d["items"]} ==
     {("Pop Ice", "coklat"), ("Basreng", "goang porsi genZ"), ("Wonton Chili Oil", "wareug")}),
    ("Format daftar bernomor",
     "Rev aku mau beli ini dong\n1. Udang keju 1\n2. Matcha 1",
     lambda r, d: r.status_code == 200 and {n for n, _ in nama_jumlah(d)} == {"Udang Keju", "Matcha"}),
    ("Menu dengan 2 harga ditandai untuk dicek",
     "udang keju 1",
     lambda r, d: r.status_code == 200 and d["items"][0]["perlu_dicek"]),
    ("Catatan waktu ambil",
     "Kiya pengen mie ayam kriting 1 sama matcha 1, buat besok ya nanti diambil",
     lambda r, d: r.status_code == 200 and "diambil" in (d["catatan_umum"] or "")),
    ("Menu yang tidak ada di katalog",
     "teh mau pizza 2 sama thai tea 1",
     lambda r, d: r.status_code == 200 and ("Thai Tea", 1) in nama_jumlah(d)),
    ("Teks kosong ditolak", "   ",
     lambda r, d: r.status_code == 400 and d["error"] == "TEKS_KOSONG"),
    ("Teks > 1.000 karakter ditolak", "a" * 1001,
     lambda r, d: r.status_code == 413 and d["error"] == "TEKS_TERLALU_PANJANG"),
]

lulus = 0
for i, (nama, teks, cek) in enumerate(SKENARIO, 1):
    r = c.post("/parse-order", json={"text": teks})
    d = r.json()
    ok = cek(r, d)
    lulus += ok
    hasil = ringkas(d) if r.status_code == 200 else f'{r.status_code} {d.get("error")}'
    print(f"{i:2d}. {'LULUS' if ok else 'GAGAL'} | {nama}\n    hasil: {hasil}")

r = c.post("/parse-order", content=b'{"text": "seblak 1"', headers={"content-type": "application/json"})
ok = r.status_code == 422
lulus += ok
print(f"{len(SKENARIO) + 1:2d}. {'LULUS' if ok else 'GAGAL'} | JSON rusak ditolak\n    hasil: {r.status_code}")

A.API_KEY = "kunci-uji"                               # simulasi env ORDER_READER_API_KEY terisi
r1 = c.post("/parse-order", json={"text": "seblak 1"})
r2 = c.post("/parse-order", json={"text": "seblak 1"}, headers={"X-API-Key": "kunci-uji"})
ok = r1.status_code == 401 and r2.status_code == 200
lulus += ok
print(f"{len(SKENARIO) + 2:2d}. {'LULUS' if ok else 'GAGAL'} | Tanpa API key ditolak, dengan key diterima\n"
      f"    hasil: tanpa key {r1.status_code}, dengan key {r2.status_code}")

print(f"\n{lulus}/{len(SKENARIO) + 2} skenario lulus")
