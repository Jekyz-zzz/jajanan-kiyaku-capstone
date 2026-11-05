import { ProductItem, INITIAL_PRODUCTS, RecipeIngredient, ProductTopping } from './productHppData';
import { InventoryIngredientItem } from './inventoryStore';

// ============================================================================
// HELPER: CALCULATE INGREDIENT USAGE COST WITH UNIT CONVERSION
// ============================================================================

export function calculateUsageCost(
  inventoryUnitPrice: number,
  inventoryUnit: string,
  usageQuantity: number,
  usageUnit: string
): number {
  if (!inventoryUnitPrice || inventoryUnitPrice <= 0 || !usageQuantity || usageQuantity <= 0) {
    return 0;
  }
  const invUnit = (inventoryUnit || '').trim().toLowerCase();
  const usgUnit = (usageUnit || '').trim().toLowerCase();

  // kg -> gram (1 kg = 1000 gram)
  if ((invUnit === 'kg' || invUnit === 'kilogram') && (usgUnit === 'gram' || usgUnit === 'gr' || usgUnit === 'g')) {
    return (usageQuantity / 1000) * inventoryUnitPrice;
  }
  // gram -> kg
  if ((invUnit === 'gram' || invUnit === 'gr' || invUnit === 'g') && (usgUnit === 'kg' || usgUnit === 'kilogram')) {
    return usageQuantity * 1000 * inventoryUnitPrice;
  }
  // liter -> ml (1 liter = 1000 ml)
  if ((invUnit === 'liter' || invUnit === 'l') && (usgUnit === 'ml' || usgUnit === 'mililiter')) {
    return (usageQuantity / 1000) * inventoryUnitPrice;
  }
  // ml -> liter
  if ((invUnit === 'ml' || invUnit === 'mililiter') && (usgUnit === 'liter' || usgUnit === 'l')) {
    return usageQuantity * 1000 * inventoryUnitPrice;
  }

  // Same unit (pcs, lembar, butir, pack, set, etc.) or standard 1:1
  return usageQuantity * inventoryUnitPrice;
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

  // --- MUTATIONS ---

  public addProduct(productData: Omit<ProductItem, 'id'>): ProductItem {
    const newId = `prod-${Date.now()}`;
    const newProduct: ProductItem = {
      ...productData,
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

  public deleteProduct(id: string): boolean {
    const idx = this.products.findIndex((p) => p.id === id);
    if (idx === -1) return false;

    this.products.splice(idx, 1);
    this.persist();
    return true;
  }

  /**
   * Recalculates HPP of all products based on updated inventory ingredient prices.
   * Accepts both raw materials and processed materials from inventoryStore.
   */
  public recalculateAllProductsHpp(
    ingredients: Array<{ id: string; name: string; unitPrice: number; unit: string; [key: string]: any }>
  ) {
    if (!ingredients || ingredients.length === 0) return;

    let hasChanges = false;
    const ingMap = new Map<string, { id: string; name: string; unitPrice: number; unit: string }>();
    ingredients.forEach((ing) => ingMap.set(ing.id, ing));

    this.products = this.products.map((prod) => {
      // If product has no recipe, leave as-is
      if (!prod.recipe || prod.recipe.length === 0) {
        return prod;
      }

      let newIngredientsCost = 0;
      let recipeChanged = false;

      const updatedRecipe: RecipeIngredient[] = prod.recipe.map((rec) => {
        const invIng = ingMap.get(rec.ingredientId);
        if (!invIng) {
          newIngredientsCost += rec.subtotal || 0;
          return rec;
        }

        const rawCost = calculateUsageCost(invIng.unitPrice, invIng.unit, rec.quantity, rec.unit);
        const subtotal = Math.round(rawCost);
        const costPerUnit = invIng.unitPrice;

        if (rec.subtotal !== subtotal || rec.costPerUnit !== costPerUnit || rec.name !== invIng.name) {
          recipeChanged = true;
        }

        newIngredientsCost += subtotal;
        return {
          ...rec,
          name: invIng.name,
          costPerUnit,
          subtotal,
        };
      });

      // Recalculate toppings if any
      let toppingsChanged = false;
      const updatedToppings: ProductTopping[] | undefined = prod.toppings?.map((top) => {
        if (!top.ingredientId) return top;
        const invIng = ingMap.get(top.ingredientId);
        if (!invIng) return top;

        const dosage = top.quantity || 1;
        const topUnit = top.ingredientUnit || invIng.unit;
        const calculatedHpp = Math.round(calculateUsageCost(invIng.unitPrice, invIng.unit, dosage, topUnit));

        if (top.hpp !== calculatedHpp || top.ingredientName !== invIng.name) {
          toppingsChanged = true;
        }

        return {
          ...top,
          ingredientName: invIng.name,
          hpp: calculatedHpp,
        };
      });

      const totalHpp = newIngredientsCost + (prod.packagingCost || 0) + (prod.operationalCost || 0);
      const grossProfit = prod.sellingPriceOffline - totalHpp;
      const grossMargin = prod.sellingPriceOffline > 0
        ? Math.round(((grossProfit / prod.sellingPriceOffline) * 100) * 10) / 10
        : 0;

      if (
        recipeChanged ||
        toppingsChanged ||
        prod.ingredientsCost !== newIngredientsCost ||
        prod.hpp !== totalHpp ||
        prod.grossMargin !== grossMargin
      ) {
        hasChanges = true;
        return {
          ...prod,
          recipe: updatedRecipe,
          toppings: updatedToppings || prod.toppings,
          ingredientsCost: newIngredientsCost,
          hpp: totalHpp,
          grossMargin,
        };
      }

      return prod;
    });

    if (hasChanges) {
      this.persist();
    }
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

