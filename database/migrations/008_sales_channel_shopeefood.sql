-- ============================================================================
-- Migration: 008_sales_channel_shopeefood.sql
-- Purpose  : Idempotently register SHOPEEFOOD in public.sales_channels
-- Prereq   : public.sales_channels, public.schema_migrations
-- Safety   : Idempotent; uses WHERE NOT EXISTS because code has unique constraint
-- ============================================================================

BEGIN;

INSERT INTO public.sales_channels (code, name, is_online, is_active)
SELECT 'SHOPEEFOOD', 'ShopeeFood', TRUE, TRUE
WHERE NOT EXISTS (
    SELECT 1 FROM public.sales_channels WHERE code = 'SHOPEEFOOD'
);

INSERT INTO public.schema_migrations (filename)
VALUES ('008_sales_channel_shopeefood.sql')
ON CONFLICT (filename) DO NOTHING;

COMMIT;

-- ============================================================================
-- Validation Queries (Run manually after applying):
-- SELECT id, code, name, is_online, is_active FROM public.sales_channels ORDER BY id;
-- ============================================================================
