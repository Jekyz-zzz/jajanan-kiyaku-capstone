import React, { useMemo } from 'react';
import {
  ShoppingBag,
  Receipt,
  ReceiptText,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  ChevronRight,
  Store,
} from 'lucide-react';
import { Period } from '../../types/dashboard';
import { PERIOD_METRICS, PeriodMetrics } from '../../data/mockData';
import { useOutletStore } from '../../hooks/useOutletStore';
import { useTransactionStore } from '../../hooks/useTransactionStore';

export interface MetricCardsProps {
  selectedPeriod?: Period;
  onCardClick?: (metricId: 'revenue' | 'orders' | 'expenses' | 'profit' | 'cash') => void;
}

export const MetricCards: React.FC<MetricCardsProps> = ({
  selectedPeriod = '1M',
  onCardClick,
}) => {
  const { activeOutletId, activeOutletName, isAllOutlets, isOutletMatch, selectedOutlet } =
    useOutletStore();
  const { transactions } = useTransactionStore();

  const baseData: PeriodMetrics = PERIOD_METRICS[selectedPeriod] || PERIOD_METRICS['1M'];

  // Proportional weight for mock demo scaling per outlet
  const outletRatio = useMemo(() => {
    if (isAllOutlets) return 1.0;
    if (activeOutletId === 'warung_pusat') return 0.46;
    if (activeOutletId === 'cfd_kerkof_1') return 0.24;
    if (activeOutletId === 'cfd_kerkof_2') return 0.15;
    if (activeOutletId === 'cfd_ibrahim_adjie') return 0.15;
    return 0.25;
  }, [activeOutletId, isAllOutlets]);

  // Compute live metrics if recorded transactions exist, otherwise use scaled baseline
  const data = useMemo(() => {
    const outletCompletedTxs = transactions.filter(
      (t) => (t.status === 'lunas' || t.status === 'selesai') && isOutletMatch(t.outlet)
    );

    const liveSales = outletCompletedTxs.reduce((sum, t) => sum + (t.totalAmount || 0), 0);
    const liveOrders = outletCompletedTxs.length;

    // Scaled baseline
    const scaledRev = Math.round(baseData.revenue * outletRatio);
    const scaledOrders = Math.max(1, Math.round(baseData.orders * outletRatio));
    const scaledExp = Math.round(baseData.expenses * outletRatio);
    const scaledGross = Math.round(baseData.grossProfit * outletRatio);

    const effectiveRev = liveSales > 0 ? liveSales : scaledRev;
    const effectiveOrders = liveOrders > 0 ? liveOrders : scaledOrders;
    const effectiveExp = scaledExp;
    const effectiveGross = liveSales > 0 ? Math.max(0, liveSales - effectiveExp) : scaledGross;

    return {
      ...baseData,
      revenue: effectiveRev,
      revenueFormatted: `Rp ${effectiveRev.toLocaleString('id-ID')}`,
      orders: effectiveOrders,
      ordersFormatted: effectiveOrders.toLocaleString('id-ID'),
      expenses: effectiveExp,
      expensesFormatted: `Rp ${effectiveExp.toLocaleString('id-ID')}`,
      grossProfit: effectiveGross,
      grossProfitFormatted: `Rp ${effectiveGross.toLocaleString('id-ID')}`,
      topOutletName: isAllOutlets ? baseData.topOutletName : activeOutletName,
      topOutletRevenue: isAllOutlets
        ? baseData.topOutletRevenue
        : `Rp ${effectiveRev.toLocaleString('id-ID')}`,
    };
  }, [baseData, outletRatio, transactions, isAllOutlets, activeOutletName, isOutletMatch]);

  return (
    <section aria-label="Ringkasan Metrik Finansial dan Operasional Usaha" className="w-full">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
        {/* KARTU 1: Total Penjualan */}
        <div
          onClick={() => onCardClick?.('revenue')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onCardClick?.('revenue')}
          className="bg-white rounded-[26px] p-5 shadow-xs border border-slate-200/80 hover:shadow-sm hover:border-[#6C47FF]/40 transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            {/* Header: Icon + Title */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-[#ECEAF8] flex items-center justify-center text-[#6C47FF]">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-700">Total Penjualan</span>
              </div>
              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                {selectedPeriod === '1W'
                  ? '7 Hari'
                  : selectedPeriod === '1M'
                  ? 'Bulan Ini'
                  : data.periodLabel.split(' ')[0]}
              </span>
            </div>

            {/* Value */}
            <div className="flex items-baseline gap-2">
              <span className="text-2xl lg:text-[28px] font-bold text-[#1C1635] tracking-tight tabular-nums font-['Plus_Jakarta_Sans']">
                {data.revenueFormatted}
              </span>
            </div>

            {/* Sub-stat */}
            <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1 mb-4 flex-wrap">
              {data.revenueGrowth > 0 ? (
                <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                  <ArrowUpRight className="w-3 h-3" />
                  +{data.revenueGrowth}%
                </span>
              ) : (
                <span className="text-slate-400 font-semibold">-</span>
              )}
              <span className="text-slate-400">vs periode lalu</span>
            </div>
          </div>

          <div>
            {/* Bottom Light Inset */}
            <div className="w-full bg-slate-50 rounded-2xl p-3 border border-slate-100 flex flex-col justify-between h-20 text-xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">
                  {isAllOutlets ? 'Cabang Terbesar:' : 'Outlet:'}
                </span>
                <span className="font-semibold text-[#1C1635] truncate max-w-[140px]">
                  {isAllOutlets
                    ? data.topOutletName.split('(')[0].trim()
                    : activeOutletName}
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

            <div className="pt-2.5 mt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#6C47FF] font-semibold group-hover:text-[#5835E5]">
              <span>Lihat Detail</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
        </div>

        {/* KARTU 2: Jumlah Transaksi */}
        <div
          onClick={() => onCardClick?.('orders')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onCardClick?.('orders')}
          className="bg-white rounded-[26px] p-5 shadow-xs border border-slate-200/80 hover:shadow-sm hover:border-[#6C47FF]/40 transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            {/* Header: Icon + Title */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-purple-50 flex items-center justify-center text-[#7B57FF]">
                  <Receipt className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-700">Jumlah Transaksi</span>
              </div>
              <span className="text-[10px] font-bold text-[#6C47FF] bg-[#ECEAF8] px-2 py-0.5 rounded-full">
                4 Outlet
              </span>
            </div>

            {/* Value */}
            <div className="flex items-baseline gap-2">
              <span className="text-2xl lg:text-[28px] font-bold text-[#1C1635] tracking-tight tabular-nums font-['Plus_Jakarta_Sans']">
                {data.ordersFormatted}
              </span>
            </div>

            {/* Sub-stat */}
            <div className="flex items-center gap-2 text-[11px] text-slate-600 mt-1 mb-4 flex-wrap">
              {data.ordersGrowth > 0 ? (
                <span className="text-indigo-900 font-semibold flex items-center gap-0.5">
                  <ArrowUpRight className="w-3 h-3 text-[#6C47FF]" />
                  +{data.ordersGrowth}%
                </span>
              ) : (
                <span className="text-slate-400 font-semibold">-</span>
              )}
              <span className="text-slate-300">·</span>
              <span className="text-slate-600 font-medium">
                {data.avgOrderValue > 0 ? `Rata-rata Rp ${data.avgOrderValue.toLocaleString('id-ID')}` : 'Rata-rata: -'}
              </span>
            </div>
          </div>

          <div>
            {/* Bottom Light Inset */}
            <div className="w-full bg-slate-50 rounded-2xl p-3 border border-slate-100 flex flex-col justify-between h-20 text-xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Jam Puncak:</span>
                <span className="font-semibold text-[#6C47FF]">{data.peakHour}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/70">
                <span className="text-slate-500">Pesanan Jam Sibuk:</span>
                <span className="font-bold text-[#1C1635] tabular-nums">
                  {data.peakOrders} Transaksi
                </span>
              </div>
            </div>

            <div className="pt-2.5 mt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#6C47FF] font-semibold group-hover:text-[#5835E5]">
              <span>Lihat Detail</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
        </div>

        {/* KARTU 3: Beban Usaha & HPP */}
        <div
          onClick={() => onCardClick?.('expenses')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onCardClick?.('expenses')}
          className="bg-white rounded-[26px] p-5 shadow-xs border border-slate-200/80 hover:shadow-sm hover:border-[#6C47FF]/40 transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            {/* Header: Icon + Title */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-rose-50 flex items-center justify-center text-rose-500">
                  <ReceiptText className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-700">Total Pengeluaran</span>
              </div>
              <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full">
                HPP & Beban
              </span>
            </div>

            {/* Value */}
            <div className="flex items-baseline gap-2">
              <span className="text-2xl lg:text-[28px] font-bold text-[#1C1635] tracking-tight tabular-nums font-['Plus_Jakarta_Sans']">
                {data.expensesFormatted}
              </span>
            </div>

            {/* Sub-stat */}
            <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1 mb-4 flex-wrap">
              {data.budgetVariancePercent !== 0 ? (
                <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                  <ArrowDownRight className="w-3 h-3" />
                  {data.budgetVariancePercent}% vs Anggaran
                </span>
              ) : (
                <span className="text-slate-400 font-semibold">- vs Anggaran</span>
              )}
              <span className="text-slate-300">·</span>
              <span className="text-slate-400">Terkendali</span>
            </div>
          </div>

          <div>
            {/* Bottom Light Inset */}
            <div className="w-full bg-slate-50 rounded-2xl p-3 border border-slate-100 flex flex-col justify-between h-20 text-xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Batas Anggaran:</span>
                <span className="font-semibold text-rose-700 tabular-nums">
                  Rp {(data.budget / 1000000).toFixed(2).replace('.', ',')} Jt
                </span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-200/70">
                <span>HPP: {data.hppPercent}%</span>
                <span>Kemasan: {data.packagingPercent}%</span>
                <span>Ops: {data.operationalPercent}%</span>
              </div>
            </div>

            <div className="pt-2.5 mt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#6C47FF] font-semibold group-hover:text-[#5835E5]">
              <span>Lihat Detail</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
        </div>

        {/* KARTU 4: Laba Kotor Usaha */}
        <div
          onClick={() => onCardClick?.('profit')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onCardClick?.('profit')}
          className="bg-white rounded-[26px] p-5 shadow-xs border border-slate-200/80 hover:shadow-sm hover:border-[#6C47FF]/40 transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            {/* Header: Icon + Title */}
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

            {/* Value */}
            <div className="flex items-baseline gap-2">
              <span className="text-2xl lg:text-[28px] font-bold text-[#1C1635] tracking-tight tabular-nums font-['Plus_Jakarta_Sans']">
                {data.grossProfitFormatted}
              </span>
            </div>

            {/* Sub-stat */}
            <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1 mb-4 flex-wrap">
              <span className="text-slate-500 font-medium flex items-center gap-0.5">
                Target Minimal {data.targetMarginPercent}%
              </span>
            </div>
          </div>

          <div>
            {/* Bottom Light Inset */}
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

            <div className="pt-2.5 mt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#6C47FF] font-semibold group-hover:text-[#5835E5]">
              <span>Lihat Detail</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
