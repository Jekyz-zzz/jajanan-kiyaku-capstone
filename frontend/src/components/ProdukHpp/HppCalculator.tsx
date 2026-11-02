import React, { useState, useEffect } from 'react';
import { 
  Calculator, 
  Plus, 
  Trash2, 
  Save, 
  Check, 
  Store, 
  Smartphone, 
  ArrowRight, 
  RotateCcw,
  Sliders,
  DollarSign,
  AlertCircle
} from 'lucide-react';
import { ProductItem, RecipeIngredient, MASTER_INGREDIENTS } from '../../data/productHppData';

interface HppCalculatorProps {
  products: ProductItem[];
  selectedProduct?: ProductItem;
  onApplyPriceToPos: (productId: string, offlinePrice: number, onlinePrice: number, newHpp: number) => void;
  onSaveDraft: (recipeData: any) => void;
}

export const HppCalculator: React.FC<HppCalculatorProps> = ({
  products,
  selectedProduct,
  onApplyPriceToPos,
  onSaveDraft,
}) => {
  const [activeProductId, setActiveProductId] = useState<string>(selectedProduct?.id || products[0].id);

  // Current recipe ingredients in form
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);
  const [packagingCost, setPackagingCost] = useState<number>(650);
  const [utilityCost, setUtilityCost] = useState<number>(400); // Gas, electricity, labor
  const [targetMargin, setTargetMargin] = useState<number>(60); // 20% to 80%
  const [platformCommission, setPlatformCommission] = useState<number>(20); // 0% to 30%
  const [portionYield, setPortionYield] = useState<number>(1); // e.g. 1 portion or batch of 10
  const [isSuccessToast, setIsSuccessToast] = useState<string | null>(null);

  // Load selected product's recipe
  useEffect(() => {
    const prod = products.find((p) => p.id === activeProductId);
    if (prod) {
      setIngredients([...prod.recipe]);
      setPackagingCost(prod.packagingCost);
      setUtilityCost(prod.operationalCost);
      setTargetMargin(Math.round(prod.grossMargin) || 60);
    }
  }, [activeProductId, products]);

  // Handle adding an ingredient row
  const handleAddIngredient = () => {
    const defaultIng = MASTER_INGREDIENTS[0];
    const newRow: RecipeIngredient = {
      ingredientId: defaultIng.id,
      name: defaultIng.name,
      quantity: 0.05,
      unit: defaultIng.unit,
      costPerUnit: defaultIng.unitPrice,
      subtotal: Math.round(0.05 * defaultIng.unitPrice),
    };
    setIngredients([...ingredients, newRow]);
  };

  // Handle ingredient field changes
  const handleIngredientChange = (index: number, field: string, value: any) => {
    const updated = [...ingredients];
    if (field === 'ingredientId') {
      const found = MASTER_INGREDIENTS.find((m) => m.id === value);
      if (found) {
        updated[index].ingredientId = found.id;
        updated[index].name = found.name;
        updated[index].unit = found.unit;
        updated[index].costPerUnit = found.unitPrice;
        updated[index].subtotal = Math.round(updated[index].quantity * found.unitPrice);
      }
    } else if (field === 'quantity') {
      const qty = parseFloat(value) || 0;
      updated[index].quantity = qty;
      updated[index].subtotal = Math.round(qty * updated[index].costPerUnit);
    } else if (field === 'costPerUnit') {
      const cost = parseFloat(value) || 0;
      updated[index].costPerUnit = cost;
      updated[index].subtotal = Math.round(updated[index].quantity * cost);
    }
    setIngredients(updated);
  };

  // Remove ingredient row
  const handleRemoveIngredient = (index: number) => {
    setIngredients(ingredients.filter((_, i) => i !== index));
  };

  // Calculations
  const rawIngredientsTotal = ingredients.reduce((sum, ing) => sum + ing.subtotal, 0);
  const totalHppPerPortion = Math.round((rawIngredientsTotal + packagingCost + utilityCost) / portionYield);

  // Formula: Selling Price = HPP / (1 - Target Margin)
  const rawSuggestedOffline = totalHppPerPortion / (1 - targetMargin / 100);
  const suggestedOfflinePrice = Math.max(Math.round(rawSuggestedOffline / 500) * 500, totalHppPerPortion + 500);

  // Online platform price: compensating for platform commission %
  // Online = Suggested Offline / (1 - commission %)
  const rawSuggestedOnline = suggestedOfflinePrice / (1 - platformCommission / 100);
  const suggestedOnlinePrice = Math.round(rawSuggestedOnline / 500) * 500;

  // Real profit simulations
  const profitOffline = suggestedOfflinePrice - totalHppPerPortion;
  const netOnlineReceive = suggestedOnlinePrice * (1 - platformCommission / 100);
  const profitOnline = Math.round(netOnlineReceive - totalHppPerPortion);
  const realMarginOffline = ((profitOffline / suggestedOfflinePrice) * 100).toFixed(1);
  const realMarginOnline = ((profitOnline / netOnlineReceive) * 100).toFixed(1);

  const handleApply = () => {
    onApplyPriceToPos(activeProductId, suggestedOfflinePrice, suggestedOnlinePrice, totalHppPerPortion);
    setIsSuccessToast('Harga HPP dan Rekomendasi Jual berhasil disinkronkan ke Kasir POS!');
    setTimeout(() => setIsSuccessToast(null), 3000);
  };

  const handleSave = () => {
    onSaveDraft({
      productId: activeProductId,
      ingredients,
      packagingCost,
      utilityCost,
      targetMargin,
      totalHppPerPortion,
      suggestedOfflinePrice,
    });
    setIsSuccessToast('Draf kalkulasi HPP resep berhasil disimpan ke sistem cloud!');
    setTimeout(() => setIsSuccessToast(null), 3000);
  };

  return (
    <div className="w-full flex flex-col gap-4">
      {/* Product Selection Bar */}
      <div className="w-full bg-white/70 backdrop-blur-md p-3 sm:p-4 rounded-[24px] border border-white/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#EDE7F6] flex items-center justify-center text-[#3C21B7]">
            <Calculator className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-[#1C1635]">
              Simulasi & Kalkulator HPP Resep
            </h3>
            <p className="text-[10px] text-slate-500">
              Pilih menu camilan untuk memuat komposisi bahan baku atau buat kalkulasi baru
            </p>
          </div>
        </div>

        {/* Product Dropdown Selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 font-medium whitespace-nowrap">Menu:</span>
          <select
            value={activeProductId}
            onChange={(e) => setActiveProductId(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#8B63DA]"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (HPP Rp {p.hpp.toLocaleString('id-ID')})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Asymmetrical 60:40 Layout */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        
        {/* LEFT PANEL: 60% Interactive Recipe Form */}
        <div className="lg:col-span-7 bg-white rounded-[26px] p-5 sm:p-6 shadow-xs border border-white/80 flex flex-col gap-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h4 className="text-sm font-bold text-[#1C1635]">
                Komposisi Resep & Bahan Baku
              </h4>
              <p className="text-[11px] text-slate-400">
                Harga per satuan bahan otomatis tersinkron dengan master data supplier
              </p>
            </div>
            <button
              onClick={handleAddIngredient}
              className="px-3 py-1.5 rounded-xl bg-[#EDE7F6] hover:bg-[#E2D5F7] text-[#3C21B7] text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Bahan</span>
            </button>
          </div>

          {/* Dynamic Ingredient Rows Table */}
          <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {ingredients.map((ing, idx) => (
              <div
                key={idx}
                className="p-3 rounded-2xl bg-[#FAF7FD] border border-[#DECDF6]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
              >
                {/* Ingredient Selector */}
                <div className="flex-1">
                  <select
                    value={ing.ingredientId}
                    onChange={(e) => handleIngredientChange(idx, 'ingredientId', e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none"
                  >
                    {MASTER_INGREDIENTS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.unit} @ Rp {m.unitPrice.toLocaleString('id-ID')})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quantity & Unit */}
                <div className="flex items-center gap-1.5 w-36">
                  <input
                    type="number"
                    step="0.001"
                    value={ing.quantity}
                    onChange={(e) => handleIngredientChange(idx, 'quantity', e.target.value)}
                    className="w-20 bg-white border border-slate-200 rounded-xl px-2 py-1.5 text-xs font-bold text-[#1C1635] text-right"
                  />
                  <span className="text-[11px] text-slate-500 font-mono w-12">{ing.unit}</span>
                </div>

                {/* Subtotal */}
                <div className="w-28 text-right">
                  <span className="text-[10px] text-slate-400 block sm:hidden">Subtotal:</span>
                  <span className="font-bold text-[#3C21B7] tabular-nums">
                    Rp {ing.subtotal.toLocaleString('id-ID')}
                  </span>
                </div>

                {/* Delete button */}
                <button
                  onClick={() => handleRemoveIngredient(idx)}
                  className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  title="Hapus Bahan"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Additional Direct Costs (Packaging & Gas/Electricity) */}
          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                Biaya Kemasan & Stiker (Rp/porsi)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-slate-400 font-bold">Rp</span>
                <input
                  type="number"
                  value={packagingCost}
                  onChange={(e) => setPackagingCost(Number(e.target.value) || 0)}
                  className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl font-bold text-slate-800"
                />
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                Gas, Listrik & Tenaga Langsung (Rp/porsi)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-slate-400 font-bold">Rp</span>
                <input
                  type="number"
                  value={utilityCost}
                  onChange={(e) => setUtilityCost(Number(e.target.value) || 0)}
                  className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl font-bold text-slate-800"
                />
              </div>
            </div>
          </div>

          {/* Subtotals Footer */}
          <div className="p-3 rounded-2xl bg-[#FAF7FD] border border-purple-100 flex items-center justify-between text-xs">
            <span className="text-slate-600 font-medium">Subtotal Biaya Bahan Mentah:</span>
            <span className="font-bold text-[#1C1635] tabular-nums font-mono text-sm">
              Rp {rawIngredientsTotal.toLocaleString('id-ID')}
            </span>
          </div>

        </div>

        {/* RIGHT PANEL: 40% Dark Indigo Live Simulator */}
        <div className="lg:col-span-5 bg-[#1C1635] text-white rounded-[28px] p-6 shadow-xl shadow-[#1C1635]/25 border border-white/10 flex flex-col justify-between gap-5">
          
          <div>
            {/* Top Simulator Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <span className="text-xs font-bold text-[#CB98ED] uppercase tracking-wider flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" />
                Live Margin Simulator
              </span>
              <span className="bg-white/10 text-emerald-400 text-[10px] font-bold px-2 py-0.5 rounded-full">
                Real-Time
              </span>
            </div>

            {/* Total HPP Display */}
            <div className="my-4">
              <span className="text-xs text-slate-400 block mb-1">Total HPP per Porsi</span>
              <div className="text-3xl font-extrabold text-white tracking-tight tabular-nums font-['Plus_Jakarta_Sans']">
                Rp {totalHppPerPortion.toLocaleString('id-ID')}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                (Bahan: Rp {rawIngredientsTotal.toLocaleString('id-ID')} + Kemasan & Gas Rp {(packagingCost + utilityCost).toLocaleString('id-ID')})
              </p>
            </div>

            {/* Interactive Target Margin Slider (20% to 80%) */}
            <div className="space-y-2 py-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold">Target Margin Kotor:</span>
                <span className="text-base font-bold text-[#CB98ED] tabular-nums font-mono">
                  {targetMargin}%
                </span>
              </div>
              <input
                type="range"
                min="20"
                max="80"
                step="1"
                value={targetMargin}
                onChange={(e) => setTargetMargin(Number(e.target.value))}
                className="w-full accent-[#8B63DA] cursor-pointer h-2 bg-slate-800 rounded-lg appearance-none"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>20% (Promo)</span>
                <span>50%</span>
                <span>60% (Standar Kiyaku)</span>
                <span>80%</span>
              </div>
            </div>

            {/* Platform Delivery Commission Slider */}
            <div className="space-y-1.5 pt-3 border-t border-slate-800 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Komisi GoFood/GrabFood:</span>
                <span className="font-bold text-white tabular-nums font-mono">
                  {platformCommission}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="30"
                step="1"
                value={platformCommission}
                onChange={(e) => setPlatformCommission(Number(e.target.value))}
                className="w-full accent-[#CB98ED] cursor-pointer h-1.5 bg-slate-800 rounded-lg appearance-none"
              />
            </div>

            {/* Pricing Recommendation Comparison Box */}
            <div className="mt-4 p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3">
              
              {/* Dine-In POS Recommendation */}
              <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Store className="w-4 h-4 text-emerald-400" />
                  <div>
                    <span className="text-[10px] text-slate-400 block">Rekomendasi Dine-In (POS)</span>
                    <span className="text-base font-bold text-white tabular-nums">
                      Rp {suggestedOfflinePrice.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-emerald-400 font-semibold block">
                    +Rp {profitOffline.toLocaleString('id-ID')} laba
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    Margin {realMarginOffline}%
                  </span>
                </div>
              </div>

              {/* Online Delivery Recommendation */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#CB98ED]" />
                  <div>
                    <span className="text-[10px] text-slate-400 block">Rekomendasi GoFood/Grab</span>
                    <span className="text-base font-bold text-[#CB98ED] tabular-nums">
                      Rp {suggestedOnlinePrice.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-emerald-400 font-semibold block">
                    +Rp {profitOnline.toLocaleString('id-ID')} laba
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    Margin {realMarginOnline}%
                  </span>
                </div>
              </div>

            </div>

          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-2">
            <button
              onClick={handleApply}
              className="w-full py-3 rounded-2xl bg-[#8B63DA] hover:bg-[#7B53CD] active:scale-[0.98] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-[#8B63DA]/30 transition-all cursor-pointer"
            >
              <Check className="w-4 h-4" strokeWidth={2.5} />
              <span>Terapkan ke Kasir POS</span>
            </button>

            <button
              onClick={handleSave}
              className="w-full py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-slate-300 hover:text-white font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer border border-white/10"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan sebagai Draf</span>
            </button>
          </div>

        </div>

      </div>

      {/* Success Notification Toast */}
      {isSuccessToast && (
        <div className="fixed bottom-24 right-6 z-50 bg-[#1C1635] text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs animate-in slide-in-from-bottom duration-200 border border-white/15">
          <div className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>{isSuccessToast}</span>
        </div>
      )}
    </div>
  );
};
