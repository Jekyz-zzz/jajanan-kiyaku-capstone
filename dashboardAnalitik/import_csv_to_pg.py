"""Idempotent, transactional importer for dataset_final_kiyaku.csv -> PostgreSQL."""

from __future__ import annotations

import csv
import hashlib
import os
import sys
import uuid
from collections import Counter
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
CSV_PATH = BASE_DIR / "dataset_final_kiyaku.csv"
MIGRATION_PATH = BASE_DIR.parent / "database" / "migrations" / "003_analytics_historical_tables.sql"

EXPECTED_COLS = [
    "TANGGAL",
    "URAIAN",
    "PEMASUKAN",
    "PENGELUARAN",
    "SALDO",
    "PEMASUKAN_ANALISIS",
    "PENGELUARAN_ANALISIS",
    "STATUS_TRANSAKSI",
    "KATEGORI_TRANSAKSI",
    "LOKASI_PENJUALAN",
    "STATUS_KONFIRMASI_OWNER",
    "FLAG_PENDAPATAN_PENJUALAN",
    "FLAG_ADA_PENGELUARAN",
]


def load_database_url() -> str:
    """Resolve DATABASE_URL from environment or local dashboardAnalitik/.env without printing secrets."""
    if os.environ.get("DATABASE_URL"):
        return os.environ["DATABASE_URL"]
    env_file = BASE_DIR / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if stripped and not stripped.startswith("#") and stripped.startswith("DATABASE_URL="):
                return stripped.split("=", 1)[1].strip().strip('"').strip("'")
    raise RuntimeError(
        "DATABASE_URL tidak ditemukan. Set environment variable DATABASE_URL atau buat dashboardAnalitik/.env."
    )


def parse_nullable_decimal(raw: str | None) -> Decimal | None:
    if raw is None:
        return None
    txt = raw.strip()
    if txt == "" or txt.lower() in ("nan", "none", "null"):
        return None
    try:
        return Decimal(txt).quantize(Decimal("0.01"))
    except (InvalidOperation, ValueError) as exc:
        raise ValueError(f"Nominal tidak valid: {raw!r}") from exc


def parse_nullable_date(raw: str | None) -> date | None:
    if raw is None:
        return None
    txt = raw.strip()
    if txt == "" or txt.lower() in ("nan", "none", "null", "nat"):
        return None
    return date.fromisoformat(txt)


def parse_bool_strict(raw: str | None) -> bool:
    txt = (raw or "").strip().lower()
    if txt in ("true", "1", "yes"):
        return True
    if txt in ("false", "0", "no"):
        return False
    raise ValueError(f"Boolean tidak valid: {raw!r}")


def canonical_token(val: object) -> str:
    if val is None:
        return "<NULL>"
    if isinstance(val, Decimal):
        return f"{val:.2f}"
    if isinstance(val, bool):
        return "true" if val else "false"
    if isinstance(val, date):
        return val.isoformat()
    return str(val).strip()


def build_fingerprints(rows: list[dict[str, str]]) -> list[tuple[str, int, str, dict[str, object]]]:
    """Compute order-independent content_hash + per-content occurrence_seq + row_fingerprint."""
    counts: Counter[str] = Counter()
    prepared: list[tuple[str, int, str, dict[str, object]]] = []

    for idx, raw in enumerate(rows, start=1):
        entry_date = parse_nullable_date(raw.get("TANGGAL"))
        desc = (raw.get("URAIAN") or "").strip()
        if not desc:
            raise ValueError(f"Baris {idx}: URAIAN kosong")
        cash_in_raw = parse_nullable_decimal(raw.get("PEMASUKAN"))
        cash_out_raw = parse_nullable_decimal(raw.get("PENGELUARAN"))
        recorded_balance = parse_nullable_decimal(raw.get("SALDO"))
        if recorded_balance is None:
            raise ValueError(f"Baris {idx}: SALDO kosong")
        cash_in_analysis = parse_nullable_decimal(raw.get("PEMASUKAN_ANALISIS"))
        cash_out_analysis = parse_nullable_decimal(raw.get("PENGELUARAN_ANALISIS"))
        tx_status = (raw.get("STATUS_TRANSAKSI") or "").strip()
        cat_name = (raw.get("KATEGORI_TRANSAKSI") or "").strip()
        loc_name = (raw.get("LOKASI_PENJUALAN") or "").strip()
        owner_conf = (raw.get("STATUS_KONFIRMASI_OWNER") or "").strip()
        is_sales = parse_bool_strict(raw.get("FLAG_PENDAPATAN_PENJUALAN"))
        has_exp = parse_bool_strict(raw.get("FLAG_ADA_PENGELUARAN"))

        if entry_date is None and tx_status != "Saldo Awal":
            raise ValueError(f"Baris {idx}: TANGGAL kosong untuk status {tx_status!r}")

        payload = "|".join([
            canonical_token(entry_date),
            canonical_token(desc),
            canonical_token(cash_in_raw),
            canonical_token(cash_out_raw),
            canonical_token(recorded_balance),
            canonical_token(cash_in_analysis),
            canonical_token(cash_out_analysis),
            canonical_token(tx_status),
            canonical_token(cat_name),
            canonical_token(loc_name),
            canonical_token(owner_conf),
            canonical_token(is_sales),
            canonical_token(has_exp),
        ])
        content_hash = hashlib.sha256(payload.encode("utf-8")).hexdigest()
        counts[content_hash] += 1
        occ_seq = counts[content_hash]
        row_fp = hashlib.sha256(f"{content_hash}#{occ_seq}".encode("utf-8")).hexdigest()

        parsed = {
            "source_row_no": idx,
            "entry_date": entry_date,
            "description": desc,
            "cash_in_raw": cash_in_raw,
            "cash_out_raw": cash_out_raw,
            "recorded_balance": recorded_balance,
            "cash_in_analysis": cash_in_analysis,
            "cash_out_analysis": cash_out_analysis,
            "transaction_status": tx_status,
            "category_name": cat_name,
            "sales_location": loc_name,
            "owner_confirmation_status": owner_conf,
            "is_sales_revenue": is_sales,
            "has_expense": has_exp,
        }
        prepared.append((content_hash, occ_seq, row_fp, parsed))

    return prepared


def main() -> int:
    try:
        import psycopg  # type: ignore
    except ImportError:
        print("ERROR: Paket 'psycopg' belum terpasang. Jalankan: pip install \"psycopg[binary]\"", file=sys.stderr)
        return 1

    if not CSV_PATH.exists():
        print(f"ERROR: CSV tidak ditemukan di {CSV_PATH}", file=sys.stderr)
        return 1

    with CSV_PATH.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        if reader.fieldnames != EXPECTED_COLS:
            print(f"ERROR: Header CSV tidak sesuai: {reader.fieldnames}", file=sys.stderr)
            return 1
        raw_rows = list(reader)

    prepared = build_fingerprints(raw_rows)
    batch_id = str(uuid.uuid4())
    db_url = load_database_url()

    inserted = 0
    skipped = 0
    failed = 0

    with psycopg.connect(db_url) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM public.outlets WHERE code = 'PUSAT' LIMIT 1")
            pusat_row = cur.fetchone()
            pusat_outlet_id = pusat_row[0] if pusat_row else None

            for (content_hash, occ_seq, row_fp, parsed), raw in zip(prepared, raw_rows):
                outlet_id = pusat_outlet_id if parsed["sales_location"] == "Rumah" else None
                cur.execute(
                    """
                    INSERT INTO public.analytics_csv_staging (
                        batch_id, source_filename, source_row_no, content_hash, occurrence_seq, row_fingerprint,
                        raw_tanggal, raw_uraian, raw_pemasukan, raw_pengeluaran, raw_saldo,
                        raw_pemasukan_analisis, raw_pengeluaran_analisis, raw_status_transaksi,
                        raw_kategori_transaksi, raw_lokasi_penjualan, raw_status_konfirmasi_owner,
                        raw_flag_pendapatan_penjualan, raw_flag_ada_pengeluaran, validation_status
                    ) VALUES (
                        %s, %s, %s, %s, %s, %s,
                        %s, %s, %s, %s, %s,
                        %s, %s, %s,
                        %s, %s, %s,
                        %s, %s, 'VALID'
                    )
                    """,
                    (
                        batch_id,
                        CSV_PATH.name,
                        parsed["source_row_no"],
                        content_hash,
                        occ_seq,
                        row_fp,
                        raw.get("TANGGAL"),
                        raw.get("URAIAN"),
                        raw.get("PEMASUKAN"),
                        raw.get("PENGELUARAN"),
                        raw.get("SALDO"),
                        raw.get("PEMASUKAN_ANALISIS"),
                        raw.get("PENGELUARAN_ANALISIS"),
                        raw.get("STATUS_TRANSAKSI"),
                        raw.get("KATEGORI_TRANSAKSI"),
                        raw.get("LOKASI_PENJUALAN"),
                        raw.get("STATUS_KONFIRMASI_OWNER"),
                        raw.get("FLAG_PENDAPATAN_PENJUALAN"),
                        raw.get("FLAG_ADA_PENGELUARAN"),
                    ),
                )

                cur.execute(
                    """
                    INSERT INTO public.analytics_financial_entries (
                        row_fingerprint, content_hash, occurrence_seq, source_row_no,
                        entry_date, description, cash_in_raw, cash_out_raw, recorded_balance,
                        cash_in_analysis, cash_out_analysis, transaction_status, category_name,
                        sales_location, outlet_id, owner_confirmation_status,
                        is_sales_revenue, has_expense, batch_id
                    ) VALUES (
                        %s, %s, %s, %s,
                        %s, %s, %s, %s, %s,
                        %s, %s, %s, %s,
                        %s, %s, %s,
                        %s, %s, %s
                    )
                    ON CONFLICT (row_fingerprint) DO NOTHING
                    """,
                    (
                        row_fp,
                        content_hash,
                        occ_seq,
                        parsed["source_row_no"],
                        parsed["entry_date"],
                        parsed["description"],
                        parsed["cash_in_raw"],
                        parsed["cash_out_raw"],
                        parsed["recorded_balance"],
                        parsed["cash_in_analysis"],
                        parsed["cash_out_analysis"],
                        parsed["transaction_status"],
                        parsed["category_name"],
                        parsed["sales_location"],
                        outlet_id,
                        parsed["owner_confirmation_status"],
                        parsed["is_sales_revenue"],
                        parsed["has_expense"],
                        batch_id,
                    ),
                )
                if cur.rowcount == 1:
                    inserted += 1
                else:
                    skipped += 1

            cur.execute(
                """
                SELECT
                    COUNT(*)::int AS total_rows,
                    COALESCE(SUM(cash_in_raw), 0) AS total_pemasukan_raw,
                    COALESCE(SUM(cash_out_raw), 0) AS total_pengeluaran_raw,
                    COALESCE(SUM(cash_in_analysis), 0) AS total_pemasukan_analisis,
                    COALESCE(SUM(cash_out_analysis), 0) AS total_pengeluaran_analisis,
                    COALESCE(SUM(cash_in_analysis) FILTER (WHERE is_sales_revenue), 0) AS omzet_penjualan,
                    (SELECT recorded_balance FROM public.analytics_financial_entries ORDER BY source_row_no DESC LIMIT 1) AS saldo_akhir
                FROM public.analytics_financial_entries
                """
            )
            summary = cur.fetchone()
        conn.commit()

    print(f"BATCH_ID={batch_id}")
    print(f"IMPORT_COUNTS: total={len(raw_rows)} inserted={inserted} skipped={skipped} failed={failed}")
    print(f"VERIFICATION: {summary}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
