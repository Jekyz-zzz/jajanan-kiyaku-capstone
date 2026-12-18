import React, { useState } from 'react';
import { Eye, Edit2, Trash2, UtensilsCrossed, Power } from 'lucide-react';
import { ProductItem } from '../../data/productHppData';
import { formatProductDisplayName } from '../../utils/priceCalculator';

interface ProductCardProps {
  product: ProductItem;
  onOpenDetail: (product: ProductItem) => void;
  onOpenEdit: (product: ProductItem) => void;
  onOpenDelete: (product: ProductItem) => void;
  onToggleActive?: (product: ProductItem) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onOpenDetail,
  onOpenEdit,
  onOpenDelete,
  onToggleActive,
}) => {
  const [imgError, setImgError] = useState(false);
  const isProductActive = product.isActive !== false;

  const isToppingProduct = product.productKind === 'topping';
  const activeToppingsCount = product.toppings ? product.toppings.filter((t) => t.isActive).length : 0;

  const grossProfit = product.sellingPriceOffline - product.hpp;
  const marginPct = product.sellingPriceOffline > 0
    ? ((grossProfit / product.sellingPriceOffline) * 100).toFixed(1)
    : '0';
  const isHealthyMargin = parseFloat(marginPct) >= 50;

  return (
    <div
      className={`bg-white rounded-[26px] p-4 sm:p-5 shadow-xs border border-white/80 hover:shadow-md hover:border-[#6C47FF]/30 transition-all flex flex-col justify-between group font-['Plus_Jakarta_Sans'] ${
        !isProductActive ? 'opacity-80 bg-slate-50/90' : ''
      }`}
    >

      <div>
        {/* Product Image Container with consistent aspect ratio */}
        <div className="relative w-full aspect-[4/3] rounded-[20px] overflow-hidden bg-slate-100 mb-3.5">
          {!imgError && product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              onError={() => setImgError(true)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            /* Neutral Placeholder State */
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200/80 text-slate-400 p-3 text-center">
              <div className="w-10 h-10 rounded-2xl bg-white/80 flex items-center justify-center text-slate-400 shadow-xs mb-1.5">
                <UtensilsCrossed className="w-5 h-5 text-[#6C47FF]/70" />
              </div>
              <span className="text-[11px] font-semibold text-slate-500">
                {product.name}
              </span>
            </div>
          )}

          {/* Top-Left: Category badge */}
          <div className="absolute top-2.5 left-2.5 z-10">
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/95 text-[#6C47FF] backdrop-blur-md shadow-xs border border-white/60 uppercase tracking-wider">
              {product.category}
            </span>
          </div>

          {/* Top-Right: Status Badge */}
          <div className="absolute top-2.5 right-2.5 z-10">
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold shadow-xs backdrop-blur-md ${
                !isProductActive
                  ? 'bg-slate-600/90 text-white'
                  : product.status === 'Tersedia'
                    ? 'bg-emerald-500/90 text-white'
                    : product.status === 'Stok Kritis'
                      ? 'bg-amber-500/90 text-white'
                      : 'bg-[#6C47FF]/90 text-white'
              }`}
            >
              {!isProductActive ? 'Nonaktif' : product.status}
            </span>
          </div>
        </div>

        {/* Product Title */}
        <div className="mb-2.5">
          <h3
            onClick={() => onOpenDetail(product)}
            className="text-sm sm:text-base font-bold text-[#1C1635] line-clamp-1 group-hover:text-[#6C47FF] transition-colors leading-snug cursor-pointer"
            title={formatProductDisplayName(product)}
          >
            {formatProductDisplayName(product)}
          </h3>
        </div>

        {/* Financial Visibility Box */}
        {isToppingProduct ? (
          /* Card for Topping-based product */
          <div className="bg-[#ECEAF8]/40 border border-[#6C47FF]/15 rounded-2xl p-3 mb-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-500 font-medium">Harga Jual:</span>
              <span className="font-bold text-[#6C47FF] text-xs">
                Sesuai Topping
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-500 font-medium">HPP Dasar:</span>
              <span className="font-semibold text-slate-700 text-xs">
                Rp {product.hpp.toLocaleString('id-ID')}
              </span>
            </div>

            <div className="pt-1.5 border-t border-[#6C47FF]/10 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-700">Varian:</span>
              <span className="text-[10px] font-bold text-[#6C47FF] bg-white px-2 py-0.5 rounded-full border border-[#6C47FF]/20">
                {activeToppingsCount} Topping Aktif
              </span>
            </div>
          </div>
        ) : (
          /* Card for Fixed Composition product */
          <div className="bg-[#ECEAF8]/40 border border-[#6C47FF]/15 rounded-2xl p-3 mb-3 text-xs space-y-1.5">
            {/* Harga Jual */}
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-500 font-medium">Harga Jual </span>
              <span className="font-bold text-[#1C1635] text-sm">
                Rp {product.sellingPriceOffline.toLocaleString('id-ID')}
              </span>
            </div>

            {/* HPP per Unit */}
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-500 font-medium">HPP per {product.salesUnit || 'Unit'}:</span>
              <span className="font-semibold text-slate-700 text-xs">
                Rp {product.hpp.toLocaleString('id-ID')}
              </span>
            </div>

            {/* Laba Kotor & Margin % */}
            <div className="pt-1.5 border-t border-[#6C47FF]/10 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-700">Laba Kotor:</span>
              {product.sellingPriceOffline > 0 && product.hpp > 0 ? (
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-emerald-700 text-xs">
                    +Rp {grossProfit.toLocaleString('id-ID')}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${isHealthyMargin
                      ? 'text-emerald-700 bg-emerald-100/70'
                      : 'text-amber-700 bg-amber-100/70'
                      }`}
                    title={isHealthyMargin ? 'Margin di atas 50%' : 'Margin di bawah target 50%'}
                  >
                    {marginPct}%
                  </span>
                </div>
              ) : (
                <span className="text-slate-400 text-xs italic font-medium">Belum diset</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Action Buttons: Rincian HPP, Edit, Delete */}
      <div className="flex items-center gap-1.5 pt-1">
        <button
          onClick={() => onOpenDetail(product)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white hover:bg-[#ECEAF8] active:scale-98 border border-[#6C47FF]/20 text-[#6C47FF] text-xs font-semibold shadow-xs transition-all cursor-pointer"
          title="Lihat rincian kalkulasi HPP dan resep"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Rincian HPP</span>
        </button>

        <button
          onClick={() => onOpenEdit(product)}
          className="p-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
          title="Edit produk & harga"
        >
          <Edit2 className="w-3.5 h-3.5" />
        </button>

        {onToggleActive && (
          <button
            type="button"
            onClick={() => onToggleActive(product)}
            className={`p-2 rounded-xl border border-transparent transition-colors cursor-pointer ${
              isProductActive
                ? 'text-slate-400 hover:text-amber-600 hover:bg-amber-50 hover:border-amber-100'
                : 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border-emerald-100'
            }`}
            title={isProductActive ? 'Nonaktifkan produk' : 'Aktifkan kembali produk'}
          >
            <Power className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          onClick={() => onOpenDelete(product)}
          className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-100 transition-colors cursor-pointer"
          title="Hapus produk"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

    </div>
  );
};
