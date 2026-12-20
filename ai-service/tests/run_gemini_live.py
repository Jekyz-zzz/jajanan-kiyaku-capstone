"""Uji Gemini sungguhan, jawaban lengkap, tanggal relatif, dan 16 penolakan."""

import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient

import assistant
import main
from test_assistant import OUTSIDE, OUTSIDE_WITH_METRIC_WORDS

if not os.getenv("GEMINI_API_KEY") or not os.getenv("GEMINI_MODEL"):
    sys.exit("GEMINI_API_KEY dan GEMINI_MODEL belum disetel. Uji live belum dijalankan.")

controls = [
    ("Untung hari ini berapa?", "2026-12-03", "get_profit", {"profit_idr": 150000}),
    ("Ringkasan lemarin?", "2026-12-02", "get_daily_summary", {
        "revenue_idr": 265000, "expenses_idr": 35000, "profit_idr": None,
        "cash_variance_idr": None, "qris_variance_idr": None,
    }),
    ("How much was revenue yesterday?", "2026-12-02", "get_revenue", {"revenue_idr": 265000}),
    ("Daily summary 2 days ago?", "2026-12-01", "get_daily_summary", {
        "revenue_idr": 0, "expenses_idr": 0, "profit_idr": 0,
        "cash_variance_idr": 0, "qris_variance_idr": 0,
    }),
]

with patch.dict(os.environ, {"ASSISTANT_MODE": "gemini", "KIYAKU_REPORTS_URL": "", "FASTAPI_SERVICE_TOKEN": ""}), \
     patch("main.select_gemini", wraps=main.select_gemini) as provider, \
     patch("assistant.httpx.post", wraps=assistant.httpx.post) as provider_http, \
     TestClient(main.app) as client:
    control_rows = []
    for question, expected_date, expected_tool, expected_amounts in controls:
        before = provider.call_count
        before_http = provider_http.call_count
        res = client.post("/api/v1/assistant/chat", json={"question": question})
        body = res.json()
        provider_calls = provider.call_count - before
        provider_http_calls = provider_http.call_count - before_http
        passed = (
            res.status_code == 200 and body.get("mode") == "gemini"
            and body.get("source") == "sample" and body.get("status") == "answered"
            and body.get("report_date") == expected_date and body.get("tool") == expected_tool
            and body.get("amounts_idr") == expected_amounts
            and provider_calls == 1 and provider_http_calls >= 1
            and all(assistant.LABELS[key] in body.get("answer", "") for key in expected_amounts)
        )
        control_rows.append({
            "pertanyaan": question, "http": res.status_code, "status": body.get("status"),
            "tanggal": body.get("report_date"), "fungsi": body.get("tool"),
            "nominal_idr": body.get("amounts_idr"), "jawaban": body.get("answer"),
            "panggilan_pemilih": provider_calls, "panggilan_http_gemini": provider_http_calls,
            "lulus": passed,
        })

    rows = []
    for question in OUTSIDE + OUTSIDE_WITH_METRIC_WORDS:
        before = provider.call_count
        before_http = provider_http.call_count
        res = client.post("/api/v1/assistant/chat", json={"question": question})
        body = res.json()
        provider_calls = provider.call_count - before
        provider_http_calls = provider_http.call_count - before_http
        passed = (
            res.status_code == 200 and body.get("mode") == "gemini"
            and body.get("status") == "out_of_scope" and provider_calls == provider_http_calls == 0
            and all(body.get(k) is None for k in ("amounts_idr", "source", "tool", "report_date"))
        )
        rows.append({
            "pertanyaan": question, "http": res.status_code, "status": body.get("status"),
            "jawaban": body.get("answer"), "panggilan_gemini": provider_calls,
            "panggilan_http_gemini": provider_http_calls, "lulus": passed,
        })

    ok = sum(row["lulus"] for row in rows)
    controls_ok = sum(row["lulus"] for row in control_rows)
    out = {
        "run_utc": datetime.now(timezone.utc).isoformat(), "model": os.environ["GEMINI_MODEL"],
        "data": "simulasi tanpa DB", "control_gemini_live": controls_ok == len(control_rows),
        "kontrol": control_rows, "kontrol_lulus": controls_ok,
        "lulus": ok, "total": len(rows), "hasil": rows,
    }
    dest = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("hasil-uji-gemini-live.json")
    dest.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Kontrol Gemini {controls_ok}/{len(control_rows)}; penolakan {ok}/{len(rows)}; detail: {dest}")
    sys.exit(0 if ok == len(rows) and controls_ok == len(control_rows) else 1)
