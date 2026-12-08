import { ProductItem, INITIAL_PRODUCTS, RecipeIngredient, ProductTopping } from './productHppData';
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

class ProductStore {
  private products: ProductItem[] = [];
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PRODUCTS);
      if (saved) {
        this.products = JSON.parse(saved).map((p: any) => ({
          ...p,
          category: p.category?.trim() || 'Makanan',
        }));
      } else {
        this.products = INITIAL_PRODUCTS;
      }
    } catch {
      this.products = INITIAL_PRODUCTS;
    }
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY_PRODUCTS, JSON.stringify(this.products));
    } catch {
      // localStorage fallback
    }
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
    const newProduct: ProductItem = {
      ...productData,
      isActive: productData.isActive !== false,
      id: newId,
    };

    this.products.unshift(newProduct);
    this.persist();
    return newProduct;
  }

  public updateProduct(id: string, updates: Partial<ProductItem>): boolean {
    const idx = this.products.findIndex((p) => p.id === id);
    if (idx === -1) return false;

    this.products[idx] = {
      ...this.products[idx],
      ...updates,
    };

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
    this.products = INITIAL_PRODUCTS;
    this.persist();
  }
}

export const productStore = new ProductStore();

