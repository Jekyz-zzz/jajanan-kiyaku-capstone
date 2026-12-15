import { query } from '../../shared/db.js';

export const ingredientsRepository = {
  /**
   * List ingredients with optional isActive/search filters and pagination.
   * @param {{ isActive?: boolean, search?: string, limit: number, offset: number }} params
   */
  async findIngredients({ isActive, search, limit, offset }) {
    const conditions = [];
    const params = [];

    if (typeof isActive === 'boolean') {
      params.push(isActive);
      conditions.push(`i.is_active = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(i.name ILIKE $${params.length} OR i.code ILIKE $${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows: countRows } = await query(
      `SELECT COUNT(*)::int AS total
       FROM public.ingredients i
       ${whereClause}`,
      params
    );
    const total = countRows[0]?.total ?? 0;

    const dataParams = [...params, limit, offset];
    const limitIdx = dataParams.length - 1;
    const offsetIdx = dataParams.length;

    const { rows } = await query(
      `SELECT
         i.id::text AS id,
         i.code,
         i.name,
         i.unit,
         i.latest_unit_cost::float8 AS "latestUnitCost",
         i.latest_unit_cost::text AS "latestUnitCostExact",
         i.is_active AS "isActive"
       FROM public.ingredients i
       ${whereClause}
       ORDER BY i.id ASC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      dataParams
    );

    return { rows, total };
  },

  /**
   * Fetch a single ingredient by BIGINT ID.
   * @param {string} ingredientId
   */
  async findIngredientById(ingredientId) {
    const { rows } = await query(
      `SELECT
         i.id::text AS id,
         i.code,
         i.name,
         i.unit,
         i.latest_unit_cost::float8 AS "latestUnitCost",
         i.latest_unit_cost::text AS "latestUnitCostExact",
         i.is_active AS "isActive"
       FROM public.ingredients i
       WHERE i.id = $1::bigint
       LIMIT 1`,
      [String(ingredientId)]
    );
    return rows[0] ?? null;
  },

  async findIngredientByName(name, excludeId = null) {
    const params = [name.trim()];
    let excludeClause = '';
    if (excludeId) {
      params.push(String(excludeId));
      excludeClause = `AND id <> $${params.length}::bigint`;
    }
    const { rows } = await query(
      `SELECT id::text AS id, name
       FROM public.ingredients
       WHERE LOWER(TRIM(name)) = LOWER(TRIM($1))
         ${excludeClause}
       LIMIT 1`,
      params
    );
    return rows[0] ?? null;
  },

  async createIngredient({ code, name, unit, latestUnitCost, isActive = true }) {
    const { rows } = await query(
      `INSERT INTO public.ingredients (code, name, unit, latest_unit_cost, is_active)
       VALUES ($1, $2, $3, $4::numeric(15,4), $5)
       RETURNING
         id::text AS id,
         code,
         name,
         unit,
         latest_unit_cost::float8 AS "latestUnitCost",
         latest_unit_cost::text AS "latestUnitCostExact",
         is_active AS "isActive"`,
      [code, name, unit, latestUnitCost, Boolean(isActive)]
    );
    return rows[0];
  },

  async updateIngredient(ingredientId, fields) {
    const sets = [];
    const params = [];

    if (fields.code !== undefined) {
      params.push(fields.code);
      sets.push(`code = $${params.length}`);
    }
    if (fields.name !== undefined) {
      params.push(fields.name);
      sets.push(`name = $${params.length}`);
    }
    if (fields.unit !== undefined) {
      params.push(fields.unit);
      sets.push(`unit = $${params.length}`);
    }
    if (fields.latestUnitCost !== undefined) {
      params.push(fields.latestUnitCost);
      sets.push(`latest_unit_cost = $${params.length}::numeric(15,4)`);
    }
    if (fields.isActive !== undefined) {
      params.push(Boolean(fields.isActive));
      sets.push(`is_active = $${params.length}`);
    }

    sets.push('updated_at = NOW()');
    params.push(String(ingredientId));

    const { rows } = await query(
      `UPDATE public.ingredients
       SET ${sets.join(', ')}
       WHERE id = $${params.length}::bigint
       RETURNING
         id::text AS id,
         code,
         name,
         unit,
         latest_unit_cost::float8 AS "latestUnitCost",
         latest_unit_cost::text AS "latestUnitCostExact",
         is_active AS "isActive"`,
      params
    );
    return rows[0] ?? null;
  },

  async getIngredientUsageCounts(ingredientId) {
    const { rows } = await query(
      `SELECT
         (SELECT COUNT(*)::int FROM public.product_recipe_details WHERE ingredient_id = $1::bigint) AS "recipeDetailCount",
         (SELECT COUNT(*)::int FROM public.product_custom_components WHERE ingredient_id = $1::bigint) AS "customComponentCount"`,
      [String(ingredientId)]
    );
    return rows[0] ?? { recipeDetailCount: 0, customComponentCount: 0 };
  },

  async deleteIngredient(ingredientId) {
    const { rowCount } = await query(
      `DELETE FROM public.ingredients WHERE id = $1::bigint`,
      [String(ingredientId)]
    );
    return rowCount > 0;
  },
};
