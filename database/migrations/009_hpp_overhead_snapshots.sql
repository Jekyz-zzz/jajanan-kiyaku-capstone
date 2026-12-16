-- ============================================================================
-- Migration: 009_hpp_overhead_snapshots.sql
-- Purpose  : Add batch packaging/operational cost to product_recipes and
--            per-unit packaging/operational/final HPP snapshots to
--            transaction_details without altering base_hpp_snapshot or
--            hpp_snapshot semantics or existing HPP triggers.
-- Prereq   : public.product_recipes, public.transaction_details,
--            public.transactions, public.transaction_types,
--            public.schema_migrations
-- Safety   : Additive, idempotent, backward-compatible with historical rows.
-- ============================================================================

BEGIN;

-- 1. Extend public.product_recipes with batch overhead costs
ALTER TABLE public.product_recipes
    ADD COLUMN IF NOT EXISTS batch_packaging_cost NUMERIC(15,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS batch_operational_cost NUMERIC(15,2) NOT NULL DEFAULT 0;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'product_recipes_batch_packaging_cost_check'
          AND conrelid = 'public.product_recipes'::regclass
    ) THEN
        ALTER TABLE public.product_recipes
            ADD CONSTRAINT product_recipes_batch_packaging_cost_check
            CHECK (batch_packaging_cost >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'product_recipes_batch_operational_cost_check'
          AND conrelid = 'public.product_recipes'::regclass
    ) THEN
        ALTER TABLE public.product_recipes
            ADD CONSTRAINT product_recipes_batch_operational_cost_check
            CHECK (batch_operational_cost >= 0);
    END IF;
END
$$;

-- 2. Extend public.transaction_details with per-unit overhead & final snapshots
--    final_hpp_snapshot remains NULL for historical transactions created before
--    migration 009 so old rows are never fabricated with fake overhead data.
ALTER TABLE public.transaction_details
    ADD COLUMN IF NOT EXISTS packaging_hpp_snapshot NUMERIC(15,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS operational_hpp_snapshot NUMERIC(15,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS final_hpp_snapshot NUMERIC(15,2) NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'transaction_details_packaging_hpp_snapshot_check'
          AND conrelid = 'public.transaction_details'::regclass
    ) THEN
        ALTER TABLE public.transaction_details
            ADD CONSTRAINT transaction_details_packaging_hpp_snapshot_check
            CHECK (packaging_hpp_snapshot >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'transaction_details_operational_hpp_snapshot_check'
          AND conrelid = 'public.transaction_details'::regclass
    ) THEN
        ALTER TABLE public.transaction_details
            ADD CONSTRAINT transaction_details_operational_hpp_snapshot_check
            CHECK (operational_hpp_snapshot >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'transaction_details_final_hpp_snapshot_check'
          AND conrelid = 'public.transaction_details'::regclass
    ) THEN
        ALTER TABLE public.transaction_details
            ADD CONSTRAINT transaction_details_final_hpp_snapshot_check
            CHECK (final_hpp_snapshot IS NULL OR final_hpp_snapshot >= 0);
    END IF;
END
$$;

-- 3. Trigger function to populate overhead & final HPP snapshots on
--    transaction_details AFTER trg_set_transaction_detail_base_hpp sets
--    base_hpp_snapshot and hpp_snapshot, and keep final_hpp_snapshot synced
--    when trg_recalculate_custom_hpp updates hpp_snapshot.
CREATE OR REPLACE FUNCTION public.fn_set_transaction_detail_final_hpp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_transaction_date DATE;
    v_yield_quantity NUMERIC(15,3);
    v_batch_packaging NUMERIC(15,2);
    v_batch_operational NUMERIC(15,2);
BEGIN
    IF TG_OP = 'INSERT' OR (OLD.product_id IS DISTINCT FROM NEW.product_id) THEN
        SELECT t.transaction_date::date
        INTO v_transaction_date
        FROM public.transactions t
        WHERE t.id = NEW.transaction_id;

        SELECT
            r.yield_quantity,
            r.batch_packaging_cost,
            r.batch_operational_cost
        INTO
            v_yield_quantity,
            v_batch_packaging,
            v_batch_operational
        FROM public.product_recipes r
        WHERE r.product_id = NEW.product_id
          AND r.is_active = TRUE
          AND r.effective_from <= v_transaction_date
          AND (
              r.effective_until IS NULL
              OR r.effective_until >= v_transaction_date
          )
        ORDER BY r.version DESC
        LIMIT 1;

        IF v_yield_quantity IS NOT NULL AND v_yield_quantity > 0 THEN
            NEW.packaging_hpp_snapshot := ROUND(COALESCE(v_batch_packaging, 0) / v_yield_quantity, 2);
            NEW.operational_hpp_snapshot := ROUND(COALESCE(v_batch_operational, 0) / v_yield_quantity, 2);
        ELSE
            NEW.packaging_hpp_snapshot := 0;
            NEW.operational_hpp_snapshot := 0;
        END IF;
    END IF;

    NEW.packaging_hpp_snapshot := COALESCE(NEW.packaging_hpp_snapshot, 0);
    NEW.operational_hpp_snapshot := COALESCE(NEW.operational_hpp_snapshot, 0);
    NEW.final_hpp_snapshot := COALESCE(NEW.hpp_snapshot, 0)
        + NEW.packaging_hpp_snapshot
        + NEW.operational_hpp_snapshot;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_zz_set_transaction_detail_final_hpp ON public.transaction_details;

CREATE TRIGGER trg_zz_set_transaction_detail_final_hpp
    BEFORE INSERT OR UPDATE OF product_id, hpp_snapshot, packaging_hpp_snapshot, operational_hpp_snapshot
    ON public.transaction_details
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_set_transaction_detail_final_hpp();

-- 4. Validation trigger on public.transactions BEFORE COMPLETED SALE
--    Alphabetically after trg_validate_transaction_hpp.
CREATE OR REPLACE FUNCTION public.fn_validate_transaction_final_hpp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_detail RECORD;
BEGIN
    IF NEW.status <> 'COMPLETED' THEN
        RETURN NEW;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.transaction_types
        WHERE id = NEW.transaction_type_id
          AND code = 'SALE'
    ) THEN
        RETURN NEW;
    END IF;

    FOR v_detail IN
        SELECT
            td.id,
            td.hpp_snapshot,
            td.packaging_hpp_snapshot,
            td.operational_hpp_snapshot,
            td.final_hpp_snapshot
        FROM public.transaction_details td
        WHERE td.transaction_id = NEW.id
    LOOP
        IF v_detail.packaging_hpp_snapshot < 0 OR v_detail.operational_hpp_snapshot < 0 THEN
            RAISE EXCEPTION 'Snapshot biaya kemasan/operasional tidak boleh negatif (detail ID %)', v_detail.id;
        END IF;

        IF v_detail.final_hpp_snapshot IS NULL THEN
            RAISE EXCEPTION 'final_hpp_snapshot wajib tersedia sebelum transaksi SALE menjadi COMPLETED (detail ID %)', v_detail.id;
        END IF;

        IF v_detail.final_hpp_snapshot <> (
            v_detail.hpp_snapshot + v_detail.packaging_hpp_snapshot + v_detail.operational_hpp_snapshot
        ) THEN
            RAISE EXCEPTION 'final_hpp_snapshot tidak sesuai dengan penjumlahan komponen HPP (detail ID %)', v_detail.id;
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_zz_validate_transaction_final_hpp ON public.transactions;

CREATE TRIGGER trg_zz_validate_transaction_final_hpp
    BEFORE INSERT OR UPDATE OF status
    ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_validate_transaction_final_hpp();

-- 5. Track migration execution
INSERT INTO public.schema_migrations (filename)
VALUES ('009_hpp_overhead_snapshots.sql')
ON CONFLICT (filename) DO NOTHING;

COMMIT;
