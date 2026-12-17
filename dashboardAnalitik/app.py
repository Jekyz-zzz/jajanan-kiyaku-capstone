"""Dashboard Analitik Keuangan Jajanan Kiyaku (Read-Only Gateway Mode)."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
import html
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


FONT_STACK = (
    "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, "
    "BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
)


def inject_editorial_styles() -> None:
    """Inject Kiyaku Editorial Premium CSS aligned with the React design system."""
    st.markdown(
        f"""
        <style>
        html, body, [class*="css"], .stApp {{
            font-family: {FONT_STACK};
            color: #1C1635;
        }}
        .stApp {{
            background-color: #FAF9FD;
        }}
        /* Compact top spacing for seamless React iframe embedding */
        .block-container {{
            padding-top: 1.35rem !important;
            padding-bottom: 2.25rem !important;
            max-width: 1360px;
        }}
        /* Hide default Streamlit deploy/footer chrome while keeping sidebar toggle */
        [data-testid="stDeployButton"],
        footer,
        #MainMenu {{
            display: none !important;
        }}
        header[data-testid="stHeader"] {{
            background: transparent !important;
            height: 2.5rem !important;
        }}
        /* Sidebar editorial surface */
        section[data-testid="stSidebar"] {{
            background-color: #FFFFFF !important;
            border-right: 1px solid rgba(222, 205, 246, 0.75) !important;
        }}
        section[data-testid="stSidebar"] .block-container {{
            padding-top: 1.5rem !important;
        }}
        .kiyaku-sidebar-brand {{
            display: flex;
            align-items: center;
            gap: 0.6rem;
            padding-bottom: 0.85rem;
            margin-bottom: 0.85rem;
            border-bottom: 1px solid #F1EAF8;
        }}
        .kiyaku-sidebar-dot {{
            width: 10px;
            height: 10px;
            border-radius: 9999px;
            background: #6C47FF;
            box-shadow: 0 0 0 4px #ECEAF8;
            flex-shrink: 0;
        }}
        .kiyaku-sidebar-title {{
            font-size: 0.95rem;
            font-weight: 700;
            color: #1C1635;
            letter-spacing: -0.01em;
        }}
        .kiyaku-sidebar-sub {{
            font-size: 0.72rem;
            color: #64748B;
            font-weight: 500;
        }}
        /* Editorial Header — Subtle Glassmorphism */
        .kiyaku-page-header {{
            position: relative;
            background: rgba(255, 255, 255, 0.78);
            backdrop-filter: blur(14px) saturate(140%);
            -webkit-backdrop-filter: blur(14px) saturate(140%);
            border: 1px solid rgba(255, 255, 255, 0.9);
            border-radius: 20px;
            padding: 0.95rem 1.35rem 0.95rem 1.45rem;
            margin-bottom: 1.05rem;
            box-shadow:
                0 6px 20px rgba(28, 22, 53, 0.04),
                0 0 0 1px rgba(222, 205, 246, 0.72),
                inset 0 1px 0 rgba(255, 255, 255, 0.95);
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 0.75rem;
            overflow: hidden;
        }}
        .kiyaku-page-header::before {{
            content: "";
            position: absolute;
            left: 0;
            top: 16px;
            bottom: 16px;
            width: 3px;
            border-radius: 0 3px 3px 0;
            background: #6C47FF;
            opacity: 0.85;
        }}
        .kiyaku-eyebrow {{
            font-size: 0.67rem;
            font-weight: 700;
            letter-spacing: 0.085em;
            text-transform: uppercase;
            color: #6C47FF;
            margin-bottom: 0.18rem;
        }}
        .kiyaku-page-title {{
            margin: 0 !important;
            font-size: clamp(1.15rem, 1.95vw, 1.5rem) !important;
            font-weight: 700 !important;
            color: #1C1635 !important;
            letter-spacing: -0.025em !important;
            line-height: 1.24 !important;
        }}
        .kiyaku-page-subtitle {{
            margin: 0.22rem 0 0 0;
            font-size: 0.79rem;
            color: #64748B;
            font-weight: 500;
            line-height: 1.4;
        }}
        .kiyaku-badge {{
            display: inline-flex;
            align-items: center;
            gap: 0.4rem;
            padding: 0.34rem 0.8rem;
            border-radius: 9999px;
            font-size: 0.73rem;
            font-weight: 600;
            white-space: nowrap;
            backdrop-filter: blur(6px);
            -webkit-backdrop-filter: blur(6px);
        }}
        .kiyaku-badge-live {{
            background: rgba(236, 234, 248, 0.78);
            color: #6C47FF;
            border: 1px solid rgba(108, 71, 255, 0.2);
        }}
        .kiyaku-badge-preview {{
            background: rgba(254, 243, 199, 0.85);
            color: #92400E;
            border: 1px solid rgba(217, 119, 6, 0.22);
        }}
        @media (max-width: 640px) {{
            .kiyaku-page-header {{
                padding: 0.85rem 1rem 0.85rem 1.15rem;
                border-radius: 18px;
                gap: 0.6rem;
            }}
        }}
        /* Sidebar Sectioning */
        .kiyaku-filter-group {{
            font-size: 0.7rem;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: #8F85A3;
            margin: 0.65rem 0 0.3rem 0;
        }}
        .kiyaku-sidebar-divider {{
            height: 1px;
            background: #F1EAF8;
            margin: 0.85rem 0;
        }}
        /* Section Headings */
        .kiyaku-section-heading {{
            font-size: 0.96rem;
            font-weight: 700;
            color: #1C1635;
            letter-spacing: -0.015em;
            margin: 0.15rem 0 0.7rem 0;
            display: flex;
            align-items: center;
            gap: 0.45rem;
        }}
        .kiyaku-section-dot {{
            width: 7px;
            height: 7px;
            border-radius: 9999px;
            background: #6C47FF;
            display: inline-block;
        }}
        .kiyaku-chart-title {{
            font-size: 0.9rem;
            font-weight: 700;
            color: #1C1635;
            margin: 0 0 0.55rem 0;
            letter-spacing: -0.01em;
        }}
        /* Editorial KPI Cards */
        .kiyaku-kpi-card {{
            background: #FFFFFF;
            border: 1px solid rgba(222, 205, 246, 0.82);
            border-radius: 20px;
            padding: 0.95rem 1.1rem;
            box-shadow: 0 1px 2px rgba(28, 22, 53, 0.03);
            transition: border-color 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease;
            margin-bottom: 0.75rem;
            min-height: 106px;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
        }}
        .kiyaku-kpi-card:hover {{
            border-color: rgba(108, 71, 255, 0.45);
            box-shadow: 0 6px 16px rgba(108, 71, 255, 0.07);
            transform: translateY(-1px);
        }}
        .kiyaku-kpi-card.is-hero {{
            background: linear-gradient(180deg, #FFFFFF 0%, #FAF8FF 100%);
            border-color: rgba(108, 71, 255, 0.28);
            box-shadow: 0 3px 10px rgba(108, 71, 255, 0.05);
        }}
        .kiyaku-kpi-top {{
            display: flex;
            align-items: center;
            gap: 0.55rem;
            margin-bottom: 0.55rem;
        }}
        .kiyaku-kpi-icon {{
            width: 28px;
            height: 28px;
            border-radius: 10px;
            background: #F5F3FF;
            color: #6C47FF;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
        }}
        .kiyaku-kpi-card.is-hero .kiyaku-kpi-icon {{
            background: #ECEAF8;
        }}
        .kiyaku-kpi-label {{
            font-size: 0.75rem;
            font-weight: 600;
            color: #64748B;
            line-height: 1.3;
        }}
        .kiyaku-kpi-value {{
            font-size: clamp(1.02rem, 1.35vw, 1.28rem);
            font-weight: 700;
            color: #1C1635;
            letter-spacing: -0.02em;
            font-variant-numeric: tabular-nums;
            line-height: 1.25;
            word-break: break-word;
        }}
        .kiyaku-kpi-card.is-hero .kiyaku-kpi-value {{
            font-size: clamp(1.18rem, 1.6vw, 1.48rem);
        }}
        .kiyaku-kpi-value.accent-purple {{
            color: #6C47FF;
        }}
        /* Chart Card Container */
        [data-testid="stPlotlyChart"] {{
            background: #FFFFFF;
            border: 1px solid rgba(222, 205, 246, 0.85);
            border-radius: 20px;
            padding: 0.65rem 0.75rem 0.25rem 0.75rem;
            box-shadow: 0 1px 3px rgba(28, 22, 53, 0.03);
        }}
        /* Tabs */
        .stTabs [data-baseweb="tab-list"] {{
            gap: 0.35rem;
            background: #F3EFFB;
            padding: 0.35rem;
            border-radius: 14px;
            border: 1px solid rgba(222, 205, 246, 0.75);
            margin-top: 0.4rem;
            margin-bottom: 0.9rem;
            overflow-x: auto;
        }}
        .stTabs [data-baseweb="tab"] {{
            height: 2.3rem;
            border-radius: 10px;
            padding: 0 0.95rem;
            font-size: 0.81rem;
            font-weight: 600;
            color: #64748B;
            background: transparent;
            border: none !important;
            white-space: nowrap;
            transition: all 0.15s ease;
        }}
        .stTabs [data-baseweb="tab"]:hover {{
            color: #1C1635;
            background: rgba(255, 255, 255, 0.6);
        }}
        .stTabs [aria-selected="true"] {{
            background: #FFFFFF !important;
            color: #6C47FF !important;
            box-shadow: 0 1px 3px rgba(28, 22, 53, 0.08);
        }}
        .stTabs [data-baseweb="tab-highlight"],
        .stTabs [data-baseweb="tab-border"] {{
            display: none !important;
        }}
        /* Buttons */
        .stButton > button {{
            border-radius: 12px !important;
            border: 1px solid rgba(108, 71, 255, 0.3) !important;
            background: #F5F3FF !important;
            color: #6C47FF !important;
            font-weight: 600 !important;
            font-size: 0.82rem !important;
            padding: 0.5rem 0.95rem !important;
            transition: all 0.15s ease !important;
        }}
        .stButton > button:hover {{
            background: #ECEAF8 !important;
            border-color: rgba(108, 71, 255, 0.55) !important;
            color: #5835E5 !important;
        }}
        /* Alerts & Empty States */
        [data-testid="stAlert"] {{
            border-radius: 14px !important;
            border: 1px solid rgba(222, 205, 246, 0.85) !important;
        }}
        /* Dataframes */
        [data-testid="stDataFrame"] {{
            background: #FFFFFF;
            border: 1px solid rgba(222, 205, 246, 0.85);
            border-radius: 16px;
            overflow: hidden;
        }}
        </style>
        """,
        unsafe_allow_html=True,
    )


KPI_ICONS = {
    "sales": '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
    "fee": '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>',
    "wallet": '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>',
    "receipt": '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/></svg>',
    "hpp": '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>',
    "profit": '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>',
    "expense": '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
}


def render_page_header(is_preview: bool) -> None:
    badge_cls = "kiyaku-badge-preview" if is_preview else "kiyaku-badge-live"
    badge_text = "Preview Dataset · Non-Operasional" if is_preview else "POS Live · Read-Only"
    subtitle = (
        "Mode Preview / Development — Dataset Agregat Sintetis (dataset_dummy_kiyaku.csv · Forecasting nonaktif)"
        if is_preview
        else "Dedicated Analytics API · Zona Waktu Asia/Jakarta"
    )
    st.markdown(
        f"""
        <div class="kiyaku-page-header">
            <div>
                <div class="kiyaku-eyebrow">Executive Analytics</div>
                <h1 class="kiyaku-page-title">Analitik Keuangan — Jajanan Kiyaku</h1>
                <p class="kiyaku-page-subtitle">{html.escape(subtitle)}</p>
            </div>
            <span class="kiyaku-badge {badge_cls}">{html.escape(badge_text)}</span>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_kpi_card(
    label: str,
    value: str,
    icon_key: str = "wallet",
    hero: bool = False,
    accent: bool = False,
) -> None:
    card_cls = "kiyaku-kpi-card is-hero" if hero else "kiyaku-kpi-card"
    value_cls = "kiyaku-kpi-value accent-purple" if accent else "kiyaku-kpi-value"
    icon_svg = KPI_ICONS.get(icon_key, KPI_ICONS["wallet"])
    st.markdown(
        f"""
        <div class="{card_cls}">
            <div class="kiyaku-kpi-top">
                <span class="kiyaku-kpi-icon">{icon_svg}</span>
                <span class="kiyaku-kpi-label">{html.escape(label)}</span>
            </div>
            <div class="{value_cls}">{html.escape(value)}</div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def apply_kiyaku_plotly_style(fig: go.Figure, title: str | None = None) -> go.Figure:
    fig.update_layout(
        title=dict(
            text=title or "",
            font=dict(family=FONT_STACK, size=15, color="#1C1635"),
            x=0.0,
            xanchor="left",
        )
        if title
        else None,
        font=dict(family=FONT_STACK, size=12, color="#1C1635"),
        paper_bgcolor="#FFFFFF",
        plot_bgcolor="#FFFFFF",
        margin=dict(l=16, r=16, t=48 if title else 24, b=16),
        legend=dict(
            orientation="h",
            yanchor="bottom",
            y=1.02,
            xanchor="right",
            x=1.0,
            font=dict(size=11, color="#64748B"),
        ),
        hoverlabel=dict(
            bgcolor="#FFFFFF",
            bordercolor="#DECDF6",
            font=dict(family=FONT_STACK, size=12, color="#1C1635"),
        ),
    )
    fig.update_xaxes(
        showgrid=False,
        zeroline=False,
        linecolor="#F1EAF8",
        tickfont=dict(size=11, color="#8F85A3"),
        title_font=dict(size=11, color="#64748B"),
    )
    fig.update_yaxes(
        showgrid=True,
        gridcolor="#F1EAF8",
        griddash="dot",
        gridwidth=1,
        zeroline=False,
        tickfont=dict(size=11, color="#8F85A3"),
        title_font=dict(size=11, color="#64748B"),
    )
    return fig


def main() -> None:
    inject_editorial_styles()

    try:
        config = resolve_data_source_config()
    except DataSourceConfigError as exc:
        render_page_header(is_preview=False)
        st.error(f"Konfigurasi Sumber Data Ditolak (Fail-Closed): {exc}")
        st.stop()

    is_preview = config.data_source == "preview_dataset"
    render_page_header(is_preview=is_preview)
    if is_preview:
        st.info(
            "Anda berada pada mode Preview/Development menggunakan dataset agregat sintetis "
            "(tanpa koneksi database/API produksi). Forecasting tetap dinonaktifkan."
        )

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
        st.markdown(
            """
            <div class="kiyaku-sidebar-brand">
                <span class="kiyaku-sidebar-dot"></span>
                <div>
                    <div class="kiyaku-sidebar-title">Jajanan Kiyaku</div>
                    <div class="kiyaku-sidebar-sub">Kontrol Analitik</div>
                </div>
            </div>
            <div class="kiyaku-filter-group">Periode Waktu</div>
            """,
            unsafe_allow_html=True,
        )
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

        st.markdown('<div class="kiyaku-sidebar-divider"></div><div class="kiyaku-filter-group">Cakupan Outlet</div>', unsafe_allow_html=True)
        outlet_label = (
            "Filter Lokasi / Outlet (opsional, mis. Rumah/Kerkof/CFD)"
            if is_preview
            else "Filter Outlet ID (opsional, kosong = semua outlet)"
        )
        outlet_filter = st.text_input(outlet_label, value="").strip()
        st.markdown('<div class="kiyaku-sidebar-divider"></div>', unsafe_allow_html=True)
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

    st.markdown(
        '<div class="kiyaku-section-heading"><span class="kiyaku-section-dot"></span>Ringkasan Keuangan (POS Live)</div>',
        unsafe_allow_html=True,
    )
    c1, c2, c3, c4 = st.columns(4)
    with c1:
        render_kpi_card(
            "Omzet Penjualan (Gross)",
            format_rupiah_exact(sales.get("grossSalesExact")),
            icon_key="sales",
            hero=True,
            accent=True,
        )
    with c2:
        render_kpi_card(
            "Laba Kotor (Gross Profit)",
            format_rupiah_exact(profitability.get("grossProfitExact")),
            icon_key="profit",
            hero=True,
        )
    with c3:
        render_kpi_card(
            "Penerimaan Bersih (Net)",
            format_rupiah_exact(sales.get("netSalesExact")),
            icon_key="wallet",
        )
    with c4:
        render_kpi_card(
            "Transaksi SALE Selesai",
            f"{sales.get('saleCount', 0):,}",
            icon_key="receipt",
        )

    p1, p2, p3, p4 = st.columns(4)
    with p1:
        render_kpi_card(
            "Total HPP (Snapshot)",
            format_rupiah_exact(profitability.get("totalHppExact")),
            icon_key="hpp",
        )
    with p2:
        render_kpi_card(
            "Platform Fee QRIS",
            format_rupiah_exact(sales.get("platformFeeExact")),
            icon_key="fee",
        )
    with p3:
        render_kpi_card(
            "Pengeluaran INTERNAL",
            format_rupiah_exact(expenses.get("internalExpensesExact")),
            icon_key="expense",
        )
    with p4:
        render_kpi_card(
            "Pengeluaran EXTERNAL",
            format_rupiah_exact(expenses.get("externalExpensesExact")),
            icon_key="expense",
        )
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
            if has_gross_profit:
                fig.add_trace(
                    go.Bar(
                        x=df_daily["date"],
                        y=df_daily["grossProfitNum"],
                        name="Gross Profit",
                        marker_color="rgba(203, 152, 237, 0.45)",
                    )
                )
            fig.add_trace(
                go.Scatter(
                    x=df_daily["date"],
                    y=df_daily["grossSalesNum"],
                    name="Gross Sales",
                    mode="lines+markers",
                    line=dict(color="#6C47FF", width=2.5),
                    marker=dict(size=6, color="#6C47FF"),
                    fill="tozeroy",
                    fillcolor="rgba(108, 71, 255, 0.06)",
                )
            )
            fig.add_trace(
                go.Scatter(
                    x=df_daily["date"],
                    y=df_daily["netSalesNum"],
                    name="Net Sales",
                    mode="lines+markers",
                    line=dict(color="#3C21B7", width=2, dash="dot"),
                    marker=dict(size=5, color="#3C21B7"),
                )
            )
            fig.update_layout(xaxis_title="Tanggal", yaxis_title="Rupiah (Rp)")
            apply_kiyaku_plotly_style(fig, title="Tren Omzet & Laba Kotor Harian (Asia/Jakarta)")
            st.plotly_chart(fig, use_container_width=True, config={"displayModeBar": False})

    with tab_outlet:
        col_a, col_b = st.columns(2)
        with col_a:
            st.markdown('<div class="kiyaku-chart-title">Penjualan per Outlet</div>', unsafe_allow_html=True)
            by_outlet = overview.get("byOutlet", [])
            if not by_outlet:
                st.info("Tidak ada data penjualan per outlet.")
            else:
                df_out = pd.DataFrame(by_outlet)
                df_out["grossNum"] = df_out["grossSalesExact"].map(lambda x: float(Decimal(x)))
                fig_out = px.bar(
                    df_out,
                    x="outletName",
                    y="grossNum",
                    labels={"outletName": "Outlet", "grossNum": "Gross Sales (Rp)"},
                    color_discrete_sequence=["#6C47FF"],
                )
                fig_out.update_traces(marker_line_width=0)
                fig_out.update_layout(bargap=0.45)
                apply_kiyaku_plotly_style(fig_out)
                st.plotly_chart(fig_out, use_container_width=True, config={"displayModeBar": False})
        with col_b:
            st.markdown('<div class="kiyaku-chart-title">Metode Pembayaran</div>', unsafe_allow_html=True)
            by_pm = overview.get("byPaymentMethod", [])
            if not by_pm:
                st.info("Tidak ada data metode pembayaran.")
            else:
                pm_rows = [
                    {
                        "Metode": row.get("paymentMethodName") or row.get("paymentMethodCode") or row.get("paymentMethod") or "-",
                        "Kode": row.get("paymentMethodCode") or "-",
                        "Transaksi": row.get("saleCount", row.get("transactionCount", 0)),
                        "Omzet (Gross)": format_rupiah_exact(row.get("grossSalesExact")),
                        "Bersih (Net)": format_rupiah_exact(row.get("netSalesExact")),
                    }
                    if ("paymentMethodName" in row or "paymentMethodCode" in row or "paymentMethod" in row)
                    else row
                    for row in by_pm
                ]
                st.dataframe(pd.DataFrame(pm_rows), use_container_width=True, hide_index=True)

        st.markdown(
            '<div class="kiyaku-chart-title" style="margin-top:0.75rem;">Pengeluaran per Kategori (INTERNAL vs EXTERNAL)</div>',
            unsafe_allow_html=True,
        )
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
            st.dataframe(
                pd.DataFrame(rows_fmt),
                use_container_width=True,
                hide_index=True,
                column_config={
                    "Product ID": st.column_config.TextColumn(width="small"),
                    "Tipe": st.column_config.TextColumn(width="small"),
                    "Varian": st.column_config.TextColumn(width="small"),
                },
            )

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
