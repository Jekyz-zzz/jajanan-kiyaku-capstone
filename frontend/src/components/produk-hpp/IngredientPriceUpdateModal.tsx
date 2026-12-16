import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  CheckCircle2,
  Calculator,
  Info,
} from 'lucide-react';
import { IngredientItem, ProductItem } from '../../data/productHppData';
import { IngredientMutationResult, IngredientPriceUpdateInput } from '../../data/ingredientStore';
import { CustomDropdown } from '../common/CustomDropdown';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../../contexts/ToastContext';
import {
  calculateBaseUnitCost,
  getCompatibleUnits,
  normalizeUnit,
} from '../../utils/unitConverter';

interface IngredientPriceUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  ingredient: IngredientItem | null;
  products?: ProductItem[];
  zIndexClass?: string;
  onSavePrice: (
    id: string,
    input: IngredientPriceUpdateInput
  ) => Promise<IngredientMutationResult> | IngredientMutationResult;
}

const PURCHASE_UNIT_OPTIONS = [
  'kg',
  'ons',
  'gram',
  'liter',
  'ml',
  'pcs',
  'butir',
  'bungkus',
  'lembar',
  'sachet',
  'pack',
  'botol',
  'kaleng',
];

function formatCost(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  });
}

export const IngredientPriceUpdateModal: React.FC<IngredientPriceUpdateModalProps> = ({
  isOpen,
  onClose,
  ingredient,
  products = [],
  zIndexClass = 'z-50',
  onSavePrice,
}) => {
  const [purchasePriceStr, setPurchasePriceStr] = useState('');
  const [purchaseQuantityStr, setPurchaseQuantityStr] = useState('1');
  const [purchaseUnit, setPurchaseUnit] = useState('kg');
  const [baseUnit, setBaseUnit] = useState('gram');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [customPurchaseUnits, setCustomPurchaseUnits] = useState<string[]>([]);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (!isOpen || !ingredient) return;
    setSubmitError(null);
    setIsConfirmOpen(false);
    setIsSubmitting(false);
    submitLockRef.current = false;

    const curBase = normalizeUnit(ingredient.baseUnit || ingredient.unit) || 'gram';
    const curPurchaseUnit = normalizeUnit(ingredient.purchaseUnit || ingredient.unit) || curBase;
    const curPurchaseQty =
      ingredient.purchaseQuantity !== undefined && ingredient.purchaseQuantity > 0
        ? ingredient.purchaseQuantity
        : 1;
    const curPurchasePrice =
      ingredient.purchasePrice !== undefined ? ingredient.purchasePrice : ingredient.unitPrice;

    setPurchasePriceStr(String(curPurchasePrice));
    setPurchaseQuantityStr(String(curPurchaseQty));
    setPurchaseUnit(curPurchaseUnit);
    setBaseUnit(curBase);
  }, [isOpen, ingredient]);

  const purchasePrice = useMemo(() => {
    const parsed = parseFloat(purchasePriceStr);
    return Number.isFinite(parsed) ? parsed : NaN;
  }, [purchasePriceStr]);

  const purchaseQuantity = useMemo(() => {
    const parsed = parseFloat(purchaseQuantityStr);
    return Number.isFinite(parsed) ? parsed : NaN;
  }, [purchaseQuantityStr]);

  const liveCalculation = useMemo(() => {
    if (purchasePriceStr.trim() === '' || purchaseQuantityStr.trim() === '') {
      return null;
    }
    return calculateBaseUnitCost(
      Number.isFinite(purchasePrice) ? purchasePrice : -1,
      Number.isFinite(purchaseQuantity) ? purchaseQuantity : 0,
      purchaseUnit,
      baseUnit
    );
  }, [purchasePriceStr, purchaseQuantityStr, purchasePrice, purchaseQuantity, purchaseUnit, baseUnit]);

  const purchaseUnitOptions = useMemo(() => {
    const compatible = getCompatibleUnits(baseUnit);
    return Array.from(
      new Set([...compatible, ...PURCHASE_UNIT_OPTIONS, ...customPurchaseUnits, purchaseUnit])
    ).filter(Boolean);
  }, [baseUnit, customPurchaseUnits, purchaseUnit]);

  const baseUnitOptions = useMemo(() => {
    const compatible = getCompatibleUnits(purchaseUnit);
    return Array.from(new Set([...compatible, baseUnit])).filter(Boolean);
  }, [purchaseUnit, baseUnit]);

  const affectedProductCount = useMemo(() => {
    if (!ingredient) return 0;
    const ingId = ingredient.id;
    const ingNameLower = ingredient.name.trim().toLowerCase();

    return products.filter((prod) => {
      const inRecipe = (prod.recipe || []).some(
        (rec) =>
          rec.ingredientId === ingId ||
          (rec.name && rec.name.trim().toLowerCase() === ingNameLower)
      );
      const inTopping = (prod.toppings || []).some(
        (top) =>
          top.ingredientId === ingId ||
          (top.ingredientName && top.ingredientName.trim().toLowerCase() === ingNameLower)
      );
      return inRecipe || inTopping;
    }).length;
  }, [ingredient, products]);

  const deltaSummary = useMemo(() => {
    if (!ingredient || !liveCalculation || !liveCalculation.ok) return null;

    const prevBase = ingredient.unitPrice;
    const prevPurchasePrice = ingredient.purchasePrice ?? ingredient.unitPrice;
    const prevPurchaseQty = ingredient.purchaseQuantity ?? 1;
    const prevPurchaseUnit =
      normalizeUnit(ingredient.purchaseUnit || ingredient.unit) || ingredient.unit;
    const prevBaseUnit = normalizeUnit(ingredient.baseUnit || ingredient.unit) || ingredient.unit;

    const isSame =
      prevBase === liveCalculation.baseUnitCost &&
      prevPurchasePrice === purchasePrice &&
      prevPurchaseQty === purchaseQuantity &&
      prevPurchaseUnit === liveCalculation.normalizedPurchaseUnit &&
      prevBaseUnit === liveCalculation.normalizedBaseUnit;

    const baseDelta =
      Math.round((liveCalculation.baseUnitCost - prevBase) * 10000) / 10000;
    const pct =
      prevBase > 0
        ? Math.round(((liveCalculation.baseUnitCost - prevBase) / prevBase) * 10000) / 100
        : null;

    return {
      isSame,
      baseDelta,
      pct,
    };
  }, [ingredient, liveCalculation, purchasePrice, purchaseQuantity]);

  if (!isOpen || !ingredient) return null;

  const currentBaseUnit = normalizeUnit(ingredient.baseUnit || ingredient.unit) || ingredient.unit;
  const currentPurchaseUnit =
    normalizeUnit(ingredient.purchaseUnit || ingredient.unit) || currentBaseUnit;
  const currentPurchaseQty = ingredient.purchaseQuantity ?? 1;
  const currentPurchasePrice = ingredient.purchasePrice ?? ingredient.unitPrice;

  const canSubmit = Boolean(liveCalculation && liveCalculation.ok);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!liveCalculation || !liveCalculation.ok) {
      const msg =
        liveCalculation?.error || 'Periksa kembali harga, jumlah, dan kompatibilitas satuan.';
      setSubmitError(msg);
      showToast(msg, 'error');
      return;
    }

    if (deltaSummary?.isSame) {
      showToast('Tidak ada perubahan harga bahan baku.', 'info');
      return;
    }

    setIsConfirmOpen(true);
  };

  const handleConfirmSavePrice = async () => {
    if (submitLockRef.current || !liveCalculation || !liveCalculation.ok) return;
    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      const res = await onSavePrice(ingredient.id, {
        purchasePrice,
        purchaseQuantity,
        purchaseUnit: liveCalculation.normalizedPurchaseUnit,
        baseUnit: liveCalculation.normalizedBaseUnit,
      });

      setIsConfirmOpen(false);

      if (!res.ok) {
        const errMsg = res.error || 'Gagal memperbarui harga bahan baku.';
        setSubmitError(errMsg);
        showToast(errMsg, 'error');
        return;
      }

      onClose();
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-3 sm:p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']`}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-white w-full max-w-lg rounded-[24px] sm:rounded-[28px] shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col overflow-hidden text-[#1C1635]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#1C1635] leading-snug tracking-tight truncate">
                Perbarui Harga Bahan Baku
              </h2>
              <p className="text-xs text-slate-500 truncate">
                <strong className="text-[#1C1635]">{ingredient.name}</strong> ·{' '}
                {ingredient.category || 'Bahan Baku'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal perbarui harga"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-[#1C1635] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 flex flex-col gap-4">
            {/* Current Active Price Info */}
            <div className="rounded-2xl p-3.5 bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3 text-xs">
              <div>
                <span className="text-[11px] text-slate-500 block">Harga Pembelian Saat Ini</span>
                <span className="font-bold text-[#1C1635] tabular-nums">
                  Rp {formatCost(currentPurchasePrice)} / {formatCost(currentPurchaseQty)}{' '}
                  {currentPurchaseUnit}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-slate-500 block">Biaya per Satuan Dasar</span>
                <span className="font-extrabold text-[#6C47FF] tabular-nums">
                  Rp {formatCost(ingredient.unitPrice)} / {currentBaseUnit}
                </span>
              </div>
            </div>
          <div className="bg-slate-50/70 rounded-2xl p-4 border border-slate-200/80 space-y-3.5">
            <div>
              <label
                htmlFor="update-purchase-price-input"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Harga Pembelian Aktual Baru (Rp) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-xs font-bold text-slate-400">
                  Rp
                </span>
                <input
                  id="update-purchase-price-input"
                  type="number"
                  min="0"
                  step="any"
                  value={purchasePriceStr}
                  onChange={(e) => {
                    setPurchasePriceStr(e.target.value);
                    setSubmitError(null);
                  }}
                  placeholder="70000"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-bold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="update-purchase-qty-input"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Jumlah Beli <span className="text-rose-500">*</span>
                </label>
                <input
                  id="update-purchase-qty-input"
                  type="number"
                  min="0.001"
                  step="any"
                  value={purchaseQuantityStr}
                  onChange={(e) => {
                    setPurchaseQuantityStr(e.target.value);
                    setSubmitError(null);
                  }}
                  placeholder="1"
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Satuan Beli
                </label>
                <CustomDropdown
                  options={purchaseUnitOptions}
                  value={purchaseUnit}
                  onChange={(val) => {
                    setPurchaseUnit(val);
                    setSubmitError(null);
                  }}
                  allowAdd
                  onAddNew={(u) => {
                    const norm = normalizeUnit(u);
                    if (norm) {
                      setCustomPurchaseUnits((prev) => [...prev, norm]);
                      setPurchaseUnit(norm);
                    }
                  }}
                  addLabel="+ Satuan"
                  className="w-full"
                  triggerClassName="w-full justify-between py-2.5 px-3 rounded-xl bg-white border-slate-200 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Satuan Dasar
                </label>
                <CustomDropdown
                  options={baseUnitOptions}
                  value={baseUnit}
                  onChange={(val) => {
                    setBaseUnit(val);
                    setSubmitError(null);
                  }}
                  className="w-full"
                  triggerClassName="w-full justify-between py-2.5 px-3 rounded-xl bg-white border-slate-200 text-xs font-semibold"
                />
              </div>
            </div>
          </div>

          {/* Live Calculation Preview */}
          {liveCalculation ? (
            liveCalculation.ok ? (
              <div className="rounded-2xl p-4 bg-[#F6F4FF] border border-[#6C47FF]/25 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#3C21B7]">
                    <Calculator className="w-4 h-4" />
                    <span>Kalkulasi Harga Dasar Otomatis</span>
                  </div>
                  {deltaSummary && !deltaSummary.isSame && (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                        deltaSummary.baseDelta > 0
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {deltaSummary.baseDelta > 0 ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : (
                        <TrendingDown className="w-3 h-3" />
                      )}
                      <span>
                        {deltaSummary.baseDelta > 0 ? '+' : ''}Rp{' '}
                        {formatCost(deltaSummary.baseDelta)}/{liveCalculation.normalizedBaseUnit}
                        {deltaSummary.pct !== null
                          ? ` (${deltaSummary.pct > 0 ? '+' : ''}${deltaSummary.pct.toLocaleString('id-ID')}%)`
                          : ''}
                      </span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="bg-white rounded-xl p-2.5 border border-[#6C47FF]/10">
                    <span className="text-[11px] text-slate-500 block">Jumlah dalam Satuan Dasar</span>
                    <span className="font-bold text-[#1C1635] tabular-nums">
                      {formatCost(liveCalculation.convertedPurchaseQuantity || 0)}{' '}
                      {liveCalculation.normalizedBaseUnit}
                    </span>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-[#6C47FF]/20">
                    <span className="text-[11px] text-slate-500 block">Harga per Satuan Dasar Baru</span>
                    <span className="font-extrabold text-[#6C47FF] tabular-nums">
                      Rp {formatCost(liveCalculation.baseUnitCost)} /{' '}
                      {liveCalculation.normalizedBaseUnit}
                    </span>
                  </div>
                </div>

                {deltaSummary?.isSame && (
                  <p className="text-[11px] text-slate-600 flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Harga sama dengan harga aktif saat ini (tidak akan mencatat riwayat baru).</span>
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-2xl p-3.5 bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <div>
                  <span className="font-bold block">Satuan Tidak Kompatibel</span>
                  <span>{liveCalculation.error}</span>
                </div>
              </div>
            )
          ) : null}

          {affectedProductCount > 0 && (
            <div className="rounded-xl px-3 py-2.5 bg-emerald-50/70 border border-emerald-200/70 flex items-center gap-2 text-[11px] font-semibold text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>
                Menyimpan harga baru akan menghitung ulang HPP pada {affectedProductCount} produk aktif (snapshot transaksi POS lama tetap aman).
              </span>
            </div>
          )}

          {submitError && (
            <div className="rounded-xl p-3 bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-700 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          </div>

          <div className="flex items-center justify-end gap-2.5 px-4 py-3.5 sm:px-6 sm:py-4 bg-slate-50/70 border-t border-slate-100 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!canSubmit || isSubmitting}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan Harga Baru'}
            </button>
          </div>
        </form>
      </div>
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onCancel={() => {
          if (!isSubmitting) setIsConfirmOpen(false);
        }}
        onConfirm={handleConfirmSavePrice}
        title="Simpan perubahan harga?"
        message={
          affectedProductCount > 0
            ? `Perubahan harga akan memperbarui HPP ${affectedProductCount} produk terkait.`
            : 'Harga pembelian terbaru akan dicatat ke riwayat harga bahan baku.'
        }
        itemName={ingredient.name}
        confirmLabel="Ya, simpan"
        cancelLabel="Tidak, kembali"
        variant="primary"
        isLoading={isSubmitting}
        zIndexClass="z-[85]"
      />
    </div>
  );
};
