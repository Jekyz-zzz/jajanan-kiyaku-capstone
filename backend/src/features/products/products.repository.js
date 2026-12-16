import { pool, query } from '../../shared/db.js';

export const productsRepository = {
  /**
   * List products with optional filters & pagination.
   * KASIR is strictly scoped to active products available in their assigned active outlets.
   * @param {{ role: string, userId: string, isActive?: boolean, categoryId?: string, search?: string, limit: number, offset: number }} params
   */
  async findProducts({ role, userId, isActive, categoryId, search, limit, offset }) {
    const conditions = [];
    const params = [];

    if (role !== 'ADMIN_PUSAT') {
      conditions.push('p.is_active = TRUE');
      params.push(String(userId));
      conditions.push(
        `EXISTS (
           SELECT 1
           FROM public.outlet_products op
           JOIN public.user_outlets uo ON uo.outlet_id = op.outlet_id
           JOIN public.outlets o ON o.id = op.outlet_id
           WHERE op.product_id = p.id
             AND op.is_available = TRUE
             AND o.is_active = TRUE
             AND uo.user_id = $${params.length}::bigint
         )`
      );
    }

    if (typeof isActive === 'boolean') {
      params.push(isActive);
      conditions.push(`p.is_active = $${params.length}`);
    }

    if (categoryId) {
      params.push(String(categoryId));
      conditions.push(`p.category_id = $${params.length}::bigint`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(p.name ILIKE $${params.length} OR p.sku ILIKE $${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows: countRows } = await query(
      `SELECT COUNT(*)::int AS total
       FROM public.products p
       ${whereClause}`,
      params
    );
    const total = countRows[0]?.total ?? 0;

    const dataParams = [...params, limit, offset];
    const limitIdx = dataParams.length - 1;
    const offsetIdx = dataParams.length;

    const { rows } = await query(
      `SELECT
         p.id::text AS id,
         p.category_id::text AS "categoryId",
         c.name AS "categoryName",
         p.sku,
         p.name,
         p.unit,
         p.hpp_method AS "hppMethod",
         p.item_type AS "itemType",
         p.variant AS variant,
         p.is_active AS "isActive"
       FROM public.products p
       LEFT JOIN public.categories c ON c.id = p.category_id
       ${whereClause}
       ORDER BY p.id ASC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      dataParams
    );

    return { rows, total };
  },

  /**
   * Fetch a single product by ID, scoped for KASIR to active products in assigned outlets.
   * @param {{ productId: string, role: string, userId: string }} params
   */
  async findProductById({ productId, role, userId }) {
    const conditions = ['p.id = $1::bigint'];
    const params = [String(productId)];

    if (role !== 'ADMIN_PUSAT') {
      conditions.push('p.is_active = TRUE');
      params.push(String(userId));
      conditions.push(
        `EXISTS (
           SELECT 1
           FROM public.outlet_products op
           JOIN public.user_outlets uo ON uo.outlet_id = op.outlet_id
           JOIN public.outlets o ON o.id = op.outlet_id
           WHERE op.product_id = p.id
             AND op.is_available = TRUE
             AND o.is_active = TRUE
             AND uo.user_id = $${params.length}::bigint
         )`
      );
    }

    const { rows } = await query(
      `SELECT
         p.id::text AS id,
         p.category_id::text AS "categoryId",
         c.name AS "categoryName",
         p.sku,
         p.name,
         p.unit,
         p.hpp_method AS "hppMethod",
         p.item_type AS "itemType",
         p.variant AS variant,
         p.is_active AS "isActive"
       FROM public.products p
       LEFT JOIN public.categories c ON c.id = p.category_id
       WHERE ${conditions.join(' AND ')}
       LIMIT 1`,
      params
    );

    return rows[0] ?? null;
  },

  /**
   * Fetch channel prices for a product from product_prices + sales_channels.
   * @param {string} productId
   */
  async findProductPrices(productId) {
    const { rows } = await query(
      `SELECT
         pp.id::text AS id,
         pp.product_id::text AS "productId",
         pp.sales_channel_id::text AS "salesChannelId",
         sc.code AS "salesChannelCode",
         sc.name AS "salesChannelName",
         sc.is_online AS "isOnline",
         pp.price::float8 AS price,
         pp.price::text AS "priceExact"
       FROM public.product_prices pp
       JOIN public.sales_channels sc ON sc.id = pp.sales_channel_id
       WHERE pp.product_id = $1::bigint
         AND sc.is_active = TRUE
       ORDER BY sc.id ASC`,
      [String(productId)]
    );
    return rows;
  },

  async findProductByName(name, excludeId = null, variant = undefined) {
    const params = [name.trim()];
    const conditions = ['LOWER(TRIM(name)) = LOWER(TRIM($1))'];

    if (excludeId) {
      params.push(String(excludeId));
      conditions.push(`id <> $${params.length}::bigint`);
    }

    if (variant !== undefined) {
      if (variant === null) {
        conditions.push('variant IS NULL');
      } else {
        params.push(String(variant).trim());
        conditions.push(`LOWER(TRIM(COALESCE(variant, ''))) = LOWER(TRIM($${params.length}))`);
      }

      const { rows } = await query(
        `SELECT id::text AS id, name, variant, item_type AS "itemType"
         FROM public.products
         WHERE ${conditions.join(' AND ')}
         LIMIT 1`,
        params
      );
      return rows[0] ?? null;
    }

    const { rows } = await query(
      `SELECT id::text AS id, name, variant, item_type AS "itemType"
       FROM public.products
       WHERE ${conditions.join(' AND ')}
       LIMIT 2`,
      params
    );

    if (rows.length !== 1) {
      return null;
    }
    return rows[0];
  },

  async resolveCategoryId(client, { categoryId, categoryName }) {
    if (categoryId) {
      const { rows } = await client.query(
        `SELECT id::text AS id FROM public.categories WHERE id = $1::bigint LIMIT 1`,
        [String(categoryId)]
      );
      return rows[0]?.id ?? null;
    }
    if (categoryName) {
      const { rows: existing } = await client.query(
        `SELECT id::text AS id
         FROM public.categories
         WHERE LOWER(TRIM(name)) = LOWER(TRIM($1))
         LIMIT 1`,
        [categoryName.trim()]
      );
      if (existing[0]) return existing[0].id;

      const { rows: inserted } = await client.query(
        `INSERT INTO public.categories (name) VALUES ($1) RETURNING id::text AS id`,
        [categoryName.trim()]
      );
      return inserted[0].id;
    }
    return null;
  },

  async upsertPricesWithClient(client, productId, prices = []) {
    if (!Array.isArray(prices) || prices.length === 0) return;
    for (const item of prices) {
      const { rows: channels } = await client.query(
        `SELECT id::text AS id FROM public.sales_channels WHERE UPPER(code) = UPPER($1) AND is_active = TRUE LIMIT 1`,
        [item.salesChannelCode]
      );
      if (!channels[0]) {
        const err = new Error(`Sales channel not found: ${item.salesChannelCode}`);
        err.code = 'CHANNEL_NOT_FOUND';
        throw err;
      }
      await client.query(
        `INSERT INTO public.product_prices (product_id, sales_channel_id, price)
         VALUES ($1::bigint, $2::bigint, $3::numeric(15,2))
         ON CONFLICT (product_id, sales_channel_id)
         DO UPDATE SET price = EXCLUDED.price, updated_at = NOW()`,
        [String(productId), String(channels[0].id), item.price]
      );
    }
  },

  async createProduct({
    sku,
    name,
    categoryId,
    categoryName,
    unit,
    hppMethod,
    itemType = 'MENU',
    variant = null,
    isActive = true,
    prices = [],
    outletIds,
  }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const resolvedCategoryId =
        categoryId || categoryName
          ? await this.resolveCategoryId(client, { categoryId, categoryName })
          : null;

      if (categoryId && !resolvedCategoryId) {
        const err = new Error('Category not found');
        err.code = 'CATEGORY_NOT_FOUND';
        throw err;
      }

      const { rows } = await client.query(
        `INSERT INTO public.products (category_id, sku, name, unit, hpp_method, item_type, variant, is_active)
         VALUES ($1::bigint, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id::text AS id`,
        [resolvedCategoryId, sku, name, unit, hppMethod, itemType, variant ?? null, Boolean(isActive)]
      );
      const productId = rows[0].id;

      if (Array.isArray(outletIds) && outletIds.length > 0) {
        for (const outletId of outletIds) {
          await client.query(
            `INSERT INTO public.outlet_products (outlet_id, product_id, is_available)
             VALUES ($1::bigint, $2::bigint, TRUE)
             ON CONFLICT (outlet_id, product_id) DO NOTHING`,
            [String(outletId), String(productId)]
          );
        }
      } else {
        await client.query(
          `INSERT INTO public.outlet_products (outlet_id, product_id, is_available)
           SELECT o.id, $1::bigint, TRUE
           FROM public.outlets o
           WHERE o.is_active = TRUE
           ON CONFLICT (outlet_id, product_id) DO NOTHING`,
          [String(productId)]
        );
      }

      await this.upsertPricesWithClient(client, productId, prices);

      await client.query('COMMIT');
      return await this.findProductById({ productId, role: 'ADMIN_PUSAT', userId: '0' });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  async updateProduct(productId, fields) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const sets = [];
      const params = [];

      if (fields.categoryId !== undefined || fields.categoryName !== undefined) {
        let resolvedCategoryId = null;
        if (fields.categoryId !== null && (fields.categoryId || fields.categoryName)) {
          resolvedCategoryId = await this.resolveCategoryId(client, {
            categoryId: fields.categoryId,
            categoryName: fields.categoryName,
          });
          if (fields.categoryId && !resolvedCategoryId) {
            const err = new Error('Category not found');
            err.code = 'CATEGORY_NOT_FOUND';
            throw err;
          }
        }
        params.push(resolvedCategoryId);
        sets.push(`category_id = $${params.length}::bigint`);
      }

      if (fields.sku !== undefined) {
        params.push(fields.sku);
        sets.push(`sku = $${params.length}`);
      }
      if (fields.name !== undefined) {
        params.push(fields.name);
        sets.push(`name = $${params.length}`);
      }
      if (fields.unit !== undefined) {
        params.push(fields.unit);
        sets.push(`unit = $${params.length}`);
      }
      if (fields.hppMethod !== undefined) {
        params.push(fields.hppMethod);
        sets.push(`hpp_method = $${params.length}`);
      }
      if (fields.itemType !== undefined) {
        params.push(fields.itemType);
        sets.push(`item_type = $${params.length}`);
      }
      if (fields.variant !== undefined) {
        params.push(fields.variant);
        sets.push(`variant = $${params.length}`);
      }
      if (fields.isActive !== undefined) {
        params.push(Boolean(fields.isActive));
        sets.push(`is_active = $${params.length}`);
      }

      if (sets.length > 0) {
        sets.push('updated_at = NOW()');
        params.push(String(productId));
        await client.query(
          `UPDATE public.products
           SET ${sets.join(', ')}
           WHERE id = $${params.length}::bigint`,
          params
        );
      }

      if (Array.isArray(fields.prices) && fields.prices.length > 0) {
        await this.upsertPricesWithClient(client, productId, fields.prices);
      }

      await client.query('COMMIT');
      return await this.findProductById({ productId, role: 'ADMIN_PUSAT', userId: '0' });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  async upsertProductPrices(productId, prices) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await this.upsertPricesWithClient(client, productId, prices);
      await client.query('COMMIT');
      return await this.findProductPrices(productId);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  async getProductTransactionCount(productId) {
    const { rows } = await query(
      `SELECT COUNT(*)::int AS total
       FROM public.transaction_details
       WHERE product_id = $1::bigint`,
      [String(productId)]
    );
    return rows[0]?.total ?? 0;
  },

  async deleteProduct(productId) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `DELETE FROM public.product_recipe_details
         WHERE recipe_id IN (SELECT id FROM public.product_recipes WHERE product_id = $1::bigint)`,
        [String(productId)]
      );
      await client.query(`DELETE FROM public.product_recipes WHERE product_id = $1::bigint`, [
        String(productId),
      ]);
      await client.query(`DELETE FROM public.product_custom_components WHERE product_id = $1::bigint`, [
        String(productId),
      ]);
      await client.query(`DELETE FROM public.product_prices WHERE product_id = $1::bigint`, [
        String(productId),
      ]);
      await client.query(`DELETE FROM public.outlet_products WHERE product_id = $1::bigint`, [
        String(productId),
      ]);
      const { rowCount } = await client.query(`DELETE FROM public.products WHERE id = $1::bigint`, [
        String(productId),
      ]);
      await client.query('COMMIT');
      return rowCount > 0;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },
};
