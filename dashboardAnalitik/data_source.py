"""Fail-closed Dual Data Source router for Kiyaku Analytics Dashboard.

Separates:
- `api` (Production / Authenticated Gateway): Dedicated Analytics API only.
- `preview_dataset` (GitHub Preview / Development): Verified aggregate/synthetic CSV only.

Cross-configurations and automatic fallbacks between sources are strictly forbidden.
"""

from __future__ import annotations

import csv
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, InvalidOperation
import os
from pathlib import Path
from typing import Any

from api_client import (
    AnalyticsApiError,
    fetch_daily_series,
    fetch_overview,
    fetch_products,
)

DEFAULT_PREVIEW_DATASET_PATH = Path(__file__).resolve().parent / "dataset_dummy_kiyaku.csv"
ALLOWED_DATA_SOURCES = frozenset({"api", "preview_dataset"})
ALLOWED_MODES = frozenset({"production", "development", "preview"})

REQUIRED_PREVIEW_COLUMNS = frozenset(
    {
        "TANGGAL",
        "URAIAN",
        "PEMASUKAN_ANALISIS",
        "PENGELUARAN_ANALISIS",
        "KATEGORI_TRANSAKSI",
        "LOKASI_PENJUALAN",
        "FLAG_PENDAPATAN_PENJUALAN",
        "FLAG_ADA_PENGELUARAN",
    }
)

DISALLOWED_PII_COLUMNS = frozenset(
    {
        "email",
        "phone",
        "no_hp",
        "telepon",
        "whatsapp",
        "wa",
        "alamat",
        "address",
        "nik",
        "ktp",
        "customer_name",
        "nama_pelanggan",
        "password",
        "token",
    }
)


class DataSourceConfigError(RuntimeError):
    """Raised when environment data source configuration is invalid or cross-configured."""


class PreviewDatasetError(RuntimeError):
    """Raised when the preview dataset is missing, malformed, or fails safety validation."""


@dataclass(frozen=True)
class DataSourceConfig:
    mode: str
    data_source: str


def resolve_data_source_config(env: dict[str, str] | None = None) -> DataSourceConfig:
    """Resolve and validate ANALYTICS_MODE and ANALYTICS_DATA_SOURCE fail-closed."""
    source_env = os.environ if env is None else env

    raw_mode = (source_env.get("ANALYTICS_MODE") or "production").strip().lower()
    raw_source = (source_env.get("ANALYTICS_DATA_SOURCE") or "api").strip().lower()

    if raw_mode not in ALLOWED_MODES:
        raise DataSourceConfigError(
            f"ANALYTICS_MODE tidak valid: '{raw_mode}'. Gunakan production, development, atau preview."
        )
    if raw_source not in ALLOWED_DATA_SOURCES:
        raise DataSourceConfigError(
            f"ANALYTICS_DATA_SOURCE tidak valid: '{raw_source}'. Gunakan api atau preview_dataset."
        )

    if raw_mode == "production" and raw_source == "preview_dataset":
        raise DataSourceConfigError(
            "Konfigurasi silang ditolak: preview_dataset tidak diizinkan saat ANALYTICS_MODE=production."
        )

    if raw_mode == "preview" and raw_source == "api":
        raise DataSourceConfigError(
            "Konfigurasi silang ditolak: ANALYTICS_MODE=preview tidak boleh terhubung ke Analytics API."
        )

    if raw_source == "preview_dataset":
        forbidden_vars = [
            key
            for key in ("DATABASE_URL", "ANALYTICS_SERVICE_SECRET", "KIYAKU_BACKEND_INTERNAL_URL")
            if (source_env.get(key) or "").strip()
        ]
        if forbidden_vars:
            raise DataSourceConfigError(
                "Konfigurasi silang ditolak: mode preview_dataset tidak boleh memiliki credential/URL backend atau database "
                f"({', '.join(forbidden_vars)})."
            )

    return DataSourceConfig(mode=raw_mode, data_source=raw_source)


def _parse_decimal(raw_val: str | None) -> Decimal:
    cleaned = (raw_val or "").strip()
    if not cleaned:
        return Decimal("0.00")
    try:
        val = Decimal(cleaned).quantize(Decimal("0.01"))
    except (InvalidOperation, ValueError) as exc:
        raise PreviewDatasetError(f"Nilai nominal preview dataset tidak valid: '{raw_val}'.") from exc
    if val < 0:
        raise PreviewDatasetError(f"Nilai nominal preview dataset tidak boleh negatif: '{raw_val}'.")
    return val


def _parse_bool(raw_val: str | None) -> bool:
    return (raw_val or "").strip().lower() == "true"


def load_preview_dataset(
    start_date: str,
    end_date: str,
    outlet_id: str | None = None,
    *,
    dataset_path: Path | None = None,
) -> dict[str, dict[str, Any]]:
    """Load and aggregate the verified synthetic/aggregate CSV for Preview mode."""
    target_path = Path(dataset_path) if dataset_path is not None else DEFAULT_PREVIEW_DATASET_PATH
    if not target_path.exists() or not target_path.is_file():
        raise PreviewDatasetError(
            f"Dataset preview tidak ditemukan di '{target_path.name}'. Preview mode gagal (fail-closed)."
        )

    try:
        start_dt = date.fromisoformat(start_date)
        end_dt = date.fromisoformat(end_date)
    except ValueError as exc:
        raise PreviewDatasetError("Format rentang tanggal preview tidak valid (harus YYYY-MM-DD).") from exc

    if start_dt > end_dt:
        raise PreviewDatasetError("Tanggal mulai tidak boleh melebihi tanggal akhir.")

    with target_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames:
            raise PreviewDatasetError("Dataset preview kosong atau tidak memiliki header.")

        normalized_headers = {col.strip().lower() for col in reader.fieldnames if col}
        pii_found = sorted(normalized_headers & DISALLOWED_PII_COLUMNS)
        if pii_found:
            raise PreviewDatasetError(
                f"Dataset preview ditolak karena mengandung kolom sensitif/PII: {', '.join(pii_found)}."
            )

        missing_cols = sorted(REQUIRED_PREVIEW_COLUMNS - set(reader.fieldnames))
        if missing_cols:
            raise PreviewDatasetError(
                f"Dataset preview tidak sesuai skema. Kolom hilang: {', '.join(missing_cols)}."
            )

        gross_sales = Decimal("0.00")
        sale_count = 0
        expense_count = 0
        total_expenses = Decimal("0.00")

        by_outlet: dict[str, dict[str, Any]] = {}
        by_exp_cat: dict[str, dict[str, Any]] = {}
        daily_map: dict[str, Decimal] = {}
        available_dates: list[date] = []

        outlet_filter = outlet_id.strip().lower() if outlet_id and outlet_id.strip() else None

        for row in reader:
            raw_tgl = (row.get("TANGGAL") or "").strip()
            if not raw_tgl:
                continue
            try:
                row_dt = date.fromisoformat(raw_tgl)
            except ValueError as exc:
                raise PreviewDatasetError(f"Tanggal tidak valid pada dataset preview: '{raw_tgl}'.") from exc

            available_dates.append(row_dt)
            if row_dt < start_dt or row_dt > end_dt:
                continue

            lokasi = (row.get("LOKASI_PENJUALAN") or "").strip() or "Tidak Diketahui"
            if outlet_filter and lokasi.lower() != outlet_filter:
                continue

            is_sale = _parse_bool(row.get("FLAG_PENDAPATAN_PENJUALAN"))
            is_expense = _parse_bool(row.get("FLAG_ADA_PENGELUARAN"))
            pemasukan = _parse_decimal(row.get("PEMASUKAN_ANALISIS"))
            pengeluaran = _parse_decimal(row.get("PENGELUARAN_ANALISIS"))
            kategori = (row.get("KATEGORI_TRANSAKSI") or "").strip() or "Tanpa Kategori"

            if is_sale and pemasukan > 0:
                gross_sales += pemasukan
                sale_count += 1
                daily_map[raw_tgl] = daily_map.get(raw_tgl, Decimal("0.00")) + pemasukan
                out_entry = by_outlet.setdefault(
                    lokasi,
                    {"outletName": lokasi, "saleCount": 0, "grossSales": Decimal("0.00")},
                )
                out_entry["saleCount"] += 1
                out_entry["grossSales"] += pemasukan

            if is_expense and pengeluaran > 0:
                expense_count += 1
                total_expenses += pengeluaran

                cat_entry = by_exp_cat.setdefault(
                    kategori,
                    {
                        "expenseCategoryName": kategori,
                        "expenseCount": 0,
                        "total": Decimal("0.00"),
                    },
                )
                cat_entry["expenseCount"] += 1
                cat_entry["total"] += pengeluaran

        if not available_dates:
            raise PreviewDatasetError("Dataset preview tidak memiliki baris bertanggal yang valid.")

    by_outlet_rows = [
        {
            "outletName": entry["outletName"],
            "saleCount": entry["saleCount"],
            "grossSalesExact": f"{entry['grossSales']:.2f}",
        }
        for entry in sorted(by_outlet.values(), key=lambda x: x["grossSales"], reverse=True)
    ]

    by_exp_rows = [
        {
            "expenseCategoryName": entry["expenseCategoryName"],
            "expenseCount": entry["expenseCount"],
            "internalExpensesExact": None,
            "externalExpensesExact": None,
            "totalExpensesExact": f"{entry['total']:.2f}",
        }
        for entry in sorted(
            by_exp_cat.values(),
            key=lambda x: x["total"],
            reverse=True,
        )
    ]

    series_rows = [
        {
            "date": dt_key,
            "grossSalesExact": f"{amount:.2f}",
            "netSalesExact": f"{amount:.2f}",
            "grossProfitExact": None,
        }
        for dt_key, amount in sorted(daily_map.items())
    ]

    return {
        "sourceMode": "preview_dataset",
        "datasetDateBounds": {
            "minDate": min(available_dates).isoformat(),
            "maxDate": max(available_dates).isoformat(),
        },
        "overview": {
            "meta": {
                "dataSource": "PREVIEW_DATASET",
                "timezone": "Asia/Jakarta",
                "startDate": start_date,
                "endDate": end_date,
                "outletId": outlet_id,
            },
            "sales": {
                "saleCount": sale_count,
                "grossSalesExact": f"{gross_sales:.2f}",
                "platformFeeExact": None,
                "netSalesExact": f"{gross_sales:.2f}",
            },
            "expenses": {
                "expenseCount": expense_count,
                "internalExpensesExact": None,
                "externalExpensesExact": None,
                "totalExpensesExact": f"{total_expenses:.2f}",
            },
            "profitability": {
                "totalHppExact": None,
                "grossProfitExact": None,
            },
            "accountBalances": [],
            "byOutlet": by_outlet_rows,
            "byPaymentMethod": [],
            "byExpenseCategory": by_exp_rows,
        },
        "daily": {
            "meta": {
                "dataSource": "PREVIEW_DATASET",
                "timezone": "Asia/Jakarta",
                "startDate": start_date,
                "endDate": end_date,
            },
            "series": series_rows,
        },
        "products": {
            "meta": {
                "dataSource": "PREVIEW_DATASET",
                "timezone": "Asia/Jakarta",
                "startDate": start_date,
                "endDate": end_date,
            },
            "items": [],
        },
    }


def load_dashboard_data(
    start_date: str,
    end_date: str,
    outlet_id: str | None = None,
    *,
    gateway_assertion: str | None = None,
    env: dict[str, str] | None = None,
    dataset_path: Path | None = None,
) -> dict[str, dict[str, Any]]:
    """Load dashboard data strictly from the configured source without fallback."""
    config = resolve_data_source_config(env)

    if config.data_source == "preview_dataset":
        return load_preview_dataset(
            start_date,
            end_date,
            outlet_id,
            dataset_path=dataset_path,
        )

    try:
        overview = fetch_overview(start_date, end_date, outlet_id, gateway_assertion=gateway_assertion)
        daily = fetch_daily_series(start_date, end_date, outlet_id, gateway_assertion=gateway_assertion)
        products = fetch_products(start_date, end_date, outlet_id, limit=200, gateway_assertion=gateway_assertion)
    except AnalyticsApiError:
        raise

    return {
        "sourceMode": "api",
        "overview": overview,
        "daily": daily,
        "products": products,
    }
