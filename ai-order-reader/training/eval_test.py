"""EVALUASI AKHIR - dijalankan sekali setelah model dikunci (crf-v3, 15 Des 2026)."""
import json, sys
from seqeval.metrics import f1_score, precision_score, recall_score, classification_report
from crf_reader import CRFReader
r = CRFReader(sys.argv[1]); d = [json.loads(l) for l in open(sys.argv[2])]
y = [e["labels"] for e in d]; p = [r.tag(e["tokens"]) for e in d]
seb = [i for i, e in enumerate(d) if any("seblak" in t.lower() or "sblk" in t.lower() for t in e["tokens"]) or any(l.endswith("TOPPING") for l in e["labels"])]
non = [i for i in range(len(d)) if i not in seb]
for nama, idx in [("semua", range(len(d))), ("seblak", seb), ("non-seblak", non)]:
    yy = [y[i] for i in idx]; pp = [p[i] for i in idx]
    print(f"{nama:11s} n={len(yy):2d}  P={precision_score(yy,pp):.3f} R={recall_score(yy,pp):.3f} F1={f1_score(yy,pp):.3f}  exact={sum(a==b for a,b in zip(yy,pp))}/{len(yy)}")
print(classification_report(y, p, digits=3, zero_division=0))
json.dump([{"id": e["id"], "gold": g, "pred": q} for e, g, q in zip(d, y, p)], open(sys.argv[3], "w"), ensure_ascii=False)
