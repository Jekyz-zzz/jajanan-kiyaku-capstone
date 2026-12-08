import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Receipt,
  ReceiptText,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  ChevronRight,
} from 'lucide-react';
import { DashboardPeriodFilter } from '../../types/dashboard';
import { useOutletStore } from '../../hooks/useOutletStore';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import { computeDashboardPeriodRange } from '../keuangan/FinanceControlBar';
import { computeOperationalSummary } from '../../utils/operationalMetrics';

export interface MetricCardsProps {
  periodFilter: DashboardPeriodFilter;
}

export const MetricCards: React.FC<MetricCardsProps> = ({ periodFilter }) => {
  const navigate = useNavigate();
  const { activeOutletName, isAllOutlets, isOutletMatch, selectedOutlet } =
    useOutletStore();
  const { transactions, expenses } = useTransactionStore();

  const periodRange = useMemo(
    () => computeDashboardPeriodRange(periodFilter),
    [periodFilter]
  );

  // Compute live operational metrics from actual transactions & expenses
  const summary = useMemo(
    () =>
      computeOperationalSummary({
        transactions,
        expenses,
        periodRange,
        matchOutlet: isOutletMatch,
      }),
    [transactions, expenses, periodRange, isOutletMatch]
  );

  const nonCashInflow = summary.cashByMethod.qris + summary.cashByMethod.transfer;

  const handleNavigateToTransactions = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const params = new URLSearchParams();
    params.set('startDate', periodRange.customStartDate);
    params.set('endDate', periodRange.customEndDate);
    navigate(`/transaksi?${params.toString()}`);
  };

  const handleNavigateToFinance = (
    typeFilter: 'pengeluaran' | 'pemasukan',
    e?: React.MouseEvent
  ) => {
    e?.stopPropagation();
    const params = new URLSearchParams();
    params.set('type', typeFilter);
    params.set('periodMode', periodRange.financeMode);
    params.set('month', String(periodRange.month));
    params.set('year', String(periodRange.year));
    params.set('startDate', periodRange.customStartDate);
    params.set('endDate', periodRange.customEndDate);
    params.set('scroll', 'riwayat');

    navigate(`/keuangan?${params.toString()}`, {
      state: {
        fromDashboardExpenses: true,
        typeFilter,
        categoryFilter: 'semua',
        periodMode: periodRange.financeMode,
        selectedMonth: periodRange.month,
        selectedYear: periodRange.year,
        customStartDate: periodRange.customStartDate,
        customEndDate: periodRange.customEndDate,
        scrollToLedger: true,
      },
    });
  };

  return (
    <section aria-label="Ringkasan Operasional Usaha" className="w-full font-jakarta">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
        {/* KARTU 1: Penjualan Selesai (Omzet) -> Transaksi */}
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
                <span className="text-xs font-semibold text-slate-700">
                  Penjualan Selesai
                </span>
              </div>
              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                {periodRange.shortLabel}
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-xl xl:text-[26px] font-bold text-[#1C1635] tracking-tight tabular-nums truncate">
                Rp {summary.grossSales.toLocaleString('id-ID')}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-1 mb-4 flex-wrap">
              {summary.revenueGrowth !== null ? (
                <span
                  className={`font-semibold flex items-center gap-0.5 ${
                    summary.revenueGrowth >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {summary.revenueGrowth >= 0 ? (
                    <ArrowUpRight className="w-3 h-3" />
                  ) : (
                    <ArrowDownRight className="w-3 h-3" />
                  )}
                  {summary.revenueGrowth >= 0
                    ? `+${summary.revenueGrowth}%`
                    : `${summary.revenueGrowth}%`}
                </span>
              ) : (
                <span className="text-slate-400 font-semibold">-</span>
              )}
              <span className="text-slate-400">vs periode lalu</span>
              {summary.extraFees > 0 && (
                <span
                  className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-md font-medium tabular-nums"
                  title={`Omzet produk: Rp ${summary.productSales.toLocaleString('id-ID')} + Ongkir/biaya tambahan: Rp ${summary.extraFees.toLocaleString('id-ID')}`}
                >
                  Ongkir Rp {summary.extraFees.toLocaleString('id-ID')}
                </span>
              )}
            </div>
          </div>

          <div>
            <div className="w-full bg-slate-50 rounded-2xl p-3 border border-slate-100 flex flex-col justify-between h-20 text-xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">
                  {isAllOutlets ? 'Cabang Terbesar:' : 'Outlet:'}
                </span>
                <span className="font-semibold text-[#1C1635] truncate max-w-[140px]">
                  {isAllOutlets ? summary.topOutlet?.name || '-' : activeOutletName}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/70">
                <span className="text-slate-500">
                  {isAllOutlets ? 'Kontribusi:' : 'Status:'}
                </span>
                <span className="font-bold text-[#6C47FF] tabular-nums">
                  {isAllOutlets
                    ? `Rp ${(summary.topOutlet?.revenue || 0).toLocaleString('id-ID')}`
                    : selectedOutlet?.status || 'Aktif'}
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

        {/* KARTU 2: Transaksi Selesai -> Transaksi */}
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
                <span className="text-xs font-semibold text-slate-700">
                  Transaksi Selesai
                </span>
              </div>
              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                {periodRange.shortLabel}
              </span>
            </div>

            <div className="flex items-baseline gap-1.5">
              <span className="text-xl xl:text-[26px] font-bold text-[#1C1635] tracking-tight tabular-nums">
                {summary.completedOrders.toLocaleString('id-ID')}
              </span>
              <span className="text-xs font-semibold text-slate-400">Transaksi</span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1 mb-4">
              <span className="font-medium">
                {summary.completedOrders > 0
                  ? `Rata-rata Rp ${summary.avgOrderValue.toLocaleString('id-ID')}`
                  : 'Belum ada transaksi selesai'}
              </span>
            </div>
          </div>

          <div>
            <div className="w-full bg-slate-50 rounded-2xl p-3 border border-slate-100 flex flex-col justify-between h-20 text-xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Pesanan Aktif:</span>
                <span className="font-bold text-blue-700 tabular-nums">
                  {summary.activeOrders.toLocaleString('id-ID')} Transaksi
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/70 gap-2">
                <span className="text-slate-500">
                  Draft:{' '}
                  <strong className="text-slate-700 tabular-nums">
                    {summary.draftOrders.toLocaleString('id-ID')}
                  </strong>
                </span>
                <span className="text-slate-500">
                  Batal:{' '}
                  <strong className="text-rose-600 tabular-nums">
                    {summary.cancelledOrders.toLocaleString('id-ID')}
                  </strong>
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

        {/* KARTU 3: Total Pengeluaran -> Keuangan (Semua Kategori) */}
        <div
          onClick={(e) => handleNavigateToFinance('pengeluaran', e)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && handleNavigateToFinance('pengeluaran')}
          className="bg-white rounded-[26px] p-4 xl:p-5 shadow-xs border border-slate-200/80 hover:shadow-sm hover:border-[#6C47FF]/40 transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-rose-50 flex items-center justify-center text-rose-500">
                  <ReceiptText className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-700">
                  Total Pengeluaran
                </span>
              </div>
              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                {periodRange.shortLabel}
              </span>
            </div>

            <div className="flex items-baseline gap-2 mb-4">
              <span className="text-xl xl:text-[26px] font-bold text-[#1C1635] tracking-tight tabular-nums truncate">
                Rp {summary.totalExpenses.toLocaleString('id-ID')}
              </span>
            </div>
          </div>

          <div>
            <div className="w-full bg-slate-50 rounded-2xl p-3 border border-slate-100 flex flex-col justify-center h-20 text-xs">
              {summary.topExpenseCategory ? (
                <div className="flex flex-col justify-between h-full">
                  <span className="text-[11px] text-slate-500">Kategori Terbanyak</span>
                  <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-slate-200/70">
                    <span className="text-xs font-bold text-[#1C1635] truncate">
                      {summary.topExpenseCategory.category}
                    </span>
                    <span className="text-xs font-bold text-[#6C47FF] tabular-nums shrink-0">
                      Rp {summary.topExpenseCategory.amount.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              ) : (
                <span className="text-xs font-medium text-slate-400">
                  Belum ada pengeluaran
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={(e) => handleNavigateToFinance('pengeluaran', e)}
              className="w-full pt-2.5 mt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#6C47FF] font-semibold hover:text-[#5835E5] cursor-pointer"
            >
              <span className="truncate">Lihat Selengkapnya</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>

        {/* KARTU 4: Kas Masuk Bersih -> Keuangan (Pemasukan) */}
        <div
          onClick={(e) => handleNavigateToFinance('pemasukan', e)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && handleNavigateToFinance('pemasukan')}
          className="bg-white rounded-[26px] p-4 xl:p-5 shadow-xs border border-slate-200/80 hover:shadow-sm hover:border-[#6C47FF]/40 transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                  <Wallet className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-700">
                  Kas Masuk Bersih
                </span>
              </div>
              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                {periodRange.shortLabel}
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-xl xl:text-[26px] font-bold text-[#1C1635] tracking-tight tabular-nums truncate">
                Rp {summary.netCashInflow.toLocaleString('id-ID')}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1 mb-4 flex-wrap">
              <span className="text-slate-500 font-medium tabular-nums">
                {summary.qrisAdminFees > 0
                  ? `Potongan QRIS -Rp ${summary.qrisAdminFees.toLocaleString('id-ID')}`
                  : 'Sesuai metode pembayaran'}
              </span>
            </div>
          </div>

          <div>
            <div className="w-full bg-slate-50 rounded-2xl p-3 border border-slate-100 flex flex-col justify-between h-20 text-xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Tunai:</span>
                <span className="font-bold text-emerald-700 tabular-nums">
                  Rp {summary.cashByMethod.tunai.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/70">
                <span className="text-slate-500">QRIS & Transfer:</span>
                <span className="font-bold text-[#6C47FF] tabular-nums">
                  Rp {nonCashInflow.toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => handleNavigateToFinance('pemasukan', e)}
              className="w-full pt-2.5 mt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#6C47FF] font-semibold group-hover:text-[#5835E5] cursor-pointer"
            >
              <span>Lihat Arus Kas</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
