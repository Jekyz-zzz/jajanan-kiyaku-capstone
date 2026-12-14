-- ============================================================================
-- Migration: 006_transaction_extensions.sql
-- Purpose  : Link transactions to cash_sessions, correction refs, and WhatsApp shipping/subsidy
-- Prereq   : 005_cash_sessions.sql
-- Safety   : Idempotent; nullable/defaulted columns preserve existing rows without breaking triggers
-- ============================================================================

BEGIN;

ALTER TABLE public.transactions
    ADD COLUMN IF NOT EXISTS cash_session_id BIGINT
        CONSTRAINT transactions_cash_session_id_fkey REFERENCES public.cash_sessions(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS corrected_from_transaction_id BIGINT
        CONSTRAINT transactions_corrected_from_fkey REFERENCES public.transactions(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS reversal_of_transaction_id BIGINT
        CONSTRAINT transactions_reversal_of_fkey REFERENCES public.transactions(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS correction_reason TEXT,
    ADD COLUMN IF NOT EXISTS shipping_fee NUMERIC(15,2) NOT NULL DEFAULT 0
        CONSTRAINT transactions_shipping_fee_check CHECK (shipping_fee >= 0),
    ADD COLUMN IF NOT EXISTS shipping_subsidy NUMERIC(15,2) NOT NULL DEFAULT 0
        CONSTRAINT transactions_shipping_subsidy_check CHECK (shipping_subsidy >= 0);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'transactions_cash_session_outlet_fkey'
    ) THEN
        ALTER TABLE public.transactions
            ADD CONSTRAINT transactions_cash_session_outlet_fkey
            FOREIGN KEY (cash_session_id, outlet_id)
            REFERENCES public.cash_sessions (id, outlet_id)
            ON DELETE RESTRICT;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_transactions_cash_session
    ON public.transactions (cash_session_id, status);

CREATE UNIQUE INDEX IF NOT EXISTS uq_transactions_one_replacement_per_original
    ON public.transactions (corrected_from_transaction_id)
    WHERE corrected_from_transaction_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_transactions_one_reversal_per_original
    ON public.transactions (reversal_of_transaction_id)
    WHERE reversal_of_transaction_id IS NOT NULL;

INSERT INTO public.schema_migrations (filename)
VALUES ('006_transaction_extensions.sql')
ON CONFLICT (filename) DO NOTHING;

COMMIT;

-- ============================================================================
-- Validation Queries (Run manually after applying):
-- SELECT column_name, data_type, is_nullable, column_default
-- FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'transactions'
--   AND column_name IN ('cash_session_id','corrected_from_transaction_id','reversal_of_transaction_id','correction_reason','shipping_fee','shipping_subsidy');
-- ============================================================================
