import React from 'react';
import { X, Utensils, CheckCircle2, DollarSign, Percent, Store, Smartphone } from 'lucide-react';
import { ProductItem } from '../../data/productHppData';

interface RecipeDetailModalProps {
  product: ProductItem | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenCalculator: (product: ProductItem) => void;
}

export const RecipeDetailModal: React.FC<RecipeDetailModalProps> = ({
  product,
  isOpen,
  onClose,
  onOpenCalculator,
}) => {
  if (!isOpen || !product) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1635]/65 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-xl rounded-[32px] p-6 sm:p-7 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto font-['Plus_Jakarta_Sans'] flex flex-col gap-4">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#EDE7F6] flex items-center justify-center text-[#3C21B7]">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-[#8B63DA] uppercase tracking-wider">
                {product.category}
              </span>
              <h2 className="text-base sm:text-lg font-bold text-[#1C1635] leading-tight">
                {product.name}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pricing Summary Cards */}
        <div className="grid grid-cols-3 gap-2.5 text-xs">
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] text-slate-400 block">Total HPP / Porsi</span>
            <span className="font-bold text-[#1C1635] text-sm tabular-nums">
              Rp {product.hpp.toLocaleString('id-ID')}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] text-slate-400 block">Harga Dine-In POS</span>
            <span className="font-bold text-[#3C21B7] text-sm tabular-nums">
              Rp {product.sellingPriceOffline.toLocaleString('id-ID')}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-[#FAF7FD] border border-purple-100">
            <span className="text-[10px] text-slate-400 block">Gross Margin</span>
            <span className="font-bold text-emerald-600 text-sm tabular-nums">
              {product.grossMargin.toFixed(1)}%
            </span>
          </div>
        </div>

        {/* Detailed Recipe Composition Table */}
        <div>
          <h4 className="text-xs font-bold text-slate-800 mb-2">
            Rincian Resep & Komposisi Gramatur
          </h4>
          <div className="rounded-2xl border border-slate-200/80 overflow-hidden text-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 font-semibold text-[10px] uppercase">
                <tr>
                  <th className="py-2 px-3">Bahan Baku</th>
                  <th className="py-2 px-3 text-right">Porsi</th>
                  <th className="py-2 px-3 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {product.recipe.map((ing, i) => (
                  <tr key={i} className="hover:bg-slate-50/50">
                    <td className="py-2.5 px-3 font-medium text-slate-800">
                      {ing.name}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                      {ing.quantity} {ing.unit}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-[#3C21B7]">
                      Rp {ing.subtotal.toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Packaging and Overhead */}
        <div className="p-3.5 rounded-2xl bg-[#FAF7FD] border border-purple-100 text-xs space-y-1.5">
          <div className="flex justify-between text-slate-600">
            <span>Biaya Kemasan & Stiker Segel:</span>
            <span className="font-bold text-slate-800 font-mono">Rp {product.packagingCost.toLocaleString('id-ID')}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Alokasi Gas, Listrik & Tenaga Dapur:</span>
            <span className="font-bold text-slate-800 font-mono">Rp {product.operationalCost.toLocaleString('id-ID')}</span>
          </div>
          <div className="pt-1.5 border-t border-purple-200 flex justify-between font-bold text-[#1C1635]">
            <span>Laba Kotor per Porsi (Dine-In):</span>
            <span className="text-emerald-600 font-mono">+Rp {(product.sellingPriceOffline - product.hpp).toLocaleString('id-ID')}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex items-center justify-end gap-2.5">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Tutup
          </button>
          <button
            onClick={() => {
              onClose();
              onOpenCalculator(product);
            }}
            className="px-5 py-2.5 rounded-xl bg-[#3C21B7] hover:bg-[#2F1796] text-white text-xs font-semibold shadow-md shadow-[#3C21B7]/25 transition-all cursor-pointer"
          >
            Buka di Kalkulator HPP
          </button>
        </div>

      </div>
    </div>
  );
};
