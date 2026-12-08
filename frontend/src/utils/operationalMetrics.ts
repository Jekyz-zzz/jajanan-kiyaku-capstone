import {
  ExpenseRecord,
  TransactionRecord,
  isCompletedTransaction,
} from '../data/transactionStore';
import { DashboardPeriodFilter } from '../types/dashboard';
import {
  DashboardMappedPeriod,
  toLocalDateString,
} from '../components/keuangan/FinanceControlBar';
import {
  formatIndonesianDateFull,
  ID_MONTH_NAMES,
  ID_MONTH_NAMES_SHORT,
} from './chartUtils';

export interface OperationalStatusBuckets {
  completed: TransactionRecord[];
  active: TransactionRecord[];
  draft: TransactionRecord[];
  cancelled: TransactionRecord[];
}

export interface OperationalSummaryMetrics {
  // Sales & Cash Inflow (completed transactions only)
  grossSales: number; // SUM(totalAmount) = productSales + extraFees
  productSales: number; // SUM(max(0, subtotal - discountAmount)), excludes extraFee
  extraFees: number; // SUM(extraFee) — kept separate from product revenue/profit
  netCashInflow: number; // Actual net cash received after QRIS admin fee (Rp0 for Rp0 non-cash promo)
  qrisAdminFees: number; // SUM(qrisAdminFee) on completed QRIS transactions
  totalHppSnapshot: number; // SUM(totalHpp) — preserved historical snapshot per transaction
  revenueGrowth: number | null;

  // Payment method cash breakdown (completed transactions only)
  cashByMethod: {
    tunai: number;
    qris: number;
    transfer: number;
  };

  // Order counts separated strictly by operational status
  completedOrders: number;
  activeOrders: number; // diproses + menunggu_pembayaran
  draftOrders: number;
  cancelledOrders: number; // dibatalkan + refund
  avgOrderValue: number; // grossSales / completedOrders

  // Expenses (active expenses only, excludes cancelled & draft)
  totalExpenses: number;
  topExpenseCategory: { category: string; amount: number } | null;

  // Outlet leader (completed sales only, no hardcoded default outlet name)
  topOutlet: { name: string; revenue: number } | null;
}

export interface OperationalSalesChartPoint {
  label: string;
  shortLabel: string;
  tooltipLabel: string;
  revenue: number;
  orders: number;
  isPeak?: boolean;
}

export interface OperationalSalesChartResult {
  chartData: OperationalSalesChartPoint[];
  totalRevenue: number;
  totalOrders: number;
  growthPercent: number | null;
}

export interface BestSellingProductItem {
  productId: string;
  name: string;
  portions: number;
  percentage: number;
}

export const OPERATIONAL_HOURLY_SLOTS = [
  { label: '06:00', rangeText: '00:00–06:00 WIB', startH: 0, endH: 6 },
  { label: '09:00', rangeText: '06:00–09:00 WIB', startH: 6, endH: 9 },
  { label: '12:00', rangeText: '09:00–12:00 WIB', startH: 9, endH: 12 },
  { label: '15:00', rangeText: '12:00–15:00 WIB', startH: 12, endH: 15 },
  { label: '18:00', rangeText: '15:00–18:00 WIB', startH: 15, endH: 18 },
  { label: '21:00', rangeText: '18:00–21:00 WIB', startH: 18, endH: 21 },
  { label: '24:00', rangeText: '21:00–23:59 WIB', startH: 21, endH: 24 },
] as const;

/**
 * Checks whether a timestamp falls within a half-open interval [start, endExclusive).
 * Prevents double-counting on adjacent bucket boundaries (e.g., exact 06:00:00.000).
 */
export function isWithinHalfOpenInterval(
  date: Date,
  startInclusive: Date,
  endExclusive: Date
): boolean {
  const ts = date.getTime();
  return ts >= startInclusive.getTime() && ts < endExclusive.getTime();
}

/**
 * Active expense rule: excludes cancelled and draft expenses.
 */
export function isActiveExpense(expense: ExpenseRecord): boolean {
  return expense.status !== 'Dibatalkan' && expense.status !== 'Draft';
}

/**
 * Product sales net of discount, strictly excluding extraFee (shipping/delivery fee)
 * so extraFee is never counted as product profit.
 */
export function getTransactionProductSales(tx: TransactionRecord): number {
  const subtotal = Math.max(0, tx.subtotal || 0);
  const discount = Math.max(0, tx.discountAmount || 0);
  return Math.max(0, subtotal - discount);
}

/**
 * Actual net cash inflow from a completed transaction.
 * Mirrors transactionStore.recordPaymentMutation:
 * - Non-completed, unpaid, or Rp0 (100% discount) transactions contribute Rp0 cash inflow.
 * - QRIS uses qrisNet (or totalAmount - qrisAdminFee).
 * - Tunai & Transfer use totalAmount.
 */
export function getTransactionCashInflow(tx: TransactionRecord): number {
  if (!isCompletedTransaction(tx.status)) return 0;
  if (!tx.payment || (tx.totalAmount || 0) <= 0) return 0;

  if (tx.payment.method === 'qris') {
    const adminFee = Math.max(0, tx.payment.qrisAdminFee || 0);
    return Math.max(0, tx.payment.qrisNet ?? tx.totalAmount - adminFee);
  }

  return Math.max(0, tx.totalAmount || 0);
}

/**
 * Actual QRIS admin fee deducted on a completed QRIS transaction.
 */
export function getTransactionQrisAdminFee(tx: TransactionRecord): number {
  if (!isCompletedTransaction(tx.status)) return 0;
  if (!tx.payment || tx.payment.method !== 'qris' || (tx.totalAmount || 0) <= 0) {
    return 0;
  }
  return Math.max(0, tx.payment.qrisAdminFee || 0);
}

/**
 * Splits transactions into 4 mutually exclusive operational status buckets.
 */
export function categorizeTransactionsByStatus(
  transactions: TransactionRecord[]
): OperationalStatusBuckets {
  const completed: TransactionRecord[] = [];
  const active: TransactionRecord[] = [];
  const draft: TransactionRecord[] = [];
  const cancelled: TransactionRecord[] = [];

  for (const tx of transactions) {
    if (isCompletedTransaction(tx.status)) {
      completed.push(tx);
    } else if (tx.status === 'diproses' || tx.status === 'menunggu_pembayaran') {
      active.push(tx);
    } else if (tx.status === 'draft') {
      draft.push(tx);
    } else {
      cancelled.push(tx);
    }
  }

  return { completed, active, draft, cancelled };
}

/**
 * Computes all Dashboard Operational KPI metrics from actual store data.
 */
export function computeOperationalSummary(params: {
  transactions: TransactionRecord[];
  expenses: ExpenseRecord[];
  periodRange: DashboardMappedPeriod;
  matchOutlet: (outletName: string | undefined) => boolean;
}): OperationalSummaryMetrics {
  const { transactions, expenses, periodRange, matchOutlet } = params;

  const rangeStart = periodRange.start;
  const rangeEndExclusive = new Date(periodRange.end.getTime() + 1);

  const outletTransactions = transactions.filter((t) => matchOutlet(t.outlet));
  const periodTransactions = outletTransactions.filter((t) =>
    isWithinHalfOpenInterval(new Date(t.createdAt), rangeStart, rangeEndExclusive)
  );

  const buckets = categorizeTransactionsByStatus(periodTransactions);
  const completedTxs = buckets.completed;

  let grossSales = 0;
  let productSales = 0;
  let extraFees = 0;
  let netCashInflow = 0;
  let qrisAdminFees = 0;
  let totalHppSnapshot = 0;
  const cashByMethod = { tunai: 0, qris: 0, transfer: 0 };
  const outletTotals = new Map<string, number>();

  for (const tx of completedTxs) {
    const amount = Math.max(0, tx.totalAmount || 0);
    grossSales += amount;
    productSales += getTransactionProductSales(tx);
    extraFees += Math.max(0, tx.extraFee || 0);
    totalHppSnapshot += Math.max(0, tx.totalHpp || 0);

    const cashIn = getTransactionCashInflow(tx);
    netCashInflow += cashIn;
    qrisAdminFees += getTransactionQrisAdminFee(tx);

    if (cashIn > 0 && tx.payment) {
      if (tx.payment.method === 'tunai') cashByMethod.tunai += cashIn;
      else if (tx.payment.method === 'qris') cashByMethod.qris += cashIn;
      else if (tx.payment.method === 'transfer') cashByMethod.transfer += cashIn;
    }

    const outletName = tx.outlet?.trim() || 'Outlet Tidak Tercatat';
    outletTotals.set(outletName, (outletTotals.get(outletName) || 0) + amount);
  }

  let topOutlet: { name: string; revenue: number } | null = null;
  for (const [name, revenue] of outletTotals.entries()) {
    if (revenue > 0 && (!topOutlet || revenue > topOutlet.revenue)) {
      topOutlet = { name, revenue };
    }
  }

  // Growth vs previous equal-length half-open window [prevStart, rangeStart)
  const durationMs = Math.max(1, rangeEndExclusive.getTime() - rangeStart.getTime());
  const prevStart = new Date(rangeStart.getTime() - durationMs);
  const prevGrossSales = outletTransactions
    .filter(
      (t) =>
        isCompletedTransaction(t.status) &&
        isWithinHalfOpenInterval(new Date(t.createdAt), prevStart, rangeStart)
    )
    .reduce((sum, t) => sum + Math.max(0, t.totalAmount || 0), 0);

  const revenueGrowth =
    prevGrossSales > 0
      ? Number((((grossSales - prevGrossSales) / prevGrossSales) * 100).toFixed(1))
      : null;

  // Active expenses only (excludes Dibatalkan & Draft)
  const periodActiveExpenses = expenses.filter(
    (e) =>
      isActiveExpense(e) &&
      matchOutlet(e.outlet) &&
      isWithinHalfOpenInterval(new Date(e.date), rangeStart, rangeEndExclusive)
  );

  let totalExpenses = 0;
  const categoryTotals = new Map<string, number>();
  for (const exp of periodActiveExpenses) {
    const amt = Math.max(0, exp.amount || 0);
    totalExpenses += amt;
    const cat = exp.category || 'Lainnya';
    categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + amt);
  }

  let topExpenseCategory: { category: string; amount: number } | null = null;
  for (const [category, amount] of categoryTotals.entries()) {
    if (amount > 0 && (!topExpenseCategory || amount > topExpenseCategory.amount)) {
      topExpenseCategory = { category, amount };
    }
  }

  const completedOrders = completedTxs.length;
  const avgOrderValue = completedOrders > 0 ? Math.round(grossSales / completedOrders) : 0;

  return {
    grossSales,
    productSales,
    extraFees,
    netCashInflow,
    qrisAdminFees,
    totalHppSnapshot,
    revenueGrowth,
    cashByMethod,
    completedOrders,
    activeOrders: buckets.active.length,
    draftOrders: buckets.draft.length,
    cancelledOrders: buckets.cancelled.length,
    avgOrderValue,
    totalExpenses,
    topExpenseCategory,
    topOutlet,
  };
}

/**
 * Builds operational sales chart buckets (completed sales & order count ONLY)
 * using strict half-open intervals [start, endExclusive) so no timestamp is double-counted or dropped.
 */
export function buildOperationalSalesChart(params: {
  transactions: TransactionRecord[];
  periodFilter: DashboardPeriodFilter;
  periodRange: DashboardMappedPeriod;
  matchOutlet: (outletName: string | undefined) => boolean;
}): OperationalSalesChartResult {
  const { transactions, periodFilter, periodRange, matchOutlet } = params;

  const rangeStart = periodRange.start;
  const rangeEndExclusive = new Date(periodRange.end.getTime() + 1);

  const completedOutletTxs = transactions.filter(
    (t) => matchOutlet(t.outlet) && isCompletedTransaction(t.status)
  );

  const periodTxs = completedOutletTxs.filter((t) =>
    isWithinHalfOpenInterval(new Date(t.createdAt), rangeStart, rangeEndExclusive)
  );

  const durationMs = Math.max(1, rangeEndExclusive.getTime() - rangeStart.getTime());
  const prevStart = new Date(rangeStart.getTime() - durationMs);
  const prevRevenue = completedOutletTxs
    .filter((t) => isWithinHalfOpenInterval(new Date(t.createdAt), prevStart, rangeStart))
    .reduce((sum, t) => sum + Math.max(0, t.totalAmount || 0), 0);

  const summarizeBucket = (items: TransactionRecord[]) => ({
    revenue: items.reduce((sum, t) => sum + Math.max(0, t.totalAmount || 0), 0),
    orders: items.length,
  });

  const rawPoints: OperationalSalesChartPoint[] = [];
  const isSingleDay =
    periodFilter.mode === 'hari_ini' ||
    periodRange.customStartDate === periodRange.customEndDate;

  if (isSingleDay) {
    const y = periodRange.start.getFullYear();
    const m = periodRange.start.getMonth();
    const d = periodRange.start.getDate();
    const fullDate = formatIndonesianDateFull(toLocalDateString(new Date(y, m, d)));

    for (const slot of OPERATIONAL_HOURLY_SLOTS) {
      const slotStart = new Date(y, m, d, slot.startH, 0, 0, 0);
      // Half-open [start, endExclusive): endH === 24 maps cleanly to next day 00:00:00.000
      const slotEndExclusive =
        slot.endH === 24
          ? new Date(y, m, d + 1, 0, 0, 0, 0)
          : new Date(y, m, d, slot.endH, 0, 0, 0);

      const slotTxs = periodTxs.filter((t) =>
        isWithinHalfOpenInterval(new Date(t.createdAt), slotStart, slotEndExclusive)
      );

      rawPoints.push({
        label: `${slot.rangeText} (${fullDate})`,
        shortLabel: slot.label,
        tooltipLabel: `${slot.rangeText} (${fullDate})`,
        ...summarizeBucket(slotTxs),
      });
    }
  } else if (periodFilter.mode === 'bulan_ini') {
    const y = periodRange.start.getFullYear();
    const m = periodRange.start.getMonth();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const monthName = ID_MONTH_NAMES[m];
    const shortMonth = ID_MONTH_NAMES_SHORT[m];
    const weekRanges: Array<[number, number]> = [
      [1, 7],
      [8, 14],
      [15, 21],
      [22, daysInMonth],
    ];

    weekRanges.forEach(([startDay, endDay], idx) => {
      const wStart = new Date(y, m, startDay, 0, 0, 0, 0);
      const wEndExclusive = new Date(y, m, endDay + 1, 0, 0, 0, 0);
      const slotTxs = periodTxs.filter((t) =>
        isWithinHalfOpenInterval(new Date(t.createdAt), wStart, wEndExclusive)
      );

      rawPoints.push({
        label: `Minggu ${idx + 1} (${startDay}–${endDay} ${monthName} ${y})`,
        shortLabel: `${startDay}–${endDay} ${shortMonth}`,
        tooltipLabel: `${startDay}–${endDay} ${monthName} ${y}`,
        ...summarizeBucket(slotTxs),
      });
    });
  } else if (periodFilter.mode === 'tahun_ini') {
    const y = periodRange.start.getFullYear();
    for (let mIdx = 0; mIdx < 12; mIdx++) {
      const mStart = new Date(y, mIdx, 1, 0, 0, 0, 0);
      const mEndExclusive = new Date(y, mIdx + 1, 1, 0, 0, 0, 0);
      const slotTxs = periodTxs.filter((t) =>
        isWithinHalfOpenInterval(new Date(t.createdAt), mStart, mEndExclusive)
      );
      const fullMonth = `${ID_MONTH_NAMES[mIdx]} ${y}`;
      rawPoints.push({
        label: fullMonth,
        shortLabel: ID_MONTH_NAMES_SHORT[mIdx],
        tooltipLabel: fullMonth,
        ...summarizeBucket(slotTxs),
      });
    }
  } else {
    const startDay = new Date(
      periodRange.start.getFullYear(),
      periodRange.start.getMonth(),
      periodRange.start.getDate()
    );
    const endDay = new Date(
      periodRange.end.getFullYear(),
      periodRange.end.getMonth(),
      periodRange.end.getDate()
    );
    const diffDays =
      Math.round((endDay.getTime() - startDay.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    if (diffDays <= 31) {
      const cursor = new Date(startDay);
      while (cursor <= endDay) {
        const y = cursor.getFullYear();
        const m = cursor.getMonth();
        const d = cursor.getDate();
        const dayStart = new Date(y, m, d, 0, 0, 0, 0);
        const dayEndExclusive = new Date(y, m, d + 1, 0, 0, 0, 0);
        const key = toLocalDateString(dayStart);
        const slotTxs = periodTxs.filter((t) =>
          isWithinHalfOpenInterval(new Date(t.createdAt), dayStart, dayEndExclusive)
        );
        const fullDate = formatIndonesianDateFull(key);
        rawPoints.push({
          label: fullDate,
          shortLabel: `${d} ${ID_MONTH_NAMES_SHORT[m]}`,
          tooltipLabel: fullDate,
          ...summarizeBucket(slotTxs),
        });
        cursor.setDate(cursor.getDate() + 1);
      }
    } else if (diffDays <= 92) {
      const stepDays = Math.ceil(diffDays / 10);
      for (let i = 0; i < diffDays; i += stepDays) {
        const sDate = new Date(startDay);
        sDate.setDate(sDate.getDate() + i);
        const eDate = new Date(sDate);
        eDate.setDate(eDate.getDate() + stepDays - 1);
        if (eDate > endDay) eDate.setTime(endDay.getTime());

        const wStart = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate(), 0, 0, 0, 0);
        const wEndExclusive = new Date(
          eDate.getFullYear(),
          eDate.getMonth(),
          eDate.getDate() + 1,
          0,
          0,
          0,
          0
        );
        const slotTxs = periodTxs.filter((t) =>
          isWithinHalfOpenInterval(new Date(t.createdAt), wStart, wEndExclusive)
        );
        const sFull = formatIndonesianDateFull(toLocalDateString(sDate));
        const eFull = formatIndonesianDateFull(toLocalDateString(eDate));
        const shortLbl = `${sDate.getDate()} ${ID_MONTH_NAMES_SHORT[sDate.getMonth()]}`;
        const rangeLbl = sFull === eFull ? sFull : `${sFull} – ${eFull}`;
        rawPoints.push({
          label: rangeLbl,
          shortLabel: shortLbl,
          tooltipLabel: rangeLbl,
          ...summarizeBucket(slotTxs),
        });
      }
    } else {
      let cy = startDay.getFullYear();
      let cm = startDay.getMonth();
      const ey = endDay.getFullYear();
      const em = endDay.getMonth();
      const spansMultipleYears = cy !== ey;

      while (cy < ey || (cy === ey && cm <= em)) {
        const mStart = new Date(cy, cm, 1, 0, 0, 0, 0);
        const mEndExclusive = new Date(cy, cm + 1, 1, 0, 0, 0, 0);
        const slotTxs = periodTxs.filter((t) =>
          isWithinHalfOpenInterval(new Date(t.createdAt), mStart, mEndExclusive)
        );
        const shortYear = String(cy).slice(-2);
        const fullMonth = `${ID_MONTH_NAMES[cm]} ${cy}`;
        rawPoints.push({
          label: fullMonth,
          shortLabel: spansMultipleYears
            ? `${ID_MONTH_NAMES_SHORT[cm]} '${shortYear}`
            : ID_MONTH_NAMES_SHORT[cm],
          tooltipLabel: fullMonth,
          ...summarizeBucket(slotTxs),
        });
        cm += 1;
        if (cm > 11) {
          cm = 0;
          cy += 1;
        }
      }
    }
  }

  const peakRevenue = rawPoints.reduce((max, p) => Math.max(max, p.revenue), 0);
  const chartData = rawPoints.map((p) => ({
    ...p,
    isPeak: peakRevenue > 0 && p.revenue === peakRevenue,
  }));

  const totalRevenue = periodTxs.reduce((sum, t) => sum + Math.max(0, t.totalAmount || 0), 0);
  const totalOrders = periodTxs.length;
  const growthPercent =
    prevRevenue > 0
      ? Number((((totalRevenue - prevRevenue) / prevRevenue) * 100).toFixed(1))
      : null;

  return {
    chartData,
    totalRevenue,
    totalOrders,
    growthPercent,
  };
}

/**
 * Returns up to `limit` latest non-draft orders sorted descending by createdAt.
 */
export function getRecentOperationalOrders(params: {
  transactions: TransactionRecord[];
  periodRange: DashboardMappedPeriod;
  matchOutlet: (outletName: string | undefined) => boolean;
  limit?: number;
}): TransactionRecord[] {
  const { transactions, periodRange, matchOutlet, limit = 5 } = params;
  const rangeStart = periodRange.start;
  const rangeEndExclusive = new Date(periodRange.end.getTime() + 1);

  return transactions
    .filter(
      (t) =>
        t.status !== 'draft' &&
        matchOutlet(t.outlet) &&
        isWithinHalfOpenInterval(new Date(t.createdAt), rangeStart, rangeEndExclusive)
    )
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);
}

/**
 * Computes top selling products from completed transactions grouped by stable productId.
 */
export function computeBestSellingProducts(params: {
  transactions: TransactionRecord[];
  periodRange: DashboardMappedPeriod;
  matchOutlet: (outletName: string | undefined) => boolean;
  productNameById?: Map<string, string>;
  limit?: number;
}): BestSellingProductItem[] {
  const { transactions, periodRange, matchOutlet, productNameById, limit = 3 } = params;
  const rangeStart = periodRange.start;
  const rangeEndExclusive = new Date(periodRange.end.getTime() + 1);

  const productMap = new Map<string, { productId: string; name: string; portions: number }>();
  let totalPortions = 0;

  for (const tx of transactions) {
    if (!isCompletedTransaction(tx.status)) continue;
    if (!matchOutlet(tx.outlet)) continue;
    if (!isWithinHalfOpenInterval(new Date(tx.createdAt), rangeStart, rangeEndExclusive)) {
      continue;
    }

    for (const item of tx.items) {
      const qty = Math.max(0, item.quantity || 0);
      if (qty <= 0) continue;

      const key = item.productId || item.productName;
      const displayName =
        (item.productId && productNameById?.get(item.productId)) || item.productName;

      totalPortions += qty;
      const existing = productMap.get(key);
      if (existing) {
        existing.portions += qty;
        existing.name = displayName;
      } else {
        productMap.set(key, {
          productId: key,
          name: displayName,
          portions: qty,
        });
      }
    }
  }

  if (totalPortions === 0) return [];

  return Array.from(productMap.values())
    .sort((a, b) => b.portions - a.portions)
    .slice(0, limit)
    .map((item) => ({
      ...item,
      percentage: Number(((item.portions / totalPortions) * 100).toFixed(1)),
    }));
}
