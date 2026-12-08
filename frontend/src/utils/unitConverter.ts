export type UnitFamily = 'weight' | 'volume' | 'count';

export interface UnitDefinition {
  normalizedUnit: string;
  family: UnitFamily;
  /** Factor relative to canonical family unit (`gram` for weight, `ml` for volume, `1` for count). */
  factorToFamilyBase: number;
}

export interface UnitConversionResult {
  ok: boolean;
  convertedQuantity: number | null;
  factor: number | null;
  fromUnit: string;
  toUnit: string;
  error?: string;
}

export interface BaseUnitCostResult {
  ok: boolean;
  baseUnitCost: number;
  convertedPurchaseQuantity: number | null;
  normalizedBaseUnit: string;
  normalizedPurchaseUnit: string;
  error?: string;
}

export interface IngredientUsageCostResult {
  ok: boolean;
  cost: number;
  normalizedUsageQuantity: number | null;
  normalizedBaseUnit: string;
  normalizedUsageUnit: string;
  error?: string;
}

const WEIGHT_FACTORS_TO_GRAM: Record<string, { canonical: string; factor: number }> = {
  g: { canonical: 'gram', factor: 1 },
  gr: { canonical: 'gram', factor: 1 },
  gram: { canonical: 'gram', factor: 1 },
  ons: { canonical: 'ons', factor: 100 },
  kg: { canonical: 'kg', factor: 1000 },
  kilogram: { canonical: 'kg', factor: 1000 },
};

const VOLUME_FACTORS_TO_ML: Record<string, { canonical: string; factor: number }> = {
  ml: { canonical: 'ml', factor: 1 },
  mililiter: { canonical: 'ml', factor: 1 },
  milliliter: { canonical: 'ml', factor: 1 },
  cc: { canonical: 'ml', factor: 1 },
  l: { canonical: 'liter', factor: 1000 },
  liter: { canonical: 'liter', factor: 1000 },
};

const WEIGHT_UNITS = ['gram', 'ons', 'kg'] as const;
const VOLUME_UNITS = ['ml', 'liter'] as const;

/**
 * Clean floating-point noise without truncating valid sub-rupiah precision.
 */
function sanitizeDecimal(value: number, maxDecimals = 8): number {
  if (!Number.isFinite(value)) return 0;
  const scale = Math.pow(10, maxDecimals);
  return Math.round(value * scale) / scale;
}

/**
 * Round base unit cost to 4 decimal places to match PostgreSQL `numeric(15,4)`
 * (`ingredients.latest_unit_cost`) and avoid integer-rounding drift.
 */
export function roundUnitCost(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 10000) / 10000;
}

/**
 * Normalize unit text to its canonical name.
 */
export function normalizeUnit(unit: string): string {
  const cleaned = (unit || '').trim().toLowerCase();
  if (!cleaned) return '';
  if (WEIGHT_FACTORS_TO_GRAM[cleaned]) {
    return WEIGHT_FACTORS_TO_GRAM[cleaned].canonical;
  }
  if (VOLUME_FACTORS_TO_ML[cleaned]) {
    return VOLUME_FACTORS_TO_ML[cleaned].canonical;
  }
  return cleaned;
}

/**
 * Resolve unit family and conversion factor within that family.
 */
export function getUnitDefinition(unit: string): UnitDefinition {
  const cleaned = (unit || '').trim().toLowerCase();
  const weightSpec = WEIGHT_FACTORS_TO_GRAM[cleaned];
  if (weightSpec) {
    return {
      normalizedUnit: weightSpec.canonical,
      family: 'weight',
      factorToFamilyBase: weightSpec.factor,
    };
  }

  const volumeSpec = VOLUME_FACTORS_TO_ML[cleaned];
  if (volumeSpec) {
    return {
      normalizedUnit: volumeSpec.canonical,
      family: 'volume',
      factorToFamilyBase: volumeSpec.factor,
    };
  }

  return {
    normalizedUnit: cleaned,
    family: 'count',
    factorToFamilyBase: 1,
  };
}

/**
 * Determine whether two units belong to the same compatible family.
 * Weight (`gram`, `ons`, `kg`) and volume (`ml`, `liter`) convert within their own family.
 * Count units (`pcs`, `butir`, `bungkus`, `lembar`, etc.) ONLY match identical units.
 */
export function areUnitsCompatible(fromUnit: string, toUnit: string): boolean {
  const fromDef = getUnitDefinition(fromUnit);
  const toDef = getUnitDefinition(toUnit);

  if (!fromDef.normalizedUnit || !toDef.normalizedUnit) {
    return false;
  }

  if (fromDef.family !== toDef.family) {
    return false;
  }

  if (fromDef.family === 'count') {
    return fromDef.normalizedUnit === toDef.normalizedUnit;
  }

  return true;
}

/**
 * List compatible recipe/purchase units for a given base unit.
 */
export function getCompatibleUnits(baseUnit: string): string[] {
  const def = getUnitDefinition(baseUnit);
  if (!def.normalizedUnit) return [];
  if (def.family === 'weight') return [...WEIGHT_UNITS];
  if (def.family === 'volume') return [...VOLUME_UNITS];
  return [def.normalizedUnit];
}

/**
 * Convert `quantity` from `fromUnit` into `toUnit`.
 * Never falls back to 1:1 for incompatible unit families.
 */
export function convertUnitQuantity(
  quantity: number,
  fromUnit: string,
  toUnit: string
): UnitConversionResult {
  const fromDef = getUnitDefinition(fromUnit);
  const toDef = getUnitDefinition(toUnit);

  if (!fromDef.normalizedUnit || !toDef.normalizedUnit) {
    return {
      ok: false,
      convertedQuantity: null,
      factor: null,
      fromUnit: fromDef.normalizedUnit,
      toUnit: toDef.normalizedUnit,
      error: 'Satuan asal dan satuan tujuan wajib diisi.',
    };
  }

  if (!Number.isFinite(quantity) || quantity < 0) {
    return {
      ok: false,
      convertedQuantity: null,
      factor: null,
      fromUnit: fromDef.normalizedUnit,
      toUnit: toDef.normalizedUnit,
      error: 'Jumlah konversi harus berupa angka >= 0.',
    };
  }

  if (!areUnitsCompatible(fromUnit, toUnit)) {
    return {
      ok: false,
      convertedQuantity: null,
      factor: null,
      fromUnit: fromDef.normalizedUnit,
      toUnit: toDef.normalizedUnit,
      error: `Satuan "${fromDef.normalizedUnit}" tidak kompatibel dengan satuan "${toDef.normalizedUnit}". Gunakan satuan dari kelompok yang sama.`,
    };
  }

  const factor = sanitizeDecimal(fromDef.factorToFamilyBase / toDef.factorToFamilyBase, 10);
  const convertedQuantity = sanitizeDecimal(quantity * factor, 8);

  return {
    ok: true,
    convertedQuantity,
    factor,
    fromUnit: fromDef.normalizedUnit,
    toUnit: toDef.normalizedUnit,
  };
}

/**
 * Compute cost per 1 `baseUnit` from purchase pack price and quantity.
 * Preserves 4-decimal sub-rupiah precision matching PostgreSQL `numeric(15,4)`.
 */
export function calculateBaseUnitCost(
  purchasePrice: number,
  purchaseQuantity: number,
  purchaseUnit: string,
  baseUnit: string
): BaseUnitCostResult {
  const normalizedBaseUnit = normalizeUnit(baseUnit);
  const normalizedPurchaseUnit = normalizeUnit(purchaseUnit);

  if (!Number.isFinite(purchasePrice) || purchasePrice < 0) {
    return {
      ok: false,
      baseUnitCost: 0,
      convertedPurchaseQuantity: null,
      normalizedBaseUnit,
      normalizedPurchaseUnit,
      error: 'Harga pembelian tidak boleh bernilai negatif.',
    };
  }

  if (!Number.isFinite(purchaseQuantity) || purchaseQuantity <= 0) {
    return {
      ok: false,
      baseUnitCost: 0,
      convertedPurchaseQuantity: null,
      normalizedBaseUnit,
      normalizedPurchaseUnit,
      error: 'Jumlah pembelian harus lebih dari 0.',
    };
  }

  const conversion = convertUnitQuantity(purchaseQuantity, purchaseUnit, baseUnit);
  if (!conversion.ok || !conversion.convertedQuantity || conversion.convertedQuantity <= 0) {
    return {
      ok: false,
      baseUnitCost: 0,
      convertedPurchaseQuantity: null,
      normalizedBaseUnit,
      normalizedPurchaseUnit,
      error: conversion.error || 'Gagal mengonversi satuan pembelian ke satuan dasar.',
    };
  }

  const baseUnitCost = roundUnitCost(purchasePrice / conversion.convertedQuantity);

  return {
    ok: true,
    baseUnitCost,
    convertedPurchaseQuantity: conversion.convertedQuantity,
    normalizedBaseUnit,
    normalizedPurchaseUnit,
  };
}

/**
 * Compute ingredient usage cost AND the normalized quantity in the ingredient's `baseUnit`
 * (aligned with `product_recipe_details.quantity * ingredients.latest_unit_cost` in PostgreSQL).
 */
export function calculateIngredientUsageCost(
  baseUnitCost: number,
  baseUnit: string,
  usageQuantity: number,
  usageUnit: string
): IngredientUsageCostResult {
  const normalizedBaseUnit = normalizeUnit(baseUnit);
  const normalizedUsageUnit = normalizeUnit(usageUnit);

  if (!Number.isFinite(baseUnitCost) || baseUnitCost < 0) {
    return {
      ok: false,
      cost: 0,
      normalizedUsageQuantity: null,
      normalizedBaseUnit,
      normalizedUsageUnit,
      error: 'Biaya satuan dasar bahan baku tidak boleh negatif.',
    };
  }

  if (!Number.isFinite(usageQuantity) || usageQuantity < 0) {
    return {
      ok: false,
      cost: 0,
      normalizedUsageQuantity: null,
      normalizedBaseUnit,
      normalizedUsageUnit,
      error: 'Jumlah pemakaian bahan baku tidak boleh negatif.',
    };
  }

  const conversion = convertUnitQuantity(usageQuantity, usageUnit, baseUnit);
  if (!conversion.ok || conversion.convertedQuantity === null) {
    return {
      ok: false,
      cost: 0,
      normalizedUsageQuantity: null,
      normalizedBaseUnit,
      normalizedUsageUnit,
      error: conversion.error,
    };
  }

  const cost = sanitizeDecimal(conversion.convertedQuantity * baseUnitCost, 4);

  return {
    ok: true,
    cost,
    normalizedUsageQuantity: conversion.convertedQuantity,
    normalizedBaseUnit,
    normalizedUsageUnit,
  };
}
