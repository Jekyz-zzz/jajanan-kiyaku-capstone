--
-- PostgreSQL database dump
--

\restrict KdhgotkzHY4LXmoc16KNM7s9Eg2jVS6dtJBsnY6uz4LcTte9S0IUzCMjU4lFJzT

-- Dumped from database version 17.11
-- Dumped by pg_dump version 17.11

-- Started on 2026-12-03 23:35:47

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 286 (class 1255 OID 18968)
-- Name: fn_get_product_base_hpp(bigint); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.fn_get_product_base_hpp(p_product_id bigint) RETURNS numeric
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_hpp NUMERIC(15,2);
BEGIN
    SELECT
        ROUND(
            SUM(d.quantity * i.latest_unit_cost)
            / r.yield_quantity,
            2
        )
    INTO v_hpp
    FROM product_recipes r
    JOIN product_recipe_details d
        ON d.recipe_id = r.id
    JOIN ingredients i
        ON i.id = d.ingredient_id
    WHERE r.product_id = p_product_id
      AND r.is_active = TRUE
      AND r.effective_from <= CURRENT_DATE
      AND (
          r.effective_until IS NULL
          OR r.effective_until >= CURRENT_DATE
      )
      AND i.is_active = TRUE
    GROUP BY r.id, r.yield_quantity, r.version
    ORDER BY r.version DESC
    LIMIT 1;

    RETURN COALESCE(v_hpp, 0);
END;
$$;


ALTER FUNCTION public.fn_get_product_base_hpp(p_product_id bigint) OWNER TO postgres;

--
-- TOC entry 287 (class 1255 OID 18980)
-- Name: fn_get_product_base_hpp(bigint, date); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.fn_get_product_base_hpp(p_product_id bigint, p_transaction_date date) RETURNS numeric
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_recipe_id BIGINT;
    v_yield_quantity NUMERIC(15,4);
    v_detail_count INTEGER;
    v_valid_ingredient_count INTEGER;
    v_total_hpp NUMERIC(15,2);
BEGIN
    -- Ambil resep aktif yang berlaku pada tanggal transaksi
    SELECT
        r.id,
        r.yield_quantity
    INTO
        v_recipe_id,
        v_yield_quantity
    FROM product_recipes r
    WHERE r.product_id = p_product_id
      AND r.is_active = TRUE
      AND r.effective_from <= p_transaction_date
      AND (
          r.effective_until IS NULL
          OR r.effective_until >= p_transaction_date
      )
    ORDER BY r.version DESC
    LIMIT 1;

    IF v_recipe_id IS NULL THEN
        RETURN 0;
    END IF;

    -- Pastikan resep memiliki detail bahan
    SELECT COUNT(*)
    INTO v_detail_count
    FROM product_recipe_details
    WHERE recipe_id = v_recipe_id;

    IF v_detail_count = 0 THEN
        RAISE EXCEPTION
            'Resep produk ID % belum memiliki detail bahan',
            p_product_id;
    END IF;

    -- Pastikan semua bahan aktif
    SELECT COUNT(*)
    INTO v_valid_ingredient_count
    FROM product_recipe_details d
    JOIN ingredients i
      ON i.id = d.ingredient_id
    WHERE d.recipe_id = v_recipe_id
      AND i.is_active = TRUE;

    IF v_valid_ingredient_count <> v_detail_count THEN
        RAISE EXCEPTION
            'Ada bahan resep produk ID % yang tidak aktif atau tidak ditemukan',
            p_product_id;
    END IF;

    -- Hitung HPP per hasil produksi
    SELECT
        ROUND(
            SUM(d.quantity * i.latest_unit_cost)
            / v_yield_quantity,
            2
        )
    INTO v_total_hpp
    FROM product_recipe_details d
    JOIN ingredients i
      ON i.id = d.ingredient_id
    WHERE d.recipe_id = v_recipe_id;

    RETURN COALESCE(v_total_hpp, 0);
END;
$$;


ALTER FUNCTION public.fn_get_product_base_hpp(p_product_id bigint, p_transaction_date date) OWNER TO postgres;

--
-- TOC entry 278 (class 1255 OID 18912)
-- Name: fn_protect_audit_logs(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.fn_protect_audit_logs() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    RAISE EXCEPTION
        'Audit log tidak boleh diubah atau dihapus';
END;
$$;


ALTER FUNCTION public.fn_protect_audit_logs() OWNER TO postgres;

--
-- TOC entry 265 (class 1255 OID 18971)
-- Name: fn_protect_custom_transaction_detail(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.fn_protect_custom_transaction_detail() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_transaction_status VARCHAR(20);
BEGIN
    IF TG_OP = 'DELETE' THEN
        SELECT t.status
        INTO v_transaction_status
        FROM transaction_details td
        JOIN transactions t ON t.id = td.transaction_id
        WHERE td.id = OLD.transaction_detail_id
        FOR UPDATE OF t;
    ELSE
        SELECT t.status
        INTO v_transaction_status
        FROM transaction_details td
        JOIN transactions t ON t.id = td.transaction_id
        WHERE td.id = NEW.transaction_detail_id
        FOR UPDATE OF t;
    END IF;

    IF v_transaction_status IS DISTINCT FROM 'DRAFT' THEN
        RAISE EXCEPTION
            'Pilihan custom hanya boleh diubah ketika transaksi DRAFT';
    END IF;

    IF TG_OP = 'UPDATE'
       AND (
           OLD.transaction_detail_id <> NEW.transaction_detail_id
           OR OLD.product_custom_component_id <> NEW.product_custom_component_id
       ) THEN
        RAISE EXCEPTION
            'Komponen pilihan tidak boleh dipindahkan atau diganti. Hapus dan tambahkan ulang saat DRAFT.';
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$$;


ALTER FUNCTION public.fn_protect_custom_transaction_detail() OWNER TO postgres;

--
-- TOC entry 281 (class 1255 OID 18910)
-- Name: fn_protect_final_transaction(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.fn_protect_final_transaction() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION
            'Transaksi tidak boleh dihapus. Gunakan status CANCELLED jika pembatalan diizinkan.';
    END IF;

    IF OLD.status IN ('COMPLETED', 'CANCELLED') THEN
        RAISE EXCEPTION
            'Transaksi dengan status % tidak boleh diubah',
            OLD.status;
    END IF;

    IF OLD.status = 'DRAFT' AND NEW.status = 'CANCELLED' THEN

        IF EXISTS (
            SELECT 1
            FROM payments
            WHERE transaction_id = OLD.id
        ) THEN
            RAISE EXCEPTION
                'Transaksi tidak boleh dibatalkan karena pembayaran sudah tercatat';
        END IF;

        IF EXISTS (
            SELECT 1
            FROM account_transactions
            WHERE transaction_id = OLD.id
        ) THEN
            RAISE EXCEPTION
                'Transaksi tidak boleh dibatalkan selama masih memiliki pergerakan ledger';
        END IF;

    END IF;

    RETURN NEW;
END;
$$;


ALTER FUNCTION public.fn_protect_final_transaction() OWNER TO postgres;

--
-- TOC entry 277 (class 1255 OID 18906)
-- Name: fn_protect_transaction_children(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.fn_protect_transaction_children() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_transaction_id BIGINT;
    v_status VARCHAR(20);
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_transaction_id := OLD.transaction_id;
    ELSE
        v_transaction_id := NEW.transaction_id;
    END IF;

    IF TG_OP = 'UPDATE'
       AND OLD.transaction_id <> NEW.transaction_id THEN
        RAISE EXCEPTION
            'Detail tidak boleh dipindahkan ke transaksi lain';
    END IF;

    SELECT status
    INTO v_status
    FROM transactions
    WHERE id = v_transaction_id
    FOR UPDATE;

    IF v_status IS DISTINCT FROM 'DRAFT' THEN
        RAISE EXCEPTION
            'Detail transaksi hanya boleh diubah ketika transaksi berstatus DRAFT. Status saat ini: %',
            COALESCE(v_status, 'TIDAK DITEMUKAN');
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$$;


ALTER FUNCTION public.fn_protect_transaction_children() OWNER TO postgres;

--
-- TOC entry 284 (class 1255 OID 18973)
-- Name: fn_recalculate_custom_hpp(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.fn_recalculate_custom_hpp() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_detail_id BIGINT;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_detail_id := OLD.transaction_detail_id;
    ELSE
        v_detail_id := NEW.transaction_detail_id;
    END IF;

    UPDATE transaction_details td
    SET hpp_snapshot =
        td.base_hpp_snapshot
        + COALESCE((
            SELECT SUM(cd.subtotal_hpp)
            FROM transaction_custom_details cd
            WHERE cd.transaction_detail_id = v_detail_id
        ), 0)
    WHERE td.id = v_detail_id;

    RETURN NULL;
END;
$$;


ALTER FUNCTION public.fn_recalculate_custom_hpp() OWNER TO postgres;

--
-- TOC entry 282 (class 1255 OID 18969)
-- Name: fn_set_transaction_detail_base_hpp(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.fn_set_transaction_detail_base_hpp() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_hpp_method VARCHAR(10);
    v_transaction_date DATE;
    v_recipe_count INTEGER;
    v_base_hpp NUMERIC(15,2);
BEGIN
    -- Ambil metode HPP produk
    SELECT hpp_method
    INTO v_hpp_method
    FROM products
    WHERE id = NEW.product_id;

    IF v_hpp_method IS NULL THEN
        RAISE EXCEPTION
            'Produk ID % tidak ditemukan',
            NEW.product_id;
    END IF;

    -- Ambil tanggal transaksi
    SELECT transaction_date
    INTO v_transaction_date
    FROM transactions
    WHERE id = NEW.transaction_id;

    IF v_transaction_date IS NULL THEN
        RAISE EXCEPTION
            'Tanggal transaksi tidak ditemukan untuk transaksi ID %',
            NEW.transaction_id;
    END IF;

    -- Hitung resep yang berlaku pada tanggal transaksi
    SELECT COUNT(*)
    INTO v_recipe_count
    FROM product_recipes r
    WHERE r.product_id = NEW.product_id
      AND r.is_active = TRUE
      AND r.effective_from <= v_transaction_date
      AND (
          r.effective_until IS NULL
          OR r.effective_until >= v_transaction_date
      );

    -- FIXED wajib memiliki tepat satu resep
    IF v_hpp_method = 'FIXED' AND v_recipe_count <> 1 THEN
        RAISE EXCEPTION
            'Produk FIXED ID % harus memiliki tepat satu resep aktif pada tanggal transaksi',
            NEW.product_id;
    END IF;

    -- CUSTOM boleh memiliki nol atau satu resep dasar
    IF v_hpp_method = 'CUSTOM' AND v_recipe_count > 1 THEN
        RAISE EXCEPTION
            'Produk CUSTOM ID % memiliki lebih dari satu resep dasar aktif pada tanggal transaksi',
            NEW.product_id;
    END IF;

    -- Hitung HPP dasar berdasarkan tanggal transaksi
    v_base_hpp := fn_get_product_base_hpp(
        NEW.product_id,
        v_transaction_date
    );

    -- Simpan snapshot HPP dasar
    NEW.base_hpp_snapshot := COALESCE(v_base_hpp, 0);
    NEW.hpp_snapshot := COALESCE(v_base_hpp, 0);

    RETURN NEW;
END;
$$;


ALTER FUNCTION public.fn_set_transaction_detail_base_hpp() OWNER TO postgres;

--
-- TOC entry 283 (class 1255 OID 18972)
-- Name: fn_snapshot_custom_component(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.fn_snapshot_custom_component() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_component RECORD;
    v_product_id BIGINT;
    v_method VARCHAR(10);
BEGIN
    SELECT
        td.product_id,
        p.hpp_method
    INTO
        v_product_id,
        v_method
    FROM transaction_details td
    JOIN products p ON p.id = td.product_id
    WHERE td.id = NEW.transaction_detail_id;

    IF v_method IS DISTINCT FROM 'CUSTOM' THEN
        RAISE EXCEPTION
            'Pilihan komponen custom hanya boleh digunakan pada produk CUSTOM';
    END IF;

    SELECT *
    INTO v_component
    FROM product_custom_components
    WHERE id = NEW.product_custom_component_id
      AND product_id = v_product_id
      AND is_active = TRUE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Komponen tidak aktif atau bukan milik produk transaksi ini';
    END IF;

    IF TG_OP = 'INSERT' THEN
        NEW.component_name_snapshot := v_component.component_name;
        NEW.unit_snapshot := v_component.unit;
        NEW.unit_cost_snapshot := v_component.unit_cost;
    END IF;

    NEW.subtotal_hpp :=
        ROUND(NEW.quantity * NEW.unit_cost_snapshot, 2);

    RETURN NEW;
END;
$$;


ALTER FUNCTION public.fn_snapshot_custom_component() OWNER TO postgres;

--
-- TOC entry 280 (class 1255 OID 18904)
-- Name: fn_transaction_audit_log(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.fn_transaction_audit_log() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_user_id BIGINT;
    v_action VARCHAR(50);
BEGIN
    IF TG_OP = 'INSERT' THEN
        v_user_id := NEW.created_by;
        v_action := 'CREATE';

        INSERT INTO transaction_audit_logs (
            transaction_id, user_id, action, old_values, new_values
        )
        VALUES (
            NEW.id, v_user_id, v_action, NULL, to_jsonb(NEW)
        );

        RETURN NEW;

    ELSIF TG_OP = 'UPDATE' THEN
        v_user_id := COALESCE(NEW.updated_by, NEW.created_by);

        IF OLD.status <> 'CANCELLED' AND NEW.status = 'CANCELLED' THEN
            v_action := 'CANCEL';
        ELSE
            v_action := 'UPDATE';
        END IF;

        INSERT INTO transaction_audit_logs (
            transaction_id, user_id, action, old_values, new_values
        )
        VALUES (
            NEW.id, v_user_id, v_action, to_jsonb(OLD), to_jsonb(NEW)
        );

        RETURN NEW;
    END IF;

    RETURN NULL;
END;
$$;


ALTER FUNCTION public.fn_transaction_audit_log() OWNER TO postgres;

--
-- TOC entry 285 (class 1255 OID 18978)
-- Name: fn_validate_transaction_hpp(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.fn_validate_transaction_hpp() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_detail RECORD;
    v_custom_count BIGINT;
    v_expected_hpp NUMERIC(15,2);
    v_method VARCHAR(10);
BEGIN
    IF NEW.status <> 'COMPLETED' THEN
        RETURN NEW;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM transaction_types
        WHERE id = NEW.transaction_type_id
          AND code = 'SALE'
    ) THEN
        RETURN NEW;
    END IF;

    FOR v_detail IN
        SELECT
            td.id,
            td.product_id,
            td.base_hpp_snapshot,
            td.hpp_snapshot,
            p.hpp_method
        FROM transaction_details td
        JOIN products p ON p.id = td.product_id
        WHERE td.transaction_id = NEW.id
    LOOP

        SELECT COUNT(*), COALESCE(SUM(subtotal_hpp), 0)
        INTO v_custom_count, v_expected_hpp
        FROM transaction_custom_details
        WHERE transaction_detail_id = v_detail.id;

        IF v_detail.hpp_method = 'FIXED' THEN

            IF v_custom_count > 0 THEN
                RAISE EXCEPTION
                    'Produk FIXED tidak boleh memiliki pilihan komponen custom';
            END IF;

            IF v_detail.base_hpp_snapshot <= 0 THEN
                RAISE EXCEPTION
                    'HPP produk FIXED harus lebih dari nol';
            END IF;

            IF v_detail.hpp_snapshot <> v_detail.base_hpp_snapshot THEN
                RAISE EXCEPTION
                    'Snapshot HPP produk FIXED tidak sesuai';
            END IF;

        ELSIF v_detail.hpp_method = 'CUSTOM' THEN

            IF v_custom_count = 0 THEN
                RAISE EXCEPTION
                    'Produk CUSTOM wajib memiliki minimal satu pilihan komponen';
            END IF;

            v_expected_hpp :=
                v_detail.base_hpp_snapshot + v_expected_hpp;

            IF v_detail.hpp_snapshot <> v_expected_hpp THEN
                RAISE EXCEPTION
                    'Snapshot HPP produk CUSTOM tidak sesuai dengan komponen';
            END IF;

        ELSE
            RAISE EXCEPTION 'Metode HPP produk tidak valid';
        END IF;

    END LOOP;

    RETURN NEW;
END;
$$;


ALTER FUNCTION public.fn_validate_transaction_hpp() OWNER TO postgres;

--
-- TOC entry 264 (class 1255 OID 18892)
-- Name: set_updated_at(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;


ALTER FUNCTION public.set_updated_at() OWNER TO postgres;

--
-- TOC entry 279 (class 1255 OID 18902)
-- Name: validate_transaction_completion(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.validate_transaction_completion() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_type VARCHAR(30);
    v_payment_amount NUMERIC(15,2);
    v_payment_account BIGINT;
    v_ledger_in NUMERIC(15,2);
    v_ledger_out NUMERIC(15,2);
    v_detail_count BIGINT;
    v_payment_count BIGINT;
BEGIN
    IF NEW.status <> 'COMPLETED' THEN
        RETURN NEW;
    END IF;

    SELECT code
    INTO v_type
    FROM transaction_types
    WHERE id = NEW.transaction_type_id;

    IF v_type IS NULL THEN
        RAISE EXCEPTION 'Jenis transaksi tidak ditemukan';
    END IF;

    SELECT
        COALESCE(SUM(amount) FILTER (WHERE movement_type = 'IN'), 0),
        COALESCE(SUM(amount) FILTER (WHERE movement_type = 'OUT'), 0)
    INTO v_ledger_in, v_ledger_out
    FROM account_transactions
    WHERE transaction_id = NEW.id;

    -- SALE
    IF v_type = 'SALE' THEN

        IF NEW.outlet_id IS NULL OR NEW.sales_channel_id IS NULL THEN
            RAISE EXCEPTION 'Penjualan wajib memiliki outlet dan sales channel';
        END IF;

        IF NEW.gross_amount <= 0
           OR NEW.platform_fee > NEW.gross_amount
           OR NEW.net_amount <> NEW.gross_amount - NEW.platform_fee THEN
            RAISE EXCEPTION 'Nominal penjualan atau biaya platform tidak valid';
        END IF;

        SELECT COUNT(*)
        INTO v_detail_count
        FROM transaction_details
        WHERE transaction_id = NEW.id;

        IF v_detail_count = 0 THEN
            RAISE EXCEPTION 'Penjualan wajib memiliki detail produk';
        END IF;

        SELECT COUNT(*)
        INTO v_payment_count
        FROM payments
        WHERE transaction_id = NEW.id;

        IF v_payment_count <> 1 THEN
            RAISE EXCEPTION 'Penjualan wajib memiliki tepat satu pembayaran';
        END IF;

        SELECT amount, account_id
        INTO v_payment_amount, v_payment_account
        FROM payments
        WHERE transaction_id = NEW.id;

        IF v_payment_amount <> NEW.gross_amount THEN
            RAISE EXCEPTION 'Nominal pembayaran harus sama dengan penjualan kotor';
        END IF;

        IF v_ledger_in <> NEW.net_amount OR v_ledger_out <> 0 THEN
            RAISE EXCEPTION 'Ledger penjualan harus mencatat penerimaan bersih saja';
        END IF;

        IF NOT EXISTS (
            SELECT 1
            FROM account_transactions
            WHERE transaction_id = NEW.id
              AND account_id = v_payment_account
              AND movement_type = 'IN'
              AND amount = NEW.net_amount
        ) THEN
            RAISE EXCEPTION 'Ledger penjualan tidak cocok dengan akun pembayaran';
        END IF;

    -- EXPENSE
    ELSIF v_type = 'EXPENSE' THEN

        IF NEW.expense_category_id IS NULL
           OR NEW.funding_source IS NULL
           OR NEW.gross_amount <= 0 THEN
            RAISE EXCEPTION 'Pengeluaran wajib memiliki kategori, sumber dana, dan nominal';
        END IF;

        IF EXISTS (
            SELECT 1 FROM payments WHERE transaction_id = NEW.id
        ) THEN
            RAISE EXCEPTION 'Transaksi pengeluaran tidak boleh memiliki data pembayaran penjualan';
        END IF;

        IF NEW.funding_source = 'INTERNAL' THEN

            IF NEW.source_account_id IS NULL
               OR v_ledger_out <> NEW.gross_amount
               OR v_ledger_in <> 0 THEN
                RAISE EXCEPTION 'Pengeluaran internal harus mengurangi akun sumber sebesar nominal pengeluaran';
            END IF;

            IF NOT EXISTS (
                SELECT 1
                FROM account_transactions
                WHERE transaction_id = NEW.id
                  AND account_id = NEW.source_account_id
                  AND movement_type = 'OUT'
                  AND amount = NEW.gross_amount
            ) THEN
                RAISE EXCEPTION 'Ledger pengeluaran tidak cocok dengan akun sumber';
            END IF;

        ELSIF NEW.funding_source = 'EXTERNAL' THEN

            IF NEW.source_account_id IS NOT NULL
               OR v_ledger_in <> 0
               OR v_ledger_out <> 0 THEN
                RAISE EXCEPTION 'Pengeluaran eksternal tidak boleh mengubah saldo akun internal';
            END IF;

        END IF;

    -- INITIAL_CAPITAL dan ADDITIONAL_CAPITAL
    ELSIF v_type IN ('INITIAL_CAPITAL', 'ADDITIONAL_CAPITAL') THEN

        IF NEW.destination_account_id IS NULL
           OR NEW.gross_amount <= 0
           OR v_ledger_in <> NEW.gross_amount
           OR v_ledger_out <> 0 THEN
            RAISE EXCEPTION 'Modal wajib menambah akun tujuan sebesar nominal modal';
        END IF;

        IF NOT EXISTS (
            SELECT 1
            FROM account_transactions
            WHERE transaction_id = NEW.id
              AND account_id = NEW.destination_account_id
              AND movement_type = 'IN'
              AND amount = NEW.gross_amount
        ) THEN
            RAISE EXCEPTION 'Ledger modal tidak cocok dengan akun tujuan';
        END IF;

    -- ACCOUNT_TRANSFER, SAVING, INVESTMENT
    ELSIF v_type IN ('ACCOUNT_TRANSFER', 'SAVING', 'INVESTMENT') THEN

        IF NEW.source_account_id IS NULL
           OR NEW.destination_account_id IS NULL
           OR NEW.source_account_id = NEW.destination_account_id
           OR NEW.gross_amount <= 0 THEN
            RAISE EXCEPTION 'Pemindahan dana wajib memiliki dua akun berbeda dan nominal positif';
        END IF;

        IF v_ledger_out <> NEW.gross_amount
           OR v_ledger_in <> NEW.gross_amount THEN
            RAISE EXCEPTION 'Ledger pemindahan dana harus memiliki OUT dan IN dengan nominal yang sama';
        END IF;

        IF NOT EXISTS (
            SELECT 1
            FROM account_transactions
            WHERE transaction_id = NEW.id
              AND account_id = NEW.source_account_id
              AND movement_type = 'OUT'
              AND amount = NEW.gross_amount
        ) OR NOT EXISTS (
            SELECT 1
            FROM account_transactions
            WHERE transaction_id = NEW.id
              AND account_id = NEW.destination_account_id
              AND movement_type = 'IN'
              AND amount = NEW.gross_amount
        ) THEN
            RAISE EXCEPTION 'Ledger pemindahan dana tidak cocok dengan akun sumber dan tujuan';
        END IF;

    -- BALANCE_ADJUSTMENT
    ELSIF v_type = 'BALANCE_ADJUSTMENT' THEN

        IF NEW.gross_amount <= 0 THEN
            RAISE EXCEPTION 'Nominal penyesuaian saldo harus positif';
        END IF;

        -- Penyesuaian naik: destination_account_id terisi
        IF NEW.destination_account_id IS NOT NULL
           AND NEW.source_account_id IS NULL THEN

            IF v_ledger_in <> NEW.gross_amount OR v_ledger_out <> 0
               OR NOT EXISTS (
                    SELECT 1
                    FROM account_transactions
                    WHERE transaction_id = NEW.id
                      AND account_id = NEW.destination_account_id
                      AND movement_type = 'IN'
                      AND amount = NEW.gross_amount
               ) THEN
                RAISE EXCEPTION 'Penyesuaian saldo naik harus menambah akun tujuan';
            END IF;

        -- Penyesuaian turun: source_account_id terisi
        ELSIF NEW.source_account_id IS NOT NULL
          AND NEW.destination_account_id IS NULL THEN

            IF v_ledger_out <> NEW.gross_amount OR v_ledger_in <> 0
               OR NOT EXISTS (
                    SELECT 1
                    FROM account_transactions
                    WHERE transaction_id = NEW.id
                      AND account_id = NEW.source_account_id
                      AND movement_type = 'OUT'
                      AND amount = NEW.gross_amount
               ) THEN
                RAISE EXCEPTION 'Penyesuaian saldo turun harus mengurangi akun sumber';
            END IF;

        ELSE
            RAISE EXCEPTION 'Penyesuaian saldo hanya boleh menggunakan satu akun';
        END IF;

    ELSE
        RAISE EXCEPTION 'Aturan penyelesaian untuk jenis transaksi % belum tersedia', v_type;
    END IF;

    RETURN NEW;
END;
$$;


ALTER FUNCTION public.validate_transaction_completion() OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 256 (class 1259 OID 18822)
-- Name: account_transactions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.account_transactions (
    id bigint NOT NULL,
    transaction_id bigint NOT NULL,
    account_id bigint NOT NULL,
    movement_type character varying(10) NOT NULL,
    amount numeric(15,2) NOT NULL,
    created_by bigint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT account_transactions_amount_check CHECK ((amount > (0)::numeric)),
    CONSTRAINT account_transactions_movement_type_check CHECK (((movement_type)::text = ANY ((ARRAY['IN'::character varying, 'OUT'::character varying])::text[])))
);


ALTER TABLE public.account_transactions OWNER TO postgres;

--
-- TOC entry 255 (class 1259 OID 18821)
-- Name: account_transactions_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.account_transactions ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.account_transactions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 246 (class 1259 OID 18685)
-- Name: accounts; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.accounts (
    id bigint NOT NULL,
    code character varying(30) NOT NULL,
    name character varying(100) NOT NULL,
    account_type character varying(30) NOT NULL,
    opening_balance numeric(15,2) DEFAULT 0 NOT NULL,
    opening_balance_date timestamp with time zone DEFAULT now() NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT accounts_account_type_check CHECK (((account_type)::text = ANY ((ARRAY['CASH'::character varying, 'BANK'::character varying, 'QRIS'::character varying, 'OTHER'::character varying])::text[])))
);


ALTER TABLE public.accounts OWNER TO postgres;

--
-- TOC entry 245 (class 1259 OID 18684)
-- Name: accounts_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.accounts ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.accounts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 226 (class 1259 OID 18539)
-- Name: categories; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.categories (
    id bigint NOT NULL,
    name character varying(100) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.categories OWNER TO postgres;

--
-- TOC entry 225 (class 1259 OID 18538)
-- Name: categories_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.categories ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.categories_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 248 (class 1259 OID 18699)
-- Name: expense_categories; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.expense_categories (
    id bigint NOT NULL,
    name character varying(100) NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.expense_categories OWNER TO postgres;

--
-- TOC entry 247 (class 1259 OID 18698)
-- Name: expense_categories_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.expense_categories ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.expense_categories_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 236 (class 1259 OID 18615)
-- Name: ingredients; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ingredients (
    id bigint NOT NULL,
    code character varying(50) NOT NULL,
    name character varying(150) NOT NULL,
    unit character varying(30) NOT NULL,
    latest_unit_cost numeric(15,4) DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ingredients_latest_unit_cost_check CHECK ((latest_unit_cost >= (0)::numeric))
);


ALTER TABLE public.ingredients OWNER TO postgres;

--
-- TOC entry 235 (class 1259 OID 18614)
-- Name: ingredients_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.ingredients ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.ingredients_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 230 (class 1259 OID 18565)
-- Name: outlet_products; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.outlet_products (
    id bigint NOT NULL,
    outlet_id bigint NOT NULL,
    product_id bigint NOT NULL,
    is_available boolean DEFAULT true NOT NULL
);


ALTER TABLE public.outlet_products OWNER TO postgres;

--
-- TOC entry 229 (class 1259 OID 18564)
-- Name: outlet_products_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.outlet_products ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.outlet_products_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 222 (class 1259 OID 18506)
-- Name: outlets; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.outlets (
    id bigint NOT NULL,
    code character varying(30) NOT NULL,
    name character varying(150) NOT NULL,
    outlet_type character varying(20) NOT NULL,
    address text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT outlets_outlet_type_check CHECK (((outlet_type)::text = ANY ((ARRAY['CENTRAL'::character varying, 'BRANCH'::character varying])::text[])))
);


ALTER TABLE public.outlets OWNER TO postgres;

--
-- TOC entry 221 (class 1259 OID 18505)
-- Name: outlets_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.outlets ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.outlets_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 244 (class 1259 OID 18676)
-- Name: payment_methods; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.payment_methods (
    id bigint NOT NULL,
    code character varying(30) NOT NULL,
    name character varying(100) NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);


ALTER TABLE public.payment_methods OWNER TO postgres;

--
-- TOC entry 243 (class 1259 OID 18675)
-- Name: payment_methods_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.payment_methods ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.payment_methods_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 254 (class 1259 OID 18796)
-- Name: payments; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.payments (
    id bigint NOT NULL,
    transaction_id bigint NOT NULL,
    payment_method_id bigint NOT NULL,
    account_id bigint NOT NULL,
    amount numeric(15,2) NOT NULL,
    paid_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT payments_amount_check CHECK ((amount > (0)::numeric))
);


ALTER TABLE public.payments OWNER TO postgres;

--
-- TOC entry 253 (class 1259 OID 18795)
-- Name: payments_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.payments ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.payments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 261 (class 1259 OID 18920)
-- Name: product_custom_components; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.product_custom_components (
    id bigint NOT NULL,
    product_id bigint NOT NULL,
    ingredient_id bigint,
    component_name character varying(150) NOT NULL,
    unit character varying(30) NOT NULL,
    unit_cost numeric(15,4) DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT product_custom_components_unit_cost_check CHECK ((unit_cost >= (0)::numeric))
);


ALTER TABLE public.product_custom_components OWNER TO postgres;

--
-- TOC entry 260 (class 1259 OID 18919)
-- Name: product_custom_components_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.product_custom_components ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.product_custom_components_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 234 (class 1259 OID 18594)
-- Name: product_prices; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.product_prices (
    id bigint NOT NULL,
    product_id bigint NOT NULL,
    sales_channel_id bigint NOT NULL,
    price numeric(15,2) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT product_prices_price_check CHECK ((price >= (0)::numeric))
);


ALTER TABLE public.product_prices OWNER TO postgres;

--
-- TOC entry 233 (class 1259 OID 18593)
-- Name: product_prices_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.product_prices ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.product_prices_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 240 (class 1259 OID 18647)
-- Name: product_recipe_details; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.product_recipe_details (
    id bigint NOT NULL,
    recipe_id bigint NOT NULL,
    ingredient_id bigint NOT NULL,
    quantity numeric(15,4) NOT NULL,
    unit character varying(30) NOT NULL,
    CONSTRAINT product_recipe_details_quantity_check CHECK ((quantity > (0)::numeric))
);


ALTER TABLE public.product_recipe_details OWNER TO postgres;

--
-- TOC entry 239 (class 1259 OID 18646)
-- Name: product_recipe_details_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.product_recipe_details ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.product_recipe_details_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 238 (class 1259 OID 18628)
-- Name: product_recipes; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.product_recipes (
    id bigint NOT NULL,
    product_id bigint NOT NULL,
    version integer NOT NULL,
    yield_quantity numeric(15,3) NOT NULL,
    yield_unit character varying(30) NOT NULL,
    effective_from date NOT NULL,
    effective_until date,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT product_recipes_check CHECK (((effective_until IS NULL) OR (effective_until >= effective_from))),
    CONSTRAINT product_recipes_version_check CHECK ((version > 0)),
    CONSTRAINT product_recipes_yield_quantity_check CHECK ((yield_quantity > (0)::numeric))
);


ALTER TABLE public.product_recipes OWNER TO postgres;

--
-- TOC entry 237 (class 1259 OID 18627)
-- Name: product_recipes_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.product_recipes ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.product_recipes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 228 (class 1259 OID 18548)
-- Name: products; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.products (
    id bigint NOT NULL,
    category_id bigint,
    sku character varying(50) NOT NULL,
    name character varying(150) NOT NULL,
    unit character varying(30) DEFAULT 'pcs'::character varying NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    hpp_method character varying(10) DEFAULT 'FIXED'::character varying NOT NULL,
    CONSTRAINT chk_products_hpp_method CHECK (((hpp_method)::text = ANY ((ARRAY['FIXED'::character varying, 'CUSTOM'::character varying])::text[])))
);


ALTER TABLE public.products OWNER TO postgres;

--
-- TOC entry 227 (class 1259 OID 18547)
-- Name: products_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.products ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.products_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 218 (class 1259 OID 18480)
-- Name: roles; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.roles (
    id bigint NOT NULL,
    code character varying(30) NOT NULL,
    name character varying(100) NOT NULL
);


ALTER TABLE public.roles OWNER TO postgres;

--
-- TOC entry 217 (class 1259 OID 18479)
-- Name: roles_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.roles ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.roles_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 232 (class 1259 OID 18584)
-- Name: sales_channels; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.sales_channels (
    id bigint NOT NULL,
    code character varying(30) NOT NULL,
    name character varying(100) NOT NULL,
    is_online boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);


ALTER TABLE public.sales_channels OWNER TO postgres;

--
-- TOC entry 231 (class 1259 OID 18583)
-- Name: sales_channels_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.sales_channels ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.sales_channels_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 258 (class 1259 OID 18848)
-- Name: transaction_audit_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.transaction_audit_logs (
    id bigint NOT NULL,
    transaction_id bigint NOT NULL,
    user_id bigint NOT NULL,
    action character varying(30) NOT NULL,
    old_values jsonb,
    new_values jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.transaction_audit_logs OWNER TO postgres;

--
-- TOC entry 257 (class 1259 OID 18847)
-- Name: transaction_audit_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.transaction_audit_logs ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.transaction_audit_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 263 (class 1259 OID 18945)
-- Name: transaction_custom_details; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.transaction_custom_details (
    id bigint NOT NULL,
    transaction_detail_id bigint NOT NULL,
    product_custom_component_id bigint NOT NULL,
    component_name_snapshot character varying(150) NOT NULL,
    quantity numeric(15,4) NOT NULL,
    unit_snapshot character varying(30) NOT NULL,
    unit_cost_snapshot numeric(15,4) NOT NULL,
    subtotal_hpp numeric(15,2) NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT transaction_custom_details_quantity_check CHECK ((quantity > (0)::numeric)),
    CONSTRAINT transaction_custom_details_subtotal_hpp_check CHECK ((subtotal_hpp >= (0)::numeric)),
    CONSTRAINT transaction_custom_details_unit_cost_snapshot_check CHECK ((unit_cost_snapshot >= (0)::numeric))
);


ALTER TABLE public.transaction_custom_details OWNER TO postgres;

--
-- TOC entry 262 (class 1259 OID 18944)
-- Name: transaction_custom_details_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.transaction_custom_details ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.transaction_custom_details_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 252 (class 1259 OID 18774)
-- Name: transaction_details; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.transaction_details (
    id bigint NOT NULL,
    transaction_id bigint NOT NULL,
    product_id bigint NOT NULL,
    quantity numeric(15,3) NOT NULL,
    unit_price numeric(15,2) NOT NULL,
    subtotal numeric(15,2) NOT NULL,
    hpp_snapshot numeric(15,2) DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    base_hpp_snapshot numeric(15,2) DEFAULT 0 NOT NULL,
    CONSTRAINT transaction_details_hpp_snapshot_check CHECK ((hpp_snapshot >= (0)::numeric)),
    CONSTRAINT transaction_details_quantity_check CHECK ((quantity > (0)::numeric)),
    CONSTRAINT transaction_details_subtotal_check CHECK ((subtotal >= (0)::numeric)),
    CONSTRAINT transaction_details_unit_price_check CHECK ((unit_price >= (0)::numeric))
);


ALTER TABLE public.transaction_details OWNER TO postgres;

--
-- TOC entry 251 (class 1259 OID 18773)
-- Name: transaction_details_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.transaction_details ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.transaction_details_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 242 (class 1259 OID 18666)
-- Name: transaction_types; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.transaction_types (
    id bigint NOT NULL,
    code character varying(40) NOT NULL,
    name character varying(100) NOT NULL,
    transaction_group character varying(30) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    CONSTRAINT transaction_types_transaction_group_check CHECK (((transaction_group)::text = ANY ((ARRAY['SALE'::character varying, 'CAPITAL'::character varying, 'EXPENSE'::character varying, 'TRANSFER'::character varying, 'SAVING'::character varying, 'INVESTMENT'::character varying, 'ADJUSTMENT'::character varying])::text[])))
);


ALTER TABLE public.transaction_types OWNER TO postgres;

--
-- TOC entry 241 (class 1259 OID 18665)
-- Name: transaction_types_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.transaction_types ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.transaction_types_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 250 (class 1259 OID 18711)
-- Name: transactions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.transactions (
    id bigint NOT NULL,
    transaction_number character varying(50) NOT NULL,
    transaction_type_id bigint NOT NULL,
    outlet_id bigint,
    sales_channel_id bigint,
    expense_category_id bigint,
    source_account_id bigint,
    destination_account_id bigint,
    funding_source character varying(20),
    status character varying(20) DEFAULT 'DRAFT'::character varying NOT NULL,
    gross_amount numeric(15,2) DEFAULT 0 NOT NULL,
    platform_fee numeric(15,2) DEFAULT 0 NOT NULL,
    net_amount numeric(15,2) DEFAULT 0 NOT NULL,
    transaction_date timestamp with time zone DEFAULT now() NOT NULL,
    notes text,
    created_by bigint NOT NULL,
    updated_by bigint,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    funding_source_label character varying(150),
    external_reference character varying(150),
    CONSTRAINT transactions_check CHECK (((source_account_id IS NULL) OR (destination_account_id IS NULL) OR (source_account_id <> destination_account_id))),
    CONSTRAINT transactions_funding_source_check CHECK (((funding_source)::text = ANY ((ARRAY['INTERNAL'::character varying, 'EXTERNAL'::character varying])::text[]))),
    CONSTRAINT transactions_gross_amount_check CHECK ((gross_amount >= (0)::numeric)),
    CONSTRAINT transactions_net_amount_check CHECK ((net_amount >= (0)::numeric)),
    CONSTRAINT transactions_platform_fee_check CHECK ((platform_fee >= (0)::numeric)),
    CONSTRAINT transactions_status_check CHECK (((status)::text = ANY ((ARRAY['DRAFT'::character varying, 'COMPLETED'::character varying, 'CANCELLED'::character varying])::text[])))
);


ALTER TABLE public.transactions OWNER TO postgres;

--
-- TOC entry 249 (class 1259 OID 18710)
-- Name: transactions_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.transactions ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.transactions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 224 (class 1259 OID 18520)
-- Name: user_outlets; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.user_outlets (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    outlet_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.user_outlets OWNER TO postgres;

--
-- TOC entry 223 (class 1259 OID 18519)
-- Name: user_outlets_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.user_outlets ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.user_outlets_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 220 (class 1259 OID 18488)
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id bigint NOT NULL,
    role_id bigint NOT NULL,
    name character varying(150) NOT NULL,
    email character varying(255) NOT NULL,
    password_hash text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.users OWNER TO postgres;

--
-- TOC entry 219 (class 1259 OID 18487)
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

ALTER TABLE public.users ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 259 (class 1259 OID 18887)
-- Name: v_account_balances; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW public.v_account_balances AS
 SELECT a.id AS account_id,
    a.code AS account_code,
    a.name AS account_name,
    a.account_type,
    (a.opening_balance + COALESCE(sum(
        CASE
            WHEN (((t.status)::text = 'COMPLETED'::text) AND (t.transaction_date >= a.opening_balance_date) AND ((at.movement_type)::text = 'IN'::text)) THEN at.amount
            WHEN (((t.status)::text = 'COMPLETED'::text) AND (t.transaction_date >= a.opening_balance_date) AND ((at.movement_type)::text = 'OUT'::text)) THEN (- at.amount)
            ELSE (0)::numeric
        END), (0)::numeric)) AS current_balance
   FROM ((public.accounts a
     LEFT JOIN public.account_transactions at ON ((at.account_id = a.id)))
     LEFT JOIN public.transactions t ON ((t.id = at.transaction_id)))
  GROUP BY a.id, a.code, a.name, a.account_type, a.opening_balance, a.opening_balance_date;


ALTER VIEW public.v_account_balances OWNER TO postgres;

--
-- TOC entry 5295 (class 0 OID 18822)
-- Dependencies: 256
-- Data for Name: account_transactions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.account_transactions (id, transaction_id, account_id, movement_type, amount, created_by, created_at) FROM stdin;
\.


--
-- TOC entry 5285 (class 0 OID 18685)
-- Dependencies: 246
-- Data for Name: accounts; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.accounts (id, code, name, account_type, opening_balance, opening_balance_date, is_active, created_at, updated_at) FROM stdin;
1	CASH	Kas Tunai	CASH	0.00	2026-12-03 22:06:25.872742+07	t	2026-12-03 22:06:25.872742+07	2026-12-03 22:06:25.872742+07
2	BANK	Rekening Bank	BANK	0.00	2026-12-03 22:06:25.872742+07	t	2026-12-03 22:06:25.872742+07	2026-12-03 22:06:25.872742+07
3	QRIS	Saldo QRIS	QRIS	0.00	2026-12-03 22:06:25.872742+07	t	2026-12-03 22:06:25.872742+07	2026-12-03 22:06:25.872742+07
\.


--
-- TOC entry 5265 (class 0 OID 18539)
-- Dependencies: 226
-- Data for Name: categories; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.categories (id, name, created_at) FROM stdin;
\.


--
-- TOC entry 5287 (class 0 OID 18699)
-- Dependencies: 248
-- Data for Name: expense_categories; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.expense_categories (id, name, description, is_active, created_at) FROM stdin;
1	Bahan Baku	Pembelian bahan baku produksi	t	2026-12-03 22:32:22.143351+07
2	Operasional	Biaya operasional usaha	t	2026-12-03 22:32:22.143351+07
3	Transportasi	Biaya transportasi dan pengiriman	t	2026-12-03 22:32:22.143351+07
4	Kemasan	Plastik, box, stiker, dan kemasan	t	2026-12-03 22:32:22.143351+07
5	Peralatan	Pembelian dan perawatan peralatan	t	2026-12-03 22:32:22.143351+07
6	Pemasaran	Promosi dan pemasaran	t	2026-12-03 22:32:22.143351+07
7	Lain-lain	Pengeluaran lainnya	t	2026-12-03 22:32:22.143351+07
\.


--
-- TOC entry 5275 (class 0 OID 18615)
-- Dependencies: 236
-- Data for Name: ingredients; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.ingredients (id, code, name, unit, latest_unit_cost, is_active, created_at, updated_at) FROM stdin;
\.


--
-- TOC entry 5269 (class 0 OID 18565)
-- Dependencies: 230
-- Data for Name: outlet_products; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.outlet_products (id, outlet_id, product_id, is_available) FROM stdin;
\.


--
-- TOC entry 5261 (class 0 OID 18506)
-- Dependencies: 222
-- Data for Name: outlets; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.outlets (id, code, name, outlet_type, address, is_active, created_at, updated_at) FROM stdin;
1	PUSAT	Warung Jajanan Kiyaku	CENTRAL	\N	t	2026-12-03 22:34:15.280193+07	2026-12-03 22:34:15.280193+07
2	CFD-IBRAHIM-ADJIE	CFD Jl. Ibrahim Adjie	BRANCH	\N	t	2026-12-03 22:35:10.549778+07	2026-12-03 22:35:10.549778+07
3	CFD-KERKOF-1	CFD Kerkof 1	BRANCH	\N	t	2026-12-03 22:35:10.549778+07	2026-12-03 22:35:10.549778+07
4	CFD-KERKOF-2	CFD Kerkof 2	BRANCH	\N	t	2026-12-03 22:35:10.549778+07	2026-12-03 22:35:10.549778+07
\.


--
-- TOC entry 5283 (class 0 OID 18676)
-- Dependencies: 244
-- Data for Name: payment_methods; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.payment_methods (id, code, name, is_active) FROM stdin;
1	CASH	Tunai	t
2	BANK_TRANSFER	Transfer Bank	t
3	QRIS	QRIS	t
4	OTHER	Lainnya	t
\.


--
-- TOC entry 5293 (class 0 OID 18796)
-- Dependencies: 254
-- Data for Name: payments; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.payments (id, transaction_id, payment_method_id, account_id, amount, paid_at, created_at) FROM stdin;
\.


--
-- TOC entry 5299 (class 0 OID 18920)
-- Dependencies: 261
-- Data for Name: product_custom_components; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.product_custom_components (id, product_id, ingredient_id, component_name, unit, unit_cost, is_active, sort_order, created_at, updated_at) FROM stdin;
\.


--
-- TOC entry 5273 (class 0 OID 18594)
-- Dependencies: 234
-- Data for Name: product_prices; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.product_prices (id, product_id, sales_channel_id, price, created_at, updated_at) FROM stdin;
\.


--
-- TOC entry 5279 (class 0 OID 18647)
-- Dependencies: 240
-- Data for Name: product_recipe_details; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.product_recipe_details (id, recipe_id, ingredient_id, quantity, unit) FROM stdin;
\.


--
-- TOC entry 5277 (class 0 OID 18628)
-- Dependencies: 238
-- Data for Name: product_recipes; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.product_recipes (id, product_id, version, yield_quantity, yield_unit, effective_from, effective_until, is_active, created_at, updated_at) FROM stdin;
\.


--
-- TOC entry 5267 (class 0 OID 18548)
-- Dependencies: 228
-- Data for Name: products; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.products (id, category_id, sku, name, unit, is_active, created_at, updated_at, hpp_method) FROM stdin;
\.


--
-- TOC entry 5257 (class 0 OID 18480)
-- Dependencies: 218
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.roles (id, code, name) FROM stdin;
1	ADMIN_PUSAT	Admin Pusat
2	KASIR	Kasir
\.


--
-- TOC entry 5271 (class 0 OID 18584)
-- Dependencies: 232
-- Data for Name: sales_channels; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.sales_channels (id, code, name, is_online, is_active) FROM stdin;
1	OFFLINE	Penjualan Offline	f	t
2	WHATSAPP	WhatsApp	t	t
3	GOFOOD	GoFood	t	t
4	GRABFOOD	GrabFood	t	t
\.


--
-- TOC entry 5297 (class 0 OID 18848)
-- Dependencies: 258
-- Data for Name: transaction_audit_logs; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.transaction_audit_logs (id, transaction_id, user_id, action, old_values, new_values, created_at) FROM stdin;
\.


--
-- TOC entry 5301 (class 0 OID 18945)
-- Dependencies: 263
-- Data for Name: transaction_custom_details; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.transaction_custom_details (id, transaction_detail_id, product_custom_component_id, component_name_snapshot, quantity, unit_snapshot, unit_cost_snapshot, subtotal_hpp, created_at) FROM stdin;
\.


--
-- TOC entry 5291 (class 0 OID 18774)
-- Dependencies: 252
-- Data for Name: transaction_details; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.transaction_details (id, transaction_id, product_id, quantity, unit_price, subtotal, hpp_snapshot, created_at, base_hpp_snapshot) FROM stdin;
\.


--
-- TOC entry 5281 (class 0 OID 18666)
-- Dependencies: 242
-- Data for Name: transaction_types; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.transaction_types (id, code, name, transaction_group, is_active) FROM stdin;
1	SALE	Penjualan	SALE	t
2	INITIAL_CAPITAL	Modal Awal	CAPITAL	t
3	ADDITIONAL_CAPITAL	Tambahan Modal	CAPITAL	t
4	EXPENSE	Pengeluaran	EXPENSE	t
5	ACCOUNT_TRANSFER	Transfer Antar Akun	TRANSFER	t
6	SAVING	Tabungan	SAVING	t
7	INVESTMENT	Investasi	INVESTMENT	t
8	BALANCE_ADJUSTMENT	Penyesuaian Saldo	ADJUSTMENT	t
\.


--
-- TOC entry 5289 (class 0 OID 18711)
-- Dependencies: 250
-- Data for Name: transactions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.transactions (id, transaction_number, transaction_type_id, outlet_id, sales_channel_id, expense_category_id, source_account_id, destination_account_id, funding_source, status, gross_amount, platform_fee, net_amount, transaction_date, notes, created_by, updated_by, created_at, updated_at, funding_source_label, external_reference) FROM stdin;
\.


--
-- TOC entry 5263 (class 0 OID 18520)
-- Dependencies: 224
-- Data for Name: user_outlets; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.user_outlets (id, user_id, outlet_id, created_at) FROM stdin;
\.


--
-- TOC entry 5259 (class 0 OID 18488)
-- Dependencies: 220
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.users (id, role_id, name, email, password_hash, is_active, created_at, updated_at) FROM stdin;
\.


--
-- TOC entry 5307 (class 0 OID 0)
-- Dependencies: 255
-- Name: account_transactions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.account_transactions_id_seq', 15, true);


--
-- TOC entry 5308 (class 0 OID 0)
-- Dependencies: 245
-- Name: accounts_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.accounts_id_seq', 3, true);


--
-- TOC entry 5309 (class 0 OID 0)
-- Dependencies: 225
-- Name: categories_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.categories_id_seq', 1, true);


--
-- TOC entry 5310 (class 0 OID 0)
-- Dependencies: 247
-- Name: expense_categories_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.expense_categories_id_seq', 7, true);


--
-- TOC entry 5311 (class 0 OID 0)
-- Dependencies: 235
-- Name: ingredients_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.ingredients_id_seq', 10, true);


--
-- TOC entry 5312 (class 0 OID 0)
-- Dependencies: 229
-- Name: outlet_products_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.outlet_products_id_seq', 1, false);


--
-- TOC entry 5313 (class 0 OID 0)
-- Dependencies: 221
-- Name: outlets_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.outlets_id_seq', 4, true);


--
-- TOC entry 5314 (class 0 OID 0)
-- Dependencies: 243
-- Name: payment_methods_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.payment_methods_id_seq', 4, true);


--
-- TOC entry 5315 (class 0 OID 0)
-- Dependencies: 253
-- Name: payments_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.payments_id_seq', 5, true);


--
-- TOC entry 5316 (class 0 OID 0)
-- Dependencies: 260
-- Name: product_custom_components_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.product_custom_components_id_seq', 4, true);


--
-- TOC entry 5317 (class 0 OID 0)
-- Dependencies: 233
-- Name: product_prices_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.product_prices_id_seq', 1, false);


--
-- TOC entry 5318 (class 0 OID 0)
-- Dependencies: 239
-- Name: product_recipe_details_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.product_recipe_details_id_seq', 8, true);


--
-- TOC entry 5319 (class 0 OID 0)
-- Dependencies: 237
-- Name: product_recipes_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.product_recipes_id_seq', 5, true);


--
-- TOC entry 5320 (class 0 OID 0)
-- Dependencies: 227
-- Name: products_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.products_id_seq', 5, true);


--
-- TOC entry 5321 (class 0 OID 0)
-- Dependencies: 217
-- Name: roles_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.roles_id_seq', 2, true);


--
-- TOC entry 5322 (class 0 OID 0)
-- Dependencies: 231
-- Name: sales_channels_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.sales_channels_id_seq', 4, true);


--
-- TOC entry 5323 (class 0 OID 0)
-- Dependencies: 257
-- Name: transaction_audit_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.transaction_audit_logs_id_seq', 19, true);


--
-- TOC entry 5324 (class 0 OID 0)
-- Dependencies: 262
-- Name: transaction_custom_details_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.transaction_custom_details_id_seq', 8, true);


--
-- TOC entry 5325 (class 0 OID 0)
-- Dependencies: 251
-- Name: transaction_details_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.transaction_details_id_seq', 8, true);


--
-- TOC entry 5326 (class 0 OID 0)
-- Dependencies: 241
-- Name: transaction_types_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.transaction_types_id_seq', 8, true);


--
-- TOC entry 5327 (class 0 OID 0)
-- Dependencies: 249
-- Name: transactions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.transactions_id_seq', 15, true);


--
-- TOC entry 5328 (class 0 OID 0)
-- Dependencies: 223
-- Name: user_outlets_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.user_outlets_id_seq', 1, false);


--
-- TOC entry 5329 (class 0 OID 0)
-- Dependencies: 219
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.users_id_seq', 4, true);


--
-- TOC entry 5038 (class 2606 OID 18829)
-- Name: account_transactions account_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.account_transactions
    ADD CONSTRAINT account_transactions_pkey PRIMARY KEY (id);


--
-- TOC entry 5040 (class 2606 OID 18831)
-- Name: account_transactions account_transactions_transaction_id_account_id_movement_typ_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.account_transactions
    ADD CONSTRAINT account_transactions_transaction_id_account_id_movement_typ_key UNIQUE (transaction_id, account_id, movement_type);


--
-- TOC entry 5014 (class 2606 OID 18697)
-- Name: accounts accounts_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_code_key UNIQUE (code);


--
-- TOC entry 5016 (class 2606 OID 18695)
-- Name: accounts accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);


--
-- TOC entry 4970 (class 2606 OID 18546)
-- Name: categories categories_name_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_name_key UNIQUE (name);


--
-- TOC entry 4972 (class 2606 OID 18544)
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);


--
-- TOC entry 5018 (class 2606 OID 18709)
-- Name: expense_categories expense_categories_name_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expense_categories
    ADD CONSTRAINT expense_categories_name_key UNIQUE (name);


--
-- TOC entry 5020 (class 2606 OID 18707)
-- Name: expense_categories expense_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.expense_categories
    ADD CONSTRAINT expense_categories_pkey PRIMARY KEY (id);


--
-- TOC entry 4992 (class 2606 OID 18626)
-- Name: ingredients ingredients_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ingredients
    ADD CONSTRAINT ingredients_code_key UNIQUE (code);


--
-- TOC entry 4994 (class 2606 OID 18624)
-- Name: ingredients ingredients_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ingredients
    ADD CONSTRAINT ingredients_pkey PRIMARY KEY (id);


--
-- TOC entry 4979 (class 2606 OID 18572)
-- Name: outlet_products outlet_products_outlet_id_product_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.outlet_products
    ADD CONSTRAINT outlet_products_outlet_id_product_id_key UNIQUE (outlet_id, product_id);


--
-- TOC entry 4981 (class 2606 OID 18570)
-- Name: outlet_products outlet_products_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.outlet_products
    ADD CONSTRAINT outlet_products_pkey PRIMARY KEY (id);


--
-- TOC entry 4960 (class 2606 OID 18518)
-- Name: outlets outlets_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.outlets
    ADD CONSTRAINT outlets_code_key UNIQUE (code);


--
-- TOC entry 4962 (class 2606 OID 18516)
-- Name: outlets outlets_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.outlets
    ADD CONSTRAINT outlets_pkey PRIMARY KEY (id);


--
-- TOC entry 5010 (class 2606 OID 18683)
-- Name: payment_methods payment_methods_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.payment_methods
    ADD CONSTRAINT payment_methods_code_key UNIQUE (code);


--
-- TOC entry 5012 (class 2606 OID 18681)
-- Name: payment_methods payment_methods_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.payment_methods
    ADD CONSTRAINT payment_methods_pkey PRIMARY KEY (id);


--
-- TOC entry 5034 (class 2606 OID 18803)
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- TOC entry 5036 (class 2606 OID 18805)
-- Name: payments payments_transaction_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_transaction_id_key UNIQUE (transaction_id);


--
-- TOC entry 5048 (class 2606 OID 18930)
-- Name: product_custom_components product_custom_components_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product_custom_components
    ADD CONSTRAINT product_custom_components_pkey PRIMARY KEY (id);


--
-- TOC entry 4988 (class 2606 OID 18601)
-- Name: product_prices product_prices_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product_prices
    ADD CONSTRAINT product_prices_pkey PRIMARY KEY (id);


--
-- TOC entry 4990 (class 2606 OID 18603)
-- Name: product_prices product_prices_product_id_sales_channel_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product_prices
    ADD CONSTRAINT product_prices_product_id_sales_channel_id_key UNIQUE (product_id, sales_channel_id);


--
-- TOC entry 5002 (class 2606 OID 18652)
-- Name: product_recipe_details product_recipe_details_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product_recipe_details
    ADD CONSTRAINT product_recipe_details_pkey PRIMARY KEY (id);


--
-- TOC entry 5004 (class 2606 OID 18654)
-- Name: product_recipe_details product_recipe_details_recipe_id_ingredient_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product_recipe_details
    ADD CONSTRAINT product_recipe_details_recipe_id_ingredient_id_key UNIQUE (recipe_id, ingredient_id);


--
-- TOC entry 4997 (class 2606 OID 18638)
-- Name: product_recipes product_recipes_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product_recipes
    ADD CONSTRAINT product_recipes_pkey PRIMARY KEY (id);


--
-- TOC entry 4999 (class 2606 OID 18640)
-- Name: product_recipes product_recipes_product_id_version_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product_recipes
    ADD CONSTRAINT product_recipes_product_id_version_key UNIQUE (product_id, version);


--
-- TOC entry 4975 (class 2606 OID 18556)
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);


--
-- TOC entry 4977 (class 2606 OID 18558)
-- Name: products products_sku_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_sku_key UNIQUE (sku);


--
-- TOC entry 4951 (class 2606 OID 18486)
-- Name: roles roles_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_code_key UNIQUE (code);


--
-- TOC entry 4953 (class 2606 OID 18484)
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- TOC entry 4983 (class 2606 OID 18592)
-- Name: sales_channels sales_channels_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sales_channels
    ADD CONSTRAINT sales_channels_code_key UNIQUE (code);


--
-- TOC entry 4985 (class 2606 OID 18590)
-- Name: sales_channels sales_channels_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sales_channels
    ADD CONSTRAINT sales_channels_pkey PRIMARY KEY (id);


--
-- TOC entry 5045 (class 2606 OID 18855)
-- Name: transaction_audit_logs transaction_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transaction_audit_logs
    ADD CONSTRAINT transaction_audit_logs_pkey PRIMARY KEY (id);


--
-- TOC entry 5053 (class 2606 OID 18953)
-- Name: transaction_custom_details transaction_custom_details_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transaction_custom_details
    ADD CONSTRAINT transaction_custom_details_pkey PRIMARY KEY (id);


--
-- TOC entry 5031 (class 2606 OID 18784)
-- Name: transaction_details transaction_details_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transaction_details
    ADD CONSTRAINT transaction_details_pkey PRIMARY KEY (id);


--
-- TOC entry 5006 (class 2606 OID 18674)
-- Name: transaction_types transaction_types_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transaction_types
    ADD CONSTRAINT transaction_types_code_key UNIQUE (code);


--
-- TOC entry 5008 (class 2606 OID 18672)
-- Name: transaction_types transaction_types_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transaction_types
    ADD CONSTRAINT transaction_types_pkey PRIMARY KEY (id);


--
-- TOC entry 5026 (class 2606 OID 18730)
-- Name: transactions transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_pkey PRIMARY KEY (id);


--
-- TOC entry 5028 (class 2606 OID 18732)
-- Name: transactions transactions_transaction_number_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_transaction_number_key UNIQUE (transaction_number);


--
-- TOC entry 5050 (class 2606 OID 18932)
-- Name: product_custom_components uq_custom_component_product_name; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product_custom_components
    ADD CONSTRAINT uq_custom_component_product_name UNIQUE (product_id, component_name);


--
-- TOC entry 5055 (class 2606 OID 18955)
-- Name: transaction_custom_details uq_transaction_custom_component; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transaction_custom_details
    ADD CONSTRAINT uq_transaction_custom_component UNIQUE (transaction_detail_id, product_custom_component_id);


--
-- TOC entry 4966 (class 2606 OID 18525)
-- Name: user_outlets user_outlets_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_outlets
    ADD CONSTRAINT user_outlets_pkey PRIMARY KEY (id);


--
-- TOC entry 4968 (class 2606 OID 18527)
-- Name: user_outlets user_outlets_user_id_outlet_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_outlets
    ADD CONSTRAINT user_outlets_user_id_outlet_id_key UNIQUE (user_id, outlet_id);


--
-- TOC entry 4956 (class 2606 OID 18499)
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- TOC entry 4958 (class 2606 OID 18497)
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- TOC entry 5041 (class 1259 OID 18884)
-- Name: idx_account_transactions_account; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_account_transactions_account ON public.account_transactions USING btree (account_id);


--
-- TOC entry 5042 (class 1259 OID 18885)
-- Name: idx_account_transactions_transaction; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_account_transactions_transaction ON public.account_transactions USING btree (transaction_id);


--
-- TOC entry 5043 (class 1259 OID 18886)
-- Name: idx_audit_logs_transaction; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_audit_logs_transaction ON public.transaction_audit_logs USING btree (transaction_id);


--
-- TOC entry 5046 (class 1259 OID 18966)
-- Name: idx_custom_components_product; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_custom_components_product ON public.product_custom_components USING btree (product_id);


--
-- TOC entry 5032 (class 1259 OID 18883)
-- Name: idx_payments_transaction; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_payments_transaction ON public.payments USING btree (transaction_id);


--
-- TOC entry 4986 (class 1259 OID 18875)
-- Name: idx_product_prices_product; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_product_prices_product ON public.product_prices USING btree (product_id);


--
-- TOC entry 4995 (class 1259 OID 18876)
-- Name: idx_product_recipes_product; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_product_recipes_product ON public.product_recipes USING btree (product_id);


--
-- TOC entry 4973 (class 1259 OID 18874)
-- Name: idx_products_category; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_products_category ON public.products USING btree (category_id);


--
-- TOC entry 5000 (class 1259 OID 18877)
-- Name: idx_recipe_details_recipe; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_recipe_details_recipe ON public.product_recipe_details USING btree (recipe_id);


--
-- TOC entry 5051 (class 1259 OID 18967)
-- Name: idx_transaction_custom_detail; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_transaction_custom_detail ON public.transaction_custom_details USING btree (transaction_detail_id);


--
-- TOC entry 5029 (class 1259 OID 18882)
-- Name: idx_transaction_details_transaction; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_transaction_details_transaction ON public.transaction_details USING btree (transaction_id);


--
-- TOC entry 5021 (class 1259 OID 18879)
-- Name: idx_transactions_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_transactions_date ON public.transactions USING btree (transaction_date);


--
-- TOC entry 5022 (class 1259 OID 18881)
-- Name: idx_transactions_outlet; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_transactions_outlet ON public.transactions USING btree (outlet_id);


--
-- TOC entry 5023 (class 1259 OID 18880)
-- Name: idx_transactions_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_transactions_status ON public.transactions USING btree (status);


--
-- TOC entry 5024 (class 1259 OID 18878)
-- Name: idx_transactions_type; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_transactions_type ON public.transactions USING btree (transaction_type_id);


--
-- TOC entry 4963 (class 1259 OID 18873)
-- Name: idx_user_outlets_outlet; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_user_outlets_outlet ON public.user_outlets USING btree (outlet_id);


--
-- TOC entry 4964 (class 1259 OID 18872)
-- Name: idx_user_outlets_user; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_user_outlets_user ON public.user_outlets USING btree (user_id);


--
-- TOC entry 4954 (class 1259 OID 18871)
-- Name: idx_users_role; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_users_role ON public.users USING btree (role_id);


--
-- TOC entry 5106 (class 2620 OID 18977)
-- Name: product_custom_components trg_product_custom_components_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_product_custom_components_updated_at BEFORE UPDATE ON public.product_custom_components FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- TOC entry 5104 (class 2620 OID 18907)
-- Name: account_transactions trg_protect_account_transactions; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_protect_account_transactions BEFORE INSERT OR DELETE OR UPDATE ON public.account_transactions FOR EACH ROW EXECUTE FUNCTION public.fn_protect_transaction_children();


--
-- TOC entry 5105 (class 2620 OID 18913)
-- Name: transaction_audit_logs trg_protect_audit_logs; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_protect_audit_logs BEFORE DELETE OR UPDATE ON public.transaction_audit_logs FOR EACH ROW EXECUTE FUNCTION public.fn_protect_audit_logs();


--
-- TOC entry 5107 (class 2620 OID 18974)
-- Name: transaction_custom_details trg_protect_custom_transaction_detail; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_protect_custom_transaction_detail BEFORE INSERT OR DELETE OR UPDATE ON public.transaction_custom_details FOR EACH ROW EXECUTE FUNCTION public.fn_protect_custom_transaction_detail();


--
-- TOC entry 5096 (class 2620 OID 18916)
-- Name: transactions trg_protect_final_transaction; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_protect_final_transaction BEFORE DELETE OR UPDATE ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.fn_protect_final_transaction();


--
-- TOC entry 5103 (class 2620 OID 18908)
-- Name: payments trg_protect_payments; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_protect_payments BEFORE INSERT OR DELETE OR UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.fn_protect_transaction_children();


--
-- TOC entry 5101 (class 2620 OID 18909)
-- Name: transaction_details trg_protect_transaction_details; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_protect_transaction_details BEFORE INSERT OR DELETE OR UPDATE ON public.transaction_details FOR EACH ROW EXECUTE FUNCTION public.fn_protect_transaction_children();


--
-- TOC entry 5108 (class 2620 OID 18976)
-- Name: transaction_custom_details trg_recalculate_custom_hpp; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_recalculate_custom_hpp AFTER INSERT OR DELETE OR UPDATE ON public.transaction_custom_details FOR EACH ROW EXECUTE FUNCTION public.fn_recalculate_custom_hpp();


--
-- TOC entry 5102 (class 2620 OID 18981)
-- Name: transaction_details trg_set_transaction_detail_base_hpp; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_set_transaction_detail_base_hpp BEFORE INSERT OR UPDATE OF product_id ON public.transaction_details FOR EACH ROW EXECUTE FUNCTION public.fn_set_transaction_detail_base_hpp();


--
-- TOC entry 5109 (class 2620 OID 18975)
-- Name: transaction_custom_details trg_snapshot_custom_component; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_snapshot_custom_component BEFORE INSERT OR UPDATE ON public.transaction_custom_details FOR EACH ROW EXECUTE FUNCTION public.fn_snapshot_custom_component();


--
-- TOC entry 5097 (class 2620 OID 18905)
-- Name: transactions trg_transaction_audit_log; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_transaction_audit_log AFTER INSERT OR UPDATE ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.fn_transaction_audit_log();


--
-- TOC entry 5095 (class 2620 OID 18899)
-- Name: accounts trg_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_updated_at BEFORE UPDATE ON public.accounts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- TOC entry 5093 (class 2620 OID 18897)
-- Name: ingredients trg_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_updated_at BEFORE UPDATE ON public.ingredients FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- TOC entry 5090 (class 2620 OID 18894)
-- Name: outlets trg_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_updated_at BEFORE UPDATE ON public.outlets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- TOC entry 5092 (class 2620 OID 18896)
-- Name: product_prices trg_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_updated_at BEFORE UPDATE ON public.product_prices FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- TOC entry 5094 (class 2620 OID 18898)
-- Name: product_recipes trg_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_updated_at BEFORE UPDATE ON public.product_recipes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- TOC entry 5091 (class 2620 OID 18895)
-- Name: products trg_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- TOC entry 5098 (class 2620 OID 18900)
-- Name: transactions trg_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_updated_at BEFORE UPDATE ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- TOC entry 5089 (class 2620 OID 18893)
-- Name: users trg_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- TOC entry 5099 (class 2620 OID 18915)
-- Name: transactions trg_validate_transaction_completion; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_validate_transaction_completion BEFORE INSERT OR UPDATE OF status ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.validate_transaction_completion();


--
-- TOC entry 5100 (class 2620 OID 18979)
-- Name: transactions trg_validate_transaction_hpp; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_validate_transaction_hpp BEFORE INSERT OR UPDATE OF status ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.fn_validate_transaction_hpp();


--
-- TOC entry 5080 (class 2606 OID 18837)
-- Name: account_transactions account_transactions_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.account_transactions
    ADD CONSTRAINT account_transactions_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id);


--
-- TOC entry 5081 (class 2606 OID 18842)
-- Name: account_transactions account_transactions_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.account_transactions
    ADD CONSTRAINT account_transactions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- TOC entry 5082 (class 2606 OID 18832)
-- Name: account_transactions account_transactions_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.account_transactions
    ADD CONSTRAINT account_transactions_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.transactions(id);


--
-- TOC entry 5060 (class 2606 OID 18573)
-- Name: outlet_products outlet_products_outlet_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.outlet_products
    ADD CONSTRAINT outlet_products_outlet_id_fkey FOREIGN KEY (outlet_id) REFERENCES public.outlets(id);


--
-- TOC entry 5061 (class 2606 OID 18578)
-- Name: outlet_products outlet_products_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.outlet_products
    ADD CONSTRAINT outlet_products_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id);


--
-- TOC entry 5077 (class 2606 OID 18816)
-- Name: payments payments_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id);


--
-- TOC entry 5078 (class 2606 OID 18811)
-- Name: payments payments_payment_method_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES public.payment_methods(id);


--
-- TOC entry 5079 (class 2606 OID 18806)
-- Name: payments payments_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.transactions(id);


--
-- TOC entry 5085 (class 2606 OID 18938)
-- Name: product_custom_components product_custom_components_ingredient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product_custom_components
    ADD CONSTRAINT product_custom_components_ingredient_id_fkey FOREIGN KEY (ingredient_id) REFERENCES public.ingredients(id);


--
-- TOC entry 5086 (class 2606 OID 18933)
-- Name: product_custom_components product_custom_components_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product_custom_components
    ADD CONSTRAINT product_custom_components_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id);


--
-- TOC entry 5062 (class 2606 OID 18604)
-- Name: product_prices product_prices_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product_prices
    ADD CONSTRAINT product_prices_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id);


--
-- TOC entry 5063 (class 2606 OID 18609)
-- Name: product_prices product_prices_sales_channel_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product_prices
    ADD CONSTRAINT product_prices_sales_channel_id_fkey FOREIGN KEY (sales_channel_id) REFERENCES public.sales_channels(id);


--
-- TOC entry 5065 (class 2606 OID 18660)
-- Name: product_recipe_details product_recipe_details_ingredient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product_recipe_details
    ADD CONSTRAINT product_recipe_details_ingredient_id_fkey FOREIGN KEY (ingredient_id) REFERENCES public.ingredients(id);


--
-- TOC entry 5066 (class 2606 OID 18655)
-- Name: product_recipe_details product_recipe_details_recipe_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product_recipe_details
    ADD CONSTRAINT product_recipe_details_recipe_id_fkey FOREIGN KEY (recipe_id) REFERENCES public.product_recipes(id);


--
-- TOC entry 5064 (class 2606 OID 18641)
-- Name: product_recipes product_recipes_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product_recipes
    ADD CONSTRAINT product_recipes_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id);


--
-- TOC entry 5059 (class 2606 OID 18559)
-- Name: products products_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id);


--
-- TOC entry 5083 (class 2606 OID 18856)
-- Name: transaction_audit_logs transaction_audit_logs_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transaction_audit_logs
    ADD CONSTRAINT transaction_audit_logs_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.transactions(id);


--
-- TOC entry 5084 (class 2606 OID 18861)
-- Name: transaction_audit_logs transaction_audit_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transaction_audit_logs
    ADD CONSTRAINT transaction_audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- TOC entry 5087 (class 2606 OID 18961)
-- Name: transaction_custom_details transaction_custom_details_product_custom_component_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transaction_custom_details
    ADD CONSTRAINT transaction_custom_details_product_custom_component_id_fkey FOREIGN KEY (product_custom_component_id) REFERENCES public.product_custom_components(id);


--
-- TOC entry 5088 (class 2606 OID 18956)
-- Name: transaction_custom_details transaction_custom_details_transaction_detail_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transaction_custom_details
    ADD CONSTRAINT transaction_custom_details_transaction_detail_id_fkey FOREIGN KEY (transaction_detail_id) REFERENCES public.transaction_details(id);


--
-- TOC entry 5075 (class 2606 OID 18790)
-- Name: transaction_details transaction_details_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transaction_details
    ADD CONSTRAINT transaction_details_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id);


--
-- TOC entry 5076 (class 2606 OID 18785)
-- Name: transaction_details transaction_details_transaction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transaction_details
    ADD CONSTRAINT transaction_details_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES public.transactions(id);


--
-- TOC entry 5067 (class 2606 OID 18763)
-- Name: transactions transactions_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- TOC entry 5068 (class 2606 OID 18758)
-- Name: transactions transactions_destination_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_destination_account_id_fkey FOREIGN KEY (destination_account_id) REFERENCES public.accounts(id);


--
-- TOC entry 5069 (class 2606 OID 18748)
-- Name: transactions transactions_expense_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_expense_category_id_fkey FOREIGN KEY (expense_category_id) REFERENCES public.expense_categories(id);


--
-- TOC entry 5070 (class 2606 OID 18738)
-- Name: transactions transactions_outlet_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_outlet_id_fkey FOREIGN KEY (outlet_id) REFERENCES public.outlets(id);


--
-- TOC entry 5071 (class 2606 OID 18743)
-- Name: transactions transactions_sales_channel_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_sales_channel_id_fkey FOREIGN KEY (sales_channel_id) REFERENCES public.sales_channels(id);


--
-- TOC entry 5072 (class 2606 OID 18753)
-- Name: transactions transactions_source_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_source_account_id_fkey FOREIGN KEY (source_account_id) REFERENCES public.accounts(id);


--
-- TOC entry 5073 (class 2606 OID 18733)
-- Name: transactions transactions_transaction_type_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_transaction_type_id_fkey FOREIGN KEY (transaction_type_id) REFERENCES public.transaction_types(id);


--
-- TOC entry 5074 (class 2606 OID 18768)
-- Name: transactions transactions_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id);


--
-- TOC entry 5057 (class 2606 OID 18533)
-- Name: user_outlets user_outlets_outlet_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_outlets
    ADD CONSTRAINT user_outlets_outlet_id_fkey FOREIGN KEY (outlet_id) REFERENCES public.outlets(id);


--
-- TOC entry 5058 (class 2606 OID 18528)
-- Name: user_outlets user_outlets_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_outlets
    ADD CONSTRAINT user_outlets_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- TOC entry 5056 (class 2606 OID 18500)
-- Name: users users_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id);


-- Completed on 2026-12-03 23:35:48

--
-- PostgreSQL database dump complete
--

\unrestrict KdhgotkzHY4LXmoc16KNM7s9Eg2jVS6dtJBsnY6uz4LcTte9S0IUzCMjU4lFJzT

