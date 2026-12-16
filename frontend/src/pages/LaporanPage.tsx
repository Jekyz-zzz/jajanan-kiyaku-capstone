import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FileBarChart,
  Download,
  Calendar,
  TrendingUp,
  TrendingDown,
  ShoppingBag,
  DollarSign,
  Receipt,
  PieChart,
  Layers,
  ChevronRight,
  Store,
  Globe,
  Award,
  AlertCircle,
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronDown,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useTransactionStore } from '../hooks/useTransactionStore';
import { useAuthStore } from '../hooks/useAuthStore';
import { transactionStore } from '../data/transactionStore';
import { outletStore } from '../data/outletStore';
import {
  isCompletedTransaction,
  getChannelCategory,
  TransactionRecord,
} from '../data/transactionStore';
import {
  isActiveExpense,
  getTransactionProductSales,
  isWithinHalfOpenInterval,
} from '../utils/operationalMetrics';
import { ExportReportModal, ExportReportScope } from '../components/modals/ExportReportModal';
import { OUTLETS } from '../data/mockData';
import { useOutletStore } from '../hooks/useOutletStore';
import {
  FinanceControlBar,
  FinancePeriodMode,
  calculateDateRange,
  isOutletMatch,
  toLocalDateString,
} from '../components/keuangan/FinanceControlBar';
import {
  computeRupiahAxisScale,
  formatIndonesianDateFull,
  formatRupiahFull,
  ID_MONTH_NAMES,
  ID_MONTH_NAMES_SHORT,
} from '../utils/chartUtils';

const PerformanceChartTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const point = payload[0]?.payload;
    const omzet = point?.omzet ?? 0;
    const pengeluaran = point?.pengeluaran ?? 0;
    const net = point?.net ?? 0;
    const orders = point?.orders ?? 0;

    return (
      <div className="bg-white text-[#1C1635] p-3 rounded-2xl shadow-xl border border-slate-200/80 text-xs font-jakarta min-w-[220px] pointer-events-none z-50">
        <div className="pb-1.5 border-b border-slate-100 mb-2 font-bold text-[#1C1635]">
          {point?.tooltipDate || label}
        </div>
        <div className="space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500">Omzet Penjualan:</span>
            <span className="font-bold text-[#6C47FF] tabular-nums">
              {formatRupiahFull(omzet)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500">Total Pengeluaran:</span>
            <span className="font-bold text-rose-500 tabular-nums">
              {formatRupiahFull(pengeluaran)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500">Jumlah Transaksi:</span>
            <span className="font-semibold text-slate-800 tabular-nums">
              {orders.toLocaleString('id-ID')} transaksi
            </span>
          </div>
          <div className="pt-1 mt-0.5 border-t border-slate-100 flex items-center justify-between gap-3 font-bold">
            <span className="text-slate-700">Laba Bersih:</span>
            <span className={`tabular-nums ${net >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {net > 0 ? `+${formatRupiahFull(net)}` : formatRupiahFull(net)}
            </span>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

const CashflowChartTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const point = payload[0]?.payload;
    const kasMasuk = point?.omzet ?? 0;
    const kasKeluar = point?.pengeluaran ?? 0;
    const arusKasBersih = kasMasuk - kasKeluar;

    return (
      <div className="bg-white text-[#1C1635] p-3 rounded-2xl shadow-xl border border-slate-200/80 text-xs font-jakarta min-w-[215px] pointer-events-none z-50">
        <div className="pb-1.5 border-b border-slate-100 mb-2 font-bold text-[#1C1635]">
          {point?.tooltipDate || label}
        </div>
        <div className="space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500">Kas Masuk:</span>
            <span className="font-bold text-emerald-600 tabular-nums">
              {formatRupiahFull(kasMasuk)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500">Kas Keluar:</span>
            <span className="font-bold text-rose-500 tabular-nums">
              {formatRupiahFull(kasKeluar)}
            </span>
          </div>
          <div className="pt-1 mt-0.5 border-t border-slate-100 flex items-center justify-between gap-3 font-bold">
            <span className="text-slate-700">Arus Kas Bersih:</span>
            <span
              className={`tabular-nums ${
                arusKasBersih >= 0 ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {arusKasBersih > 0
                ? `+${formatRupiahFull(arusKasBersih)}`
                : formatRupiahFull(arusKasBersih)}
            </span>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

type ReportTab = 'ringkasan' | 'penjualan' | 'keuangan';

export const LaporanPage: React.FC = () => {
  const { transactions, expenses } = useTransactionStore();
  const { isAdminPusat } = useAuthStore();

  useEffect(() => {
    void outletStore.syncFromBackend().catch(() => {});
    void transactionStore.syncFromBackend(isAdminPusat).catch(() => {});
  }, [isAdminPusat]);
  const {
    activeOutletName,
  } = useOutletStore();
  const [searchParams] = useSearchParams();

  // Active Report Tab
  const [activeTab, setActiveTab] = useState<ReportTab>('ringkasan');

  // 2. Filter Periode Mode (Default: 'bulan' = Bulan Ini)
  const [periodMode, setPeriodMode] = useState<FinancePeriodMode>('bulan');

  // State untuk Bulan & Tahun
  const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());

  // State untuk Custom Date Range
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const curr = new Date();
    const y = curr.getFullYear();
    const m = String(curr.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}-01`;
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() => {
    const curr = new Date();
    const y = curr.getFullYear();
    const m = String(curr.getMonth() + 1).padStart(2, '0');
    const d = String(curr.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  // Sync initial period filter when navigated from Dashboard query parameters
  useEffect(() => {
    const paramMode = searchParams.get('periodMode') as FinancePeriodMode | null;
    const paramMonth = searchParams.get('month');
    const paramYear = searchParams.get('year');
    const paramStart = searchParams.get('startDate');
    const paramEnd = searchParams.get('endDate');

    if (!paramMode && !paramStart && !paramEnd) return;

    const validModes: FinancePeriodMode[] = ['hari_ini', 'kemarin', 'bulan', 'tahun', 'custom'];
    if (paramMode && validModes.includes(paramMode)) {
      setPeriodMode(paramMode);
    } else if (paramStart || paramEnd) {
      setPeriodMode('custom');
    }

    if (paramMonth !== null) {
      const m = Number(paramMonth);
      if (!Number.isNaN(m) && m >= 0 && m <= 11) setSelectedMonth(m);
    }
    if (paramYear !== null) {
      const y = Number(paramYear);
      if (!Number.isNaN(y) && y >= 2024 && y <= 2040) setSelectedYear(y);
    }
    if (paramStart) setCustomStartDate(paramStart);
    if (paramEnd) setCustomEndDate(paramEnd);
  }, [searchParams]);

  // Export Modal State
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportScope, setExportScope] = useState<ExportReportScope>('semua');

  // ============================================================================
  // 1. DATE RANGE CALCULATION (SYNCHRONIZED WITH PERIOD CONTROL)
  // ============================================================================
  const dateRange = useMemo(() => {
    return calculateDateRange(
      periodMode,
      selectedMonth,
      selectedYear,
      customStartDate,
      customEndDate
    );
  }, [periodMode, selectedMonth, selectedYear, customStartDate, customEndDate]);

  // ============================================================================
  // 2. ACTUAL FILTERED DATA (COMPLETED TRANSACTIONS, EXPENSES & STOCK LOGS)
  // ============================================================================
  const periodTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (!isCompletedTransaction(t.status)) return false;
      const d = new Date(t.createdAt);
      const matchDate = d >= dateRange.start && d <= dateRange.end;
      if (!matchDate) return false;
      return isOutletMatch(t.outlet, activeOutletName);
    });
  }, [transactions, dateRange, activeOutletName]);

  const periodExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (!isActiveExpense(e)) return false;
      const d = new Date(e.date);
      const matchDate = d >= dateRange.start && d <= dateRange.end;
      if (!matchDate) return false;
      return isOutletMatch(e.outlet, activeOutletName);
    });
  }, [expenses, dateRange, activeOutletName]);

  // ============================================================================
  // 3. FINANCIAL CALCULATIONS (STRICT FORMULA TO PREVENT DOUBLE COUNTING)
  // ============================================================================
  const totalOmzet = useMemo(() => {
    return periodTransactions.reduce((acc, t) => acc + t.totalAmount, 0);
  }, [periodTransactions]);

  const totalProductSales = useMemo(() => {
    return periodTransactions.reduce((acc, t) => acc + getTransactionProductSales(t), 0);
  }, [periodTransactions]);

  const totalExtraFees = useMemo(() => {
    return periodTransactions.reduce((acc, t) => acc + Math.max(0, t.extraFee || 0), 0);
  }, [periodTransactions]);

  const totalHpp = useMemo(() => {
    return periodTransactions.reduce((acc, t) => acc + t.totalHpp, 0);
  }, [periodTransactions]);

  const totalGrossProfit = totalProductSales - totalHpp;
  const grossMarginPct = totalProductSales > 0 ? ((totalGrossProfit / totalProductSales) * 100).toFixed(1) : '0';

  const totalExpense = useMemo(() => {
    return periodExpenses.reduce((acc, e) => acc + e.amount, 0);
  }, [periodExpenses]);

  // Operational expense excluding capital restock (Bahan Baku & Kemasan) to prevent duplicate deduction
  const totalOperationalExpense = useMemo(() => {
    return periodExpenses
      .filter((e) => e.category !== 'Bahan Baku' && e.category !== 'Kemasan')
      .reduce((acc, e) => acc + e.amount, 0);
  }, [periodExpenses]);

  // Formula: Laba Setelah Biaya Operasional = Gross Profit Produk + Pendapatan Ongkir - Pengeluaran Operasional (termasuk biaya pengantaran aktual)
  const netProfit = totalGrossProfit + totalExtraFees - totalOperationalExpense;
  const netProfitMarginPct = totalOmzet > 0 ? ((netProfit / totalOmzet) * 100).toFixed(1) : '0';
  const totalOrders = periodTransactions.length;
  const averageOrderValue = totalOrders > 0 ? Math.round(totalOmzet / totalOrders) : 0;

  // ============================================================================
  // 4. SALES BREAKDOWN (PRODUCTS, CHANNELS, CATEGORIES)
  // ============================================================================
  // Products Sales Mapping
  interface ProductReportRow {
    id: string;
    name: string;
    category: string;
    quantity: number;
    revenue: number;
    hpp: number;
    grossProfit: number;
    contributionPct: number;
  }

  const productSalesReport = useMemo(() => {
    const map = new Map<string, ProductReportRow>();

    periodTransactions.forEach((tx) => {
      tx.items.forEach((item) => {
        const key = item.productId || item.productName;
        const existing = map.get(key) || {
          id: key,
          name: item.productName,
          category: item.category || 'Camilan',
          quantity: 0,
          revenue: 0,
          hpp: 0,
          grossProfit: 0,
          contributionPct: 0,
        };

        existing.quantity += item.quantity;
        existing.revenue += item.subtotalPrice;
        existing.hpp += item.subtotalHpp;
        existing.grossProfit = existing.revenue - existing.hpp;
        map.set(key, existing);
      });
    });

    const list = Array.from(map.values()).map((row) => ({
      ...row,
      contributionPct: totalProductSales > 0 ? Number(((row.revenue / totalProductSales) * 100).toFixed(1)) : 0,
    }));

    return list.sort((a, b) => b.revenue - a.revenue);
  }, [periodTransactions, totalProductSales]);

  // Best Selling (Top 3) & Lowest Selling (Bottom 3)
  const topProducts = useMemo(() => productSalesReport.slice(0, 3), [productSalesReport]);
  const lowestProducts = useMemo(() => {
    if (productSalesReport.length <= 3) return [];
    return [...productSalesReport].reverse().slice(0, 3);
  }, [productSalesReport]);

  // Channel Breakdown
  const channelSales = useMemo(() => {
    let offline = 0;
    let online = 0;
    let offlineOrders = 0;
    let onlineOrders = 0;

    periodTransactions.forEach((t) => {
      const cat = getChannelCategory(t.channel);
      if (cat === 'Offline Store') {
        offline += t.totalAmount;
        offlineOrders += 1;
      } else {
        online += t.totalAmount;
        onlineOrders += 1;
      }
    });

    const offlinePct = totalOmzet > 0 ? Number(((offline / totalOmzet) * 100).toFixed(1)) : 0;
    const onlinePct = totalOmzet > 0 ? Number(((online / totalOmzet) * 100).toFixed(1)) : 0;

    return {
      offline,
      online,
      offlineOrders,
      onlineOrders,
      offlinePct,
      onlinePct,
    };
  }, [periodTransactions, totalOmzet]);

  // Category Breakdown
  const categorySales = useMemo(() => {
    const map = new Map<string, { category: string; revenue: number; qty: number }>();
    productSalesReport.forEach((p) => {
      const existing = map.get(p.category) || { category: p.category, revenue: 0, qty: 0 };
      existing.revenue += p.revenue;
      existing.qty += p.quantity;
      map.set(p.category, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [productSalesReport]);

  // Expense Categories Breakdown
  const expenseCategories = useMemo(() => {
    const map = new Map<string, number>();
    periodExpenses.forEach((e) => {
      map.set(e.category, (map.get(e.category) || 0) + e.amount);
    });
    return Array.from(map.entries())
      .map(([cat, amount]) => ({
        category: cat,
        amount,
        pct: totalExpense > 0 ? Number(((amount / totalExpense) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [periodExpenses, totalExpense]);

  // ============================================================================
  // 4. DYNAMIC PERFORMANCE CHART DATA (SYNCHRONIZED WITH PERIOD MODE)
  // ============================================================================
  const chartData = useMemo(() => {
    const points: {
      dateStr: string;
      label: string;
      tooltipDate: string;
      omzet: number;
      pengeluaran: number;
      hpp: number;
      net: number;
      orders: number;
    }[] = [];

    // Helper: compute metrics for a set of transactions and expenses
    const calcSlotMetrics = (slotTxs: TransactionRecord[], slotExps: typeof periodExpenses) => {
      const omzet = slotTxs.reduce((sum, t) => sum + t.totalAmount, 0);
      const hpp = slotTxs.reduce((sum, t) => sum + t.totalHpp, 0);
      const exp = slotExps.reduce((sum, e) => sum + e.amount, 0);
      const opExp = slotExps
        .filter((e) => e.category !== 'Bahan Baku' && e.category !== 'Kemasan')
        .reduce((sum, e) => sum + e.amount, 0);
      const net = omzet - hpp - opExp;
      return { omzet, pengeluaran: exp, hpp, net, orders: slotTxs.length };
    };

    // A. Hari Ini atau Kemarin: Tampilkan 7 interval jam operasional
    if (periodMode === 'hari_ini' || periodMode === 'kemarin') {
      const hours = [
        { label: '06:00', rangeText: '00:00–06:00 WIB', startH: 0, endH: 6 },
        { label: '09:00', rangeText: '06:00–09:00 WIB', startH: 6, endH: 9 },
        { label: '12:00', rangeText: '09:00–12:00 WIB', startH: 9, endH: 12 },
        { label: '15:00', rangeText: '12:00–15:00 WIB', startH: 12, endH: 15 },
        { label: '18:00', rangeText: '15:00–18:00 WIB', startH: 15, endH: 18 },
        { label: '21:00', rangeText: '18:00–21:00 WIB', startH: 18, endH: 21 },
        { label: '24:00', rangeText: '21:00–23:59 WIB', startH: 21, endH: 24 },
      ];

      const targetDay = new Date(dateRange.start);
      const y = targetDay.getFullYear();
      const m = targetDay.getMonth();
      const d = targetDay.getDate();
      const fullDayLabel = formatIndonesianDateFull(toLocalDateString(targetDay));
      hours.forEach((slot) => {
        const slotStart = new Date(y, m, d, slot.startH, 0, 0, 0);
        const slotEndExclusive =
          slot.endH === 24
            ? new Date(y, m, d + 1, 0, 0, 0, 0)
            : new Date(y, m, d, slot.endH, 0, 0, 0);

        const slotTxs = periodTransactions.filter((t) =>
          isWithinHalfOpenInterval(new Date(t.createdAt), slotStart, slotEndExclusive)
        );

        const slotExps = periodExpenses.filter((e) =>
          isWithinHalfOpenInterval(new Date(e.date), slotStart, slotEndExclusive)
        );

        points.push({
          dateStr: slot.label,
          label: slot.label,
          tooltipDate: `Waktu: ${slot.rangeText} (${fullDayLabel})`,
          ...calcSlotMetrics(slotTxs, slotExps),
        });
      });

      return points;
    }

    // B. Tahun: Tampilkan 12 titik bulan (Jan - Des)
    if (periodMode === 'tahun') {
      for (let mIdx = 0; mIdx < 12; mIdx++) {
        const mStart = new Date(selectedYear, mIdx, 1, 0, 0, 0, 0);
        const mEndExclusive = new Date(selectedYear, mIdx + 1, 1, 0, 0, 0, 0);

        const slotTxs = periodTransactions.filter((t) =>
          isWithinHalfOpenInterval(new Date(t.createdAt), mStart, mEndExclusive)
        );

        const slotExps = periodExpenses.filter((e) =>
          isWithinHalfOpenInterval(new Date(e.date), mStart, mEndExclusive)
        );

        points.push({
          dateStr: `${selectedYear}-${String(mIdx + 1).padStart(2, '0')}`,
          label: ID_MONTH_NAMES_SHORT[mIdx],
          tooltipDate: `Bulan: ${ID_MONTH_NAMES[mIdx]} ${selectedYear}`,
          ...calcSlotMetrics(slotTxs, slotExps),
        });
      }

      return points;
    }

    // C. Bulan: Tampilkan titik harian dalam bulan yang dipilih (Tgl 1 - Tgl 28/30/31)
    if (periodMode === 'bulan') {
      const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
      for (let day = 1; day <= daysInMonth; day++) {
        const dStart = new Date(selectedYear, selectedMonth, day, 0, 0, 0, 0);
        const dEndExclusive = new Date(selectedYear, selectedMonth, day + 1, 0, 0, 0, 0);

        const slotTxs = periodTransactions.filter((t) =>
          isWithinHalfOpenInterval(new Date(t.createdAt), dStart, dEndExclusive)
        );

        const slotExps = periodExpenses.filter((e) =>
          isWithinHalfOpenInterval(new Date(e.date), dStart, dEndExclusive)
        );

        const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

        points.push({
          dateStr,
          label: `${day} ${ID_MONTH_NAMES_SHORT[selectedMonth]}`,
          tooltipDate: `Tanggal: ${formatIndonesianDateFull(dateStr)}`,
          ...calcSlotMetrics(slotTxs, slotExps),
        });
      }

      return points;
    }

    // D. Custom: Fleksibel berdasarkan rentang hari
    const start = new Date(dateRange.start);
    const end = new Date(dateRange.end);
    const diffDays = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));

    if (diffDays <= 31) {
      for (let i = 0; i < diffDays; i++) {
        const d = new Date(start);
        d.setDate(d.getDate() + i);
        const dStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
        const dEndExclusive = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0);

        const slotTxs = periodTransactions.filter((t) =>
          isWithinHalfOpenInterval(new Date(t.createdAt), dStart, dEndExclusive)
        );

        const slotExps = periodExpenses.filter((e) =>
          isWithinHalfOpenInterval(new Date(e.date), dStart, dEndExclusive)
        );

        const localStr = toLocalDateString(dStart);

        points.push({
          dateStr: localStr,
          label: `${dStart.getDate()} ${ID_MONTH_NAMES_SHORT[dStart.getMonth()]}`,
          tooltipDate: `Tanggal: ${formatIndonesianDateFull(localStr)}`,
          ...calcSlotMetrics(slotTxs, slotExps),
        });
      }
    } else {
      const stepDays = Math.ceil(diffDays / 12);
      for (let i = 0; i < diffDays; i += stepDays) {
        const dStart = new Date(start);
        dStart.setDate(dStart.getDate() + i);
        const dEnd = new Date(dStart);
        dEnd.setDate(dEnd.getDate() + stepDays - 1);
        if (dEnd > end) {
          dEnd.setTime(end.getTime());
        }

        const wStart = new Date(dStart.getFullYear(), dStart.getMonth(), dStart.getDate(), 0, 0, 0, 0);
        const wEndExclusive = new Date(dEnd.getFullYear(), dEnd.getMonth(), dEnd.getDate() + 1, 0, 0, 0, 0);

        const slotTxs = periodTransactions.filter((t) =>
          isWithinHalfOpenInterval(new Date(t.createdAt), wStart, wEndExclusive)
        );

        const slotExps = periodExpenses.filter((e) =>
          isWithinHalfOpenInterval(new Date(e.date), wStart, wEndExclusive)
        );

        const startLocal = toLocalDateString(dStart);
        const endLocal = toLocalDateString(dEnd);

        points.push({
          dateStr: startLocal,
          label: `${dStart.getDate()} ${ID_MONTH_NAMES_SHORT[dStart.getMonth()]}`,
          tooltipDate: `Periode: ${formatIndonesianDateFull(startLocal)} – ${formatIndonesianDateFull(endLocal)}`,
          ...calcSlotMetrics(slotTxs, slotExps),
        });
      }
    }

    return points;
  }, [dateRange, periodMode, selectedMonth, selectedYear, periodTransactions, periodExpenses]);

  const laporanYAxisScale = useMemo(() => {
    const maxVal = chartData.reduce(
      (max, d) => Math.max(max, d.omzet, d.pengeluaran),
      0
    );
    return computeRupiahAxisScale(maxVal);
  }, [chartData]);

  const laporanXAxisLabel =
    periodMode === 'hari_ini' || periodMode === 'kemarin'
      ? 'Jam Operasional (WIB)'
      : periodMode === 'tahun'
      ? `Bulan (${selectedYear})`
      : 'Tanggal';

  // Open Export Modal with current scope
  const handleOpenExport = (scope: ExportReportScope = 'semua') => {
    setExportScope(scope);
    setIsExportModalOpen(true);
  };

  return (
    <div className="w-full flex flex-col gap-4 sm:gap-5 pb-12 font-jakarta">
      {/* ==================================================================== */}
      {/* 1. HEADER HALAMAN: TITLE & EXPORT BUTTON                             */}
      {/* ==================================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 pb-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1C1635] tracking-tight">
          Laporan
        </h1>
        <button
          onClick={() => handleOpenExport(activeTab === 'ringkasan' ? 'semua' : activeTab)}
          className="min-h-[40px] px-4 py-2 rounded-2xl bg-[#6C47FF] hover:bg-[#5835E5] active:scale-98 text-white text-xs sm:text-sm font-semibold transition-all shadow-xs flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Ekspor Laporan</span>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* 2. KONTROL FILTER PERIODE (COMPACT SINGLE BAR)                       */}
      {/* ==================================================================== */}
      <FinanceControlBar
        showOutletFilter={false}
        periodMode={periodMode}
        onPeriodModeChange={(mode) => setPeriodMode(mode)}
        selectedMonth={selectedMonth}
        onMonthChange={(m) => setSelectedMonth(m)}
        selectedYear={selectedYear}
        onYearChange={(y) => setSelectedYear(y)}
        customStartDate={customStartDate}
        customEndDate={customEndDate}
        onCustomDateChange={(start, end) => {
          setCustomStartDate(start);
          setCustomEndDate(end);
        }}
      />

      {/* ==================================================================== */}
      {/* 2. SUB-TAB NAVIGATION (RINGKASAN, PENJUALAN, KEUANGAN, PERSEDIAAN)    */}
      {/* ==================================================================== */}
      <div className="bg-[#ECEAF8]/90 p-1 rounded-2xl border border-[#DECDF6] shadow-xs inline-flex items-center gap-1 overflow-x-auto max-w-full select-none">
        <button
          onClick={() => setActiveTab('ringkasan')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors duration-150 ease-out cursor-pointer whitespace-nowrap border ${activeTab === 'ringkasan'
            ? 'bg-[#6C47FF] text-white border-transparent shadow-xs'
            : 'border-transparent text-slate-600 hover:text-[#1C1635] hover:bg-white/60'
            }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>Ringkasan</span>
        </button>

        <button
          onClick={() => setActiveTab('penjualan')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors duration-150 ease-out cursor-pointer whitespace-nowrap border ${activeTab === 'penjualan'
            ? 'bg-[#6C47FF] text-white border-transparent shadow-xs'
            : 'border-transparent text-slate-600 hover:text-[#1C1635] hover:bg-white/60'
            }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Penjualan</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${activeTab === 'penjualan' ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
              }`}
          >
            {totalOrders}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('keuangan')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors duration-150 ease-out cursor-pointer whitespace-nowrap border ${activeTab === 'keuangan'
            ? 'bg-[#6C47FF] text-white border-transparent shadow-xs'
            : 'border-transparent text-slate-600 hover:text-[#1C1635] hover:bg-white/60'
            }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>Keuangan</span>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* 3. TAB 1: RINGKASAN USAHA                                            */}
      {/* ==================================================================== */}
      {activeTab === 'ringkasan' && (
        <div className="space-y-6">
          {/* 4 Summary Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Omzet */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-600 block">
                  Total Omzet
                </span>
                <div className="mt-1">
                  <span className="text-lg sm:text-xl xl:text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums truncate block">
                    Rp {totalOmzet.toLocaleString('id-ID')}
                  </span>
                </div>
                {totalExtraFees > 0 && (
                  <span className="text-[10.5px] font-medium text-slate-500 mt-0.5 block">
                    Produk Rp {totalProductSales.toLocaleString('id-ID')} · Ongkir WA Rp {totalExtraFees.toLocaleString('id-ID')}
                  </span>
                )}

              </div>
              <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-[#6C47FF] flex items-center justify-center shrink-0">
                <ShoppingBag className="w-5 h-5" />
              </div>
            </div>

            {/* Total Pengeluaran */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-600 block">
                  Total Pengeluaran
                </span>
                <div className="mt-1">
                  <span className="text-lg sm:text-xl xl:text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums truncate block">
                    Rp {totalExpense.toLocaleString('id-ID')}
                  </span>
                </div>

              </div>
              <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-5 h-5" />
              </div>
            </div>

            {/* Keuntungan Bersih */}
            <div className="bg-white rounded-2xl p-4 border border-[#DECDF6] shadow-xs flex items-center justify-between hover:border-[#6C47FF]/40 transition-all">
              <div>
                <span className="text-xs font-semibold text-[#6C47FF] block">
                  Keuntungan Bersih
                </span>
                <div className="mt-1">
                  <span
                    className={`text-lg sm:text-xl xl:text-2xl font-bold tracking-tight tabular-nums truncate block ${netProfit >= 0 ? 'text-[#1C1635]' : 'text-rose-600'
                      }`}
                  >
                    Rp {netProfit.toLocaleString('id-ID')}
                  </span>
                </div>

              </div>
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <DollarSign className="w-5 h-5" />
              </div>
            </div>

            {/* Total Transaksi */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-600 block">
                  Total Transaksi
                </span>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-lg sm:text-xl xl:text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums">
                    {totalOrders}
                  </span>
                  <span className="text-xs text-slate-400 font-semibold">pesanan</span>
                </div>

              </div>
              <div className="w-10 h-10 rounded-2xl bg-purple-50 text-[#6C47FF] flex items-center justify-center shrink-0">
                <Receipt className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Visual Trend Chart: Omzet vs Pengeluaran */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#1C1635]">
                  Tren Performa Usaha ({dateRange.label})
                </h3>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#6C47FF]" />
                  <span className="font-semibold text-slate-700">Omzet Penjualan</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F43F5E]" />
                  <span className="font-semibold text-slate-700">Pengeluaran</span>
                </div>
              </div>
            </div>

            <div className="h-72 w-full pt-1 relative">
              {chartData.every((d) => d.omzet === 0 && d.pengeluaran === 0) && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                  <span className="px-3.5 py-1.5 rounded-full bg-slate-50/90 text-slate-500 text-xs font-semibold backdrop-blur-xs border border-slate-200/80 shadow-xs">
                    Belum ada transaksi pada periode ini
                  </span>
                </div>
              )}
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
                  <defs>
                    <linearGradient id="omzetGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6C47FF" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#6C47FF" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="expGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#F43F5E" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis
                    dataKey="label"
                    stroke="#94A3B8"
                    fontSize={10}
                    minTickGap={22}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={10}
                    width={laporanYAxisScale.yAxisWidth}
                    domain={[0, laporanYAxisScale.domainMax]}
                    ticks={laporanYAxisScale.ticks}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val) => formatRupiahFull(Number(val))}
                  />
                  <Tooltip content={<PerformanceChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="omzet"
                    name="Omzet"
                    stroke="#6C47FF"
                    strokeWidth={2.5}
                    fill="url(#omzetGradient)"
                  />
                  <Area
                    type="monotone"
                    dataKey="pengeluaran"
                    name="Pengeluaran"
                    stroke="#F43F5E"
                    strokeWidth={2}
                    fill="url(#expGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Quick Dual Cards: Top Products & Channel Overview */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Top Products Card */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#6C47FF]" />
                  <h3 className="text-xs font-bold text-[#1C1635] uppercase tracking-wider">
                    Produk Terlaris Periode Ini
                  </h3>
                </div>
                <button
                  onClick={() => setActiveTab('penjualan')}
                  className="text-xs font-bold text-[#6C47FF] hover:text-[#5835E5] flex items-center gap-1"
                >
                  <span>Lihat Semua</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {topProducts.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  Belum ada produk terjual pada periode ini.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {topProducts.map((p, idx) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-2xl bg-slate-50/80 border border-slate-100 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-lg bg-[#6C47FF]/10 text-[#6C47FF] font-extrabold flex items-center justify-center text-xs">
                          {idx + 1}
                        </span>
                        <div>
                          <div className="font-bold text-[#1C1635]">{p.name}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {p.quantity} porsi terjual • Kontribusi: {p.contributionPct}%
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-extrabold text-[#1C1635]">
                        Rp {p.revenue.toLocaleString('id-ID')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Channel Performance Card */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#6C47FF]" />
                <h3 className="text-xs font-bold text-[#1C1635] uppercase tracking-wider">
                  Kanal Penjualan
                </h3>
              </div>

              <div className="space-y-3 text-xs">
                {/* Penjualan Langsung */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                      <Store className="w-3.5 h-3.5 text-slate-400" />
                      Penjualan Langsung ({channelSales.offlineOrders} pesanan)
                    </span>
                    <span className="font-bold text-[#1C1635] tabular-nums">
                      Rp {channelSales.offline.toLocaleString('id-ID')} ({channelSales.offlinePct}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#6C47FF] transition-all duration-500"
                      style={{ width: `${channelSales.offlinePct}%` }}
                    />
                  </div>
                </div>

                {/* Pesanan Online */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-slate-400" />
                      Pesanan Online ({channelSales.onlineOrders} pesanan)
                    </span>
                    <span className="font-bold text-[#1C1635] tabular-nums">
                      Rp {channelSales.online.toLocaleString('id-ID')} ({channelSales.onlinePct}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#7B57FF] transition-all duration-500"
                      style={{ width: `${channelSales.onlinePct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 4. TAB 2: LAPORAN PENJUALAN                                          */}
      {/* ==================================================================== */}
      {activeTab === 'penjualan' && (
        <div className="space-y-6">
          {/* Key Sales Stats: Max 4 Cards per Row on Desktop */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <span className="text-xs font-semibold text-slate-600 block">
                Total Penjualan
              </span>
              <div className="mt-1 text-lg sm:text-xl xl:text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums truncate">
                Rp {totalOmzet.toLocaleString('id-ID')}
              </div>
              {totalExtraFees > 0 && (
                <span className="text-[10.5px] font-medium text-slate-500 mt-0.5 block">
                  Produk Rp {totalProductSales.toLocaleString('id-ID')} · Ongkir WA Rp {totalExtraFees.toLocaleString('id-ID')}
                </span>
              )}

            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <span className="text-xs font-semibold text-slate-600 block">
                Jumlah Transaksi
              </span>
              <div className="mt-1 text-lg sm:text-xl xl:text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums">
                {totalOrders}{' '}
                <span className="text-xs text-slate-400 font-semibold">pesanan</span>
              </div>

            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <span className="text-xs font-semibold text-slate-600 block">
                Rata-rata Transaksi
              </span>
              <div className="mt-1 text-lg sm:text-xl xl:text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums truncate">
                Rp {averageOrderValue.toLocaleString('id-ID')}
              </div>

            </div>

            <div className="bg-white rounded-2xl p-4 border border-[#DECDF6] shadow-xs">
              <span className="text-xs font-semibold text-[#6C47FF] block">
                Produk Terlaris Utama
              </span>
              <div className="mt-1 text-lg font-bold text-[#1C1635] tracking-tight truncate">
                {topProducts[0]?.name || '-'}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                {topProducts[0]?.quantity || 0} porsi terjual
              </p>
            </div>
          </div>

          {/* Dual Panels: Top 3 Best Sellers & Bottom 3 Slowest */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Produk Terlaris */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-600" />
                <h3 className="text-xs font-bold text-[#1C1635] uppercase tracking-wider">
                  Produk Terlaris
                </h3>
              </div>
              {topProducts.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">Belum ada data penjualan.</p>
              ) : (
                <div className="space-y-2">
                  {topProducts.map((p, idx) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-2xl bg-emerald-50/50 border border-emerald-100 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#1C1635]">
                          #{idx + 1} {p.name}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {p.quantity} porsi • Kontribusi: {p.contributionPct}%
                        </div>
                      </div>
                      <div className="text-right font-extrabold text-emerald-700">
                        Rp {p.revenue.toLocaleString('id-ID')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Produk Penjualan Terendah */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                <h3 className="text-xs font-bold text-[#1C1635] uppercase tracking-wider">
                  Penjualan Terendah
                </h3>
              </div>
              {lowestProducts.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">Tidak ada data produk penjualan terendah.</p>
              ) : (
                <div className="space-y-2">
                  {lowestProducts.map((p) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-2xl bg-amber-50/50 border border-amber-100 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#1C1635]">{p.name}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {p.quantity} porsi terjual
                        </div>
                      </div>
                      <div className="text-right font-bold text-amber-800">
                        Rp {p.revenue.toLocaleString('id-ID')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Detailed Sales Table */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#1C1635]">Rincian Penjualan per Produk</h3>

              </div>
              <button
                onClick={() => handleOpenExport('penjualan')}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh CSV</span>
              </button>
            </div>

            {productSalesReport.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                Belum ada transaksi penjualan yang selesai pada rentang tanggal ini.
              </div>
            ) : (
              <>
                {/* Desktop & Tablet Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[740px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="py-3 px-5">Produk</th>
                        <th className="py-3 px-4">Kategori</th>
                        <th className="py-3 px-4 text-right">Jumlah Terjual</th>
                        <th className="py-3 px-4 text-right">Total Penjualan</th>
                        <th className="py-3 px-4 text-right">HPP</th>
                        <th className="py-3 px-4 text-right">Laba Kotor</th>
                        <th className="py-3 px-5 text-right">Kontribusi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {productSalesReport.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3 px-5 font-bold text-[#1C1635]">{p.name}</td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                              {p.category}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-slate-700">
                            {p.quantity} porsi
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-[#1C1635]">
                            Rp {p.revenue.toLocaleString('id-ID')}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-500">
                            Rp {p.hpp.toLocaleString('id-ID')}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-emerald-600">
                            Rp {p.grossProfit.toLocaleString('id-ID')}
                          </td>
                          <td className="py-3 px-5 text-right font-bold text-[#6C47FF]">
                            {p.contributionPct}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Responsive Cards */}
                <div className="md:hidden divide-y divide-slate-100">
                  {productSalesReport.map((p) => (
                    <div key={p.id} className="p-3.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#1C1635]">{p.name}</span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                          {p.category}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-500 text-[11px]">
                        <span>Terjual: <b className="text-slate-800">{p.quantity} porsi</b></span>
                        <span>Kontribusi: <b className="text-[#6C47FF]">{p.contributionPct}%</b></span>
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px]">
                        <span>Omzet: <b className="text-[#1C1635]">Rp {p.revenue.toLocaleString('id-ID')}</b></span>
                        <span>Laba Kotor: <b className="text-emerald-600">Rp {p.grossProfit.toLocaleString('id-ID')}</b></span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 5. TAB 3: LAPORAN KEUANGAN                                           */}
      {/* ==================================================================== */}
      {activeTab === 'keuangan' && (
        <div className="space-y-6">
          {/* Key Financial Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <span className="text-xs font-semibold text-slate-600 block">
                Total Pemasukan
              </span>
              <div className="mt-1 text-lg sm:text-xl xl:text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums truncate">
                Rp {totalOmzet.toLocaleString('id-ID')}
              </div>
              {totalExtraFees > 0 && (
                <span className="text-[10.5px] font-medium text-slate-500 mt-0.5 block">
                  Produk Rp {totalProductSales.toLocaleString('id-ID')} · Ongkir WA Rp {totalExtraFees.toLocaleString('id-ID')}
                </span>
              )}

            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <span className="text-xs font-semibold text-slate-600 block">
                Harga Pokok Penjualan (HPP)
              </span>
              <div className="mt-1 text-lg sm:text-xl xl:text-2xl font-bold text-slate-700 tracking-tight tabular-nums truncate">
                Rp {totalHpp.toLocaleString('id-ID')}
              </div>

            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <span className="text-xs font-semibold text-slate-600 block">
                Biaya Operasional
              </span>
              <div className="mt-1 text-lg sm:text-xl xl:text-2xl font-bold text-rose-600 tracking-tight tabular-nums truncate">
                Rp {totalOperationalExpense.toLocaleString('id-ID')}
              </div>

            </div>

            <div className="bg-white rounded-2xl p-4 border border-[#DECDF6] shadow-xs hover:border-[#6C47FF]/40 transition-all">
              <span className="text-xs font-semibold text-[#6C47FF] block">
                Keuntungan Bersih
              </span>
              <div className="mt-1 text-lg sm:text-xl xl:text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums truncate">
                Rp {netProfit.toLocaleString('id-ID')}
              </div>

            </div>
          </div>

          {/* Cash Flow Chart: Pemasukan vs Pengeluaran */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#1C1635]">Grafik Arus Kas Harian</h3>

              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="text-emerald-600 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  Kas Masuk
                </span>
                <span className="text-rose-500 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  Kas Keluar
                </span>
              </div>
            </div>

            <div className="h-72 w-full pt-1 relative">
              {chartData.every((d) => d.omzet === 0 && d.pengeluaran === 0) && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                  <span className="px-3.5 py-1.5 rounded-full bg-slate-50/90 text-slate-500 text-xs font-semibold backdrop-blur-xs border border-slate-200/80 shadow-xs">
                    Belum ada transaksi pada periode ini
                  </span>
                </div>
              )}
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
                  <defs>
                    <linearGradient id="inflowGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="outflowGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#F43F5E" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis
                    dataKey="label"
                    stroke="#94A3B8"
                    fontSize={10}
                    minTickGap={22}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={10}
                    width={laporanYAxisScale.yAxisWidth}
                    domain={[0, laporanYAxisScale.domainMax]}
                    ticks={laporanYAxisScale.ticks}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val) => formatRupiahFull(Number(val))}
                  />
                  <Tooltip content={<CashflowChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="omzet"
                    name="Kas Masuk"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    fill="url(#inflowGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="pengeluaran"
                    name="Kas Keluar"
                    stroke="#F43F5E"
                    strokeWidth={2}
                    fill="url(#outflowGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Rincian Kategori Pengeluaran */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs space-y-4">
            <h3 className="text-xs font-bold text-[#1C1635] uppercase tracking-wider">
              Rincian Kategori Pengeluaran Kas
            </h3>

            {expenseCategories.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                Belum ada pengeluaran kas yang tercatat pada periode ini.
              </p>
            ) : (
              <div className="space-y-3">
                {expenseCategories.map((item) => (
                  <div key={item.category} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">{item.category}</span>
                      <span className="font-bold text-[#1C1635]">
                        Rp {item.amount.toLocaleString('id-ID')} ({item.pct}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#6C47FF] transition-all duration-500"
                        style={{ width: `${item.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 5. EXPORT MODAL INTEGRATION                                          */}
      {/* ==================================================================== */}
      <ExportReportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        defaultScope={exportScope}
        periodLabel={dateRange.label}
        startDate={dateRange.start}
        endDate={dateRange.end}
      />
    </div>
  );
};

