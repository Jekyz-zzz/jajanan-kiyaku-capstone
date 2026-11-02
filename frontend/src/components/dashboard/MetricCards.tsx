import React from 'react';
import { 
  ShoppingBag, 
  Receipt, 
  ReceiptText, 
  TrendingUp, 
  ArrowUpRight,
  ArrowDownRight,
  ChevronRight
} from 'lucide-react';
import { Period } from '../../types/dashboard';
import { PERIOD_METRICS, PeriodMetrics } from '../../data/mockData';

export interface MetricCardsProps {
  selectedPeriod?: Period;
  onCardClick?: (metricId: 'revenue' | 'orders' | 'expenses' | 'profit' | 'cash') => void;
}

export const MetricCards: React.FC<MetricCardsProps> = ({ 
  selectedPeriod = '1M',
  onCardClick 
}) => {
  const data: PeriodMetrics = PERIOD_METRICS[selectedPeriod] || PERIOD_METRICS['1M'];

  return (
    <section aria-label="Ringkasan Metrik Finansial dan Operasional Usaha" className="w-full">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
        
        {/* KARTU 1: Total Penjualan */}
        <div 
          onClick={() => onCardClick?.('revenue')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onCardClick?.('revenue')}
          className="bg-white rounded-[26px] p-5 shadow-xs border border-white/60 hover:shadow-md hover:border-[#8B63DA]/40 transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            {/* Header: Icon + Title */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-full bg-purple-50 flex items-center justify-center text-[#3C21B7]">
                  <ShoppingBag className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-semibold text-slate-700">Total Penjualan</span>
              </div>
              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                {selectedPeriod === '1W' ? '7 Hari' : selectedPeriod === '1M' ? 'Bulan Ini' : data.periodLabel.split(' ')[0]}
              </span>
            </div>

            {/* Value */}
            <div className="flex items-baseline gap-2">
              <span className="text-2xl lg:text-[26px] font-bold text-[#1C1635] tracking-tight tabular-nums font-['Plus_Jakarta_Sans']">
                {data.revenueFormatted}
              </span>
            </div>

            {/* Sub-stat */}
            <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1 mb-4 flex-wrap">
              <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                <ArrowUpRight className="w-3 h-3" />
                +{data.revenueGrowth}%
              </span>
              <span className="text-slate-400">vs periode lalu</span>
            </div>
          </div>

          <div>
            {/* Bottom Clean Informational Inset */}
            <div className="w-full bg-[#1C1635] rounded-2xl p-3 text-white flex flex-col justify-between h-20">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Cabang Terbesar:</span>
                <span className="font-semibold text-white">{data.topOutletName.split('(')[0].trim()}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-800">
                <span className="text-slate-400">Kontribusi Gerai:</span>
                <span className="font-bold text-[#CB98ED] tabular-nums">{data.topOutletRevenue}</span>
              </div>
            </div>

            <div className="pt-2.5 mt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#3C21B7] font-semibold group-hover:text-[#2a138f]">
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
          className="bg-gradient-to-b from-[#F3ECFC] to-[#E7DCF8] border border-[#DECDF6] rounded-[26px] p-5 shadow-xs hover:shadow-md hover:border-[#8B63DA]/60 transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            {/* Header: Icon + Title */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-full bg-[#E5D7F8] flex items-center justify-center text-[#3C21B7]">
                  <Receipt className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-semibold text-[#1C1635]">Jumlah Transaksi</span>
              </div>
              <span className="text-[10px] font-bold text-[#3C21B7] bg-white/70 px-2 py-0.5 rounded-full">
                5 Gerai
              </span>
            </div>

            {/* Value */}
            <div className="flex items-baseline gap-2">
              <span className="text-2xl lg:text-[26px] font-bold text-[#1C1635] tracking-tight tabular-nums font-['Plus_Jakarta_Sans']">
                {data.ordersFormatted}
              </span>
            </div>

            {/* Sub-stat */}
            <div className="flex items-center gap-2 text-[11px] text-slate-600 mt-1 mb-4 flex-wrap">
              <span className="text-indigo-900 font-semibold flex items-center gap-0.5">
                <ArrowUpRight className="w-3 h-3 text-[#3C21B7]" />
                +{data.ordersGrowth}%
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-700 font-medium">Rata-rata Rp {data.avgOrderValue.toLocaleString('id-ID')}</span>
            </div>
          </div>

          <div>
            {/* Bottom Clean Informational Inset */}
            <div className="w-full bg-white/60 backdrop-blur-xs rounded-2xl p-3 text-[#1C1635] flex flex-col justify-between h-20 border border-white/60">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-600">Jam Puncak:</span>
                <span className="font-semibold text-[#3C21B7]">{data.peakHour}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#DECDF6]/60">
                <span className="text-slate-600">Pesanan Jam Sibuk:</span>
                <span className="font-bold text-[#1C1635] tabular-nums">{data.peakOrders} Transaksi</span>
              </div>
            </div>

            <div className="pt-2.5 mt-2.5 border-t border-[#DECDF6] flex items-center justify-between text-[11px] text-[#3C21B7] font-semibold group-hover:text-[#2a138f]">
              <span>Lihat Detail</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
        </div>

        {/* KARTU 3: Total Pengeluaran */}
        <div 
          onClick={() => onCardClick?.('expenses')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onCardClick?.('expenses')}
          className="bg-white rounded-[26px] p-5 shadow-xs border border-white/60 hover:shadow-md hover:border-[#8B63DA]/40 transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            {/* Header: Icon + Title */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-700">
                  <ReceiptText className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-semibold text-slate-700">Total Pengeluaran</span>
              </div>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                Terkendali
              </span>
            </div>

            {/* Value */}
            <div className="flex items-baseline gap-2">
              <span className="text-2xl lg:text-[26px] font-bold text-[#1C1635] tracking-tight tabular-nums font-['Plus_Jakarta_Sans']">
                {data.expensesFormatted}
              </span>
            </div>

            {/* Sub-stat */}
            <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1 mb-4 flex-wrap">
              <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                <ArrowDownRight className="w-3 h-3" />
                {data.budgetVariancePercent}% vs Anggaran
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-400">HPP & Biaya</span>
            </div>
          </div>

          <div>
            {/* Bottom Clean Informational Inset */}
            <div className="w-full bg-[#1C1635] text-white rounded-2xl p-3 flex flex-col justify-between h-20">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Plafon Anggaran:</span>
                <span className="font-semibold text-[#CB98ED] tabular-nums">
                  Rp {(data.budget / 1000000).toFixed(2).replace('.', ',')} Jt
                </span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-300 pt-1 border-t border-slate-800">
                <span>HPP: {data.hppPercent}%</span>
                <span>Kemasan: {data.packagingPercent}%</span>
                <span>Ops: {data.operationalPercent}%</span>
              </div>
            </div>

            <div className="pt-2.5 mt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#3C21B7] font-semibold group-hover:text-[#2a138f]">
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
          className="bg-gradient-to-br from-[#8B63DA] via-[#7B53CD] to-[#5930BD] text-white rounded-[26px] p-5 shadow-lg shadow-[#8B63DA]/25 hover:shadow-xl transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            {/* Header: Icon + Title */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center text-white">
                  <TrendingUp className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-semibold text-white/95">Laba Kotor Usaha</span>
              </div>
              <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full text-white">
                Margin {data.grossMarginPercent}%
              </span>
            </div>

            {/* Value */}
            <div className="flex items-baseline gap-2">
              <span className="text-2xl lg:text-[26px] font-bold text-white tracking-tight tabular-nums font-['Plus_Jakarta_Sans']">
                {data.grossProfitFormatted}
              </span>
            </div>

            {/* Sub-stat */}
            <div className="flex items-center gap-2 text-[11px] text-white/90 mt-1 mb-4 flex-wrap">
              <span className="text-white font-semibold flex items-center gap-0.5">
                <ArrowUpRight className="w-3 h-3" />
                Target Minimal {data.targetMarginPercent}%
              </span>
            </div>
          </div>

          <div>
            {/* Bottom Clean Informational Inset */}
            <div className="w-full bg-white/10 backdrop-blur-xs rounded-2xl p-3 text-white flex flex-col justify-between h-20 border border-white/10">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-white/80">Realisasi Margin:</span>
                <span className="font-bold text-white tabular-nums">{data.grossMarginPercent}%</span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/15">
                <span className="text-white/80">Laba Bersih:</span>
                <span className="font-bold text-white tabular-nums">
                  Rp {(data.netProfit / 1000000).toFixed(2).replace('.', ',')} Jt ({data.netMarginPercent}%)
                </span>
              </div>
            </div>

            <div className="pt-2.5 mt-2.5 border-t border-white/15 flex items-center justify-between text-[11px] text-white font-semibold group-hover:text-white/90">
              <span>Lihat Detail</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
        </div>

      </div>
    </section>
  );
};
