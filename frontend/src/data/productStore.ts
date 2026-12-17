import { productsApi, ProductApiRecord, normalizeProductItemType, normalizeProductVariant } from '../services/api';
import { ProductItem, INITIAL_PRODUCTS, RecipeIngredient, ProductTopping, ProductKind, ProductItemType } from './productHppData';
import { calculateIngredientUsageCost, normalizeUnit } from '../utils/unitConverter';
import { transactionStore } from './transactionStore';

export interface ProductUsageInfo {
  isUsed: boolean;
  transactionCount: number;
}

export interface ProductDeleteResult {
  ok: boolean;
  blockedByRelation?: boolean;
  transactionCount?: number;
  error?: string;
}

export interface ProductToggleResult {
  ok: boolean;
  product?: ProductItem;
  error?: string;
}

// ============================================================================
// HELPER: CALCULATE INGREDIENT USAGE COST WITH STRICT UNIT CONVERSION
// ============================================================================

/**
 * Calculate ingredient usage cost using strict unit family conversion.
 * Throws an explicit Error if `inventoryUnit` and `usageUnit` are incompatible
 * (never falls back to 1:1 across different unit families).
 */
export function calculateUsageCost(
  inventoryUnitPrice: number,
  inventoryUnit: string,
  usageQuantity: number,
  usageUnit: string
): number {
  const result = calculateIngredientUsageCost(
    inventoryUnitPrice,
    inventoryUnit,
    usageQuantity,
    usageUnit
  );

  if (!result.ok) {
    throw new Error(result.error || 'Satuan bahan baku tidak kompatibel.');
  }

  return result.cost;
}

export interface BatchHppSummaryInput {
  recipe: RecipeIngredient[];
  yieldQuantity?: number;
  yieldUnit?: string;
  batchPackagingCost?: number;
  batchOperationalCost?: number;
  sellingPriceOffline?: number;
  salesUnit?: string;
}

export interface BatchHppSummaryResult {
  isValid: boolean;
  errors: string[];
  yieldQuantity: number;
  yieldUnit: string;
  batchIngredientsCost: number;
  batchPackagingCost: number;
  batchOperationalCost: number;
  totalBatchCost: number;
  hppPerUnit: number;
  ingredientsCostPerUnit: number;
  packagingCostPerUnit: number;
  operationalCostPerUnit: number;
  grossProfitPerUnit: number;
  grossMarginPct: number;
}

export interface HppRecalculationSkippedProduct {
  productId: string;
  productName: string;
  errors: string[];
}

export interface HppRecalculationResult {
  updatedProductCount: number;
  skippedProducts: HppRecalculationSkippedProduct[];
}

/**
 * Pure helper to calculate batch production cost and per-unit HPP.
 * Legacy products without `yieldQuantity` default to `yieldQuantity = 1`.
 */
export function calculateBatchHppSummary(
  input: BatchHppSummaryInput,
  ingredientsMap?: Map<string, { id: string; name: string; unitPrice: number; unit: string; baseUnit?: string }>
): BatchHppSummaryResult {
  const errors: string[] = [];
  const safeYield =
    input.yieldQuantity !== undefined && Number.isFinite(input.yieldQuantity) && input.yieldQuantity > 0
      ? input.yieldQuantity
      : 1;
  const safeYieldUnit = (input.yieldUnit || '').trim() || input.salesUnit || 'pcs';
  const safeBatchPackaging =
    Number.isFinite(input.batchPackagingCost) && (input.batchPackagingCost || 0) >= 0
      ? Number(input.batchPackagingCost || 0)
      : 0;
  const safeBatchOperational =
    Number.isFinite(input.batchOperationalCost) && (input.batchOperationalCost || 0) >= 0
      ? Number(input.batchOperationalCost || 0)
      : 0;

  let exactBatchIngredientsCost = 0;

  for (const row of input.recipe || []) {
    if (row.unitMismatchError) {
      errors.push(`${row.name || 'Bahan'}: ${row.unitMismatchError}`);
      continue;
    }

    const master = ingredientsMap?.get(row.ingredientId);
    if (master) {
      const baseUnit = master.baseUnit || master.unit;
      const usage = calculateIngredientUsageCost(master.unitPrice, baseUnit, row.quantity, row.unit);
      if (!usage.ok) {
        errors.push(`${master.name}: ${usage.error}`);
        continue;
      }
      exactBatchIngredientsCost += usage.cost;
    } else if (row.baseUnit) {
      const usage = calculateIngredientUsageCost(
        row.costPerUnit || 0,
        row.baseUnit,
        row.quantity,
        row.unit
      );
      if (!usage.ok) {
        errors.push(`${row.name || 'Bahan'}: ${usage.error}`);
        continue;
      }
      exactBatchIngredientsCost += usage.cost;
    } else {
      const rowCost =
        Number.isFinite(row.subtotal) && row.subtotal > 0
          ? row.subtotal
          : (row.quantity || 0) * (row.costPerUnit || 0);
      exactBatchIngredientsCost += rowCost;
    }
  }

  const exactTotalBatchCost = exactBatchIngredientsCost + safeBatchPackaging + safeBatchOperational;
  const batchIngredientsCost = Math.round(exactBatchIngredientsCost);
  const totalBatchCost = Math.round(exactTotalBatchCost);

  const hppPerUnit = Math.round(exactTotalBatchCost / safeYield);
  const ingredientsCostPerUnit = Math.round(exactBatchIngredientsCost / safeYield);
  const packagingCostPerUnit = Math.round(safeBatchPackaging / safeYield);
  const operationalCostPerUnit = Math.round(safeBatchOperational / safeYield);

  const sellingPriceOffline = input.sellingPriceOffline || 0;
  const grossProfitPerUnit = sellingPriceOffline - hppPerUnit;
  const grossMarginPct =
    sellingPriceOffline > 0
      ? Math.round(((grossProfitPerUnit / sellingPriceOffline) * 100) * 10) / 10
      : 0;

  return {
    isValid: errors.length === 0,
    errors,
    yieldQuantity: safeYield,
    yieldUnit: safeYieldUnit,
    batchIngredientsCost,
    batchPackagingCost: Math.round(safeBatchPackaging),
    batchOperationalCost: Math.round(safeBatchOperational),
    totalBatchCost,
    hppPerUnit,
    ingredientsCostPerUnit,
    packagingCostPerUnit,
    operationalCostPerUnit,
    grossProfitPerUnit,
    grossMarginPct,
  };
}

// ============================================================================
// STORAGE KEY & SINGLETON CLASS
// ============================================================================

const STORAGE_KEY_PRODUCTS = 'kiyaku_products_v2';

export function normalizeProductItem(product: ProductItem): ProductItem {
  return {
    ...product,
    itemType: normalizeProductItemType(product.itemType),
    variant: normalizeProductVariant(product.variant),
  };
}

/**
 * Find a product by name with optional variant disambiguation.
 * - When `variant` is provided (string or null), matches that exact variant.
 * - When `variant` is omitted (`undefined`), returns the match only if unambiguous
 *   (never arbitrarily picks one among multiple variants sharing the same name).
 */
export function findProductByName(
  products: ProductItem[],
  name: string,
  variant?: string | null
): ProductItem | undefined {
  const normalizedName = name.trim().toLowerCase();
  if (!normalizedName) return undefined;

  const nameMatches = products.filter(
    (p) => p.name.trim().toLowerCase() === normalizedName
  );
  if (nameMatches.length === 0) return undefined;

  if (variant !== undefined) {
    const targetVariant = normalizeProductVariant(variant);
    if (targetVariant === null) {
      return nameMatches.find((p) => normalizeProductVariant(p.variant) === null);
    }
    const targetLower = targetVariant.toLowerCase();
    return nameMatches.find(
      (p) => (normalizeProductVariant(p.variant) ?? '').toLowerCase() === targetLower
    );
  }

  if (nameMatches.length === 1) {
    return nameMatches[0];
  }

  const distinctVariants = new Set(
    nameMatches.map((p) => (normalizeProductVariant(p.variant) ?? '').toLowerCase())
  );
  if (distinctVariants.size > 1) {
    return undefined;
  }

  return nameMatches[0];
}

const PRODUCT_SYNC_CONCURRENCY = 4;

/**
 * Run async worker over items with a fixed concurrency cap while preserving input order.
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const limit = Math.min(Math.max(1, Math.floor(concurrency)), items.length);
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (true) {
      const current = nextIndex;
      if (current >= items.length) return;
      nextIndex += 1;
      results[current] = await worker(items[current], current);
    }
  }

  await Promise.all(Array.from({ length: limit }, () => runWorker()));
  return results;
}

class ProductStore {
  private products: ProductItem[] = [];
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    this.products = [];
  }

  private persist() {
    this.notify();
  }

  public subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }

  // --- GETTERS ---

  public getProducts(): ProductItem[] {
    return [...this.products];
  }

  public getProductById(id: string): ProductItem | undefined {
    return this.products.find((p) => p.id === id);
  }

  public findProductByName(name: string, variant?: string | null): ProductItem | undefined {
    return findProductByName(this.products, name, variant);
  }

  public getProductUsageInfo(id: string): ProductUsageInfo {
    const product = this.getProductById(id);
    const productNameLower = product?.name?.trim().toLowerCase() || '';
    const transactions = transactionStore.getTransactions();

    let count = 0;
    for (const tx of transactions) {
      const hasProduct = (tx.items || []).some((item) => {
        if (item.productId === id) return true;
        if (
          productNameLower &&
          !item.productId &&
          item.productName?.trim().toLowerCase() === productNameLower
        ) {
          return true;
        }
        return false;
      });
      if (hasProduct) count += 1;
    }

    return {
      isUsed: count > 0,
      transactionCount: count,
    };
  }

  // --- MUTATIONS ---

  public addProduct(productData: Omit<ProductItem, 'id'>): ProductItem {
    const newId = `prod-${Date.now()}`;
    const newProduct: ProductItem = normalizeProductItem({
      ...productData,
      isActive: productData.isActive !== false,
      id: newId,
    });

    this.products.unshift(newProduct);
    this.persist();
    return newProduct;
  }

  public updateProduct(id: string, updates: Partial<ProductItem>): boolean {
    const idx = this.products.findIndex((p) => p.id === id);
    if (idx === -1) return false;

    this.products[idx] = normalizeProductItem({
      ...this.products[idx],
      ...updates,
    });

    this.persist();
    return true;
  }

  public toggleProductActive(id: string, forceActive?: boolean): ProductToggleResult {
    const idx = this.products.findIndex((p) => p.id === id);
    if (idx === -1) {
      return { ok: false, error: 'Produk tidak ditemukan.' };
    }

    const current = this.products[idx];
    const nextActive = typeof forceActive === 'boolean' ? forceActive : current.isActive === false;
    const updated: ProductItem = {
      ...current,
      isActive: nextActive,
    };

    this.products[idx] = updated;
    this.persist();
    return { ok: true, product: updated };
  }

  public deleteProductSafe(id: string): ProductDeleteResult {
    const idx = this.products.findIndex((p) => p.id === id);
    if (idx === -1) {
      return { ok: false, error: 'Produk tidak ditemukan.' };
    }

    const usage = this.getProductUsageInfo(id);
    if (usage.isUsed) {
      return {
        ok: false,
        blockedByRelation: true,
        transactionCount: usage.transactionCount,
        error: `Produk masih memiliki ${usage.transactionCount} riwayat transaksi penjualan.`,
      };
    }

    this.products.splice(idx, 1);
    this.persist();
    return { ok: true };
  }

  public deleteProduct(id: string): boolean {
    return this.deleteProductSafe(id).ok;
  }

  /**
   * Recalculates HPP of all products based on updated ingredient prices,
   * strict unit conversions (normalizing `normalizedQuantity` to ingredient baseUnit),
   * and batch yield (`totalBatchCost / yieldQuantity`).
   * Products with incompatible units are halted with explicit `unitMismatchError`.
   */
  public recalculateAllProductsHpp(
    ingredients: Array<{
      id: string;
      name: string;
      unitPrice: number;
      unit: string;
      baseUnit?: string;
      [key: string]: any;
    }>
  ): HppRecalculationResult {
    const result: HppRecalculationResult = {
      updatedProductCount: 0,
      skippedProducts: [],
    };

    if (!ingredients || ingredients.length === 0) return result;

    let hasChanges = false;
    const ingById = new Map<
      string,
      { id: string; name: string; unitPrice: number; unit: string; baseUnit?: string }
    >();
    const ingByName = new Map<
      string,
      { id: string; name: string; unitPrice: number; unit: string; baseUnit?: string }
    >();

    ingredients.forEach((ing) => {
      ingById.set(ing.id, ing);
      if (ing.name) {
        ingByName.set(ing.name.trim().toLowerCase(), ing);
      }
    });

    this.products = this.products.map((prod) => {
      const hasRecipe = Boolean(prod.recipe && prod.recipe.length > 0);
      const hasMappedToppings = Boolean(prod.toppings && prod.toppings.some((t) => t.ingredientId));
      if (!hasRecipe && !hasMappedToppings) {
        return prod;
      }

      const productErrors: string[] = [];
      let exactBatchIngredientsCost = 0;
      let recipeChanged = false;

      const updatedRecipe: RecipeIngredient[] = (prod.recipe || []).map((rec) => {
        const invIng =
          ingById.get(rec.ingredientId) ||
          (rec.name ? ingByName.get(rec.name.trim().toLowerCase()) : undefined);

        if (!invIng) {
          exactBatchIngredientsCost += rec.subtotal || 0;
          return rec;
        }

        const baseUnit = normalizeUnit(invIng.baseUnit || invIng.unit);
        const usageResult = calculateIngredientUsageCost(
          invIng.unitPrice,
          baseUnit,
          rec.quantity,
          rec.unit
        );

        if (!usageResult.ok) {
          const errMsg = usageResult.error || 'Satuan tidak kompatibel.';
          productErrors.push(`${invIng.name}: ${errMsg}`);
          if (rec.unitMismatchError !== errMsg) {
            recipeChanged = true;
          }
          return {
            ...rec,
            baseUnit,
            normalizedQuantity: undefined,
            unitMismatchError: errMsg,
          };
        }

        const subtotal = Math.round(usageResult.cost);
        const costPerUnit = invIng.unitPrice;
        exactBatchIngredientsCost += usageResult.cost;

        if (
          rec.subtotal !== subtotal ||
          rec.costPerUnit !== costPerUnit ||
          rec.name !== invIng.name ||
          rec.baseUnit !== baseUnit ||
          rec.normalizedQuantity !== usageResult.normalizedUsageQuantity ||
          rec.unitMismatchError !== undefined
        ) {
          recipeChanged = true;
        }

        return {
          ...rec,
          ingredientId: invIng.id,
          name: invIng.name,
          costPerUnit,
          subtotal,
          baseUnit,
          normalizedQuantity: usageResult.normalizedUsageQuantity ?? undefined,
          unitMismatchError: undefined,
        };
      });

      // Recalculate toppings if any
      let toppingsChanged = false;
      const updatedToppings: ProductTopping[] | undefined = prod.toppings?.map((top) => {
        if (!top.ingredientId) return top;
        const invIng =
          ingById.get(top.ingredientId) ||
          (top.ingredientName ? ingByName.get(top.ingredientName.trim().toLowerCase()) : undefined);
        if (!invIng) return top;

        const dosage = top.quantity ?? 1;
        const baseUnit = normalizeUnit(invIng.baseUnit || invIng.unit);
        const topUnit = top.ingredientUnit || baseUnit;
        const usageResult = calculateIngredientUsageCost(invIng.unitPrice, baseUnit, dosage, topUnit);

        if (!usageResult.ok) {
          productErrors.push(`Topping ${top.name}: ${usageResult.error}`);
          return top;
        }

        const calculatedHpp = Math.round(usageResult.cost);

        if (top.hpp !== calculatedHpp || top.ingredientName !== invIng.name) {
          toppingsChanged = true;
        }

        return {
          ...top,
          ingredientId: invIng.id,
          ingredientName: invIng.name,
          hpp: calculatedHpp,
        };
      });

      // Stop product HPP recalculation if any ingredient or topping has incompatible units
      if (productErrors.length > 0) {
        result.skippedProducts.push({
          productId: prod.id,
          productName: prod.name,
          errors: productErrors,
        });
        if (recipeChanged) {
          hasChanges = true;
          return {
            ...prod,
            recipe: updatedRecipe,
          };
        }
        return prod;
      }

      const yieldQuantity =
        prod.yieldQuantity !== undefined && prod.yieldQuantity > 0 ? prod.yieldQuantity : 1;
      const yieldUnit = (prod.yieldUnit || '').trim() || prod.salesUnit || 'pcs';
      const batchPackagingCost =
        prod.batchPackagingCost !== undefined
          ? prod.batchPackagingCost
          : (prod.packagingCost || 0) * yieldQuantity;
      const batchOperationalCost =
        prod.batchOperationalCost !== undefined
          ? prod.batchOperationalCost
          : (prod.operationalCost || 0) * yieldQuantity;

      const exactTotalBatchCost =
        exactBatchIngredientsCost + batchPackagingCost + batchOperationalCost;
      const batchIngredientsCost = Math.round(exactBatchIngredientsCost);
      const totalBatchCost = Math.round(exactTotalBatchCost);

      const newIngredientsCostPerUnit = Math.round(exactBatchIngredientsCost / yieldQuantity);
      const newPackagingCostPerUnit = Math.round(batchPackagingCost / yieldQuantity);
      const newOperationalCostPerUnit = Math.round(batchOperationalCost / yieldQuantity);
      const totalHpp = Math.round(exactTotalBatchCost / yieldQuantity);

      const grossProfit = prod.sellingPriceOffline - totalHpp;
      const grossMargin =
        prod.sellingPriceOffline > 0
          ? Math.round(((grossProfit / prod.sellingPriceOffline) * 100) * 10) / 10
          : 0;

      if (
        recipeChanged ||
        toppingsChanged ||
        prod.ingredientsCost !== newIngredientsCostPerUnit ||
        prod.packagingCost !== newPackagingCostPerUnit ||
        prod.operationalCost !== newOperationalCostPerUnit ||
        prod.batchIngredientsCost !== batchIngredientsCost ||
        prod.totalBatchCost !== totalBatchCost ||
        prod.hpp !== totalHpp ||
        prod.grossMargin !== grossMargin
      ) {
        hasChanges = true;
        result.updatedProductCount += 1;
        return {
          ...prod,
          recipe: updatedRecipe,
          toppings: updatedToppings || prod.toppings,
          yieldQuantity,
          yieldUnit,
          batchIngredientsCost,
          batchPackagingCost: Math.round(batchPackagingCost),
          batchOperationalCost: Math.round(batchOperationalCost),
          totalBatchCost,
          ingredientsCost: newIngredientsCostPerUnit,
          packagingCost: newPackagingCostPerUnit,
          operationalCost: newOperationalCostPerUnit,
          hpp: totalHpp,
          grossMargin,
        };
      }

      return prod;
    });

    if (hasChanges) {
      this.persist();
    }

    return result;
  }

  /**
   * Reset to initial products (used during data reset)
   */
  public resetToInitial() {
    this.products = INITIAL_PRODUCTS.map(normalizeProductItem);
    this.persist();
  }

  public async syncFromBackend(isAdminPusat = false): Promise<ProductItem[]> {
    const res = await productsApi.list({ limit: 100 });
    if (!Array.isArray(res.items)) {
      return this.getProducts();
    }

    const previousById = new Map(this.products.map((item) => [String(item.id), item]));
    let partialFailureCount = 0;

    const mapped = await mapWithConcurrency(
      res.items,
      PRODUCT_SYNC_CONCURRENCY,
      async (p: ProductApiRecord): Promise<ProductItem> => {
        const prev = previousById.get(String(p.id));
        let offlinePrice = prev?.sellingPriceOffline ?? 0;
        let onlinePrice = prev?.sellingPriceOnline ?? 0;
        try {
          const priceRes = await productsApi.getPrices(String(p.id));
          let fetchedOffline = 0;
          let fetchedOnline = 0;
          for (const pr of priceRes.prices || []) {
            if (pr.salesChannelCode === 'OFFLINE') fetchedOffline = Number(pr.price ?? 0);
            if (pr.salesChannelCode === 'SHOPEEFOOD' || pr.salesChannelCode === 'GOFOOD') {
              fetchedOnline = Math.max(fetchedOnline, Number(pr.price ?? 0));
            }
          }
          offlinePrice = fetchedOffline;
          onlinePrice = fetchedOnline;
        } catch {
          partialFailureCount += 1;
        }

        let hpp = prev?.hpp ?? 0;
        let ingredientsCost = prev?.ingredientsCost ?? 0;
        let packagingCost = prev?.packagingCost ?? 0;
        let operationalCost = prev?.operationalCost ?? 0;
        let batchPackagingCost = prev?.batchPackagingCost ?? 0;
        let batchOperationalCost = prev?.batchOperationalCost ?? 0;
        let yieldQuantity = prev?.yieldQuantity ?? 1;
        let yieldUnit = prev?.yieldUnit || p.unit || 'pcs';
        let recipeItems: RecipeIngredient[] = prev?.recipe ?? [];
        let toppings: ProductTopping[] = prev?.toppings ?? [];

        if (isAdminPusat) {
          try {
            const hppRes = await productsApi.getHpp(String(p.id));
            ingredientsCost = Number(hppRes.baseHpp ?? 0);
            packagingCost = Number(hppRes.packagingHpp ?? 0);
            operationalCost = Number(hppRes.operationalHpp ?? 0);
            hpp = Number(hppRes.finalHpp ?? hppRes.baseHpp ?? 0);
            batchPackagingCost = Number(hppRes.batchPackagingCostExact ?? 0);
            batchOperationalCost = Number(hppRes.batchOperationalCostExact ?? 0);
            yieldQuantity = Number(hppRes.yieldQuantityExact ?? 1) || 1;
          } catch {
            partialFailureCount += 1;
          }

          try {
            const recipesRes = await productsApi.getRecipes(String(p.id));
            const activeRecipe =
              (recipesRes.recipes || []).find((r: any) => r.isActive) ||
              (recipesRes.recipes || [])[0];
            if (activeRecipe) {
              yieldQuantity = Number(activeRecipe.yieldQuantity ?? yieldQuantity) || 1;
              yieldUnit = activeRecipe.yieldUnit || yieldUnit;
              batchPackagingCost = Number(activeRecipe.batchPackagingCost ?? batchPackagingCost);
              batchOperationalCost = Number(activeRecipe.batchOperationalCost ?? batchOperationalCost);
              const detailRes = await productsApi.getRecipeDetail(String(p.id), String(activeRecipe.id));
              recipeItems = (detailRes.details || []).map((d: any) => ({
                ingredientId: String(d.ingredientId),
                name: d.name,
                quantity: Number(d.quantity ?? 0),
                unit: d.unit || 'pcs',
                costPerUnit: 0,
                subtotal: 0,
              }));
            } else {
              recipeItems = [];
            }
          } catch {
            partialFailureCount += 1;
          }

          if (p.hppMethod === 'CUSTOM') {
            try {
              const compRes = await productsApi.getCustomComponents(String(p.id));
              toppings = (compRes.components || [])
                .filter((c: any) => c.isActive !== false)
                .map((c: any) => ({
                  id: String(c.id),
                  ingredientId: c.ingredientId ? String(c.ingredientId) : undefined,
                  name: c.componentName,
                  unit: c.unit || 'pcs',
                  hpp: Number(c.unitCost ?? 0),
                  sellingPrice: Number(c.unitCost ?? 0),
                  isActive: c.isActive !== false,
                }));
            } catch {
              partialFailureCount += 1;
            }
          } else {
            toppings = [];
          }
        }

        const grossMargin =
          offlinePrice > 0 ? Math.round(((offlinePrice - hpp) / offlinePrice) * 1000) / 10 : 0;

        return normalizeProductItem({
          id: String(p.id),
          name: p.name,
          category: p.categoryName || 'Makanan',
          status: p.isActive ? 'Tersedia' : 'Stok Kritis',
          isActive: Boolean(p.isActive),
          productKind: (p.hppMethod === 'CUSTOM' ? 'topping' : 'fixed') as ProductKind,
          itemType: p.itemType as ProductItemType,
          variant: p.variant,
          salesUnit: p.unit || 'pcs',
          sellingPriceOffline: offlinePrice,
          sellingPriceOnline: onlinePrice || offlinePrice,
          hpp,
          grossMargin,
          portionVolume: 0,
          imageUrl: '',
          ingredientsCost,
          packagingCost,
          operationalCost,
          yieldQuantity,
          yieldUnit,
          batchPackagingCost,
          batchOperationalCost,
          totalBatchCost: Math.round(hpp * yieldQuantity),
          recipe: recipeItems,
          toppings,
        });
      }
    );

    if (partialFailureCount > 0) {
      console.warn(
        `[productStore] Sinkronisasi katalog selesai dengan ${partialFailureCount} kegagalan parsial; data sebelumnya dipertahankan bila tersedia.`
      );
    }

    this.products = mapped;
    this.persist();
    return this.getProducts();
  }

  private buildPricesPayload(product: Partial<ProductItem>) {
    const prices: Array<{ salesChannelCode: string; price: string }> = [];
    if (product.sellingPriceOffline !== undefined) {
      prices.push({
        salesChannelCode: 'OFFLINE',
        price: Number(product.sellingPriceOffline || 0).toFixed(2),
      });
    }
    if (product.sellingPriceOnline !== undefined) {
      const online = Number(product.sellingPriceOnline || product.sellingPriceOffline || 0).toFixed(2);
      prices.push({ salesChannelCode: 'GOFOOD', price: online });
      prices.push({ salesChannelCode: 'GRABFOOD', price: online });
      prices.push({ salesChannelCode: 'SHOPEEFOOD', price: online });
    }
    return prices;
  }

  public async addProductAsync(productData: Omit<ProductItem, 'id'>): Promise<ProductItem> {
    const hppMethod = productData.productKind === 'topping' ? 'CUSTOM' : 'FIXED';
    const created = await productsApi.create({
      name: productData.name.trim(),
      categoryName: productData.category?.trim() || 'Makanan',
      unit: productData.salesUnit || 'pcs',
      hppMethod,
      itemType: normalizeProductItemType(productData.itemType),
      variant: normalizeProductVariant(productData.variant),
      isActive: productData.isActive ?? true,
      prices: this.buildPricesPayload(productData),
    });

    const recipeItems = (productData.recipe || [])
      .filter((r) => /^\d+$/.test(String(r.ingredientId)) && Number(r.quantity) > 0)
      .map((r) => ({
        ingredientId: String(r.ingredientId),
        quantity: Number(r.quantity),
        unit: r.unit || 'pcs',
      }));

    if (
      recipeItems.length > 0 ||
      Number(productData.batchPackagingCost || 0) > 0 ||
      Number(productData.batchOperationalCost || 0) > 0 ||
      Number(productData.yieldQuantity || 1) !== 1
    ) {
      await productsApi.saveActiveRecipe(String(created.id), {
        yieldQuantity: Number(productData.yieldQuantity || 1),
        yieldUnit: productData.yieldUnit || productData.salesUnit || 'pcs',
        batchPackagingCost: Number(productData.batchPackagingCost || 0),
        batchOperationalCost: Number(productData.batchOperationalCost || 0),
        items: recipeItems,
      });
    }

    if (hppMethod === 'CUSTOM' && Array.isArray(productData.toppings) && productData.toppings.length > 0) {
      await productsApi.syncCustomComponents(
        String(created.id),
        productData.toppings.map((t, idx) => ({
          ingredientId: t.ingredientId && /^\d+$/.test(String(t.ingredientId)) ? String(t.ingredientId) : null,
          componentName: t.name,
          unit: t.unit || 'pcs',
          unitCost: Number(t.hpp ?? t.sellingPrice ?? 0),
          isActive: true,
          sortOrder: idx,
        }))
      );
    }

    await this.syncFromBackend(true);
    return this.getProductById(String(created.id)) ?? { ...productData, id: String(created.id) };
  }

  public async updateProductAsync(id: string, updates: Partial<ProductItem>): Promise<ProductItem | null> {
    const payload: {
      name?: string;
      categoryName?: string;
      unit?: string;
      hppMethod?: 'FIXED' | 'CUSTOM';
      itemType?: ProductItemType;
      variant?: string | null;
      isActive?: boolean;
      prices?: Array<{ salesChannelCode: string; price: string }>;
    } = {};
    if (updates.name !== undefined) payload.name = updates.name.trim();
    if (updates.category !== undefined) payload.categoryName = updates.category.trim() || 'Makanan';
    if (updates.salesUnit !== undefined) payload.unit = updates.salesUnit;
    if (updates.productKind !== undefined) {
      payload.hppMethod = updates.productKind === 'topping' ? 'CUSTOM' : 'FIXED';
    }
    if (updates.itemType !== undefined) {
      payload.itemType = normalizeProductItemType(updates.itemType);
    }
    if (updates.variant !== undefined) {
      payload.variant = normalizeProductVariant(updates.variant);
    }
    if (updates.isActive !== undefined) payload.isActive = updates.isActive;
    const prices = this.buildPricesPayload(updates);
    if (prices.length > 0) payload.prices = prices;

    await productsApi.update(id, payload);

    if (
      updates.recipe !== undefined ||
      updates.batchPackagingCost !== undefined ||
      updates.batchOperationalCost !== undefined ||
      updates.yieldQuantity !== undefined
    ) {
      const recipeItems = (updates.recipe || [])
        .filter((r) => /^\d+$/.test(String(r.ingredientId)) && Number(r.quantity) > 0)
        .map((r) => ({
          ingredientId: String(r.ingredientId),
          quantity: Number(r.quantity),
          unit: r.unit || 'pcs',
        }));

      await productsApi.saveActiveRecipe(id, {
        yieldQuantity: Number(updates.yieldQuantity || 1),
        yieldUnit: updates.yieldUnit || updates.salesUnit || 'pcs',
        batchPackagingCost: Number(updates.batchPackagingCost || 0),
        batchOperationalCost: Number(updates.batchOperationalCost || 0),
        items: recipeItems,
      });
    }

    if (updates.toppings !== undefined) {
      await productsApi.syncCustomComponents(
        id,
        (updates.toppings || []).map((t, idx) => ({
          id: t.id && /^\d+$/.test(String(t.id)) ? String(t.id) : undefined,
          ingredientId: t.ingredientId && /^\d+$/.test(String(t.ingredientId)) ? String(t.ingredientId) : null,
          componentName: t.name,
          unit: t.unit || 'pcs',
          unitCost: Number(t.hpp ?? t.sellingPrice ?? 0),
          isActive: true,
          sortOrder: idx,
        }))
      );
    }

    await this.syncFromBackend(true);
    return this.getProductById(id) ?? null;
  }

  public async toggleProductActiveAsync(id: string, forceActive?: boolean): Promise<ProductToggleResult> {
    const existing = this.getProductById(id);
    if (!existing) return { ok: false, error: 'Produk tidak ditemukan.' };
    const nextActive = typeof forceActive === 'boolean' ? forceActive : existing.isActive === false;
    try {
      await productsApi.updateStatus(id, nextActive);
      await this.syncFromBackend(true);
      return { ok: true, product: this.getProductById(id) };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.response?.data?.error?.message || err?.message || 'Gagal mengubah status produk.',
      };
    }
  }

  public async deleteProductSafeAsync(id: string): Promise<ProductDeleteResult> {
    try {
      await productsApi.remove(id);
      await this.syncFromBackend(true);
      return { ok: true };
    } catch (err: any) {
      return {
        ok: false,
        blockedByRelation: err?.response?.status === 409,
        error: err?.response?.data?.error?.message || err?.message || 'Gagal menghapus produk.',
      };
    }
  }
}

export const productStore = new ProductStore();

