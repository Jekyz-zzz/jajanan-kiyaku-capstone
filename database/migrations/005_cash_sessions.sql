-- ============================================================================
-- Migration: 005_cash_sessions.sql
-- Purpose  : Create public.cash_sessions per outlet with 1 OPEN session rule
-- Prereq   : public.outlets, public.users, public.schema_migrations
-- Safety   : Idempotent; additive table only
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.cash_sessions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    outlet_id BIGINT NOT NULL
        CONSTRAINT cash_sessions_outlet_id_fkey REFERENCES public.outlets(id) ON DELETE RESTRICT,
    opened_by BIGINT NOT NULL
        CONSTRAINT cash_sessions_opened_by_fkey REFERENCES public.users(id) ON DELETE RESTRICT,
    closed_by BIGINT
        CONSTRAINT cash_sessions_closed_by_fkey REFERENCES public.users(id) ON DELETE RESTRICT,
    opening_cash NUMERIC(15,2) NOT NULL
        CONSTRAINT cash_sessions_opening_cash_check CHECK (opening_cash >= 0),
    opening_qris NUMERIC(15,2) NOT NULL DEFAULT 0
        CONSTRAINT cash_sessions_opening_qris_check CHECK (opening_qris >= 0),
    system_cash NUMERIC(15,2),
    system_qris NUMERIC(15,2),
    actual_cash NUMERIC(15,2)
        CONSTRAINT cash_sessions_actual_cash_check CHECK (actual_cash IS NULL OR actual_cash >= 0),
    actual_qris NUMERIC(15,2)
        CONSTRAINT cash_sessions_actual_qris_check CHECK (actual_qris IS NULL OR actual_qris >= 0),
    cash_discrepancy NUMERIC(15,2),
    qris_discrepancy NUMERIC(15,2),
    opening_notes TEXT,
    closing_notes TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN'
        CONSTRAINT cash_sessions_status_check CHECK (status IN ('OPEN', 'CLOSED')),
    opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at TIMESTAMPTZ,
    CONSTRAINT cash_sessions_close_consistency CHECK (
        (status = 'OPEN' AND closed_at IS NULL AND closed_by IS NULL)
        OR (
            status = 'CLOSED'
            AND closed_at IS NOT NULL
            AND closed_by IS NOT NULL
            AND actual_cash IS NOT NULL
            AND actual_qris IS NOT NULL
        )
    ),
    CONSTRAINT uq_cash_sessions_id_outlet UNIQUE (id, outlet_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_cash_sessions_one_open_per_outlet
    ON public.cash_sessions (outlet_id)
    WHERE status = 'OPEN';

CREATE INDEX IF NOT EXISTS idx_cash_sessions_outlet_status
    ON public.cash_sessions (outlet_id, status, opened_at DESC);

INSERT INTO public.schema_migrations (filename)
VALUES ('005_cash_sessions.sql')
ON CONFLICT (filename) DO NOTHING;

COMMIT;

-- ============================================================================
-- Validation Queries (Run manually after applying):
-- SELECT table_name FROM information_schema.tables
-- WHERE table_schema = 'public' AND table_name = 'cash_sessions';
--
-- SELECT indexname FROM pg_indexes
-- WHERE schemaname = 'public' AND tablename = 'cash_sessions';
-- ============================================================================
