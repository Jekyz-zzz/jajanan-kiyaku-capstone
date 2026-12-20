import { query } from '../../shared/db.js';

export const orderReaderRepository = {
  async findOutletById(outletId) {
    const { rows } = await query(
      `SELECT id::text AS id, is_active AS "isActive"
       FROM public.outlets
       WHERE id = $1::bigint`,
      [String(outletId)]
    );
    return rows[0] ?? null;
  },

  /**
   * List active products available at the target outlet (or user's outlets for KASIR).
   * Price uses the WHATSAPP channel, falling back to OFFLINE; NULL when neither exists.
   * @param {{ outletId?: string, userId?: string, role?: string }} [scope]
   */
  async findActiveMenu({ outletId, userId, role } = {}) {
    const params = [];
    let availabilityClause;

    if (outletId) {
      params.push(String(outletId));
      availabilityClause = `EXISTS (
        SELECT 1
        FROM public.outlet_products op
        JOIN public.outlets o ON o.id = op.outlet_id
        WHERE op.product_id = p.id
          AND op.is_available = TRUE
          AND o.is_active = TRUE
          AND op.outlet_id = $1::bigint
      )`;
    } else if (role === 'KASIR' && userId) {
      params.push(String(userId));
      availabilityClause = `EXISTS (
        SELECT 1
        FROM public.outlet_products op
        JOIN public.outlets o ON o.id = op.outlet_id
        JOIN public.user_outlets uo ON uo.outlet_id = op.outlet_id
        WHERE op.product_id = p.id
          AND op.is_available = TRUE
          AND o.is_active = TRUE
          AND uo.user_id = $1::bigint
      )`;
    } else {
      availabilityClause = `EXISTS (
        SELECT 1
        FROM public.outlet_products op
        JOIN public.outlets o ON o.id = op.outlet_id
        WHERE op.product_id = p.id
          AND op.is_available = TRUE
          AND o.is_active = TRUE
      )`;
    }

    const { rows } = await query(
      `SELECT
         p.id::text AS id,
         p.name AS nama,
         p.item_type AS jenis,
         c.name AS kelompok,
         p.variant AS varian,
         COALESCE(pw.price, po.price)::text AS harga
       FROM public.products p
       LEFT JOIN public.categories c ON c.id = p.category_id
       LEFT JOIN public.product_prices pw
         ON pw.product_id = p.id
        AND pw.sales_channel_id = (SELECT id FROM public.sales_channels WHERE code = 'WHATSAPP')
       LEFT JOIN public.product_prices po
         ON po.product_id = p.id
        AND po.sales_channel_id = (SELECT id FROM public.sales_channels WHERE code = 'OFFLINE')
       WHERE p.is_active = TRUE
         AND ${availabilityClause}
       ORDER BY p.id`,
      params
    );
    return rows;
  },

  /**
   * @param {{ penggunaId: string, teksAsli: string, hasilAi: object, versiModel: string }} params
   */
  async insertLog({ penggunaId, teksAsli, hasilAi, versiModel }) {
    const { rows } = await query(
      `INSERT INTO public.log_parse_pesanan (pengguna_id, teks_asli, hasil_ai, versi_model)
       VALUES ($1::bigint, $2, $3::jsonb, $4)
       RETURNING id::text AS id`,
      [String(penggunaId), teksAsli, JSON.stringify(hasilAi), versiModel]
    );
    return rows[0].id;
  },

  async findLogById(logId) {
    const { rows } = await query(
      `SELECT
         id::text AS id,
         nota_id::text AS "notaId",
         pengguna_id::text AS "penggunaId",
         versi_model AS "versiModel",
         dibuat_pada AS "dibuatPada"
       FROM public.log_parse_pesanan
       WHERE id = $1::bigint`,
      [String(logId)]
    );
    return rows[0] ?? null;
  },

  async findTransactionById(transactionId) {
    const { rows } = await query(
      `SELECT
         t.id::text AS id,
         t.outlet_id::text AS "outletId",
         t.status,
         tt.code AS "transactionTypeCode"
       FROM public.transactions t
       JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
       WHERE t.id = $1::bigint`,
      [String(transactionId)]
    );
    return rows[0] ?? null;
  },

  /**
   * @param {{ logId: string, hasilFinal: object, notaId?: string }} params
   */
  async updateLogFinal({ logId, hasilFinal, notaId }) {
    const { rows } = await query(
      `UPDATE public.log_parse_pesanan
       SET hasil_final = $2::jsonb,
           nota_id = COALESCE($3::bigint, nota_id)
       WHERE id = $1::bigint
       RETURNING
         id::text AS id,
         nota_id::text AS "notaId",
         pengguna_id::text AS "penggunaId",
         hasil_final AS "hasilFinal",
         versi_model AS "versiModel",
         dibuat_pada AS "dibuatPada"`,
      [String(logId), JSON.stringify(hasilFinal), notaId ?? null]
    );
    return rows[0] ?? null;
  },
};
