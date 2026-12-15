-- ============================================================================
-- Migration: 007_correction_workflow_and_audit.sql
-- Purpose  : Add approval-based correction request table & enrich transaction_audit_logs
-- Prereq   : 006_transaction_extensions.sql
-- Safety   : Idempotent; keeps trg_protect_audit_logs and trg_protect_final_transaction intact
-- ============================================================================

BEGIN;

ALTER TABLE public.transaction_audit_logs
    ADD COLUMN IF NOT EXISTS outlet_id BIGINT
        CONSTRAINT transaction_audit_logs_outlet_id_fkey REFERENCES public.outlets(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS reason TEXT;

CREATE INDEX IF NOT EXISTS idx_tx_audit_logs_outlet
    ON public.transaction_audit_logs (outlet_id, created_at DESC)
    WHERE outlet_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.transaction_correction_requests (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    original_transaction_id BIGINT NOT NULL
        CONSTRAINT tx_corr_req_original_tx_fkey REFERENCES public.transactions(id) ON DELETE RESTRICT,
    outlet_id BIGINT NOT NULL
        CONSTRAINT tx_corr_req_outlet_fkey REFERENCES public.outlets(id) ON DELETE RESTRICT,
    requested_by BIGINT NOT NULL
        CONSTRAINT tx_corr_req_requested_by_fkey REFERENCES public.users(id) ON DELETE RESTRICT,
    reviewed_by BIGINT
        CONSTRAINT tx_corr_req_reviewed_by_fkey REFERENCES public.users(id) ON DELETE RESTRICT,
    reason TEXT NOT NULL,
    proposed_payload JSONB NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CONSTRAINT tx_corr_req_status_check CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'EXECUTED')),
    review_notes TEXT,
    reversal_transaction_id BIGINT
        CONSTRAINT tx_corr_req_reversal_tx_fkey REFERENCES public.transactions(id) ON DELETE RESTRICT,
    replacement_transaction_id BIGINT
        CONSTRAINT tx_corr_req_replacement_tx_fkey REFERENCES public.transactions(id) ON DELETE RESTRICT,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ,
    executed_at TIMESTAMPTZ,
    CONSTRAINT tx_corr_req_review_consistency CHECK (
        (status = 'PENDING' AND reviewed_by IS NULL AND reviewed_at IS NULL)
        OR (status IN ('APPROVED', 'REJECTED', 'EXECUTED') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
    ),
    CONSTRAINT tx_corr_req_execution_consistency CHECK (
        (status <> 'EXECUTED' AND executed_at IS NULL)
        OR (
            status = 'EXECUTED'
            AND executed_at IS NOT NULL
            AND replacement_transaction_id IS NOT NULL
        )
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_tx_corr_req_one_pending_per_tx
    ON public.transaction_correction_requests (original_transaction_id)
    WHERE status = 'PENDING';

CREATE INDEX IF NOT EXISTS idx_tx_corr_req_outlet_status
    ON public.transaction_correction_requests (outlet_id, status, requested_at DESC);

INSERT INTO public.schema_migrations (filename)
VALUES ('007_correction_workflow_and_audit.sql')
ON CONFLICT (filename) DO NOTHING;

COMMIT;

-- ============================================================================
-- Validation Queries (Run manually after applying):
-- SELECT table_name FROM information_schema.tables
-- WHERE table_schema = 'public' AND table_name = 'transaction_correction_requests';
--
-- SELECT column_name FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'transaction_audit_logs' AND column_name IN ('outlet_id', 'reason');
-- ============================================================================
