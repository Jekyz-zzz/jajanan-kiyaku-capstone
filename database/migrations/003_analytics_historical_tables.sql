-- ============================================================================
-- Migration: 003_analytics_historical_tables.sql
-- Purpose  : Staging & historical ledger tables for Kiyaku Analytics CSV import
-- Safety   : Idempotent; does NOT alter any operational POS tables or 001/002
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.schema_migrations (
    filename VARCHAR(255) PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.analytics_csv_staging (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    batch_id UUID NOT NULL,
    source_filename VARCHAR(255) NOT NULL,
    source_row_no INTEGER NOT NULL CHECK (source_row_no >= 1),
    content_hash CHAR(64) NOT NULL,
    occurrence_seq INTEGER NOT NULL CHECK (occurrence_seq >= 1),
    row_fingerprint CHAR(64) NOT NULL,
    raw_tanggal TEXT,
    raw_uraian TEXT,
    raw_pemasukan TEXT,
    raw_pengeluaran TEXT,
    raw_saldo TEXT,
    raw_pemasukan_analisis TEXT,
    raw_pengeluaran_analisis TEXT,
    raw_status_transaksi TEXT,
    raw_kategori_transaksi TEXT,
    raw_lokasi_penjualan TEXT,
    raw_status_konfirmasi_owner TEXT,
    raw_flag_pendapatan_penjualan TEXT,
    raw_flag_ada_pengeluaran TEXT,
    validation_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CONSTRAINT chk_analytics_staging_status CHECK (validation_status IN ('PENDING', 'VALID', 'SKIPPED', 'FAILED')),
    validation_error TEXT,
    imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_staging_batch
    ON public.analytics_csv_staging (batch_id, source_row_no);

CREATE TABLE IF NOT EXISTS public.analytics_financial_entries (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    row_fingerprint CHAR(64) NOT NULL UNIQUE,
    content_hash CHAR(64) NOT NULL,
    occurrence_seq INTEGER NOT NULL CHECK (occurrence_seq >= 1),
    source_row_no INTEGER NOT NULL CHECK (source_row_no >= 1),
    entry_date DATE,
    description TEXT NOT NULL,
    cash_in_raw NUMERIC(15,2),
    cash_out_raw NUMERIC(15,2),
    recorded_balance NUMERIC(15,2) NOT NULL,
    cash_in_analysis NUMERIC(15,2),
    cash_out_analysis NUMERIC(15,2),
    transaction_status VARCHAR(40) NOT NULL,
    category_name VARCHAR(100) NOT NULL,
    sales_location VARCHAR(100) NOT NULL,
    outlet_id BIGINT REFERENCES public.outlets(id) ON UPDATE CASCADE ON DELETE SET NULL,
    owner_confirmation_status VARCHAR(50) NOT NULL,
    is_sales_revenue BOOLEAN NOT NULL,
    has_expense BOOLEAN NOT NULL,
    batch_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_analytics_entry_date_status CHECK (
        entry_date IS NOT NULL OR transaction_status = 'Saldo Awal'
    ),
    CONSTRAINT chk_analytics_cash_in_nonneg CHECK (cash_in_raw IS NULL OR cash_in_raw >= 0),
    CONSTRAINT chk_analytics_cash_out_nonneg CHECK (cash_out_raw IS NULL OR cash_out_raw >= 0),
    CONSTRAINT chk_analytics_in_analysis_nonneg CHECK (cash_in_analysis IS NULL OR cash_in_analysis >= 0),
    CONSTRAINT chk_analytics_out_analysis_nonneg CHECK (cash_out_analysis IS NULL OR cash_out_analysis >= 0)
);

CREATE INDEX IF NOT EXISTS idx_analytics_entries_date
    ON public.analytics_financial_entries (entry_date);

CREATE INDEX IF NOT EXISTS idx_analytics_entries_category
    ON public.analytics_financial_entries (category_name);

CREATE INDEX IF NOT EXISTS idx_analytics_entries_location
    ON public.analytics_financial_entries (sales_location);

CREATE INDEX IF NOT EXISTS idx_analytics_entries_status
    ON public.analytics_financial_entries (transaction_status);

INSERT INTO public.schema_migrations (filename)
VALUES ('003_analytics_historical_tables.sql')
ON CONFLICT (filename) DO NOTHING;

COMMIT;
