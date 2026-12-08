import React, { useMemo, useState } from 'react';
import { X, Utensils, Edit3, Plus, Minus, Calculator } from 'lucide-react';
import { ProductItem } from '../../data/productHppData';
import {
  calculatePriceRecommendation,
  TARGET_MARGIN_PRESETS,
} from '../../utils/priceCalculator';

interface ProductDetailModalProps {
  product: ProductItem | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (product: ProductItem) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  isOpen,
  onClose,
  onEdit,
}) => {
  // State for simulated order in topping products & margin simulator in fixed products
  const [selectedToppingsCount, setSelectedToppingsCount] = useState<{ [id: string]: number }>({});
  const [simTargetMarginStr, setSimTargetMarginStr] = useState('50');
  const [simOnlineCommStr, setSimOnlineCommStr] = useState('20');

  const safeYieldQty =
    product && product.yieldQuantity !== undefined && product.yieldQuantity > 0
      ? product.yieldQuantity
      : 1;
  const safeYieldUnit =
    (product?.yieldUnit || '').trim() || product?.salesUnit || 'pcs';

  const batchIngredientsCost = product
    ? (product.batchIngredientsCost ?? Math.round((product.ingredientsCost || 0) * safeYieldQty))
    : 0;
  const batchPackagingCost = product
    ? (product.batchPackagingCost ?? Math.round((product.packagingCost || 0) * safeYieldQty))
    : 0;
  const batchOperationalCost = product
    ? (product.batchOperationalCost ?? Math.round((product.operationalCost || 0) * safeYieldQty))
    : 0;
  const totalBatchCost = product
    ? (product.totalBatchCost ?? (batchIngredientsCost + batchPackagingCost + batchOperationalCost))
    : 0;

  const marginRec = useMemo(() => {
    const hppVal = product?.hpp || 0;
    const targetMarginPct = parseFloat(simTargetMarginStr) || 0;
    const onlineCommissionPct = parseFloat(simOnlineCommStr) || 0;
    return calculatePriceRecommendation({
      hpp: hppVal,
      targetMarginPct,
      onlineCommissionPct,
      roundingStep: 500,
      yieldQuantity: safeYieldQty,
      totalBatchCost,
    });
  }, [product?.hpp, simTargetMarginStr, simOnlineCommStr, safeYieldQty, totalBatchCost]);

  if (!isOpen || !product) return null;

  const isTopping = product.productKind === 'topping';

  const handleToppingQtyChange = (toppingId: string, delta: number) => {
    setSelectedToppingsCount((prev) => {
      const current = prev[toppingId] || 0;
      const next = Math.max(0, current + delta);
      return { ...prev, [toppingId]: next };
    });
  };

  // Fixed calculations
  const grossProfitFixed = product.sellingPriceOffline - product.hpp;
  const batchGrossProfitFixed = product.sellingPriceOffline * safeYieldQty - totalBatchCost;
  const marginPctFixed = product.sellingPriceOffline > 0
    ? ((grossProfitFixed / product.sellingPriceOffline) * 100).toFixed(1)
    : '0';

  // Cost percentages
  const ingredientsPct = product.hpp > 0 ? Math.round((product.ingredientsCost / product.hpp) * 100) : 0;
  const packagingPct = product.hpp > 0 ? Math.round((product.packagingCost / product.hpp) * 100) : 0;
  const operationalPct = product.hpp > 0 ? Math.round((product.operationalCost / product.hpp) * 100) : 0;

  // Simulator calculations for topping product
  const simBaseHpp = product.hpp; // HPP dasar = bumbu + packaging + operasional

  let simToppingsPrice = 0;
  let simToppingsHpp = 0;

  if (isTopping && product.toppings) {
    product.toppings.forEach((top) => {
      const qty = selectedToppingsCount[top.id] || 0;
      if (qty > 0) {
        simToppingsPrice += top.sellingPrice * qty;
        simToppingsHpp += top.hpp * qty;
      }
    });
  }

  // Total harga jual pesanan = total harga jual topping sesuai kuantitas yang dipilih
  const simTotalPrice = simToppingsPrice;
  // Total HPP pesanan = HPP dasar pesanan + total HPP seluruh topping yang dipilih sesuai kuantitas
  const simTotalHpp = simBaseHpp + simToppingsHpp;
  // Laba kotor pesanan = total harga jual pesanan − total HPP pesanan
  const simGrossProfit = simTotalPrice - simTotalHpp;
  const simMarginPct = simTotalPrice > 0 ? ((simGrossProfit / simTotalPrice) * 100).toFixed(1) : '0';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-white w-full max-w-2xl rounded-[24px] sm:rounded-[28px] shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col overflow-hidden text-[#1C1635]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {product.imageUrl ? (
              <div className="w-12 h-12 rounded-2xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/60 shadow-xs">
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              </div>
            ) : (
              <div className="w-11 h-11 rounded-2xl bg-[#ECEAF8] flex items-center justify-center text-[#6C47FF] shrink-0">
                <Utensils className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[#6C47FF] uppercase tracking-wider">
                  {product.category}
                </span>
                <span className="text-slate-300">·</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                    product.isActive === false
                      ? 'bg-slate-100 text-slate-600 border border-slate-200'
                      : product.status === 'Tersedia'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                        : product.status === 'Stok Kritis'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200/60'
                          : 'bg-purple-50 text-purple-700 border border-purple-200/60'
                  }`}
                >
                  {product.isActive === false ? 'Nonaktif' : product.status}
                </span>
                <span className="text-slate-300">·</span>
                <span className="text-[10px] font-bold text-[#6C47FF] bg-[#ECEAF8]/60 px-2 py-0.5 rounded-full border border-[#6C47FF]/15">
                  {isTopping ? 'Produk Pilihan Topping' : 'Produk Komposisi Tetap'}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-[#1C1635] leading-snug tracking-tight mt-0.5 truncate">
                {product.name}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail produk"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-[#1C1635] transition-colors cursor-pointer shrink-0"
            title="Tutup Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 flex flex-col gap-4">

        {/* Dynamic Body depending on productKind */}
        {!isTopping ? (
          /* ============================================================== */
          /* VIEW A: PRODUK DENGAN KOMPOSISI TETAP                          */
          /* ============================================================== */
          <>
            {/* 1. Ringkasan Utama: Harga Jual, HPP, dan Laba */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3.5 rounded-2xl bg-[#FAF7FD] border border-[#DECDF6]/60">
                <span className="text-[11px] text-slate-500 block font-medium">Harga Jual</span>
                <span className="text-lg font-extrabold text-[#1C1635] mt-0.5 block tabular-nums">
                  Rp {product.sellingPriceOffline.toLocaleString('id-ID')}
                </span>
                <span className="text-[10.5px] text-slate-400 mt-0.5 block tabular-nums">
                  Online: Rp {product.sellingPriceOnline.toLocaleString('id-ID')}
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#F6F4FF] border border-[#6C47FF]/20">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] text-[#3C21B7] font-semibold">
                    HPP per {safeYieldUnit}
                  </span>
                  <span className="text-[10px] font-bold text-[#3C21B7] bg-white px-2 py-0.5 rounded-full border border-[#6C47FF]/15">
                    {safeYieldQty} {safeYieldUnit}/batch
                  </span>
                </div>
                <span className="text-lg font-extrabold text-[#3C21B7] mt-0.5 block tabular-nums">
                  Rp {product.hpp.toLocaleString('id-ID')}
                </span>
                <span className="text-[10.5px] text-slate-500 mt-0.5 block tabular-nums">
                  Batch: Rp {totalBatchCost.toLocaleString('id-ID')}
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/70">
                <span className="text-[11px] text-emerald-800 block font-medium">Laba Kotor</span>
                {product.sellingPriceOffline > 0 && product.hpp > 0 ? (
                  <>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <span className="text-lg font-extrabold text-emerald-700 tabular-nums">
                        Rp {grossProfitFixed.toLocaleString('id-ID')}
                      </span>
                      <span className="text-xs font-bold text-emerald-600">
                        ({marginPctFixed}%)
                      </span>
                    </div>
                    <span className="text-[10.5px] text-emerald-700/90 mt-0.5 block tabular-nums">
                      Per Batch: Rp {batchGrossProfitFixed.toLocaleString('id-ID')}
                    </span>
                  </>
                ) : (
                  <span className="text-sm font-semibold text-slate-400 italic mt-1 block">
                    Belum diatur
                  </span>
                )}
              </div>
            </div>

            {/* 2. Rincian Biaya Batch */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-700">
                  Biaya Produksi ({safeYieldQty} {safeYieldUnit})
                </span>
                <span className="text-xs font-extrabold text-[#1C1635] tabular-nums">
                  Total: Rp {totalBatchCost.toLocaleString('id-ID')}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Bahan</span>
                    <span>{ingredientsPct}%</span>
                  </div>
                  <div className="font-bold text-slate-800 mt-0.5 tabular-nums">
                    Rp {batchIngredientsCost.toLocaleString('id-ID')}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Kemasan</span>
                    <span>{packagingPct}%</span>
                  </div>
                  <div className="font-bold text-slate-800 mt-0.5 tabular-nums">
                    Rp {batchPackagingCost.toLocaleString('id-ID')}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Operasional</span>
                    <span>{operationalPct}%</span>
                  </div>
                  <div className="font-bold text-slate-800 mt-0.5 tabular-nums">
                    Rp {batchOperationalCost.toLocaleString('id-ID')}
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Tabel Rincian Resep / Bahan Baku per Batch */}
            {product.recipe && product.recipe.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-slate-700">
                    Komposisi Bahan ({product.recipe.length})
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200/80 overflow-x-auto text-xs">
                  <table className="w-full text-left min-w-[440px]">
                    <thead className="bg-slate-50 text-slate-500 font-semibold text-[10px] uppercase border-b border-slate-200/70">
                      <tr>
                        <th className="py-2 px-3">Bahan</th>
                        <th className="py-2 px-3 text-right">Jumlah</th>
                        <th className="py-2 px-3 text-right">Harga Acuan</th>
                        <th className="py-2 px-3 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {product.recipe.map((ing, i) => {
                        const baseLabel = ing.baseUnit || ing.unit;
                        return (
                          <tr key={i} className="hover:bg-slate-50/50">
                            <td className="py-2 px-3 font-semibold text-slate-800">
                              {ing.name}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-600 tabular-nums">
                              {ing.quantity} {ing.unit}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-500 tabular-nums">
                              Rp {ing.costPerUnit.toLocaleString('id-ID', { maximumFractionDigits: 4 })}/{baseLabel}
                            </td>
                            <td className="py-2 px-3 text-right font-bold text-slate-800 tabular-nums">
                              Rp {ing.subtotal.toLocaleString('id-ID')}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="bg-slate-50/80 border-t border-slate-200/70 font-bold text-[#1C1635]">
                      <tr>
                        <td colSpan={3} className="py-2 px-3 text-right text-[11px] text-slate-600">
                          Total Bahan Baku
                        </td>
                        <td className="py-2 px-3 text-right tabular-nums">
                          Rp {batchIngredientsCost.toLocaleString('id-ID')}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            {/* 4. Simulasi Target Margin */}
            <div className="p-3.5 rounded-2xl bg-[#F8F6FF] border border-[#6C47FF]/20 space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <Calculator className="w-3.5 h-3.5 text-[#6C47FF]" />
                <span className="font-bold text-[#1C1635]">Simulasi Target Margin</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                    Target Margin (%)
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <input
                      type="number"
                      min="1"
                      max="99"
                      value={simTargetMarginStr}
                      onChange={(e) => setSimTargetMarginStr(e.target.value)}
                      className="w-16 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#1C1635]"
                    />
                    {TARGET_MARGIN_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setSimTargetMarginStr(String(preset))}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                          simTargetMarginStr === String(preset)
                            ? 'bg-[#6C47FF] text-white border-[#6C47FF]'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {preset}%
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                    Komisi Online (%)
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <input
                      type="number"
                      min="0"
                      max="99"
                      value={simOnlineCommStr}
                      onChange={(e) => setSimOnlineCommStr(e.target.value)}
                      className="w-16 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#1C1635]"
                    />
                    {[0, 15, 20, 25].map((comm) => (
                      <button
                        key={comm}
                        type="button"
                        onClick={() => setSimOnlineCommStr(String(comm))}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                          simOnlineCommStr === String(comm)
                            ? 'bg-[#3C21B7] text-white border-[#3C21B7]'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {comm}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {marginRec.isValid ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="bg-white rounded-xl p-3 border border-slate-200/80 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-600 text-[11px]">Rekomendasi Offline</span>
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        {marginRec.actualOfflineMarginPct}%
                      </span>
                    </div>
                    <div className="text-sm font-extrabold text-[#1C1635] tabular-nums">
                      Rp {marginRec.recommendedOfflinePrice.toLocaleString('id-ID')} / {safeYieldUnit}
                    </div>
                    <div className="text-[10.5px] text-slate-500 tabular-nums">
                      Laba/unit: <strong className="text-emerald-700">Rp {marginRec.offlineProfit.toLocaleString('id-ID')}</strong> · Laba 1 Batch: <strong className="text-emerald-700">Rp {marginRec.estimatedBatchProfitOffline.toLocaleString('id-ID')}</strong>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-3 border border-slate-200/80 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-600 text-[11px]">Rekomendasi Online</span>
                      <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                        {marginRec.actualOnlineNetMarginPct}% bersih
                      </span>
                    </div>
                    <div className="text-sm font-extrabold text-[#3C21B7] tabular-nums">
                      Rp {marginRec.recommendedOnlinePrice.toLocaleString('id-ID')} / {safeYieldUnit}
                    </div>
                    <div className="text-[10.5px] text-slate-500 tabular-nums">
                      Laba/unit: <strong className="text-[#3C21B7]">Rp {marginRec.onlineNetProfit.toLocaleString('id-ID')}</strong> · Laba 1 Batch: <strong className="text-[#3C21B7]">Rp {marginRec.estimatedBatchNetProfitOnline.toLocaleString('id-ID')}</strong>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-[11px] text-amber-700 bg-amber-50 rounded-xl p-2.5 border border-amber-200">
                  {marginRec.error}
                </div>
              )}
            </div>
          </>
        ) : (
          /* ============================================================== */
          /* VIEW B: PRODUK DENGAN PILIHAN TOPPING (SEBLAK PRASMANAN DLL)   */
          /* ============================================================== */
          <>
            {/* 1. Finansial Komponen Dasar */}
            <div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-3.5 rounded-2xl bg-[#FAF7FD] border border-[#DECDF6]/60">
                  <span className="text-[11px] text-slate-500 block font-medium">Harga Jual Menu</span>
                  <span className="text-sm sm:text-base font-bold text-[#3C21B7] mt-0.5 block">
                    Mengikuti Topping
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[11px] text-slate-500 block font-medium">HPP Dasar Pesanan</span>
                  <span className="text-lg font-bold text-slate-800 mt-0.5 block">
                    Rp {product.hpp.toLocaleString('id-ID')}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-200/70">
                  <span className="text-[11px] text-[#3C21B7] block font-medium">Laba Kotor Pesanan</span>
                  <span className="text-xs font-bold text-[#1C1635] mt-1 block leading-snug">
                    Total Harga Topping − Total HPP
                  </span>
                </div>
              </div>
            </div>

            {/* 2. Rincian Komponen Biaya Dasar (Bumbu, Packaging, Operasional) */}
            <div className="p-3.5 rounded-2xl border border-slate-200/70 bg-slate-50/50">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
                Rincian HPP Dasar per Pesanan
              </span>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10.5px]">Bumbu Kuah Dasar</span>
                  <span className="font-bold text-slate-800 text-sm mt-0.5 block">
                    Rp {product.ingredientsCost.toLocaleString('id-ID')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10.5px]">Packaging</span>
                  <span className="font-bold text-slate-800 text-sm mt-0.5 block">
                    Rp {product.packagingCost.toLocaleString('id-ID')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10.5px]">Operasional Dapur</span>
                  <span className="font-bold text-slate-800 text-sm mt-0.5 block">
                    Rp {product.operationalCost.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            </div>

            {/* 3. Tabel Pilihan Topping Aktif */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Daftar Pilihan Topping ({product.toppings?.length || 0})
                </span>
              </div>

                  <div className="rounded-xl border border-slate-200/80 overflow-hidden text-xs">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 text-slate-500 font-semibold text-[10px] uppercase border-b border-slate-200/70">
                        <tr>
                          <th className="py-2.5 px-3">Nama Topping</th>
                          <th className="py-2.5 px-2">Bahan & Takaran</th>
                          <th className="py-2.5 px-2.5 text-right">HPP</th>
                          <th className="py-2.5 px-2.5 text-right">Harga Jual</th>
                          <th className="py-2.5 px-3 text-right">Laba / Topping</th>
                          <th className="py-2.5 px-2 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {product.toppings && product.toppings.length > 0 ? (
                          product.toppings.map((top) => {
                            const topProfit = top.sellingPrice - top.hpp;
                            const topMargin = top.sellingPrice > 0 ? ((topProfit / top.sellingPrice) * 100).toFixed(0) : '0';

                            return (
                              <tr key={top.id} className="hover:bg-slate-50/50">
                                <td className="py-2.5 px-3">
                                  <div className="font-semibold text-slate-800">{top.name}</div>
                                  <div className="text-[10px] text-slate-400">Satuan: {top.unit}</div>
                                </td>
                                <td className="py-2.5 px-2 text-slate-600">
                                  {top.ingredientName ? (
                                    <div>
                                      <span className="font-medium text-slate-700">{top.ingredientName}</span>
                                      <span className="block text-[10px] text-slate-400">
                                        Takaran: {top.quantity} {top.ingredientUnit}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-slate-400 text-[11px]">Bahan Terdaftar</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-2.5 text-right font-medium text-slate-700">
                                  Rp {top.hpp.toLocaleString('id-ID')}
                                </td>
                                <td className="py-2.5 px-2.5 text-right font-bold text-[#1C1635]">
                                  Rp {top.sellingPrice.toLocaleString('id-ID')}
                                </td>
                                <td className="py-2.5 px-3 text-right font-semibold text-emerald-700">
                                  +Rp {topProfit.toLocaleString('id-ID')} ({topMargin}%)
                                </td>
                                <td className="py-2.5 px-2 text-center">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${top.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'
                                    }`}>
                                    {top.isActive ? 'Aktif' : 'Nonaktif'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={6} className="py-4 text-center text-slate-400">
                              Belum ada topping yang terdaftar.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 4. Interactive Order Simulator */}
                {product.toppings && product.toppings.length > 0 && (
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-[#FAF7FD] to-purple-50/40 border border-[#DECDF6] text-xs">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-[#3C21B7] text-white flex items-center justify-center">
                          <Calculator className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </div>

                    {/* Topping pickers */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3.5">
                      {product.toppings.filter((t) => t.isActive).map((top) => {
                        const count = selectedToppingsCount[top.id] || 0;

                        return (
                          <div
                            key={top.id}
                            className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${count > 0
                              ? 'bg-white border-[#8B63DA] shadow-xs'
                              : 'bg-white/60 border-slate-200/80 hover:bg-white'
                              }`}
                          >
                            <div>
                              <div className="font-semibold text-slate-800 text-[11.5px]">{top.name}</div>
                              <div className="text-[10px] text-slate-400">
                                Harga: Rp {top.sellingPrice.toLocaleString('id-ID')} · HPP: Rp {top.hpp.toLocaleString('id-ID')}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleToppingQtyChange(top.id, -1)}
                                disabled={count === 0}
                                className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center text-slate-700 transition-colors"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-6 text-center font-bold text-slate-800 text-xs">
                                {count}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleToppingQtyChange(top.id, 1)}
                                className="w-6 h-6 rounded-lg bg-[#8B63DA] hover:bg-[#7A52CE] text-white flex items-center justify-center transition-colors"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Simulator Result Box */}
                    <div className="p-3 bg-white rounded-xl border border-[#DECDF6] shadow-xs grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium">Total Harga Jual</span>
                        <span className="text-sm sm:text-base font-bold text-[#1C1635] mt-0.5 block">
                          Rp {simTotalPrice.toLocaleString('id-ID')}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium">Total HPP Pesanan</span>
                        <span className="text-sm sm:text-base font-bold text-slate-700 mt-0.5 block">
                          Rp {simTotalHpp.toLocaleString('id-ID')}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-emerald-800 block font-medium">Laba Kotor Pesanan</span>
                        <span className="text-sm sm:text-base font-bold text-emerald-700 mt-0.5 block">
                          +Rp {simGrossProfit.toLocaleString('id-ID')}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-emerald-800 block font-medium">Margin Kotor</span>
                        <span className="text-sm sm:text-base font-bold text-emerald-700 mt-0.5 block">
                          {simMarginPct}%
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </>
        )}

        </div>

              {/* Footer Actions */}
              <div className="px-4 py-3.5 sm:px-6 sm:py-4 bg-slate-50/70 border-t border-slate-100 flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(product);
                  }}
                  className="min-h-[40px] flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Produk & Biaya</span>
                </button>
              </div>
            </div>
          </div>
        );
};

