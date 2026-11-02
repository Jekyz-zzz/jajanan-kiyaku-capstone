import React, { useState } from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';

export interface BusinessInsightItem {
  id: string;
  category: string;
  title: string;
  note: string;
}

const BUSINESS_INSIGHTS: BusinessInsightItem[] = [
  {
    id: 'ins-1',
    category: 'Sistem Siap Digunakan',
    title: 'Sistem Jajanan Kiyaku siap mencatat transaksi operasional perdana.',
    note: 'Katalog 7 menu Kiyaku dan 4 gerai telah terkonfigurasi. Mulai catat pesanan melalui kasir POS.',
  },
  {
    id: 'ins-2',
    category: 'Pengaturan HPP & Harga',
    title: 'Atur harga jual dan resep HPP untuk memantau margin keuntungan.',
    note: 'Buka modul Produk & HPP untuk menentukan harga porsi dan takaran bahan baku secara akurat.',
  },
  {
    id: 'ins-3',
    category: 'Monitoring Multi-Gerai',
    title: 'Kelola 4 gerai usaha dari Warung Pusat hingga stand CFD.',
    note: 'Pantau omzet dan arus kas terpisah untuk Warung Pusat Rumah, CFD Kerkof, dan CFD Ibrahim Adjie.',
  },
];

export interface AiInsightsCardProps {
  onOpenAiAssistant: () => void;
}

export const AiInsightsCard: React.FC<AiInsightsCardProps> = ({ onOpenAiAssistant }) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  const currentItem = BUSINESS_INSIGHTS[currentIndex];

  return (
    <div className="h-full bg-white border border-slate-200/80 rounded-[30px] p-6 flex flex-col justify-between shadow-xs relative overflow-hidden group font-['Plus_Jakarta_Sans']">
      
      {/* Top row: Pill badge */}
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-50 border border-slate-200/70 text-slate-700 text-[11px] font-semibold">
          <span className="w-2 h-2 rounded-full bg-[#6C47FF]" />
          <span>Ringkasan Kinerja Usaha</span>
        </div>
        <span className="text-[10px] font-bold text-[#6C47FF] uppercase tracking-wider">
          {currentItem.category}
        </span>
      </div>

      {/* Center Motif: Iconic 8-petal curved geometric fan motif */}
      <div className="my-auto py-3 flex flex-col items-center text-center">
        <div className="relative w-36 h-22 mb-2 flex items-end justify-center">
          <svg viewBox="0 0 160 100" className="w-full h-full overflow-visible drop-shadow-sm">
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

        {/* Insight Prompt Title */}
        <h3 className="text-sm sm:text-[15px] font-bold text-[#1C1635] tracking-tight leading-snug px-1 min-h-[48px] flex items-center justify-center">
          {currentItem.title}
        </h3>

        <p className="text-[11px] text-slate-600 mt-1 line-clamp-2 px-1">
          {currentItem.note}
        </p>

        {/* Carousel Pagination Dots */}
        <div className="flex items-center justify-center gap-2 mt-3">
          {BUSINESS_INSIGHTS.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentIndex(idx)}
              className={`transition-all cursor-pointer ${
                idx === currentIndex
                  ? 'w-6 h-2 rounded-full bg-[#6C47FF]'
                  : 'w-2 h-2 rounded-full bg-slate-200 hover:bg-slate-300'
              }`}
              title={`Catatan Kinerja ${idx + 1}`}
            />
          ))}
        </div>
      </div>

      {/* Bottom Button */}
      <button
        onClick={onOpenAiAssistant}
        className="w-full py-3 px-4 rounded-2xl bg-[#6C47FF] hover:bg-[#5835E5] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-sm shadow-[#6C47FF]/20 transition-all cursor-pointer"
      >
        <Sparkles className="w-4 h-4 text-white" />
        <span>Konsultasi Asisten Usaha</span>
      </button>

    </div>
  );
};
