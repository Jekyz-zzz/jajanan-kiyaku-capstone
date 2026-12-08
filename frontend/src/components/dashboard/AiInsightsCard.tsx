import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';

const QUICK_PROMPTS = [
  {
    shortLabel: 'Penjualan hari ini?',
    prompt: 'Bagaimana penjualan hari ini?',
  },
  {
    shortLabel: 'Produk terlaris?',
    prompt: 'Produk apa yang paling banyak terjual?',
  },
  {
    shortLabel: 'Pengeluaran bulan ini?',
    prompt: 'Bagaimana pengeluaran bulan ini?',
  },
  {
    shortLabel: 'Outlet tertinggi?',
    prompt: 'Outlet mana yang memiliki penjualan tertinggi?',
  },
] as const;

export interface AiInsightsCardProps {
  onOpenAiAssistant: (initialPrompt?: string) => void;
}

export const AiInsightsCard: React.FC<AiInsightsCardProps> = ({
  onOpenAiAssistant,
}) => {
  const [activeDot, setActiveDot] = useState(0);

  return (
    <div className="h-full bg-white border border-slate-200/80 rounded-[26px] p-4 sm:p-5 xl:p-6 flex flex-col justify-between shadow-xs relative overflow-hidden font-jakarta">
      {/* Top row: Status Pill */}
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-50 border border-slate-200/70 text-slate-700 text-[11px] font-semibold">
          <span className="w-2 h-2 rounded-full bg-[#6C47FF]" />
          <span>Asisten Usaha</span>
        </div>
      </div>

      {/* Center: Layered Fan Illustration, Title, Description, Dots & Quick Prompts */}
      <div className="my-auto py-3 flex flex-col items-center text-center">
        <div className="relative w-36 h-22 mb-2 flex items-end justify-center">
          <svg
            viewBox="0 0 160 100"
            className="w-full h-full overflow-visible drop-shadow-sm"
            aria-hidden="true"
          >
            <path
              d="M80,95 C60,95 25,80 20,60 C15,40 35,35 48,50 C58,62 72,82 80,95 Z"
              fill="#261A4D"
            />
            <path
              d="M80,95 C65,90 38,62 42,42 C46,26 62,28 68,45 C73,60 76,80 80,95 Z"
              fill="#301F5E"
            />
            <path
              d="M80,95 C72,85 58,50 68,30 C76,15 92,20 92,38 C92,54 86,78 80,95 Z"
              fill="#3C21B7"
            />
            <path
              d="M80,95 C78,85 80,45 88,25 C95,10 110,16 108,34 C106,50 92,76 80,95 Z"
              fill="#522EB8"
            />
            <path
              d="M80,95 C88,85 105,52 118,36 C128,24 140,35 132,48 C122,64 96,82 80,95 Z"
              fill="#6A3CC7"
            />
            <path
              d="M80,95 C92,88 122,72 135,58 C145,46 154,60 144,72 C130,86 98,92 80,95 Z"
              fill="#8B63DA"
            />
            <circle cx="80" cy="95" r="7" fill="#1C1635" />
            <circle cx="80" cy="95" r="3" fill="#CB98ED" />
          </svg>
        </div>

        {/* Main Title */}
        <h3 className="text-sm sm:text-[15px] font-bold text-[#1C1635] tracking-tight leading-snug px-1">
          Ada yang ingin kamu ketahui tentang Kiyaku?
        </h3>

        {/* Brief Description */}
        <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed px-1">
          Tanyakan seputar aktivitas operasional usaha atau cek rekomendasi HPP menu.
        </p>

        {/* Visual Accent Dots */}
        <div className="flex items-center justify-center gap-2 mt-3" aria-hidden="true">
          {[0, 1, 2].map((idx) => (
            <button
              key={idx}
              type="button"
              tabIndex={-1}
              onClick={() => setActiveDot(idx)}
              className={`transition-all cursor-pointer ${
                idx === activeDot
                  ? 'w-6 h-2 rounded-full bg-[#6C47FF]'
                  : 'w-2 h-2 rounded-full bg-slate-200 hover:bg-slate-300'
              }`}
            />
          ))}
        </div>

        {/* Compact Quick Prompts */}
        <div className="w-full flex flex-wrap items-center justify-center gap-1.5 mt-3.5">
          {QUICK_PROMPTS.map((item) => (
            <button
              key={item.prompt}
              type="button"
              onClick={() => onOpenAiAssistant(item.prompt)}
              title={item.prompt}
              className="px-2.5 py-1 rounded-full bg-slate-50 hover:bg-[#ECEAF8] border border-slate-200/80 hover:border-[#6C47FF]/35 text-[11px] font-medium text-slate-700 hover:text-[#3C21B7] transition-colors cursor-pointer"
            >
              {item.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom Primary CTA Button */}
      <button
        type="button"
        onClick={() => onOpenAiAssistant()}
        className="w-full min-h-[44px] py-3 px-4 rounded-2xl bg-[#6C47FF] hover:bg-[#5835E5] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-sm shadow-[#6C47FF]/20 transition-all cursor-pointer"
      >
        <Sparkles className="w-4 h-4 text-white shrink-0" />
        <span>Konsultasi Asisten Usaha</span>
      </button>
    </div>
  );
};
