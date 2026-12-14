import { ConflictError, NotFoundError } from '../../shared/errors.js';
import { ingredientsRepository } from './ingredients.repository.js';

function mapIngredient(row) {
  return {
    id: String(row.id),
    code: row.code,
    name: row.name,
    unit: row.unit,
    latestUnitCost: Number(row.latestUnitCost ?? 0),
    latestUnitCostExact:
      row.latestUnitCostExact != null ? String(row.latestUnitCostExact) : String(row.latestUnitCost ?? '0'),
    isActive: Boolean(row.isActive),
  };
}

function generateIngredientCode(name) {
  const base = String(name)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 18);
  const suffix = String(Date.now()).slice(-6);
  return `ING_${base || 'ITEM'}_${suffix}`;
}

/**
 * List ingredients with pagination.
 * @param {{ isActive?: boolean, search?: string, limit: number, offset: number }} filters
 * @param {typeof ingredientsRepository} [repo]
 */
export async function listIngredients(filters, repo = ingredientsRepository) {
  const { rows, total } = await repo.findIngredients({
    isActive: filters.isActive,
    search: filters.search,
    limit: filters.limit,
    offset: filters.offset,
  });

  return {
    items: (rows || []).map(mapIngredient),
    pagination: {
      total,
      limit: filters.limit,
      offset: filters.offset,
    },
  };
}

/**
 * Get ingredient detail by BIGINT ID.
 * @param {string} ingredientId
 * @param {typeof ingredientsRepository} [repo]
 */
export async function getIngredientById(ingredientId, repo = ingredientsRepository) {
  const row = await repo.findIngredientById(String(ingredientId));
  if (!row) {
    throw new NotFoundError('Ingredient not found');
  }
  return mapIngredient(row);
}

export async function createIngredient(payload, repo = ingredientsRepository) {
  const duplicateName = await repo.findIngredientByName(payload.name);
  if (duplicateName) {
    throw new ConflictError(`Ingredient "${payload.name}" already exists`);
  }

  const code = (payload.code || generateIngredientCode(payload.name)).toUpperCase();
  try {
    const created = await repo.createIngredient({
      code,
      name: payload.name,
      unit: payload.unit,
      latestUnitCost: payload.latestUnitCost ?? '0.0000',
      isActive: payload.isActive ?? true,
    });
    return mapIngredient(created);
  } catch (err) {
    if (err?.code === '23505') {
      throw new ConflictError('Ingredient code already exists');
    }
    throw err;
  }
}

export async function updateIngredient(ingredientId, payload, repo = ingredientsRepository) {
  const existing = await repo.findIngredientById(String(ingredientId));
  if (!existing) {
    throw new NotFoundError('Ingredient not found');
  }

  if (payload.name !== undefined) {
    const duplicateName = await repo.findIngredientByName(payload.name, String(ingredientId));
    if (duplicateName) {
      throw new ConflictError(`Ingredient "${payload.name}" already exists`);
    }
  }

  try {
    const updated = await repo.updateIngredient(String(ingredientId), {
      ...payload,
      code: payload.code ? payload.code.toUpperCase() : undefined,
    });
    if (!updated) {
      throw new NotFoundError('Ingredient not found');
    }
    return mapIngredient(updated);
  } catch (err) {
    if (err?.code === '23505') {
      throw new ConflictError('Ingredient code already exists');
    }
    throw err;
  }
}

export async function deleteIngredient(ingredientId, repo = ingredientsRepository) {
  const existing = await repo.findIngredientById(String(ingredientId));
  if (!existing) {
    throw new NotFoundError('Ingredient not found');
  }

  const usage = await repo.getIngredientUsageCounts(String(ingredientId));
  if (usage.recipeDetailCount > 0 || usage.customComponentCount > 0) {
    throw new ConflictError(
      'Ingredient cannot be deleted because it is used in product recipes or custom components. Deactivate it instead.'
    );
  }

  try {
    const deleted = await repo.deleteIngredient(String(ingredientId));
    if (!deleted) {
      throw new NotFoundError('Ingredient not found');
    }
    return { deleted: true, id: String(ingredientId) };
  } catch (err) {
    if (err?.code === '23503') {
      throw new ConflictError('Ingredient is referenced by other records and cannot be deleted');
    }
    throw err;
  }
}
