import { ingredientsApi } from '../services/api';
import { IngredientCategory, IngredientItem, MASTER_INGREDIENTS } from './productHppData';
import { productStore, HppRecalculationResult } from './productStore';
import { calculateBaseUnitCost, normalizeUnit } from '../utils/unitConverter';

export const STORAGE_KEY_INGREDIENTS = 'kiyaku_ingredients_v1';
export const STORAGE_KEY_INGREDIENT_PRICE_HISTORY = 'kiyaku_ingredient_price_history_v1';

export interface IngredientInput {
  code?: string;
  name: string;
  category?: IngredientCategory;
  /** Purchase price for `purchaseQuantity` in `purchaseUnit`. */
  purchasePrice: number;
  purchaseQuantity: number;
  purchaseUnit: string;
  /** Calculation base unit (defaults to normalized `purchaseUnit`). */
  baseUnit?: string;
  stockQuantity?: number;
  minStock?: number;
  supplier?: string;
  isActive?: boolean;
}

export interface IngredientPriceUpdateInput {
  purchasePrice: number;
  purchaseQuantity: number;
  purchaseUnit: string;
  baseUnit?: string;
}

export interface IngredientPriceHistoryEntry {
  id: string;
  ingredientId: string;
  purchasePrice: number;
  purchaseQuantity: number;
  purchaseUnit: string;
  baseUnit: string;
  baseUnitCost: number;
  previousPurchasePrice?: number;
  previousBaseUnitCost?: number;
  /** Nominal change of purchase price vs previous entry (0 for initial). */
  purchaseNominalChange: number;
  /** Nominal change of base unit cost vs previous entry (0 for initial). */
  baseUnitNominalChange: number;
  /** Percentage change vs previous base unit cost (`null` for initial or when previous base cost is 0). */
  percentageChange: number | null;
  changedAt: string;
  source: 'initial' | 'price_update' | 'ingredient_edit';
}

export interface IngredientMutationResult {
  ok: boolean;
  ingredient?: IngredientItem;
  error?: string;
  syncResult?: HppRecalculationResult;
  priceChanged?: boolean;
  historyEntry?: IngredientPriceHistoryEntry;
}

export interface IngredientUsageInfo {
  isUsed: boolean;
  referencingProductCount: number;
  referencingProductNames: string[];
}

export interface IngredientDeleteResult {
  ok: boolean;
  blockedByRelation?: boolean;
  referencingProductCount?: number;
  referencingProductNames?: string[];
  error?: string;
}

function normalizeSeedIngredient(raw: IngredientItem, index: number): IngredientItem {
  const baseUnit = normalizeUnit(raw.baseUnit || raw.unit) || 'pcs';
  const purchaseUnit = normalizeUnit(raw.purchaseUnit || raw.unit) || baseUnit;
  const purchaseQuantity =
    raw.purchaseQuantity !== undefined && raw.purchaseQuantity > 0 ? raw.purchaseQuantity : 1;
  const purchasePrice =
    raw.purchasePrice !== undefined && raw.purchasePrice >= 0 ? raw.purchasePrice : raw.unitPrice;

  let unitPrice = raw.unitPrice;
  if (raw.purchasePrice !== undefined && raw.purchaseQuantity !== undefined) {
    const computed = calculateBaseUnitCost(purchasePrice, purchaseQuantity, purchaseUnit, baseUnit);
    if (computed.ok) {
      unitPrice = computed.baseUnitCost;
    }
  }

  return {
    ...raw,
    code: raw.code || `ING-${String(index + 1).padStart(3, '0')}`,
    category: raw.category || 'Bahan Baku',
    unit: baseUnit,
    baseUnit,
    unitPrice,
    purchasePrice,
    purchaseQuantity,
    purchaseUnit,
    isActive: raw.isActive ?? true,
    stockQuantity: Number.isFinite(raw.stockQuantity) ? raw.stockQuantity : 0,
    minStock: Number.isFinite(raw.minStock) ? raw.minStock : 0,
    supplier: raw.supplier || '',
    lastUpdated: raw.lastUpdated || new Date().toISOString().slice(0, 10),
  };
}

function deduplicateIngredients(items: IngredientItem[]): IngredientItem[] {
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const result: IngredientItem[] = [];

  items.forEach((raw, idx) => {
    const normalizedName = (raw.name || '').trim().toLowerCase();
    if (!raw.id || !normalizedName) return;
    if (seenIds.has(raw.id) || seenNames.has(normalizedName)) return;
    seenIds.add(raw.id);
    seenNames.add(normalizedName);
    result.push(normalizeSeedIngredient(raw, idx));
  });

  return result;
}

function deduplicateHistory(entries: IngredientPriceHistoryEntry[]): IngredientPriceHistoryEntry[] {
  const seenIds = new Set<string>();
  const valid: IngredientPriceHistoryEntry[] = [];

  for (const item of entries) {
    if (!item || !item.id || !item.ingredientId) continue;
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    valid.push({ ...item });
  }

  return valid;
}

class IngredientStore {
  private ingredients: IngredientItem[] = [];
  private priceHistory: IngredientPriceHistoryEntry[] = [];
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    this.ingredients = [];
    this.priceHistory = [];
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

  public getIngredients(options?: { includeInactive?: boolean }): IngredientItem[] {
    const includeInactive = options?.includeInactive ?? true;
    const list = includeInactive
      ? this.ingredients
      : this.ingredients.filter((ing) => ing.isActive !== false);
    return list.map((item) => ({ ...item }));
  }

  public getIngredientById(id: string): IngredientItem | undefined {
    const found = this.ingredients.find((ing) => ing.id === id);
    return found ? { ...found } : undefined;
  }

  public findIngredientByName(name: string): IngredientItem | undefined {
    const target = (name || '').trim().toLowerCase();
    if (!target) return undefined;
    const found = this.ingredients.find((ing) => ing.name.trim().toLowerCase() === target);
    return found ? { ...found } : undefined;
  }

  public getPriceHistory(ingredientId: string): IngredientPriceHistoryEntry[] {
    return this.priceHistory
      .filter((entry) => entry.ingredientId === ingredientId)
      .sort((a, b) => new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime())
      .map((entry) => ({ ...entry }));
  }

  public getAllPriceHistory(): IngredientPriceHistoryEntry[] {
    return this.priceHistory
      .slice()
      .sort((a, b) => new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime())
      .map((entry) => ({ ...entry }));
  }

  private createHistoryEntry(params: {
    ingredientId: string;
    purchasePrice: number;
    purchaseQuantity: number;
    purchaseUnit: string;
    baseUnit: string;
    baseUnitCost: number;
    previousPurchasePrice?: number;
    previousBaseUnitCost?: number;
    changedAt: string;
    source: 'initial' | 'price_update' | 'ingredient_edit';
  }): IngredientPriceHistoryEntry {
    const hasPrevious = params.previousBaseUnitCost !== undefined;
    const baseUnitNominalChange = hasPrevious
      ? Math.round((params.baseUnitCost - (params.previousBaseUnitCost || 0)) * 10000) / 10000
      : 0;
    const purchaseNominalChange =
      hasPrevious && params.previousPurchasePrice !== undefined
        ? Math.round((params.purchasePrice - params.previousPurchasePrice) * 100) / 100
        : 0;
    const percentageChange =
      hasPrevious && (params.previousBaseUnitCost || 0) > 0
        ? Math.round(
            ((params.baseUnitCost - (params.previousBaseUnitCost || 0)) /
              (params.previousBaseUnitCost || 1)) *
              10000
          ) / 100
        : null;

    return {
      id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ingredientId: params.ingredientId,
      purchasePrice: params.purchasePrice,
      purchaseQuantity: params.purchaseQuantity,
      purchaseUnit: params.purchaseUnit,
      baseUnit: params.baseUnit,
      baseUnitCost: params.baseUnitCost,
      previousPurchasePrice: params.previousPurchasePrice,
      previousBaseUnitCost: params.previousBaseUnitCost,
      purchaseNominalChange,
      baseUnitNominalChange,
      percentageChange,
      changedAt: params.changedAt,
      source: params.source,
    };
  }

  // --- MUTATIONS ---

  public addIngredient(input: IngredientInput): IngredientMutationResult {
    const trimmedName = (input.name || '').trim();
    if (!trimmedName) {
      return { ok: false, error: 'Nama bahan baku wajib diisi.' };
    }

    const duplicate = this.ingredients.some(
      (ing) => ing.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      return {
        ok: false,
        error: `Bahan baku "${trimmedName}" sudah terdaftar di Master Bahan Baku.`,
      };
    }

    const targetBaseUnit = input.baseUnit || input.purchaseUnit;
    const costCalc = calculateBaseUnitCost(
      input.purchasePrice,
      input.purchaseQuantity,
      input.purchaseUnit,
      targetBaseUnit
    );

    if (!costCalc.ok) {
      return { ok: false, error: costCalc.error };
    }

    const nextSeq = this.ingredients.length + 1;
    const newIngredient: IngredientItem = {
      id: `ing-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code: (input.code || '').trim() || `ING-${String(nextSeq).padStart(3, '0')}`,
      name: trimmedName,
      category: (input.category || 'Bahan Baku').trim() || 'Bahan Baku',
      unit: costCalc.normalizedBaseUnit,
      baseUnit: costCalc.normalizedBaseUnit,
      unitPrice: costCalc.baseUnitCost,
      purchasePrice: input.purchasePrice,
      purchaseQuantity: input.purchaseQuantity,
      purchaseUnit: costCalc.normalizedPurchaseUnit,
      isActive: input.isActive ?? true,
      stockQuantity: Number.isFinite(input.stockQuantity) ? Number(input.stockQuantity) : 0,
      minStock: Number.isFinite(input.minStock) ? Number(input.minStock) : 0,
      supplier: (input.supplier || '').trim(),
      lastUpdated: new Date().toISOString().slice(0, 10),
    };

    this.ingredients.unshift(newIngredient);
    const initialHistory = this.createHistoryEntry({
      ingredientId: newIngredient.id,
      purchasePrice: newIngredient.purchasePrice ?? newIngredient.unitPrice,
      purchaseQuantity: newIngredient.purchaseQuantity ?? 1,
      purchaseUnit: newIngredient.purchaseUnit || newIngredient.unit,
      baseUnit: newIngredient.baseUnit || newIngredient.unit,
      baseUnitCost: newIngredient.unitPrice,
      changedAt: new Date().toISOString(),
      source: 'initial',
    });
    this.priceHistory.unshift(initialHistory);
    this.persist();

    return {
      ok: true,
      ingredient: { ...newIngredient },
      priceChanged: true,
      historyEntry: { ...initialHistory },
    };
  }

  public updateIngredientPrice(
    id: string,
    priceInput: IngredientPriceUpdateInput
  ): IngredientMutationResult {
    return this.updateIngredientInternal(id, priceInput, 'price_update');
  }

  public updateIngredient(
    id: string,
    updates: Partial<IngredientInput>
  ): IngredientMutationResult {
    return this.updateIngredientInternal(id, updates, 'ingredient_edit');
  }

  private updateIngredientInternal(
    id: string,
    updates: Partial<IngredientInput>,
    source: 'price_update' | 'ingredient_edit'
  ): IngredientMutationResult {
    const idx = this.ingredients.findIndex((ing) => ing.id === id);
    if (idx === -1) {
      return { ok: false, error: 'Bahan baku tidak ditemukan.' };
    }

    const existing = this.ingredients[idx];
    const nextName = updates.name !== undefined ? updates.name.trim() : existing.name;
    if (!nextName) {
      return { ok: false, error: 'Nama bahan baku tidak boleh kosong.' };
    }

    const duplicate = this.ingredients.some(
      (ing) => ing.id !== id && ing.name.trim().toLowerCase() === nextName.toLowerCase()
    );
    if (duplicate) {
      return {
        ok: false,
        error: `Nama bahan baku "${nextName}" sudah digunakan oleh bahan lain.`,
      };
    }

    const prevPurchasePrice = existing.purchasePrice ?? existing.unitPrice;
    const prevPurchaseQuantity = existing.purchaseQuantity ?? 1;
    const prevPurchaseUnit = normalizeUnit(existing.purchaseUnit || existing.unit) || existing.unit;
    const prevBaseUnit = normalizeUnit(existing.baseUnit || existing.unit) || existing.unit;

    const nextPurchasePrice =
      updates.purchasePrice !== undefined ? updates.purchasePrice : prevPurchasePrice;
    const nextPurchaseQuantity =
      updates.purchaseQuantity !== undefined ? updates.purchaseQuantity : prevPurchaseQuantity;
    const nextPurchaseUnit =
      updates.purchaseUnit !== undefined ? updates.purchaseUnit : prevPurchaseUnit;
    const nextBaseUnit =
      updates.baseUnit !== undefined ? updates.baseUnit : prevBaseUnit;

    const costCalc = calculateBaseUnitCost(
      nextPurchasePrice,
      nextPurchaseQuantity,
      nextPurchaseUnit,
      nextBaseUnit
    );

    if (!costCalc.ok) {
      return { ok: false, error: costCalc.error };
    }

    const priceChanged =
      existing.unitPrice !== costCalc.baseUnitCost ||
      prevPurchasePrice !== nextPurchasePrice ||
      prevPurchaseQuantity !== nextPurchaseQuantity ||
      prevPurchaseUnit !== costCalc.normalizedPurchaseUnit ||
      prevBaseUnit !== costCalc.normalizedBaseUnit;

    const updatedIngredient: IngredientItem = {
      ...existing,
      code: updates.code !== undefined ? updates.code.trim() || existing.code : existing.code,
      name: nextName,
      category:
        updates.category !== undefined
          ? updates.category.trim() || 'Bahan Baku'
          : existing.category,
      unit: costCalc.normalizedBaseUnit,
      baseUnit: costCalc.normalizedBaseUnit,
      unitPrice: costCalc.baseUnitCost,
      purchasePrice: nextPurchasePrice,
      purchaseQuantity: nextPurchaseQuantity,
      purchaseUnit: costCalc.normalizedPurchaseUnit,
      isActive: updates.isActive !== undefined ? updates.isActive : (existing.isActive ?? true),
      stockQuantity:
        updates.stockQuantity !== undefined ? updates.stockQuantity : existing.stockQuantity,
      minStock: updates.minStock !== undefined ? updates.minStock : existing.minStock,
      supplier: updates.supplier !== undefined ? updates.supplier.trim() : existing.supplier,
      lastUpdated: new Date().toISOString().slice(0, 10),
    };

    this.ingredients[idx] = updatedIngredient;

    let createdHistoryEntry: IngredientPriceHistoryEntry | undefined;
    if (priceChanged) {
      const existingHistory = this.getPriceHistory(id);
      const nowMs = Date.now();

      // If this is a legacy ingredient without any stored baseline history,
      // preserve its previous price in history first before appending the new price.
      if (existingHistory.length === 0) {
        const baselineEntry = this.createHistoryEntry({
          ingredientId: id,
          purchasePrice: prevPurchasePrice,
          purchaseQuantity: prevPurchaseQuantity,
          purchaseUnit: prevPurchaseUnit,
          baseUnit: prevBaseUnit,
          baseUnitCost: existing.unitPrice,
          changedAt: new Date(nowMs - 1000).toISOString(),
          source: 'initial',
        });
        this.priceHistory.unshift(baselineEntry);
      }

      const latestPrev = existingHistory[0];
      const prevBaseCostForDelta = latestPrev ? latestPrev.baseUnitCost : existing.unitPrice;
      const prevPurchasePriceForDelta = latestPrev ? latestPrev.purchasePrice : prevPurchasePrice;

      createdHistoryEntry = this.createHistoryEntry({
        ingredientId: id,
        purchasePrice: nextPurchasePrice,
        purchaseQuantity: nextPurchaseQuantity,
        purchaseUnit: costCalc.normalizedPurchaseUnit,
        baseUnit: costCalc.normalizedBaseUnit,
        baseUnitCost: costCalc.baseUnitCost,
        previousPurchasePrice: prevPurchasePriceForDelta,
        previousBaseUnitCost: prevBaseCostForDelta,
        changedAt: new Date(nowMs).toISOString(),
        source,
      });
      this.priceHistory.unshift(createdHistoryEntry);
    }

    this.persist();

    // Cascade active product HPP recalculation without altering POS historical snapshots
    const syncResult = productStore.recalculateAllProductsHpp(this.ingredients);

    return {
      ok: true,
      ingredient: { ...updatedIngredient },
      syncResult,
      priceChanged,
      historyEntry: createdHistoryEntry ? { ...createdHistoryEntry } : undefined,
    };
  }

  public getIngredientUsageInfo(id: string): IngredientUsageInfo {
    const target = this.getIngredientById(id);
    const targetNameLower = target?.name?.trim().toLowerCase() || '';
    const products = productStore.getProducts();
    const referencingNames: string[] = [];

    for (const prod of products) {
      const usedInRecipe = (prod.recipe || []).some((rec) => {
        if (rec.ingredientId === id) return true;
        if (
          targetNameLower &&
          !rec.ingredientId &&
          rec.name?.trim().toLowerCase() === targetNameLower
        ) {
          return true;
        }
        return false;
      });
      const usedInTopping = (prod.toppings || []).some((top) => {
        if (top.ingredientId === id) return true;
        if (
          targetNameLower &&
          !top.ingredientId &&
          top.ingredientName?.trim().toLowerCase() === targetNameLower
        ) {
          return true;
        }
        return false;
      });

      if (usedInRecipe || usedInTopping) {
        referencingNames.push(prod.name);
      }
    }

    return {
      isUsed: referencingNames.length > 0,
      referencingProductCount: referencingNames.length,
      referencingProductNames: referencingNames,
    };
  }

  public deleteIngredient(id: string): IngredientDeleteResult {
    const idx = this.ingredients.findIndex((ing) => ing.id === id);
    if (idx === -1) {
      return { ok: false, error: 'Bahan baku tidak ditemukan.' };
    }

    const usage = this.getIngredientUsageInfo(id);
    if (usage.isUsed) {
      return {
        ok: false,
        blockedByRelation: true,
        referencingProductCount: usage.referencingProductCount,
        referencingProductNames: usage.referencingProductNames,
        error: `Bahan baku masih digunakan pada ${usage.referencingProductCount} resep produk.`,
      };
    }

    this.ingredients.splice(idx, 1);
    this.priceHistory = this.priceHistory.filter((entry) => entry.ingredientId !== id);
    this.persist();
    return { ok: true };
  }

  public resetToInitial() {
    this.ingredients = deduplicateIngredients(MASTER_INGREDIENTS);
    const seedTime = new Date().toISOString();
    this.priceHistory = this.ingredients.map((ing, idx) => ({
      id: `ph-seed-${ing.id}-${idx}`,
      ingredientId: ing.id,
      purchasePrice: ing.purchasePrice ?? ing.unitPrice,
      purchaseQuantity: ing.purchaseQuantity ?? 1,
      purchaseUnit: normalizeUnit(ing.purchaseUnit || ing.unit) || ing.unit,
      baseUnit: normalizeUnit(ing.baseUnit || ing.unit) || ing.unit,
      baseUnitCost: ing.unitPrice,
      purchaseNominalChange: 0,
      baseUnitNominalChange: 0,
      percentageChange: null,
      changedAt: seedTime,
      source: 'initial',
    }));
    this.persist();
  }

  public async syncFromBackend(): Promise<IngredientItem[]> {
    const res = await ingredientsApi.list({ limit: 100 });
    if (Array.isArray(res.items)) {
      this.ingredients = res.items.map((ing: any) => ({
        id: String(ing.id),
        code: ing.code,
        name: ing.name,
        category: 'Bahan Baku',
        unit: ing.unit,
        baseUnit: ing.unit,
        unitPrice: Number(ing.latestUnitCost ?? 0),
        purchasePrice: Number(ing.latestUnitCost ?? 0),
        purchaseQuantity: 1,
        purchaseUnit: ing.unit,
        stockQuantity: 0,
        minStock: 0,
        supplier: '-',
        isActive: Boolean(ing.isActive),
        lastUpdated: ing.updatedAt ? String(ing.updatedAt).slice(0, 10) : new Date().toISOString().slice(0, 10),
      }));
      this.persist();
    }
    return this.getIngredients({ includeInactive: true });
  }

  public async addIngredientAsync(input: IngredientInput): Promise<IngredientMutationResult> {
    const cleanName = input.name.trim();
    if (!cleanName) return { ok: false, error: 'Nama bahan baku wajib diisi.' };
    const purchaseUnit = normalizeUnit(input.purchaseUnit) || input.purchaseUnit.trim();
    const baseUnit = normalizeUnit(input.baseUnit || purchaseUnit) || purchaseUnit;
    const calc = calculateBaseUnitCost(input.purchasePrice, input.purchaseQuantity, purchaseUnit, baseUnit);
    if (!calc.ok) return { ok: false, error: calc.error || 'Satuan tidak valid.' };

    try {
      const created = await ingredientsApi.create({
        code: input.code,
        name: cleanName,
        unit: calc.normalizedBaseUnit,
        latestUnitCost: calc.baseUnitCost.toFixed(4),
        isActive: input.isActive ?? true,
      });
      await this.syncFromBackend();
      const item = this.getIngredientById(String(created.id));
      return { ok: true, ingredient: item };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.response?.data?.error?.message || err?.message || 'Gagal menambah bahan baku.',
      };
    }
  }

  public async updateIngredientAsync(
    id: string,
    updates: Partial<IngredientInput>
  ): Promise<IngredientMutationResult> {
    const existing = this.getIngredientById(id);
    if (!existing) return { ok: false, error: 'Bahan baku tidak ditemukan.' };

    const payload: Record<string, any> = {};
    if (updates.name !== undefined) payload.name = updates.name.trim();
    if (updates.isActive !== undefined) payload.isActive = updates.isActive;

    const hasPriceOrUnitUpdate =
      updates.purchasePrice !== undefined ||
      updates.purchaseQuantity !== undefined ||
      updates.purchaseUnit !== undefined ||
      updates.baseUnit !== undefined;

    if (hasPriceOrUnitUpdate) {
      const purchaseUnit =
        normalizeUnit(updates.purchaseUnit ?? existing.purchaseUnit ?? existing.unit) || existing.unit;
      const baseUnit =
        normalizeUnit(updates.baseUnit ?? existing.baseUnit ?? purchaseUnit) || purchaseUnit;
      const purchasePrice = updates.purchasePrice ?? existing.purchasePrice ?? existing.unitPrice;
      const purchaseQuantity = updates.purchaseQuantity ?? existing.purchaseQuantity ?? 1;
      const calc = calculateBaseUnitCost(purchasePrice, purchaseQuantity, purchaseUnit, baseUnit);
      if (!calc.ok) return { ok: false, error: calc.error || 'Satuan tidak valid.' };
      payload.unit = calc.normalizedBaseUnit;
      payload.latestUnitCost = calc.baseUnitCost.toFixed(4);
    }

    try {
      const prevPrice = existing.unitPrice;
      const updated = await ingredientsApi.update(id, payload);
      await this.syncFromBackend();
      const item = this.getIngredientById(String(updated.id));
      const priceChanged = item ? Math.abs(item.unitPrice - prevPrice) > 0.0001 : false;
      return { ok: true, ingredient: item, priceChanged };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.response?.data?.error?.message || err?.message || 'Gagal memperbarui bahan baku.',
      };
    }
  }

  public async updateIngredientPriceAsync(
    id: string,
    priceInput: IngredientPriceUpdateInput
  ): Promise<IngredientMutationResult> {
    return this.updateIngredientAsync(id, priceInput);
  }

  public async deleteIngredientAsync(id: string): Promise<IngredientDeleteResult> {
    try {
      await ingredientsApi.remove(id);
      await this.syncFromBackend();
      return { ok: true };
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || err?.message || 'Gagal menghapus bahan baku.';
      return {
        ok: false,
        blockedByRelation: err?.response?.status === 409,
        error: msg,
      };
    }
  }
}

export const ingredientStore = new IngredientStore();
