import base64
import importlib.util
import io
import os
import re
from pathlib import Path
import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

from db import (
    AnalyticsDatabaseError,
    DatabaseConfigError,
    DatabaseConnectionError,
    DatabaseQueryError,
    DatabaseSchemaError,
    EmptyDatasetError,
    fetch_analytics_entries,
)

ASSETS_DIR = Path(__file__).resolve().parent / "assets"
FAVICON_PATH = ASSETS_DIR / "favicon-kiyaku.png"
LOGO_PATH = ASSETS_DIR / "logo-kiyaku.png"

# KONFIGURASI HALAMAN
st.set_page_config(
    page_title="Analitik Keuangan — Jajanan Kiyaku",
    page_icon=str(FAVICON_PATH) if FAVICON_PATH.exists() else None,
    layout="wide",
    initial_sidebar_state="expanded",
)

KIYAKU_PURPLE = "#6C47FF"
KIYAKU_PURPLE_DARK = "#5835E5"
KIYAKU_TEXT = "#1C1635"
KIYAKU_BG = "#FFFFFF"
KIYAKU_BG_SOFT = "#F5F3FF"
KIYAKU_BORDER = "#DECDF6"
KIYAKU_CHART_SCALE = ["#EDE9FE", "#C4B5FD", "#8B5CF6", "#6C47FF"]
KIYAKU_EXPENSE_SCALE = ["#FFE4E6", "#FDA4AF", "#FB7185", "#E11D48"]
KIYAKU_PIE_COLORS = ["#6C47FF", "#14B8A6", "#10B981", "#F59E0B", "#F43F5E", "#3B82F6"]


def hex_to_rgba(hex_color: str, alpha: float) -> str:
    """Convert #RRGGBB hex color to rgba(r, g, b, alpha) string."""
    h = hex_color.lstrip("#")
    if len(h) != 6:
        return hex_color
    r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
    return f"rgba({r}, {g}, {b}, {alpha})"


def get_logo_data_uri() -> str | None:
    """Encode official Kiyaku logo PNG for clean inline header rendering."""
    if not LOGO_PATH.exists():
        return None
    encoded = base64.b64encode(LOGO_PATH.read_bytes()).decode("ascii")
    return f"data:image/png;base64,{encoded}"


def inject_kiyaku_theme() -> None:
    """Apply Kiyaku light theme styling for embedded iframe and standalone use."""
    st.markdown(
        """
        <style>
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

        html, body, [class*="css"], .stApp {
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background-color: #FFFFFF;
            color: #1C1635;
        }

        .stApp {
            overflow-x: hidden;
        }

        [data-testid="stHeader"] {
            background: transparent !important;
        }

        .block-container {
            padding-top: 1.5rem;
            padding-bottom: 2rem;
            padding-left: 1.5rem;
            padding-right: 1.5rem;
            max-width: 100%;
        }

        /* Sidebar (selaras identitas visual Kiyaku React, background netral lembut) */
        [data-testid="stSidebar"] {
            background-color: #F8F9FC;
            border-right: 1px solid #EAECEF;
            box-shadow: none;
        }

        [data-testid="stSidebarHeader"] {
            padding-top: 0.75rem;
            padding-bottom: 0;
            min-height: 0;
        }

        [data-testid="stSidebar"] .block-container,
        [data-testid="stSidebarContent"] {
            padding-top: 1.5rem;
            padding-left: 1rem;
            padding-right: 1rem;
        }

        [data-testid="stSidebar"] h1,
        [data-testid="stSidebar"] h2,
        [data-testid="stSidebar"] h3,
        [data-testid="stSidebar"] label,
        [data-testid="stSidebar"] p {
            color: #1C1635;
        }

        .kiyaku-sidebar-brand {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 4px 2px 6px;
        }

        .kiyaku-sidebar-icon {
            width: 34px;
            height: 34px;
            border-radius: 10px;
            background-color: #F3EFFE;
            color: #6C47FF;
            border: 1px solid #E5DDFD;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
        }

        .kiyaku-sidebar-title {
            margin: 0;
            font-size: 0.98rem;
            font-weight: 700;
            color: #6C47FF;
            line-height: 1.2;
        }

        .kiyaku-sidebar-sub {
            margin: 2px 0 0 0;
            font-size: 0.76rem;
            color: #5B5377;
            font-weight: 500;
        }

        .kiyaku-sidebar-section {
            display: flex;
            align-items: center;
            gap: 7px;
            margin: 4px 0 6px;
            font-size: 0.92rem;
            font-weight: 700;
            color: #6C47FF;
        }

        [data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"] {
            border-radius: 10px !important;
            border: 1px dashed #D8D2F2 !important;
            background-color: #FFFFFF !important;
            padding: 0.6rem 0.75rem !important;
            transition: border-color 0.16s ease, background-color 0.16s ease;
        }

        [data-testid="stSidebar"] [data-testid="stFileUploaderDropzone"]:hover {
            border-color: #6C47FF !important;
            background-color: #F3EFFE !important;
        }

        [data-testid="stSidebar"] .stButton > button,
        [data-testid="stSidebar"] .stDownloadButton > button {
            border-radius: 8px !important;
            min-height: 38px !important;
            font-weight: 600 !important;
            box-shadow: 0 1px 2px rgba(28, 22, 53, 0.04);
        }

        [data-testid="stSidebar"] .stButton > button[kind="primary"] {
            background-color: #6C47FF !important;
            border: 1px solid #6C47FF !important;
            color: #FFFFFF !important;
        }

        [data-testid="stSidebar"] .stButton > button[kind="primary"]:hover {
            background-color: #5835E5 !important;
            border-color: #5835E5 !important;
        }

        [data-testid="stSidebar"] .stButton > button:not([kind="primary"]),
        [data-testid="stSidebar"] .stDownloadButton > button {
            background-color: #FFFFFF !important;
            border: 1px solid #EAECEF !important;
            color: #1C1635 !important;
        }

        [data-testid="stSidebar"] .stButton > button:not([kind="primary"]):hover,
        [data-testid="stSidebar"] .stDownloadButton > button:hover {
            background-color: #F3EFFE !important;
            border-color: rgba(108, 71, 255, 0.35) !important;
            color: #6C47FF !important;
        }

        /* Inputs, Selects & Multiselect Tags */
        [data-baseweb="select"] > div,
        [data-baseweb="input"] > div,
        .stDateInput > div > div {
            border-radius: 12px !important;
            border-color: #DECDF6 !important;
            background-color: #FFFFFF !important;
        }

        [data-baseweb="select"] > div:focus-within,
        [data-baseweb="input"] > div:focus-within {
            border-color: #6C47FF !important;
            box-shadow: 0 0 0 2px rgba(108, 71, 255, 0.14) !important;
        }

        [data-baseweb="tag"] {
            background-color: #ECEAF8 !important;
            color: #5835E5 !important;
            border-radius: 8px !important;
            border: 1px solid #DECDF6 !important;
            font-weight: 600 !important;
        }

        [data-baseweb="tag"] span {
            color: #5835E5 !important;
        }

        [data-testid="stFileUploaderDropzone"] {
            border-radius: 14px !important;
            border: 1px dashed #C4B5FD !important;
            background-color: #FFFFFF !important;
        }

        /* Hilangkan anchor link span bawaan Streamlit di heading */
        [data-testid="stHeaderActionElements"],
        h1 a.header-anchor,
        h2 a.header-anchor,
        h3 a.header-anchor {
            display: none !important;
        }

        /* Header Brand Kiyaku */
        .kiyaku-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 12px;
            background-color: #FFFFFF;
            border: 1px solid #EFEFEF;
            border-radius: 16px;
            padding: 14px 20px;
            margin-bottom: 1rem;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.03);
        }

        .kiyaku-header-brand {
            display: flex;
            align-items: center;
            gap: 14px;
            min-width: 0;
        }

        .kiyaku-header-logo {
            height: 36px;
            width: auto;
            object-fit: contain;
            flex-shrink: 0;
        }

        .kiyaku-header-title {
            margin: 0;
            font-size: clamp(1.15rem, 1.8vw, 1.45rem);
            font-weight: 800;
            color: #1C1635;
            line-height: 1.2;
            letter-spacing: -0.02em;
        }

        .kiyaku-header-meta {
            margin: 3px 0 0 0;
            font-size: 0.82rem;
            color: #5B5377;
            font-weight: 500;
        }

        .kiyaku-header-pill {
            background-color: #F3EFFE;
            color: #6338F5;
            border: 1px solid #E5DDFD;
            border-radius: 999px;
            padding: 6px 13px;
            font-size: 0.78rem;
            font-weight: 600;
            white-space: nowrap;
            display: inline-flex;
            align-items: center;
            gap: 6px;
        }

        /* Headings */
        h1, h2, h3, h4 {
            color: #1C1635 !important;
            font-weight: 700 !important;
            letter-spacing: -0.015em;
        }

        /* KPI Metric Cards */
        [data-testid="stMetric"] {
            background-color: #FFFFFF;
            border: 1px solid #DECDF6;
            border-radius: 16px;
            padding: 15px 18px;
            box-shadow: 0 2px 8px rgba(28, 22, 53, 0.03);
        }

        [data-testid="stMetricLabel"] {
            color: #5B5377 !important;
            font-weight: 600 !important;
            font-size: 0.8rem !important;
        }

        [data-testid="stMetricValue"] {
            color: #1C1635 !important;
            font-weight: 800 !important;
            font-size: clamp(1.05rem, 1.35vw, 1.35rem) !important;
            line-height: 1.25 !important;
            white-space: nowrap;
        }

        /* Modern Pill / Segmented Tabs (SaaS Style) */
        [data-baseweb="tab-list"] {
            gap: 6px;
            background-color: #F4F5F7;
            border: 1px solid #E2E8F0;
            border-radius: 10px;
            padding: 5px;
            overflow-x: auto;
            scrollbar-width: none;
        }

        [data-baseweb="tab-list"]::-webkit-scrollbar {
            display: none;
        }

        [data-baseweb="tab"] {
            border-radius: 8px !important;
            color: #475569 !important;
            font-weight: 600 !important;
            font-size: 0.87rem !important;
            padding: 8px 16px !important;
            white-space: nowrap;
            transition: all 0.16s ease;
            border: none !important;
            background-color: transparent !important;
        }

        [data-baseweb="tab"]:hover {
            background-color: rgba(255, 255, 255, 0.78) !important;
            color: #1C1635 !important;
        }

        [aria-selected="true"][data-baseweb="tab"] {
            color: #FFFFFF !important;
            background-color: #6338F5 !important;
            font-weight: 700 !important;
            box-shadow: 0 2px 6px rgba(99, 56, 245, 0.24) !important;
        }

        [aria-selected="true"][data-baseweb="tab"] p,
        [aria-selected="true"][data-baseweb="tab"] span {
            color: #FFFFFF !important;
            font-weight: 700 !important;
        }

        [data-baseweb="tab-highlight"],
        [data-baseweb="tab-border"] {
            display: none !important;
        }

        /* Clean SaaS Text Input & Search Bar */
        .stTextInput [data-baseweb="input"],
        .stTextInput [data-baseweb="base-input"] {
            background-color: #FFFFFF !important;
            border: 1px solid #E2E8F0 !important;
            border-radius: 8px !important;
            box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03) !important;
            transition: border-color 0.16s ease, box-shadow 0.16s ease !important;
        }

        .stTextInput [data-baseweb="input"]:focus-within,
        .stTextInput [data-baseweb="base-input"]:focus-within {
            border-color: #6338F5 !important;
            box-shadow: 0 0 0 3px rgba(99, 56, 245, 0.14) !important;
        }

        .stTextInput input {
            background-color: #FFFFFF !important;
            background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2394A3B8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='8'/%3E%3Cpath d='m21 21-4.3-4.3'/%3E%3C/svg%3E") !important;
            background-repeat: no-repeat !important;
            background-position: 12px center !important;
            background-size: 16px 16px !important;
            color: #1C1635 !important;
            font-size: 0.9rem !important;
            padding: 0.52rem 0.75rem 0.52rem 2.3rem !important;
        }

        .stTextInput input::placeholder {
            color: #94A3B8 !important;
        }

        /* Buttons & Download Buttons */
        .stButton > button,
        .stDownloadButton > button {
            border-radius: 12px !important;
            min-height: 40px;
            font-weight: 600 !important;
            transition: all 0.15s ease;
        }

        .stButton > button[kind="primary"] {
            background-color: #6C47FF;
            border: 1px solid #6C47FF;
            color: #FFFFFF;
        }

        .stButton > button[kind="primary"]:hover {
            background-color: #5835E5;
            border-color: #5835E5;
        }

        .stButton > button:not([kind="primary"]),
        .stDownloadButton > button {
            background-color: #FFFFFF;
            border: 1px solid #DECDF6;
            color: #1C1635;
        }

        .stButton > button:not([kind="primary"]):hover,
        .stDownloadButton > button:hover {
            background-color: #F5F3FF;
            border-color: #6C47FF;
            color: #6C47FF;
        }

        /* Charts, Expanders, Alerts & DataFrames */
        [data-testid="stPlotlyChart"] {
            background-color: #FFFFFF;
            border: 1px solid #E5DEFA;
            border-radius: 16px;
            padding: 12px 12px 6px;
            overflow: hidden;
        }

        [data-testid="stExpander"] {
            background-color: #FFFFFF;
            border: 1px solid #E5DEFA;
            border-radius: 16px;
        }

        [data-testid="stDataFrame"] {
            border: 1px solid #E5DEFA;
            border-radius: 14px;
            overflow-x: auto;
        }

        [data-testid="stAlert"] {
            border-radius: 14px;
        }

        hr {
            border-color: #EDE9FE !important;
            margin: 1rem 0 !important;
        }

        /* Responsive adjustments for tablet, mobile & embedded iframe */
        @media (max-width: 1120px) {
            [data-testid="stHorizontalBlock"] {
                flex-wrap: wrap !important;
                gap: 0.75rem !important;
            }
            [data-testid="stHorizontalBlock"] > [data-testid="stColumn"] {
                min-width: 195px !important;
                flex: 1 1 195px !important;
            }
        }

        @media (max-width: 768px) {
            .block-container {
                padding-top: 0.9rem;
                padding-left: 0.85rem;
                padding-right: 0.85rem;
            }
            [data-testid="stHorizontalBlock"] > [data-testid="stColumn"] {
                min-width: 100% !important;
                flex: 1 1 100% !important;
            }
            [data-testid="stMetricValue"] {
                font-size: 1.15rem !important;
            }
        }
        </style>
        """,
        unsafe_allow_html=True,
    )


PLOTLY_CONFIG = {
    "displaylogo": False,
    "responsive": True,
    "displayModeBar": "hover",
    "modeBarButtonsToRemove": ["autoScale2d"],
}


def style_kiyaku_chart(
    fig: go.Figure,
    *,
    height: int | None = None,
    bottom_legend: bool = False,
    interactive: bool = True,
) -> go.Figure:
    """Apply consistent Kiyaku light visual styling, anti-overlap spacing, and selection feedback."""
    legend_cfg = (
        dict(
            orientation="h",
            yanchor="top",
            y=-0.22,
            x=0.0,
            xanchor="left",
            bgcolor="rgba(255,255,255,0.92)",
            font=dict(color=KIYAKU_TEXT, size=11),
        )
        if bottom_legend
        else dict(
            bgcolor="rgba(255,255,255,0.92)",
            font=dict(color=KIYAKU_TEXT, size=11),
        )
    )
    layout_kwargs = dict(
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor=KIYAKU_BG,
        font=dict(
            family="Plus Jakarta Sans, system-ui, -apple-system, sans-serif",
            color=KIYAKU_TEXT,
            size=12,
        ),
        title=dict(
            font=dict(size=15, color=KIYAKU_TEXT),
            x=0.0,
            xanchor="left",
            y=0.97,
            yanchor="top",
            pad=dict(b=12),
        ),
        margin=dict(l=16, r=24, t=68, b=76 if bottom_legend else 36),
        hoverlabel=dict(
            bgcolor="#FFFFFF",
            font_color=KIYAKU_TEXT,
            bordercolor="#DECDF6",
            font_size=12,
        ),
        legend=legend_cfg,
        modebar=dict(
            bgcolor="rgba(255,255,255,0.9)",
            color="#64748B",
            activecolor=KIYAKU_PURPLE,
        ),
        xaxis=dict(
            automargin=True,
            gridcolor="#EDE9FE",
            griddash="dot",
            zerolinecolor="#DDD6FE",
            tickfont=dict(color="#475569", size=11),
            title_font=dict(color=KIYAKU_TEXT, size=12),
        ),
        yaxis=dict(
            automargin=True,
            gridcolor="#EDE9FE",
            griddash="dot",
            zerolinecolor="#DDD6FE",
            tickfont=dict(color="#475569", size=11),
            title_font=dict(color=KIYAKU_TEXT, size=12),
        ),
    )
    if interactive:
        layout_kwargs["clickmode"] = "event+select"
    if height is not None:
        layout_kwargs["height"] = height
    fig.update_layout(**layout_kwargs)

    if interactive:
        for trace in fig.data:
            if trace.type in ("bar", "histogram"):
                trace.update(
                    selected=dict(marker=dict(opacity=1.0)),
                    unselected=dict(marker=dict(opacity=0.3)),
                )
            elif trace.type == "scatter":
                trace.update(
                    selected=dict(marker=dict(size=10, opacity=1.0)),
                    unselected=dict(marker=dict(opacity=0.3)),
                )
    return fig


def _reset_chart_selection(chart_key: str) -> None:
    st.session_state.pop(chart_key, None)


def render_kiyaku_chart(fig: go.Figure, *, key: str, selectable: bool = True):
    """Render Plotly chart with consistent width, modebar config, and optional point selection."""
    if selectable:
        event = st.plotly_chart(
            fig,
            width="stretch",
            key=key,
            on_select="rerun",
            selection_mode="points",
            config=PLOTLY_CONFIG,
        )
        pts = getattr(getattr(event, "selection", None), "points", None) or []
        if pts:
            first_pt = pts[0]
            lbl = first_pt.get("label") or first_pt.get("x") or first_pt.get("y") or ""
            c_info, c_btn = st.columns([4, 1])
            with c_info:
                st.caption(f"Elemen dipilih: **{lbl}** (klik ulang atau area kosong untuk reset)")
            with c_btn:
                st.button(
                    "Reset Pilihan",
                    key=f"{key}_reset_btn",
                    on_click=_reset_chart_selection,
                    args=(key,),
                    use_container_width=True,
                )
        return event
    return st.plotly_chart(fig, width="stretch", key=key, config=PLOTLY_CONFIG)


BULAN_ID_SHORT = {
    "01": "Jan", "02": "Feb", "03": "Mar", "04": "Apr",
    "05": "Mei", "06": "Jun", "07": "Jul", "08": "Agu",
    "09": "Sep", "10": "Okt", "11": "Nov", "12": "Des",
}


def format_bulan_label(ym: str) -> str:
    """Format 'YYYY-MM' into concise Indonesian month label like 'Jun 2026'."""
    if not isinstance(ym, str) or "-" not in ym:
        return str(ym)
    parts = ym.split("-", 1)
    if len(parts) == 2 and parts[1] in BULAN_ID_SHORT:
        return f"{BULAN_ID_SHORT[parts[1]]} {parts[0]}"
    return ym


def format_tgl_display(dt_val) -> str:
    """Format date timestamp into '16 Okt 2026' or 'Saldo Awal'."""
    if pd.isna(dt_val):
        return "Saldo Awal"
    ts = pd.to_datetime(dt_val, errors="coerce")
    if pd.isna(ts):
        return "Saldo Awal"
    return f"{ts.day:02d} {BULAN_ID_SHORT.get(f'{ts.month:02d}', ts.strftime('%b'))} {ts.year}"


def get_logo_data_uri() -> str | None:
    """Encode official Kiyaku logo PNG for clean inline header rendering."""
    if not LOGO_PATH.exists():
        return None
    encoded = base64.b64encode(LOGO_PATH.read_bytes()).decode("ascii")
    return f"data:image/png;base64,{encoded}"


inject_kiyaku_theme()

DEFAULT_FILES = [
    Path("dataset_final_kiyaku.csv"),
]

FINAL_SCHEMA_COLS = [
    "TANGGAL", "URAIAN", "PEMASUKAN", "PENGELUARAN", "SALDO",
    "PEMASUKAN_ANALISIS", "PENGELUARAN_ANALISIS", "STATUS_TRANSAKSI",
    "KATEGORI_TRANSAKSI", "LOKASI_PENJUALAN", "STATUS_KONFIRMASI_OWNER",
    "FLAG_PENDAPATAN_PENJUALAN", "FLAG_ADA_PENGELUARAN",
]

TABLE_HEADER_MAP = {
    "TANGGAL": "Tanggal",
    "TANGGAL_STR": "Tanggal",
    "URAIAN": "Uraian",
    "PEMASUKAN": "Pemasukan",
    "PENGELUARAN": "Pengeluaran",
    "SALDO": "Saldo",
    "PEMASUKAN_ANALISIS": "Pemasukan Analisis",
    "PENGELUARAN_ANALISIS": "Pengeluaran Analisis",
    "STATUS_TRANSAKSI": "Status Transaksi",
    "KATEGORI_TRANSAKSI": "Kategori Transaksi",
    "LOKASI_PENJUALAN": "Lokasi Penjualan",
    "STATUS_KONFIRMASI_OWNER": "Status Konfirmasi Owner",
    "FLAG_PENDAPATAN_PENJUALAN": "Flag Pendapatan Penjualan",
    "FLAG_ADA_PENGELUARAN": "Flag Ada Pengeluaran",
    "TOTAL": "Total",
}

# KAMUS PEMBERSIHAN & MAPPING
# Digunakan jika user mengunggah catatan harian mentah

BULAN_MAPPING = {
    "JANUARI": "01", "JAN": "01",
    "FEBRUARI": "02", "FEB": "02",
    "MARET": "03", "MAR": "03",
    "APRIL": "04", "APR": "04",
    "MEI": "05",
    "JUNI": "06", "JUN": "06",
    "JULI": "07", "JUL": "07",
    "AGUSTUS": "08", "AGU": "08", "AGS": "08",
    "SEPTEMBER": "09", "SEP": "09",
    "OKTOBER": "10", "OKT": "10",
    "NOVEMBER": "11", "NOV": "11",
    "DESEMBER": "12", "DES": "12",
}

MAPPING_URAIAN = {
    "PENGELUARA OPERASIONAL": "PENGELUARAN OPERASIONAL",
    "PENGELUARAN OPERSIONAL": "PENGELUARAN OPERASIONAL",
    "PENJUAALN DI BAZZAR": "PENJUALAN DI BAZAR",
    "PENCAIRAN QRIS PEBJUALAN": "PENCAIRAN QRIS PENJUALAN",
    "SELISIH ASALDO ASLI": "SELISIH SALDO ASLI",
    "PENJUALAN DIRUMAH": "PENJUALAN DI RUMAH",
    "PENJUALAN DIRUMAH DAN KERKOF": "PENJUALAN DI RUMAH DAN KERKOF",
    "PENJUALAN KERKOF CFD": "PENJUALAN DI KERKOF CFD",
    "PENGELUARAN TABUNGANWAJIB": "PENGELUARAN TABUNGAN WAJIB",
}

MAPPING_KATEGORI = {
    "HASIL PENJUALAN": "Pendapatan Penjualan",
    "PENJUALAN": "Pendapatan Penjualan",
    "PENJUALAN DI BAZAR": "Pendapatan Penjualan",
    "PENJUALAN DI CFD": "Pendapatan Penjualan",
    "PENJUALAN DI EVENT AGUSTUSAN": "Pendapatan Penjualan",
    "PENJUALAN DI KAMPUS": "Pendapatan Penjualan",
    "PENJUALAN DI KERKOF": "Pendapatan Penjualan",
    "PENJUALAN DI KERKOF CFD": "Pendapatan Penjualan",
    "PENJUALAN DI RUMAH": "Pendapatan Penjualan",
    "PENJUALAN DI RUMAH DAN KERKOF": "Pendapatan Penjualan",
    "PESANAN DI KAMPUS": "Pendapatan Penjualan",
    "PENCAIRAN QRIS PENJUALAN": "Pencairan Dana QRIS",
    "PENAMBAHAN MODAL": "Modal Masuk",
    "SETORAN MODAL WIRAHEBAT": "Modal Masuk",
    "TAMBAHAN MODAL": "Modal Masuk",
    "MODAL": "Pengeluaran Modal Usaha",
    "MODAL BUAT MINGGU": "Pengeluaran Modal Usaha",
    "MODAL HARI INI": "Pengeluaran Modal Usaha",
    "MODAL JUMAT": "Pengeluaran Modal Usaha",
    "MODAL NYETOK": "Pengeluaran Modal Usaha",
    "MODAL STOK 5 KILO": "Pengeluaran Modal Usaha",
    "MODAL STOK BAHAN BAKU": "Pengeluaran Modal Usaha",
    "MODAL ULANG": "Pengeluaran Modal Usaha",
    "BELANJA MODAL TAMBAHAN": "Pengeluaran Modal Usaha",
    "PENGELUARAN BUAT MODAL": "Pengeluaran Modal Usaha",
    "PENGELUARAN MODAL": "Pengeluaran Modal Usaha",
    "PENGELUARAN MODAL KESELURUHAN": "Pengeluaran Modal Usaha",
    "PERMODALAN LOGISTIK": "Pengeluaran Modal Usaha",
    "BELANJA BAHAN BAKU": "Pembelian Bahan Baku",
    "BELI BAHAN BAKU": "Pembelian Bahan Baku",
    "BELI KOMPOR TAKOYAKI": "Pembelian Peralatan Usaha",
    "BELI PERALATAN OPERASIONAL": "Pembelian Peralatan Usaha",
    "PEMBELIAN ALAT OPERASIONAL": "Pembelian Peralatan Usaha",
    "PENGELUARAN OPERASIONAL": "Biaya Operasional",
    "PENGELUARAN OPERASIONAL MINGGU INI": "Biaya Operasional",
    "GAJI KARYAWAN": "Gaji Karyawan",
    "BAYAR TEMPAT CFD": "Biaya Sewa Tempat",
    "BAYAR TEMPAT DI KERKOF UNTUK 1 TAHUN": "Biaya Sewa Tempat",
    "SERVICE MOTOR": "Biaya Kendaraan Operasional",
    "BAYAR TAK TERDUGA DARURAT": "Pengeluaran Tidak Terduga",
    "PENGELUARAN TAK TERDUGA": "Pengeluaran Tidak Terduga",
    "INVEST BELI EMAS": "Investasi Usaha",
    "PENGELUARAN TABUNGAN WAJIB": "Tabungan Usaha",
    "TABUNGAN BTN": "Tabungan Usaha",
    "BUAT NEBUS EMAS YG TERPAKAI": "Transaksi Terkait Modal",
    "PENGELUARAN OPERASIONAL DAN DIPINJAM MAMAH": "Pinjaman Diberikan",
    "PENYESUAIAN LAGI": "Penyesuaian Saldo",
    "PENYESUAIAN SALDO": "Penyesuaian Saldo",
    "SELISIH SALDO ASLI": "Selisih Saldo",
    "SELISIH SALDO ASLI SEBELUM KKN": "Selisih Saldo",
    "TAMBAHAN SISA MODAL SEBELUMNYA": "Penyesuaian Modal",
    "SALDO AWAL": "Saldo Awal",
}

MAPPING_LOKASI = {
    "PENJUALAN": "Rumah",
    "HASIL PENJUALAN": "Tidak Diketahui",
    "PENJUALAN DI BAZAR": "Bazar",
    "PENJUALAN DI CFD": "CFD",
    "PENJUALAN DI EVENT AGUSTUSAN": "Event Agustusan",
    "PENJUALAN DI KAMPUS": "Tidak Diketahui",
    "PENJUALAN DI KERKOF": "Kerkof",
    "PENJUALAN DI KERKOF CFD": "Kerkof",
    "PENJUALAN DI RUMAH": "Rumah",
    "PENJUALAN DI RUMAH DAN KERKOF": "Rumah dan Kerkof (Gabungan)",
    "PESANAN DI KAMPUS": "Tidak Diketahui",
}

NON_OPERATIONAL_OUT_CATS = {
    "Tabungan Usaha",
    "Investasi Usaha",
    "Pinjaman Diberikan",
    "Transaksi Terkait Modal",
    "Selisih Saldo",
    "Penyesuaian Saldo",
}

HARI_ID = {
    0: "Senin",
    1: "Selasa",
    2: "Rabu",
    3: "Kamis",
    4: "Jumat",
    5: "Sabtu",
    6: "Minggu",
}

# UTILITAS FORMAT & PROSES DATA 
def format_rp(val: float) -> str:
    if pd.isna(val):
        return "Rp 0"
    neg = val < 0
    s = f"{abs(round(val)):,}".replace(",", ".")
    return f"-Rp {s}" if neg else f"Rp {s}"


def parse_nominal_nullable(val):
    if pd.isna(val) or str(val).strip() in ("", "-", "nan", "None"):
        return np.nan
    if isinstance(val, (int, float, np.number)):
        return float(val)
    txt = str(val).upper().replace("RP", "").replace("IDR", "").strip()
    if "." in txt and "," in txt:
        txt = txt.replace(".", "").replace(",", ".")
    elif txt.count(".") >= 1 and len(txt.split(".")[-1]) == 3:
        txt = txt.replace(".", "")
    else:
        txt = txt.replace(",", "")
    txt = re.sub(r"[^0-9.\-]", "", txt)
    try:
        return float(txt) if txt else np.nan
    except ValueError:
        return np.nan


def konversi_tanggal_id(val):
    if pd.isna(val) or str(val).strip() == "":
        return pd.NaT
    if isinstance(val, (pd.Timestamp, np.datetime64)):
        return pd.to_datetime(val)
    if isinstance(val, (int, float, np.number)) and 30000 < float(val) < 60000:
        return pd.to_datetime("1899-12-30") + pd.to_timedelta(int(val), unit="D")
    teks = re.sub(r"\s+", " ", str(val).strip().upper())
    pola = re.fullmatch(r"(\d{1,2})\s*([A-Z]+)\s*(\d{4})", teks)
    if pola:
        hari, bulan, tahun = pola.groups()
        if bulan in BULAN_MAPPING:
            return pd.to_datetime(f"{hari}-{BULAN_MAPPING[bulan]}-{tahun}", format="%d-%m-%Y", errors="coerce")
    return pd.to_datetime(val, errors="coerce")


def fallback_kategori(uraian: str, pemasukan, pengeluaran) -> str:
    u = str(uraian).upper()
    if "QRIS" in u:
        return "Pencairan Dana QRIS"
    if "PENJUALAN" in u or "PESANAN" in u:
        return "Pendapatan Penjualan"
    if "SELISIH" in u:
        return "Selisih Saldo"
    if "PENYESUAIAN" in u:
        return "Penyesuaian Saldo"
    if "GAJI" in u:
        return "Gaji Karyawan"
    if "SEWA" in u or "BAYAR TEMPAT" in u:
        return "Biaya Sewa Tempat"
    if "BAHAN BAKU" in u:
        return "Pembelian Bahan Baku"
    if "ALAT" in u or "PERALATAN" in u or "KOMPOR" in u:
        return "Pembelian Peralatan Usaha"
    if "TABUNGAN" in u:
        return "Tabungan Usaha"
    if "INVEST" in u:
        return "Investasi Usaha"
    if "MODAL" in u:
        return "Modal Masuk" if pd.notna(pemasukan) and pd.isna(pengeluaran) else "Pengeluaran Modal Usaha"
    if "OPERASIONAL" in u:
        return "Biaya Operasional"
    if "TAK TERDUGA" in u or "DARURAT" in u:
        return "Pengeluaran Tidak Terduga"
    return "Perlu Review Kategori"


def fallback_lokasi(uraian: str, kategori: str) -> str:
    if kategori != "Pendapatan Penjualan":
        return "Bukan Transaksi Penjualan"
    u = str(uraian).upper()
    if "RUMAH" in u and "KERKOF" in u:
        return "Rumah dan Kerkof (Gabungan)"
    if "KERKOF" in u:
        return "Kerkof"
    if "RUMAH" in u:
        return "Rumah"
    if "BAZAR" in u or "BAZZAR" in u:
        return "Bazar"
    if "EVENT" in u:
        return "Event Agustusan"
    if "CFD" in u:
        return "CFD"
    return "Tidak Diketahui"


def read_raw_file(file_bytes: bytes, filename: str) -> pd.DataFrame:
    is_excel = filename.lower().endswith((".xlsx", ".xls"))
    if is_excel:
        xls = pd.ExcelFile(io.BytesIO(file_bytes))
        sheet = "Data Transaksi" if "Data Transaksi" in xls.sheet_names else xls.sheet_names[0]
        df_try = pd.read_excel(xls, sheet_name=sheet)
        cols_up = [str(c).strip().upper() for c in df_try.columns]
        if "URAIAN" in cols_up and ("PEMASUKAN" in cols_up or "PEMASUKAN_ANALISIS" in cols_up):
            return df_try
        # Auto-deteksi baris header untuk file Excel mentah dengan judul di atas
        raw = pd.read_excel(xls, sheet_name=sheet, header=None)
    else:
        df_try = pd.read_csv(io.BytesIO(file_bytes))
        cols_up = [str(c).strip().upper() for c in df_try.columns]
        if "URAIAN" in cols_up and ("PEMASUKAN" in cols_up or "PEMASUKAN_ANALISIS" in cols_up):
            return df_try
        raw = pd.read_csv(io.BytesIO(file_bytes), header=None)

    header_idx = 0
    for idx in range(min(15, len(raw))):
        row_txt = " ".join(raw.iloc[idx].dropna().astype(str).str.upper().tolist())
        if "URAIAN" in row_txt and ("PEMASUKAN" in row_txt or "PENGELUARAN" in row_txt):
            header_idx = idx
            break
    df = raw.iloc[header_idx + 1:].copy()
    df.columns = [str(c).strip().upper() for c in raw.iloc[header_idx].tolist()]
    return df.dropna(how="all").reset_index(drop=True)


def normalize_dataset(df_in: pd.DataFrame) -> tuple[pd.DataFrame, str]:
    df = df_in.copy()
    df.columns = [str(c).strip().upper() for c in df.columns]

    if all(col in df.columns for col in FINAL_SCHEMA_COLS):
        df["TANGGAL_DT"] = pd.to_datetime(df["TANGGAL"], errors="coerce")
        for num_col in ("PEMASUKAN", "PENGELUARAN", "SALDO", "PEMASUKAN_ANALISIS", "PENGELUARAN_ANALISIS"):
            df[num_col] = pd.to_numeric(df[num_col], errors="coerce")
        for bool_col in ("FLAG_PENDAPATAN_PENJUALAN", "FLAG_ADA_PENGELUARAN"):
            df[bool_col] = df[bool_col].astype(str).str.strip().str.lower().isin(["true", "1", "yes"])
        df["PERLU_REVIEW_AUTO"] = df["KATEGORI_TRANSAKSI"].eq("Perlu Review Kategori")
        mode = "Dataset Final (13 Kolom — Dibaca Langsung Tanpa Cleaning Ulang)"
    else:
        # CATATAN HARIAN BARU / MENTAH 
        col_alias = {}
        for c in df.columns:
            if any(k in c for k in ("TANGGAL", "TGL", "DATE")) and "TANGGAL" not in col_alias.values():
                col_alias[c] = "TANGGAL"
            elif any(k in c for k in ("URAIAN", "KETERANGAN", "DESKRIPSI")) and "URAIAN" not in col_alias.values():
                col_alias[c] = "URAIAN"
            elif any(k in c for k in ("MASUK", "DEBIT", "OMZET")) and "PEMASUKAN" not in col_alias.values():
                col_alias[c] = "PEMASUKAN"
            elif any(k in c for k in ("KELUAR", "KREDIT", "BIAYA")) and "PENGELUARAN" not in col_alias.values():
                col_alias[c] = "PENGELUARAN"
            elif "SALDO" in c and "SALDO" not in col_alias.values():
                col_alias[c] = "SALDO"

        df = df.rename(columns=col_alias)
        for req in ("TANGGAL", "URAIAN", "PEMASUKAN", "PENGELUARAN"):
            if req not in df.columns:
                raise ValueError(f"Kolom wajib '{req}' tidak ditemukan. Kolom tersedia: {', '.join(df.columns)}")

        df = df.loc[~df[["TANGGAL", "URAIAN"]].isna().all(axis=1)].reset_index(drop=True)
        df["URAIAN"] = (
            df["URAIAN"].astype(str).str.strip().str.upper().str.replace(r"\s+", " ", regex=True)
        ).replace(MAPPING_URAIAN)
        df = df[~df["URAIAN"].str.contains(r"^(TOTAL|JUMLAH)\b", na=False)].reset_index(drop=True)

        df["TANGGAL_DT"] = df["TANGGAL"].apply(konversi_tanggal_id)
        df["TANGGAL"] = df["TANGGAL_DT"].dt.strftime("%Y-%m-%d")
        df["PEMASUKAN"] = df["PEMASUKAN"].apply(parse_nominal_nullable)
        df["PENGELUARAN"] = df["PENGELUARAN"].apply(parse_nominal_nullable)

        df["PEMASUKAN_ANALISIS"] = df["PEMASUKAN"].copy()
        df["PENGELUARAN_ANALISIS"] = df["PENGELUARAN"].copy()
        ada_nominal = df["PEMASUKAN"].notna() | df["PENGELUARAN"].notna()
        df.loc[ada_nominal, "PEMASUKAN_ANALISIS"] = df.loc[ada_nominal, "PEMASUKAN_ANALISIS"].fillna(0.0)
        df.loc[ada_nominal, "PENGELUARAN_ANALISIS"] = df.loc[ada_nominal, "PENGELUARAN_ANALISIS"].fillna(0.0)

        if "SALDO" in df.columns:
            df["SALDO"] = df["SALDO"].apply(parse_nominal_nullable)
            if df["SALDO"].isna().all():
                df["SALDO"] = (df["PEMASUKAN_ANALISIS"].fillna(0) - df["PENGELUARAN_ANALISIS"].fillna(0)).cumsum()
        else:
            df["SALDO"] = (df["PEMASUKAN_ANALISIS"].fillna(0) - df["PENGELUARAN_ANALISIS"].fillna(0)).cumsum()

        def _status(r):
            if pd.isna(r["PEMASUKAN"]) and pd.isna(r["PENGELUARAN"]):
                return "Saldo Awal" if r["URAIAN"] == "SALDO AWAL" else "Nominal Tidak Tercatat"
            if pd.notna(r["PEMASUKAN"]) and pd.notna(r["PENGELUARAN"]):
                return "Transaksi Campuran"
            return "Pemasukan" if pd.notna(r["PEMASUKAN"]) else "Pengeluaran"

        df["STATUS_TRANSAKSI"] = df.apply(_status, axis=1)
        mapped_cat = df["URAIAN"].map(MAPPING_KATEGORI)
        df["PERLU_REVIEW_AUTO"] = mapped_cat.isna()
        df["KATEGORI_TRANSAKSI"] = [
            mc if pd.notna(mc) else fallback_kategori(u, p_in, p_out)
            for mc, u, p_in, p_out in zip(mapped_cat, df["URAIAN"], df["PEMASUKAN"], df["PENGELUARAN"])
        ]

        mapped_loc = df["URAIAN"].map(MAPPING_LOKASI)
        df["LOKASI_PENJUALAN"] = [
            ml if pd.notna(ml) else fallback_lokasi(u, kat)
            for ml, u, kat in zip(mapped_loc, df["URAIAN"], df["KATEGORI_TRANSAKSI"])
        ]
        df["STATUS_KONFIRMASI_OWNER"] = "Belum Dikonfirmasi"
        df["FLAG_PENDAPATAN_PENJUALAN"] = (
            (df["KATEGORI_TRANSAKSI"] == "Pendapatan Penjualan") & (df["PEMASUKAN_ANALISIS"].fillna(0) > 0)
        )
        df["FLAG_ADA_PENGELUARAN"] = df["PENGELUARAN_ANALISIS"].fillna(0) > 0
        mode = "Catatan Harian Baru (Auto-Clean Pipeline Colab Aktif)"

    # Kolom bantu tampilan & audit
    df["ARUS_BERSIH"] = df["PEMASUKAN_ANALISIS"].fillna(0.0) - df["PENGELUARAN_ANALISIS"].fillna(0.0)
    df["SALDO_HITUNG"] = df["ARUS_BERSIH"].cumsum()
    df["SELISIH_AUDIT"] = df["SALDO"] - df["SALDO_HITUNG"]
    df["BULAN"] = df["TANGGAL_DT"].dt.to_period("M").astype(str).replace("NaT", "Saldo Awal")
    df["TANGGAL_STR"] = df["TANGGAL_DT"].dt.strftime("%Y-%m-%d").fillna("Saldo Awal")
    df["HARI_IDX"] = df["TANGGAL_DT"].dt.dayofweek
    df["HARI_NAMA"] = df["HARI_IDX"].map(HARI_ID)
    return df, mode


def calc_mom_delta(df_in: pd.DataFrame, value_col: str, mask: pd.Series | None = None) -> str | None:
    """Hitung persentase perubahan bulan terakhir dibanding bulan sebelumnya."""
    dated = df_in[df_in["TANGGAL_DT"].notna()]
    if mask is not None:
        dated = dated[mask.loc[dated.index]]
    if dated.empty:
        return None
    monthly = dated.groupby("BULAN")[value_col].sum().sort_index()
    if len(monthly) < 2:
        return None
    prev_v, curr_v = float(monthly.iloc[-2]), float(monthly.iloc[-1])
    if prev_v == 0:
        return None
    pct = (curr_v - prev_v) / abs(prev_v) * 100
    return f"{pct:+.1f}%"


@st.cache_data
def load_from_bytes(file_bytes: bytes, filename: str, cache_ver: int = 2) -> tuple[pd.DataFrame, str]:
    _ = cache_ver
    raw = read_raw_file(file_bytes, filename)
    return normalize_dataset(raw)


@st.cache_data(ttl=60)
def load_from_postgres(cache_ver: int = 1) -> tuple[pd.DataFrame, str]:
    _ = cache_ver
    resolved_url = (os.environ.get("DATABASE_URL") or "").strip()
    if not resolved_url:
        try:
            if "DATABASE_URL" in st.secrets:
                resolved_url = str(st.secrets["DATABASE_URL"] or "").strip()
        except Exception:
            resolved_url = ""

    raw_pg = fetch_analytics_entries(database_url=resolved_url or None)
    df_norm, _ = normalize_dataset(raw_pg)
    return df_norm, "PostgreSQL (analytics_financial_entries)"


# SIDEBAR — UNGGAH DATASET (CSV / XLSX) & FILTER
with st.sidebar:
    st.markdown(
        """
        <div class="kiyaku-sidebar-brand">
            <div class="kiyaku-sidebar-icon" aria-hidden="true">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>
            </div>
            <div>
                <p class="kiyaku-sidebar-title">Analitik Kiyaku</p>
                <p class="kiyaku-sidebar-sub">Panel Kontrol &amp; Filter Data</p>
            </div>
        </div>
        """,
        unsafe_allow_html=True,
    )
    st.divider()

    uploaded = st.file_uploader(
        "Unggah Dataset atau Catatan Baru",
        type=["csv", "xlsx", "xls"],
        help="Mendukung file final 13 kolom maupun catatan harian 4-5 kolom (.csv / .xlsx).",
    )

    df, mode_deteksi, sumber_label = None, "", ""

    if uploaded is not None:
        try:
            df, mode_deteksi = load_from_bytes(uploaded.getvalue(), uploaded.name)
            sumber_label = uploaded.name
        except Exception as e:
            st.error(f"Gagal memproses file: {e}")
    else:
        try:
            df, mode_deteksi = load_from_postgres()
            sumber_label = "PostgreSQL kiyaku_db"
        except DatabaseConfigError as e:
            st.error(f"{e} Anda tetap dapat mengunggah file CSV/XLSX di atas.")
        except DatabaseConnectionError as e:
            st.error(f"{e} Anda tetap dapat mengunggah file CSV/XLSX di atas.")
        except DatabaseSchemaError as e:
            st.error(str(e))
        except EmptyDatasetError as e:
            st.warning(f"{e} Anda tetap dapat mengunggah file CSV/XLSX di atas.")
        except (DatabaseQueryError, AnalyticsDatabaseError) as e:
            st.error(str(e))

    if df is None:
        st.stop()

    if "HARI_IDX" not in df.columns or "HARI_NAMA" not in df.columns:
        df = df.copy()
        df["HARI_IDX"] = df["TANGGAL_DT"].dt.dayofweek
        df["HARI_NAMA"] = df["HARI_IDX"].map(HARI_ID)

    dataset_sig = f"{sumber_label}|{len(df)}"
    if st.session_state.get("dataset_sig") != dataset_sig:
        st.session_state["dataset_sig"] = dataset_sig
        st.session_state["edited_overrides"] = {}
        for k in ("filter_bulan", "filter_tgl_range", "filter_kat", "filter_lok", "filter_stat"):
            st.session_state.pop(k, None)

    overrides = st.session_state.get("edited_overrides", {})
    if overrides:
        df = df.copy()
        for r_idx, changes in overrides.items():
            if r_idx in df.index:
                for col_name, new_val in changes.items():
                    df.at[r_idx, col_name] = new_val
        df["FLAG_PENDAPATAN_PENJUALAN"] = (
            (df["KATEGORI_TRANSAKSI"] == "Pendapatan Penjualan") & (df["PEMASUKAN_ANALISIS"].fillna(0) > 0)
        )
        df["FLAG_ADA_PENGELUARAN"] = df["PENGELUARAN_ANALISIS"].fillna(0) > 0
        df["PERLU_REVIEW_AUTO"] = df["KATEGORI_TRANSAKSI"].eq("Perlu Review Kategori")

    is_postgres_active = uploaded is None
    st.caption(
        f"Sumber aktif: **{sumber_label}**",
        help=f"Mode: {mode_deteksi}" + (" · Cache TTL 60 detik" if is_postgres_active else ""),
    )

    if is_postgres_active:
        if st.button(
            "Muat Ulang Data DB",
            key="btn_refresh_db",
            type="primary",
            icon=":material/refresh:",
            use_container_width=True,
            help="Bersihkan cache dan ambil data terbaru dari PostgreSQL tanpa mengubah filter atau koreksi sesi.",
        ):
            load_from_postgres.clear()
            st.session_state["_db_refreshed_notice"] = True
            st.rerun()
        if st.session_state.pop("_db_refreshed_notice", False):
            st.caption("Data terbaru dari PostgreSQL berhasil dimuat.")

    # Unduh template pencatatan baru agar owner bisa input konsisten 
    template_df = pd.DataFrame([
        {"TANGGAL": "2026-10-17", "URAIAN": "PENJUALAN DI RUMAH", "PEMASUKAN": 250000, "PENGELUARAN": "", "SALDO": ""},
        {"TANGGAL": "2026-10-17", "URAIAN": "PENGELUARAN OPERASIONAL", "PEMASUKAN": "", "PENGELUARAN": 65000, "SALDO": ""},
    ])
    st.download_button(
        "Unduh Template CSV",
        data=template_df.to_csv(index=False).encode("utf-8"),
        file_name="template_catatan_harian_kiyaku.csv",
        mime="text/csv",
        icon=":material/download:",
        use_container_width=True,
    )

    st.divider()
    col_f_hdr, col_f_rst = st.columns([3, 2])
    with col_f_hdr:
        st.markdown(
            """
            <div class="kiyaku-sidebar-section">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/></svg>
                <span>Filter Data</span>
            </div>
            """,
            unsafe_allow_html=True,
        )

    valid_dates = df["TANGGAL_DT"].dropna()
    bulan_opts = sorted([b for b in df["BULAN"].dropna().unique().tolist() if b != "Saldo Awal"])
    min_d = valid_dates.min().date() if not valid_dates.empty else None
    max_d = valid_dates.max().date() if not valid_dates.empty else None

    def reset_all_filters() -> None:
        st.session_state["filter_bulan"] = []
        if min_d is not None and max_d is not None:
            st.session_state["filter_tgl_range"] = (min_d, max_d)
        st.session_state["filter_kat"] = []
        st.session_state["filter_lok"] = []
        st.session_state["filter_stat"] = []

    with col_f_rst:
        st.button(
            "Reset",
            key="sidebar_reset_btn",
            on_click=reset_all_filters,
            icon=":material/restart_alt:",
            use_container_width=True,
            help="Kembalikan semua filter ke awal",
        )

    if "filter_bulan" not in st.session_state:
        st.session_state["filter_bulan"] = []
    else:
        st.session_state["filter_bulan"] = [b for b in st.session_state["filter_bulan"] if b in bulan_opts]
    sel_bulan = st.multiselect(
        "Bulan",
        bulan_opts,
        key="filter_bulan",
        format_func=format_bulan_label,
        placeholder="Semua Bulan",
    )

# INISIALISASI RENTANG TANGGAL AKTIF SEBELUM HERO HEADER (untuk badge periode dinamis)
tgl_awal, tgl_akhir = None, None
if min_d is not None and max_d is not None:
    if "filter_tgl_range" not in st.session_state:
        st.session_state["filter_tgl_range"] = (min_d, max_d)
    else:
        cur_rng = st.session_state["filter_tgl_range"]
        if isinstance(cur_rng, (tuple, list)) and len(cur_rng) >= 1:
            st.session_state["filter_tgl_range"] = (
                min(cur_rng[0], cur_rng[-1]),
                max(cur_rng[0], cur_rng[-1]),
            )
        else:
            st.session_state["filter_tgl_range"] = (min_d, max_d)

    cur_badge_rng = st.session_state["filter_tgl_range"]
    if isinstance(cur_badge_rng, (tuple, list)) and len(cur_badge_rng) == 2:
        badge_start, badge_end = cur_badge_rng[0], cur_badge_rng[1]
    elif isinstance(cur_badge_rng, (tuple, list)) and len(cur_badge_rng) == 1:
        badge_start = badge_end = cur_badge_rng[0]
    else:
        badge_start = badge_end = cur_badge_rng
    periode_badge_text = f"{format_tgl_display(badge_start)} – {format_tgl_display(badge_end)}"
else:
    periode_badge_text = "Semua Periode"

# HEADER BRAND KIYAKU (bebas elemen span anchor & tanpa nama file CSV)
logo_uri = get_logo_data_uri()
logo_html = (
    f'<img src="{logo_uri}" alt="Logo Jajanan Kiyaku" class="kiyaku-header-logo" />'
    if logo_uri
    else ""
)
st.markdown(
    f"""
    <div class="kiyaku-header">
        <div class="kiyaku-header-brand">
            {logo_html}
            <div>
                <h1 class="kiyaku-header-title">Analitik Keuangan Kiyaku</h1>
                <p class="kiyaku-header-meta">Eksplorasi tren, kontribusi lokasi, dan arus kas usaha</p>
            </div>
        </div>
        <div class="kiyaku-header-pill" id="kiyaku-tx-badge">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>
            <span>{periode_badge_text}</span>
        </div>
    </div>
    """,
    unsafe_allow_html=True,
)

# FILTER RENTANG TANGGAL UTAMA DI AREA ATAS DASHBOARD
if min_d is not None and max_d is not None:
    top_f1, top_f2, top_f3 = st.columns([4, 4, 2])
    with top_f1:
        picked_range = st.date_input(
            "Rentang Tanggal",
            key="filter_tgl_range",
            help="Pilih tanggal awal dan tanggal akhir untuk seluruh KPI, grafik, tabel, dan filter terkait.",
        )
        if isinstance(picked_range, (tuple, list)) and len(picked_range) == 2:
            tgl_awal, tgl_akhir = min(picked_range[0], picked_range[1]), max(picked_range[0], picked_range[1])
        elif isinstance(picked_range, (tuple, list)) and len(picked_range) == 1:
            tgl_awal = tgl_akhir = picked_range[0]
        else:
            tgl_awal = tgl_akhir = picked_range
    with top_f2:
        st.caption("")
        st.caption(
            f"Menampilkan data **{format_tgl_display(tgl_awal)}** s.d. **{format_tgl_display(tgl_akhir)}**"
        )
    with top_f3:
        st.caption("")
        st.button(
            "Reset Filter",
            key="top_reset_btn",
            on_click=reset_all_filters,
            icon=":material/restart_alt:",
            use_container_width=True,
        )

# Tahap 1 filter: ruang lingkup tanggal & bulan (cascading ke filter sidebar)
is_saldo_awal = df["STATUS_TRANSAKSI"].eq("Saldo Awal")
date_mask = pd.Series(True, index=df.index)
is_full_date_range = (
    min_d is not None
    and max_d is not None
    and tgl_awal is not None
    and tgl_akhir is not None
    and tgl_awal == min_d
    and tgl_akhir == max_d
)
if tgl_awal is not None and tgl_akhir is not None:
    start_dt, end_dt = pd.to_datetime(tgl_awal), pd.to_datetime(tgl_akhir)
    date_mask &= (df["TANGGAL_DT"] >= start_dt) & (df["TANGGAL_DT"] <= end_dt)
if sel_bulan:
    date_mask &= df["BULAN"].isin(sel_bulan)

include_opening_row = is_saldo_awal & (~bool(sel_bulan)) & is_full_date_range
df_date_scope = df[date_mask | include_opening_row].copy()

with st.sidebar:
    # Tahap 2 filter: Kategori Transaksi (dinamis mengikuti rentang tanggal/bulan)
    kat_opts = sorted(df_date_scope["KATEGORI_TRANSAKSI"].dropna().unique().tolist())
    if "filter_kat" not in st.session_state:
        st.session_state["filter_kat"] = []
    else:
        st.session_state["filter_kat"] = [x for x in st.session_state["filter_kat"] if x in kat_opts]
    sel_kat = st.multiselect(
        "Kategori Transaksi",
        kat_opts,
        key="filter_kat",
        placeholder="Semua Kategori",
    )
    df_after_kat = df_date_scope[df_date_scope["KATEGORI_TRANSAKSI"].isin(sel_kat)] if sel_kat else df_date_scope

    # Tahap 3 filter: Lokasi Penjualan (dinamis mengikuti filter sebelumnya)
    lok_opts = sorted(df_after_kat["LOKASI_PENJUALAN"].dropna().unique().tolist())
    if "filter_lok" not in st.session_state:
        st.session_state["filter_lok"] = []
    else:
        st.session_state["filter_lok"] = [x for x in st.session_state["filter_lok"] if x in lok_opts]
    sel_lok = st.multiselect(
        "Lokasi Penjualan",
        lok_opts,
        key="filter_lok",
        placeholder="Semua Lokasi",
    )
    df_after_lok = df_after_kat[df_after_kat["LOKASI_PENJUALAN"].isin(sel_lok)] if sel_lok else df_after_kat

    # Tahap 4 filter: Status Transaksi (dinamis mengikuti filter sebelumnya)
    stat_opts = sorted(df_after_lok["STATUS_TRANSAKSI"].dropna().unique().tolist())
    if "filter_stat" not in st.session_state:
        st.session_state["filter_stat"] = []
    else:
        st.session_state["filter_stat"] = [x for x in st.session_state["filter_stat"] if x in stat_opts]
    sel_stat = st.multiselect(
        "Status Transaksi",
        stat_opts,
        key="filter_stat",
        placeholder="Semua Status",
    )

# Terapkan seluruh filter ke dataframe aktif
df_f = df_after_lok[df_after_lok["STATUS_TRANSAKSI"].isin(sel_stat)].copy() if sel_stat else df_after_lok.copy()
st.caption(f"Total transaksi pada filter aktif: **{len(df_f)} transaksi**")

if df_f.empty:
    st.info("Tidak ada transaksi yang cocok dengan kombinasi filter saat ini. Ubah filter atau klik **Reset** di sidebar.")
    st.stop()

tot_in = df_f["PEMASUKAN_ANALISIS"].sum()
tot_out = df_f["PENGELUARAN_ANALISIS"].sum()
net_cf = tot_in - tot_out
sales_df = df_f[df_f["FLAG_PENDAPATAN_PENJUALAN"]].copy()
omzet_valid = sales_df["PEMASUKAN_ANALISIS"].sum()
n_sales = len(sales_df)
n_out = int(df_f["FLAG_ADA_PENGELUARAN"].sum())
saldo_akhir = df_f["SALDO"].dropna().iloc[-1] if not df_f["SALDO"].dropna().empty else 0.0
share_sales = (omzet_valid / tot_in * 100) if tot_in > 0 else 0.0

op_out_mask = df_f["FLAG_ADA_PENGELUARAN"] & (~df_f["KATEGORI_TRANSAKSI"].isin(NON_OPERATIONAL_OUT_CATS))
biaya_operasional = df_f.loc[op_out_mask, "PENGELUARAN_ANALISIS"].sum()
non_op_out = df_f.loc[df_f["FLAG_ADA_PENGELUARAN"] & (~op_out_mask), "PENGELUARAN_ANALISIS"].sum()
laba_usaha = omzet_valid - biaya_operasional
margin_usaha = (laba_usaha / omzet_valid * 100) if omzet_valid > 0 else 0.0

mom_sales = calc_mom_delta(df_f, "PEMASUKAN_ANALISIS", df_f["FLAG_PENDAPATAN_PENJUALAN"])
mom_in = calc_mom_delta(df_f, "PEMASUKAN_ANALISIS")
mom_out = calc_mom_delta(df_f, "PENGELUARAN_ANALISIS")
mom_net = calc_mom_delta(df_f, "ARUS_BERSIH")

k1, k2, k3, k4, k5 = st.columns(5)
k1.metric(
    "Omzet Penjualan",
    format_rp(omzet_valid),
    mom_sales or f"{share_sales:.1f}%",
    help=f"{n_sales} transaksi penjualan valid ({share_sales:.1f}% dari total pemasukan).",
)
k2.metric("Total Pemasukan", format_rp(tot_in), mom_in)
k3.metric("Total Pengeluaran", format_rp(tot_out), mom_out, delta_color="inverse", help=f"{n_out} transaksi pengeluaran.")
k4.metric(
    "Arus Kas Bersih",
    format_rp(net_cf),
    mom_net or (f"{(net_cf / tot_in * 100):+.1f}%" if tot_in > 0 else "0.0%"),
)
k5.metric(
    "Laba Usaha",
    format_rp(laba_usaha),
    f"{margin_usaha:+.1f}%",
    help="Omzet penjualan dikurangi biaya operasional & bahan baku (di luar modal, tabungan, investasi, dan selisih saldo).",
)

st.divider()

# 5 TAB ANALISIS INTERAKTIF
tab1, tab2, tab3, tab4, tab5 = st.tabs([
    ":material/dashboard: Ringkasan",
    ":material/storefront: Penjualan",
    ":material/receipt_long: Pengeluaran",
    ":material/fact_check: Pemeriksaan Data",
    ":material/menu_book: Buku Kas",
])

# --- TAB 1: RINGKASAN & TREN ---
with tab1:
    st.markdown("**Ringkasan Kas & Biaya**")
    p1, p2 = st.columns(2)
    p1.metric("Biaya Operasional", format_rp(biaya_operasional), f"{(biaya_operasional / omzet_valid * 100):.1f}% dr omzet" if omzet_valid > 0 else "0.0%")
    p2.metric("Saldo Kas Terakhir", format_rp(saldo_akhir), f"Non-op: {format_rp(non_op_out)}")

    granularity = st.radio("Periode Grafik", ["Bulanan", "Harian", "Tahunan"], horizontal=True)
    dated_f = df_f[df_f["TANGGAL_DT"].notna()].copy()

    if dated_f.empty:
        st.warning("Tidak ada data bertanggal pada filter ini.")
    else:
        dated_f["TAHUN"] = dated_f["TANGGAL_DT"].dt.year.astype(str)
        if granularity == "Harian":
            gcol = "TANGGAL_DT"
        elif granularity == "Tahunan":
            gcol = "TAHUN"
        else:
            gcol = "BULAN"

        agg = (
            dated_f.groupby(gcol, as_index=False)
            .agg(
                PEMASUKAN=("PEMASUKAN_ANALISIS", "sum"),
                PENGELUARAN=("PENGELUARAN_ANALISIS", "sum"),
            )
            .sort_values(gcol)
        )
        sales_agg = (
            dated_f[dated_f["FLAG_PENDAPATAN_PENJUALAN"]]
            .groupby(gcol, as_index=False)["PEMASUKAN_ANALISIS"]
            .sum()
            .rename(columns={"PEMASUKAN_ANALISIS": "OMZET_PENJUALAN"})
        )
        agg = agg.merge(sales_agg, on=gcol, how="left").fillna({"OMZET_PENJUALAN": 0.0})
        agg["ARUS_BERSIH"] = agg["PEMASUKAN"] - agg["PENGELUARAN"]

        if granularity == "Harian":
            x_vals = agg["TANGGAL_DT"]
        elif granularity == "Bulanan":
            x_vals = pd.to_datetime(agg["BULAN"] + "-01", errors="coerce")
        else:
            x_vals = agg["TAHUN"]

        c1, c2 = st.columns([3, 2])
        with c1:
            fig_cf = go.Figure()
            fig_cf.add_bar(x=x_vals, y=agg["PEMASUKAN"], name="Total Pemasukan", marker_color="#10B981")
            fig_cf.add_bar(x=x_vals, y=agg["PENGELUARAN"], name="Total Pengeluaran", marker_color="#F43F5E")
            fig_cf.add_scatter(
                x=x_vals, y=agg["OMZET_PENJUALAN"], name="Omzet Penjualan",
                mode="lines+markers", line=dict(color=KIYAKU_PURPLE, width=2.5),
                marker=dict(color=KIYAKU_PURPLE, size=6),
            )
            fig_cf.update_layout(
                title=f"Tren Arus Kas & Omzet Penjualan ({granularity})",
                barmode="group",
                hovermode="x unified",
                yaxis_title="Rupiah (Rp)",
            )
            style_kiyaku_chart(fig_cf, bottom_legend=True)
            if granularity == "Harian":
                fig_cf.update_xaxes(nticks=7, tickformat="%d %b", tickangle=-45, hoverformat="%d %b %Y")
            elif granularity == "Bulanan":
                fig_cf.update_xaxes(dtick="M1", tickformat="%b %Y", tickangle=0, hoverformat="%b %Y")
            else:
                fig_cf.update_xaxes(type="category")
            render_kiyaku_chart(fig_cf, key="chart_cf", selectable=True)

        with c2:
            in_cat = (
                df_f[df_f["PEMASUKAN_ANALISIS"].fillna(0) > 0]
                .groupby("KATEGORI_TRANSAKSI", as_index=False)["PEMASUKAN_ANALISIS"]
                .sum()
                .sort_values("PEMASUKAN_ANALISIS", ascending=False)
                .reset_index(drop=True)
            )
            all_in_cats = sorted(
                df[df["PEMASUKAN_ANALISIS"].fillna(0) > 0]["KATEGORI_TRANSAKSI"]
                .dropna()
                .astype(str)
                .unique()
                .tolist(),
                key=lambda c: (0 if "penjualan" in c.lower() else 1, c),
            )
            cat_color_map = {
                cat: KIYAKU_PIE_COLORS[idx % len(KIYAKU_PIE_COLORS)]
                for idx, cat in enumerate(all_in_cats)
            }
            in_sel_state = st.session_state.get("chart_in")
            in_sel_pts = (
                in_sel_state.get("selection", {}).get("points", [])
                if isinstance(in_sel_state, dict)
                else []
            )
            in_sel_idx = {
                int(pt["point_number"])
                for pt in in_sel_pts
                if isinstance(pt, dict) and pt.get("point_number") is not None
            }
            base_colors = [
                cat_color_map.get(str(cat), KIYAKU_PIE_COLORS[i % len(KIYAKU_PIE_COLORS)])
                for i, cat in enumerate(in_cat["KATEGORI_TRANSAKSI"])
            ]
            if in_sel_idx:
                pie_pull = [0.08 if i in in_sel_idx else 0.0 for i in range(len(in_cat))]
                pie_colors = [
                    c if i in in_sel_idx else hex_to_rgba(c, 0.3)
                    for i, c in enumerate(base_colors)
                ]
            else:
                pie_pull = [0.0] * len(in_cat)
                pie_colors = base_colors
            fig_in = px.pie(
                in_cat, names="KATEGORI_TRANSAKSI", values="PEMASUKAN_ANALISIS",
                hole=0.45, title="Komposisi Sumber Pemasukan",
                color_discrete_sequence=pie_colors,
            )
            fig_in.update_traces(
                textposition="inside",
                textinfo="percent",
                insidetextorientation="radial",
                pull=pie_pull,
                marker=dict(colors=pie_colors, line=dict(color="#FFFFFF", width=2)),
                hovertemplate="%{label}<br>Nominal: Rp %{value:,.0f}<br>Porsi: %{percent}<extra></extra>",
            )
            style_kiyaku_chart(fig_in, bottom_legend=True)
            fig_in.update_layout(uniformtext_minsize=10, uniformtext_mode="hide")
            render_kiyaku_chart(fig_in, key="chart_in", selectable=True)

        w_col1, w_col2 = st.columns([3, 2])
        with w_col1:
            bal_series = dated_f.sort_values("TANGGAL_DT")
            fig_bal = px.area(
                bal_series, x="TANGGAL_DT", y="SALDO",
                title="Pergerakan Saldo Kas Harian",
                labels={"TANGGAL_DT": "Tanggal", "SALDO": "Saldo (Rp)"},
                color_discrete_sequence=[KIYAKU_PURPLE],
                markers=True,
            )
            fig_bal.update_traces(
                fillcolor="rgba(108, 71, 255, 0.14)",
                line=dict(color=KIYAKU_PURPLE, width=2.2),
                marker=dict(color=KIYAKU_PURPLE, size=5),
                hovertemplate="Tanggal: %{x|%d %b %Y}<br>Saldo: Rp %{y:,.0f}<extra></extra>",
            )
            fig_bal.add_hline(y=0, line_dash="dash", line_color="#E11D48")
            style_kiyaku_chart(fig_bal)
            fig_bal.update_xaxes(nticks=7, tickformat="%d %b", tickangle=-45, hoverformat="%d %b %Y")
            render_kiyaku_chart(fig_bal, key="chart_bal", selectable=True)

        with w_col2:
            other_in = max(0.0, float(tot_in - omzet_valid))
            fig_wf = go.Figure(
                go.Waterfall(
                    orientation="v",
                    measure=["relative", "relative", "relative", "relative", "total"],
                    x=["Omzet Jual", "Pemasukan Lain", "Biaya Ops", "Non-Ops", "Arus Bersih"],
                    y=[omzet_valid, other_in, -biaya_operasional, -non_op_out, 0],
                    text=[
                        format_rp(omzet_valid),
                        format_rp(other_in),
                        format_rp(-biaya_operasional),
                        format_rp(-non_op_out),
                        format_rp(net_cf),
                    ],
                    textposition="outside",
                    connector=dict(line=dict(color="#DDD6FE", width=1.2)),
                    increasing=dict(marker=dict(color="#10B981")),
                    decreasing=dict(marker=dict(color="#F43F5E")),
                    totals=dict(marker=dict(color=KIYAKU_PURPLE)),
                )
            )
            fig_wf.update_traces(cliponaxis=False)
            fig_wf.update_layout(title="Komposisi Pembentuk Arus Kas Bersih", yaxis_title="Rupiah (Rp)", showlegend=False)
            style_kiyaku_chart(fig_wf, interactive=False)
            render_kiyaku_chart(fig_wf, key="chart_wf", selectable=False)

# --- TAB 2: PENJUALAN PER LOKASI ---
with tab2:
    if sales_df.empty:
        st.info("Tidak ada transaksi penjualan valid pada filter saat ini.")
    else:
        loc_sum = (
            sales_df.groupby("LOKASI_PENJUALAN", as_index=False)
            .agg(
                Total_Penjualan=("PEMASUKAN_ANALISIS", "sum"),
                Jumlah_Transaksi=("URAIAN", "size"),
                Rata_Rata=("PEMASUKAN_ANALISIS", "mean"),
                Tertinggi=("PEMASUKAN_ANALISIS", "max"),
                Terendah=("PEMASUKAN_ANALISIS", "min"),
            )
            .sort_values("Total_Penjualan", ascending=False)
        )
        loc_sum["Kontribusi_%"] = (loc_sum["Total_Penjualan"] / loc_sum["Total_Penjualan"].sum() * 100).round(1)

        fig_loc = px.bar(
            loc_sum, x="Total_Penjualan", y="LOKASI_PENJUALAN", orientation="h",
            text="Kontribusi_%", title="Kontribusi Omzet Penjualan per Lokasi",
            labels={"Total_Penjualan": "Omzet (Rp)", "LOKASI_PENJUALAN": "Lokasi"},
            color="Total_Penjualan", color_continuous_scale=KIYAKU_CHART_SCALE,
        )
        fig_loc.update_traces(texttemplate="%{text}%", textposition="outside", cliponaxis=False)
        style_kiyaku_chart(fig_loc)
        fig_loc.update_layout(
            yaxis=dict(autorange="reversed", gridcolor="#EDE9FE"),
            xaxis=dict(range=[0, max(1.0, float(loc_sum["Total_Penjualan"].max()) * 1.18)]),
            coloraxis_showscale=False,
        )
        render_kiyaku_chart(fig_loc, key="chart_loc", selectable=True)

        # Grafik Frekuensi Transaksi & Rata-Rata Omzet per Tempat (Horizontal Bar)
        lf1, lf2 = st.columns(2)
        with lf1:
            loc_freq = loc_sum.sort_values("Jumlah_Transaksi", ascending=False)
            fig_freq = px.bar(
                loc_freq, x="Jumlah_Transaksi", y="LOKASI_PENJUALAN", orientation="h",
                text="Jumlah_Transaksi", title="Frekuensi Transaksi per Lokasi",
                labels={"Jumlah_Transaksi": "Jumlah Transaksi", "LOKASI_PENJUALAN": "Lokasi"},
                color="Jumlah_Transaksi", color_continuous_scale=KIYAKU_CHART_SCALE,
            )
            fig_freq.update_traces(texttemplate="%{text} trx", textposition="outside", cliponaxis=False)
            style_kiyaku_chart(fig_freq)
            fig_freq.update_layout(
                yaxis=dict(autorange="reversed", gridcolor="#EDE9FE"),
                xaxis=dict(range=[0, max(1.0, float(loc_freq["Jumlah_Transaksi"].max()) * 1.22)]),
                coloraxis_showscale=False,
            )
            render_kiyaku_chart(fig_freq, key="chart_freq", selectable=True)

        with lf2:
            loc_avg = loc_sum.sort_values("Rata_Rata", ascending=False)
            fig_avg = px.bar(
                loc_avg, x="Rata_Rata", y="LOKASI_PENJUALAN", orientation="h",
                text=loc_avg["Rata_Rata"].apply(format_rp),
                title="Rata-Rata Omzet per Lokasi",
                labels={"Rata_Rata": "Rata-Rata Omzet (Rp)", "LOKASI_PENJUALAN": "Lokasi"},
                color="Rata_Rata", color_continuous_scale=KIYAKU_CHART_SCALE,
            )
            fig_avg.update_traces(textposition="outside", cliponaxis=False)
            style_kiyaku_chart(fig_avg)
            fig_avg.update_layout(
                yaxis=dict(autorange="reversed", gridcolor="#EDE9FE"),
                xaxis=dict(range=[0, max(1.0, float(loc_avg["Rata_Rata"].max()) * 1.25)]),
                coloraxis_showscale=False,
            )
            render_kiyaku_chart(fig_avg, key="chart_avg", selectable=True)

        # Tabel Performa Lokasi Penjualan lengkap dengan baris total
        st.markdown("#### Ringkasan Performa per Lokasi")
        disp_loc = loc_sum[[
            "LOKASI_PENJUALAN", "Total_Penjualan", "Kontribusi_%",
            "Jumlah_Transaksi", "Rata_Rata", "Tertinggi", "Terendah",
        ]].copy()
        disp_loc.columns = [
            "Lokasi", "Total Omzet", "Kontribusi",
            "Transaksi", "Rata-Rata", "Tertinggi", "Terendah",
        ]
        disp_loc["Kontribusi"] = disp_loc["Kontribusi"].map(lambda v: f"{v:.1f}%")
        for col in ("Total Omzet", "Rata-Rata", "Tertinggi", "Terendah"):
            disp_loc[col] = disp_loc[col].apply(format_rp)
        total_loc_row = pd.DataFrame([{
            "Lokasi": "Total Keseluruhan",
            "Total Omzet": format_rp(loc_sum["Total_Penjualan"].sum()),
            "Kontribusi": "100.0%",
            "Transaksi": int(loc_sum["Jumlah_Transaksi"].sum()),
            "Rata-Rata": format_rp(sales_df["PEMASUKAN_ANALISIS"].mean()),
            "Tertinggi": format_rp(loc_sum["Tertinggi"].max()),
            "Terendah": format_rp(loc_sum["Terendah"].min()),
        }])
        disp_loc = pd.concat([disp_loc, total_loc_row], ignore_index=True)
        st.dataframe(
            disp_loc,
            use_container_width=True,
            hide_index=True,
            column_config={"Transaksi": st.column_config.NumberColumn("Transaksi", format="%d")},
        )

        # Pivot Bulanan x Lokasi
        piv_loc = sales_df.pivot_table(
            index="LOKASI_PENJUALAN", columns="BULAN", values="PEMASUKAN_ANALISIS",
            aggfunc="sum", fill_value=0.0,
        )
        month_cols_loc = sorted([c for c in piv_loc.columns])
        piv_loc = piv_loc[month_cols_loc]
        piv_loc["Total"] = piv_loc.sum(axis=1)
        piv_loc = piv_loc.sort_values("Total", ascending=False)
        piv_loc.loc["Total Keseluruhan"] = piv_loc.sum(axis=0)
        piv_loc.columns = [format_bulan_label(c) if c != "Total" else "Total" for c in piv_loc.columns]
        piv_loc_disp = piv_loc.map(format_rp)
        piv_loc_disp.index.name = "Lokasi"
        st.markdown("#### Tren Penjualan Bulanan per Lokasi")
        st.dataframe(piv_loc_disp, use_container_width=True)

        # Analisis Performa per Hari (Senin - Minggu)
        sales_dated = sales_df[sales_df["HARI_IDX"].notna()].copy() if "HARI_IDX" in sales_df.columns else pd.DataFrame()
        if not sales_dated.empty:
            day_sum = (
                sales_dated.groupby(["HARI_IDX", "HARI_NAMA"], as_index=False)
                .agg(
                    Rata_Rata_Omzet=("PEMASUKAN_ANALISIS", "mean"),
                    Total_Omzet=("PEMASUKAN_ANALISIS", "sum"),
                    Jumlah_Transaksi=("URAIAN", "size"),
                )
                .sort_values("HARI_IDX")
            )
            st.markdown("#### Performa Penjualan per Hari (Senin–Minggu)")
            d1, d2 = st.columns([3, 2])
            with d1:
                fig_day = px.bar(
                    day_sum, x="HARI_NAMA", y="Rata_Rata_Omzet", text="Jumlah_Transaksi",
                    title="Rata-Rata Omzet Harian & Jumlah Transaksi",
                    labels={"HARI_NAMA": "Hari", "Rata_Rata_Omzet": "Rata-Rata Omzet (Rp)", "Jumlah_Transaksi": "Trx"},
                    color="Rata_Rata_Omzet", color_continuous_scale=KIYAKU_CHART_SCALE,
                )
                fig_day.update_traces(texttemplate="%{text} trx", textposition="outside", cliponaxis=False)
                style_kiyaku_chart(fig_day)
                fig_day.update_layout(
                    yaxis=dict(range=[0, max(1.0, float(day_sum["Rata_Rata_Omzet"].max()) * 1.18)]),
                    coloraxis_showscale=False,
                )
                render_kiyaku_chart(fig_day, key="chart_day", selectable=True)
            with d2:
                disp_day = day_sum[["HARI_NAMA", "Jumlah_Transaksi", "Rata_Rata_Omzet", "Total_Omzet"]].copy()
                disp_day.columns = ["Hari", "Transaksi", "Rata-Rata", "Total Omzet"]
                disp_day["Rata-Rata"] = disp_day["Rata-Rata"].apply(format_rp)
                disp_day["Total Omzet"] = disp_day["Total Omzet"].apply(format_rp)
                st.dataframe(
                    disp_day,
                    use_container_width=True,
                    hide_index=True,
                    column_config={"Transaksi": st.column_config.NumberColumn("Transaksi", format="%d")},
                )

        if len(sales_df) >= 3:
            median_sale = float(sales_df["PEMASUKAN_ANALISIS"].median())
            fig_dist = px.histogram(
                sales_df,
                x="PEMASUKAN_ANALISIS",
                nbins=min(20, max(5, len(sales_df) // 4)),
                title="Sebaran Nominal Transaksi Penjualan",
                labels={"PEMASUKAN_ANALISIS": "Nominal Penjualan (Rp)", "count": "Jumlah Transaksi"},
                color_discrete_sequence=[KIYAKU_PURPLE],
            )
            fig_dist.add_vline(
                x=median_sale,
                line_dash="dash",
                line_color="#1C1635",
                annotation_text=f"Median: {format_rp(median_sale)}",
                annotation_position="top right",
            )
            fig_dist.update_layout(yaxis_title="Jumlah Transaksi", bargap=0.12)
            style_kiyaku_chart(fig_dist)
            render_kiyaku_chart(fig_dist, key="chart_dist", selectable=True)

# --- TAB 3: PENGELUARAN PER KATEGORI ---
with tab3:
    out_df = df_f[df_f["FLAG_ADA_PENGELUARAN"]].copy()
    if out_df.empty:
        st.info("Tidak ada transaksi pengeluaran pada filter saat ini.")
    else:
        kat_out = (
            out_df.groupby("KATEGORI_TRANSAKSI", as_index=False)
            .agg(
                Total_Pengeluaran=("PENGELUARAN_ANALISIS", "sum"),
                Jumlah_Transaksi=("URAIAN", "size"),
                Rata_Rata=("PENGELUARAN_ANALISIS", "mean"),
            )
            .sort_values("Total_Pengeluaran", ascending=False)
        )
        kat_out["Porsi_%"] = (kat_out["Total_Pengeluaran"] / kat_out["Total_Pengeluaran"].sum() * 100).round(1)

        o1, o2 = st.columns(2)
        with o1:
            fig_out = px.bar(
                kat_out, x="Total_Pengeluaran", y="KATEGORI_TRANSAKSI", orientation="h",
                text="Porsi_%", title="Total Pengeluaran per Kategori Transaksi",
                labels={"Total_Pengeluaran": "Total Pengeluaran (Rp)", "KATEGORI_TRANSAKSI": "Kategori"},
                color="Total_Pengeluaran", color_continuous_scale=KIYAKU_EXPENSE_SCALE,
            )
            fig_out.update_traces(texttemplate="%{text}%", textposition="outside", cliponaxis=False)
            style_kiyaku_chart(fig_out, height=500)
            fig_out.update_layout(
                yaxis=dict(autorange="reversed", gridcolor="#EDE9FE"),
                xaxis=dict(range=[0, max(1.0, float(kat_out["Total_Pengeluaran"].max()) * 1.18)]),
                coloraxis_showscale=False,
            )
            render_kiyaku_chart(fig_out, key="chart_out", selectable=True)

        with o2:
            top_out = (
                out_df.groupby("URAIAN", as_index=False)
                .agg(
                    Total_Pengeluaran=("PENGELUARAN_ANALISIS", "sum"),
                    Frekuensi=("URAIAN", "size"),
                )
                .sort_values("Total_Pengeluaran", ascending=False)
                .head(10)
            )
            top_out["Porsi_%"] = (top_out["Total_Pengeluaran"] / out_df["PENGELUARAN_ANALISIS"].sum() * 100).round(1)
            fig_top_out = px.bar(
                top_out, x="Total_Pengeluaran", y="URAIAN", orientation="h",
                text="Porsi_%", title="10 Pos Pengeluaran Terbesar",
                labels={"Total_Pengeluaran": "Total Pengeluaran (Rp)", "URAIAN": "Pos Pengeluaran"},
                hover_data={"Frekuensi": True},
                color="Total_Pengeluaran", color_continuous_scale=KIYAKU_EXPENSE_SCALE,
            )
            fig_top_out.update_traces(texttemplate="%{text}%", textposition="outside", cliponaxis=False)
            style_kiyaku_chart(fig_top_out, height=500)
            fig_top_out.update_layout(
                yaxis=dict(autorange="reversed", gridcolor="#EDE9FE"),
                xaxis=dict(range=[0, max(1.0, float(top_out["Total_Pengeluaran"].max()) * 1.18)]),
                coloraxis_showscale=False,
            )
            render_kiyaku_chart(fig_top_out, key="chart_top_out", selectable=True)

        dated_out = out_df[out_df["TANGGAL_DT"].notna()].copy()
        if dated_out["BULAN"].nunique() >= 2:
            top5_cats = kat_out.head(5)["KATEGORI_TRANSAKSI"].tolist()
            dated_out["KAT_GROUP"] = np.where(
                dated_out["KATEGORI_TRANSAKSI"].isin(top5_cats),
                dated_out["KATEGORI_TRANSAKSI"],
                "Lainnya",
            )
            out_trend = (
                dated_out.groupby(["BULAN", "KAT_GROUP"], as_index=False)["PENGELUARAN_ANALISIS"]
                .sum()
                .sort_values("BULAN")
            )
            out_trend["BULAN_DT"] = pd.to_datetime(out_trend["BULAN"] + "-01", errors="coerce")
            fig_out_trend = px.bar(
                out_trend,
                x="BULAN_DT",
                y="PENGELUARAN_ANALISIS",
                color="KAT_GROUP",
                title="Tren Pengeluaran Bulanan per Kategori Utama",
                labels={"BULAN_DT": "Bulan", "PENGELUARAN_ANALISIS": "Pengeluaran (Rp)", "KAT_GROUP": "Kategori"},
                color_discrete_sequence=["#6C47FF", "#F43F5E", "#F59E0B", "#8B5CF6", "#FB7185", "#CBD5E1"],
            )
            fig_out_trend.update_layout(barmode="stack")
            style_kiyaku_chart(fig_out_trend, bottom_legend=True)
            fig_out_trend.update_xaxes(dtick="M1", tickformat="%b %Y", tickangle=0)
            render_kiyaku_chart(fig_out_trend, key="chart_out_trend", selectable=True)

        piv_out = out_df.pivot_table(
            index="KATEGORI_TRANSAKSI", columns="BULAN", values="PENGELUARAN_ANALISIS",
            aggfunc="sum", fill_value=0.0,
        )
        month_cols_out = sorted([c for c in piv_out.columns])
        piv_out = piv_out[month_cols_out]
        piv_out["Total"] = piv_out.sum(axis=1)
        piv_out = piv_out.sort_values("Total", ascending=False)
        piv_out.loc["Total Keseluruhan"] = piv_out.sum(axis=0)
        piv_out.columns = [format_bulan_label(c) if c != "Total" else "Total" for c in piv_out.columns]
        piv_out_disp = piv_out.map(format_rp)
        piv_out_disp.index.name = "Kategori"
        st.markdown("#### Matriks Pengeluaran Bulanan per Kategori")
        st.dataframe(piv_out_disp, use_container_width=True)

# --- TAB 4: AUDIT & KUALITAS DATA ---
with tab4:
    st.subheader("Pemeriksaan & Koreksi Data")

    special_df = df_f[df_f["STATUS_TRANSAKSI"].isin(["Nominal Tidak Tercatat", "Transaksi Campuran"])]
    adj_df = df_f[df_f["KATEGORI_TRANSAKSI"].isin(["Selisih Saldo", "Penyesuaian Saldo"])]
    neg_df = df_f[df_f["SALDO"] < 0]
    mismatch_df = df_f[df_f["SELISIH_AUDIT"].abs() > 1]
    review_new_df = df_f[df_f["PERLU_REVIEW_AUTO"]]

    a1, a2, a3, a4 = st.columns(4)
    a1.metric("Status Khusus", f"{len(special_df)} baris", help="Transaksi campuran atau nominal belum tercatat.")
    a2.metric("Penyesuaian Saldo", f"{len(adj_df)} baris", format_rp(adj_df["ARUS_BERSIH"].sum()))
    a3.metric("Saldo Negatif & Selisih", f"{len(neg_df)} neg · {len(mismatch_df)} selisih")
    a4.metric("Perlu Ditinjau", f"{len(review_new_df)} baris")

    if not review_new_df.empty:
        st.warning(
            "Ada uraian baru yang perlu diperiksa kategorinya pada editor di bawah."
        )

    with st.expander("Koreksi & Konfirmasi Transaksi", expanded=not review_new_df.empty):
        show_only_audit = st.checkbox(
            "Tampilkan hanya baris perlu review / status khusus / belum dikonfirmasi",
            value=not review_new_df.empty,
        )
        if show_only_audit:
            edit_mask = (
                df_f["PERLU_REVIEW_AUTO"]
                | df_f["STATUS_TRANSAKSI"].isin(["Nominal Tidak Tercatat", "Transaksi Campuran"])
                | (df_f["STATUS_KONFIRMASI_OWNER"] == "Belum Dikonfirmasi")
            )
            edit_src = df_f[edit_mask].copy()
        else:
            edit_src = df_f.copy()

        if edit_src.empty:
            st.success("Semua transaksi pada filter saat ini sudah bersih & terkonfirmasi.")
        else:
            edit_cols = ["TANGGAL_STR", "URAIAN", "PEMASUKAN", "PENGELUARAN", "KATEGORI_TRANSAKSI", "LOKASI_PENJUALAN", "STATUS_KONFIRMASI_OWNER"]
            kat_choices = sorted(set(MAPPING_KATEGORI.values()) | set(df["KATEGORI_TRANSAKSI"].dropna().unique()) | {"Perlu Review Kategori"})
            lok_choices = sorted(set(MAPPING_LOKASI.values()) | set(df["LOKASI_PENJUALAN"].dropna().unique()) | {"Bukan Transaksi Penjualan"})
            conf_choices = sorted(set(df["STATUS_KONFIRMASI_OWNER"].dropna().unique()) | {"Belum Dikonfirmasi", "Sudah Dikonfirmasi Owner", "Perlu Dicek Ulang"})

            edited_df = st.data_editor(
                edit_src[edit_cols],
                use_container_width=True,
                disabled=["TANGGAL_STR", "URAIAN", "PEMASUKAN", "PENGELUARAN"],
                column_config={
                    "TANGGAL_STR": st.column_config.TextColumn("Tanggal"),
                    "URAIAN": st.column_config.TextColumn("Uraian"),
                    "PEMASUKAN": st.column_config.NumberColumn("Pemasukan"),
                    "PENGELUARAN": st.column_config.NumberColumn("Pengeluaran"),
                    "KATEGORI_TRANSAKSI": st.column_config.SelectboxColumn("Kategori Transaksi", options=kat_choices, required=True),
                    "LOKASI_PENJUALAN": st.column_config.SelectboxColumn("Lokasi Penjualan", options=lok_choices, required=True),
                    "STATUS_KONFIRMASI_OWNER": st.column_config.SelectboxColumn("Status Konfirmasi Owner", options=conf_choices, required=True),
                },
                key="audit_editor",
            )
            if st.button("Simpan Koreksi", type="primary"):
                cur_overrides = st.session_state.get("edited_overrides", {}).copy()
                for idx_row in edited_df.index:
                    cur_overrides[idx_row] = {
                        "KATEGORI_TRANSAKSI": edited_df.at[idx_row, "KATEGORI_TRANSAKSI"],
                        "LOKASI_PENJUALAN": edited_df.at[idx_row, "LOKASI_PENJUALAN"],
                        "STATUS_KONFIRMASI_OWNER": edited_df.at[idx_row, "STATUS_KONFIRMASI_OWNER"],
                    }
                st.session_state["edited_overrides"] = cur_overrides
                st.success("Perubahan disimpan! KPI dan file ekspor telah diperbarui.")
                st.rerun()

    c_a1, c_a2 = st.columns(2)
    with c_a1:
        st.markdown("#### Transaksi Berstatus Khusus")
        if special_df.empty:
            st.success("Tidak ada transaksi campuran atau nominal kosong.")
        else:
            disp_spec = special_df[["TANGGAL_DT", "URAIAN", "STATUS_TRANSAKSI", "STATUS_KONFIRMASI_OWNER", "PEMASUKAN", "PENGELUARAN", "SALDO"]].copy()
            disp_spec["TANGGAL_DT"] = disp_spec["TANGGAL_DT"].apply(format_tgl_display)
            for col in ("PEMASUKAN", "PENGELUARAN", "SALDO"):
                disp_spec[col] = disp_spec[col].apply(lambda v: "-" if pd.isna(v) else format_rp(v))
            disp_spec.columns = ["Tanggal", "Uraian", "Status", "Konfirmasi Owner", "Pemasukan", "Pengeluaran", "Saldo"]
            st.dataframe(disp_spec, use_container_width=True, hide_index=True)

    with c_a2:
        st.markdown("#### Baris Saldo Negatif")
        if neg_df.empty:
            st.success("Tidak ada saldo berjalan negatif.")
        else:
            disp_neg = neg_df[["TANGGAL_DT", "URAIAN", "KATEGORI_TRANSAKSI", "PENGELUARAN_ANALISIS", "SALDO"]].copy()
            disp_neg["TANGGAL_DT"] = disp_neg["TANGGAL_DT"].apply(format_tgl_display)
            for col in ("PENGELUARAN_ANALISIS", "SALDO"):
                disp_neg[col] = disp_neg[col].apply(format_rp)
            disp_neg.columns = ["Tanggal", "Uraian", "Kategori", "Pengeluaran", "Saldo"]
            st.dataframe(disp_neg, use_container_width=True, hide_index=True)

    st.markdown("#### Riwayat Selisih & Penyesuaian Saldo")
    if adj_df.empty:
        st.success("Tidak ada catatan selisih/penyesuaian saldo.")
    else:
        disp_adj = adj_df[["TANGGAL_DT", "URAIAN", "KATEGORI_TRANSAKSI", "PEMASUKAN_ANALISIS", "PENGELUARAN_ANALISIS", "SALDO"]].copy()
        disp_adj["TANGGAL_DT"] = disp_adj["TANGGAL_DT"].apply(format_tgl_display)
        for col in ("PEMASUKAN_ANALISIS", "PENGELUARAN_ANALISIS", "SALDO"):
            disp_adj[col] = disp_adj[col].apply(format_rp)
        disp_adj.columns = ["Tanggal", "Uraian", "Kategori", "Pemasukan", "Pengeluaran", "Saldo"]
        st.dataframe(disp_adj, use_container_width=True, hide_index=True)

# --- TAB 5: BUKU KAS & EKSPOR DATASET FINAL ---
with tab5:
    col_search, col_kat, col_sort = st.columns([2, 1, 1])
    with col_search:
        q = st.text_input(
            "Cari uraian transaksi",
            placeholder="Cari uraian (mis. KERKOF, QRIS, MODAL, EMAS...)",
        )
    with col_kat:
        kat_opts = ["Semua Kategori"] + sorted(
            df_f["KATEGORI_TRANSAKSI"].dropna().astype(str).unique().tolist()
        )
        ledger_kat = st.selectbox("Filter Kategori", kat_opts, key="ledger_kat_filter")
    with col_sort:
        ledger_sort = st.selectbox(
            "Urutkan",
            ["Terbaru", "Terlama", "Pemasukan Terbesar", "Pengeluaran Terbesar"],
            key="ledger_sort_by",
        )

    ledger = df_f.copy()
    if q:
        ledger = ledger[ledger["URAIAN"].str.upper().str.contains(q.upper(), na=False)]
    if ledger_kat != "Semua Kategori":
        ledger = ledger[ledger["KATEGORI_TRANSAKSI"] == ledger_kat]

    if ledger_sort == "Terlama":
        ledger_disp = ledger.sort_values("TANGGAL_DT", ascending=True, na_position="last").copy()
    elif ledger_sort == "Pemasukan Terbesar":
        ledger_disp = ledger.sort_values("PEMASUKAN_ANALISIS", ascending=False, na_position="last").copy()
    elif ledger_sort == "Pengeluaran Terbesar":
        ledger_disp = ledger.sort_values("PENGELUARAN_ANALISIS", ascending=False, na_position="last").copy()
    else:
        ledger_disp = ledger.sort_values("TANGGAL_DT", ascending=False, na_position="last").copy()
    ledger_table = pd.DataFrame({
        "Tanggal": ledger_disp["TANGGAL_DT"].apply(format_tgl_display),
        "Uraian": ledger_disp["URAIAN"],
        "Kategori": ledger_disp["KATEGORI_TRANSAKSI"],
        "Lokasi": ledger_disp["LOKASI_PENJUALAN"],
        "Status": ledger_disp["STATUS_TRANSAKSI"],
        "Pemasukan": ledger_disp["PEMASUKAN"].apply(lambda v: "-" if pd.isna(v) else format_rp(v)),
        "Pengeluaran": ledger_disp["PENGELUARAN"].apply(lambda v: "-" if pd.isna(v) else format_rp(v)),
        "Saldo": ledger_disp["SALDO"].apply(format_rp),
        "Konfirmasi Owner": ledger_disp["STATUS_KONFIRMASI_OWNER"],
    })
    st.dataframe(ledger_table, use_container_width=True, hide_index=True)

    col_dl1, col_dl2 = st.columns(2)
    with col_dl1:
        st.download_button(
            "Unduh CSV",
            data=ledger[FINAL_SCHEMA_COLS].to_csv(index=False).encode("utf-8"),
            file_name="dataset_final_kiyaku_updated.csv",
            mime="text/csv",
            use_container_width=True,
        )
    with col_dl2:
        if importlib.util.find_spec("openpyxl") is not None:
            buf = io.BytesIO()
            with pd.ExcelWriter(buf, engine="openpyxl") as writer:
                ledger[FINAL_SCHEMA_COLS].to_excel(writer, index=False, sheet_name="Data Transaksi")
            st.download_button(
                "Unduh Excel (.xlsx)",
                data=buf.getvalue(),
                file_name="dataset_final_kiyaku_updated.xlsx",
                mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                use_container_width=True,
            )
        else:
            st.info("Paket `openpyxl` belum terpasang di environment ini untuk ekspor `.xlsx` (ekspor CSV tetap tersedia).")