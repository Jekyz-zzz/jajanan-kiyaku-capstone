import React from 'react';
import { Sparkles, TrendingUp, AlertCircle, ArrowUpRight, Check, Zap } from 'lucide-react';

interface AiPricingAdvisorCardProps {
  onApplyRecommendation: (productName: string, newPrice: number) => void;
}

export const AiPricingAdvisorCard: React.FC<AiPricingAdvisorCardProps> = ({
  onApplyRecommendation,
}) => {
  return (
    <div className="w-full bg-gradient-to-br from-[#8B63DA] via-[#7B53CD] to-[#3C21B7] text-white rounded-[26px] p-5 sm:p-6 shadow-lg shadow-[#8B63DA]/20 border border-white/20 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
      {/* Decorative background element */}
      <div className="absolute right-0 top-0 w-64 h-64 bg-white/5 rounded-full blur-3xl pointer-events-none" />

      {/* Left content */}
      <div className="flex items-start gap-3.5 relative z-10">
        <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white shrink-0 shadow-xs">
          <Sparkles className="w-5 h-5 text-[#CB98ED]" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#CB98ED]">
              AI Pricing Advisor · Pantauan Pasar
            </span>
            <span className="bg-white/20 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full">
              Live Analisis
            </span>
          </div>
          <h3 className="text-sm sm:text-base font-bold text-white mt-1 leading-snug">
            Kenaikan Minyak Sawit (+4.5%) Terkompensasi Efisiensi Daging Smoked Beef
          </h3>
          <p className="text-white/80 text-xs mt-1 max-w-2xl leading-relaxed">
            AI mendeteksi fluktuasi bahan baku minggu ini. Menu <strong>Risoles Mayo Melt</strong> masih menghasilkan margin optimal <strong>66.3%</strong>. Untuk <strong>Pastel Ayam Jumbo</strong>, AI menyarankan penyesuaian harga jual ke <strong>Rp 12.500</strong> guna memulihkan margin dari 38.2% ke <strong>45.6%</strong>.
          </p>
        </div>
      </div>

      {/* Right Action */}
      <div className="flex items-center gap-2.5 shrink-0 self-end md:self-auto relative z-10">
        <button
          onClick={() => onApplyRecommendation('Pastel Ayam Jumbo Spesial', 12500)}
          className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF7FD] text-[#3C21B7] text-xs font-bold flex items-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer whitespace-nowrap"
        >
          <Zap className="w-3.5 h-3.5 text-[#8B63DA]" />
          <span>Terapkan Harga Rp 12.500</span>
        </button>
      </div>
    </div>
  );
};
