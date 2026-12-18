"""Generator data latih pembaca pesanan Jajanan Kiyaku (v2).

v2 (11 Des): menambah pola yang ditemukan dari analisis kesalahan di data dev:
"bikin 2", "di bening" (varian sajian mie), catatan berhuruf kapital dan "sama sekali",
cara masak telur sebagai varian, typo di kata varian, jumlah menempel ("1porsi"),
dan catatan yang muncul sebelum jumlah/nominal.

Membaca katalog_kiyaku.csv, membuat pesanan sintetis bergaya chat WA,
lalu memberi label BIO otomatis (MENU, TOPPING, VARIAN, JUMLAH, NOMINAL, CATATAN).

Pemakaian:
  python generator.py --n 1000 --seed 42 --out train.jsonl
  python generator.py --n 5 --preview          # lihat contoh tanpa menyimpan

Catatan: pola di sini dirancang dari aturan umum dan chat dev, BUKAN disalin dari data test.
"""
import argparse, csv, json, random, re
from collections import Counter

# ----------------------------------------------------------------- tokenisasi
# Sama dengan alat_label.py: angka(+desimal)+huruf menempel (5rb, 2,5k), kata (huruf saja), tanda baca tunggal.
TOKEN_RE = re.compile(r"\d+(?:[.,]\d+)?[^\W\d_]*|[^\W\d_]+|[^\w\s]")
NL = "<NL>"


def tokenize_with_offsets(text):
    out, pos = [], 0
    lines = text.split("\n")
    for i, line in enumerate(lines):
        for m in TOKEN_RE.finditer(line):
            out.append((m.group(), pos + m.start()))
        if i < len(lines) - 1 and line.strip():
            out.append((NL, None))
        pos += len(line) + 1
    return out


# ----------------------------------------------------------------- katalog
def load_catalog(path):
    rows = list(csv.DictReader(open(path, encoding="utf-8")))
    toppings = [r for r in rows if r["jenis"] == "TOPPING"]
    menus = [r for r in rows if r["jenis"] == "MENU" and r["nama"] != "Seblak"]
    addons = [r for r in rows if r["jenis"] == "TAMBAHAN" and r["harga"]]
    return toppings, menus, addons


SPELL = [("kerupuk", "krupuk"), ("telur", "telor"), ("mie ", "mi "), ("bakso", "baso"), ("makroni", "makaroni"),
         ("kwetiaw", "kwetiau"), ("cappucino", "capucino"), ("cappucino", "cappuccino"), ("chikuwa", "cikuwa"),
         ("dumpling", "dumpling"), ("fishroll", "fish roll"), ("thai tea", "thaitea"), ("red velvet", "redvelvet")]
FILLER = {"bandung", "chili", "oil", "goreng", "tenggiri", "home", "made", "kriting", "dan", "rangu",
          "urat", "sedang", "polos", "putih", "bakar", "drink", "reguler", "aja"}


def surface(name, rng, short_ok=True):
    """Ubah nama katalog menjadi bentuk yang biasa diketik pelanggan."""
    s = re.sub(r"\s*\(.*?\)", "", name).lower()
    words = s.split()
    if short_ok and len(words) >= 3 and rng.random() < 0.35:
        kept = [w for i, w in enumerate(words) if i == 0 or w not in FILLER]
        if len(kept) >= 2:
            words = kept
    s = " ".join(words)
    for a, b in SPELL:
        if a in s and rng.random() < 0.3:
            s = s.replace(a, b, 1)
    r = rng.random()
    if r < 0.06 and " " in s:                      # kata menempel: makronicoklat
        i = rng.randrange(s.count(" "))
        parts = s.split(" ")
        s = " ".join(parts[:i]) + (" " if i else "") + parts[i] + parts[i + 1] + (" " if i + 2 < len(parts) else "") + " ".join(parts[i + 2:])
        s = s.strip()
    elif r < 0.11 and len(s) > 5:                   # typo: huruf hilang / dobel (bukan 2 huruf pertama)
        i = rng.randrange(2, len(s) - 1)
        if s[i] != " " and s[i - 1] != " ":
            s = s[:i] + s[i + 1:] if rng.random() < 0.6 else s[:i] + s[i] + s[i:]
    if rng.random() < 0.15:
        s = s.title()
    return s


def rupiah(v, rng):
    k = v / 1000
    # 2500 -> "2,5k" / "2.5rb"; 5000 -> "5rb" / "5k" / "5000" / "5 ribu"
    ks = (f"{k:g}").replace(".", rng.choice([",", "."]))
    return rng.choice([f"{ks}rb", f"{ks}k", f"{ks}rb", f"{int(v)}" if v % 1000 == 0 else f"{ks}k", f"{ks} ribu"])


# ----------------------------------------------------------------- builder
class Order:
    def __init__(self):
        self.text, self.spans = "", []          # spans: (start, end, label)

    def add(self, s, label=None, space=True):
        if space and self.text and not self.text.endswith(("\n", " ", "(")):
            self.text += " "
        start = len(self.text)
        self.text += s
        if label:
            self.spans.append((start, len(self.text), label))

    def raw(self, s):
        self.text += s

    def to_example(self, eid):
        toks = tokenize_with_offsets(self.text)
        tokens, labels, prev_span = [], [], None
        for t, off in toks:
            tokens.append(t)
            lab, span_id = "O", None
            if off is not None:
                for k, (a, b, l) in enumerate(self.spans):
                    if a <= off < b:
                        lab, span_id = l, k
                        break
            if lab == "O":
                labels.append("O")
            else:
                labels.append(("I-" if span_id == prev_span else "B-") + lab)
            prev_span = span_id
        return {"id": eid, "sumber": "generator", "text": self.text, "tokens": tokens, "labels": labels}


ADDRESS = ["teh", "tteh", "th", "kak", "ka", "kk", "mang", "a", "bang",
           "kiya", "Kiya", "Kiya", "ki", "Ki", "kiyaa"]          # v3: nama toko sebagai sapaan (O)
OPENERS = ["{a} mau", "{a} pesen", "{a} mau pesen", "{a} pesen dong", "mau pesen {a}", "{a} punten mau",
           "{a}, mau order", "pesen ya {a}", "{a} saya mau pesan", "halo {a} mau pesen", "{a} mau beli", "",
           "{a} pengen", "{a} aku pengen", "{a} aku mau", "{a} mau jajan", "pengen", "Pengen", "Mau", "{a} pengen jajan",
           "{a} aku pengen jajan", "Mau pesen"]                    # v3
CLOSERS = ["makasih", "makasih {a}", "ya {a}", "nuhun {a}", "ditunggu ya", "thx", "", "", ""]
NOTE_ITEM = ["pedes", "pedes banget", "ga pedes", "jangan pedes", "pedesnya sedang", "pedes lv {n}", "lvl {n}",
             "level {n}", "tanpa sayur", "jgn pake bawang", "ga pake seledri", "sambelnya dipisah", "pedesnya pisah",
             "kuahnya dikit", "kuahnya banyak", "buat anak", "jangan terlalu manis", "gulanya dikit", "extra cabe",
             "tanpa pedas sama sekali", "ga pedes sama sekali", "jangan pedes sama sekali",
             "pedes nya dikit", "pedesnya dikit", "extra pedas", "pedasnya pisah"]          # v3
NOTE_DRINK = ["es nya dikit", "esnya banyak", "ga pake es", "jangan terlalu manis", "gulanya dikit"]
# Catatan umum: (teks berlabel CATATAN, partikel penutup berlabel O). Partikel aja/we/ya = O sesuai pedoman.
NOTE_GLOBAL = [("{b}rb", "aja"), ("{b}rbeun", "we"), ("semuanya {b}rb", "aja"), ("totalnya {b}rb", "ya"),
               ("bajet {b}rb", ""), ("dibungkus", ""), ("ambil sendiri jam {n}", ""), ("diambil jam {n}an", "ya"),
               ("dianter", "ya"), ("bayar shopeepay", ""), ("bayar cash", ""),
               # v3: waktu & cara ambil
               ("buat besok", "ya"), ("buat besok", ""), ("buat hari {hari}", ""), ("buat hari {hari}", "ya"),
               ("nanti diambil", ""), ("nanti di ambil", ""), ("nanti diambil", "ya"), ("dianter ke rumah", "ya"),
               ("anterin ke rumah", "ya"), ("diantar ke rumah", "yaa"), ("pisah", "aja"), ("buat sore", "ya")]
HARI = ["senin", "selasa", "rabu", "kamis", "jumat", "sabtu", "minggu", "Senin", "Kamis"]
SEBLAK_VAR = ["kuah", "kering", "nyemek"]
MIE_VAR = ["bening", "kuah", "kering", "kuah bening"]                     # varian sajian mie kocok / mie ayam
TELUR_VAR = {"Telur Ayam": ["rebus", "ceplok", "dadar", "setengah matang"], "Telur Puyuh": ["rebus"]}
DRINK_GROUPS = {"Drink Premium", "Drink Reguler"}


def fmt(t, rng):
    return t.format(a=rng.choice(ADDRESS), n=rng.randint(1, 5), b=rng.choice([10, 15, 20, 25, 30]), hari=rng.choice(HARI))


def gaya_catatan(note, rng):
    """Variasi tulisan catatan: huruf kapital semua, kapital awal, atau huruf diulang (pedesss)."""
    r = rng.random()
    if r < 0.10:
        note = note.upper()
    elif r < 0.15:
        note = note.title()
    if rng.random() < 0.07:
        words = note.split(" ")
        i = rng.randrange(len(words))
        if words[i] and words[i][-1].isalpha():
            words[i] += words[i][-1] * rng.randint(1, 3)
        note = " ".join(words)
    return note


def varian_noisy(v, rng):
    """Typo ringan dan kapital pada kata varian (strwberi, Coklat)."""
    words = v.split(" ")
    if rng.random() < 0.12:
        i = rng.randrange(len(words))
        w = words[i]
        if len(w) > 4:
            j = rng.randrange(2, len(w) - 1)
            words[i] = w[:j] + w[j + 1:] if rng.random() < 0.6 else w[:j] + w[j] + w[j:]
    v = " ".join(words)
    return v.title() if rng.random() < 0.1 else v


def add_qty(o, harga, rng, allow_nominal=True, p_none=0.25):
    """Tambahkan jumlah atau nominal setelah item."""
    r = rng.random()
    q = rng.choice([1, 1, 1, 2, 2, 3])
    if r < p_none:
        return
    if allow_nominal and harga and r < p_none + 0.25:
        if rng.random() < 0.15:                      # nominal per item + jumlah: "basreng 5rb 2"
            o.add(rupiah(int(harga), rng), "NOMINAL")
            o.add(str(q), "JUMLAH")
        else:                                         # nominal total item: "kerupuk oren 3rb"
            o.add(rupiah(int(harga) * q, rng), "NOMINAL")
        return
    form = rng.random()
    if form < 0.9 and rng.random() < 0.08:          # "bikin 2", "jadi 2"
        o.add(rng.choice(["bikin", "jadi", "pesen", "ambil"]))
    if form < 0.55:
        o.add(str(q), "JUMLAH")
    elif form < 0.7:
        o.add(f"{q}x", "JUMLAH")
    elif form < 0.8:
        o.add(f"{q}", "JUMLAH"); o.add(rng.choice(["porsi", "pcs", "bungkus"]))
    elif form < 0.9:                                  # menempel: 1porsi, 2pcs
        o.add(f"{q}{rng.choice(['porsi', 'pcs', 'bks'])}", "JUMLAH")
    else:
        o.add(["satu", "dua", "tiga"][q - 1], "JUMLAH")


def add_note(o, pool, rng, paren_p=0.4):
    item = rng.choice(pool)
    note, tail = (item if isinstance(item, tuple) else (item, ""))
    note = gaya_catatan(fmt(note, rng), rng)
    if rng.random() < paren_p:
        o.add("("); o.add(note, "CATATAN", space=False)
        if tail: o.add(tail)
        o.raw(")")
    else:
        o.add(note, "CATATAN")
        if tail: o.add(tail)


def sep(o, style, rng):
    if style == "line":
        o.raw("\n")
    elif style == "dash":
        o.raw("\n- ")
    elif style == "num":
        pass
    else:
        o.raw(rng.choice([", "] * 5 + [",", " , ", " + ", " sama ", " sm ", " "]))


def seblak_block(o, toppings, rng, say_seblak=True):
    if say_seblak:
        o.add(rng.choice(["seblak", "seblak", "sblk", "seblaknya", "Seblak"]), "MENU")
        if rng.random() < 0.2:
            o.add(varian_noisy(rng.choice(SEBLAK_VAR), rng), "VARIAN")
        if rng.random() < 0.25:
            add_note(o, NOTE_ITEM, rng, paren_p=0.2)
        if rng.random() < 0.4:
            o.add(rng.choice(["toppingnya", "isinya", "pake", ":"])) if rng.random() < 0.7 else o.raw(":")
    style = rng.choice(["comma", "comma", "line", "dash", "paren"])
    chosen = rng.sample(toppings, rng.randint(2, 8))
    if style == "paren":
        o.add("(")
    elif style in ("line", "dash"):
        o.raw("\n- " if style == "dash" else "\n")
    for i, t in enumerate(chosen):
        o.add(surface(t["nama"], rng, short_ok=False), "TOPPING", space=not (style == "paren" and i == 0))
        if t["nama"] in TELUR_VAR and rng.random() < 0.3:
            o.add(varian_noisy(rng.choice(TELUR_VAR[t["nama"]]), rng), "VARIAN")
        add_qty(o, t["harga"], rng, p_none=0.3)
        if i < len(chosen) - 1:
            sep(o, "comma" if style == "paren" else style, rng)
    if style == "paren":
        o.raw(")")
    if rng.random() < 0.35:
        if rng.random() < 0.5:
            o.raw("\n")
        if rng.random() < 0.25:
            o.add("(")
            o.add(gaya_catatan(fmt(rng.choice(["pedes", "pedes banget", "ga pedes", "pedesnya sedang"]), rng), rng), "CATATAN", space=False)
            o.add(varian_noisy(rng.choice(SEBLAK_VAR), rng), "VARIAN")
            if rng.random() < 0.6:
                o.add(gaya_catatan(fmt(rng.choice(["lv {n}", "level {n}", "tanpa gula", "tanpa sayur", "gulanya dikit"]), rng), rng), "CATATAN")
            o.raw(")")
        else:
            add_note(o, NOTE_ITEM, rng, paren_p=0.3)


def menu_item(o, menus, addons, rng):
    m = rng.choice(menus)
    o.add(surface(m["nama"], rng), "MENU")
    var = m["varian"]
    if m["nama"] in ("Pop Ice", "Nutrisari") and var:
        if rng.random() < 0.85:
            if rng.random() < 0.3:
                o.add("rasa")
            o.add(varian_noisy(rng.choice(var.split(";")), rng), "VARIAN")
    elif var and not re.match(r"^\d+rb$", var):
        if rng.random() < 0.8:
            v = var.replace("genZ", rng.choice(["genz", "gen z", "genZ"]))
            if var in ("hemat", "wareug") and rng.random() < 0.3:
                if rng.random() < 0.5:
                    v = "paket " + v
                else:
                    o.add("yg")
            o.add(varian_noisy(v, rng), "VARIAN")
    elif re.match(r"^\d+rb$", var or "") and rng.random() < 0.6:   # varian harga: Udang Keju 12rb/15rb
        if rng.random() < 0.4:
            o.add("yg")
        o.add(rupiah(int(m["harga"]), rng), "NOMINAL")
        add_qty(o, None, rng, allow_nominal=False, p_none=0.3)
        return m
    pool_note = NOTE_DRINK if m["kelompok"] in DRINK_GROUPS else NOTE_ITEM
    mie_var = rng.choice(MIE_VAR) if m["kelompok"] in ("Mie Kocok Bandung", "Mie Ayam Kriting") and rng.random() < 0.25 else None
    var_dulu = rng.random() < 0.5

    def tulis_mie_var():
        pre = rng.choice(["", "", "di", "yg", "kuahnya"])
        if pre:
            o.add(pre)
        o.add(varian_noisy(mie_var, rng), "VARIAN")

    if mie_var and var_dulu:
        tulis_mie_var()
    note_dulu = rng.random() < 0.15                  # "pedes 5rb 1": catatan sebelum jumlah/nominal
    if note_dulu:
        add_note(o, pool_note, rng, paren_p=0.1)
    add_qty(o, m["harga"], rng, p_none=0.2)
    if mie_var and not var_dulu:
        tulis_mie_var()
    if m["kelompok"] in ("Mie Ayam Kriting", "Mie Kocok Bandung", "Promo Bakso Home Made") and rng.random() < 0.2:
        a = rng.choice([x for x in addons if x["kelompok"] == m["kelompok"]] or addons)
        o.add(rng.choice(["+", "add", "tambah", "pake"]))
        o.add(rng.choice(["ceker", "tulang", "kikil"]) if "Ceker" in a["nama"] or "Kikil" in a["nama"] else surface(a["nama"], rng), "TOPPING")
        add_qty(o, a["harga"], rng, p_none=0.6)
    if not note_dulu and rng.random() < 0.15:
        add_note(o, pool_note, rng)
    return m


def menu_block(o, menus, addons, rng, k):
    style = rng.choice(["comma", "comma", "line", "dash", "num"])
    if style in ("line", "dash", "num"):
        o.raw("\n- " if style == "dash" else "\n")
    for i in range(k):
        if style == "num":
            o.add(f"{i + 1}.")
        menu_item(o, menus, addons, rng)
        if i < k - 1:
            if style == "num":
                o.raw("\n")
            else:
                sep(o, style, rng)


def tanya_stok(o, menus, rng):
    """v3: 'Kiya besok ada udang keju ga? klo ada mau 6' -> menu yang ditanyakan lalu dipesan = MENU."""
    m = rng.choice(menus)
    a = rng.choice(["Kiya", "kiya", "Ki", "teh", "kak", ""])
    if a:
        o.add(a)
    if rng.random() < 0.4:
        o.add(rng.choice(["besok", "hari ini", "nanti sore"]), "CATATAN")
        o.add(rng.choice(["bakalan ada", "ada", "masih ada"]))
        o.add(surface(m["nama"], rng), "MENU")
    else:
        o.add(surface(m["nama"], rng), "MENU")
        o.add(rng.choice(["masih ada", "ada", "msh ada", "ready"]))
    o.add(rng.choice(["ga", "gak", "nggak", "ngga"])); o.raw(rng.choice(["?", "? ", "??", ""]))
    o.add(rng.choice(["Klo ada", "Kalo ada", "kalau ada", "kalo ada", "klo ready"]))
    o.add(rng.choice(["mau", "aku pengen", "aku mau", "pesen", "pengen"]))
    if rng.random() < 0.3 and m["varian"] and not re.match(r"^\d+rb$", m["varian"]):
        o.add(varian_noisy(rng.choice(m["varian"].split(";")), rng), "VARIAN")
    o.add(str(rng.randint(1, 6)), "JUMLAH")
    o.add(rng.choice(["ya", "porsi aja", "aja", "", "porsi"]))


def make_order(toppings, menus, addons, rng, eid):
    o = Order()
    if rng.random() < 0.06:                                      # v3: tanya stok dulu
        tanya_stok(o, menus, rng)
        return o.to_example(eid)
    op = fmt(rng.choice(OPENERS), rng)
    if op:
        o.add(op)
    if rng.random() < 0.08:                                      # v3: catatan di awal ("tapi dianter ke rumah yaa, mau ...")
        o.add(rng.choice(["tapi", "", ""]))
        add_note(o, NOTE_GLOBAL, rng, paren_p=0.0)
        o.raw(rng.choice([", ", " "]))
        o.add(rng.choice(["mau", "pengen", "", "aku mau"]))
    kind = rng.random()
    if kind < 0.60:                                              # seblak
        seblak_block(o, toppings, rng, say_seblak=rng.random() < 0.8)
    elif kind < 0.85:                                            # menu lain
        menu_block(o, menus, addons, rng, rng.randint(1, 4))
    else:                                                        # campuran
        seblak_block(o, toppings, rng, say_seblak=True)
        o.raw(rng.choice(["\n", ", ", " "]))
        o.add(rng.choice(["sama", "sm", "terus", "trs", "sama minumnya", "minumnya"]))
        menu_block(o, menus, addons, rng, rng.randint(1, 2))
    if rng.random() < 0.3:                                       # v3: 0.2 -> 0.3
        o.raw(rng.choice(["\n", ", ", " ", " ", ". "]))
        add_note(o, NOTE_GLOBAL, rng, paren_p=0.1)
    cl = fmt(rng.choice(CLOSERS), rng)
    if cl:
        o.raw(rng.choice([" ", ", ", "\n"]))
        o.add(cl, space=False)
    return o.to_example(eid)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--katalog", default="katalog_kiyaku.csv")
    ap.add_argument("--n", type=int, default=1000)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--out", default="train.jsonl")
    ap.add_argument("--preview", action="store_true")
    a = ap.parse_args()
    rng = random.Random(a.seed)
    toppings, menus, addons = load_catalog(a.katalog)
    seen, data, tries = set(), [], 0
    while len(data) < a.n and tries < a.n * 20:
        tries += 1
        ex = make_order(toppings, menus, addons, rng, f"gen_{len(data) + 1:04d}")
        key = ex["text"].lower()
        if key in seen:
            continue
        seen.add(key)
        data.append(ex)
    if a.preview:
        for ex in data:
            print(ex["text"]); print(" ".join(f"{t}/{l}" for t, l in zip(ex["tokens"], ex["labels"]))); print("-" * 60)
        return
    with open(a.out, "w", encoding="utf-8") as f:
        for ex in data:
            f.write(json.dumps(ex, ensure_ascii=False) + "\n")
    c = Counter(l[2:] for ex in data for l in ex["labels"] if l != "O")
    print(f"{len(data)} pesanan -> {a.out}")
    print("Entitas:", dict(c.most_common()))
    print("Rata-rata token per pesanan:", round(sum(len(e['tokens']) for e in data) / len(data), 1))


if __name__ == "__main__":
    main()
