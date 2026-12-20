export type TransactionDiscountType = 'nominal' | 'percent';

export interface TransactionPricingItem {
  subtotalPrice: number;
  subtotalHpp: number;
}

export interface DiscountExtraFeeValidationInput {
  subtotal: number;
  discountType: TransactionDiscountType;
  discountRawValue: string | number;
  isOnlineChannel: boolean;
  extraFeeRawValue?: string | number;
}

export interface DiscountExtraFeeValidationResult {
  isValid: boolean;
  discountError: string | null;
  extraFeeError: string | null;
  discountValue: number;
  extraFee: number;
}

export interface TransactionSummaryInput {
  items: TransactionPricingItem[];
  discountType?: TransactionDiscountType;
  discountValue?: number;
  extraFee?: number;
}

export interface TransactionSummaryResult {
  subtotal: number;
  totalHpp: number;
  discountType: TransactionDiscountType;
  discountValue: number;
  discountAmount: number;
  productSales: number;
  extraFee: number;
  totalAmount: number;
  grossProfit: number;
  grossMarginPct: number;
}

function parseRawNumericInput(raw: string | number | undefined): {
  isEmpty: boolean;
  isNegative: boolean;
  isNaNValue: boolean;
  value: number;
} {
  if (raw === undefined || raw === null) {
    return { isEmpty: true, isNegative: false, isNaNValue: false, value: 0 };
  }
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) {
      return { isEmpty: false, isNegative: false, isNaNValue: true, value: 0 };
    }
    return { isEmpty: false, isNegative: raw < 0, isNaNValue: false, value: raw };
  }
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { isEmpty: true, isNegative: false, isNaNValue: false, value: 0 };
  }
  const hasMinus = trimmed.includes('-');
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return { isEmpty: false, isNegative: hasMinus, isNaNValue: true, value: 0 };
  }
  return {
    isEmpty: false,
    isNegative: hasMinus || parsed < 0,
    isNaNValue: false,
    value: parsed,
  };
}

/**
 * Validate discount (0-100% or 0..subtotal) and extra fee (>= 0) inputs explicitly
 * without silently clamping invalid negative or out-of-range values.
 */
export function validateDiscountAndExtraFee(
  input: DiscountExtraFeeValidationInput
): DiscountExtraFeeValidationResult {
  const safeSubtotal = Math.max(0, Number.isFinite(input.subtotal) ? input.subtotal : 0);
  const disc = parseRawNumericInput(input.discountRawValue);
  let discountError: string | null = null;
  let validDiscountValue = 0;

  if (!disc.isEmpty) {
    if (disc.isNaNValue) {
      discountError = 'Nilai diskon harus berupa angka yang valid.';
    } else if (disc.isNegative) {
      discountError = 'Diskon tidak boleh bernilai negatif.';
    } else if (input.discountType === 'percent' && disc.value > 100) {
      discountError = 'Diskon persentase tidak boleh lebih dari 100%.';
    } else if (input.discountType === 'nominal' && disc.value > safeSubtotal) {
      discountError = `Diskon nominal tidak boleh melebihi subtotal (Rp ${safeSubtotal.toLocaleString('id-ID')}).`;
    } else {
      validDiscountValue = disc.value;
    }
  }

  let extraFeeError: string | null = null;
  let validExtraFee = 0;

  if (input.isOnlineChannel) {
    const fee = parseRawNumericInput(input.extraFeeRawValue);
    if (!fee.isEmpty) {
      if (fee.isNaNValue) {
        extraFeeError = 'Biaya tambahan / ongkir harus berupa angka yang valid.';
      } else if (fee.isNegative) {
        extraFeeError = 'Biaya tambahan / ongkir tidak boleh bernilai negatif.';
      } else {
        validExtraFee = fee.value;
      }
    }
  }

  return {
    isValid: !discountError && !extraFeeError,
    discountError,
    extraFeeError,
    discountValue: validDiscountValue,
    extraFee: validExtraFee,
  };
}

/**
 * Single source of truth for POS transaction totals:
 * Total = Subtotal - Diskon + Extra Fee
 * HPP is preserved intact even when discount is 100% (totalAmount = Rp0).
 */
export function calculateTransactionSummary(
  input: TransactionSummaryInput
): TransactionSummaryResult {
  const subtotal = input.items.reduce((sum, item) => sum + (item.subtotalPrice || 0), 0);
  const totalHpp = input.items.reduce((sum, item) => sum + (item.subtotalHpp || 0), 0);

  const safeExtraFee = Math.max(0, Number.isFinite(input.extraFee || 0) ? (input.extraFee || 0) : 0);
  const discountType: TransactionDiscountType =
    input.discountType === 'percent' ? 'percent' : 'nominal';
  const rawDiscVal = Math.max(
    0,
    Number.isFinite(input.discountValue || 0) ? (input.discountValue || 0) : 0
  );

  let discountValue = rawDiscVal;
  let discountAmount = 0;

  if (discountType === 'percent') {
    discountValue = Math.min(100, rawDiscVal);
    discountAmount = Math.round((subtotal * discountValue) / 100);
  } else {
    discountValue = Math.min(subtotal, rawDiscVal);
    discountAmount = discountValue;
  }

  const productSales = Math.max(0, subtotal - discountAmount);
  const totalAmount = Math.max(0, productSales + safeExtraFee);
  const grossProfit = productSales - totalHpp;
  const grossMarginPct =
    productSales > 0 ? Number(((grossProfit / productSales) * 100).toFixed(1)) : 0;

  return {
    subtotal,
    totalHpp,
    discountType,
    discountValue,
    discountAmount,
    productSales,
    extraFee: safeExtraFee,
    totalAmount,
    grossProfit,
    grossMarginPct,
  };
}

export interface QrisPaymentCalculationResult {
  isValid: boolean;
  error: string | null;
  qrisGross: number;
  qrisAdminFee: number;
  qrisNet: number;
}

/**
 * Validates manual QRIS admin fee (>= 0, <= totalAmount) and computes
 * qrisNet = qrisGross - qrisAdminFee.
 */
export function validateAndComputeQrisPayment(
  totalAmount: number,
  rawAdminFee: string | number | undefined
): QrisPaymentCalculationResult {
  const qrisGross = Math.max(0, Number.isFinite(totalAmount) ? Math.round(totalAmount) : 0);
  const parsed = parseRawNumericInput(rawAdminFee);

  if (parsed.isEmpty) {
    return {
      isValid: true,
      error: null,
      qrisGross,
      qrisAdminFee: 0,
      qrisNet: qrisGross,
    };
  }

  if (parsed.isNaNValue) {
    return {
      isValid: false,
      error: 'Biaya admin QRIS harus berupa angka yang valid.',
      qrisGross,
      qrisAdminFee: 0,
      qrisNet: qrisGross,
    };
  }

  if (parsed.isNegative) {
    return {
      isValid: false,
      error: 'Biaya admin QRIS tidak boleh bernilai negatif.',
      qrisGross,
      qrisAdminFee: 0,
      qrisNet: qrisGross,
    };
  }

  const fee = Math.round(parsed.value);
  if (fee > qrisGross) {
    return {
      isValid: false,
      error: `Biaya admin QRIS tidak boleh melebihi total transaksi (Rp ${qrisGross.toLocaleString('id-ID')}).`,
      qrisGross,
      qrisAdminFee: fee,
      qrisNet: 0,
    };
  }

  return {
    isValid: true,
    error: null,
    qrisGross,
    qrisAdminFee: fee,
    qrisNet: Math.max(0, qrisGross - fee),
  };
}

export function buildCompleteSalePayload(args: {
  paymentMethod: 'tunai' | 'transfer' | 'qris';
  paymentMethodId: string;
  accountId: string;
  qrisCalc: QrisPaymentCalculationResult;
  notes?: string;
}): {
  paymentMethodId: string;
  accountId: string;
  platformFee?: string;
  notes?: string;
} {
  const payload: {
    paymentMethodId: string;
    accountId: string;
    platformFee?: string;
    notes?: string;
  } = {
    paymentMethodId: args.paymentMethodId,
    accountId: args.accountId,
    notes: args.notes,
  };

  if (args.paymentMethod === 'qris' && args.qrisCalc.isValid && args.qrisCalc.qrisAdminFee > 0) {
    payload.platformFee = args.qrisCalc.qrisAdminFee.toFixed(2);
  }

  return payload;
}
