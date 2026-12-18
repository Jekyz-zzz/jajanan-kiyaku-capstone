import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors.js';
import { productsRepository } from './products.repository.js';

function mapProduct(row) {
  return {
    id: String(row.id),
    categoryId: row.categoryId != null ? String(row.categoryId) : null,
    categoryName: row.categoryName ?? null,
    sku: row.sku,
    name: row.name,
    unit: row.unit,
    hppMethod: row.hppMethod,
    itemType: row.itemType ?? 'MENU',
    variant: row.variant ?? null,
    isActive: Boolean(row.isActive),
  };
}

function generateSku(name) {
  const base = String(name)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 18);
  const suffix = String(Date.now()).slice(-6);
  return `PRD_${base || 'ITEM'}_${suffix}`;
}

function mapPrice(row) {
  return {
    id: String(row.id),
    productId: String(row.productId),
    salesChannelId: String(row.salesChannelId),
    salesChannelCode: row.salesChannelCode,
    salesChannelName: row.salesChannelName,
    isOnline: Boolean(row.isOnline),
    price: Number(row.price ?? 0),
    priceExact: row.priceExact != null ? String(row.priceExact) : String(row.price ?? '0'),
  };
}

/**
 * List products visible to the authenticated user.
 * @param {{ role: string, id: string }} user
 * @param {{ isActive?: boolean, categoryId?: string, search?: string, limit: number, offset: number }} filters
 * @param {typeof productsRepository} [repo]
 */
export async function listProducts(user, filters, repo = productsRepository) {
  const { rows, total } = await repo.findProducts({
    role: user.role,
    userId: String(user.id),
    isActive: filters.isActive,
    categoryId: filters.categoryId,
    search: filters.search,
    limit: filters.limit,
    offset: filters.offset,
  });

  return {
    items: (rows || []).map(mapProduct),
    pagination: {
      total,
      limit: filters.limit,
      offset: filters.offset,
    },
  };
}

/**
 * Get product detail if visible to the authenticated user.
 * @param {string} productId
 * @param {{ role: string, id: string }} user
 * @param {typeof productsRepository} [repo]
 */
export async function getProductById(productId, user, repo = productsRepository) {
  const row = await repo.findProductById({
    productId: String(productId),
    role: user.role,
    userId: String(user.id),
  });

  if (!row) {
    throw new NotFoundError('Product not found');
  }

  return mapProduct(row);
}

/**
 * Get sales-channel prices for a product if visible to the authenticated user.
 * @param {string} productId
 * @param {{ role: string, id: string }} user
 * @param {typeof productsRepository} [repo]
 */
export async function getProductPrices(productId, user, repo = productsRepository) {
  const product = await repo.findProductById({
    productId: String(productId),
    role: user.role,
    userId: String(user.id),
  });

  if (!product) {
    throw new NotFoundError('Product not found');
  }

  const priceRows = (await repo.findProductPrices(String(product.id))) || [];
  return {
    productId: String(product.id),
    prices: priceRows.map(mapPrice),
  };
}

export async function createProduct(payload, repo = productsRepository) {
  const targetVariant = payload.variant ?? null;
  const duplicateName = await repo.findProductByName(payload.name, null, targetVariant);
  if (duplicateName) {
    throw new ConflictError(`Product "${payload.name}" already exists`);
  }

  const sku = (payload.sku || generateSku(payload.name)).toUpperCase();
  try {
    const created = await repo.createProduct({
      sku,
      name: payload.name,
      categoryId: payload.categoryId,
      categoryName: payload.categoryName,
      unit: payload.unit ?? 'pcs',
      hppMethod: payload.hppMethod ?? 'FIXED',
      itemType: payload.itemType ?? 'MENU',
      variant: targetVariant,
      isActive: payload.isActive ?? true,
      prices: payload.prices ?? [],
      outletIds: payload.outletIds,
    });
    const prices = (await repo.findProductPrices(String(created.id))) || [];
    return {
      ...mapProduct(created),
      prices: prices.map(mapPrice),
    };
  } catch (err) {
    if (err?.code === '23505') {
      throw new ConflictError('Product SKU already exists');
    }
    if (err?.code === 'CATEGORY_NOT_FOUND' || err?.code === 'CHANNEL_NOT_FOUND') {
      throw new ValidationError(err.message);
    }
    throw err;
  }
}

export async function updateProduct(productId, payload, repo = productsRepository) {
  const existing = await repo.findProductById({
    productId: String(productId),
    role: 'ADMIN_PUSAT',
    userId: '0',
  });
  if (!existing) {
    throw new NotFoundError('Product not found');
  }

  if (payload.name !== undefined || payload.variant !== undefined) {
    const targetName = payload.name ?? existing.name;
    const targetVariant = payload.variant !== undefined ? payload.variant : (existing.variant ?? null);
    const duplicateName = await repo.findProductByName(targetName, String(productId), targetVariant);
    if (duplicateName) {
      throw new ConflictError(`Product "${targetName}" already exists`);
    }
  }

  try {
    const updated = await repo.updateProduct(String(productId), {
      ...payload,
      sku: payload.sku ? payload.sku.toUpperCase() : undefined,
    });
    const prices = (await repo.findProductPrices(String(productId))) || [];
    return {
      ...mapProduct(updated),
      prices: prices.map(mapPrice),
    };
  } catch (err) {
    if (err?.code === '23505') {
      throw new ConflictError('Product SKU already exists');
    }
    if (err?.code === 'CATEGORY_NOT_FOUND' || err?.code === 'CHANNEL_NOT_FOUND') {
      throw new ValidationError(err.message);
    }
    throw err;
  }
}

export async function updateProductStatus(productId, isActive, repo = productsRepository) {
  return updateProduct(productId, { isActive }, repo);
}

export async function upsertProductPrices(productId, prices, repo = productsRepository) {
  const existing = await repo.findProductById({
    productId: String(productId),
    role: 'ADMIN_PUSAT',
    userId: '0',
  });
  if (!existing) {
    throw new NotFoundError('Product not found');
  }

  try {
    const priceRows = (await repo.upsertProductPrices(String(productId), prices)) || [];
    return {
      productId: String(productId),
      prices: priceRows.map(mapPrice),
    };
  } catch (err) {
    if (err?.code === 'CHANNEL_NOT_FOUND') {
      throw new ValidationError(err.message);
    }
    throw err;
  }
}

export async function deleteProduct(productId, repo = productsRepository) {
  const existing = await repo.findProductById({
    productId: String(productId),
    role: 'ADMIN_PUSAT',
    userId: '0',
  });
  if (!existing) {
    throw new NotFoundError('Product not found');
  }

  const txCount = await repo.getProductTransactionCount(String(productId));
  if (txCount > 0) {
    throw new ConflictError(
      `Product cannot be deleted because it has ${txCount} historical transaction record(s). Deactivate it instead.`
    );
  }

  try {
    const deleted = await repo.deleteProduct(String(productId));
    if (!deleted) {
      throw new NotFoundError('Product not found');
    }
    return { deleted: true, id: String(productId) };
  } catch (err) {
    if (err?.code === '23503') {
      throw new ConflictError('Product is referenced by historical transactions and cannot be deleted');
    }
    throw err;
  }
}
