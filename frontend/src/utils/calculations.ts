/**
 * Financial and HPP calculation formulas for Jajanan Kiyaku
 * Uses standardized culinary accounting principles.
 */

export interface HppCalculationParams {
  rawIngredientsCost: number;
  packagingCost: number;
  utilityCost: number; // labor, gas, electricity overhead
  portionYield?: number;
  targetMarginPercent: number; // e.g. 60
  platformCommissionPercent?: number; // e.g. 20 for GoFood/GrabFood
}

export interface HppCalculationResult {
  rawIngredientsCost: number;
  packagingCost: number;
  utilityCost: number;
  totalHpp: number;
  suggestedOfflinePrice: number;
  suggestedOnlinePrice: number;
  offlineGrossProfit: number;
  offlineGrossMargin: number;
  onlineNetRevenue: number;
  onlineGrossProfit: number;
  onlineGrossMargin: number;
}

export const calculateHppAndPricing = (
  params: HppCalculationParams
): HppCalculationResult => {
  const yieldCount = Math.max(1, params.portionYield || 1);
  const totalHpp = Math.round(
    (params.rawIngredientsCost + params.packagingCost + params.utilityCost) / yieldCount
  );

  const marginDecimal = Math.min(0.9, Math.max(0.1, params.targetMarginPercent / 100));
  const commissionDecimal = Math.min(0.5, Math.max(0, (params.platformCommissionPercent || 20) / 100));

  // Formula: Offline Price = HPP / (1 - Margin), rounded to nearest 500
  const rawOffline = totalHpp / (1 - marginDecimal);
  const suggestedOfflinePrice = Math.round(rawOffline / 500) * 500;

  // Formula: Online Price = Offline Price / (1 - Commission), rounded to nearest 500
  const rawOnline = suggestedOfflinePrice / (1 - commissionDecimal);
  const suggestedOnlinePrice = Math.round(rawOnline / 500) * 500;

  // Offline profit & margin
  const offlineGrossProfit = suggestedOfflinePrice - totalHpp;
  const offlineGrossMargin =
    suggestedOfflinePrice > 0
      ? Math.round(((suggestedOfflinePrice - totalHpp) / suggestedOfflinePrice) * 1000) / 10
      : 0;

  // Online net received after platform commission
  const onlineNetRevenue = suggestedOnlinePrice * (1 - commissionDecimal);
  const onlineGrossProfit = Math.round(onlineNetRevenue - totalHpp);
  const onlineGrossMargin =
    suggestedOnlinePrice > 0
      ? Math.round((onlineGrossProfit / onlineNetRevenue) * 1000) / 10
      : 0;

  return {
    rawIngredientsCost: params.rawIngredientsCost,
    packagingCost: params.packagingCost,
    utilityCost: params.utilityCost,
    totalHpp,
    suggestedOfflinePrice,
    suggestedOnlinePrice,
    offlineGrossProfit,
    offlineGrossMargin,
    onlineNetRevenue: Math.round(onlineNetRevenue),
    onlineGrossProfit,
    onlineGrossMargin,
  };
};
