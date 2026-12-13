"""PostgreSQL read-only data access layer for Kiyaku Analytics Dashboard."""

from __future__ import annotations

import os
from pathlib import Path

import pandas as pd
import psycopg
from psycopg import errors as pg_errors

BASE_DIR = Path(__file__).resolve().parent

FINAL_SCHEMA_COLS = [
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

NUMERIC_COLS = (
    "PEMASUKAN",
    "PENGELUARAN",
    "SALDO",
    "PEMASUKAN_ANALISIS",
    "PENGELUARAN_ANALISIS",
)

BOOL_COLS = (
    "FLAG_PENDAPATAN_PENJUALAN",
    "FLAG_ADA_PENGELUARAN",
)

ANALYTICS_ENTRIES_SQL = """
SELECT
    entry_date AS "TANGGAL",
    description AS "URAIAN",
    cash_in_raw AS "PEMASUKAN",
    cash_out_raw AS "PENGELUARAN",
    recorded_balance AS "SALDO",
    cash_in_analysis AS "PEMASUKAN_ANALISIS",
    cash_out_analysis AS "PENGELUARAN_ANALISIS",
    transaction_status AS "STATUS_TRANSAKSI",
    category_name AS "KATEGORI_TRANSAKSI",
    sales_location AS "LOKASI_PENJUALAN",
    owner_confirmation_status AS "STATUS_KONFIRMASI_OWNER",
    is_sales_revenue AS "FLAG_PENDAPATAN_PENJUALAN",
    has_expense AS "FLAG_ADA_PENGELUARAN"
FROM public.analytics_financial_entries
ORDER BY source_row_no ASC
"""


class AnalyticsDatabaseError(RuntimeError):
    """Base error for PostgreSQL analytics data access."""


class DatabaseConfigError(AnalyticsDatabaseError):
    """Raised when DATABASE_URL is missing or empty."""


class DatabaseConnectionError(AnalyticsDatabaseError):
    """Raised when connecting to PostgreSQL fails."""


class DatabaseSchemaError(AnalyticsDatabaseError):
    """Raised when the expected analytics table does not exist."""


class DatabaseQueryError(AnalyticsDatabaseError):
    """Raised when querying analytics data fails."""


class EmptyDatasetError(AnalyticsDatabaseError):
    """Raised when analytics_financial_entries contains zero rows."""


def load_database_url() -> str:
    """Resolve DATABASE_URL from environment or local dashboardAnalitik/.env without exposing secrets."""
    env_url = (os.environ.get("DATABASE_URL") or "").strip()
    if env_url:
        return env_url

    env_file = BASE_DIR / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if stripped and not stripped.startswith("#") and stripped.startswith("DATABASE_URL="):
                val = stripped.split("=", 1)[1].strip().strip('"').strip("'")
                if val:
                    return val

    raise DatabaseConfigError(
        "DATABASE_URL belum dikonfigurasi. Atur environment variable DATABASE_URL atau isi dashboardAnalitik/.env."
    )


def fetch_analytics_entries(database_url: str | None = None) -> pd.DataFrame:
    """Fetch all historical analytics entries from PostgreSQL in read-only mode."""
    db_url = (database_url or "").strip() or load_database_url()

    try:
        with psycopg.connect(db_url, options="-c default_transaction_read_only=on") as conn:
            with conn.cursor() as cur:
                cur.execute(ANALYTICS_ENTRIES_SQL)
                rows = cur.fetchall()
                col_names = [desc.name for desc in cur.description] if cur.description else list(FINAL_SCHEMA_COLS)
    except pg_errors.UndefinedTable as exc:
        raise DatabaseSchemaError(
            "Tabel public.analytics_financial_entries belum tersedia. Jalankan migrasi 003 terlebih dahulu."
        ) from exc
    except psycopg.OperationalError as exc:
        raise DatabaseConnectionError(
            "Gagal terhubung ke PostgreSQL. Pastikan layanan PostgreSQL aktif dan konfigurasi koneksi benar."
        ) from exc
    except psycopg.Error as exc:
        raise DatabaseQueryError(f"Gagal membaca data analitik dari PostgreSQL ({exc.sqlstate or 'DB_ERR'}).") from exc

    if not rows:
        raise EmptyDatasetError(
            "Tabel public.analytics_financial_entries masih kosong (0 baris). Jalankan import data terlebih dahulu."
        )

    df = pd.DataFrame(rows, columns=col_names)
    df = df[FINAL_SCHEMA_COLS].copy()

    df["TANGGAL"] = pd.to_datetime(df["TANGGAL"], errors="coerce")
    for col in NUMERIC_COLS:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    for col in BOOL_COLS:
        df[col] = df[col].astype(bool)

    return df
