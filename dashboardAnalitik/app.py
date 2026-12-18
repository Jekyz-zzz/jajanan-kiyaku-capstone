<<<<<<< HEAD
import importlib.util
import io
import re
=======
"""Dashboard Analitik Keuangan Jajanan Kiyaku (Read-Only Gateway Mode)."""

from __future__ import annotations
from datetime import date
from decimal import Decimal
import html
>>>>>>> upstream/main
from pathlib import Path
from zoneinfo import ZoneInfo

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st
import gdown
import requests
import os
from forecast_kiyaku import HARI_INDONESIA, load_artifact, prediksi_n_hari, train_from_dataframe

<<<<<<< HEAD
BASE_DIR = Path(__file__).resolve().parent

DEFAULT_FILES = [
    BASE_DIR / "dataset_dummy_kiyaku.csv",
]

MODEL_PATH = BASE_DIR / "model_forecasting_kiyaku.joblib"
DEFAULT_GDRIVE_ID = "1E0bJ6wbbGmFmQadI5h64O4bVVpnnc9Jz"


def _get_gdrive_model_id() -> str:
    try:
        return st.secrets.get("GDRIVE_MODEL_ID", DEFAULT_GDRIVE_ID)
    except Exception:
        return DEFAULT_GDRIVE_ID
    

def download_gdrive_model(file_id, output_path):
    session = requests.Session()

    url = "https://drive.google.com/uc"

    response = session.get(
        url,
        params={
            "export": "download",
            "id": file_id
        },
        stream=True,
        timeout=120
    )

    token = None

    for key, value in response.cookies.items():
        if key.startswith("download_warning"):
            token = value
            break

    if token:
        response.close()
        response = session.get(
            url,
            params={
                "export": "download",
                "id": file_id,
                "confirm": token
            },
            stream=True,
            timeout=120
        )

    response.raise_for_status()

    content_type = response.headers.get("Content-Type", "")

    if "text/html" in content_type.lower():
        response.close()
        raise RuntimeError(
            "Google Drive mengirim halaman HTML, bukan file model."
        )

    temp_path = str(output_path) + ".tmp"

    try:
        with open(temp_path, "wb") as f:
            for chunk in response.iter_content(1024 * 1024):
                if chunk:
                    f.write(chunk)

        if os.path.getsize(temp_path) == 0:
            raise RuntimeError("File model kosong.")

        os.replace(temp_path, output_path)

    finally:
        response.close()

        if os.path.exists(temp_path):
            os.remove(temp_path)

    return str(output_path)

@st.cache_resource
def get_forecast_artifact():

    if not MODEL_PATH.exists():
        file_id = _get_gdrive_model_id()

        try:
            with st.spinner("Mengunduh model forecasting..."):
                download_gdrive_model(file_id, MODEL_PATH)

        except Exception as e:
            st.error(f"Gagal mengunduh model: {e}")
            return None

    try:
        return load_artifact(MODEL_PATH)
    except Exception as e:
        st.error(f"Gagal membaca model: {e}")
        return None
=======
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
>>>>>>> upstream/main

st.set_page_config(
    page_title="Dashboard Keuangan — Jajanan Kiyaku",
    page_icon="💵",
    layout="wide",
    initial_sidebar_state="expanded",
)

<<<<<<< HEAD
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


# SIDEBAR — UNGGAH DATASET (CSV / XLSX) & FILTER
with st.sidebar:
    st.title("🍡 Jajanan Kiyaku")
    st.caption("Dashboard Keuangan UMKM")
    st.divider()

    uploaded = st.file_uploader(
        "Unggah Dataset Final atau Catatan Baru (.csv / .xlsx)",
        type=["csv", "xlsx", "xls"],
        help="Mendukung file final 13 kolom (langsung dibaca) maupun catatan harian 4-5 kolom (otomatis dibersihkan).",
=======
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
>>>>>>> upstream/main
    )


<<<<<<< HEAD
    if uploaded is not None:
        try:
            df, mode_deteksi = load_from_bytes(uploaded.getvalue(), uploaded.name)
            sumber_label = uploaded.name
        except Exception as e:
            st.error(f"Gagal memproses file: {e}")
    else:
        local_file = next((p for p in DEFAULT_FILES if p.exists()), None)
        if local_file is not None:
            try:
                df, mode_deteksi = load_from_bytes(local_file.read_bytes(), local_file.name)
                sumber_label = f"{local_file.name} (file lokal)"
            except Exception as e:
                st.error(f"Gagal memuat {local_file.name}: {e}")

    if df is None:
        st.warning("Letakkan `dataset_final_kiyaku.csv` di folder aplikasi atau unggah file di atas.")
        st.stop()

    if "HARI_IDX" not in df.columns or "HARI_NAMA" not in df.columns:
        df = df.copy()
        df["HARI_IDX"] = df["TANGGAL_DT"].dt.dayofweek
        df["HARI_NAMA"] = df["HARI_IDX"].map(HARI_ID)

    dataset_sig = f"{sumber_label}|{len(df)}"
    if st.session_state.get("dataset_sig") != dataset_sig:
        st.session_state["dataset_sig"] = dataset_sig
        st.session_state["edited_overrides"] = {}
        for k in ("filter_bulan", "filter_tgl_awal", "filter_tgl_akhir", "filter_kat", "filter_lok", "filter_stat"):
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
=======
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
>>>>>>> upstream/main
        )

<<<<<<< HEAD
    st.success(f"Aktif: {sumber_label}")
    st.caption(f"Mode: {mode_deteksi}")

    # Unduh template pencatatan baru agar owner bisa input konsisten 
    template_df = pd.DataFrame([
        {"TANGGAL": "2026-10-17", "URAIAN": "PENJUALAN DI RUMAH", "PEMASUKAN": 250000, "PENGELUARAN": "", "SALDO": ""},
        {"TANGGAL": "2026-10-17", "URAIAN": "PENGELUARAN OPERASIONAL", "PEMASUKAN": "", "PENGELUARAN": 65000, "SALDO": ""},
    ])
    st.download_button(
        "📄 Unduh Template Input Baru (CSV)",
        data=template_df.to_csv(index=False).encode("utf-8"),
        file_name="template_catatan_harian_kiyaku.csv",
        mime="text/csv",
        use_container_width=True,
    )

    st.divider()
    col_f_hdr, col_f_rst = st.columns([3, 2])
    with col_f_hdr:
        st.subheader("Filter Analisis")

    valid_dates = df["TANGGAL_DT"].dropna()
    bulan_opts = sorted([b for b in df["BULAN"].dropna().unique().tolist() if b != "Saldo Awal"])
    kat_opts = sorted(df["KATEGORI_TRANSAKSI"].dropna().unique().tolist())
    lok_opts = sorted(df["LOKASI_PENJUALAN"].dropna().unique().tolist())
    stat_opts = sorted(df["STATUS_TRANSAKSI"].dropna().unique().tolist())

    with col_f_rst:
        if st.button("🔄 Reset", use_container_width=True, help="Kembalikan semua filter ke awal"):
            st.session_state["filter_bulan"] = []
            if not valid_dates.empty:
                st.session_state["filter_tgl_awal"] = valid_dates.min().date()
                st.session_state["filter_tgl_akhir"] = valid_dates.max().date()
            st.session_state["filter_kat"] = kat_opts
            st.session_state["filter_lok"] = lok_opts
            st.session_state["filter_stat"] = stat_opts
            st.rerun()

    if "filter_bulan" not in st.session_state:
        st.session_state["filter_bulan"] = []
    else:
        st.session_state["filter_bulan"] = [b for b in st.session_state["filter_bulan"] if b in bulan_opts]
    sel_bulan = st.multiselect(
        "Filter per Bulan",
        bulan_opts,
        key="filter_bulan",
        placeholder="Semua Bulan",
    )

    tgl_awal, tgl_akhir = None, None
    if not valid_dates.empty:
        min_d, max_d = valid_dates.min().date(), valid_dates.max().date()
        if "filter_tgl_awal" not in st.session_state:
            st.session_state["filter_tgl_awal"] = min_d
        if "filter_tgl_akhir" not in st.session_state:
            st.session_state["filter_tgl_akhir"] = max_d
        d_col1, d_col2 = st.columns(2)
        with d_col1:
            tgl_awal = st.date_input("Tanggal Awal", min_value=min_d, max_value=max_d, key="filter_tgl_awal")
        with d_col2:
            tgl_akhir = st.date_input("Tanggal Akhir", min_value=min_d, max_value=max_d, key="filter_tgl_akhir")

    if "filter_kat" not in st.session_state:
        st.session_state["filter_kat"] = kat_opts
    else:
        st.session_state["filter_kat"] = [x for x in st.session_state["filter_kat"] if x in kat_opts] or kat_opts
    sel_kat = st.multiselect("Kategori Transaksi", kat_opts, key="filter_kat")

    if "filter_lok" not in st.session_state:
        st.session_state["filter_lok"] = lok_opts
    else:
        st.session_state["filter_lok"] = [x for x in st.session_state["filter_lok"] if x in lok_opts] or lok_opts
    sel_lok = st.multiselect("Lokasi Penjualan", lok_opts, key="filter_lok")

    if "filter_stat" not in st.session_state:
        st.session_state["filter_stat"] = stat_opts
    else:
        st.session_state["filter_stat"] = [x for x in st.session_state["filter_stat"] if x in stat_opts] or stat_opts
    sel_stat = st.multiselect("Status Transaksi", stat_opts, key="filter_stat")

# Terapkan filter
df_f = df.copy()
is_saldo_awal = df_f["STATUS_TRANSAKSI"].eq("Saldo Awal")
date_mask = pd.Series(True, index=df_f.index)
if tgl_awal is not None and tgl_akhir is not None:
    d_start, d_end = min(tgl_awal, tgl_akhir), max(tgl_awal, tgl_akhir)
    start_dt, end_dt = pd.to_datetime(d_start), pd.to_datetime(d_end)
    date_mask &= (df_f["TANGGAL_DT"] >= start_dt) & (df_f["TANGGAL_DT"] <= end_dt)
if sel_bulan:
    date_mask &= df_f["BULAN"].isin(sel_bulan)
df_f = df_f[date_mask | is_saldo_awal]

df_f = df_f[
    df_f["KATEGORI_TRANSAKSI"].isin(sel_kat)
    & df_f["LOKASI_PENJUALAN"].isin(sel_lok)
    & df_f["STATUS_TRANSAKSI"].isin(sel_stat)
].copy()

# HEADER & 5 KPI UTAMA
st.title("📊 Dashboard Keuangan Jajanan Kiyaku")
st.caption(f"Sumber: {sumber_label} · {len(df_f)} baris transaksi aktif")

if "dummy" in sumber_label.lower():
    st.info("ℹ️ Saat ini dashboard menampilkan **Data Dummy (Simulasi)** untuk menjaga kerahasiaan data keuangan UMKM Kiyaku. Unggah file asli di sidebar untuk analisis real-time.")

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
    "Omzet Penjualan Valid",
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
    "Laba Usaha Murni",
    format_rp(laba_usaha),
    f"{margin_usaha:+.1f}%",
    help="Omzet penjualan dikurangi biaya operasional & bahan baku (di luar modal, tabungan, investasi, dan selisih saldo).",
)

st.divider()

# 5 TAB ANALISIS INTERAKTIF
tab1, tab2, tab3, tab4, tab5 , tab6= st.tabs([
    "📈 Ringkasan & Tren",
    "📍 Penjualan per Lokasi",
    "🧾 Pengeluaran per Kategori",
    "🔍 Audit & Kualitas Data",
    "📒 Buku Kas & Ekspor",
    "📈 Prediksi Omzet",
])

# --- TAB 1: RINGKASAN & TREN ---
with tab1:
    # Kotak Insight Otomatis & Ringkasan Saldo / Operasional
    ins_col, prof_col = st.columns([3, 2])
    with ins_col:
        insights = []
        if not sales_df.empty:
            top_loc = sales_df.groupby("LOKASI_PENJUALAN")["PEMASUKAN_ANALISIS"].sum().sort_values(ascending=False)
            top_loc_name = top_loc.index[0]
            top_loc_pct = (top_loc.iloc[0] / omzet_valid * 100) if omzet_valid > 0 else 0.0
            insights.append(f"📍 Lokasi terlaris: **{top_loc_name}** ({format_rp(top_loc.iloc[0])} · {top_loc_pct:.1f}% omzet)")
        out_only = df_f[df_f["FLAG_ADA_PENGELUARAN"]]
        if not out_only.empty:
            top_kat = out_only.groupby("KATEGORI_TRANSAKSI")["PENGELUARAN_ANALISIS"].sum().sort_values(ascending=False)
            top_kat_pct = (top_kat.iloc[0] / tot_out * 100) if tot_out > 0 else 0.0
            insights.append(f"🧾 Pengeluaran terbesar: **{top_kat.index[0]}** ({format_rp(top_kat.iloc[0])} · {top_kat_pct:.1f}%)")
        n_rev = int(df_f["PERLU_REVIEW_AUTO"].sum())
        n_neg = int((df_f["SALDO"] < 0).sum())
        if n_rev > 0 or n_neg > 0:
            insights.append(f"⚠️ Perhatian audit: **{n_rev}** uraian perlu review, **{n_neg}** baris saldo negatif (lihat Tab Audit).")
        if insights:
            st.info("**Insight Otomatis**\n\n" + "\n\n".join(insights))

    with prof_col:
        st.markdown("**Ringkasan Operasional & Saldo Kas**")
        p1, p2 = st.columns(2)
        p1.metric("Biaya Usaha Murni", format_rp(biaya_operasional), f"{(biaya_operasional / omzet_valid * 100):.1f}% dr omzet" if omzet_valid > 0 else "0.0%")
        p2.metric("Saldo Kas Terakhir", format_rp(saldo_akhir), f"Non-op: {format_rp(non_op_out)}")

    granularity = st.radio("Periode Grafik", ["Bulanan", "Harian"], horizontal=True)
    dated_f = df_f[df_f["TANGGAL_DT"].notna()].copy()

    if dated_f.empty:
        st.warning("Tidak ada data bertanggal pada filter ini.")
    else:
        gcol = "BULAN" if granularity == "Bulanan" else "TANGGAL_STR"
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

        c1, c2 = st.columns([3, 2])
        with c1:
            fig_cf = go.Figure()
            fig_cf.add_bar(x=agg[gcol], y=agg["PEMASUKAN"], name="Total Pemasukan", marker_color="#10b981")
            fig_cf.add_bar(x=agg[gcol], y=agg["PENGELUARAN"], name="Total Pengeluaran", marker_color="#ef4444")
            fig_cf.add_scatter(
                x=agg[gcol], y=agg["OMZET_PENJUALAN"], name="Omzet Penjualan Valid",
                mode="lines+markers", line=dict(color="#2563eb", width=2.5),
            )
            fig_cf.update_layout(
                title=f"Pemasukan, Pengeluaran & Omzet Penjualan ({granularity})",
                barmode="group",
                hovermode="x unified",
                yaxis_title="Rupiah (Rp)",
                legend=dict(orientation="h", yanchor="bottom", y=1.02),
            )
            st.plotly_chart(fig_cf, use_container_width=True)

        with c2:
            in_cat = (
                df_f[df_f["PEMASUKAN_ANALISIS"].fillna(0) > 0]
                .groupby("KATEGORI_TRANSAKSI", as_index=False)["PEMASUKAN_ANALISIS"]
                .sum()
                .sort_values("PEMASUKAN_ANALISIS", ascending=False)
            )
            fig_in = px.pie(
                in_cat, names="KATEGORI_TRANSAKSI", values="PEMASUKAN_ANALISIS",
                hole=0.45, title="Komposisi Sumber Pemasukan",
            )
            fig_in.update_traces(textposition="inside", textinfo="percent+label")
            st.plotly_chart(fig_in, use_container_width=True)

        fig_bal = px.area(
            dated_f, x="TANGGAL_DT", y="SALDO",
            title="Pergerakan Saldo Kas",
            labels={"TANGGAL_DT": "Tanggal", "SALDO": "Saldo (Rp)"},
        )
        fig_bal.add_hline(y=0, line_dash="dash", line_color="red")
        st.plotly_chart(fig_bal, use_container_width=True)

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
            text="Kontribusi_%", title="Total Omzet Penjualan Valid per Lokasi",
            labels={"Total_Penjualan": "Omzet (Rp)", "LOKASI_PENJUALAN": "Lokasi"},
            color="Total_Penjualan", color_continuous_scale="Teal",
        )
        fig_loc.update_traces(texttemplate="%{text}%", textposition="outside")
        fig_loc.update_layout(yaxis=dict(autorange="reversed"), coloraxis_showscale=False)
        st.plotly_chart(fig_loc, use_container_width=True)

        # Grafik Frekuensi Transaksi & Rata-Rata Omzet per Tempat (Horizontal Bar)
        lf1, lf2 = st.columns(2)
        with lf1:
            loc_freq = loc_sum.sort_values("Jumlah_Transaksi", ascending=False)
            fig_freq = px.bar(
                loc_freq, x="Jumlah_Transaksi", y="LOKASI_PENJUALAN", orientation="h",
                text="Jumlah_Transaksi", title="Frekuensi Transaksi per Tempat",
                labels={"Jumlah_Transaksi": "Jumlah Transaksi", "LOKASI_PENJUALAN": "Lokasi"},
                color="Jumlah_Transaksi", color_continuous_scale="Mint",
            )
            fig_freq.update_traces(texttemplate="%{text} trx", textposition="outside")
            fig_freq.update_layout(yaxis=dict(autorange="reversed"), coloraxis_showscale=False)
            st.plotly_chart(fig_freq, use_container_width=True)

        with lf2:
            loc_avg = loc_sum.sort_values("Rata_Rata", ascending=False)
            fig_avg = px.bar(
                loc_avg, x="Rata_Rata", y="LOKASI_PENJUALAN", orientation="h",
                text=loc_avg["Rata_Rata"].apply(format_rp),
                title="Rata-Rata Omzet per Tempat",
                labels={"Rata_Rata": "Rata-Rata Omzet (Rp)", "LOKASI_PENJUALAN": "Lokasi"},
                color="Rata_Rata", color_continuous_scale="Purp",
            )
            fig_avg.update_traces(textposition="outside")
            fig_avg.update_layout(yaxis=dict(autorange="reversed"), coloraxis_showscale=False)
            st.plotly_chart(fig_avg, use_container_width=True)

        # Tabel Performa Lokasi Jualan lengkap dengan Persenan Kontribusi
        st.markdown("#### Tabel Performa Lokasi Jualan")
        disp_loc = loc_sum[[
            "LOKASI_PENJUALAN", "Total_Penjualan", "Kontribusi_%",
            "Jumlah_Transaksi", "Rata_Rata", "Tertinggi", "Terendah",
        ]].copy()
        disp_loc.columns = [
            "Lokasi Jualan", "Total Omzet", "Kontribusi (%)",
            "Frekuensi (Trx)", "Rata-Rata Omzet", "Omzet Tertinggi", "Omzet Terendah",
        ]
        disp_loc["Kontribusi (%)"] = disp_loc["Kontribusi (%)"].map(lambda v: f"{v:.1f}%")
        for col in ("Total Omzet", "Rata-Rata Omzet", "Omzet Tertinggi", "Omzet Terendah"):
            disp_loc[col] = disp_loc[col].apply(format_rp)
        st.dataframe(disp_loc, use_container_width=True, hide_index=True)

        # Pivot Bulanan x Lokasi
        piv_loc = sales_df.pivot_table(
            index="LOKASI_PENJUALAN", columns="BULAN", values="PEMASUKAN_ANALISIS",
            aggfunc="sum", fill_value=0.0,
        )
        piv_loc["Total"] = piv_loc.sum(axis=1)
        piv_loc_disp = piv_loc.sort_values("Total", ascending=False).map(format_rp)
        piv_loc_disp.index.name = "Lokasi Penjualan"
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
                    color="Rata_Rata_Omzet", color_continuous_scale="Blues",
                )
                fig_day.update_traces(texttemplate="%{text} trx", textposition="outside")
                fig_day.update_layout(coloraxis_showscale=False)
                st.plotly_chart(fig_day, use_container_width=True)
            with d2:
                disp_day = day_sum[["HARI_NAMA", "Jumlah_Transaksi", "Rata_Rata_Omzet", "Total_Omzet"]].copy()
                disp_day.columns = ["Hari", "Transaksi", "Rata-Rata", "Total Omzet"]
                disp_day["Rata-Rata"] = disp_day["Rata-Rata"].apply(format_rp)
                disp_day["Total Omzet"] = disp_day["Total Omzet"].apply(format_rp)
                st.dataframe(disp_day, use_container_width=True, hide_index=True)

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
                color="Total_Pengeluaran", color_continuous_scale="Reds",
            )
            fig_out.update_traces(texttemplate="%{text}%", textposition="outside")
            fig_out.update_layout(yaxis=dict(autorange="reversed"), coloraxis_showscale=False, height=500)
            st.plotly_chart(fig_out, use_container_width=True)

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
                text="Porsi_%", title="Top 10 Pengeluaran Terbesar (Berdasarkan Uraian)",
                labels={"Total_Pengeluaran": "Total Pengeluaran (Rp)", "URAIAN": "Uraian Pengeluaran"},
                hover_data={"Frekuensi": True},
                color="Total_Pengeluaran", color_continuous_scale="OrRd",
            )
            fig_top_out.update_traces(texttemplate="%{text}%", textposition="outside")
            fig_top_out.update_layout(yaxis=dict(autorange="reversed"), coloraxis_showscale=False, height=500)
            st.plotly_chart(fig_top_out, use_container_width=True)

        piv_out = out_df.pivot_table(
            index="KATEGORI_TRANSAKSI", columns="BULAN", values="PENGELUARAN_ANALISIS",
            aggfunc="sum", fill_value=0.0,
        )
        piv_out["Total"] = piv_out.sum(axis=1)
        piv_out_disp = piv_out.sort_values("Total", ascending=False).map(format_rp)
        piv_out_disp.index.name = "Kategori Transaksi"
        st.markdown("#### Matriks Pengeluaran Bulanan per Kategori")
        st.dataframe(piv_out_disp, use_container_width=True)

# --- TAB 4: AUDIT & KUALITAS DATA ---
with tab4:
    st.subheader("Audit Status Transaksi, Selisih Saldo & Review Input Baru")

    special_df = df_f[df_f["STATUS_TRANSAKSI"].isin(["Nominal Tidak Tercatat", "Transaksi Campuran"])]
    adj_df = df_f[df_f["KATEGORI_TRANSAKSI"].isin(["Selisih Saldo", "Penyesuaian Saldo"])]
    neg_df = df_f[df_f["SALDO"] < 0]
    mismatch_df = df_f[df_f["SELISIH_AUDIT"].abs() > 1]
    review_new_df = df_f[df_f["PERLU_REVIEW_AUTO"]]

    a1, a2, a3, a4 = st.columns(4)
    a1.metric("Status Khusus (Campuran/Kosong)", f"{len(special_df)} baris")
    a2.metric("Selisih & Penyesuaian Saldo", f"{len(adj_df)} baris", format_rp(adj_df["ARUS_BERSIH"].sum()))
    a3.metric("Saldo Negatif / Selisih Rumus", f"{len(neg_df)} neg · {len(mismatch_df)} selisih")
    a4.metric("Uraian Baru Perlu Review", f"{len(review_new_df)} baris")

    if not review_new_df.empty:
        st.warning(
            "Ditemukan uraian baru yang belum ada di kamus mapping Colab. "
            "Periksa dan koreksi kategori di tabel editor di bawah ini:"
        )

    with st.expander("✏️ Koreksi & Konfirmasi Transaksi (Simpan untuk Perbarui KPI & Ekspor)", expanded=not review_new_df.empty):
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
=======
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
>>>>>>> upstream/main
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
<<<<<<< HEAD
            if st.button("💾 Simpan Perubahan Koreksi", type="primary"):
                cur_overrides = st.session_state.get("edited_overrides", {}).copy()
                for idx_row in edited_df.index:
                    cur_overrides[idx_row] = {
                        "KATEGORI_TRANSAKSI": edited_df.at[idx_row, "KATEGORI_TRANSAKSI"],
                        "LOKASI_PENJUALAN": edited_df.at[idx_row, "LOKASI_PENJUALAN"],
                        "STATUS_KONFIRMASI_OWNER": edited_df.at[idx_row, "STATUS_KONFIRMASI_OWNER"],
=======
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
>>>>>>> upstream/main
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
<<<<<<< HEAD
            st.dataframe(
                special_df[["TANGGAL_STR", "URAIAN", "STATUS_TRANSAKSI", "STATUS_KONFIRMASI_OWNER", "PEMASUKAN", "PENGELUARAN", "SALDO"]].rename(columns=TABLE_HEADER_MAP),
                use_container_width=True,
                hide_index=True,
            )
=======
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
>>>>>>> upstream/main

    with tab_products:
        prod_items = products.get("items", [])
        if not prod_items:
            if is_preview:
                st.info("Rincian per produk tidak tersedia pada dataset agregat Preview.")
            else:
                st.info("Belum ada penjualan produk pada rentang tanggal yang dipilih.")
        else:
<<<<<<< HEAD
            st.dataframe(
                neg_df[["TANGGAL_STR", "URAIAN", "KATEGORI_TRANSAKSI", "PENGELUARAN_ANALISIS", "SALDO"]].rename(columns=TABLE_HEADER_MAP),
                use_container_width=True,
                hide_index=True,
            )

    st.markdown("#### Riwayat Selisih & Penyesuaian Saldo")
    if adj_df.empty:
        st.success("Tidak ada catatan selisih/penyesuaian saldo.")
    else:
        st.dataframe(
            adj_df[["TANGGAL_STR", "URAIAN", "KATEGORI_TRANSAKSI", "PEMASUKAN_ANALISIS", "PENGELUARAN_ANALISIS", "SALDO"]].rename(columns=TABLE_HEADER_MAP),
            use_container_width=True,
            hide_index=True,
        )

# --- TAB 5: BUKU KAS & EKSPOR DATASET FINAL ---
with tab5:
    q = st.text_input("🔎 Cari uraian transaksi", placeholder="Contoh: KERKOF, QRIS, MODAL, EMAS...")
    ledger = df_f.copy()
    if q:
        ledger = ledger[ledger["URAIAN"].str.upper().str.contains(q.upper(), na=False)]

    st.dataframe(
        ledger[FINAL_SCHEMA_COLS].rename(columns=TABLE_HEADER_MAP),
        use_container_width=True,
        hide_index=True,
    )

    col_dl1, col_dl2 = st.columns(2)
    with col_dl1:
        st.download_button(
            "⬇️ Unduh Dataset Final Terproses (CSV — 13 Kolom)",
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
                "⬇️ Unduh Dataset Final Terproses (Excel .xlsx)",
                data=buf.getvalue(),
                file_name="dataset_final_kiyaku_updated.xlsx",
                mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
=======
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
>>>>>>> upstream/main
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
<<<<<<< HEAD
            st.info("Paket `openpyxl` belum terpasang di environment ini untuk ekspor `.xlsx` (ekspor CSV tetap tersedia).")
            
# --- TAB 6: PREDIKSI OMZET ---
with tab6:
    st.subheader("🔮📈 Peramalan Omzet Harian (Time Series Forecasting)")
    st.caption(
        "Simulasi estimasi omzet harian menggunakan model final SARIMAX "
        "dengan variabel eksogen akhir pekan dan rencana lokasi jualan."
    )

    artifact = get_forecast_artifact()

    # Deteksi otomatis apakah dataset aktif memiliki tanggal lebih baru daripada model .joblib
    tgl_max_data = pd.to_datetime(df["TANGGAL"], errors="coerce").max()
    tgl_max_model = pd.to_datetime(artifact["tanggal_terakhir_training"]) if artifact else None

    if artifact is None or (pd.notna(tgl_max_data) and tgl_max_data > tgl_max_model):
        st.warning(
            f"Terdeteksi catatan transaksi baru hingga **{tgl_max_data.strftime('%d %b %Y')}** "
            f"(model saat ini baru mempelajari data s.d. "
            f"**{tgl_max_model.strftime('%d %b %Y') if tgl_max_model else 'belum ada'}**)."
        )

    col_retrain1, col_retrain2 = st.columns([1.4, 2.6])
    with col_retrain1:
        if st.button("🔄 Latih Ulang Model dengan Data Terbaru", use_container_width=True):
            with st.spinner("Melatih ulang SARIMAX, Ridge, dan Random Forest..."):
                train_from_dataframe(df, save_path=MODEL_PATH)
                get_forecast_artifact.clear()
                st.rerun()
    with col_retrain2:
        st.caption(
            "Klik tombol di samping setiap kali Anda menambahkan transaksi bulan baru "
            "agar tanggal awal ramalan dan riwayat 7 hari terakhir ikut diperbarui."
        )

    if artifact is None:
        st.error(
            f"File model `{MODEL_PATH.name}` belum ditemukan. "
            "Klik tombol **Latih Ulang Model dengan Data Terbaru** di atas untuk membuatnya otomatis."
        )
    else:
        tgl_terakhir = pd.to_datetime(artifact["tanggal_terakhir_training"])
        st.info(
            f"**Model Aktif:** `{artifact['model_final_nama']}` | "
            f"**Data Latih Terakhir:** {tgl_terakhir.strftime('%d %b %Y')} | "
            f"Prediksi dimulai dari **{(tgl_terakhir + pd.Timedelta(days=1)).strftime('%d %b %Y')}**."
        )

        # --- Pengaturan Simulasi Interaktif ---
        col_set1, col_set2 = st.columns([1, 2])
        with col_set1:
            n_hari = st.slider(
                "Horizon Ramalan (Hari ke Depan)",
                min_value=1,
                max_value=14,
                value=7,
                help="Jumlah hari ke depan yang akan diramal secara rekursif.",
            )
            tampilkan_pembanding = st.checkbox(
                "Tampilkan pembanding model ML (Ridge & Random Forest)",
                value=True,
            )

        # Buat daftar tanggal masa depan untuk pengaturan rencana lokasi
        future_dates = pd.date_range(tgl_terakhir + pd.Timedelta(days=1), periods=n_hari, freq="D")
        opsi_tanggal = {
            dt.strftime("%Y-%m-%d"): f"{dt.strftime('%d %b %Y')} ({HARI_INDONESIA[dt.dayofweek]})"
            for dt in future_dates
        }

        with col_set2:
            tgl_kerkof = st.multiselect(
                "Pilih Tanggal Rencana Buka Lapak di Kerkof",
                options=list(opsi_tanggal.keys()),
                format_func=lambda x: opsi_tanggal[x],
                help="Tanggal yang tidak dipilih otomatis diasumsikan berjualan reguler di Rumah.",
            )
            tgl_event = st.multiselect(
                "Pilih Tanggal Rencana Ikut Bazar / Event",
                options=list(opsi_tanggal.keys()),
                format_func=lambda x: opsi_tanggal[x],
            )

        # Susun dictionary jadwal_khusus untuk dikirim ke prediksi_n_hari()
        jadwal_khusus = {}
        for tgl_str in opsi_tanggal:
            is_k = 1 if tgl_str in tgl_kerkof else 0
            is_e = 1 if tgl_str in tgl_event else 0
            if is_k or is_e:
                jadwal_khusus[tgl_str] = {"is_kerkof": is_k, "is_event": is_e}

        # Jalankan fungsi prediksi dari forecast_kiyaku.py
        df_pred = prediksi_n_hari(
            artifact=artifact,
            n_hari=n_hari,
            jadwal_khusus=jadwal_khusus,
        )

        def label_lokasi(row):
            if row["is_kerkof"] == 1 and row["is_event"] == 1:
                return "Kerkof + Event"
            if row["is_kerkof"] == 1:
                return "Kerkof"
            if row["is_event"] == 1:
                return "Bazar / Event"
            return "Rumah (Reguler)"

        df_pred["RENCANA_LOKASI"] = df_pred.apply(label_lokasi, axis=1)

        # --- Kartu Metrik Ringkasan ---
        total_est = df_pred["PREDIKSI_SARIMAX_FINAL"].sum()
        rata_est = df_pred["PREDIKSI_SARIMAX_FINAL"].mean()
        idx_max = df_pred["PREDIKSI_SARIMAX_FINAL"].idxmax()
        hari_puncak = df_pred.loc[idx_max]

        m1, m2, m3 = st.columns(3)
        m1.metric(f"Total Estimasi Omzet ({n_hari} Hari)", f"Rp {total_est:,.0f}")
        m2.metric("Rata-rata Estimasi Harian", f"Rp {rata_est:,.0f}")
        m3.metric(
            "Puncak Prediksi Tertinggi",
            f"Rp {hari_puncak['PREDIKSI_SARIMAX_FINAL']:,.0f}",
            f"{hari_puncak['HARI']}, {hari_puncak['TANGGAL'].strftime('%d %b')} ({hari_puncak['RENCANA_LOKASI']})",
        )

        # --- Grafik Proyeksi Omzet ---
        fig = go.Figure()
        fig.add_trace(go.Scatter(
            x=df_pred["TANGGAL"],
            y=df_pred["PREDIKSI_SARIMAX_FINAL"],
            mode="lines+markers",
            name="SARIMAX (Model Final)",
            line=dict(color="#10b981", width=3),
            marker=dict(size=8),
        ))

        if tampilkan_pembanding:
            fig.add_trace(go.Scatter(
                x=df_pred["TANGGAL"],
                y=df_pred["PREDIKSI_RIDGE_REKURSIF"],
                mode="lines+markers",
                name="Ridge Regression (Rekursif)",
                line=dict(color="#2563eb", width=2, dash="dash"),
            ))
            fig.add_trace(go.Scatter(
                x=df_pred["TANGGAL"],
                y=df_pred["PREDIKSI_RF_REKURSIF"],
                mode="lines+markers",
                name="Random Forest (Rekursif)",
                line=dict(color="#f59e0b", width=2, dash="dot"),
            ))

        fig.update_layout(
            title=f"Proyeksi Omzet Harian {n_hari} Hari ke Depan",
            xaxis_title="Tanggal",
            yaxis_title="Estimasi Omzet (Rp)",
            hovermode="x unified",
            height=400,
        )
        st.plotly_chart(fig, use_container_width=True)

        # --- Tabel Rincian Jadwal & Unduh CSV ---
        st.markdown("#### Rincian Proyeksi Harian")
        kolom_tampil = ["TANGGAL", "HARI", "RENCANA_LOKASI", "PREDIKSI_SARIMAX_FINAL"]
        if tampilkan_pembanding:
            kolom_tampil += ["PREDIKSI_RIDGE_REKURSIF", "PREDIKSI_RF_REKURSIF"]

        df_tampil = df_pred[kolom_tampil].copy()
        df_tampil["TANGGAL"] = df_tampil["TANGGAL"].dt.strftime("%Y-%m-%d")

        format_rupiah = {
            "PREDIKSI_SARIMAX_FINAL": "Rp {:,.0f}",
            "PREDIKSI_RIDGE_REKURSIF": "Rp {:,.0f}",
            "PREDIKSI_RF_REKURSIF": "Rp {:,.0f}",
        }
        st.dataframe(
            df_tampil.style.format(format_rupiah, na_rep="-"),
            use_container_width=True,
            hide_index=True,
        )

        csv_pred = df_tampil.to_csv(index=False).encode("utf-8")
        st.download_button(
            label="📥 Unduh Hasil Prediksi (.csv)",
            data=csv_pred,
            file_name=f"prediksi_omzet_kiyaku_{n_hari}_hari.csv",
            mime="text/csv",
        )

        # --- Transparansi Evaluasi & Keterbatasan Model (Rubrik Kriteria 4) ---
        with st.expander("ℹ️ Informasi Evaluasi Data Uji & Keterbatasan Model"):
            st.markdown(
                "- **Basis Pemilihan Model:** Pada pengujian rekursif 23 hari (24 Sep – 16 Okt 2026), "
                "`SARIMAX (1,0,1)(1,0,1,7)` memperoleh **MAE Rp 110.235**, melampaui baseline "
                "Seasonal Naive (**Rp 111.196**) dan model pembanding lainnya.\n"
                "- **Catatan Keterbatasan:** Nilai $R^2$ pada periode uji masih negatif (-0,119) "
                "dengan sMAPE 98,23% karena panjang data historis baru mencakup 113 hari (~4 bulan), "
                "adanya 21,2% hari libur tidak terjadwal (Rp 0), serta ketiadaan variabel cuaca dan stok. "
                "Gunakan angka prediksi sebagai estimasi indikatif perencanaan stok."
            )
            if "tabel_evaluasi_test" in artifact and artifact["tabel_evaluasi_test"]:
                df_eval = pd.DataFrame(artifact["tabel_evaluasi_test"])
                st.dataframe(df_eval, use_container_width=True, hide_index=True)
=======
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
>>>>>>> upstream/main
