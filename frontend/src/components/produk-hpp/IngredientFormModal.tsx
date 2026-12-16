import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  AlertCircle,
  CheckCircle2,
  Calculator,
  PackageOpen,
  Loader2,
} from 'lucide-react';
import { IngredientItem, ProductItem } from '../../data/productHppData';
import { IngredientInput, IngredientMutationResult } from '../../data/ingredientStore';
import { CustomDropdown } from '../common/CustomDropdown';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../../contexts/ToastContext';
import {
  calculateBaseUnitCost,
  getCompatibleUnits,
  getUnitDefinition,
  normalizeUnit,
} from '../../utils/unitConverter';

interface IngredientFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  ingredientToEdit: IngredientItem | null;
  existingCategories: string[];
  products?: ProductItem[];
  initialName?: string;
  zIndexClass?: string;
  onSave: (
    input: IngredientInput,
    editId?: string
  ) => Promise<IngredientMutationResult> | IngredientMutationResult;
}

const DEFAULT_INGREDIENT_CATEGORIES = [
  'Bahan Baku',
  'Protein',
  'Tepung & Kering',
  'Bumbu & Saus',
  'Dairy & Keju',
  'Minuman',
  'Kemasan',
];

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

const BASE_UNIT_OPTIONS = [
  'gram',
  'ons',
  'kg',
  'ml',
  'liter',
  'pcs',
  'butir',
  'bungkus',
  'lembar',
  'sachet',
  'pack',
  'botol',
  'kaleng',
];

function formatCurrencyFlexible(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  });
}

export const IngredientFormModal: React.FC<IngredientFormModalProps> = ({
  isOpen,
  onClose,
  ingredientToEdit,
  existingCategories,
  products = [],
  initialName = '',
  zIndexClass = 'z-50',
  onSave,
}) => {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Bahan Baku');
  const [purchasePriceStr, setPurchasePriceStr] = useState('0');
  const [purchaseQuantityStr, setPurchaseQuantityStr] = useState('1');
  const [purchaseUnit, setPurchaseUnit] = useState('kg');
  const [baseUnit, setBaseUnit] = useState('gram');
  const [baseUnitTouched, setBaseUnitTouched] = useState(false);
  const [supplier, setSupplier] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isConfirmEditOpen, setIsConfirmEditOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [customPurchaseUnits, setCustomPurchaseUnits] = useState<string[]>([]);
  const [customBaseUnits, setCustomBaseUnits] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setSubmitError(null);
    setIsConfirmEditOpen(false);
    setIsSubmitting(false);
    submitLockRef.current = false;

    if (ingredientToEdit) {
      const editBase = normalizeUnit(ingredientToEdit.baseUnit || ingredientToEdit.unit) || 'gram';
      const editPurchaseUnit =
        normalizeUnit(ingredientToEdit.purchaseUnit || ingredientToEdit.unit) || editBase;
      const editPurchaseQty =
        ingredientToEdit.purchaseQuantity !== undefined && ingredientToEdit.purchaseQuantity > 0
          ? ingredientToEdit.purchaseQuantity
          : 1;
      const editPurchasePrice =
        ingredientToEdit.purchasePrice !== undefined
          ? ingredientToEdit.purchasePrice
          : ingredientToEdit.unitPrice;

      setName(ingredientToEdit.name);
      setCategory(ingredientToEdit.category || 'Bahan Baku');
      setPurchasePriceStr(String(editPurchasePrice));
      setPurchaseQuantityStr(String(editPurchaseQty));
      setPurchaseUnit(editPurchaseUnit);
      setBaseUnit(editBase);
      setBaseUnitTouched(true);
      setSupplier(ingredientToEdit.supplier || '');
      setIsActive(ingredientToEdit.isActive ?? true);
    } else {
      setName(initialName || '');
      setCategory('Bahan Baku');
      setPurchasePriceStr('');
      setPurchaseQuantityStr('1');
      setPurchaseUnit('kg');
      setBaseUnit('gram');
      setBaseUnitTouched(false);
      setSupplier('');
      setIsActive(true);
    }
  }, [isOpen, ingredientToEdit, initialName]);

  const categoryOptions = useMemo(() => {
    return Array.from(
      new Set([...DEFAULT_INGREDIENT_CATEGORIES, ...existingCategories, ...customCategories])
    ).filter(Boolean);
  }, [existingCategories, customCategories]);

  const purchaseUnitOptions = useMemo(() => {
    return Array.from(
      new Set([...PURCHASE_UNIT_OPTIONS, ...customPurchaseUnits, purchaseUnit])
    ).filter(Boolean);
  }, [customPurchaseUnits, purchaseUnit]);

  const baseUnitOptions = useMemo(() => {
    const compatible = getCompatibleUnits(purchaseUnit);
    return Array.from(
      new Set([...compatible, ...BASE_UNIT_OPTIONS, ...customBaseUnits, baseUnit])
    ).filter(Boolean);
  }, [purchaseUnit, customBaseUnits, baseUnit]);

  const handlePurchaseUnitChange = (nextPurchaseUnit: string) => {
    setPurchaseUnit(nextPurchaseUnit);
    setSubmitError(null);

    if (!baseUnitTouched && !ingredientToEdit) {
      const def = getUnitDefinition(nextPurchaseUnit);
      if (def.family === 'weight') {
        setBaseUnit('gram');
      } else if (def.family === 'volume') {
        setBaseUnit('ml');
      } else {
        setBaseUnit(def.normalizedUnit || nextPurchaseUnit);
      }
    }
  };

  const handleBaseUnitChange = (nextBaseUnit: string) => {
    setBaseUnitTouched(true);
    setBaseUnit(nextBaseUnit);
    setSubmitError(null);
  };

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

  // Count active products referencing this ingredient (when editing)
  const affectedProductCount = useMemo(() => {
    if (!ingredientToEdit) return 0;
    const ingId = ingredientToEdit.id;
    const ingNameLower = ingredientToEdit.name.trim().toLowerCase();

    return products.filter((prod) => {
      const usedInRecipe = (prod.recipe || []).some(
        (rec) =>
          rec.ingredientId === ingId ||
          (rec.name && rec.name.trim().toLowerCase() === ingNameLower)
      );
      const usedInTopping = (prod.toppings || []).some(
        (top) =>
          top.ingredientId === ingId ||
          (top.ingredientName && top.ingredientName.trim().toLowerCase() === ingNameLower)
      );
      return usedInRecipe || usedInTopping;
    }).length;
  }, [ingredientToEdit, products]);

  const canSubmit = useMemo(() => {
    if (!name.trim()) return false;
    if (!liveCalculation || !liveCalculation.ok) return false;
    return true;
  }, [name, liveCalculation]);

  if (!isOpen) return null;

  const executeSaveIngredient = async () => {
    if (submitLockRef.current || isSubmitting) return;

    const calc = calculateBaseUnitCost(
      Number.isFinite(purchasePrice) ? purchasePrice : -1,
      Number.isFinite(purchaseQuantity) ? purchaseQuantity : 0,
      purchaseUnit,
      baseUnit
    );

    if (!calc.ok) {
      setSubmitError(calc.error || 'Periksa kembali harga, jumlah, dan kompatibilitas satuan.');
      setIsConfirmEditOpen(false);
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      const result = await onSave(
        {
          name: name.trim(),
          category: category.trim() || 'Bahan Baku',
          purchasePrice,
          purchaseQuantity,
          purchaseUnit: calc.normalizedPurchaseUnit,
          baseUnit: calc.normalizedBaseUnit,
          supplier: supplier.trim(),
          isActive,
        },
        ingredientToEdit?.id
      );

      if (!result.ok) {
        const errText = result.error || 'Gagal menyimpan data bahan baku. Silakan coba lagi.';
        setSubmitError(errText);
        showToast(errText, 'error');
        setIsConfirmEditOpen(false);
        return;
      }

      setIsConfirmEditOpen(false);
      onClose();
    } catch {
      const errText = 'Gagal menyimpan data bahan baku. Silakan coba lagi.';
      setSubmitError(errText);
      showToast(errText, 'error');
      setIsConfirmEditOpen(false);
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;
    setSubmitError(null);

    if (!name.trim()) {
      setSubmitError('Nama bahan baku wajib diisi.');
      return;
    }

    const calc = calculateBaseUnitCost(
      Number.isFinite(purchasePrice) ? purchasePrice : -1,
      Number.isFinite(purchaseQuantity) ? purchaseQuantity : 0,
      purchaseUnit,
      baseUnit
    );

    if (!calc.ok) {
      setSubmitError(calc.error || 'Periksa kembali harga, jumlah, dan kompatibilitas satuan.');
      return;
    }

    if (ingredientToEdit) {
      const prevBase = normalizeUnit(ingredientToEdit.baseUnit || ingredientToEdit.unit) || 'gram';
      const prevPurchaseUnit =
        normalizeUnit(ingredientToEdit.purchaseUnit || ingredientToEdit.unit) || prevBase;
      const prevPurchaseQty = ingredientToEdit.purchaseQuantity ?? 1;
      const prevPurchasePrice = ingredientToEdit.purchasePrice ?? ingredientToEdit.unitPrice;

      const unchanged =
        ingredientToEdit.name.trim() === name.trim() &&
        (ingredientToEdit.category || 'Bahan Baku') === (category.trim() || 'Bahan Baku') &&
        prevPurchasePrice === purchasePrice &&
        prevPurchaseQty === purchaseQuantity &&
        prevPurchaseUnit === calc.normalizedPurchaseUnit &&
        prevBase === calc.normalizedBaseUnit &&
        (ingredientToEdit.supplier || '').trim() === supplier.trim() &&
        (ingredientToEdit.isActive ?? true) === isActive;

      if (unchanged) {
        showToast('Tidak ada perubahan data yang perlu disimpan.', 'info');
        onClose();
        return;
      }

      setIsConfirmEditOpen(true);
      return;
    }

    executeSaveIngredient();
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
        className="bg-white w-full max-w-xl rounded-[24px] sm:rounded-[28px] shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col overflow-hidden text-[#1C1635]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center shrink-0">
              <PackageOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#1C1635] leading-snug tracking-tight truncate">
                {ingredientToEdit ? 'Edit Bahan Baku' : 'Tambah Bahan Baku'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal bahan baku"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-[#1C1635] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 flex flex-col gap-4">
          {/* Nama & Kategori */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="ingredient-name-input"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Nama Bahan Baku <span className="text-rose-500">*</span>
              </label>
              <input
                id="ingredient-name-input"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSubmitError(null);
                }}
                placeholder="Contoh: Tepung Terigu Protein Sedang"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#1C1635] placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF] transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Kategori Bahan
              </label>
              <CustomDropdown
                options={categoryOptions}
                value={category}
                onChange={setCategory}
                allowAdd
                onAddNew={(newCat) => {
                  const trimmed = newCat.trim();
                  if (trimmed) {
                    setCustomCategories((prev) => [...prev, trimmed]);
                    setCategory(trimmed);
                  }
                }}
                addLabel="+ Tambah Kategori"
                className="w-full"
                triggerClassName="w-full justify-between py-2.5 px-3.5 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold"
              />
            </div>
          </div>

          {/* Pembelian & Konversi Satuan */}
          <div className="bg-slate-50/70 rounded-2xl p-4 border border-slate-200/80 space-y-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Informasi Pembelian &amp; Satuan Dasar
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ingredient-purchase-price-input"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Harga Pembelian (Rp) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-xs font-bold text-slate-400">
                    Rp
                  </span>
                  <input
                    id="ingredient-purchase-price-input"
                    type="number"
                    min="0"
                    step="any"
                    value={purchasePriceStr}
                    onChange={(e) => {
                      setPurchasePriceStr(e.target.value);
                      setSubmitError(null);
                    }}
                    placeholder="25000"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="ingredient-purchase-qty-input"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    Jumlah Beli <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="ingredient-purchase-qty-input"
                    type="number"
                    min="0"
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
                    onChange={handlePurchaseUnitChange}
                    allowAdd
                    onAddNew={(u) => {
                      const norm = normalizeUnit(u);
                      if (norm) {
                        setCustomPurchaseUnits((prev) => [...prev, norm]);
                        handlePurchaseUnitChange(norm);
                      }
                    }}
                    addLabel="+ Satuan"
                    className="w-full"
                    triggerClassName="w-full justify-between py-2.5 px-3 rounded-xl bg-white border-slate-200 text-xs font-semibold"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Satuan Dasar
                </label>
                <CustomDropdown
                  options={baseUnitOptions}
                  value={baseUnit}
                  onChange={handleBaseUnitChange}
                  allowAdd
                  onAddNew={(u) => {
                    const norm = normalizeUnit(u);
                    if (norm) {
                      setCustomBaseUnits((prev) => [...prev, norm]);
                      handleBaseUnitChange(norm);
                    }
                  }}
                  addLabel="+ Satuan"
                  className="w-full"
                  triggerClassName="w-full justify-between py-2.5 px-3.5 rounded-xl bg-white border-slate-200 text-xs font-semibold"
                />
              </div>

              <div>
                <label
                  htmlFor="ingredient-supplier-input"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Supplier (Opsional)
                </label>
                <input
                  id="ingredient-supplier-input"
                  type="text"
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  placeholder="Contoh: Toko Bahan Kue Jaya"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-[#1C1635] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6C47FF]"
                />
              </div>
            </div>
          </div>

          {/* Live Calculation Preview */}
          {liveCalculation ? (
            liveCalculation.ok ? (
              <div className="rounded-2xl p-4 bg-[#F6F4FF] border border-[#6C47FF]/25 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#3C21B7]">
                  <Calculator className="w-4 h-4" />
                  <span>Hasil Kalkulasi Satuan Dasar</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="bg-white rounded-xl p-2.5 border border-[#6C47FF]/10">
                    <span className="text-[11px] text-slate-500 block">Total Harga Beli</span>
                    <span className="font-bold text-[#1C1635] tabular-nums">
                      Rp {formatCurrencyFlexible(purchasePrice)}
                    </span>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-[#6C47FF]/10">
                    <span className="text-[11px] text-slate-500 block">
                      Jumlah dalam Satuan Dasar
                    </span>
                    <span className="font-bold text-[#1C1635] tabular-nums">
                      {formatCurrencyFlexible(liveCalculation.convertedPurchaseQuantity || 0)}{' '}
                      {liveCalculation.normalizedBaseUnit}
                    </span>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-[#6C47FF]/20">
                    <span className="text-[11px] text-slate-500 block">
                      Harga per Satuan Dasar
                    </span>
                    <span className="font-extrabold text-[#6C47FF] tabular-nums">
                      Rp {formatCurrencyFlexible(liveCalculation.baseUnitCost)} /{' '}
                      {liveCalculation.normalizedBaseUnit}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl p-3.5 bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <div>
                  <span className="font-bold block">Konversi Satuan Tidak Valid</span>
                  <span>{liveCalculation.error}</span>
                </div>
              </div>
            )
          ) : null}

          {/* Status Aktif & Cascade Info */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 rounded-md accent-[#6C47FF] cursor-pointer"
              />
              <span className="text-xs font-semibold text-slate-700">
                Bahan baku aktif digunakan dalam resep
              </span>
            </label>

            {ingredientToEdit && affectedProductCount > 0 && (
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/60">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Terhubung ke {affectedProductCount} produk (HPP ikut update)</span>
              </div>
            )}
          </div>

          {/* Submit Error */}
          {submitError && (
            <div className="rounded-xl p-3 bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-700 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 px-4 py-3.5 sm:px-6 sm:py-4 bg-slate-50/70 border-t border-slate-100 shrink-0">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!canSubmit || isSubmitting}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {isSubmitting
                  ? 'Menyimpan...'
                  : ingredientToEdit
                    ? 'Simpan Perubahan'
                    : 'Simpan Bahan Baku'}
              </span>
            </button>
          </div>
        </form>
      </div>

      <ConfirmDialog
        isOpen={isConfirmEditOpen}
        variant="primary"
        title="Simpan perubahan?"
        itemName={name.trim()}
        message="Pastikan perubahan data bahan baku sudah sesuai."
        confirmLabel="Ya, simpan"
        cancelLabel="Tidak, kembali"
        isLoading={isSubmitting}
        zIndexClass="z-[75]"
        onCancel={() => setIsConfirmEditOpen(false)}
        onConfirm={executeSaveIngredient}
      />
    </div>
  );
};
