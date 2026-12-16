-- ============================================================================
-- Migration: 010_log_parse_pesanan.sql
-- Purpose  : Log every order-text parse (AI "baca pesanan") with the raw AI
--            result and the cashier-corrected final draft, linked to the
--            resulting nota (public.transactions, normally status DRAFT).
-- Prereq   : public.users, public.transactions, public.schema_migrations
-- Safety   : Idempotent; additive table only
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.log_parse_pesanan (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nota_id BIGINT
        CONSTRAINT log_parse_pesanan_nota_id_fkey REFERENCES public.transactions(id) ON DELETE SET NULL,
    pengguna_id BIGINT NOT NULL
        CONSTRAINT log_parse_pesanan_pengguna_id_fkey REFERENCES public.users(id) ON DELETE RESTRICT,
    teks_asli TEXT NOT NULL
        CONSTRAINT log_parse_pesanan_teks_asli_check CHECK (length(btrim(teks_asli)) > 0),
    hasil_ai JSONB NOT NULL,
    hasil_final JSONB,
    versi_model VARCHAR(50) NOT NULL,
    dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_log_parse_pesanan_nota
    ON public.log_parse_pesanan (nota_id)
    WHERE nota_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_log_parse_pesanan_pengguna_dibuat
    ON public.log_parse_pesanan (pengguna_id, dibuat_pada DESC);

-- Lock down direct public/PostgREST access, enable RLS, and grant least-privilege
-- CRUD (SELECT, INSERT, UPDATE — no DELETE/TRUNCATE) + RLS policy to kiyaku_app.
ALTER TABLE public.log_parse_pesanan ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    seq_name TEXT := pg_get_serial_sequence('public.log_parse_pesanan', 'id');
BEGIN
    REVOKE ALL ON TABLE public.log_parse_pesanan FROM PUBLIC;
    IF seq_name IS NOT NULL THEN
        EXECUTE format('REVOKE ALL ON SEQUENCE %s FROM PUBLIC', seq_name);
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE public.log_parse_pesanan FROM anon;
        IF seq_name IS NOT NULL THEN
            EXECUTE format('REVOKE ALL ON SEQUENCE %s FROM anon', seq_name);
        END IF;
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON TABLE public.log_parse_pesanan FROM authenticated;
        IF seq_name IS NOT NULL THEN
            EXECUTE format('REVOKE ALL ON SEQUENCE %s FROM authenticated', seq_name);
        END IF;
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kiyaku_app') THEN
        GRANT SELECT, INSERT, UPDATE ON public.log_parse_pesanan TO kiyaku_app;
        IF seq_name IS NOT NULL THEN
            EXECUTE format('GRANT USAGE, SELECT ON SEQUENCE %s TO kiyaku_app', seq_name);
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'public'
              AND tablename = 'log_parse_pesanan'
              AND policyname = 'log_parse_pesanan_kiyaku_app_all'
        ) THEN
            CREATE POLICY log_parse_pesanan_kiyaku_app_all
                ON public.log_parse_pesanan
                FOR ALL
                TO kiyaku_app
                USING (true)
                WITH CHECK (true);
        END IF;
    END IF;
END $$;

INSERT INTO public.schema_migrations (filename)
VALUES ('010_log_parse_pesanan.sql')
ON CONFLICT (filename) DO NOTHING;

COMMIT;

-- ============================================================================
-- Validation Queries (Run manually after applying):
-- \d public.log_parse_pesanan
-- SELECT id, nota_id, pengguna_id, versi_model, dibuat_pada
-- FROM public.log_parse_pesanan ORDER BY id DESC LIMIT 10;
-- ============================================================================
