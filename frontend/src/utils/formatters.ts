/**
 * Utility functions for formatting Indonesian currency, numbers, and dates
 * for Jajanan Kiyaku F&B management SaaS.
 */

/**
 * Format number to Indonesian Rupiah (e.g. Rp 14.500)
 */
export const formatRupiah = (amount: number, withPrefix = true): string => {
  const formatted = Math.round(amount).toLocaleString('id-ID');
  return withPrefix ? `Rp ${formatted}` : formatted;
};

/**
 * Format large number to Millions (Juta) format (e.g. Rp 48,75 Jt)
 */
export const formatRupiahJuta = (amountInMillions: number, withPrefix = true): string => {
  const formatted = amountInMillions.toLocaleString('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
  return withPrefix ? `Rp ${formatted} Jt` : `${formatted} Jt`;
};

/**
 * Format percentage (e.g. 62.6%)
 */
export const formatPercent = (value: number, decimals = 1): string => {
  return `${value.toFixed(decimals)}%`;
};

/**
 * Format quantity with unit (e.g. 1.480 porsi, 25 kg)
 */
export const formatQuantity = (qty: number, unit = 'porsi'): string => {
  return `${qty.toLocaleString('id-ID')} ${unit}`;
};
