-- ============================================================================
-- Migration: 004_outlet_responsibility.sql
-- Purpose  : Add outlet PIC/admin flag on user_outlets with max 1 PIC per outlet
-- Prereq   : 003_analytics_historical_tables.sql (or schema_migrations table)
-- Safety   : Idempotent; does NOT modify existing rows or invent PIC assignments
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.schema_migrations (
    filename VARCHAR(255) PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_outlets
    ADD COLUMN IF NOT EXISTS is_outlet_admin BOOLEAN NOT NULL DEFAULT FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS uq_user_outlets_one_admin_per_outlet
    ON public.user_outlets (outlet_id)
    WHERE is_outlet_admin = TRUE;

INSERT INTO public.schema_migrations (filename)
VALUES ('004_outlet_responsibility.sql')
ON CONFLICT (filename) DO NOTHING;

COMMIT;

-- ============================================================================
-- Validation Queries (Run manually after applying):
-- SELECT column_name, data_type, is_nullable, column_default
-- FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'user_outlets' AND column_name = 'is_outlet_admin';
--
-- SELECT indexname, indexdef FROM pg_indexes
-- WHERE schemaname = 'public' AND tablename = 'user_outlets' AND indexname = 'uq_user_outlets_one_admin_per_outlet';
-- ============================================================================
