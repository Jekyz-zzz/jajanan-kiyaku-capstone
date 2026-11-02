import React, { useState } from 'react';
import { X, Utensils, Edit3, Sparkles, Plus, Minus, Calculator } from 'lucide-react';
import { ProductItem } from '../../data/productHppData';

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
  if (!isOpen || !product) return null;

  const isTopping = product.productKind === 'topping';

  // State for simulated order in topping products
  const [selectedToppingsCount, setSelectedToppingsCount] = useState<{ [id: string]: number }>({});

  const handleToppingQtyChange = (toppingId: string, delta: number) => {
    setSelectedToppingsCount((prev) => {
      const current = prev[toppingId] || 0;
      const next = Math.max(0, current + delta);
      return { ...prev, [toppingId]: next };
    });
  };

  // Fixed calculations
  const grossProfitFixed = product.sellingPriceOffline - product.hpp;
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl rounded-[28px] p-5 sm:p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto font-['Plus_Jakarta_Sans'] flex flex-col gap-4 text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-3.5 border-b border-slate-100">
          <div className="flex items-center gap-3.5">
            {product.imageUrl ? (
              <div className="w-12 sm:w-14 h-12 sm:h-14 rounded-2xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/60 shadow-xs">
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
              <div className="w-12 h-12 rounded-2xl bg-[#EDE7F6] flex items-center justify-center text-[#3C21B7] shrink-0">
                <Utensils className="w-5 h-5" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-[#8B63DA] uppercase tracking-wider">
                  {product.category}
                </span>
                <span className="text-slate-300">·</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${product.status === 'Tersedia'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                    : product.status === 'Stok Kritis'
                      ? 'bg-amber-50 text-amber-700 border border-amber-200/60'
                      : 'bg-purple-50 text-purple-700 border border-purple-200/60'
                    }`}
                >
                  {product.status}
                </span>
                <span className="text-slate-300">·</span>
                <span className="text-[10px] font-bold text-[#3C21B7] bg-[#FAF7FD] px-2 py-0.5 rounded-full border border-[#DECDF6]">
                  {isTopping ? 'Produk Pilihan Topping' : 'Produk Komposisi Tetap'}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-[#1C1635] leading-snug mt-0.5">
                {product.name}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer shrink-0"
            title="Tutup Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dynamic Body depending on productKind */}
        {!isTopping ? (
          /* ============================================================== */
          /* VIEW A: PRODUK DENGAN KOMPOSISI TETAP                          */
          /* ============================================================== */
          <>
            {/* 1. Ringkasan Finansial per Unit */}
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                Ringkasan Keuangan per {product.salesUnit || 'Porsi'} (Dine-in / POS)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-3.5 rounded-2xl bg-[#FAF7FD] border border-[#DECDF6]/60">
                  <span className="text-[11px] text-slate-500 block font-medium">Harga Jual (Offline)</span>
                  <span className="text-lg font-bold text-[#1C1635] mt-0.5 block">
                    Rp {product.sellingPriceOffline.toLocaleString('id-ID')}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Online: Rp {product.sellingPriceOnline.toLocaleString('id-ID')}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[11px] text-slate-500 block font-medium">Total HPP per Unit</span>
                  <span className="text-lg font-bold text-slate-800 mt-0.5 block">
                    Rp {product.hpp.toLocaleString('id-ID')}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Biaya bahan, kemasan & operasional
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/70">
                  <span className="text-[11px] text-emerald-800 block font-medium">Laba Kotor per Unit</span>
                  {product.sellingPriceOffline > 0 && product.hpp > 0 ? (
                    <>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className="text-lg font-bold text-emerald-700">
                          Rp {grossProfitFixed.toLocaleString('id-ID')}
                        </span>
                        <span className="text-xs font-semibold text-emerald-600">
                          ({marginPctFixed}%)
                        </span>
                      </div>
                      <span className="text-[10px] text-emerald-700/80 mt-1 block">
                        {parseFloat(marginPctFixed) >= 50 ? 'Margin sehat di atas target 50%' : 'Margin di bawah 50%, perlu evaluasi'}
                      </span>
                    </>
                  ) : (
                    <div className="mt-1">
                      <span className="text-sm font-semibold text-slate-500 italic block">
                        Belum diset
                      </span>
                      <span className="text-[10px] text-slate-400 mt-0.5 block">
                        Harga jual atau HPP belum ditentukan
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Rumus & Penjelasan Perhitungan */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-slate-600">
                <span className="font-semibold text-slate-800">Rumus Laba Kotor: </span>
                <span>Harga Jual (Rp {product.sellingPriceOffline.toLocaleString('id-ID')}) − Total HPP (Rp {product.hpp.toLocaleString('id-ID')})</span>
              </div>
              <div className="font-bold text-emerald-700 shrink-0">
                = Rp {grossProfitFixed.toLocaleString('id-ID')} / {product.salesUnit || 'unit'}
              </div>
            </div>

            {/* 3. Rincian Komponen Biaya HPP */}
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                Rincian Komponen Pembentuk HPP (Rp {product.hpp.toLocaleString('id-ID')})
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-xl border border-slate-200/70 bg-white">
                  <div className="flex items-center justify-between text-slate-500 mb-1">
                    <span className="font-medium">1. Bahan Baku</span>
                    <span className="text-[10px] font-semibold">{ingredientsPct}%</span>
                  </div>
                  <div className="text-base font-bold text-slate-800">
                    Rp {product.ingredientsCost.toLocaleString('id-ID')}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">Adonan, isian, & bumbu dapur</p>
                </div>

                <div className="p-3 rounded-xl border border-slate-200/70 bg-white">
                  <div className="flex items-center justify-between text-slate-500 mb-1">
                    <span className="font-medium">2. Kemasan</span>
                    <span className="text-[10px] font-semibold">{packagingPct}%</span>
                  </div>
                  <div className="text-base font-bold text-slate-800">
                    Rp {product.packagingCost.toLocaleString('id-ID')}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">Box makanan, mika, & segel</p>
                </div>

                <div className="p-3 rounded-xl border border-slate-200/70 bg-white">
                  <div className="flex items-center justify-between text-slate-500 mb-1">
                    <span className="font-medium">3. Operasional Dapur</span>
                    <span className="text-[10px] font-semibold">{operationalPct}%</span>
                  </div>
                  <div className="text-base font-bold text-slate-800">
                    Rp {product.operationalCost.toLocaleString('id-ID')}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">Gas, listrik, & tenaga langsung</p>
                </div>
              </div>
            </div>

            {/* 4. Tabel Rincian Resep / Bahan Baku */}
            {product.recipe && product.recipe.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Daftar Bahan Baku & Gramatur Resep
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium">
                    {product.recipe.length} bahan terdaftar
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200/80 overflow-hidden text-xs">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-slate-500 font-semibold text-[10px] uppercase border-b border-slate-200/70">
                      <tr>
                        <th className="py-2 px-3">Nama Bahan</th>
                        <th className="py-2 px-3 text-right">Takaran per Porsi</th>
                        <th className="py-2 px-3 text-right">Biaya Satuan</th>
                        <th className="py-2 px-3 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {product.recipe.map((ing, i) => (
                        <tr key={i} className="hover:bg-slate-50/50">
                          <td className="py-2 px-3 font-medium text-slate-800">
                            {ing.name}
                          </td>
                          <td className="py-2 px-3 text-right text-slate-600">
                            {ing.quantity} {ing.unit}
                          </td>
                          <td className="py-2 px-3 text-right text-slate-500">
                            Rp {ing.costPerUnit.toLocaleString('id-ID')}/{ing.unit}
                          </td>
                          <td className="py-2 px-3 text-right font-bold text-slate-800">
                            Rp {ing.subtotal.toLocaleString('id-ID')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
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
                      <span className="text-[10px] text-slate-400 mt-1 block">
                        Harga pesanan = total harga topping yang dipilih pelanggan
                      </span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[11px] text-slate-500 block font-medium">HPP Dasar Pesanan</span>
                      <span className="text-lg font-bold text-slate-800 mt-0.5 block">
                        Rp {product.hpp.toLocaleString('id-ID')}
                      </span>
                      <span className="text-[10px] text-slate-400 mt-1 block">
                        Total Bumbu + Packaging + Operasional
                      </span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-200/70">
                      <span className="text-[11px] text-[#3C21B7] block font-medium">Rumus Laba Kotor Pesanan</span>
                      <span className="text-xs font-bold text-[#1C1635] mt-1 block leading-snug">
                        Total Harga Topping − Total HPP
                      </span>
                      <span className="text-[10px] text-slate-500 mt-1 block">
                        Total HPP = HPP Dasar + Total HPP Topping
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Rincian Komponen Biaya Dasar (Bumbu, Packaging, Operasional) */}
                <div className="p-3.5 rounded-2xl border border-slate-200/70 bg-slate-50/50">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
                    Rincian HPP Dasar per Pesanan (Bumbu + Packaging + Operasional)
                  </span>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10.5px]">2. Bumbu Kuah Dasar</span>
                      <span className="font-bold text-slate-800 text-sm mt-0.5 block">
                        Rp {product.ingredientsCost.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10.5px]">3. Packaging per Pesanan</span>
                      <span className="font-bold text-slate-800 text-sm mt-0.5 block">
                        Rp {product.packagingCost.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10.5px]">4. Operasional Dapur</span>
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
                      1. Daftar Pilihan Topping ({product.toppings?.length || 0} Terdaftar)
                    </span>
                    <span className="text-[10.5px] text-slate-400">
                      HPP dihitung otomatis dari takaran bahan baku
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

              {/* Footer Actions */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(product);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3C21B7] hover:bg-[#3119A3] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Produk & Biaya</span>
                </button>
              </div>
            </div>
          </div>
        );
};

