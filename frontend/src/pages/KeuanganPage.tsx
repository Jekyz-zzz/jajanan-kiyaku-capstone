import React, { useState, useMemo } from 'react';
import {
  Wallet,
  Receipt,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  PieChart,
  Banknote,
  QrCode,
  CreditCard,
  Search,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  CheckCircle2,
  Eye,
  Store,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useTransactionStore } from '../hooks/useTransactionStore';
import {
  TransactionRecord,
  ExpenseRecord,
  PaymentAccountType,
  isCompletedTransaction,
} from '../data/transactionStore';
import { OUTLETS } from '../data/mockData';
import { NewExpenseModal } from '../components/modals/NewExpenseModal';
import { ExpenseDetailModal } from '../components/modals/ExpenseDetailModal';
import { ReceiptDetailModal } from '../components/modals/ReceiptDetailModal';
import { AccountDetailModal, SelectedAccountType } from '../components/modals/AccountDetailModal';
import { ExportReportModal } from '../components/modals/ExportReportModal';

type PeriodFilter = 'hari_ini' | 'kemarin' | '7_hari' | 'bulan_ini' | 'bulan_lalu' | 'custom';
type LedgerTypeFilter = 'semua' | 'pemasukan' | 'pengeluaran';

interface UnifiedLedgerItem {
  id: string;
  type: 'pemasukan' | 'pengeluaran';
  date: string;
  title: string;
  subtitle?: string;
  category: string;
  account: PaymentAccountType;
  amount: number;
  status: string;
  rawTx?: TransactionRecord;
  rawExp?: ExpenseRecord;
}

// Custom Tooltip for Chart
const CustomChartTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const pemasukan = payload.find((p: any) => p.dataKey === 'pemasukan')?.value || 0;
    const pengeluaran = payload.find((p: any) => p.dataKey === 'pengeluaran')?.value || 0;
    const net = pemasukan - pengeluaran;

    return (
      <div className="bg-white text-[#1C1635] p-3 rounded-2xl shadow-xl border border-slate-200/80 text-xs font-jakarta min-w-[190px] pointer-events-none z-50">
        <div className="pb-1.5 border-b border-slate-100 mb-2 font-bold text-[#1C1635]">
          {label}
        </div>
        <div className="space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#6C47FF]" />
              Pemasukan
            </span>
            <span className="font-bold text-[#6C47FF]">
              Rp {pemasukan.toLocaleString('id-ID')}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#FB7185]" />
              Pengeluaran
            </span>
            <span className="font-bold text-rose-500">
              Rp {pengeluaran.toLocaleString('id-ID')}
            </span>
          </div>
          <div className="pt-1.5 mt-1 border-t border-slate-100 flex items-center justify-between font-bold">
            <span className="text-slate-700">Arus Kas Bersih</span>
            <span className={net >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
              {net >= 0 ? '+' : ''}Rp {net.toLocaleString('id-ID')}
            </span>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

export const KeuanganPage: React.FC = () => {
  const { transactions, expenses, accounts, totalBalance } = useTransactionStore();

  // Period State
  const [period, setPeriod] = useState<PeriodFilter>('hari_ini');
  const [customStartDate, setCustomStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().slice(0, 10);
  });
  const [customEndDate, setCustomEndDate] = useState(() => {
    return new Date().toISOString().slice(0, 10);
  });

  // Table Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<LedgerTypeFilter>('semua');
  const [accountFilter, setAccountFilter] = useState<string>('semua');
  const [categoryFilter, setCategoryFilter] = useState<string>('semua');
  const [outletFilter, setOutletFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Modals State
  const [isNewExpenseOpen, setIsNewExpenseOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [selectedAccountForModal, setSelectedAccountForModal] = useState<SelectedAccountType | null>(null);
  const [selectedTxForReceipt, setSelectedTxForReceipt] = useState<TransactionRecord | null>(null);
  const [selectedExpenseForDetail, setSelectedExpenseForDetail] = useState<ExpenseRecord | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Helper date range calculation
  const dateRange = useMemo(() => {
    const now = new Date();

    if (period === 'hari_ini') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      return { start, end, label: 'Hari Ini' };
    }

    if (period === 'kemarin') {
      const yesterday = new Date(now);
      yesterday.setDate(now.getDate() - 1);
      const start = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 0, 0, 0);
      const end = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 23, 59, 59, 999);
      return { start, end, label: 'Kemarin' };
    }

    if (period === '7_hari') {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      return { start, end, label: '7 Hari' };
    }

    if (period === 'bulan_ini') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      return { start, end, label: 'Bulan Ini' };
    }

    if (period === 'bulan_lalu') {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return { start, end, label: 'Bulan Lalu' };
    }

    // Custom
    const start = customStartDate ? new Date(customStartDate + 'T00:00:00') : new Date(0);
    const end = customEndDate ? new Date(customEndDate + 'T23:59:59.999') : now;
    return { start, end, label: 'Custom' };
  }, [period, customStartDate, customEndDate]);

  // Filtered completed transactions within date range & outlet
  const periodCompletedTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (!isCompletedTransaction(t.status)) return false;
      const d = new Date(t.createdAt);
      const matchDate = d >= dateRange.start && d <= dateRange.end;
      if (!matchDate) return false;
      if (outletFilter === 'all') return true;
      const selectedOutletObj = OUTLETS.find((o) => o.id === outletFilter);
      if (!selectedOutletObj) return true;
      const outletName = selectedOutletObj.name.toLowerCase();
      const tOutlet = (t.outlet || '').toLowerCase();
      return tOutlet.includes(outletName) || outletName.includes(tOutlet);
    });
  }, [transactions, dateRange, outletFilter]);

  // Filtered active expenses within date range
  const periodActiveExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (e.status === 'Dibatalkan') return false;
      const d = new Date(e.date);
      return d >= dateRange.start && d <= dateRange.end;
    });
  }, [expenses, dateRange]);

  // 1. Total Pemasukan
  const totalRevenue = useMemo(() => {
    return periodCompletedTransactions.reduce((acc, t) => acc + t.totalAmount, 0);
  }, [periodCompletedTransactions]);

  // 2. Total Pengeluaran
  const totalExpense = useMemo(() => {
    return periodActiveExpenses.reduce((acc, e) => acc + e.amount, 0);
  }, [periodActiveExpenses]);

  // 3. Keuntungan Bersih (Net Profit)
  const totalHpp = useMemo(() => {
    return periodCompletedTransactions.reduce((acc, t) => acc + t.totalHpp, 0);
  }, [periodCompletedTransactions]);

  const totalGrossProfit = totalRevenue - totalHpp;

  const totalNonHppExpense = useMemo(() => {
    return periodActiveExpenses
      .filter((e) => e.category !== 'Bahan Baku' && e.category !== 'Kemasan')
      .reduce((acc, e) => acc + e.amount, 0);
  }, [periodActiveExpenses]);

  const netProfit = totalGrossProfit - totalNonHppExpense;
  const netProfitMarginPct = totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(1) : '0';

  // Cash Flow Metrics
  const cashInflow = useMemo(() => {
    return periodCompletedTransactions.reduce((acc, t) => {
      if (t.payment?.method === 'qris' && t.payment.qrisNet) {
        return acc + t.payment.qrisNet;
      }
      return acc + t.totalAmount;
    }, 0);
  }, [periodCompletedTransactions]);

  const cashOutflow = totalExpense;
  const netCashFlow = cashInflow - cashOutflow;

  // Chart Data (Real aggregated daily data across period)
  const performanceChartData = useMemo(() => {
    const points: {
      dateStr: string;
      label: string;
      pemasukan: number;
      pengeluaran: number;
      net: number;
    }[] = [];

    let daysCount = 7;
    const endDate = new Date(dateRange.end);

    if (period === '7_hari') {
      daysCount = 7;
    } else if (period === 'hari_ini' || period === 'kemarin') {
      daysCount = 7;
    } else if (period === 'bulan_ini') {
      const now = new Date();
      daysCount = Math.min(31, Math.max(7, now.getDate()));
    } else if (period === 'bulan_lalu') {
      daysCount = 30;
    } else if (period === 'custom') {
      const diffTime = Math.abs(dateRange.end.getTime() - dateRange.start.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      daysCount = Math.min(31, Math.max(3, diffDays));
    }

    for (let i = daysCount - 1; i >= 0; i--) {
      const targetDate = new Date(endDate);
      targetDate.setDate(targetDate.getDate() - i);
      const startOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0);
      const endOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999);

      const dayPemasukan = transactions
        .filter((t) => isCompletedTransaction(t.status))
        .filter((t) => {
          const td = new Date(t.createdAt);
          return td >= startOfDay && td <= endOfDay;
        })
        .reduce((sum, t) => sum + (t.payment?.qrisNet || t.totalAmount), 0);

      const dayPengeluaran = expenses
        .filter((e) => e.status !== 'Dibatalkan')
        .filter((e) => {
          const ed = new Date(e.date);
          return ed >= startOfDay && ed <= endOfDay;
        })
        .reduce((sum, e) => sum + e.amount, 0);

      const label = targetDate.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: daysCount > 10 ? 'numeric' : 'short',
      });

      points.push({
        dateStr: targetDate.toISOString().slice(0, 10),
        label,
        pemasukan: dayPemasukan,
        pengeluaran: dayPengeluaran,
        net: dayPemasukan - dayPengeluaran,
      });
    }

    return points;
  }, [transactions, expenses, period, dateRange]);

  // Account objects
  const kasTunaiAccount = accounts.find((a) => a.id === 'kas_tunai');
  const qrisAccount = accounts.find((a) => a.id === 'saldo_qris');
  const bankAccount = accounts.find((a) => a.id === 'rekening_bank');

  // Unified Ledger List
  const unifiedLedger = useMemo<UnifiedLedgerItem[]>(() => {
    const list: UnifiedLedgerItem[] = [];

    periodCompletedTransactions.forEach((tx) => {
      list.push({
        id: tx.id,
        type: 'pemasukan',
        date: tx.payment?.confirmedAt || tx.createdAt,
        title: `Penjualan ${tx.code}`,
        subtitle: tx.customerName || tx.itemsSummary,
        category: tx.channelCategory || 'Offline Store',
        account: tx.payment?.account || 'kas_tunai',
        amount: tx.totalAmount,
        status: tx.status,
        rawTx: tx,
      });
    });

    periodActiveExpenses.forEach((exp) => {
      list.push({
        id: exp.id,
        type: 'pengeluaran',
        date: exp.date,
        title: exp.title,
        subtitle: `${exp.pic} · ${exp.outlet}`,
        category: exp.category,
        account: exp.paymentAccount,
        amount: exp.amount,
        status: exp.status,
        rawExp: exp,
      });
    });

    list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return list;
  }, [periodCompletedTransactions, periodActiveExpenses]);

  // Filtered Ledger Table
  const filteredLedger = useMemo(() => {
    return unifiedLedger.filter((item) => {
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchTitle = item.title.toLowerCase().includes(query);
        const matchSubtitle = (item.subtitle || '').toLowerCase().includes(query);
        const matchCategory = item.category.toLowerCase().includes(query);
        if (!matchTitle && !matchSubtitle && !matchCategory) return false;
      }

      if (typeFilter !== 'semua' && item.type !== typeFilter) return false;
      if (accountFilter !== 'semua' && item.account !== accountFilter) return false;
      if (categoryFilter !== 'semua' && item.category !== categoryFilter) return false;

      return true;
    });
  }, [unifiedLedger, searchQuery, typeFilter, accountFilter, categoryFilter]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredLedger.length / itemsPerPage));
  const paginatedLedger = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredLedger.slice(start, start + itemsPerPage);
  }, [filteredLedger, currentPage]);

  const handleRowAction = (item: UnifiedLedgerItem) => {
    if (item.type === 'pemasukan' && item.rawTx) {
      setSelectedTxForReceipt(item.rawTx);
    } else if (item.type === 'pengeluaran' && item.rawExp) {
      setSelectedExpenseForDetail(item.rawExp);
    }
  };

  const formatDateTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-6 pb-12 font-jakarta">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 px-4 py-3 bg-white text-[#1C1635] rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-semibold animate-in fade-in slide-in-from-top-3 duration-200 border border-slate-200/80">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 1. HEADER & FILTER PERIODE (MINIMALIST PILL SEGMENTED CONTROL)       */}
      {/* ==================================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1C1635] tracking-tight font-jakarta">
            Keuangan
          </h1>
        </div>

        {/* Action Controls & Segmented Period Filter */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Control Pill Navigation */}
          <div className="bg-[#ECEAF8]/90 p-1 rounded-2xl border border-[#DECDF6] shadow-xs flex items-center gap-1 overflow-x-auto max-w-full">
            {[
              { id: 'hari_ini', label: 'Hari Ini' },
              { id: 'kemarin', label: 'Kemarin' },
              { id: '7_hari', label: '7 Hari' },
              { id: 'bulan_ini', label: 'Bulan Ini' },
              { id: 'bulan_lalu', label: 'Bulan Lalu' },
              { id: 'custom', label: 'Custom', isCustom: true },
            ].map((p) => {
              const isActive = period === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    setPeriod(p.id as PeriodFilter);
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-200 flex items-center gap-1.5 cursor-pointer font-jakarta ${isActive
                    ? 'bg-[#6C47FF] text-white font-bold shadow-xs'
                    : 'text-[#1C1635]/75 hover:text-[#1C1635] hover:bg-white/70'
                    }`}
                >
                  {p.isCustom && (
                    <Calendar
                      className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-[#6C47FF]'}`}
                    />
                  )}
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>

          {/* Multi-Gerai Selector */}
          <div className="bg-white/90 backdrop-blur-sm px-3 py-1.5 rounded-xl border border-slate-200/80 shadow-xs flex items-center gap-1.5 text-xs font-jakarta">
            <Store className="w-3.5 h-3.5 text-[#6C47FF] shrink-0" />
            <select
              value={outletFilter}
              onChange={(e) => {
                setOutletFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-transparent font-semibold text-[#1C1635] focus:outline-none cursor-pointer max-w-[150px] truncate"
            >
              {OUTLETS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>

          {/* Primary Action Button */}
          <button
            onClick={() => setIsNewExpenseOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 font-jakarta cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Pengeluaran</span>
          </button>

          {/* Export CTA */}
          <button
            onClick={() => setIsExportOpen(true)}
            title="Download Rekap"
            className="p-2 rounded-xl bg-white border border-[#DECDF6] text-[#1C1635] hover:bg-[#ECEAF8] shadow-xs transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Custom Date Pickers when active */}
      {period === 'custom' && (
        <div className="p-3 bg-white rounded-2xl border border-[#DECDF6] shadow-xs flex flex-wrap items-center gap-2.5 text-xs animate-in fade-in duration-200">
          <span className="font-semibold text-[#1C1635] flex items-center gap-1.5 font-jakarta">
            <Calendar className="w-4 h-4 text-[#6C47FF]" /> Rentang Tanggal:
          </span>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-[#ECEAF8]/40 text-[#1C1635] text-xs focus:outline-none focus:ring-1 focus:ring-[#6C47FF] font-jakarta"
            />
            <span className="text-slate-400 font-medium">sampai</span>
            <input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-[#ECEAF8]/40 text-[#1C1635] text-xs focus:outline-none focus:ring-1 focus:ring-[#6C47FF] font-jakarta"
            />
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 2. STATISTIK KEUANGAN (ELEGANT DYNAMIC ASYMMETRICAL HIERARCHY)       */}
      {/* ==================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Total Saldo: Main Hero Card (5 cols on LG) */}
        <div className="lg:col-span-5 bg-white text-[#1C1635] p-6 sm:p-7 rounded-3xl shadow-xs border border-slate-200/80 hover:border-[#6C47FF]/40 transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#6C47FF] uppercase tracking-wider font-jakarta">
                Total Saldo
              </span>
              <div className="w-9 h-9 rounded-xl bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center border border-[#DECDF6]">
                <Wallet className="w-4.5 h-4.5" />
              </div>
            </div>

            <div className="text-3xl sm:text-4xl font-extrabold text-[#1C1635] tracking-tight font-jakarta">
              Rp {totalBalance.toLocaleString('id-ID')}
            </div>
          </div>

          {/* Integrated Sub-breakdown of Balances */}
          <div className="grid grid-cols-3 gap-2 pt-5 mt-5 border-t border-slate-100">
            {/* Kas Tunai */}
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <div className="flex items-center gap-1.5 mb-0.5 text-[11px] font-semibold text-slate-500">
                <span className="w-1.5 h-1.5 rounded-full bg-[#6C47FF]" />
                <span className="truncate">Kas Tunai</span>
              </div>
              <div className="text-sm font-bold text-[#1C1635] font-jakarta truncate">
                Rp {(kasTunaiAccount?.currentBalance || 0).toLocaleString('id-ID')}
              </div>
            </div>

            {/* QRIS */}
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <div className="flex items-center gap-1.5 mb-0.5 text-[11px] font-semibold text-slate-500">
                <span className="w-1.5 h-1.5 rounded-full bg-[#CB98ED]" />
                <span className="truncate">QRIS</span>
              </div>
              <div className="text-sm font-bold text-[#1C1635] font-jakarta truncate">
                Rp {(qrisAccount?.currentBalance || 0).toLocaleString('id-ID')}
              </div>
            </div>

            {/* Bank BCA */}
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <div className="flex items-center gap-1.5 mb-0.5 text-[11px] font-semibold text-slate-500">
                <span className="w-1.5 h-1.5 rounded-full bg-[#60A5FA]" />
                <span className="truncate">Bank BCA</span>
              </div>
              <div className="text-sm font-bold text-[#1C1635] font-jakarta truncate">
                Rp {(bankAccount?.currentBalance || 0).toLocaleString('id-ID')}
              </div>
            </div>
          </div>
        </div>

        {/* 3 Supporting Statistics (7 cols on LG) */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-3">
          {/* Total Pemasukan (Aksen Violet / Lavender Kiyaku) */}
          <div className="bg-white p-4.5 sm:p-5 rounded-2xl border border-[#DECDF6] shadow-xs flex items-center justify-between hover:border-[#6C47FF]/50 transition-colors">
            <div>
              <span className="text-[11px] font-bold text-slate-400 font-jakarta uppercase tracking-wider block">
                Total Pemasukan
              </span>
              <div className="text-xl sm:text-2xl font-extrabold text-[#1C1635] tracking-tight font-jakarta mt-0.5">
                Rp {totalRevenue.toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] text-[#6C47FF] font-semibold font-jakarta mt-0.5">
                {periodCompletedTransactions.length} transaksi selesai
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center shrink-0 border border-[#DECDF6]">
              <ArrowDownLeft className="w-5 h-5" />
            </div>
          </div>

          {/* Total Pengeluaran (Aksen Coral Lembut Kiyaku) */}
          <div className="bg-white p-4.5 sm:p-5 rounded-2xl border border-[#FEE2E2] shadow-xs flex items-center justify-between hover:border-[#FB7185]/50 transition-colors">
            <div>
              <span className="text-[11px] font-bold text-slate-400 font-jakarta uppercase tracking-wider block">
                Total Pengeluaran
              </span>
              <div className="text-xl sm:text-2xl font-extrabold text-[#1C1635] tracking-tight font-jakarta mt-0.5">
                Rp {totalExpense.toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] text-[#FB7185] font-semibold font-jakarta mt-0.5">
                {periodActiveExpenses.length} catatan pengeluaran
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#FFF1F2] text-[#FB7185] flex items-center justify-center shrink-0 border border-[#FECDD3]">
              <ArrowUpRight className="w-5 h-5" />
            </div>
          </div>

          {/* Keuntungan Bersih (Aksen Lavender / Violet Khas) */}
          <div className="bg-white p-4.5 sm:p-5 rounded-2xl border border-[#E2DCF0] shadow-xs flex items-center justify-between hover:border-[#7B57FF]/50 transition-colors">
            <div>
              <span className="text-[11px] font-bold text-slate-400 font-jakarta uppercase tracking-wider block">
                Keuntungan Bersih
              </span>
              <div className={`text-xl sm:text-2xl font-extrabold tracking-tight font-jakarta mt-0.5 ${netProfit >= 0 ? 'text-[#1C1635]' : 'text-[#FB7185]'
                }`}>
                Rp {netProfit.toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] text-[#7B57FF] font-semibold font-jakarta mt-0.5">
                Margin {netProfitMarginPct}%
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#F4F2FA] text-[#7B57FF] flex items-center justify-center shrink-0 border border-[#DECDF6]">
              <PieChart className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 3. ARUS KAS (GRAFIK RECHARTS)                                        */}
      {/* ==================================================================== */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-100 shadow-xs">
        {/* Header & Flow Summary */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-800 font-jakarta">
              Arus Kas
            </h2>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#ECEAF8] text-[#6C47FF]">
              {dateRange.label}
            </span>
          </div>

          {/* Summary Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-1.5 rounded-xl bg-[#ECEAF8] border border-[#DECDF6]">
              <span className="text-[10px] font-bold text-[#6C47FF] block font-jakarta">
                Masuk: +Rp {cashInflow.toLocaleString('id-ID')}
              </span>
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-[#FFF1F2] border border-[#FECDD3]">
              <span className="text-[10px] font-bold text-[#FB7185] block font-jakarta">
                Keluar: -Rp {cashOutflow.toLocaleString('id-ID')}
              </span>
            </div>

            <div className={`px-3 py-1.5 rounded-xl border ${netCashFlow >= 0 ? 'bg-[#ECEAF8] border-[#DECDF6]' : 'bg-[#FFF1F2] border-[#FECDD3]'
              }`}>
              <span className={`text-[10px] font-bold font-jakarta ${netCashFlow >= 0 ? 'text-[#6C47FF]' : 'text-[#FB7185]'
                }`}>
                Bersih: {netCashFlow >= 0 ? '+' : ''}Rp {netCashFlow.toLocaleString('id-ID')}
              </span>
            </div>
          </div>
        </div>

        {/* Recharts Area Canvas */}
        <div className="pt-4 relative">
          {performanceChartData.every((d) => d.pemasukan === 0 && d.pengeluaran === 0) && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
              <span className="px-3.5 py-1.5 rounded-full bg-slate-50/90 text-slate-500 text-xs font-semibold backdrop-blur-xs border border-slate-200/80 shadow-xs">
                Belum ada transaksi pada periode ini
              </span>
            </div>
          )}
          <div className="w-full h-64 sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={performanceChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorPemasukan" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6C47FF" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#6C47FF" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="colorPengeluaran" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FB7185" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#FB7185" stopOpacity={0.0} />
                  </linearGradient>
                </defs>

                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />

                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94A3B8', fontFamily: 'Plus Jakarta Sans' }}
                  dy={6}
                />

                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94A3B8', fontFamily: 'Plus Jakarta Sans' }}
                  tickFormatter={(val) => {
                    if (val >= 1000000) return `${(val / 1000000).toFixed(1)}jt`;
                    if (val >= 1000) return `${Math.round(val / 1000)}rb`;
                    return val;
                  }}
                  dx={-4}
                />

                <Tooltip content={<CustomChartTooltip />} />

                <Area
                  type="monotone"
                  dataKey="pemasukan"
                  name="Pemasukan"
                  stroke="#6C47FF"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorPemasukan)"
                />

                <Area
                  type="monotone"
                  dataKey="pengeluaran"
                  name="Pengeluaran"
                  stroke="#FB7185"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorPengeluaran)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Minimal Legend */}
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-end gap-4 text-xs text-slate-500 font-jakarta">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#6C47FF]" />
              <span className="font-medium text-slate-600">Pemasukan</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FB7185]" />
              <span className="font-medium text-slate-600">Pengeluaran</span>
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 4. SALDO PER AKUN                                                    */}
      {/* ==================================================================== */}
      <div>
        <div className="mb-3">
          <h2 className="text-base font-bold text-slate-800 font-jakarta">
            Saldo per Akun
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Kas Tunai */}
          <div className="bg-gradient-to-br from-purple-50/40 via-white to-white p-4.5 rounded-2xl border border-purple-200/70 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-9 h-9 rounded-xl bg-[#6C47FF]/15 text-[#6C47FF] flex items-center justify-center font-bold mb-3">
                <Banknote className="w-4.5 h-4.5" />
              </div>
              <h3 className="text-xs font-semibold text-slate-500 font-jakarta">
                Kas Tunai
              </h3>
              <div className="text-xl font-extrabold text-slate-900 tracking-tight font-jakarta mt-0.5">
                Rp {(kasTunaiAccount?.currentBalance || 0).toLocaleString('id-ID')}
              </div>
            </div>
            <div className="pt-3.5 mt-3.5 border-t border-purple-100/70 flex justify-end">
              <button
                onClick={() => setSelectedAccountForModal('kas_tunai')}
                className="text-xs font-bold text-[#6C47FF] hover:text-[#5835E5] transition font-jakarta cursor-pointer"
              >
                Riwayat Transaksi
              </button>
            </div>
          </div>

          {/* Saldo QRIS */}
          <div className="bg-gradient-to-br from-fuchsia-50/30 via-white to-white p-4.5 rounded-2xl border border-[#CB98ED]/60 shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-9 h-9 rounded-xl bg-[#CB98ED]/25 text-[#7C3AED] flex items-center justify-center font-bold mb-3">
                <QrCode className="w-4.5 h-4.5" />
              </div>
              <h3 className="text-xs font-semibold text-slate-500 font-jakarta">
                Saldo QRIS
              </h3>
              <div className="text-xl font-extrabold text-slate-900 tracking-tight font-jakarta mt-0.5">
                Rp {(qrisAccount?.currentBalance || 0).toLocaleString('id-ID')}
              </div>
            </div>
            <div className="pt-3.5 mt-3.5 border-t border-[#CB98ED]/25 flex justify-end">
              <button
                onClick={() => setSelectedAccountForModal('saldo_qris')}
                className="text-xs font-bold text-[#7C3AED] hover:text-[#A855F7] transition font-jakarta cursor-pointer"
              >
                Riwayat Transaksi
              </button>
            </div>
          </div>

          {/* Bank BCA */}
          <div className="bg-white text-[#1C1635] p-4.5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between hover:border-[#6C47FF]/40 transition-all">
            <div>
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold mb-3 border border-blue-100">
                <CreditCard className="w-4.5 h-4.5" />
              </div>
              <h3 className="text-xs font-semibold text-slate-500 font-jakarta">
                Bank BCA
              </h3>
              <div className="text-xl font-extrabold text-[#1C1635] tracking-tight font-jakarta mt-0.5">
                Rp {(bankAccount?.currentBalance || 0).toLocaleString('id-ID')}
              </div>
            </div>
            <div className="pt-3.5 mt-3.5 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setSelectedAccountForModal('rekening_bank')}
                className="text-xs font-bold text-[#6C47FF] hover:text-[#5835E5] transition font-jakarta cursor-pointer"
              >
                Riwayat Transaksi
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 5. RIWAYAT TRANSAKSI TERBARU (TABEL AKTIVITAS)                       */}
      {/* ==================================================================== */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-xs overflow-hidden">
        {/* Table Header & Search Filter Bar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3">
          <div>
            <h2 className="text-base font-bold text-slate-800 font-jakarta">
              Riwayat Transaksi
            </h2>
          </div>

          {/* Controls Bar: Search, Type, Account, Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari transaksi..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/60 text-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-[#6C47FF] transition font-jakarta"
              />
            </div>

            {/* Filter Jenis */}
            <div className="relative">
              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value as LedgerTypeFilter);
                  setCurrentPage(1);
                }}
                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50/60 text-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-[#6C47FF] transition font-jakarta"
              >
                <option value="semua">Semua Jenis</option>
                <option value="pemasukan">Pemasukan</option>
                <option value="pengeluaran">Pengeluaran</option>
              </select>
            </div>

            {/* Filter Akun */}
            <div className="relative">
              <select
                value={accountFilter}
                onChange={(e) => {
                  setAccountFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50/60 text-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-[#6C47FF] transition font-jakarta"
              >
                <option value="semua">Semua Akun</option>
                <option value="kas_tunai">Kas Tunai</option>
                <option value="saldo_qris">Saldo QRIS</option>
                <option value="rekening_bank">Bank BCA</option>
              </select>
            </div>

            {/* Filter Kategori */}
            <div className="relative">
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50/60 text-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-[#6C47FF] transition font-jakarta"
              >
                <option value="semua">Semua Kategori</option>
                <option value="Offline Store">Offline Store</option>
                <option value="Online Store">Online Store</option>
                <option value="Operasional">Operasional</option>
                <option value="Bahan Baku">Bahan Baku</option>
                <option value="Kemasan">Kemasan</option>
                <option value="Transportasi">Transportasi</option>
                <option value="Gaji">Gaji</option>
                <option value="Peralatan">Peralatan</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
          </div>
        </div>

        {/* Minimalist Activity Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider font-jakarta">
              <tr>
                <th className="py-2.5 px-4">Tanggal</th>
                <th className="py-2.5 px-4">Keterangan</th>
                <th className="py-2.5 px-4">Akun</th>
                <th className="py-2.5 px-4">Jenis</th>
                <th className="py-2.5 px-4 text-right">Nominal</th>
                <th className="py-2.5 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-jakarta">
              {paginatedLedger.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    <div className="max-w-xs mx-auto space-y-1">
                      <Receipt className="w-7 h-7 mx-auto text-slate-300" />
                      <p className="font-semibold text-slate-600">Tidak ada transaksi</p>
                      <p className="text-[11px] text-slate-400">
                        Tidak ada aktivitas yang sesuai dengan filter periode.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedLedger.map((item) => {
                  const isIncome = item.type === 'pemasukan';
                  const accountLabel =
                    item.account === 'kas_tunai'
                      ? 'Kas Tunai'
                      : item.account === 'saldo_qris'
                        ? 'QRIS'
                        : 'Bank BCA';

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-purple-50/20 transition-colors cursor-pointer group"
                      onClick={() => handleRowAction(item)}
                    >
                      {/* Tanggal */}
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {formatDateTime(item.date)}
                      </td>

                      {/* Keterangan */}
                      <td className="py-3 px-4 max-w-xs sm:max-w-sm">
                        <div className="font-bold text-slate-800 group-hover:text-[#6C47FF] transition-colors truncate">
                          {item.title}
                        </div>
                        {item.subtitle && (
                          <div className="text-[11px] text-slate-400 truncate">
                            {item.subtitle}
                          </div>
                        )}
                      </td>

                      {/* Akun */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-medium text-slate-600">
                          {accountLabel}
                        </span>
                      </td>

                      {/* Jenis */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${isIncome
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-600'
                            }`}
                        >
                          {isIncome ? 'Pemasukan' : 'Pengeluaran'}
                        </span>
                      </td>

                      {/* Nominal */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span
                          className={`text-xs font-bold font-jakarta ${isIncome ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                        >
                          {isIncome ? '+' : '-'}Rp {item.amount.toLocaleString('id-ID')}
                        </span>
                      </td>

                      {/* Aksi */}
                      <td className="py-3 px-4 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => handleRowAction(item)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-slate-700 font-semibold text-xs hover:bg-slate-50 transition shadow-xs inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3 text-slate-400" />
                          <span>Detail</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="p-3 sm:p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-jakarta">
            <div>
              Halaman <b>{currentPage}</b> dari <b>{totalPages}</b>
            </div>
            <div className="flex items-center gap-1">
              <button
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* MODALS CONNECTION                                                    */}
      {/* ==================================================================== */}

      {/* Modal Catat Pengeluaran Baru */}
      <NewExpenseModal
        isOpen={isNewExpenseOpen}
        onClose={() => setIsNewExpenseOpen(false)}
        onExpenseAdded={(newExp) => {
          showToast(`Pengeluaran "${newExp.title}" (Rp ${newExp.amount.toLocaleString('id-ID')}) berhasil dicatat!`);
        }}
      />

      {/* Modal Detail Pengeluaran (dengan Reversal) */}
      <ExpenseDetailModal
        expense={selectedExpenseForDetail}
        isOpen={!!selectedExpenseForDetail}
        onClose={() => setSelectedExpenseForDetail(null)}
        onCancelled={(cancelledExp) => {
          showToast(`Pengeluaran "${cancelledExp.title}" telah dibatalkan & saldo dikembalikan.`);
          setSelectedExpenseForDetail(null);
        }}
      />

      {/* Modal Struk / Detail Transaksi Penjualan POS */}
      <ReceiptDetailModal
        transaction={selectedTxForReceipt}
        isOpen={!!selectedTxForReceipt}
        onClose={() => setSelectedTxForReceipt(null)}
        onStatusUpdated={() => {
          showToast('Status transaksi berhasil diperbarui.');
        }}
      />

      {/* Modal Detail Mutasi Akun Pembayaran */}
      <AccountDetailModal
        accountType={selectedAccountForModal}
        isOpen={!!selectedAccountForModal}
        onClose={() => setSelectedAccountForModal(null)}
      />

      {/* Modal Download / Export Laporan */}
      <ExportReportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
      />
    </div>
  );
};
