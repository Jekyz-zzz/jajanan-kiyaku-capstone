"""Ubah hasil anotasi Reva (template xlsx, tanpa BIO, token per spasi) menjadi JSONL BIO
yang formatnya sama dengan keluaran generator.py.

Pemakaian:
  python konversi_anotasi.py Anotasi_Test_44_chat.xlsx test.jsonl

Aturan konversi:
1. Token per spasi dipecah lagi dengan tokenisasi model (tanda baca dipisah): "1," -> "1" ","
2. Tanda baca hasil pecahan -> O.
3. Angka murni di dalam token berlabel MENU/TOPPING/VARIAN -> JUMLAH  ("2,matcha" -> 2=JUMLAH, matcha=MENU)
   Angka+rb/k/ribu (bukan CATATAN) -> NOMINAL                         ("1(15k)" -> 1=JUMLAH, 15k=NOMINAL)
4. BIO: token pertama tiap rangkaian label sama = B-, sisanya I-.
   Kolom Catatan berisi "item baru" atau "catatan baru" memaksa B- (dua entitas sejenis berurutan).
"""
import json, re, sys
from openpyxl import load_workbook

TOKEN_RE = re.compile(r"\d+(?:[.,]\d+)?[^\W\d_]*|[^\W\d_]+|[^\w\s]")
NOMINAL_RE = re.compile(r"^\d+(?:[.,]\d+)?(?:rb|rbu|ribu|k|rban|rbun)$", re.I)
VALID = {"MENU", "TOPPING", "VARIAN", "JUMLAH", "NOMINAL", "CATATAN", "O"}


def convert(xlsx, out):
    wb = load_workbook(xlsx, data_only=True)
    ws = wb["Data Anotasi"] if "Data Anotasi" in wb.sheetnames else wb.active
    chats, order, errors = {}, [], []
    for r, row in enumerate(ws.iter_rows(min_row=2, values_only=True), 2):
        cid, jenis, no, tok, lab, note = (list(row) + [None] * 6)[:6]
        if not cid or tok is None:
            continue
        lab = (lab or "").strip().upper()
        if lab not in VALID:
            errors.append(f"baris {r} ({cid} token {no} '{tok}'): label kosong/tidak valid '{lab}'")
            continue
        if cid not in chats:
            chats[cid] = {"jenis": jenis, "rows": []}
            order.append(cid)
        chats[cid]["rows"].append((int(no or 0), str(tok), lab, str(note or "")))
    if errors:
        print("Perbaiki dulu:\n" + "\n".join(errors)); sys.exit(1)

    with open(out, "w", encoding="utf-8") as f:
        for cid in order:
            rows = sorted(chats[cid]["rows"])
            tokens, base, force_b = [], [], []
            for _, tok, lab, note in rows:
                new_item = bool(re.search(r"item baru|catatan baru", note, re.I))
                first = True
                for st in TOKEN_RE.findall(tok):
                    l = lab
                    if not re.search(r"\w", st):
                        l = "O"
                    elif re.fullmatch(r"\d+", st) and lab in ("MENU", "TOPPING", "VARIAN"):
                        l = "JUMLAH"
                    elif NOMINAL_RE.match(st) and lab not in ("CATATAN", "O"):
                        l = "NOMINAL"
                    tokens.append(st); base.append(l)
                    force_b.append(new_item and first and l != "O")
                    if l != "O":
                        first = False
            labels, prev = [], "O"
            for l, fb in zip(base, force_b):
                if l == "O":
                    labels.append("O")
                else:
                    labels.append(("B-" if (l != prev or fb) else "I-") + l)
                prev = l
            text = " ".join(t for _, t, _, _ in rows)
            f.write(json.dumps({"id": cid, "sumber": "anotasi", "jenis": chats[cid]["jenis"], "text": text,
                                "tokens": tokens, "labels": labels}, ensure_ascii=False) + "\n")
    print(f"{len(order)} chat -> {out}")


if __name__ == "__main__":
    convert(sys.argv[1], sys.argv[2])
