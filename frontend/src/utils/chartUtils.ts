export const ID_MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const ID_MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agt',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export const ID_DAY_NAMES = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

/**
 * Formats an integer or numeric Rupiah value without abbreviations (e.g., Rp0, Rp50.000, Rp250.000).
 */
export function formatRupiahFull(value: number): string {
  const rounded = Math.round(value || 0);
  if (rounded < 0) {
    return `-Rp${Math.abs(rounded).toLocaleString('id-ID')}`;
  }
  return `Rp${rounded.toLocaleString('id-ID')}`;
}

export interface RupiahAxisScale {
  domainMax: number;
  ticks: number[];
  yAxisWidth: number;
}

const NICE_RUPIAH_STEPS = [
  50_000,
  100_000,
  150_000,
  200_000,
  250_000,
  500_000,
  1_000_000,
  2_000_000,
  2_500_000,
  5_000_000,
  10_000_000,
  20_000_000,
  25_000_000,
  50_000_000,
  100_000_000,
];

/**
 * Computes clean Rupiah Y-axis domain and ticks using Rp50.000 as the base interval
 * and scaling dynamically to clean multiples for larger data so values are never clipped.
 */
export function computeRupiahAxisScale(maxValue: number): RupiahAxisScale {
  if (!Number.isFinite(maxValue) || maxValue <= 0) {
    const defaultTicks = [0, 50_000, 100_000, 150_000, 200_000, 250_000];
    return {
      domainMax: 250_000,
      ticks: defaultTicks,
      yAxisWidth: 78,
    };
  }

  let step = 50_000;
  let intervals = Math.max(2, Math.ceil(maxValue / step));

  if (intervals > 6) {
    const matchedStep = NICE_RUPIAH_STEPS.find((candidate) => Math.ceil(maxValue / candidate) <= 6);
    if (matchedStep) {
      step = matchedStep;
    } else {
      const magnitude = Math.pow(10, Math.floor(Math.log10(maxValue / 5)));
      step = Math.ceil(maxValue / (5 * magnitude)) * magnitude;
    }
    intervals = Math.max(2, Math.ceil(maxValue / step));
  }

  const domainMax = intervals * step;
  const ticks: number[] = [];
  for (let i = 0; i <= intervals; i++) {
    ticks.push(i * step);
  }

  const longestTickLabel = formatRupiahFull(domainMax);
  const yAxisWidth = Math.max(74, longestTickLabel.length * 7 + 16);

  return {
    domainMax,
    ticks,
    yAxisWidth,
  };
}

/**
 * Formats a YYYY-MM-DD string into full Indonesian date (e.g., "12 Desember 2026").
 */
export function formatIndonesianDateFull(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return dateStr;
  }
  const [y, m, d] = parts;
  const monthName = ID_MONTH_NAMES[m - 1] || '';
  return `${d} ${monthName} ${y}`;
}

/**
 * Formats a YYYY-MM string into full Indonesian month-year (e.g., "Desember 2026").
 */
export function formatIndonesianMonthYear(monthStr: string): string {
  const parts = monthStr.split('-').map(Number);
  if (parts.length < 2 || parts.some((n) => Number.isNaN(n))) {
    return monthStr;
  }
  const [y, m] = parts;
  const monthName = ID_MONTH_NAMES[m - 1] || '';
  return `${monthName} ${y}`;
}
