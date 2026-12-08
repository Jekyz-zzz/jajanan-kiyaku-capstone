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
 * Determine whether a product is allowed to be selected as a POS transaction item.
 * Products with Rp0 normal selling price (or topping products without active Rp>0 toppings)
 * must remain editable in Produk & HPP but cannot be sold in POS.
 */
export function isProductSellableInPos(
  product: ProductItem,
  channelCategory: 'Offline Store' | 'Online Store' = 'Offline Store'
): boolean {
  if (product.isActive === false) return false;
  if (product.status === 'Pre-Order') return false;

  if (product.productKind === 'topping') {
    return getSellableToppingsForPos(product.toppings).length > 0;
  }

  if (product.sellingPriceOffline <= 0) return false;
  const effectivePrice = resolvePosUnitPrice(product, channelCategory);
  return effectivePrice > 0;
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

