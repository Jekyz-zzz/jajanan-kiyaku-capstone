import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Receipt,
  ReceiptText,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  ChevronRight,
} from 'lucide-react';
import { DashboardPeriodFilter } from '../../types/dashboard';
import { useOutletStore } from '../../hooks/useOutletStore';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import { isCompletedTransaction } from '../../data/transactionStore';
import { computeDashboardPeriodRange } from '../keuangan/FinanceControlBar';

export interface MetricCardsProps {
  periodFilter: DashboardPeriodFilter;
}

const TARGET_MARGIN_PERCENT = 35;

export const MetricCards: React.FC<MetricCardsProps> = ({ periodFilter }) => {
  const navigate = useNavigate();
  const { activeOutletName, isAllOutlets, isOutletMatch, selectedOutlet } =
    useOutletStore();
  const { transactions, expenses } = useTransactionStore();

  const periodRange = useMemo(
    () => computeDashboardPeriodRange(periodFilter),
    [periodFilter]
  );

  // Compute live period-filtered metrics from actual transactions and expenses
  const data = useMemo(() => {
    const outletTransactions = transactions.filter((t) => isOutletMatch(t.outlet));

    const periodTransactions = outletTransactions.filter((t) => {
      const d = new Date(t.createdAt);
      return d >= periodRange.start && d <= periodRange.end;
    });

    const completedTxs = periodTransactions.filter((t) =>
      isCompletedTransaction(t.status)
    );
    const processingTxs = periodTransactions.filter(
      (t) => t.status === 'diproses' || t.status === 'menunggu_pembayaran'
    );

    const liveSales = completedTxs.reduce((sum, t) => sum + (t.totalAmount || 0), 0);
    const liveHpp = completedTxs.reduce((sum, t) => sum + (t.totalHpp || 0), 0);
    const totalOrders = periodTransactions.length;
    const completedOrders = completedTxs.length;
    const processingOrders = processingTxs.length;
    const avgOrderValue =
      completedOrders > 0 ? Math.round(liveSales / completedOrders) : 0;

    // Growth vs previous equal-length period
    const durationMs = Math.max(
      1,
      periodRange.end.getTime() - periodRange.start.getTime()
    );
    const prevEnd = new Date(periodRange.start.getTime() - 1);
    const prevStart = new Date(prevEnd.getTime() - durationMs);
    const prevSales = outletTransactions
      .filter((t) => {
        if (!isCompletedTransaction(t.status)) return false;
        const d = new Date(t.createdAt);
        return d >= prevStart && d <= prevEnd;
      })
      .reduce((sum, t) => sum + (t.totalAmount || 0), 0);
    const revenueGrowth =
      prevSales > 0
        ? Number((((liveSales - prevSales) / prevSales) * 100).toFixed(1))
        : null;

    // Top outlet by sales within selected period
    const outletTotals = new Map<string, number>();
    completedTxs.forEach((t) => {
      const name = t.outlet || 'Warung Pusat Rumah';
      outletTotals.set(name, (outletTotals.get(name) || 0) + (t.totalAmount || 0));
    });
    let computedTopOutletName = '-';
    let computedTopOutletRevenue = 0;
    for (const [name, amount] of outletTotals.entries()) {
      if (amount > computedTopOutletRevenue) {
        computedTopOutletName = name;
        computedTopOutletRevenue = amount;
      }
    }

    // Active expenses only (exclude cancelled) within selected period & outlet
    const periodActiveExpenses = expenses.filter((e) => {
      if (e.status === 'Dibatalkan') return false;
      if (!isOutletMatch(e.outlet)) return false;
      const d = new Date(e.date);
      return d >= periodRange.start && d <= periodRange.end;
    });

    const totalExpenses = periodActiveExpenses.reduce(
      (sum, e) => sum + (e.amount || 0),
      0
    );

    // Aggregate expenses by category to find top category
    const categoryTotals = new Map<string, number>();
    periodActiveExpenses.forEach((e) => {
      const cat = e.category || 'Lainnya';
      categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + (e.amount || 0));
    });

    let topExpenseCategory: { category: string; amount: number } | null = null;
    for (const [category, amount] of categoryTotals.entries()) {
      if (amount > 0 && (!topExpenseCategory || amount > topExpenseCategory.amount)) {
        topExpenseCategory = { category, amount };
      }
    }

    const nonHppExpenses = periodActiveExpenses
      .filter((e) => e.category !== 'Bahan Baku' && e.category !== 'Kemasan')
      .reduce((sum, e) => sum + (e.amount || 0), 0);

    const grossProfit = liveSales - liveHpp;
    const netProfit = grossProfit - nonHppExpenses;
    const grossMarginPercent =
      liveSales > 0 ? Number(((grossProfit / liveSales) * 100).toFixed(1)) : 0;

    return {
      revenue: liveSales,
      revenueFormatted: `Rp ${liveSales.toLocaleString('id-ID')}`,
      revenueGrowth,
      orders: totalOrders,
      ordersFormatted: totalOrders.toLocaleString('id-ID'),
      completedOrders,
      processingOrders,
      avgOrderValue,
      expenses: totalExpenses,
      expensesFormatted: `Rp ${totalExpenses.toLocaleString('id-ID')}`,
      topExpenseCategory,
      grossProfit,
      grossProfitFormatted: `Rp ${grossProfit.toLocaleString('id-ID')}`,
      grossMarginPercent,
      netProfit,
      topOutletName: isAllOutlets ? computedTopOutletName : activeOutletName,
      topOutletRevenue: isAllOutlets
        ? `Rp ${computedTopOutletRevenue.toLocaleString('id-ID')}`
        : `Rp ${liveSales.toLocaleString('id-ID')}`,
    };
  }, [periodRange, transactions, expenses, isAllOutlets, activeOutletName, isOutletMatch]);

  const handleNavigateToTransactions = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const params = new URLSearchParams();
    params.set('startDate', periodRange.customStartDate);
    params.set('endDate', periodRange.customEndDate);
    navigate(`/transaksi?${params.toString()}`);
  };

  const handleNavigateToExpenses = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const params = new URLSearchParams();
    params.set('type', 'pengeluaran');
    if (data.topExpenseCategory?.category) {
      params.set('category', data.topExpenseCategory.category);
    }
    params.set('periodMode', periodRange.financeMode);
    params.set('month', String(periodRange.month));
    params.set('year', String(periodRange.year));
    params.set('startDate', periodRange.customStartDate);
    params.set('endDate', periodRange.customEndDate);
    params.set('scroll', 'riwayat');

    navigate(`/keuangan?${params.toString()}`, {
      state: {
        fromDashboardExpenses: true,
        typeFilter: 'pengeluaran',
        categoryFilter: data.topExpenseCategory?.category || 'semua',
        periodMode: periodRange.financeMode,
        selectedMonth: periodRange.month,
        selectedYear: periodRange.year,
        customStartDate: periodRange.customStartDate,
        customEndDate: periodRange.customEndDate,
        scrollToLedger: true,
      },
    });
  };

  const handleNavigateToReports = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const params = new URLSearchParams();
    params.set('periodMode', periodRange.financeMode);
    params.set('month', String(periodRange.month));
    params.set('year', String(periodRange.year));
    params.set('startDate', periodRange.customStartDate);
    params.set('endDate', periodRange.customEndDate);
    navigate(`/laporan?${params.toString()}`);
  };

  return (
    <section aria-label="Ringkasan Metrik Usaha" className="w-full">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
        {/* KARTU 1: Total Penjualan -> Transaksi */}
        <div
          onClick={handleNavigateToTransactions}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && handleNavigateToTransactions()}
          className="bg-white rounded-[26px] p-4 xl:p-5 shadow-xs border border-slate-200/80 hover:shadow-sm hover:border-[#6C47FF]/40 transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-[#ECEAF8] flex items-center justify-center text-[#6C47FF]">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-700">Total Penjualan</span>
              </div>
              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                {periodRange.shortLabel}
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-xl xl:text-[28px] font-bold text-[#1C1635] tracking-tight tabular-nums font-['Plus_Jakarta_Sans'] truncate">
                {data.revenueFormatted}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1 mb-4 flex-wrap">
              {data.revenueGrowth !== null ? (
                <span
                  className={`font-semibold flex items-center gap-0.5 ${
                    data.revenueGrowth >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {data.revenueGrowth >= 0 ? (
                    <ArrowUpRight className="w-3 h-3" />
                  ) : (
                    <ArrowDownRight className="w-3 h-3" />
                  )}
                  {data.revenueGrowth >= 0 ? `+${data.revenueGrowth}%` : `${data.revenueGrowth}%`}
                </span>
              ) : (
                <span className="text-slate-400 font-semibold">-</span>
              )}
              <span className="text-slate-400">vs periode lalu</span>
            </div>
          </div>

          <div>
            <div className="w-full bg-slate-50 rounded-2xl p-3 border border-slate-100 flex flex-col justify-between h-20 text-xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">
                  {isAllOutlets ? 'Cabang Terbesar:' : 'Outlet:'}
                </span>
                <span className="font-semibold text-[#1C1635] truncate max-w-[140px]">
                  {isAllOutlets ? data.topOutletName : activeOutletName}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/70">
                <span className="text-slate-500">
                  {isAllOutlets ? 'Kontribusi:' : 'Status:'}
                </span>
                <span className="font-bold text-[#6C47FF] tabular-nums">
                  {isAllOutlets
                    ? data.topOutletRevenue
                    : selectedOutlet?.status || 'Aktif Operasional'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleNavigateToTransactions}
              className="w-full pt-2.5 mt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#6C47FF] font-semibold group-hover:text-[#5835E5] cursor-pointer"
            >
              <span>Lihat Detail</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>

        {/* KARTU 2: Jumlah Transaksi -> Transaksi */}
        <div
          onClick={handleNavigateToTransactions}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && handleNavigateToTransactions()}
          className="bg-white rounded-[26px] p-4 xl:p-5 shadow-xs border border-slate-200/80 hover:shadow-sm hover:border-[#6C47FF]/40 transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-purple-50 flex items-center justify-center text-[#7B57FF]">
                  <Receipt className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-700">Jumlah Transaksi</span>
              </div>
              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                {periodRange.shortLabel}
              </span>
            </div>

            <div className="flex items-baseline gap-1.5">
              <span className="text-xl xl:text-[28px] font-bold text-[#1C1635] tracking-tight tabular-nums font-['Plus_Jakarta_Sans']">
                {data.ordersFormatted}
              </span>
              <span className="text-xs font-semibold text-slate-400">Transaksi</span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1 mb-4">
              <span className="font-medium">
                {data.avgOrderValue > 0
                  ? `Rata-rata Rp ${data.avgOrderValue.toLocaleString('id-ID')}`
                  : 'Belum ada transaksi'}
              </span>
            </div>
          </div>

          <div>
            <div className="w-full bg-slate-50 rounded-2xl p-3 border border-slate-100 flex flex-col justify-between h-20 text-xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Selesai:</span>
                <span className="font-bold text-emerald-700 tabular-nums">
                  {data.completedOrders.toLocaleString('id-ID')} Transaksi
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/70">
                <span className="text-slate-500">Diproses:</span>
                <span className="font-bold text-[#6C47FF] tabular-nums">
                  {data.processingOrders.toLocaleString('id-ID')} Transaksi
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleNavigateToTransactions}
              className="w-full pt-2.5 mt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#6C47FF] font-semibold group-hover:text-[#5835E5] cursor-pointer"
            >
              <span>Lihat Detail</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>

        {/* KARTU 3: Total Pengeluaran -> Keuangan */}
        <div
          onClick={handleNavigateToExpenses}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && handleNavigateToExpenses()}
          className="bg-white rounded-[26px] p-4 xl:p-5 shadow-xs border border-slate-200/80 hover:shadow-sm hover:border-[#6C47FF]/40 transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-rose-50 flex items-center justify-center text-rose-500">
                  <ReceiptText className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-700">Total Pengeluaran</span>
              </div>
              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                {periodRange.shortLabel}
              </span>
            </div>

            <div className="flex items-baseline gap-2 mb-4">
              <span className="text-xl xl:text-[28px] font-bold text-[#1C1635] tracking-tight tabular-nums font-['Plus_Jakarta_Sans'] truncate">
                {data.expensesFormatted}
              </span>
            </div>
          </div>

          <div>
            <div className="w-full bg-slate-50 rounded-2xl p-3 border border-slate-100 flex flex-col justify-center h-20 text-xs">
              {data.topExpenseCategory ? (
                <div className="flex flex-col justify-between h-full">
                  <span className="text-[11px] text-slate-500">Kategori Terbanyak</span>
                  <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-slate-200/70">
                    <span className="text-xs font-bold text-[#1C1635] truncate">
                      {data.topExpenseCategory.category}
                    </span>
                    <span className="text-xs font-bold text-[#6C47FF] tabular-nums shrink-0">
                      Rp {data.topExpenseCategory.amount.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              ) : (
                <span className="text-xs font-medium text-slate-400">Belum ada pengeluaran</span>
              )}
            </div>

            <button
              type="button"
              onClick={handleNavigateToExpenses}
              className="w-full pt-2.5 mt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#6C47FF] font-semibold hover:text-[#5835E5] cursor-pointer"
            >
              <span className="truncate">Lihat Selengkapnya</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>

        {/* KARTU 4: Laba Kotor Usaha -> Laporan */}
        <div
          onClick={handleNavigateToReports}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && handleNavigateToReports()}
          className="bg-white rounded-[26px] p-4 xl:p-5 shadow-xs border border-slate-200/80 hover:shadow-sm hover:border-[#6C47FF]/40 transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-700">Laba Kotor Usaha</span>
              </div>
              <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full">
                {data.grossMarginPercent > 0 ? `Margin ${data.grossMarginPercent}%` : 'Margin -'}
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-xl xl:text-[28px] font-bold text-[#1C1635] tracking-tight tabular-nums font-['Plus_Jakarta_Sans'] truncate">
                {data.grossProfitFormatted}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1 mb-4 flex-wrap">
              <span className="text-slate-500 font-medium flex items-center gap-0.5">
                Target Minimal {TARGET_MARGIN_PERCENT}%
              </span>
            </div>
          </div>

          <div>
            <div className="w-full bg-slate-50 rounded-2xl p-3 border border-slate-100 flex flex-col justify-between h-20 text-xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Realisasi Margin:</span>
                <span className="font-bold text-emerald-700 tabular-nums">
                  {data.grossMarginPercent > 0 ? `${data.grossMarginPercent}%` : '-'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/70">
                <span className="text-slate-500">Laba Bersih:</span>
                <span className="font-bold text-[#6C47FF] tabular-nums">
                  Rp {data.netProfit.toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleNavigateToReports}
              className="w-full pt-2.5 mt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#6C47FF] font-semibold group-hover:text-[#5835E5] cursor-pointer"
            >
              <span>Lihat Detail</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
