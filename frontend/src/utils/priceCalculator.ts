import { ProductItem, ProductKind, ProductTopping, RecipeIngredient } from '../data/productHppData';

export const TARGET_MARGIN_PRESETS = [30, 40, 50, 60] as const;

export interface PriceRecommendationInput {
  hpp: number;
  targetMarginPct: number;
  onlineCommissionPct?: number;
  roundingStep?: number;
  /** Batch production yield (defaults to 1). Used to compute per-batch profit estimates. */
  yieldQuantity?: number;
  /** Optional exact total batch cost; falls back to `hpp * yieldQuantity`. */
  totalBatchCost?: number;
}

export interface PriceRecommendationResult {
  isValid: boolean;
  error?: string;
  hpp: number;
  targetMarginPct: number;
  onlineCommissionPct: number;
  roundingStep: number;
  yieldQuantity: number;
  totalBatchCost: number;
  rawOfflinePrice: number;
  recommendedOfflinePrice: number;
  offlineProfit: number;
  estimatedBatchRevenueOffline: number;
  estimatedBatchProfitOffline: number;
  actualOfflineMarginPct: number;
  equivalentOfflineMarkupPct: number;
  rawOnlinePrice: number;
  recommendedOnlinePrice: number;
  onlineCommissionFee: number;
  onlineNetPayout: number;
  onlineNetProfit: number;
  estimatedBatchGrossRevenueOnline: number;
  estimatedBatchNetPayoutOnline: number;
  estimatedBatchNetProfitOnline: number;
  actualOnlineNetMarginPct: number;
}

const DEFAULT_ROUNDING_STEP = 500;

/**
 * Round price upwards to the nearest multiple of `step` (default Rp 500)
 * so the resulting margin never falls below the target margin.
 */
export function roundUpToMultiple(value: number, step = DEFAULT_ROUNDING_STEP): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const safeStep = step > 0 ? step : DEFAULT_ROUNDING_STEP;
  return Math.ceil(value / safeStep) * safeStep;
}

/**
 * Deterministic price recommendation calculator based on existing HPP and target margin
 * (not markup). Completely independent from AI Assistant.
 *
 * Formulas:
 * - Offline: HPP / (1 - targetMargin)
 * - Online:  HPP / ((1 - targetMargin) * (1 - onlineCommission))
 */
export function calculatePriceRecommendation({
  hpp,
  targetMarginPct,
  onlineCommissionPct = 0,
  roundingStep = DEFAULT_ROUNDING_STEP,
  yieldQuantity = 1,
  totalBatchCost,
}: PriceRecommendationInput): PriceRecommendationResult {
  const safeHpp = Number.isFinite(hpp) ? hpp : 0;
  const safeMarginPct = Number.isFinite(targetMarginPct) ? targetMarginPct : 0;
  const safeCommissionPct = Number.isFinite(onlineCommissionPct) ? onlineCommissionPct : 0;
  const safeYield =
    Number.isFinite(yieldQuantity) && yieldQuantity > 0 ? yieldQuantity : 1;
  const safeBatchCost =
    totalBatchCost !== undefined && Number.isFinite(totalBatchCost) && totalBatchCost >= 0
      ? totalBatchCost
      : Math.round(safeHpp * safeYield);

  const emptyResult = (error?: string): PriceRecommendationResult => ({
    isValid: false,
    error,
    hpp: safeHpp,
    targetMarginPct: safeMarginPct,
    onlineCommissionPct: safeCommissionPct,
    roundingStep,
    yieldQuantity: safeYield,
    totalBatchCost: safeBatchCost,
    rawOfflinePrice: 0,
    recommendedOfflinePrice: 0,
    offlineProfit: 0,
    estimatedBatchRevenueOffline: 0,
    estimatedBatchProfitOffline: 0,
    actualOfflineMarginPct: 0,
    equivalentOfflineMarkupPct: 0,
    rawOnlinePrice: 0,
    recommendedOnlinePrice: 0,
    onlineCommissionFee: 0,
    onlineNetPayout: 0,
    onlineNetProfit: 0,
    estimatedBatchGrossRevenueOnline: 0,
    estimatedBatchNetPayoutOnline: 0,
    estimatedBatchNetProfitOnline: 0,
    actualOnlineNetMarginPct: 0,
  });

  if (safeHpp <= 0) {
    return emptyResult('HPP harus lebih dari Rp 0 untuk menghitung rekomendasi harga.');
  }

  if (safeMarginPct <= 0 || safeMarginPct >= 100) {
    return emptyResult('Target margin harus berada di rentang 1% sampai 99%.');
  }

  if (safeCommissionPct < 0 || safeCommissionPct >= 100) {
    return emptyResult('Komisi platform online harus berada di rentang 0% sampai 99%.');
  }

  const marginRatio = safeMarginPct / 100;
  const commissionRatio = safeCommissionPct / 100;

  const rawOfflinePrice = safeHpp / (1 - marginRatio);
  const recommendedOfflinePrice = roundUpToMultiple(rawOfflinePrice, roundingStep);
  const offlineProfit = recommendedOfflinePrice - safeHpp;
  const estimatedBatchRevenueOffline = Math.round(recommendedOfflinePrice * safeYield);
  const estimatedBatchProfitOffline = estimatedBatchRevenueOffline - safeBatchCost;
  const actualOfflineMarginPct =
    recommendedOfflinePrice > 0
      ? Math.round((offlineProfit / recommendedOfflinePrice) * 1000) / 10
      : 0;
  const equivalentOfflineMarkupPct =
    safeHpp > 0 ? Math.round((offlineProfit / safeHpp) * 1000) / 10 : 0;

  const rawOnlinePrice = safeHpp / ((1 - marginRatio) * (1 - commissionRatio));
  const recommendedOnlinePrice = roundUpToMultiple(rawOnlinePrice, roundingStep);
  const onlineCommissionFee = Math.round(recommendedOnlinePrice * commissionRatio);
  const onlineNetPayout = recommendedOnlinePrice - onlineCommissionFee;
  const onlineNetProfit = onlineNetPayout - safeHpp;
  const estimatedBatchGrossRevenueOnline = Math.round(recommendedOnlinePrice * safeYield);
  const estimatedBatchNetPayoutOnline = Math.round(onlineNetPayout * safeYield);
  const estimatedBatchNetProfitOnline = estimatedBatchNetPayoutOnline - safeBatchCost;
  const actualOnlineNetMarginPct =
    onlineNetPayout > 0 ? Math.round((onlineNetProfit / onlineNetPayout) * 1000) / 10 : 0;

  return {
    isValid: true,
    hpp: safeHpp,
    targetMarginPct: safeMarginPct,
    onlineCommissionPct: safeCommissionPct,
    roundingStep,
    yieldQuantity: safeYield,
    totalBatchCost: safeBatchCost,
    rawOfflinePrice,
    recommendedOfflinePrice,
    offlineProfit,
    estimatedBatchRevenueOffline,
    estimatedBatchProfitOffline,
    actualOfflineMarginPct,
    equivalentOfflineMarkupPct,
    rawOnlinePrice,
    recommendedOnlinePrice,
    onlineCommissionFee,
    onlineNetPayout,
    onlineNetProfit,
    estimatedBatchGrossRevenueOnline,
    estimatedBatchNetPayoutOnline,
    estimatedBatchNetProfitOnline,
    actualOnlineNetMarginPct,
  };
}

/**
 * Filter active toppings that have a valid positive selling price for POS selection.
 */
export function getSellableToppingsForPos(toppings?: ProductTopping[]): ProductTopping[] {
  if (!toppings || toppings.length === 0) return [];
  return toppings.filter((top) => top.isActive && top.sellingPrice > 0);
}

export function formatProductDisplayName(
  product: Pick<ProductItem, 'name' | 'variant'>
): string {
  const variant = typeof product.variant === 'string' ? product.variant.trim() : '';
  return variant ? `${product.name} — ${variant}` : product.name;
}

export function matchesProductSearch(
  product: Pick<ProductItem, 'name' | 'category' | 'variant'>,
  query: string
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const variant = typeof product.variant === 'string' ? product.variant.toLowerCase() : '';
  return (
    product.name.toLowerCase().includes(q) ||
    product.category.toLowerCase().includes(q) ||
    variant.includes(q)
  );
}

/**
 * Resolve unit price for a fixed product in POS according to active sales channel.
 */
export function resolvePosUnitPrice(
  product: ProductItem,
  channelCategory: 'Offline Store' | 'Online Store'
): number {
  if (product.productKind === 'topping') {
    return 0;
  }
  if (channelCategory === 'Online Store') {
    return product.sellingPriceOnline > 0 ? product.sellingPriceOnline : product.sellingPriceOffline;
  }
  return product.sellingPriceOffline;
}

/**
 * Return valid, active, priced (> Rp0) TOPPING products belonging to the same category
 * as `menuProduct`. Strictly excludes TAMBAHAN and MENU items.
 */
export function getValidToppingsForMenu(
  menuProduct: ProductItem,
  allProducts: ProductItem[],
  channelCategory: 'Offline Store' | 'Online Store' = 'Offline Store'
): ProductItem[] {
  const menuCat = (menuProduct.category || '').trim().toLowerCase();
  if (!menuCat) return [];
  return allProducts.filter((p) => {
    if (p.isActive === false || p.status === 'Pre-Order') return false;
    if (p.itemType !== 'TOPPING') return false;
    if ((p.category || '').trim().toLowerCase() !== menuCat) return false;
    return resolvePosUnitPrice(p, channelCategory) > 0;
  });
}

/**
 * True only for Rp0 MENU items (like Seblak) whose price comes from valid TOPPING
 * products in the same category. Never returns true for TAMBAHAN (e.g. A01 Extra Cabe)
 * or unpriced items without valid toppings.
 */
export function isToppingBasedZeroPriceMenu(
  product: ProductItem,
  allProducts: ProductItem[],
  channelCategory: 'Offline Store' | 'Online Store' = 'Offline Store'
): boolean {
  if (product.isActive === false || product.status === 'Pre-Order') return false;
  if (product.productKind === 'topping') return false;
  if (product.itemType !== 'MENU') return false;
  if (resolvePosUnitPrice(product, channelCategory) > 0) return false;
  return getValidToppingsForMenu(product, allProducts, channelCategory).length > 0;
}

/**
 * Determine whether a product is allowed to be selected as a POS transaction item.
 * Products with Rp0 normal selling price (or topping products without active Rp>0 toppings)
 * must remain editable in Produk & HPP but cannot be sold in POS unless they are
 * topping-based Rp0 MENU items (e.g. Seblak) with valid TOPPING products available.
 */
export function isProductSellableInPos(
  product: ProductItem,
  channelCategory: 'Offline Store' | 'Online Store' = 'Offline Store',
  allProducts?: ProductItem[]
): boolean {
  if (product.isActive === false) return false;
  if (product.status === 'Pre-Order') return false;

  if (product.productKind === 'topping') {
    return getSellableToppingsForPos(product.toppings).length > 0;
  }

  if (product.sellingPriceOffline <= 0) {
    if (allProducts && isToppingBasedZeroPriceMenu(product, allProducts, channelCategory)) {
      return true;
    }
    return false;
  }
  const effectivePrice = resolvePosUnitPrice(product, channelCategory);
  return effectivePrice > 0;
}

export interface SeblakCartRow {
  productId: string;
  productName: string;
  category: string;
  productKind: ProductKind;
  salesUnit: string;
  quantity: number;
  unitPrice: number;
  unitHpp: number;
  subtotalPrice: number;
  subtotalHpp: number;
  itemNotes?: string;
}

export function buildSeblakWithToppingsCartRows(args: {
  parentProduct: ProductItem;
  parentQuantity: number;
  toppingSelections: Array<{ toppingId: string; quantity: number }>;
  allProducts: ProductItem[];
  channelCategory: 'Offline Store' | 'Online Store';
}): { ok: true; rows: SeblakCartRow[]; totalPrice: number } | { ok: false; error: string } {
  const { parentProduct, parentQuantity, toppingSelections, allProducts, channelCategory } = args;
  if (!isToppingBasedZeroPriceMenu(parentProduct, allProducts, channelCategory)) {
    return { ok: false, error: 'Produk ini tidak mendukung harga berbasis topping.' };
  }
  if (!Number.isFinite(parentQuantity) || parentQuantity <= 0) {
    return { ok: false, error: 'Kuantitas produk harus lebih dari 0.' };
  }

  const validToppings = getValidToppingsForMenu(parentProduct, allProducts, channelCategory);
  const validById = new Map(validToppings.map((t) => [String(t.id), t]));
  const toppingRows: SeblakCartRow[] = [];

  for (const sel of toppingSelections) {
    if (!Number.isFinite(sel.quantity) || sel.quantity <= 0) continue;
    const top = validById.get(String(sel.toppingId));
    if (!top) {
      return { ok: false, error: 'Terdapat topping tidak valid atau belum memiliki harga jual.' };
    }
    const unitPrice = resolvePosUnitPrice(top, channelCategory);
    if (unitPrice <= 0) {
      return { ok: false, error: `Topping ${top.name} belum memiliki harga jual valid.` };
    }
    const effectiveQty = sel.quantity * parentQuantity;
    toppingRows.push({
      productId: top.id,
      productName: top.name,
      category: top.category,
      productKind: 'fixed',
      salesUnit: top.salesUnit || 'porsi',
      quantity: effectiveQty,
      unitPrice,
      unitHpp: top.hpp,
      subtotalPrice: unitPrice * effectiveQty,
      subtotalHpp: top.hpp * effectiveQty,
      itemNotes: `Topping untuk ${parentProduct.name}`,
    });
  }

  if (toppingRows.length === 0) {
    return { ok: false, error: 'Pilih minimal 1 topping yang valid untuk Seblak.' };
  }

  const parentRow: SeblakCartRow = {
    productId: parentProduct.id,
    productName: parentProduct.name,
    category: parentProduct.category,
    productKind: 'fixed',
    salesUnit: parentProduct.salesUnit || 'mangkuk',
    quantity: parentQuantity,
    unitPrice: 0,
    unitHpp: 0,
    subtotalPrice: 0,
    subtotalHpp: 0,
    itemNotes: 'Harga mengikuti topping',
  };

  const totalPrice = toppingRows.reduce((sum, row) => sum + row.subtotalPrice, 0);
  return { ok: true, rows: [parentRow, ...toppingRows], totalPrice };
}

export function validateSeblakCartState(
  cartItems: Array<Pick<SeblakCartRow, 'productId' | 'productKind' | 'unitPrice' | 'subtotalPrice'>>,
  allProducts: ProductItem[],
  channelCategory: 'Offline Store' | 'Online Store'
): { isValid: boolean; error?: string } {
  const productById = new Map(allProducts.map((p) => [String(p.id), p]));
  const zeroPriceMenus = cartItems.filter((item) => {
    if (!item.productId || item.productKind === 'topping' || item.unitPrice > 0) return false;
    const prod = productById.get(String(item.productId));
    return Boolean(prod && prod.itemType === 'MENU' && resolvePosUnitPrice(prod, channelCategory) <= 0);
  });

  if (zeroPriceMenus.length === 0) {
    return { isValid: true };
  }

  const hasValidTopping = cartItems.some((item) => {
    if (!item.productId || item.subtotalPrice <= 0) return false;
    const prod = productById.get(String(item.productId));
    return Boolean(prod && prod.itemType === 'TOPPING' && resolvePosUnitPrice(prod, channelCategory) > 0);
  });

  if (!hasValidTopping) {
    return {
      isValid: false,
      error: 'Seblak Rp0 wajib memiliki minimal 1 topping valid dengan harga OFFLINE.',
    };
  }

  return { isValid: true };
}

export interface ProductFormValidationInput {
  name: string;
  productKind: ProductKind;
  recipe: RecipeIngredient[];
  toppings: ProductTopping[];
  yieldQuantity?: number;
  yieldNegative?: boolean;
  packagingCost: number;
  operationalCost: number;
  packagingNegative?: boolean;
  operationalNegative?: boolean;
  sellingPriceOffline: number;
  sellingPriceOnline: number;
  offlineNegative?: boolean;
  onlineNegative?: boolean;
  isOnlineFilled: boolean;
  requireMasterIngredient?: boolean;
}

/**
 * Shared form validator used by ProductFormModal so product pricing rules
 * (offline > Rp0, optional online > Rp0 if filled, active toppings > Rp0, no negatives,
 * positive batch yield, compatible recipe units) are enforced consistently and unit-testable.
 */
export function validateProductForm(input: ProductFormValidationInput): Record<string, string> {
  const errs: Record<string, string> = {};

  if (!input.name.trim()) {
    errs.name = 'Nama produk wajib diisi';
  }

  if (
    input.yieldQuantity !== undefined &&
    (input.yieldNegative || !Number.isFinite(input.yieldQuantity) || input.yieldQuantity <= 0)
  ) {
    errs.yieldQuantity = 'Jumlah hasil produksi per batch harus lebih dari 0';
  }

  if (
    input.packagingNegative ||
    input.operationalNegative ||
    input.packagingCost < 0 ||
    input.operationalCost < 0
  ) {
    errs.hppCost = 'Biaya kemasan dan operasional tidak boleh bernilai negatif';
  }

  if (input.offlineNegative || input.sellingPriceOffline < 0) {
    errs.price = 'Harga jual tidak boleh bernilai negatif';
  } else if (input.productKind === 'fixed' && input.sellingPriceOffline <= 0) {
    errs.price = 'Harga jual wajib diisi lebih dari Rp0';
  }

  if (input.onlineNegative || input.sellingPriceOnline < 0) {
    errs.onlinePrice = 'Harga jual online tidak boleh bernilai negatif';
  } else if (input.isOnlineFilled && input.sellingPriceOnline <= 0) {
    errs.onlinePrice = 'Harga jual online, apabila diisi, wajib lebih dari Rp0';
  }

  if (input.productKind === 'fixed') {
    if (input.recipe.length === 0) {
      errs.recipe = 'Wajib menambahkan minimal 1 bahan komposisi';
    } else {
      const hasEmptyName = input.recipe.some((r) => !r.name.trim());
      const hasMissingMaster =
        input.requireMasterIngredient &&
        input.recipe.some((r) => !r.ingredientId || r.ingredientId.startsWith('rec-'));
      const hasZeroQty = input.recipe.some((r) => !Number.isFinite(r.quantity) || r.quantity <= 0);
      const hasUnitMismatch = input.recipe.some((r) => Boolean(r.unitMismatchError));
      if (hasEmptyName || hasMissingMaster) {
        errs.recipe = 'Setiap baris komposisi wajib memilih bahan dari Master Bahan Baku';
      } else if (hasZeroQty) {
        errs.recipeQty = 'Jumlah pemakaian bahan harus lebih dari 0';
      } else if (hasUnitMismatch) {
        errs.recipeUnit =
          'Terdapat satuan bahan yang tidak kompatibel dengan satuan dasar Master Bahan Baku';
      }
    }
  }

  if (input.productKind === 'topping') {
    if (input.toppings.length === 0) {
      errs.toppings = 'Wajib menambahkan minimal 1 pilihan topping';
    } else {
      const hasNegativeTopping = input.toppings.some((t) => t.sellingPrice < 0 || t.hpp < 0);
      const invalidTopping = input.toppings.some(
        (t) => t.isActive && (!t.name.trim() || t.sellingPrice <= 0)
      );
      if (hasNegativeTopping) {
        errs.toppingsDetail = 'Harga jual dan modal HPP topping tidak boleh bernilai negatif';
      } else if (invalidTopping) {
        errs.toppingsDetail =
          'Setiap pilihan topping aktif wajib memiliki nama dan harga jual > Rp0';
      }
    }
  }

  return errs;
}

