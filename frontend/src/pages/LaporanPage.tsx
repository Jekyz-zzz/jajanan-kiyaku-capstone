import React, { useState, useMemo } from 'react';
import {
  FileBarChart,
  Download,
  Calendar,
  TrendingUp,
  TrendingDown,
  ShoppingBag,
  DollarSign,
  Receipt,
  Boxes,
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
import { useInventoryStore } from '../hooks/useInventoryStore';
import {
  isCompletedTransaction,
  getChannelCategory,
  TransactionRecord,
} from '../data/transactionStore';
import { getStockStatus } from '../data/inventoryStore';
import { ExportReportModal, ExportReportScope } from '../components/modals/ExportReportModal';
import { OUTLETS } from '../data/mockData';
import {
  FinanceControlBar,
  FinancePeriodMode,
  calculateDateRange,
  isOutletMatch,
} from '../components/keuangan/FinanceControlBar';

type ReportTab = 'ringkasan' | 'penjualan' | 'keuangan' | 'persediaan';

export const LaporanPage: React.FC = () => {
  const { transactions, expenses } = useTransactionStore();
  const { ingredients, stockLogs } = useInventoryStore();

  // Active Report Tab
  const [activeTab, setActiveTab] = useState<ReportTab>('ringkasan');

  // 1. Multi-Outlet Filter State
  const [outletFilter, setOutletFilter] = useState<string>('all');
  const outletList = useMemo(() => {
    return OUTLETS.map((o) => ({ id: o.id, name: o.name }));
  }, []);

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
      return isOutletMatch(t.outlet, outletFilter);
    });
  }, [transactions, dateRange, outletFilter]);

  const periodExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (e.status === 'Dibatalkan') return false;
      const d = new Date(e.date);
      const matchDate = d >= dateRange.start && d <= dateRange.end;
      if (!matchDate) return false;
      return isOutletMatch(e.outlet, outletFilter);
    });
  }, [expenses, dateRange, outletFilter]);

  const periodStockLogs = useMemo(() => {
    return stockLogs.filter((log) => {
      const d = new Date(log.date);
      const matchDate = d >= dateRange.start && d <= dateRange.end;
      if (!matchDate) return false;
      return isOutletMatch(log.outlet, outletFilter);
    });
  }, [stockLogs, dateRange, outletFilter]);

  // ============================================================================
  // 3. FINANCIAL CALCULATIONS (STRICT FORMULA TO PREVENT DOUBLE COUNTING)
  // ============================================================================
  const totalOmzet = useMemo(() => {
    return periodTransactions.reduce((acc, t) => acc + t.totalAmount, 0);
  }, [periodTransactions]);

  const totalHpp = useMemo(() => {
    return periodTransactions.reduce((acc, t) => acc + t.totalHpp, 0);
  }, [periodTransactions]);

  const totalGrossProfit = totalOmzet - totalHpp;
  const grossMarginPct = totalOmzet > 0 ? ((totalGrossProfit / totalOmzet) * 100).toFixed(1) : '0';

  const totalExpense = useMemo(() => {
    return periodExpenses.reduce((acc, e) => acc + e.amount, 0);
  }, [periodExpenses]);

  // Operational expense excluding capital restock (Bahan Baku & Kemasan) to prevent duplicate deduction
  const totalOperationalExpense = useMemo(() => {
    return periodExpenses
      .filter((e) => e.category !== 'Bahan Baku' && e.category !== 'Kemasan')
      .reduce((acc, e) => acc + e.amount, 0);
  }, [periodExpenses]);

  // Formula: Keuntungan Bersih = Total Pendapatan Penjualan - Total HPP - Pengeluaran Operasional
  const netProfit = totalGrossProfit - totalOperationalExpense;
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
      contributionPct: totalOmzet > 0 ? Number(((row.revenue / totalOmzet) * 100).toFixed(1)) : 0,
    }));

    return list.sort((a, b) => b.revenue - a.revenue);
  }, [periodTransactions, totalOmzet]);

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
  // 5. INVENTORY REPORT DATA
  // ============================================================================
  const totalInventoryValue = useMemo(() => {
    return ingredients.reduce((sum, item) => sum + item.stockQuantity * item.unitPrice, 0);
  }, [ingredients]);

  const criticalIngredients = useMemo(() => {
    return ingredients.filter(
      (item) => item.stockQuantity > 0 && item.stockQuantity <= item.minStock
    );
  }, [ingredients]);

  const outOfStockIngredients = useMemo(() => {
    return ingredients.filter((item) => item.stockQuantity <= 0);
  }, [ingredients]);

  // Stock Movement Log Summary in Period
  const stockMovementSummary = useMemo(() => {
    let masuk = 0;
    let keluar = 0;
    let pos = 0;
    periodStockLogs.forEach((l) => {
      if (l.type === 'stok_masuk') masuk += l.changeAmount;
      else if (l.type === 'penjualan') pos += Math.abs(l.changeAmount);
      else if (l.type === 'stok_keluar') keluar += Math.abs(l.changeAmount);
    });
    return { masuk, keluar, pos };
  }, [periodStockLogs]);

  // ============================================================================
  // 6. DYNAMIC PERFORMANCE CHART DATA (SYNCHRONIZED WITH PERIOD MODE)
  // ============================================================================
  const chartData = useMemo(() => {
    const points: {
      dateStr: string;
      label: string;
      omzet: number;
      pengeluaran: number;
      hpp: number;
      net: number;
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
      return { omzet, pengeluaran: exp, hpp, net };
    };

    // A. Hari Ini atau Kemarin: Tampilkan 7 interval jam operasional
    if (periodMode === 'hari_ini' || periodMode === 'kemarin') {
      const hours = [
        { label: '06:00', startH: 0, endH: 6 },
        { label: '09:00', startH: 6, endH: 9 },
        { label: '12:00', startH: 9, endH: 12 },
        { label: '15:00', startH: 12, endH: 15 },
        { label: '18:00', startH: 15, endH: 18 },
        { label: '21:00', startH: 18, endH: 21 },
        { label: '24:00', startH: 21, endH: 24 },
      ];

      const targetDay = new Date(dateRange.start);
      hours.forEach((slot) => {
        const slotStart = new Date(
          targetDay.getFullYear(),
          targetDay.getMonth(),
          targetDay.getDate(),
          slot.startH,
          0,
          0,
          0
        );
        const slotEnd = new Date(
          targetDay.getFullYear(),
          targetDay.getMonth(),
          targetDay.getDate(),
          slot.endH === 24 ? 23 : slot.endH,
          slot.endH === 24 ? 59 : 0,
          slot.endH === 24 ? 59 : 0,
          slot.endH === 24 ? 999 : 0
        );

        const slotTxs = periodTransactions.filter((t) => {
          const td = new Date(t.createdAt);
          return td >= slotStart && td <= slotEnd;
        });

        const slotExps = periodExpenses.filter((e) => {
          const ed = new Date(e.date);
          return ed >= slotStart && ed <= slotEnd;
        });

        points.push({
          dateStr: slot.label,
          label: slot.label,
          ...calcSlotMetrics(slotTxs, slotExps),
        });
      });

      return points;
    }

    // B. Tahun: Tampilkan 12 titik bulan (Jan - Des)
    if (periodMode === 'tahun') {
      const monthNamesShort = [
        'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
        'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
      ];
      for (let mIdx = 0; mIdx < 12; mIdx++) {
        const mStart = new Date(selectedYear, mIdx, 1, 0, 0, 0, 0);
        const mEnd = new Date(selectedYear, mIdx + 1, 0, 23, 59, 59, 999);

        const slotTxs = periodTransactions.filter((t) => {
          const td = new Date(t.createdAt);
          return td >= mStart && td <= mEnd;
        });

        const slotExps = periodExpenses.filter((e) => {
          const ed = new Date(e.date);
          return ed >= mStart && ed <= mEnd;
        });

        points.push({
          dateStr: `${selectedYear}-${String(mIdx + 1).padStart(2, '0')}`,
          label: monthNamesShort[mIdx],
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
        const dEnd = new Date(selectedYear, selectedMonth, day, 23, 59, 59, 999);

        const slotTxs = periodTransactions.filter((t) => {
          const td = new Date(t.createdAt);
          return td >= dStart && td <= dEnd;
        });

        const slotExps = periodExpenses.filter((e) => {
          const ed = new Date(e.date);
          return ed >= dStart && ed <= dEnd;
        });

        points.push({
          dateStr: `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
          label: `${day}`,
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
        const dEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

        const slotTxs = periodTransactions.filter((t) => {
          const td = new Date(t.createdAt);
          return td >= dStart && td <= dEnd;
        });

        const slotExps = periodExpenses.filter((e) => {
          const ed = new Date(e.date);
          return ed >= dStart && ed <= dEnd;
        });

        points.push({
          dateStr: dStart.toISOString().slice(0, 10),
          label: dStart.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
          ...calcSlotMetrics(slotTxs, slotExps),
        });
      }
    } else {
      const stepDays = Math.ceil(diffDays / 12);
      for (let i = 0; i < diffDays; i += stepDays) {
        const dStart = new Date(start);
        dStart.setDate(dStart.getDate() + i);
        const dEnd = new Date(start);
        dEnd.setDate(Math.min(end.getDate(), dEnd.getDate() + i + stepDays - 1));
        dEnd.setHours(23, 59, 59, 999);

        const slotTxs = periodTransactions.filter((t) => {
          const td = new Date(t.createdAt);
          return td >= dStart && td <= dEnd;
        });

        const slotExps = periodExpenses.filter((e) => {
          const ed = new Date(e.date);
          return ed >= dStart && ed <= dEnd;
        });

        points.push({
          dateStr: dStart.toISOString().slice(0, 10),
          label: dStart.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
          ...calcSlotMetrics(slotTxs, slotExps),
        });
      }
    }

    return points;
  }, [dateRange, periodMode, selectedMonth, selectedYear, periodTransactions, periodExpenses]);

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1635] tracking-tight">
          Laporan
        </h1>
        <button
          onClick={() => handleOpenExport(activeTab === 'ringkasan' ? 'semua' : activeTab)}
          className="px-4 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] active:scale-98 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Laporan</span>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* 2. KONTROL FILTER OUTLET & PERIODE (COMPACT SINGLE BAR)              */}
      {/* ==================================================================== */}
      <FinanceControlBar
        selectedOutlet={outletFilter}
        onOutletChange={(outlet) => setOutletFilter(outlet)}
        outletOptions={outletList}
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

        <button
          onClick={() => setActiveTab('persediaan')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors duration-150 ease-out cursor-pointer whitespace-nowrap border ${activeTab === 'persediaan'
            ? 'bg-[#6C47FF] text-white border-transparent shadow-xs'
            : 'border-transparent text-slate-600 hover:text-[#1C1635] hover:bg-white/60'
            }`}
        >
          <Boxes className="w-4 h-4" />
          <span>Persediaan</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${activeTab === 'persediaan' ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
              }`}
          >
            {ingredients.length}
          </span>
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
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  Total Omzet
                </span>
                <div className="mt-1">
                  <span className="text-2xl font-extrabold text-[#1C1635]">
                    Rp {totalOmzet.toLocaleString('id-ID')}
                  </span>
                </div>

              </div>
              <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-[#6C47FF] flex items-center justify-center shrink-0">
                <ShoppingBag className="w-5 h-5" />
              </div>
            </div>

            {/* Total Pengeluaran */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  Total Pengeluaran
                </span>
                <div className="mt-1">
                  <span className="text-2xl font-extrabold text-[#1C1635]">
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
                <span className="text-[11px] font-semibold text-[#6C47FF] uppercase tracking-wider block">
                  Keuntungan Bersih
                </span>
                <div className="mt-1">
                  <span
                    className={`text-2xl font-extrabold ${netProfit >= 0 ? 'text-[#1C1635]' : 'text-rose-600'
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
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  Total Transaksi
                </span>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-2xl font-extrabold text-[#1C1635]">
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

            <div className="h-72 w-full pt-2 relative">
              {chartData.every((d) => d.omzet === 0 && d.pengeluaran === 0) && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                  <span className="px-3.5 py-1.5 rounded-full bg-slate-50/90 text-slate-500 text-xs font-semibold backdrop-blur-xs border border-slate-200/80 shadow-xs">
                    Belum ada transaksi pada periode ini
                  </span>
                </div>
              )}
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val) => `${(val / 1000).toLocaleString('id-ID')}k`}
                  />
                  <Tooltip
                    formatter={(val: any) => [`Rp ${Number(val).toLocaleString('id-ID')}`]}
                    contentStyle={{
                      backgroundColor: '#1C1635',
                      borderRadius: '16px',
                      color: '#FFFFFF',
                      fontSize: '11px',
                      border: 'none',
                    }}
                  />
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
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
                  Kanal Penjualan (Offline vs Online)
                </h3>
              </div>

              <div className="space-y-3 text-xs">
                {/* Offline Store */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                      <Store className="w-3.5 h-3.5 text-slate-400" />
                      Offline Store ({channelSales.offlineOrders} pesanan)
                    </span>
                    <span className="font-bold text-[#1C1635]">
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

                {/* Online Store */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-slate-400" />
                      Online Store ({channelSales.onlineOrders} pesanan)
                    </span>
                    <span className="font-bold text-[#1C1635]">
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
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Total Penjualan
              </span>
              <div className="mt-1 text-2xl font-extrabold text-[#1C1635]">
                Rp {totalOmzet.toLocaleString('id-ID')}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">Realisasi omzet pesanan selesai</p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Jumlah Transaksi
              </span>
              <div className="mt-1 text-2xl font-extrabold text-[#1C1635]">
                {totalOrders}{' '}
                <span className="text-xs text-slate-400 font-semibold">pesanan</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">Status transaksi selesai</p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Rata-rata Transaksi
              </span>
              <div className="mt-1 text-2xl font-extrabold text-[#1C1635]">
                Rp {averageOrderValue.toLocaleString('id-ID')}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">Nilai per keranjang belanja</p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-[#DECDF6] shadow-xs">
              <span className="text-[11px] font-semibold text-[#6C47FF] uppercase tracking-wider block">
                Produk Terlaris Utama
              </span>
              <div className="mt-1 text-lg font-extrabold text-[#1C1635] truncate">
                {topProducts[0]?.name || '-'}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                {topProducts[0]?.quantity || 0} porsi terjual periode ini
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
                  Produk Terlaris (Best Sellers)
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
                  Produk Penjualan Terendah (Slow Moving)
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
                <p className="text-xs text-slate-400">
                  Daftar seluruh menu yang terjual pada periode {dateRange.label}
                </p>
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
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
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
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Total Pemasukan
              </span>
              <div className="mt-1 text-2xl font-extrabold text-[#1C1635]">
                Rp {totalOmzet.toLocaleString('id-ID')}
              </div>

            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Harga Pokok Penjualan (HPP)
              </span>
              <div className="mt-1 text-2xl font-extrabold text-slate-700">
                Rp {totalHpp.toLocaleString('id-ID')}
              </div>

            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Beban Operasional Usaha
              </span>
              <div className="mt-1 text-2xl font-extrabold text-rose-600">
                Rp {totalOperationalExpense.toLocaleString('id-ID')}
              </div>

            </div>

            <div className="bg-white rounded-2xl p-4 border border-[#DECDF6] shadow-xs hover:border-[#6C47FF]/40 transition-all">
              <span className="text-[11px] font-semibold text-[#6C47FF] uppercase tracking-wider block">
                Keuntungan Bersih
              </span>
              <div className="mt-1 text-2xl font-extrabold text-[#1C1635]">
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

            <div className="h-72 w-full pt-2 relative">
              {chartData.every((d) => d.omzet === 0 && d.pengeluaran === 0) && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                  <span className="px-3.5 py-1.5 rounded-full bg-slate-50/90 text-slate-500 text-xs font-semibold backdrop-blur-xs border border-slate-200/80 shadow-xs">
                    Belum ada transaksi pada periode ini
                  </span>
                </div>
              )}
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#94A3B8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val) => `${(val / 1000).toLocaleString('id-ID')}k`}
                  />
                  <Tooltip
                    formatter={(val: any) => [`Rp ${Number(val).toLocaleString('id-ID')}`]}
                    contentStyle={{
                      backgroundColor: '#1C1635',
                      borderRadius: '16px',
                      color: '#FFFFFF',
                      fontSize: '11px',
                      border: 'none',
                    }}
                  />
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
      {/* 6. TAB 4: LAPORAN PERSEDIAAN                                         */}
      {/* ==================================================================== */}
      {activeTab === 'persediaan' && (
        <div className="space-y-6">
          {/* Key Inventory Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Total Jenis Bahan
              </span>
              <div className="mt-1 text-2xl font-extrabold text-[#1C1635]">
                {ingredients.length}{' '}
                <span className="text-xs text-slate-400 font-semibold">item</span>
              </div>

            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Nilai Persediaan
              </span>
              <div className="mt-1 text-2xl font-extrabold text-[#1C1635]">
                Rp {totalInventoryValue.toLocaleString('id-ID')}
              </div>

            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Bahan Stok Kritis
              </span>
              <div className="mt-1 text-2xl font-extrabold text-amber-600">
                {criticalIngredients.length}{' '}
                <span className="text-xs text-slate-400 font-semibold">item</span>
              </div>

            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Bahan Stok Habis
              </span>
              <div className="mt-1 text-2xl font-extrabold text-rose-600">
                {outOfStockIngredients.length}{' '}
                <span className="text-xs text-slate-400 font-semibold">item</span>
              </div>

            </div>
          </div>

          {/* Movement Summary Pill Bar */}
          <div className="bg-slate-50 rounded-2xl p-3 sm:p-4 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <span className="font-bold text-slate-700">
              Perubahan Stok ({dateRange.label}):
            </span>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] sm:text-xs">
              <span className="text-emerald-700 font-semibold whitespace-nowrap">
                Stok Masuk: +{Math.round(stockMovementSummary.masuk)}
              </span>
              <span className="text-slate-300 hidden sm:inline">•</span>
              <span className="text-blue-700 font-semibold whitespace-nowrap">
                Stok Keluar: -{Math.round(stockMovementSummary.pos)}
              </span>
              <span className="text-slate-300 hidden sm:inline">•</span>
              <span className="text-rose-700 font-semibold whitespace-nowrap">
                Keluar Non-Kasir: -{Math.round(stockMovementSummary.keluar)}
              </span>
            </div>
          </div>

          {/* Detailed Inventory Table */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#1C1635]">Daftar Posisi Stok Bahan Baku</h3>

              </div>
              <button
                onClick={() => handleOpenExport('persediaan')}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh CSV</span>
              </button>
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-5">Nama Bahan</th>
                    <th className="py-3 px-4">Kategori</th>
                    <th className="py-3 px-4 text-right">Stok Tersedia</th>
                    <th className="py-3 px-4 text-right">Stok Minimum</th>
                    <th className="py-3 px-4 text-right">Harga Beli / Satuan</th>
                    <th className="py-3 px-4 text-right">Nilai Persediaan</th>
                    <th className="py-3 px-5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ingredients.map((ing) => {
                    const status = getStockStatus(ing.stockQuantity, ing.minStock);
                    const value = Math.round(ing.stockQuantity * ing.unitPrice);

                    return (
                      <tr key={ing.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-5 font-bold text-[#1C1635]">{ing.name}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                            {ing.category}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-extrabold text-[#1C1635]">
                          {ing.stockQuantity} {ing.unit}
                        </td>
                        <td className="py-3 px-4 text-right text-slate-500">
                          {ing.minStock} {ing.unit}
                        </td>
                        <td className="py-3 px-4 text-right text-slate-700">
                          Rp {ing.unitPrice.toLocaleString('id-ID')}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-[#1C1635]">
                          Rp {value.toLocaleString('id-ID')}
                        </td>
                        <td className="py-3 px-5">
                          {status === 'Aman' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                              Aman
                            </span>
                          ) : status === 'Stok Menipis' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                              Stok Menipis
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/80">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                              Stok Habis
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Responsive Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {ingredients.map((ing) => {
                const status = getStockStatus(ing.stockQuantity, ing.minStock);
                const value = Math.round(ing.stockQuantity * ing.unitPrice);

                return (
                  <div key={ing.id} className="p-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#1C1635]">{ing.name}</span>
                      {status === 'Aman' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                          Aman
                        </span>
                      ) : status === 'Stok Menipis' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80">
                          Stok Menipis
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/80">
                          Stok Habis
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-slate-500 text-[11px]">
                      <span>
                        Stok: <b className="text-[#1C1635]">{ing.stockQuantity} {ing.unit}</b> (Min: {ing.minStock})
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium text-[10px]">
                        {ing.category}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px]">
                      <span>Harga: Rp {ing.unitPrice.toLocaleString('id-ID')}</span>
                      <span className="font-bold text-[#1C1635]">Nilai: Rp {value.toLocaleString('id-ID')}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 7. EXPORT MODAL INTEGRATION                                          */}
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

