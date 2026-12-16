import { pool, query } from '../../shared/db.js';

export const recipesRepository = {
  /**
   * Fetch basic product identity and hpp_method.
   * @param {string} productId
   */
  async findProductById(productId) {
    const { rows } = await query(
      `SELECT id::text AS id, hpp_method AS "hppMethod"
       FROM public.products
       WHERE id = $1::bigint
       LIMIT 1`,
      [String(productId)]
    );
    return rows[0] ?? null;
  },

  /**
   * Fetch all recipe versions for a product.
   * @param {string} productId
   */
  async findRecipesByProductId(productId) {
    const { rows } = await query(
      `SELECT
         r.id::text AS id,
         r.product_id::text AS "productId",
         r.version,
         r.yield_quantity::float8 AS "yieldQuantity",
         r.yield_quantity::text AS "yieldQuantityExact",
         r.yield_unit AS "yieldUnit",
         r.batch_packaging_cost::float8 AS "batchPackagingCost",
         r.batch_packaging_cost::text AS "batchPackagingCostExact",
         r.batch_operational_cost::float8 AS "batchOperationalCost",
         r.batch_operational_cost::text AS "batchOperationalCostExact",
         r.effective_from::text AS "effectiveFrom",
         r.effective_until::text AS "effectiveUntil",
         r.is_active AS "isActive"
       FROM public.product_recipes r
       WHERE r.product_id = $1::bigint
       ORDER BY r.version DESC, r.id DESC`,
      [String(productId)]
    );
    return rows;
  },

  /**
   * Fetch a specific recipe ensuring it belongs to productId.
   * @param {string} productId
   * @param {string} recipeId
   */
  async findRecipeById(productId, recipeId) {
    const { rows } = await query(
      `SELECT
         r.id::text AS id,
         r.product_id::text AS "productId",
         r.version,
         r.yield_quantity::float8 AS "yieldQuantity",
         r.yield_quantity::text AS "yieldQuantityExact",
         r.yield_unit AS "yieldUnit",
         r.batch_packaging_cost::float8 AS "batchPackagingCost",
         r.batch_packaging_cost::text AS "batchPackagingCostExact",
         r.batch_operational_cost::float8 AS "batchOperationalCost",
         r.batch_operational_cost::text AS "batchOperationalCostExact",
         r.effective_from::text AS "effectiveFrom",
         r.effective_until::text AS "effectiveUntil",
         r.is_active AS "isActive"
       FROM public.product_recipes r
       WHERE r.id = $2::bigint
         AND r.product_id = $1::bigint
       LIMIT 1`,
      [String(productId), String(recipeId)]
    );
    return rows[0] ?? null;
  },

  /**
   * Update batch packaging/operational cost for a recipe belonging to productId.
   * @param {string} productId
   * @param {string} recipeId
   * @param {{ batchPackagingCost?: string, batchOperationalCost?: string }} payload
   */
  async updateRecipeOverheadCosts(productId, recipeId, { batchPackagingCost, batchOperationalCost }) {
    const sets = [];
    const params = [String(productId), String(recipeId)];

    if (batchPackagingCost !== undefined) {
      params.push(batchPackagingCost);
      sets.push(`batch_packaging_cost = $${params.length}::numeric(15,2)`);
    }
    if (batchOperationalCost !== undefined) {
      params.push(batchOperationalCost);
      sets.push(`batch_operational_cost = $${params.length}::numeric(15,2)`);
    }
    sets.push('updated_at = NOW()');

    const { rows } = await query(
      `UPDATE public.product_recipes
       SET ${sets.join(', ')}
       WHERE product_id = $1::bigint
         AND id = $2::bigint
       RETURNING
         id::text AS id,
         product_id::text AS "productId",
         version,
         yield_quantity::float8 AS "yieldQuantity",
         yield_quantity::text AS "yieldQuantityExact",
         yield_unit AS "yieldUnit",
         batch_packaging_cost::float8 AS "batchPackagingCost",
         batch_packaging_cost::text AS "batchPackagingCostExact",
         batch_operational_cost::float8 AS "batchOperationalCost",
         batch_operational_cost::text AS "batchOperationalCostExact",
         effective_from::text AS "effectiveFrom",
         effective_until::text AS "effectiveUntil",
         is_active AS "isActive"`,
      params
    );
    return rows[0] ?? null;
  },

  /**
   * Fetch ingredient details for a recipe.
   * @param {string} recipeId
   */
  async findRecipeDetails(recipeId) {
    const { rows } = await query(
      `SELECT
         d.id::text AS id,
         d.ingredient_id::text AS "ingredientId",
         i.code,
         i.name,
         d.quantity::float8 AS quantity,
         d.quantity::text AS "quantityExact",
         d.unit,
         i.is_active AS "ingredientIsActive"
       FROM public.product_recipe_details d
       JOIN public.ingredients i ON i.id = d.ingredient_id
       WHERE d.recipe_id = $1::bigint
       ORDER BY d.id ASC`,
      [String(recipeId)]
    );
    return rows;
  },

  /**
   * Fetch custom components for a product.
   * @param {{ productId: string, isActive?: boolean }} params
   */
  async findCustomComponents({ productId, isActive }) {
    const conditions = ['c.product_id = $1::bigint'];
    const params = [String(productId)];

    if (typeof isActive === 'boolean') {
      params.push(isActive);
      conditions.push(`c.is_active = $${params.length}`);
    }

    const { rows } = await query(
      `SELECT
         c.id::text AS id,
         c.product_id::text AS "productId",
         c.ingredient_id::text AS "ingredientId",
         c.component_name AS "componentName",
         c.unit,
         c.unit_cost::float8 AS "unitCost",
         c.unit_cost::text AS "unitCostExact",
         c.is_active AS "isActive",
         c.sort_order AS "sortOrder"
       FROM public.product_custom_components c
       WHERE ${conditions.join(' AND ')}
       ORDER BY c.sort_order ASC, c.id ASC`,
      params
    );
    return rows;
  },

  /**
   * Evaluate official PostgreSQL base HPP function for a product and date.
   * @param {string} productId
   * @param {string} targetDate
   */
  async calculateBaseHpp(productId, targetDate) {
    const { rows } = await query(
      `WITH hpp AS (
         SELECT COALESCE(public.fn_get_product_base_hpp($1::bigint, $2::date), 0)::numeric(15,2) AS base_val
       ),
       active_recipe AS (
         SELECT
           r.yield_quantity,
           r.batch_packaging_cost,
           r.batch_operational_cost
         FROM public.product_recipes r
         WHERE r.product_id = $1::bigint
           AND r.is_active = TRUE
           AND r.effective_from <= $2::date
           AND (r.effective_until IS NULL OR r.effective_until >= $2::date)
         ORDER BY r.version DESC
         LIMIT 1
       ),
       overhead AS (
         SELECT
           COALESCE(ar.yield_quantity, 1::numeric(15,3)) AS yield_qty,
           COALESCE(ar.batch_packaging_cost, 0::numeric(15,2)) AS batch_pkg,
           COALESCE(ar.batch_operational_cost, 0::numeric(15,2)) AS batch_ops,
           CASE
             WHEN ar.yield_quantity IS NOT NULL AND ar.yield_quantity > 0
             THEN ROUND(ar.batch_packaging_cost / ar.yield_quantity, 2)
             ELSE 0::numeric(15,2)
           END AS pkg_per_unit,
           CASE
             WHEN ar.yield_quantity IS NOT NULL AND ar.yield_quantity > 0
             THEN ROUND(ar.batch_operational_cost / ar.yield_quantity, 2)
             ELSE 0::numeric(15,2)
           END AS ops_per_unit
         FROM (SELECT 1) dummy
         LEFT JOIN active_recipe ar ON TRUE
       )
       SELECT
         h.base_val::float8 AS "baseHpp",
         h.base_val::text AS "baseHppExact",
         o.pkg_per_unit::float8 AS "packagingHpp",
         o.pkg_per_unit::text AS "packagingHppExact",
         o.ops_per_unit::float8 AS "operationalHpp",
         o.ops_per_unit::text AS "operationalHppExact",
         (h.base_val + o.pkg_per_unit + o.ops_per_unit)::float8 AS "finalHpp",
         (h.base_val + o.pkg_per_unit + o.ops_per_unit)::text AS "finalHppExact",
         o.batch_pkg::text AS "batchPackagingCostExact",
         o.batch_ops::text AS "batchOperationalCostExact",
         o.yield_qty::text AS "yieldQuantityExact"
       FROM hpp h
       CROSS JOIN overhead o`,
      [String(productId), targetDate]
    );
    return rows[0] ?? {
      baseHpp: 0,
      baseHppExact: '0.00',
      packagingHpp: 0,
      packagingHppExact: '0.00',
      operationalHpp: 0,
      operationalHppExact: '0.00',
      finalHpp: 0,
      finalHppExact: '0.00',
      batchPackagingCostExact: '0.00',
      batchOperationalCostExact: '0.00',
      yieldQuantityExact: '1.000',
    };
  },

  async saveActiveRecipe(
    productId,
    { yieldQuantity, yieldUnit, batchPackagingCost, batchOperationalCost, items, effectiveDate }
  ) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: activeRows } = await client.query(
        `SELECT id::text AS id
         FROM public.product_recipes
         WHERE product_id = $1::bigint AND is_active = TRUE
         ORDER BY version DESC, id DESC
         LIMIT 1`,
        [String(productId)]
      );

      let recipeId;
      if (activeRows[0]) {
        recipeId = activeRows[0].id;
        await client.query(
          `UPDATE public.product_recipes
           SET yield_quantity = $2::numeric(15,3),
               yield_unit = $3,
               batch_packaging_cost = $4::numeric(15,2),
               batch_operational_cost = $5::numeric(15,2),
               updated_at = NOW()
           WHERE id = $1::bigint`,
          [String(recipeId), yieldQuantity, yieldUnit, batchPackagingCost, batchOperationalCost]
        );
        await client.query(`DELETE FROM public.product_recipe_details WHERE recipe_id = $1::bigint`, [
          String(recipeId),
        ]);
      } else {
        const { rows: maxVerRows } = await client.query(
          `SELECT COALESCE(MAX(version), 0)::int AS "maxVersion"
           FROM public.product_recipes
           WHERE product_id = $1::bigint`,
          [String(productId)]
        );
        const nextVersion = (maxVerRows[0]?.maxVersion ?? 0) + 1;
        const { rows: inserted } = await client.query(
          `INSERT INTO public.product_recipes (
             product_id, version, yield_quantity, yield_unit,
             batch_packaging_cost, batch_operational_cost, effective_from, is_active
           )
           VALUES ($1::bigint, $2, $3::numeric(15,3), $4, $5::numeric(15,2), $6::numeric(15,2), $7::date, TRUE)
           RETURNING id::text AS id`,
          [
            String(productId),
            nextVersion,
            yieldQuantity,
            yieldUnit,
            batchPackagingCost,
            batchOperationalCost,
            effectiveDate,
          ]
        );
        recipeId = inserted[0].id;
      }

      for (const item of items) {
        await client.query(
          `INSERT INTO public.product_recipe_details (recipe_id, ingredient_id, quantity, unit)
           VALUES ($1::bigint, $2::bigint, $3::numeric(15,4), $4)`,
          [String(recipeId), String(item.ingredientId), item.quantity, item.unit]
        );
      }

      await client.query('COMMIT');
      const recipe = await this.findRecipeById(String(productId), String(recipeId));
      const details = await this.findRecipeDetails(String(recipeId));
      return { recipe, details };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  async syncCustomComponents(productId, components) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: existingRows } = await client.query(
        `SELECT id::text AS id
         FROM public.product_custom_components
         WHERE product_id = $1::bigint`,
        [String(productId)]
      );
      const existingIds = new Set(existingRows.map((r) => String(r.id)));
      const keptIds = new Set();

      for (let idx = 0; idx < components.length; idx += 1) {
        const comp = components[idx];
        const sortOrder = comp.sortOrder ?? idx;
        if (comp.id && existingIds.has(String(comp.id))) {
          keptIds.add(String(comp.id));
          await client.query(
            `UPDATE public.product_custom_components
             SET ingredient_id = $2::bigint,
                 component_name = $3,
                 unit = $4,
                 unit_cost = $5::numeric(15,4),
                 is_active = $6,
                 sort_order = $7,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1::bigint AND product_id = $8::bigint`,
            [
              String(comp.id),
              comp.ingredientId ? String(comp.ingredientId) : null,
              comp.componentName,
              comp.unit,
              comp.unitCost,
              Boolean(comp.isActive),
              sortOrder,
              String(productId),
            ]
          );
        } else {
          const { rows: inserted } = await client.query(
            `INSERT INTO public.product_custom_components (
               product_id, ingredient_id, component_name, unit, unit_cost, is_active, sort_order
             )
             VALUES ($1::bigint, $2::bigint, $3, $4, $5::numeric(15,4), $6, $7)
             RETURNING id::text AS id`,
            [
              String(productId),
              comp.ingredientId ? String(comp.ingredientId) : null,
              comp.componentName,
              comp.unit,
              comp.unitCost,
              Boolean(comp.isActive),
              sortOrder,
            ]
          );
          keptIds.add(String(inserted[0].id));
        }
      }

      for (const oldId of existingIds) {
        if (!keptIds.has(oldId)) {
          const { rows: refRows } = await client.query(
            `SELECT COUNT(*)::int AS cnt
             FROM public.transaction_custom_details
             WHERE product_custom_component_id = $1::bigint`,
            [oldId]
          );
          if ((refRows[0]?.cnt ?? 0) > 0) {
            await client.query(
              `UPDATE public.product_custom_components
               SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP
               WHERE id = $1::bigint`,
              [oldId]
            );
          } else {
            await client.query(
              `DELETE FROM public.product_custom_components WHERE id = $1::bigint`,
              [oldId]
            );
          }
        }
      }

      await client.query('COMMIT');
      return await this.findCustomComponents({ productId: String(productId) });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },
};
