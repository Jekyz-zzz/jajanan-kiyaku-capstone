-- ============================================================================
-- Migration: 011_menu_item_type_variant.sql
-- Purpose  : Distinguish MENU / TOPPING (seblak) / TAMBAHAN (add-on) products
--            and store price variants (e.g. Udang Keju 12rb/15rb) so the order
--            reader can send {jenis, varian} per product.
-- Prereq   : public.products, public.schema_migrations
-- Safety   : Idempotent; additive columns. Existing rows default to 'MENU'
--            with NULL variant, so current products/transactions are unchanged.
-- ============================================================================

BEGIN;

ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS item_type VARCHAR(10) NOT NULL DEFAULT 'MENU',
    ADD COLUMN IF NOT EXISTS variant VARCHAR(150);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_products_item_type'
          AND conrelid = 'public.products'::regclass
    ) THEN
        ALTER TABLE public.products
            ADD CONSTRAINT chk_products_item_type
            CHECK (item_type IN ('MENU', 'TOPPING', 'TAMBAHAN'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_products_item_type_active
    ON public.products (item_type)
    WHERE is_active = TRUE;

INSERT INTO public.schema_migrations (filename)
VALUES ('011_menu_item_type_variant.sql')
ON CONFLICT (filename) DO NOTHING;

COMMIT;

-- ============================================================================
-- Validation Queries (Run manually after applying):
-- SELECT item_type, COUNT(*) FROM public.products GROUP BY item_type;
-- SELECT id, sku, name, variant, item_type FROM public.products ORDER BY id;
-- ============================================================================
