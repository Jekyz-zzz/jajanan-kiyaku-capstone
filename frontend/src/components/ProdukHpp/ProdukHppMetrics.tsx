import React from 'react';
import { Percent, Utensils, DollarSign, Sparkles, TrendingUp, ArrowUpRight, AlertTriangle, ShieldCheck } from 'lucide-react';

interface ProdukHppMetricsProps {
  onCardClick?: (metricId: string) => void;
}

export const ProdukHppMetrics: React.FC<ProdukHppMetricsProps> = ({ onCardClick }) => {
  return (
    <section aria-label="Metrik Produk dan HPP" className="w-full">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
        
        {/* CARD 1: Deep Indigo - Rata-rata Margin Menu */}
        <div 
          onClick={() => onCardClick?.('margin')}
          className="bg-[#1C1635] text-white rounded-[26px] p-5 shadow-lg shadow-[#1C1635]/20 hover:shadow-xl transition-all flex flex-col justify-between group cursor-pointer border border-white/10"
        >
          <div>
            {/* Header: Icon + Title */}
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-[#CB98ED]">
                <Percent className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-semibold text-slate-300">Rata-rata Margin Menu</span>
            </div>

            {/* Big Value */}
            <div className="flex items-baseline gap-2">
              <span className="text-2xl lg:text-[28px] font-bold text-white tracking-tight tabular-nums font-['Plus_Jakarta_Sans']">
                62.6%
              </span>
            </div>

            {/* Sub-stat comparison badge */}
            <div className="flex items-center gap-2 text-[11px] text-slate-300 mt-1 mb-4">
              <span className="text-emerald-400 font-semibold flex items-center gap-0.5">
                <ArrowUpRight className="w-3 h-3" />
                +4.2% vs target (min 60%)
              </span>
              <span className="text-slate-500">·</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#8B63DA]" />
              <span className="text-slate-400 font-mono text-[10px]">Sample Data</span>
            </div>
          </div>

          {/* Glowing Area Sparkline Inset */}
          <div className="w-full bg-white/5 rounded-2xl p-2.5 relative h-20 overflow-hidden flex flex-col justify-end border border-white/5">
            <svg viewBox="0 0 200 50" className="w-full h-full overflow-visible" preserveAspectRatio="none">
              <defs>
                <linearGradient id="indigoCardGlow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#CB98ED" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#CB98ED" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <path
                d="M0,40 Q30,35 60,30 T120,20 T160,15 T200,10 L200,50 L0,50 Z"
                fill="url(#indigoCardGlow)"
              />
              <path
                d="M0,40 Q30,35 60,30 T120,20 T160,15 T200,10"
                fill="none"
                stroke="#CB98ED"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx="200" cy="10" r="3" fill="#FFFFFF" stroke="#8B63DA" strokeWidth="2" />
            </svg>
            <div className="absolute right-3 top-2 text-[10px] font-bold text-emerald-400">
              Tren Sehat
            </div>
          </div>
        </div>

        {/* CARD 2: White/Lavender - Jumlah Menu Aktif & Status Breakdown */}
        <div 
          onClick={() => onCardClick?.('active_menu')}
          className="bg-white rounded-[26px] p-5 shadow-xs border border-white/80 hover:shadow-md transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            {/* Header: Icon + Title */}
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-6 h-6 rounded-full bg-[#EDE7F6] flex items-center justify-center text-[#3C21B7]">
                <Utensils className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-semibold text-slate-700">Jumlah Menu Aktif</span>
            </div>

            {/* Value */}
            <div className="flex items-baseline gap-2">
              <span className="text-2xl lg:text-[28px] font-bold text-[#1C1635] tracking-tight tabular-nums font-['Plus_Jakarta_Sans']">
                28 Menu
              </span>
            </div>

            {/* Status Breakdown Pills */}
            <div className="flex items-center gap-2 text-[10.5px] mt-1 mb-3">
              <span className="text-emerald-600 font-semibold">24 Siap Saji</span>
              <span className="text-slate-300">·</span>
              <span className="text-amber-600 font-semibold">3 Kritis</span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-400">1 PO</span>
            </div>
          </div>

          {/* Mini Category Distribution Bars */}
          <div className="w-full bg-[#FAF7FD] rounded-2xl p-2.5 border border-[#E9DCF8] flex flex-col justify-between h-20">
            <div className="flex items-center justify-between text-[10px] text-slate-500 font-medium">
              <span>Sebaran Kategori</span>
              <span className="text-[#3C21B7] font-semibold">4 Kategori</span>
            </div>
            {/* Multi-segment Progress Bar */}
            <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden flex my-auto">
              <div className="bg-[#3C21B7] h-full" style={{ width: '42%' }} title="Risoles & Pastel 42%" />
              <div className="bg-[#8B63DA] h-full" style={{ width: '32%' }} title="Dimsum 32%" />
              <div className="bg-[#CB98ED] h-full" style={{ width: '18%' }} title="Gorengan Crispy 18%" />
              <div className="bg-slate-300 h-full" style={{ width: '8%' }} title="Minuman 8%" />
            </div>
            <div className="flex items-center justify-between text-[9px] text-slate-400">
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-[#3C21B7]" />Risoles</span>
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-[#8B63DA]" />Dimsum</span>
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-[#CB98ED]" />Gorengan</span>
            </div>
          </div>
        </div>

        {/* CARD 3: White/Lavender - Rata-rata HPP per Porsi & Segmented Breakdown */}
        <div 
          onClick={() => onCardClick?.('average_hpp')}
          className="bg-white rounded-[26px] p-5 shadow-xs border border-white/80 hover:shadow-md transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            {/* Header: Icon + Title */}
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-700">
                <DollarSign className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-semibold text-slate-700">Rata-rata HPP / Porsi</span>
            </div>

            {/* Value */}
            <div className="flex items-baseline gap-2">
              <span className="text-2xl lg:text-[28px] font-bold text-[#1C1635] tracking-tight tabular-nums font-['Plus_Jakarta_Sans']">
                Rp 4.150
              </span>
            </div>

            {/* Sub-stat */}
            <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1 mb-3">
              <span className="text-emerald-600 font-semibold">-2.8% Efisiensi Dapur</span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-400">Terstandarisasi</span>
            </div>
          </div>

          {/* Segmented Cost Breakdown: Bahan Baku, Kemasan, Overhead */}
          <div className="w-full bg-[#1C1635] text-white rounded-2xl p-2.5 h-20 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-slate-400">Komposisi HPP Rata-rata</span>
              <span className="text-[#CB98ED] font-mono font-bold">100%</span>
            </div>
            {/* Visual segmented bar */}
            <div className="w-full flex items-center gap-1 my-1">
              <div className="h-2.5 rounded-l-full bg-[#8B63DA]" style={{ width: '68%' }} title="Bahan Baku 68%" />
              <div className="h-2.5 bg-[#CB98ED]" style={{ width: '18%' }} title="Kemasan 18%" />
              <div className="h-2.5 rounded-r-full bg-slate-600" style={{ width: '14%' }} title="Overhead/Gas 14%" />
            </div>
            <div className="flex items-center justify-between text-[9px] text-slate-400">
              <span className="text-white font-medium">Bahan 68%</span>
              <span className="text-[#CB98ED]">Kemasan 18%</span>
              <span className="text-slate-400">Gas/Listrik 14%</span>
            </div>
          </div>
        </div>

        {/* CARD 4: Violet Gradient - Menu Paling Menguntungkan */}
        <div 
          onClick={() => onCardClick?.('top_product')}
          className="bg-gradient-to-br from-[#8B63DA] via-[#7B53CD] to-[#3C21B7] text-white rounded-[26px] p-5 shadow-lg shadow-[#8B63DA]/25 hover:shadow-xl transition-all flex flex-col justify-between group cursor-pointer"
        >
          <div>
            {/* Header: Icon + Title */}
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-6 h-6 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center text-white">
                <Sparkles className="w-3.5 h-3.5 fill-white/80" />
              </div>
              <span className="text-xs font-semibold text-white/90">Menu Paling Untung</span>
            </div>

            {/* Value */}
            <div className="flex items-baseline gap-2">
              <span className="text-xl lg:text-[22px] font-bold text-white tracking-tight leading-snug font-['Plus_Jakarta_Sans'] line-clamp-1">
                Risoles Smoked Beef
              </span>
            </div>

            {/* Sub-stat */}
            <div className="flex items-center gap-2 text-[11px] text-white/85 mt-1 mb-3">
              <span className="font-bold text-white bg-white/20 px-2 py-0.5 rounded-md">
                Margin 66.3%
              </span>
              <span className="text-white/40">·</span>
              <span className="text-white/80">+Rp 6.300/pcs</span>
            </div>
          </div>

          {/* Frosted Inset with Sales & Profit Trend */}
          <div className="w-full bg-white/15 backdrop-blur-xs border border-white/20 rounded-2xl p-2.5 h-20 flex items-center justify-between">
            <div>
              <p className="text-[9px] text-white/70">Kontribusi Laba Bulanan</p>
              <p className="text-sm font-bold text-white tabular-nums">Rp 9.324.000</p>
              <p className="text-[9px] text-white/80">1.480 pcs terjual</p>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-white text-[#3C21B7] px-2 py-1 rounded-lg shadow-xs">
                <TrendingUp className="w-3 h-3" />
                Juara 1
              </span>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
};
