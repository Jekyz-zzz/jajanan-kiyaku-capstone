"""Dashboard Analitik Keuangan Jajanan Kiyaku (Read-Only Gateway Mode)."""

from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path
from zoneinfo import ZoneInfo

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

from api_client import (
    AnalyticsApiError,
    AnalyticsAuthError,
    AnalyticsRateLimitError,
    AnalyticsResponseError,
    AnalyticsUnavailableError,
    format_rupiah_exact,
)
from data_source import (
    DataSourceConfigError,
    PreviewDatasetError,
    load_dashboard_data,
    resolve_data_source_config,
)

ASSETS_DIR = Path(__file__).resolve().parent / "assets"
FAVICON_PATH = ASSETS_DIR / "favicon-kiyaku.png"

st.set_page_config(
    page_title="Analitik Keuangan — Jajanan Kiyaku",
    page_icon=str(FAVICON_PATH) if FAVICON_PATH.exists() else None,
    layout="wide",
    initial_sidebar_state="expanded",
)

JAKARTA_TZ = ZoneInfo("Asia/Jakarta")


def get_gateway_assertion() -> str | None:
    try:
        headers = st.context.headers
        if headers:
            return headers.get("X-Analytics-Gateway-Assertion") or headers.get(
                "x-analytics-gateway-assertion"
            )
    except Exception:
        return None
    return None


def main() -> None:
    st.title("Analitik Keuangan — Jajanan Kiyaku")

    try:
        config = resolve_data_source_config()
    except DataSourceConfigError as exc:
        st.error(f"Konfigurasi Sumber Data Ditolak (Fail-Closed): {exc}")
        st.stop()

    is_preview = config.data_source == "preview_dataset"
    if is_preview:
        st.caption(
            "Mode Preview / Development — Sumber Data: Dataset Agregat Sintetis "
            "(dataset_dummy_kiyaku.csv · Non-Operasional)"
        )
        st.info(
            "Anda berada pada mode Preview/Development menggunakan dataset agregat sintetis "
            "(tanpa koneksi database/API produksi). Forecasting tetap dinonaktifkan."
        )
    else:
        st.caption("Sumber Data: Dedicated Analytics API (POS Live · Asia/Jakarta · Read-Only)")

    today_jkt = pd.Timestamp.now(tz=JAKARTA_TZ).date()
    if is_preview:
        default_start = date(2026, 1, 5)
        default_end = date(2026, 4, 17)
        max_picker_date = max(today_jkt, default_end)
    else:
        default_start = today_jkt.replace(day=1)
        default_end = today_jkt
        max_picker_date = today_jkt

    with st.sidebar:
        st.subheader("Filter Analitik")
        date_range = st.date_input(
            "Rentang Tanggal (Asia/Jakarta)",
            value=(default_start, default_end),
            max_value=max_picker_date,
        )
        if isinstance(date_range, (tuple, list)) and len(date_range) == 2:
            start_dt, end_dt = date_range[0], date_range[1]
        elif isinstance(date_range, (tuple, list)) and len(date_range) == 1:
            start_dt = end_dt = date_range[0]
        else:
            start_dt = end_dt = date_range

        if (end_dt - start_dt).days + 1 > 366:
            st.error("Rentang tanggal maksimal adalah 366 hari.")
            st.stop()

        outlet_label = (
            "Filter Lokasi / Outlet (opsional, mis. Rumah/Kerkof/CFD)"
            if is_preview
            else "Filter Outlet ID (opsional, kosong = semua outlet)"
        )
        outlet_filter = st.text_input(outlet_label, value="").strip()
        if st.button("Muat Ulang Data", use_container_width=True):
            st.rerun()

    start_str = start_dt.isoformat() if isinstance(start_dt, date) else str(start_dt)
    end_str = end_dt.isoformat() if isinstance(end_dt, date) else str(end_dt)
    outlet_arg = outlet_filter or None
    assertion = None if is_preview else get_gateway_assertion()

    try:
        bundle = load_dashboard_data(
            start_str,
            end_str,
            outlet_arg,
            gateway_assertion=assertion,
        )
        overview = bundle["overview"]
        daily = bundle["daily"]
        products = bundle["products"]
    except DataSourceConfigError as exc:
        st.error(f"Konfigurasi Sumber Data Ditolak (Fail-Closed): {exc}")
        st.stop()
    except PreviewDatasetError as exc:
        st.error(f"Gagal memuat dataset preview: {exc}")
        st.stop()
    except AnalyticsAuthError as exc:
        st.error(f"Autentikasi Sesi Analitik Gagal: {exc}")
        st.stop()
    except AnalyticsRateLimitError as exc:
        st.warning(str(exc))
        st.stop()
    except (AnalyticsUnavailableError, AnalyticsResponseError, AnalyticsApiError) as exc:
        st.error(f"Gagal memuat data dari Backend Analytics API: {exc}")
        st.stop()

    sales = overview.get("sales", {})
    expenses = overview.get("expenses", {})
    profitability = overview.get("profitability", {})

    st.subheader("Ringkasan Keuangan (POS Live)")
    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Omzet Penjualan (Gross)", format_rupiah_exact(sales.get("grossSalesExact")))
    c2.metric("Platform Fee QRIS", format_rupiah_exact(sales.get("platformFeeExact")))
    c3.metric("Penerimaan Bersih (Net)", format_rupiah_exact(sales.get("netSalesExact")))
    c4.metric("Transaksi SALE Selesai", f"{sales.get('saleCount', 0):,}")

    p1, p2, p3, p4 = st.columns(4)
    p1.metric("Total HPP (Snapshot)", format_rupiah_exact(profitability.get("totalHppExact")))
    p2.metric("Laba Kotor (Gross Profit)", format_rupiah_exact(profitability.get("grossProfitExact")))
    p3.metric("Pengeluaran INTERNAL", format_rupiah_exact(expenses.get("internalExpensesExact")))
    p4.metric("Pengeluaran EXTERNAL", format_rupiah_exact(expenses.get("externalExpensesExact")))
    if is_preview and expenses.get("totalExpensesExact") is not None:
        st.caption(
            f"Total Pengeluaran Agregat (Preview, tanpa pemisahan INTERNAL/EXTERNAL): "
            f"{format_rupiah_exact(expenses.get('totalExpensesExact'))}"
        )

    tab_trend, tab_outlet, tab_products, tab_balances, tab_forecast = st.tabs(
        [
            "Tren Harian",
            "Per Outlet & Pembayaran",
            "Performa Produk",
            "Saldo Rekening",
            "Forecasting",
        ]
    )

    with tab_trend:
        series_rows = daily.get("series", [])
        if not series_rows:
            st.info("Belum ada data transaksi pada rentang tanggal yang dipilih.")
        else:
            df_daily = pd.DataFrame(series_rows)
            df_daily["grossSalesNum"] = df_daily["grossSalesExact"].map(lambda x: float(Decimal(x)))
            df_daily["netSalesNum"] = df_daily["netSalesExact"].map(lambda x: float(Decimal(x)))
            has_gross_profit = df_daily["grossProfitExact"].notna().any()
            if has_gross_profit:
                df_daily["grossProfitNum"] = df_daily["grossProfitExact"].map(
                    lambda x: float(Decimal(x)) if x is not None else 0.0
                )

            fig = go.Figure()
            fig.add_trace(go.Scatter(x=df_daily["date"], y=df_daily["grossSalesNum"], name="Gross Sales", mode="lines+markers"))
            fig.add_trace(go.Scatter(x=df_daily["date"], y=df_daily["netSalesNum"], name="Net Sales", mode="lines+markers"))
            if has_gross_profit:
                fig.add_trace(go.Bar(x=df_daily["date"], y=df_daily["grossProfitNum"], name="Gross Profit", opacity=0.4))
            fig.update_layout(title="Tren Omzet & Laba Kotor Harian (Asia/Jakarta)", xaxis_title="Tanggal", yaxis_title="Rupiah (Rp)")
            st.plotly_chart(fig, use_container_width=True)

    with tab_outlet:
        col_a, col_b = st.columns(2)
        with col_a:
            st.markdown("**Penjualan per Outlet**")
            by_outlet = overview.get("byOutlet", [])
            if not by_outlet:
                st.info("Tidak ada data penjualan per outlet.")
            else:
                df_out = pd.DataFrame(by_outlet)
                df_out["grossNum"] = df_out["grossSalesExact"].map(lambda x: float(Decimal(x)))
                fig_out = px.bar(df_out, x="outletName", y="grossNum", labels={"outletName": "Outlet", "grossNum": "Gross Sales (Rp)"})
                st.plotly_chart(fig_out, use_container_width=True)
        with col_b:
            st.markdown("**Metode Pembayaran**")
            by_pm = overview.get("byPaymentMethod", [])
            if not by_pm:
                st.info("Tidak ada data metode pembayaran.")
            else:
                st.dataframe(pd.DataFrame(by_pm), use_container_width=True, hide_index=True)

        st.markdown("**Pengeluaran per Kategori (INTERNAL vs EXTERNAL)**")
        by_exp_cat = overview.get("byExpenseCategory", [])
        if not by_exp_cat:
            st.info("Tidak ada data pengeluaran per kategori pada rentang tanggal ini.")
        else:
            exp_rows = [
                {
                    "Kategori": row.get("expenseCategoryName") or "Tanpa Kategori",
                    "Jumlah Transaksi": row.get("expenseCount", 0),
                    "Pengeluaran INTERNAL": format_rupiah_exact(row.get("internalExpensesExact")),
                    "Pengeluaran EXTERNAL": format_rupiah_exact(row.get("externalExpensesExact")),
                    **(
                        {"Total Pengeluaran": format_rupiah_exact(row.get("totalExpensesExact"))}
                        if row.get("totalExpensesExact") is not None
                        else {}
                    ),
                }
                for row in by_exp_cat
            ]
            st.dataframe(pd.DataFrame(exp_rows), use_container_width=True, hide_index=True)

    with tab_products:
        prod_items = products.get("items", [])
        if not prod_items:
            if is_preview:
                st.info("Rincian per produk tidak tersedia pada dataset agregat Preview.")
            else:
                st.info("Belum ada penjualan produk pada rentang tanggal yang dipilih.")
        else:
            rows_fmt = []
            for item in prod_items:
                rows_fmt.append(
                    {
                        "Product ID": item.get("productId"),
                        "SKU": item.get("sku"),
                        "Nama Produk": item.get("productName"),
                        "Tipe": item.get("itemType") or "-",
                        "Varian": item.get("variant") or "-",
                        "Channel": item.get("salesChannelName") or "-",
                        "Qty Terjual": item.get("quantitySoldExact"),
                        "Omzet Produk": format_rupiah_exact(item.get("revenueExact")),
                        "Total HPP": format_rupiah_exact(item.get("totalHppExact"), unavailable_label="Tidak tersedia"),
                        "Gross Profit": format_rupiah_exact(item.get("grossProfitExact"), unavailable_label="Tidak tersedia"),
                    }
                )
            st.dataframe(pd.DataFrame(rows_fmt), use_container_width=True, hide_index=True)

    with tab_balances:
        balances = overview.get("accountBalances", [])
        if not balances:
            st.info("Data saldo akun belum tersedia.")
        else:
            bal_rows = [
                {
                    "Akun": f"{b.get('accountName')} ({b.get('accountCode')})",
                    "Tipe": b.get("accountType"),
                    "Saldo Saat Ini": format_rupiah_exact(b.get("currentBalanceExact")),
                }
                for b in balances
            ]
            st.dataframe(pd.DataFrame(bal_rows), use_container_width=True, hide_index=True)

    with tab_forecast:
        st.info(
            "Modul Forecasting dinonaktifkan pada mode produksi hingga verifikasi provenance artifact dan "
            "kompatibilitas dependency Phase 5.29.7.2 diselesaikan oleh tim Data Science."
        )


if __name__ == "__main__":
    main()
