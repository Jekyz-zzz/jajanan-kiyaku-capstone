import React from 'react';
import { AlertTriangle, ArrowRight, X } from 'lucide-react';

interface LowMarginAlertProps {
  onOpenCalculatorForProduct: (productName: string) => void;
  onDismiss?: () => void;
}

export const LowMarginAlert: React.FC<LowMarginAlertProps> = ({
  onOpenCalculatorForProduct,
  onDismiss,
}) => {
  return (
    <div className="w-full bg-gradient-to-r from-amber-50 via-rose-50 to-purple-50 border border-amber-200/80 rounded-[22px] p-3.5 sm:p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs animate-in fade-in duration-200">
      <div className="flex items-start sm:items-center gap-3">
        <div className="w-9 h-9 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-700 shrink-0">
          <AlertTriangle className="w-4 h-4 text-amber-600" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#1C1635]">Peringatan Margin Kritis (&lt; 40%)</span>
            <span className="bg-rose-100 text-rose-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-rose-200">
              1 Menu Terdampak
            </span>
          </div>
          <p className="text-slate-600 text-[11.5px] mt-0.5 leading-relaxed">
            Menu <strong className="text-rose-900 font-bold">Pastel Ayam Jumbo Spesial</strong> memiliki margin <span className="font-bold text-rose-600">38.2%</span> (HPP Rp 6.800 / Jual Rp 11.000) karena lonjakan harga telur & keju. Disarankan sesuaikan harga jual ke Rp 12.500 atau optimasi porsi resep.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
        <button
          onClick={() => onOpenCalculatorForProduct('Pastel Ayam Jumbo Spesial')}
          className="px-3.5 py-1.5 rounded-xl bg-[#1C1635] hover:bg-[#2F1F54] text-white font-semibold text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Kalkulasi Ulang</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="w-7 h-7 rounded-lg hover:bg-slate-200/60 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
            title="Tutup Notifikasi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
