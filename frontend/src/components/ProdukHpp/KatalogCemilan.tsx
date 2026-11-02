import React, { useState } from 'react';
import { 
  Search, 
  Filter, 
  UtensilsCrossed, 
  Eye, 
  Edit3, 
  Check, 
  Percent, 
  ArrowUpRight, 
  ShoppingBag,
  Plus
} from 'lucide-react';
import { ProductItem } from '../../data/productHppData';

interface KatalogCemilanProps {
  products: ProductItem[];
  onOpenRecipeDetail: (product: ProductItem) => void;
  onQuickEditPrice: (product: ProductItem) => void;
  onOpenAddModal: () => void;
}

export const KatalogCemilan: React.FC<KatalogCemilanProps> = ({
  products,
  onOpenRecipeDetail,
  onQuickEditPrice,
  onOpenAddModal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');

  const categories = ['Semua', 'Risoles & Pastel', 'Dimsum', 'Gorengan Crispy', 'Minuman & Dessert'];

  const filteredProducts = products.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'Semua' || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="w-full flex flex-col gap-5">
      
      {/* Search Bar & Category Filter Pills */}
      <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white/70 backdrop-blur-md p-3 sm:p-4 rounded-[26px] border border-white/80 shadow-xs">
        
        {/* Pill-shaped Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari camilan, risoles, dimsum, atau resep..."
            className="w-full pl-10 pr-4 py-2 rounded-2xl bg-white border border-slate-200/80 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8B63DA] transition-all"
          />
        </div>

        {/* Category Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 text-xs">
          {categories.map((cat) => {
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-full font-medium transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#1C1635] text-white shadow-xs font-semibold'
                    : 'bg-white hover:bg-[#FAF7FD] text-slate-600 border border-slate-200/70 hover:text-[#3C21B7]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

      </div>

      {/* Product Cards Grid - Soft curved white/lavender cards with 24px radii */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredProducts.map((product) => {
          const isCriticalMargin = product.grossMargin < 40;
          const isHealthyMargin = product.grossMargin >= 60;

          return (
            <div
              key={product.id}
              className="bg-white rounded-[24px] p-4 sm:p-5 shadow-xs border border-white/80 hover:shadow-md transition-all flex flex-col justify-between group relative overflow-hidden"
            >
              {/* Top Image & Status Badge */}
              <div className="relative w-full h-44 rounded-[20px] overflow-hidden bg-[#FAF7FD] mb-4">
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  onError={(e) => {
                    // Fallback to stylized SVG pattern if image fails
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
                
                {/* Fallback pattern */}
                <div className="absolute inset-0 bg-gradient-to-tr from-[#3C21B7]/15 to-[#8B63DA]/10 flex flex-col items-center justify-center p-4 text-center pointer-events-none">
                  <UtensilsCrossed className="w-8 h-8 text-[#8B63DA]/60 mb-1" />
                  <span className="text-xs font-bold text-[#1C1635]">{product.name}</span>
                </div>

                {/* Stock Status Badge */}
                <div className="absolute top-3 left-3 z-10">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold shadow-xs backdrop-blur-md ${
                      product.status === 'Tersedia'
                        ? 'bg-emerald-500/90 text-white'
                        : product.status === 'Stok Kritis'
                        ? 'bg-amber-500/90 text-white'
                        : 'bg-purple-600/90 text-white'
                    }`}
                  >
                    {product.status}
                  </span>
                </div>

                {/* Margin Percentage Badge */}
                <div className="absolute top-3 right-3 z-10">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold shadow-xs backdrop-blur-md ${
                      isCriticalMargin
                        ? 'bg-rose-600/95 text-white animate-pulse'
                        : isHealthyMargin
                        ? 'bg-[#1C1635]/90 text-[#CB98ED]'
                        : 'bg-[#3C21B7]/90 text-white'
                    }`}
                  >
                    Margin {product.grossMargin.toFixed(1)}%
                  </span>
                </div>
              </div>

              {/* Title & Category */}
              <div className="mb-3">
                <span className="text-[10px] font-semibold text-[#8B63DA] uppercase tracking-wider">
                  {product.category}
                </span>
                <h4 className="text-sm sm:text-base font-bold text-[#1C1635] leading-snug line-clamp-1 mt-0.5">
                  {product.name}
                </h4>
              </div>

              {/* Financial Box: Selling Price & Calculated HPP */}
              <div className="bg-[#FAF7FD] border border-[#DECDF6] rounded-2xl p-3 mb-4 space-y-2 text-xs">
                
                {/* Offline & Online Selling Prices */}
                <div className="flex items-center justify-between pb-2 border-b border-purple-100">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Harga Dine-In (POS)</span>
                    <span className="font-bold text-[#1C1635] tabular-nums text-sm">
                      Rp {product.sellingPriceOffline.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-500 block">Online (GoFood/Grab)</span>
                    <span className="font-bold text-[#8B63DA] tabular-nums text-sm">
                      Rp {product.sellingPriceOnline.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>

                {/* HPP & Gross Profit breakdown */}
                <div className="flex items-center justify-between pt-0.5 text-[11px]">
                  <div>
                    <span className="text-slate-400">Total HPP: </span>
                    <span className="font-bold text-slate-700 font-mono tabular-nums">
                      Rp {product.hpp.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400">Laba Bersih: </span>
                    <span className="font-bold text-emerald-600 font-mono tabular-nums">
                      +Rp {(product.sellingPriceOffline - product.hpp).toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>

              </div>

              {/* Action Buttons: Rincian Resep & Quick-edit Price */}
              <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                <button
                  onClick={() => onOpenRecipeDetail(product)}
                  className="flex-1 py-2 px-3 rounded-xl bg-[#EDE7F6] hover:bg-[#E2D5F7] text-[#3C21B7] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Rincian Resep</span>
                </button>

                <button
                  onClick={() => onQuickEditPrice(product)}
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-[#1C1635] flex items-center justify-center transition-colors cursor-pointer"
                  title="Ubah Harga Jual Cepat"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>

            </div>
          );
        })}
      </div>

    </div>
  );
};
