import { AppError, ConflictError, NotFoundError, ValidationError } from '../../shared/errors.js';
import { recipesRepository } from './recipes.repository.js';

function getTodayJakartaDate() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function mapRecipe(row) {
  return {
    id: String(row.id),
    productId: String(row.productId),
    version: Number(row.version),
    yieldQuantity: Number(row.yieldQuantity),
    yieldQuantityExact:
      row.yieldQuantityExact != null ? String(row.yieldQuantityExact) : String(row.yieldQuantity),
    yieldUnit: row.yieldUnit,
    batchPackagingCost: Number(row.batchPackagingCost ?? 0),
    batchPackagingCostExact:
      row.batchPackagingCostExact != null ? String(row.batchPackagingCostExact) : '0.00',
    batchOperationalCost: Number(row.batchOperationalCost ?? 0),
    batchOperationalCostExact:
      row.batchOperationalCostExact != null ? String(row.batchOperationalCostExact) : '0.00',
    effectiveFrom: row.effectiveFrom,
    effectiveUntil: row.effectiveUntil ?? null,
    isActive: Boolean(row.isActive),
  };
}

function mapRecipeDetail(row) {
  return {
    id: String(row.id),
    ingredientId: String(row.ingredientId),
    code: row.code,
    name: row.name,
    quantity: Number(row.quantity),
    quantityExact: row.quantityExact != null ? String(row.quantityExact) : String(row.quantity),
    unit: row.unit,
    ingredientIsActive: Boolean(row.ingredientIsActive),
  };
}

function mapCustomComponent(row) {
  return {
    id: String(row.id),
    productId: String(row.productId),
    ingredientId: row.ingredientId != null ? String(row.ingredientId) : null,
    componentName: row.componentName,
    unit: row.unit,
    unitCost: Number(row.unitCost ?? 0),
    unitCostExact: row.unitCostExact != null ? String(row.unitCostExact) : String(row.unitCost ?? '0'),
    isActive: Boolean(row.isActive),
    sortOrder: Number(row.sortOrder ?? 0),
  };
}

export async function listProductRecipes(productId, repo = recipesRepository) {
  const product = await repo.findProductById(String(productId));
  if (!product) {
    throw new NotFoundError('Product not found');
  }

  const rows = (await repo.findRecipesByProductId(String(product.id))) || [];
  return {
    productId: String(product.id),
    recipes: rows.map(mapRecipe),
  };
}

export async function getProductRecipeDetail(productId, recipeId, repo = recipesRepository) {
  const product = await repo.findProductById(String(productId));
  if (!product) {
    throw new NotFoundError('Product not found');
  }

  const recipe = await repo.findRecipeById(String(product.id), String(recipeId));
  if (!recipe) {
    throw new NotFoundError('Recipe not found for this product');
  }

  const detailRows = (await repo.findRecipeDetails(String(recipe.id))) || [];
  return {
    ...mapRecipe(recipe),
    details: detailRows.map(mapRecipeDetail),
  };
}

export async function listProductCustomComponents(productId, filters, repo = recipesRepository) {
  const product = await repo.findProductById(String(productId));
  if (!product) {
    throw new NotFoundError('Product not found');
  }

  const rows =
    (await repo.findCustomComponents({
      productId: String(product.id),
      isActive: filters.isActive,
    })) || [];

  return {
    productId: String(product.id),
    components: rows.map(mapCustomComponent),
  };
}

export async function updateProductRecipeOverhead(
  productId,
  recipeId,
  payload,
  repo = recipesRepository
) {
  const product = await repo.findProductById(String(productId));
  if (!product) {
    throw new NotFoundError('Product not found');
  }

  const updated = await repo.updateRecipeOverheadCosts(String(product.id), String(recipeId), payload);
  if (!updated) {
    throw new NotFoundError('Recipe not found for this product');
  }

  return mapRecipe(updated);
}

export async function getProductBaseHpp(productId, date, repo = recipesRepository) {
  const product = await repo.findProductById(String(productId));
  if (!product) {
    throw new NotFoundError('Product not found');
  }

  const effectiveDate = date || getTodayJakartaDate();

  let result;
  try {
    result = await repo.calculateBaseHpp(String(product.id), effectiveDate);
  } catch (err) {
    if (err?.code === 'P0001') {
      throw new AppError(
        422,
        'ERR_HPP_001',
        'Active recipe has missing details or inactive ingredients'
      );
    }
    throw err;
  }

  const baseResponse = {
    productId: String(product.id),
    hppMethod: product.hppMethod,
    effectiveDate,
    hppScope: 'BASE_INGREDIENTS_ONLY',
    isFinalHpp: false,
    baseHpp: Number(result?.baseHpp ?? 0),
    baseHppExact:
      result?.baseHppExact != null ? String(result.baseHppExact) : String(result?.baseHpp ?? '0'),
  };

  if (result?.finalHppExact === undefined) {
    return baseResponse;
  }

  return {
    ...baseResponse,
    hppScope: product.hppMethod === 'FIXED' ? 'FINAL_PER_UNIT_FIXED' : 'BASE_PLUS_OVERHEAD_EXCL_CUSTOM',
    isFinalHpp: product.hppMethod === 'FIXED',
    packagingHpp: Number(result.packagingHpp ?? 0),
    packagingHppExact: String(result.packagingHppExact ?? '0.00'),
    operationalHpp: Number(result.operationalHpp ?? 0),
    operationalHppExact: String(result.operationalHppExact ?? '0.00'),
    finalHpp: Number(result.finalHpp ?? result.baseHpp ?? 0),
    finalHppExact: String(result.finalHppExact),
    batchPackagingCostExact: String(result.batchPackagingCostExact ?? '0.00'),
    batchOperationalCostExact: String(result.batchOperationalCostExact ?? '0.00'),
    yieldQuantityExact: String(result.yieldQuantityExact ?? '1.000'),
  };
}

export async function saveProductActiveRecipe(productId, payload, repo = recipesRepository) {
  const product = await repo.findProductById(String(productId));
  if (!product) {
    throw new NotFoundError('Product not found');
  }

  const seenIngredients = new Set();
  for (const item of payload.items || []) {
    if (seenIngredients.has(String(item.ingredientId))) {
      throw new ConflictError(`Duplicate ingredientId ${item.ingredientId} in recipe`);
    }
    seenIngredients.add(String(item.ingredientId));
  }

  try {
    const { recipe, details } = await repo.saveActiveRecipe(String(product.id), {
      ...payload,
      effectiveDate: getTodayJakartaDate(),
    });
    return {
      ...mapRecipe(recipe),
      details: (details || []).map(mapRecipeDetail),
    };
  } catch (err) {
    if (err?.code === '23503') {
      throw new ValidationError('One or more ingredientId values do not exist');
    }
    if (err?.code === '23505') {
      throw new ConflictError('Duplicate ingredient in recipe');
    }
    throw err;
  }
}

export async function syncProductCustomComponents(productId, components, repo = recipesRepository) {
  const product = await repo.findProductById(String(productId));
  if (!product) {
    throw new NotFoundError('Product not found');
  }

  try {
    const rows = (await repo.syncCustomComponents(String(product.id), components)) || [];
    return {
      productId: String(product.id),
      components: rows.map(mapCustomComponent),
    };
  } catch (err) {
    if (err?.code === '23503') {
      throw new ValidationError('One or more ingredientId values do not exist');
    }
    throw err;
  }
}
