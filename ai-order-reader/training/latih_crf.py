"""Latih CRF (fitur identik dengan crf_reader.py / notebook), pilih c1,c2 dengan F1 dev, ekspor JSON."""
import json, csv, re, random, sys, time
import sklearn_crfsuite
from seqeval.metrics import f1_score
from crf_reader import fitur_kalimat, CRFReader

train_path, out_path, versi = sys.argv[1], sys.argv[2], sys.argv[3]
def load(p): return [json.loads(l) for l in open(p, encoding="utf-8")]
def kata(s): return [w for w in re.findall(r"[^\W\d_]+", (s or "").lower()) if len(w) > 1 and w != "rb"]
LEX = {"menu": set(), "topping": set(), "varian": set()}
for r in csv.DictReader(open("katalog_kiyaku.csv", encoding="utf-8")):
    LEX["topping" if r["jenis"] in ("TOPPING", "TAMBAHAN") else "menu"].update(kata(r["nama"]))
    LEX["varian"].update(kata(r["varian"]))

data = load(train_path); rng = random.Random(42); rng.shuffle(data)
n_val = int(0.1 * len(data)); val, train = data[:n_val], data[n_val:]
dev = load("dev.jsonl") + load("dev_reva.jsonl")
X = lambda d: [fitur_kalimat(e["tokens"], LEX) for e in d]
Y = lambda d: [e["labels"] for e in d]
Xt, yt, Xv, yv, Xd, yd = X(train), Y(train), X(val), Y(val), X(dev), Y(dev)
def latih(c1, c2, X_, y_):
    m = sklearn_crfsuite.CRF(algorithm="lbfgs", c1=c1, c2=c2, max_iterations=200, all_possible_transitions=True)
    m.fit(X_, y_); return m
hasil = []
for c1, c2 in [(0.01, 0.01), (0.05, 0.05), (0.1, 0.1), (0.25, 0.05), (0.5, 0.01)]:
    m = latih(c1, c2, Xt, yt)
    hasil.append((f1_score(yd, m.predict(Xd)), f1_score(yv, m.predict(Xv)), c1, c2))
    print(f"c1={c1} c2={c2}  F1 train-dev={hasil[-1][1]:.3f}  F1 dev={hasil[-1][0]:.3f}")
fd, fv, C1, C2 = max(hasil)
crf = latih(C1, C2, Xt + Xv, yt + yv)
state, trans = {}, {}
for (a, l), w in crf.state_features_.items(): state.setdefault(a, {})[l] = round(w, 6)
for (a, b), w in crf.transition_features_.items(): trans.setdefault(a, {})[b] = round(w, 6)
json.dump({"labels": list(crf.classes_), "state": state, "trans": trans,
           "lex": {k: sorted(v) for k, v in LEX.items()}, "versi": versi, "c1": C1, "c2": C2},
          open(out_path, "w"), ensure_ascii=False, separators=(",", ":"))
r = CRFReader(out_path); pd_ = [r.tag(e["tokens"]) for e in dev]
print(f"Terpilih c1={C1} c2={C2} | dev F1 (31 chat) = {f1_score(yd, pd_):.3f} | exact {sum(a==b for a,b in zip(yd,pd_))}/{len(dev)}")
