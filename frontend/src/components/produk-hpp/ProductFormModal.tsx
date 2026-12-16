import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  X,
  UtensilsCrossed,
  UploadCloud,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Plus,
  Sparkles,
  Calculator,
  ChevronRight,
  ChevronLeft,
  Package,
  Layers,
  Coins,
  DollarSign,
  AlertTriangle,
  Info,
  TrendingUp,
  Loader2,
} from 'lucide-react';
import {
  ProductItem,
  ProductCategory,
  ProductKind,
  ProductTopping,
  RecipeIngredient,
  IngredientItem,
  DEFAULT_PRODUCT_CATEGORIES,
} from '../../data/productHppData';
import { compressImageFile } from '../../utils/imageCompressor';
import { CustomDropdown, DropdownOption } from '../common/CustomDropdown';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../../contexts/ToastContext';
import { IngredientFormModal } from './IngredientFormModal';
import { IngredientPriceUpdateModal } from './IngredientPriceUpdateModal';
import { useProductCategories } from '../../hooks/useProductCategories';
import { useProductStore } from '../../hooks/useProductStore';
import { useIngredientStore } from '../../hooks/useIngredientStore';
import {
  IngredientInput,
  IngredientMutationResult,
  IngredientPriceUpdateInput,
} from '../../data/ingredientStore';
import { calculateBatchHppSummary } from '../../data/productStore';
import {
  calculateIngredientUsageCost,
  getCompatibleUnits,
  normalizeUnit,
} from '../../utils/unitConverter';
import {
  calculatePriceRecommendation,
  TARGET_MARGIN_PRESETS,
  validateProductForm,
} from '../../utils/priceCalculator';

const YIELD_UNITS = ['pcs', 'porsi', 'cup', 'pack', 'box'];

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  productToEdit: ProductItem | null;
  onSave: (product: ProductItem) => Promise<boolean | void> | boolean | void;
  initialDraft?: Partial<ProductItem> | null;
}

type TabSection = 1 | 2 | 3 | 4;

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  productToEdit,
  onSave,
  initialDraft,
}) => {
  const isEditing = !!productToEdit;
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Active section tab
  const [activeTab, setActiveTab] = useState<TabSection>(1);

  // ==========================================================================
  // 1. INFORMASI PRODUK
  // ==========================================================================
  const { categories, addCategory } = useProductCategories();
  const [name, setName] = useState('');
  const [variant, setVariant] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Makanan');
  const [productKind, setProductKind] = useState<ProductKind>('fixed');
  const [salesUnit, setSalesUnit] = useState('porsi');
  const [status, setStatus] = useState<ProductItem['status']>('Tersedia');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [isProcessingImage, setIsProcessingImage] = useState(false);

  // ==========================================================================
  // 2. BAHAN BAKU & KOMPOSISI PER BATCH
  // ==========================================================================
  const { products: storeProducts } = useProductStore();
  const { ingredients, addIngredientAsync, updateIngredientPriceAsync } = useIngredientStore({
    includeInactive: true,
  });
  const activeIngredients = useMemo(
    () => ingredients.filter((ing) => ing.isActive !== false),
    [ingredients]
  );
  const ingredientsMap = useMemo(() => {
    const map = new Map<string, IngredientItem>();
    ingredients.forEach((ing) => map.set(ing.id, ing));
    return map;
  }, [ingredients]);

  // Refs used during modal open initialization so adding a new ingredient mid-edit
  // does not reset the user's in-progress recipe form state.
  const ingredientsRef = useRef<IngredientItem[]>(ingredients);
  const activeIngredientsRef = useRef<IngredientItem[]>(activeIngredients);
  ingredientsRef.current = ingredients;
  activeIngredientsRef.current = activeIngredients;

  const [recipe, setRecipe] = useState<RecipeIngredient[]>([]);
  const [toppings, setToppings] = useState<ProductTopping[]>([]);
  const [yieldQuantityStr, setYieldQuantityStr] = useState('1');
  const [yieldNegative, setYieldNegative] = useState(false);
  const [yieldUnit, setYieldUnit] = useState('pcs');

  // Inline quick-add & edit-price modals for Master Bahan Baku
  const [isQuickAddIngOpen, setIsQuickAddIngOpen] = useState(false);
  const [quickAddRowIndex, setQuickAddRowIndex] = useState<number | null>(null);
  const [quickAddInitialName, setQuickAddInitialName] = useState('');
  const [ingredientForPriceEdit, setIngredientForPriceEdit] = useState<IngredientItem | null>(null);
  const [isEditConfirmOpen, setIsEditConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  // ==========================================================================
  // 3. PERHITUNGAN HPP BATCH
  // ==========================================================================
  const [packagingCostStr, setPackagingCostStr] = useState('0');
  const [operationalCostStr, setOperationalCostStr] = useState('0');
  const [packagingNegative, setPackagingNegative] = useState(false);
  const [operationalNegative, setOperationalNegative] = useState(false);

  // ==========================================================================
  // 4. HARGA JUAL & KALKULATOR REKOMENDASI HARGA (DETERMINISTIK)
  // ==========================================================================
  const [sellingPriceOfflineStr, setSellingPriceOfflineStr] = useState('0');
  const [sellingPriceOnlineStr, setSellingPriceOnlineStr] = useState('');
  const [offlineNegative, setOfflineNegative] = useState(false);
  const [onlineNegative, setOnlineNegative] = useState(false);

  const [calcTargetMarginInput, setCalcTargetMarginInput] = useState('50');
  const [calcOnlineCommissionInput, setCalcOnlineCommissionInput] = useState('20');
  const [calcIncludeOnline, setCalcIncludeOnline] = useState(true);
  const [calcAppliedNotice, setCalcAppliedNotice] = useState<string | null>(null);

  // Helper numeric parser (supports signed values so negative input is rejected, not silently inverted)
  const parseNum = (val: string): number => {
    if (!val || val.trim() === '') return 0;
    const isNeg = val.includes('-');
    const clean = val.replace(/\D/g, '');
    const num = parseInt(clean, 10);
    if (isNaN(num)) return 0;
    return isNeg ? -num : num;
  };

  const handleCurrencyInputChange = (
    rawVal: string,
    setStr: React.Dispatch<React.SetStateAction<string>>,
    setNeg: React.Dispatch<React.SetStateAction<boolean>>,
    allowEmpty = false
  ) => {
    if (rawVal.trim() === '') {
      setStr(allowEmpty ? '' : '0');
      setNeg(false);
      return;
    }
    const hasMinus = rawVal.includes('-');
    const clean = rawVal.replace(/\D/g, '');
    if (hasMinus) {
      setStr(clean === '' ? '0' : String(parseInt(clean, 10)));
      setNeg(true);
      return;
    }
    setNeg(false);
    if (clean === '') {
      setStr(allowEmpty ? '' : '0');
    } else {
      setStr(String(parseInt(clean, 10)));
    }
  };

  // Helper format currency (integer IDR & flexible sub-rupiah unit cost)
  const formatRupiah = (val: number): string => {
    return new Intl.NumberFormat('id-ID').format(val || 0);
  };

  const formatUnitCost = (val: number): string => {
    if (!Number.isFinite(val)) return '0';
    return val.toLocaleString('id-ID', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 4,
    });
  };

  const ingredientDropdownOptions: DropdownOption[] = useMemo(() => {
    return activeIngredients.map((ing) => {
      const base = normalizeUnit(ing.baseUnit || ing.unit) || ing.unit;
      return {
        value: ing.id,
        label: ing.name,
        sublabel: `Rp ${formatUnitCost(ing.unitPrice)} / ${base}${ing.category ? ` · ${ing.category}` : ''}`,
      };
    });
  }, [activeIngredients]);

  // ==========================================================================
  // RESET / INITIALIZE FORM WHEN MODAL OPENS
  // ==========================================================================
  useEffect(() => {
    if (isOpen) {
      setActiveTab(1);
      setYieldNegative(false);
      setPackagingNegative(false);
      setOperationalNegative(false);
      setOfflineNegative(false);
      setOnlineNegative(false);
      setCalcAppliedNotice(null);
      setIsQuickAddIngOpen(false);
      setQuickAddRowIndex(null);
      setQuickAddInitialName('');
      setIngredientForPriceEdit(null);
      setIsEditConfirmOpen(false);
      setIsSubmitting(false);
      submitLockRef.current = false;

      const latestIngredients = ingredientsRef.current;
      const latestActiveIngredients = activeIngredientsRef.current;

      if (productToEdit) {
        const existingYield =
          productToEdit.yieldQuantity !== undefined && productToEdit.yieldQuantity > 0
            ? productToEdit.yieldQuantity
            : 1;
        setName(productToEdit.name);
        setVariant(productToEdit.variant ?? '');
        setCategory((productToEdit.category as ProductCategory) || 'Makanan');
        setProductKind(productToEdit.productKind || 'fixed');
        setSalesUnit(productToEdit.salesUnit || 'porsi');
        setYieldQuantityStr(String(existingYield));
        setYieldUnit(productToEdit.yieldUnit || productToEdit.salesUnit || 'pcs');
        setStatus(productToEdit.status || 'Tersedia');
        setPhotoDataUrl(productToEdit.imageUrl || '');

        // Bind existing recipe rows to Master Bahan Baku where available and re-validate units
        const normalizedRecipe: RecipeIngredient[] = (productToEdit.recipe || []).map((rec) => {
          const master =
            latestIngredients.find((ing) => ing.id === rec.ingredientId) ||
            latestIngredients.find(
              (ing) => ing.name.trim().toLowerCase() === (rec.name || '').trim().toLowerCase()
            );

          if (!master) {
            return { ...rec };
          }

          const baseUnit = normalizeUnit(master.baseUnit || master.unit) || master.unit;
          const usage = calculateIngredientUsageCost(
            master.unitPrice,
            baseUnit,
            rec.quantity,
            rec.unit
          );

          return {
            ...rec,
            ingredientId: master.id,
            name: master.name,
            baseUnit,
            costPerUnit: master.unitPrice,
            normalizedQuantity: usage.ok ? (usage.normalizedUsageQuantity ?? undefined) : undefined,
            subtotal: usage.ok ? Math.round(usage.cost) : 0,
            unitMismatchError: usage.ok ? undefined : usage.error,
          };
        });

        setRecipe(normalizedRecipe);
        setToppings(productToEdit.toppings || []);

        setPackagingCostStr(
          String(
            productToEdit.batchPackagingCost ??
              Math.round((productToEdit.packagingCost || 0) * existingYield)
          )
        );
        setOperationalCostStr(
          String(
            productToEdit.batchOperationalCost ??
              Math.round((productToEdit.operationalCost || 0) * existingYield)
          )
        );
        setSellingPriceOfflineStr(String(productToEdit.sellingPriceOffline || 0));
        // Keep optional online field blank for old Rp0 products so admin isn't blocked when leaving online blank
        setSellingPriceOnlineStr(
          productToEdit.sellingPriceOnline > 0 ? String(productToEdit.sellingPriceOnline) : ''
        );
      } else if (initialDraft) {
        // Pre-fill from AI Recommendation draft using Master Bahan Baku
        setName(initialDraft.name || '');
        setCategory((initialDraft.category as ProductCategory) || 'Makanan');
        setProductKind(initialDraft.productKind || 'fixed');
        const draftUnit = initialDraft.salesUnit || 'porsi';
        setSalesUnit(draftUnit);
        setYieldQuantityStr('1');
        setYieldUnit(draftUnit);
        setStatus('Tersedia');
        setPhotoDataUrl('');
        setPackagingCostStr(String(initialDraft.packagingCost || 500));
        setOperationalCostStr(String(initialDraft.operationalCost || 500));
        setSellingPriceOfflineStr(String(initialDraft.sellingPriceOffline || 0));
        setSellingPriceOnlineStr(
          initialDraft.sellingPriceOnline && initialDraft.sellingPriceOnline > 0
            ? String(initialDraft.sellingPriceOnline)
            : ''
        );

        const autoRecipe: RecipeIngredient[] = [];
        const lowerName = (initialDraft.name || '').toLowerCase();

        latestActiveIngredients.forEach((ing) => {
          const ingLower = ing.name.toLowerCase();
          if (
            (lowerName.includes('dimsum') && (ingLower.includes('dimsum') || ingLower.includes('keju') || ingLower.includes('ayam'))) ||
            (lowerName.includes('udang') && (ingLower.includes('udang') || ingLower.includes('keju') || ingLower.includes('tepung'))) ||
            (lowerName.includes('takoyaki') && (ingLower.includes('takoyaki') || ingLower.includes('udang') || ingLower.includes('tepung'))) ||
            (lowerName.includes('matcha') && ingLower.includes('matcha')) ||
            (lowerName.includes('cokelat') && ingLower.includes('cokelat')) ||
            (lowerName.includes('seblak') && (ingLower.includes('kerupuk') || ingLower.includes('makaroni') || ingLower.includes('sosis')))
          ) {
            const baseUnit = normalizeUnit(ing.baseUnit || ing.unit) || ing.unit;
            const usageUnit = baseUnit === 'kg' ? 'gram' : baseUnit === 'liter' ? 'ml' : baseUnit;
            const qty = usageUnit === 'gram' || usageUnit === 'ml' ? 50 : 1;
            const usage = calculateIngredientUsageCost(ing.unitPrice, baseUnit, qty, usageUnit);
            autoRecipe.push({
              ingredientId: ing.id,
              name: ing.name,
              quantity: qty,
              unit: usageUnit,
              baseUnit,
              normalizedQuantity: usage.normalizedUsageQuantity ?? undefined,
              costPerUnit: ing.unitPrice,
              subtotal: usage.ok ? Math.round(usage.cost) : 0,
              unitMismatchError: usage.ok ? undefined : usage.error,
            });
          }
        });

        setRecipe(autoRecipe);
        setToppings(initialDraft.toppings || []);
      } else {
        // Fresh blank product
        setName('');
        setVariant('');
        setCategory('Makanan');
        setProductKind('fixed');
        setSalesUnit('porsi');
        setYieldQuantityStr('1');
        setYieldUnit('pcs');
        setStatus('Tersedia');
        setPhotoDataUrl('');
        setRecipe([]);
        setToppings([]);
        setPackagingCostStr('0');
        setOperationalCostStr('0');
        setSellingPriceOfflineStr('0');
        setSellingPriceOnlineStr('');
      }
    }
  }, [isOpen, productToEdit, initialDraft]);

  // When category changes, set default salesUnit if untouched
  const handleCategorySelect = (newCat: ProductCategory) => {
    setCategory(newCat);
    if (!productToEdit) {
      const nextUnit = newCat === 'Minuman' ? 'cup' : 'porsi';
      setSalesUnit(nextUnit);
      setYieldUnit(nextUnit);
    }
  };

  // ==========================================================================
  // RECIPE INGREDIENT ACTIONS (LINKED TO MASTER BAHAN BAKU)
  // ==========================================================================
  const handleAddRecipeRow = (initialData?: Partial<RecipeIngredient>) => {
    const newRow: RecipeIngredient = {
      ingredientId: initialData?.ingredientId || '',
      name: initialData?.name || '',
      quantity: initialData?.quantity ?? 1,
      unit: initialData?.unit || '',
      baseUnit: initialData?.baseUnit,
      normalizedQuantity: initialData?.normalizedQuantity,
      costPerUnit: initialData?.costPerUnit || 0,
      subtotal: initialData?.subtotal || 0,
    };
    setRecipe((prev) => [...prev, newRow]);
  };

  const handleSelectMasterIngredient = (
    index: number,
    ingredientId: string,
    masterOverride?: IngredientItem
  ) => {
    const master = masterOverride || ingredientsMap.get(ingredientId);
    if (!master) return;

    setRecipe((prev) => {
      const updated = [...prev];
      const current = { ...updated[index] };
      const baseUnit = normalizeUnit(master.baseUnit || master.unit) || master.unit;
      const compatible = getCompatibleUnits(baseUnit);
      const nextUnit =
        current.unit && compatible.includes(normalizeUnit(current.unit))
          ? normalizeUnit(current.unit)
          : baseUnit === 'kg'
            ? 'gram'
            : baseUnit === 'liter'
              ? 'ml'
              : baseUnit;

      const nextQty = current.quantity > 0 ? current.quantity : 1;
      const usage = calculateIngredientUsageCost(master.unitPrice, baseUnit, nextQty, nextUnit);

      updated[index] = {
        ...current,
        ingredientId: master.id,
        name: master.name,
        quantity: nextQty,
        unit: nextUnit,
        baseUnit,
        costPerUnit: master.unitPrice,
        normalizedQuantity: usage.ok ? (usage.normalizedUsageQuantity ?? undefined) : undefined,
        subtotal: usage.ok ? Math.round(usage.cost) : 0,
        unitMismatchError: usage.ok ? undefined : usage.error,
      };
      return updated;
    });
  };

  const handleOpenQuickAddIngredient = (rowIndex: number | null, draftName = '') => {
    setQuickAddRowIndex(rowIndex);
    setQuickAddInitialName(draftName);
    setIsQuickAddIngOpen(true);
  };

  const handleSaveQuickIngredient = async (input: IngredientInput): Promise<IngredientMutationResult> => {
    const res = await addIngredientAsync(input);
    if (res.ok && res.ingredient) {
      const created = res.ingredient;
      const baseUnit = normalizeUnit(created.baseUnit || created.unit) || created.unit;

      if (quickAddRowIndex !== null && quickAddRowIndex >= 0 && quickAddRowIndex < recipe.length) {
        handleSelectMasterIngredient(quickAddRowIndex, created.id, created);
      } else {
        const usageUnit = baseUnit;
        const usage = calculateIngredientUsageCost(created.unitPrice, baseUnit, 1, usageUnit);
        handleAddRecipeRow({
          ingredientId: created.id,
          name: created.name,
          quantity: 1,
          unit: usageUnit,
          baseUnit,
          normalizedQuantity: usage.ok ? (usage.normalizedUsageQuantity ?? undefined) : undefined,
          costPerUnit: created.unitPrice,
          subtotal: usage.ok ? Math.round(usage.cost) : 0,
        });
      }
      setQuickAddRowIndex(null);
      setQuickAddInitialName('');
      showToast(`Bahan baku "${created.name}" berhasil ditambahkan.`, 'success');
    }
    return res;
  };

  // Sync in-progress recipe rows whenever Master Bahan Baku updates reactively
  useEffect(() => {
    if (!isOpen) return;
    setRecipe((prev) => {
      if (prev.length === 0) return prev;
      let changed = false;
      const next = prev.map((row) => {
        const master = ingredientsMap.get(row.ingredientId);
        if (!master) return row;

        const baseUnit = normalizeUnit(master.baseUnit || master.unit) || master.unit;
        const usage = calculateIngredientUsageCost(
          master.unitPrice,
          baseUnit,
          row.quantity,
          row.unit
        );
        const nextSubtotal = usage.ok ? Math.round(usage.cost) : 0;
        const nextNorm = usage.ok ? (usage.normalizedUsageQuantity ?? undefined) : undefined;
        const nextErr = usage.ok ? undefined : usage.error;

        if (
          row.name !== master.name ||
          row.baseUnit !== baseUnit ||
          row.costPerUnit !== master.unitPrice ||
          row.subtotal !== nextSubtotal ||
          row.normalizedQuantity !== nextNorm ||
          row.unitMismatchError !== nextErr
        ) {
          changed = true;
          return {
            ...row,
            name: master.name,
            baseUnit,
            costPerUnit: master.unitPrice,
            normalizedQuantity: nextNorm,
            subtotal: nextSubtotal,
            unitMismatchError: nextErr,
          };
        }
        return row;
      });
      return changed ? next : prev;
    });
  }, [isOpen, ingredientsMap]);

  const handleSaveIngredientPriceFromForm = async (
    id: string,
    priceInput: IngredientPriceUpdateInput
  ): Promise<IngredientMutationResult> => {
    const res = await updateIngredientPriceAsync(id, priceInput);
    if (res.ok && res.ingredient) {
      const updated = res.ingredient;
      const baseUnit = normalizeUnit(updated.baseUnit || updated.unit) || updated.unit;
      setRecipe((prev) =>
        prev.map((row) => {
          if (row.ingredientId !== updated.id) return row;
          const usage = calculateIngredientUsageCost(
            updated.unitPrice,
            baseUnit,
            row.quantity,
            row.unit
          );
          return {
            ...row,
            name: updated.name,
            baseUnit,
            costPerUnit: updated.unitPrice,
            normalizedQuantity: usage.ok ? (usage.normalizedUsageQuantity ?? undefined) : undefined,
            subtotal: usage.ok ? Math.round(usage.cost) : 0,
            unitMismatchError: usage.ok ? undefined : usage.error,
          };
        })
      );
      if (res.priceChanged) {
        showToast('Harga bahan berhasil diperbarui.', 'success');
      }
    }
    return res;
  };

  const handleUpdateRecipeRow = (
    index: number,
    field: 'quantity' | 'unit',
    val: number | string
  ) => {
    setRecipe((prev) => {
      const updated = [...prev];
      const current = { ...updated[index] };

      if (field === 'quantity') {
        current.quantity = typeof val === 'number' ? Math.max(0, val) : parseFloat(String(val)) || 0;
      } else if (field === 'unit') {
        current.unit = normalizeUnit(String(val)) || String(val);
      }

      const master = ingredientsMap.get(current.ingredientId);
      const baseUnit = normalizeUnit(master?.baseUnit || master?.unit || current.baseUnit || current.unit);
      const unitPrice = master ? master.unitPrice : current.costPerUnit;

      if (master || current.baseUnit) {
        const usage = calculateIngredientUsageCost(unitPrice, baseUnit, current.quantity, current.unit);
        current.baseUnit = baseUnit;
        current.costPerUnit = unitPrice;
        current.normalizedQuantity = usage.ok
          ? (usage.normalizedUsageQuantity ?? undefined)
          : undefined;
        current.subtotal = usage.ok ? Math.round(usage.cost) : 0;
        current.unitMismatchError = usage.ok ? undefined : usage.error;
      } else {
        current.subtotal = Math.round(current.quantity * current.costPerUnit);
      }

      updated[index] = current;
      return updated;
    });
  };

  const handleRemoveRecipeRow = (index: number) => {
    setRecipe((prev) => prev.filter((_, i) => i !== index));
  };

  // ==========================================================================
  // TOPPING ACTIONS (For productKind === 'topping')
  // ==========================================================================
  const handleAddTopping = () => {
    const newTopId = `top-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newTop: ProductTopping = {
      id: newTopId,
      name: '',
      unit: 'pcs',
      hpp: 0,
      sellingPrice: 0,
      isActive: true,
    };
    setToppings((prev) => [...prev, newTop]);
  };

  const handleUpdateTopping = (index: number, updates: Partial<ProductTopping>) => {
    setToppings((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], ...updates };
      return copy;
    });
  };

  const handleRemoveTopping = (index: number) => {
    setToppings((prev) => prev.filter((_, i) => i !== index));
  };

  // ==========================================================================
  // HPP & MARGIN CALCULATIONS (RECIPE-BASED BATCH COSTING)
  // ==========================================================================
  const yieldQuantity = useMemo(() => {
    const trimmed = yieldQuantityStr.trim();
    if (!trimmed) return 0;
    const parsed = parseFloat(trimmed);
    return Number.isFinite(parsed) ? parsed : 0;
  }, [yieldQuantityStr]);

  const unpricedIngredients = useMemo(() => {
    return recipe
      .filter((row) => (row.costPerUnit || 0) <= 0 && row.name.trim() !== '')
      .map((row) => row.name);
  }, [recipe]);

  const batchPackagingCost = parseNum(packagingCostStr);
  const batchOperationalCost = parseNum(operationalCostStr);
  const sellingPriceOffline = parseNum(sellingPriceOfflineStr);
  const sellingPriceOnline = parseNum(sellingPriceOnlineStr);
  const isOnlineFilled = sellingPriceOnlineStr.trim() !== '' || onlineNegative;

  const batchSummary = useMemo(() => {
    return calculateBatchHppSummary(
      {
        recipe,
        yieldQuantity: yieldQuantity > 0 ? yieldQuantity : 1,
        yieldUnit,
        batchPackagingCost: batchPackagingCost >= 0 ? batchPackagingCost : 0,
        batchOperationalCost: batchOperationalCost >= 0 ? batchOperationalCost : 0,
        sellingPriceOffline,
        salesUnit,
      },
      ingredientsMap
    );
  }, [
    recipe,
    yieldQuantity,
    yieldUnit,
    batchPackagingCost,
    batchOperationalCost,
    sellingPriceOffline,
    salesUnit,
    ingredientsMap,
  ]);

  const rawIngredientsCost = batchSummary.batchIngredientsCost;
  const totalBatchCost = batchSummary.totalBatchCost;
  const totalHpp = batchSummary.hppPerUnit;

  const priceRecommendation = useMemo(() => {
    const targetMarginPct = parseFloat(calcTargetMarginInput) || 0;
    const onlineCommissionPct = parseFloat(calcOnlineCommissionInput) || 0;
    return calculatePriceRecommendation({
      hpp: totalHpp,
      targetMarginPct,
      onlineCommissionPct,
      roundingStep: 500,
      yieldQuantity: batchSummary.yieldQuantity,
      totalBatchCost,
    });
  }, [
    totalHpp,
    calcTargetMarginInput,
    calcOnlineCommissionInput,
    batchSummary.yieldQuantity,
    totalBatchCost,
  ]);

  const handleApplyRecommendedPrice = () => {
    if (!priceRecommendation.isValid) return;
    setOfflineNegative(false);
    setSellingPriceOfflineStr(String(priceRecommendation.recommendedOfflinePrice));
    if (calcIncludeOnline) {
      setOnlineNegative(false);
      setSellingPriceOnlineStr(String(priceRecommendation.recommendedOnlinePrice));
    }
    setCalcAppliedNotice(
      calcIncludeOnline
        ? `Harga rekomendasi diterapkan ke Offline (Rp ${formatRupiah(priceRecommendation.recommendedOfflinePrice)}) & Online (Rp ${formatRupiah(priceRecommendation.recommendedOnlinePrice)}).`
        : `Harga rekomendasi diterapkan ke Harga Jual Offline (Rp ${formatRupiah(priceRecommendation.recommendedOfflinePrice)}).`
    );
  };

  const grossProfit = batchSummary.grossProfitPerUnit;
  const grossMarginPct = batchSummary.grossMarginPct;
  const estimatedBatchProfitOffline = Math.round(
    sellingPriceOffline * batchSummary.yieldQuantity - totalBatchCost
  );

  // Overall Form Validation
  const validationErrors = useMemo(() => {
    return validateProductForm({
      name,
      productKind,
      recipe,
      toppings,
      yieldQuantity,
      yieldNegative,
      packagingCost: batchPackagingCost,
      operationalCost: batchOperationalCost,
      packagingNegative,
      operationalNegative,
      sellingPriceOffline,
      sellingPriceOnline,
      offlineNegative,
      onlineNegative,
      isOnlineFilled,
      requireMasterIngredient: true,
    });
  }, [
    name,
    recipe,
    toppings,
    productKind,
    yieldQuantity,
    yieldNegative,
    batchPackagingCost,
    batchOperationalCost,
    packagingNegative,
    operationalNegative,
    sellingPriceOffline,
    sellingPriceOnline,
    offlineNegative,
    onlineNegative,
    isOnlineFilled,
  ]);

  const isValid = Object.keys(validationErrors).length === 0;

  // ==========================================================================
  // SAVE HANDLER
  // ==========================================================================
  const executeSaveProduct = async () => {
    if (!isValid || submitLockRef.current || isSubmitting) return;

    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      const cleanYieldUnit =
        yieldUnit.trim().toLowerCase() ||
        salesUnit.trim().toLowerCase() ||
        (category === 'Minuman' ? 'cup' : 'pcs');

      const finalRecipe: RecipeIngredient[] = recipe.map((row) => {
        const master = ingredientsMap.get(row.ingredientId);
        const baseUnit = normalizeUnit(master?.baseUnit || master?.unit || row.baseUnit || row.unit);
        const unitPrice = master ? master.unitPrice : row.costPerUnit;
        const usage = calculateIngredientUsageCost(unitPrice, baseUnit, row.quantity, row.unit);
        return {
          ...row,
          baseUnit,
          costPerUnit: unitPrice,
          normalizedQuantity: usage.ok ? (usage.normalizedUsageQuantity ?? undefined) : row.normalizedQuantity,
          subtotal: usage.ok ? Math.round(usage.cost) : row.subtotal,
          unitMismatchError: undefined,
        };
      });

      const trimmedVariant = variant.trim();
      const finalProduct: ProductItem = {
        id: productToEdit?.id || `prod-${Date.now()}`,
        name: name.trim(),
        itemType: productToEdit?.itemType ?? initialDraft?.itemType ?? 'MENU',
        variant: trimmedVariant.length > 0 ? trimmedVariant : null,
        category,
        status,
        productKind,
        salesUnit: salesUnit.trim().toLowerCase() || (category === 'Minuman' ? 'cup' : 'porsi'),
        sellingPriceOffline,
        sellingPriceOnline: sellingPriceOnline > 0 ? sellingPriceOnline : sellingPriceOffline,
        hpp: batchSummary.hppPerUnit,
        grossMargin: batchSummary.grossMarginPct,
        portionVolume: productToEdit?.portionVolume || 0,
        imageUrl: photoDataUrl || productToEdit?.imageUrl || '',
        yieldQuantity: batchSummary.yieldQuantity,
        yieldUnit: cleanYieldUnit,
        batchIngredientsCost: batchSummary.batchIngredientsCost,
        batchPackagingCost: batchSummary.batchPackagingCost,
        batchOperationalCost: batchSummary.batchOperationalCost,
        totalBatchCost: batchSummary.totalBatchCost,
        ingredientsCost: batchSummary.ingredientsCostPerUnit,
        packagingCost: batchSummary.packagingCostPerUnit,
        operationalCost: batchSummary.operationalCostPerUnit,
        recipe: finalRecipe,
        toppings: productKind === 'topping' ? toppings : [],
      };

      const saved = await onSave(finalProduct);
      if (saved !== false) {
        setIsEditConfirmOpen(false);
        onClose();
      } else {
        setIsEditConfirmOpen(false);
      }
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleSave = () => {
    if (!isValid || submitLockRef.current || isSubmitting) return;
    if (isEditing) {
      setIsEditConfirmOpen(true);
      return;
    }
    executeSaveProduct();
  };

  // Image upload & compression
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsProcessingImage(true);
      const compressed = await compressImageFile(file, 800, 800, 0.8);
      setPhotoDataUrl(compressed.dataUrl);
    } catch {
      // fallback
    } finally {
      setIsProcessingImage(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          className="bg-white w-full max-w-3xl rounded-[24px] sm:rounded-[28px] shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col overflow-hidden text-[#1C1635]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* ================================================================ */}
          {/* MODAL HEADER                                                     */}
          {/* ================================================================ */}
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
            <div>
              <h2 className="text-base sm:text-xl font-extrabold text-[#1C1635]">
                {isEditing ? 'Edit Produk' : 'Tambah Produk Baru'}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700 flex items-center justify-center transition-all cursor-pointer shrink-0 ml-2"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>

          {/* ================================================================ */}
          {/* TAB NAVIGATION / STEPPER                                         */}
          {/* ================================================================ */}
          <div className="bg-[#ECEAF8]/60 px-4 sm:px-6 py-2 border-b border-slate-200/60 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setActiveTab(1)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${activeTab === 1
                  ? 'bg-[#6C47FF] text-white shadow-xs'
                  : 'bg-white/80 text-slate-600 hover:text-[#1C1635]'
                  }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${activeTab === 1 ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                >
                  1
                </span>
                <span>Informasi Produk</span>
                {name.trim() && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab(2)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${activeTab === 2
                  ? 'bg-[#6C47FF] text-white shadow-xs'
                  : 'bg-white/80 text-slate-600 hover:text-[#1C1635]'
                  }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${activeTab === 2 ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                >
                  2
                </span>
                <span>Bahan Baku</span>
                {recipe.length > 0 && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab(3)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${activeTab === 3
                  ? 'bg-[#6C47FF] text-white shadow-xs'
                  : 'bg-white/80 text-slate-600 hover:text-[#1C1635]'
                  }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${activeTab === 3 ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                >
                  3
                </span>
                <span>Perhitungan HPP</span>
                {totalHpp > 0 && unpricedIngredients.length === 0 && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab(4)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${activeTab === 4
                  ? 'bg-[#6C47FF] text-white shadow-xs'
                  : 'bg-white/80 text-slate-600 hover:text-[#1C1635]'
                  }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${activeTab === 4 ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                >
                  4
                </span>
                <span>Harga Jual</span>
                {sellingPriceOffline > 0 && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
              </button>
            </div>
          </div>

          {/* ================================================================ */}
          {/* TAB CONTENTS (SCROLLABLE BODY)                                   */}
          {/* ================================================================ */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 bg-[#FAF9FD]">
            {/* -------------------------------------------------------------- */}
            {/* TAB 1: INFORMASI PRODUK                                        */}
            {/* -------------------------------------------------------------- */}
            {activeTab === 1 && (
              <div className="space-y-4 animate-in fade-in duration-150">
                {/* Nama Produk */}
                <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Nama Produk <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Udang Keju Spesial, Seblak Prasmanan"
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-semibold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all ${validationErrors.name ? 'border-red-400 bg-red-50/20' : 'border-slate-200 bg-white'
                      }`}
                  />
                  {validationErrors.name && (
                    <p className="text-[11px] font-semibold text-red-500 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" />
                      {validationErrors.name}
                    </p>
                  )}
                </div>

                {/* Varian Produk */}
                <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Varian <span className="font-normal text-slate-400">(opsional, maks 150 karakter)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={150}
                    value={variant}
                    onChange={(e) => setVariant(e.target.value)}
                    placeholder="Contoh: Original, Jumbo, 12rb"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all"
                  />
                </div>

                {/* Kategori & Jenis Produk */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Kategori */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col justify-between">
                    <label className="block text-xs font-bold text-slate-700 mb-2">
                      Kategori Produk <span className="text-red-500">*</span>
                    </label>
                    <CustomDropdown
                      options={categories}
                      value={category}
                      onChange={(cat) => handleCategorySelect(cat)}
                      searchable={true}
                      searchPlaceholder="Cari atau ketik nama kategori..."
                      allowAdd={true}
                      onAddNew={(newCat) => {
                        const added = addCategory(newCat);
                        handleCategorySelect(added);
                      }}
                      addLabel="Tambah Kategori"
                      icon={<UtensilsCrossed className="w-3.5 h-3.5 text-[#6C47FF]" />}
                      className="w-full"
                    />
                  </div>

                  {/* Jenis Produk */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
                    <label className="block text-xs font-bold text-slate-700 mb-2">
                      Jenis Produk <span className="text-red-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setProductKind('fixed')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${productKind === 'fixed'
                          ? 'bg-[#6C47FF] text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                      >
                        <Package className="w-3.5 h-3.5" />
                        <span>Produk Satuan</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setProductKind('topping')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${productKind === 'topping'
                          ? 'bg-[#6C47FF] text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Pilihan Topping</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Satuan & Status */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Satuan Penjualan
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {['porsi', 'cup', 'pcs', 'pack'].map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setSalesUnit(u)}
                          className={`py-2 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer ${salesUnit === u
                            ? 'bg-[#6C47FF] text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Status Ketersediaan
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['Tersedia', 'Stok Kritis', 'Pre-Order'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setStatus(st)}
                          className={`py-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${status === st
                            ? st === 'Tersedia'
                              ? 'bg-emerald-600 text-white'
                              : st === 'Stok Kritis'
                                ? 'bg-amber-600 text-white'
                                : 'bg-[#6C47FF] text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Foto Produk */}
                <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    Foto Produk <span className="text-slate-400 font-normal">(opsional)</span>
                  </label>
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                      {photoDataUrl ? (
                        <img src={photoDataUrl} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <UtensilsCrossed className="w-8 h-8 text-slate-300" />
                      )}
                    </div>
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isProcessingImage}
                          className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <UploadCloud className="w-4 h-4 text-[#6C47FF]" />
                          <span>{photoDataUrl ? 'Ganti Foto' : 'Unggah Foto'}</span>
                        </button>
                        {photoDataUrl && (
                          <button
                            type="button"
                            onClick={() => setPhotoDataUrl('')}
                            className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold transition-all cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        JPG atau PNG.
                      </p>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleImageFileChange}
                        className="hidden"
                      />
                    </div>
                  </div>
                </div>

                {/* Step Navigation Button */}
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab(2)}
                    className="px-5 py-2.5 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold transition-all flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <span>Lanjut ke Bahan Baku</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* -------------------------------------------------------------- */}
            {/* TAB 2: BAHAN BAKU & KOMPOSISI BATCH                            */}
            {/* -------------------------------------------------------------- */}
            {activeTab === 2 && (
              <div className="space-y-4 animate-in fade-in duration-150">
                {/* Batch Yield Section */}
                <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1C1635]">
                      Hasil Produksi per Batch <span className="text-red-500">*</span>
                    </span>
                    <span className="text-[11px] text-slate-400">Contoh: 50 pcs</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="batch-yield-qty-input"
                        className="block text-[11px] font-semibold text-slate-500 mb-1"
                      >
                        Jumlah Hasil
                      </label>
                      <input
                        id="batch-yield-qty-input"
                        type="number"
                        min="1"
                        step="any"
                        value={yieldQuantityStr}
                        onChange={(e) => {
                          const val = e.target.value;
                          setYieldNegative(val.includes('-'));
                          setYieldQuantityStr(val);
                        }}
                        placeholder="50"
                        className={`w-full px-3.5 py-2 rounded-xl border text-sm font-extrabold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 ${
                          validationErrors.yieldQuantity
                            ? 'border-red-400 bg-red-50/20'
                            : 'border-slate-200 bg-slate-50/60 focus:bg-white'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Satuan Hasil
                      </label>
                      <CustomDropdown
                        options={Array.from(new Set([...YIELD_UNITS, yieldUnit].filter(Boolean)))}
                        value={yieldUnit}
                        onChange={setYieldUnit}
                        allowAdd
                        onAddNew={(u) => {
                          const trimmed = u.trim().toLowerCase();
                          if (trimmed) setYieldUnit(trimmed);
                        }}
                        addLabel="+ Satuan"
                        className="w-full"
                        triggerClassName="w-full justify-between py-2.5 px-3.5 rounded-xl bg-slate-50/60 border-slate-200 text-xs font-bold"
                      />
                    </div>
                  </div>

                  {validationErrors.yieldQuantity && (
                    <p className="text-[11px] font-semibold text-red-500 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {validationErrors.yieldQuantity}
                    </p>
                  )}
                </div>

                {/* Header Section Bahan Baku */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
                  <div className="text-xs font-bold text-[#1C1635]">
                    Komposisi Bahan Baku ({recipe.length})
                    {productKind === 'fixed' && <span className="text-red-500 ml-0.5">*</span>}
                    {recipe.length > 0 && (
                      <span className="ml-2 text-[#6C47FF] font-extrabold tabular-nums">
                        · Rp {formatRupiah(rawIngredientsCost)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => handleOpenQuickAddIngredient(null)}
                      className="flex-1 sm:flex-initial px-3 py-2 rounded-xl bg-[#ECEAF8] hover:bg-[#DFDAF6] text-[#3C21B7] text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Bahan Baku</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAddRecipeRow()}
                      className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Baris</span>
                    </button>
                  </div>
                </div>

                {/* Validation alerts */}
                {validationErrors.recipe && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                    <span>{validationErrors.recipe}</span>
                  </div>
                )}
                {validationErrors.recipeQty && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                    <span>{validationErrors.recipeQty}</span>
                  </div>
                )}
                {validationErrors.recipeUnit && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                    <span>{validationErrors.recipeUnit}</span>
                  </div>
                )}

                {/* Scannable List of Recipe Ingredients */}
                {recipe.length > 0 ? (
                  <div className="space-y-2.5">
                    {recipe.map((row, idx) => {
                      const master = ingredientsMap.get(row.ingredientId);
                      const baseUnit = master
                        ? normalizeUnit(master.baseUnit || master.unit) || master.unit
                        : normalizeUnit(row.baseUnit || row.unit);
                      const compatibleUnits = baseUnit ? getCompatibleUnits(baseUnit) : [];
                      const unitOptions =
                        row.unit && !compatibleUnits.includes(normalizeUnit(row.unit))
                          ? [row.unit, ...compatibleUnits]
                          : compatibleUnits;

                      const purchasePriceDisplay = master
                        ? formatUnitCost(master.purchasePrice ?? master.unitPrice)
                        : '';
                      const purchaseQtyDisplay = master ? (master.purchaseQuantity ?? 1) : 1;
                      const purchaseUnitDisplay = master
                        ? normalizeUnit(master.purchaseUnit || master.unit) || baseUnit
                        : '';

                      return (
                        <div
                          key={`${row.ingredientId || 'new'}-${idx}`}
                          className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-xs space-y-2.5"
                        >
                          {/* Row 1: Ingredient Selector + Edit Harga + Hapus */}
                          <div className="flex items-center gap-2">
                            <div className="flex-1 min-w-0">
                              <CustomDropdown
                                options={ingredientDropdownOptions}
                                value={master ? master.id : ''}
                                onChange={(ingId) => handleSelectMasterIngredient(idx, ingId)}
                                placeholder={
                                  row.name
                                    ? `${row.name} (pilih dari Master)`
                                    : 'Pilih bahan baku...'
                                }
                                searchable
                                searchPlaceholder="Cari bahan baku..."
                                allowAdd
                                addLabel="Tambah Bahan Baku"
                                onRequestAddModal={(draft) => handleOpenQuickAddIngredient(idx, draft)}
                                className="w-full"
                                triggerClassName="w-full justify-between py-2 px-3 rounded-xl border-slate-200 text-xs font-bold"
                              />
                            </div>

                            {master && (
                              <button
                                type="button"
                                onClick={() => setIngredientForPriceEdit(master)}
                                className="px-2.5 py-2 rounded-xl bg-[#ECEAF8] hover:bg-[#DFDAF6] text-[#3C21B7] text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                                title={`Perbarui harga ${master.name}`}
                              >
                                <TrendingUp className="w-3.5 h-3.5" />
                                <span>Edit Harga</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleRemoveRecipeRow(idx)}
                              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-400 hover:text-red-500 flex items-center justify-center transition-all cursor-pointer shrink-0"
                              title="Hapus bahan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Row 2: Quantity + Unit | Master Reference Price | Usage Cost */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                                Jumlah:
                              </span>
                              <input
                                type="number"
                                min="0.001"
                                step="any"
                                value={row.quantity || ''}
                                onChange={(e) =>
                                  handleUpdateRecipeRow(idx, 'quantity', parseFloat(e.target.value) || 0)
                                }
                                placeholder="0"
                                className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-center text-[#1C1635] focus:outline-none focus:ring-1 focus:ring-[#6C47FF]"
                              />
                              <div className="w-24">
                                <CustomDropdown
                                  options={unitOptions}
                                  value={row.unit}
                                  onChange={(val) => handleUpdateRecipeRow(idx, 'unit', val)}
                                  disabled={!master && unitOptions.length === 0}
                                  compact
                                  className="w-full"
                                />
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-4 text-xs">
                              <div className="text-slate-500 tabular-nums">
                                <span className="text-[11px]">Acuan: </span>
                                <span className="font-semibold text-slate-700">
                                  {master
                                    ? `Rp ${purchasePriceDisplay}/${
                                        purchaseQtyDisplay !== 1 ? `${formatUnitCost(purchaseQtyDisplay)} ` : ''
                                      }${purchaseUnitDisplay}`
                                    : '-'}
                                </span>
                              </div>

                              <div className="text-right tabular-nums">
                                <span className="text-[11px] text-slate-500">Biaya: </span>
                                <span className="font-extrabold text-[#1C1635]">
                                  Rp {formatRupiah(row.subtotal)}
                                </span>
                              </div>
                            </div>
                          </div>

                          {row.unitMismatchError && (
                            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold flex items-center gap-1.5">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{row.unitMismatchError}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl p-7 border border-slate-200/80 text-center space-y-2.5">
                    <UtensilsCrossed className="w-7 h-7 text-slate-300 mx-auto" />
                    <p className="text-xs font-semibold text-slate-600">Belum ada bahan komposisi</p>
                    <button
                      type="button"
                      onClick={() => handleAddRecipeRow()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Baris</span>
                    </button>
                  </div>
                )}

                {/* ---------------------------------------------------------- */}
                {/* SPECIAL SECTION: PILIHAN TOPPING (SEBLAK PRASMANAN)        */}
                {/* ---------------------------------------------------------- */}
                {productKind === 'topping' && (
                  <div className="space-y-4 pt-4 border-t border-slate-200">
                    <div className="bg-white rounded-2xl p-4 border border-amber-200/80 bg-amber-50/20 shadow-xs flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-extrabold text-amber-950 flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-amber-600" />
                          <span>Daftar Pilihan Topping</span>
                        </h4>

                      </div>

                      <button
                        type="button"
                        onClick={handleAddTopping}
                        className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah Topping</span>
                      </button>
                    </div>

                    {validationErrors.toppings && (
                      <p className="text-xs font-semibold text-red-500">{validationErrors.toppings}</p>
                    )}
                    {validationErrors.toppingsDetail && (
                      <p className="text-xs font-semibold text-red-500">{validationErrors.toppingsDetail}</p>
                    )}

                    {toppings.length > 0 && (
                      <div className="space-y-3">
                        {toppings.map((top, tIdx) => (
                          <div
                            key={top.id}
                            className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-xs space-y-3"
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                              {/* Nama Topping */}
                              <div className="sm:col-span-4">
                                <label className="text-[10px] font-bold text-slate-500 block mb-1">
                                  Nama Topping
                                </label>
                                <input
                                  type="text"
                                  value={top.name}
                                  onChange={(e) => handleUpdateTopping(tIdx, { name: e.target.value })}
                                  placeholder="Contoh: Sosis, Kerupuk, Bakso"
                                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                                />
                              </div>

                              {/* Satuan */}
                              <div className="sm:col-span-2">
                                <label className="text-[10px] font-bold text-slate-500 block mb-1">
                                  Satuan
                                </label>
                                <input
                                  type="text"
                                  value={top.unit}
                                  onChange={(e) => handleUpdateTopping(tIdx, { unit: e.target.value })}
                                  placeholder="pcs"
                                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-center"
                                />
                              </div>

                              {/* Modal HPP Topping */}
                              <div className="sm:col-span-2">
                                <label className="text-[10px] font-bold text-slate-500 block mb-1">
                                  Modal HPP (Rp)
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  value={top.hpp || ''}
                                  onChange={(e) =>
                                    handleUpdateTopping(tIdx, { hpp: parseFloat(e.target.value) || 0 })
                                  }
                                  placeholder="0"
                                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-right text-[#1C1635]"
                                />
                              </div>

                              {/* Harga Jual Topping */}
                              <div className="sm:col-span-3">
                                <label className="text-[10px] font-bold text-slate-500 block mb-1">
                                  Harga Jual (Rp)
                                </label>
                                <input
                                  type="text"
                                  value={formatRupiah(top.sellingPrice)}
                                  onChange={(e) =>
                                    handleUpdateTopping(tIdx, { sellingPrice: parseNum(e.target.value) })
                                  }
                                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-right text-[#1C1635]"
                                />
                              </div>

                              {/* Delete */}
                              <div className="sm:col-span-1 flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveTopping(tIdx)}
                                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-400 hover:text-red-500 transition-all cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* HPP & Margin calculation per topping */}
                            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                              <div className="flex items-center gap-3 text-slate-500">
                                <span>
                                  HPP Topping: <strong className="text-slate-700">Rp {formatRupiah(top.hpp)}</strong>
                                </span>
                                <span>
                                  Laba: <strong className="text-emerald-600">Rp {formatRupiah(top.sellingPrice - top.hpp)}</strong>
                                </span>
                              </div>
                              <label className="flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-slate-700">
                                <input
                                  type="checkbox"
                                  checked={top.isActive}
                                  onChange={(e) => handleUpdateTopping(tIdx, { isActive: e.target.checked })}
                                  className="rounded text-[#6C47FF] focus:ring-0"
                                />
                                <span>Topping Aktif</span>
                              </label>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Step Navigation Button */}
                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab(1)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Kembali</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab(3)}
                    className="px-5 py-2.5 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold transition-all flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <span>Lanjut ke Perhitungan HPP</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* -------------------------------------------------------------- */}
            {/* TAB 3: PERHITUNGAN HPP                                         */}
            {/* -------------------------------------------------------------- */}
            {activeTab === 3 && (
              <div className="space-y-4 animate-in fade-in duration-150">
                {/* Warning if any ingredient has price Rp0 */}
                {unpricedIngredients.length > 0 && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold space-y-1">
                    <div className="flex items-center gap-2 text-amber-700 font-bold">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Biaya Bahan Baku Belum Diisi</span>
                    </div>
                    <p className="text-amber-800">
                      Bahan berikut memiliki biaya Rp0: <strong>{unpricedIngredients.join(', ')}</strong>.
                      Lengkapi biaya satuan bahan pada Tab Komposisi agar perhitungan HPP akurat.
                    </p>
                  </div>
                )}

                {/* HPP Breakdown Cards (Per 1 Batch Produksi) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80">
                    <span className="text-[11px] font-semibold text-slate-500 block">
                      Bahan Baku ({recipe.length} bahan)
                    </span>
                    <span className="text-base font-bold text-slate-800 mt-1 block tabular-nums">
                      Rp {formatRupiah(rawIngredientsCost)}
                    </span>
                  </div>

                  <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-xs">
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      Kemasan Batch (Rp)
                    </label>
                    <input
                      type="text"
                      value={
                        packagingNegative
                          ? `-${formatRupiah(Math.abs(batchPackagingCost))}`
                          : formatRupiah(batchPackagingCost)
                      }
                      onChange={(e) =>
                        handleCurrencyInputChange(e.target.value, setPackagingCostStr, setPackagingNegative)
                      }
                      placeholder="0"
                      className={`w-full px-3 py-1.5 rounded-xl border text-sm font-extrabold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 ${
                        packagingNegative || batchPackagingCost < 0 ? 'border-red-400 bg-red-50/20' : 'border-slate-200'
                      }`}
                    />
                  </div>

                  <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-xs">
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      Operasional Batch (Rp)
                    </label>
                    <input
                      type="text"
                      value={
                        operationalNegative
                          ? `-${formatRupiah(Math.abs(batchOperationalCost))}`
                          : formatRupiah(batchOperationalCost)
                      }
                      onChange={(e) =>
                        handleCurrencyInputChange(e.target.value, setOperationalCostStr, setOperationalNegative)
                      }
                      placeholder="0"
                      className={`w-full px-3 py-1.5 rounded-xl border text-sm font-extrabold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 ${
                        operationalNegative || batchOperationalCost < 0 ? 'border-red-400 bg-red-50/20' : 'border-slate-200'
                      }`}
                    />
                  </div>
                </div>

                {validationErrors.hppCost && (
                  <p className="text-xs font-semibold text-red-500 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {validationErrors.hppCost}
                  </p>
                )}

                {/* Total HPP Hero Card (Clear Hierarchy: HPP per unit primary, Batch secondary) */}
                <div className="bg-gradient-to-br from-[#3C21B7] to-[#1C1635] text-white rounded-2xl p-5 shadow-md space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-semibold text-white/75 block">
                        HPP {productKind === 'topping' ? 'Porsi Dasar' : `per ${batchSummary.yieldUnit}`}
                      </span>
                      <div className="mt-0.5 flex items-baseline gap-2.5 flex-wrap">
                        <span className="text-3xl font-extrabold text-white tabular-nums">
                          Rp {formatRupiah(totalHpp)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            unpricedIngredients.length === 0 && !validationErrors.recipeUnit
                              ? 'bg-emerald-500/25 text-emerald-200'
                              : 'bg-amber-500/25 text-amber-200'
                          }`}
                        >
                          {unpricedIngredients.length === 0 && !validationErrors.recipeUnit
                            ? 'Valid'
                            : 'Periksa Bahan'}
                        </span>
                      </div>
                    </div>

                    <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
                      <Calculator className="w-5 h-5 text-white" />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-6 gap-y-1 pt-2.5 border-t border-white/15 text-xs text-white/80 tabular-nums">
                    <span>
                      Total Batch: <strong className="text-white">Rp {formatRupiah(totalBatchCost)}</strong>
                    </span>
                    <span>
                      Hasil: <strong className="text-white">{batchSummary.yieldQuantity} {batchSummary.yieldUnit}</strong>
                    </span>
                  </div>
                </div>

                {/* Step Navigation Button */}
                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab(2)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Kembali</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab(4)}
                    className="px-5 py-2.5 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold transition-all flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <span>Lanjut ke Harga Jual</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* -------------------------------------------------------------- */}
            {/* TAB 4: HARGA JUAL & KEUNTUNGAN                                 */}
            {/* -------------------------------------------------------------- */}
            {activeTab === 4 && (
              <div className="space-y-4 animate-in fade-in duration-150">
                {/* Calculator Recommendation Card */}
                <div className="bg-[#F7F4FF] rounded-2xl p-4 border border-[#6C47FF]/20 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#6C47FF]/10">
                    <div className="flex items-center gap-2">
                      <Calculator className="w-4 h-4 text-[#6C47FF]" />
                      <h4 className="text-xs sm:text-sm font-extrabold text-[#1C1635]">
                        Rekomendasi Harga Jual
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold text-[#3C21B7] tabular-nums">
                      HPP: Rp {formatRupiah(totalHpp)}/{batchSummary.yieldUnit}
                    </span>
                  </div>

                  {/* Inputs: Target Margin (%) & Komisi Online (%) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Target Margin (%)
                      </label>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <input
                          type="number"
                          min="1"
                          max="99"
                          step="1"
                          value={calcTargetMarginInput}
                          onChange={(e) => {
                            setCalcTargetMarginInput(e.target.value);
                            setCalcAppliedNotice(null);
                          }}
                          className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-extrabold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                        />
                        {TARGET_MARGIN_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setCalcTargetMarginInput(String(preset));
                              setCalcAppliedNotice(null);
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              calcTargetMarginInput === String(preset)
                                ? 'bg-[#6C47FF] text-white border-[#6C47FF]'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-[#6C47FF]/40'
                            }`}
                          >
                            {preset}%
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Komisi Online (%)
                      </label>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <input
                          type="number"
                          min="0"
                          max="99"
                          step="1"
                          value={calcOnlineCommissionInput}
                          onChange={(e) => {
                            setCalcOnlineCommissionInput(e.target.value);
                            setCalcAppliedNotice(null);
                          }}
                          className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-extrabold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                        />
                        {[0, 15, 20, 25].map((comm) => (
                          <button
                            key={comm}
                            type="button"
                            onClick={() => {
                              setCalcOnlineCommissionInput(String(comm));
                              setCalcAppliedNotice(null);
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              calcOnlineCommissionInput === String(comm)
                                ? 'bg-[#3C21B7] text-white border-[#3C21B7]'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-[#3C21B7]/40'
                            }`}
                          >
                            {comm}%
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {priceRecommendation.isValid ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="bg-white rounded-xl p-3 border border-slate-200/80 space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-slate-600">Offline</span>
                            <span className="font-semibold text-emerald-700">
                              Margin {priceRecommendation.actualOfflineMarginPct}%
                            </span>
                          </div>
                          <div className="text-base font-extrabold text-[#1C1635] tabular-nums">
                            Rp {formatRupiah(priceRecommendation.recommendedOfflinePrice)} / {batchSummary.yieldUnit}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            Laba: <strong className="text-emerald-700">Rp {formatRupiah(priceRecommendation.offlineProfit)}</strong>/{batchSummary.yieldUnit} · <strong className="text-emerald-700">Rp {formatRupiah(priceRecommendation.estimatedBatchProfitOffline)}</strong>/batch
                          </div>
                        </div>

                        <div className="bg-white rounded-xl p-3 border border-slate-200/80 space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-slate-600">Online</span>
                            <span className="font-semibold text-indigo-700">
                              Margin {priceRecommendation.actualOnlineNetMarginPct}%
                            </span>
                          </div>
                          <div className="text-base font-extrabold text-[#3C21B7] tabular-nums">
                            Rp {formatRupiah(priceRecommendation.recommendedOnlinePrice)} / {batchSummary.yieldUnit}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            Laba: <strong className="text-[#3C21B7]">Rp {formatRupiah(priceRecommendation.onlineNetProfit)}</strong>/{batchSummary.yieldUnit} · <strong className="text-[#3C21B7]">Rp {formatRupiah(priceRecommendation.estimatedBatchNetProfitOnline)}</strong>/batch
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={calcIncludeOnline}
                            onChange={(e) => setCalcIncludeOnline(e.target.checked)}
                            className="rounded text-[#6C47FF] focus:ring-0"
                          />
                          <span>Sertakan harga online</span>
                        </label>

                        <button
                          type="button"
                          onClick={handleApplyRecommendedPrice}
                          className="px-4 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold shadow-xs transition cursor-pointer shrink-0"
                        >
                          Terapkan Harga
                        </button>
                      </div>

                      {calcAppliedNotice && (
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{calcAppliedNotice}</span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>{priceRecommendation.error}</span>
                    </div>
                  )}
                </div>

                {productKind === 'topping' && (
                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-[11px] text-amber-900">
                    Untuk produk bertipe <strong>Topping</strong>, harga jual per pilihan topping diatur pada <strong>Tab 2 (Daftar Pilihan Topping)</strong>.
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Harga Jual Offline (Dine-in / Kasir Utama) */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Harga Jual Kasir / Dine-in {productKind === 'fixed' && <span className="text-red-500">*</span>}
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                        Rp
                      </span>
                      <input
                        type="text"
                        value={
                          offlineNegative
                            ? `-${formatRupiah(Math.abs(sellingPriceOffline))}`
                            : formatRupiah(sellingPriceOffline)
                        }
                        onChange={(e) =>
                          handleCurrencyInputChange(
                            e.target.value,
                            setSellingPriceOfflineStr,
                            setOfflineNegative
                          )
                        }
                        placeholder="0"
                        className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-extrabold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] ${validationErrors.price ? 'border-red-400 bg-red-50/20' : 'border-slate-200 bg-white'
                          }`}
                      />
                    </div>
                    {validationErrors.price && (
                      <p className="text-[11px] font-semibold text-red-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        {validationErrors.price}
                      </p>
                    )}
                  </div>

                  {/* Harga Jual Online (GoFood / GrabFood) */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Harga Jual Online (GoFood / GrabFood) <span className="text-slate-400 font-normal">(opsional)</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                        Rp
                      </span>
                      <input
                        type="text"
                        value={
                          onlineNegative
                            ? `-${formatRupiah(Math.abs(sellingPriceOnline))}`
                            : sellingPriceOnlineStr.trim() === ''
                              ? ''
                              : formatRupiah(sellingPriceOnline)
                        }
                        onChange={(e) =>
                          handleCurrencyInputChange(
                            e.target.value,
                            setSellingPriceOnlineStr,
                            setOnlineNegative,
                            true
                          )
                        }
                        placeholder="Samakan dgn offline jika kosong"
                        className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm font-extrabold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] ${
                          validationErrors.onlinePrice ? 'border-red-400 bg-red-50/20' : 'border-slate-200 bg-white'
                        }`}
                      />
                    </div>
                    {validationErrors.onlinePrice && (
                      <p className="text-[11px] font-semibold text-red-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        {validationErrors.onlinePrice}
                      </p>
                    )}
                  </div>
                </div>

                {/* Perbandingan Harga Jual vs HPP & Margin Card */}
                <div
                  className={`rounded-2xl p-5 border shadow-xs transition-all ${sellingPriceOffline > 0 && grossProfit < 0
                    ? 'bg-red-50/80 border-red-200 text-red-950'
                    : 'bg-white border-slate-200/80'
                    }`}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-600">Analisis Keuntungan Kotor</span>
                    {sellingPriceOffline > 0 && totalHpp > 0 && (
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${grossProfit >= 0
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-red-100 text-red-800 animate-pulse'
                          }`}
                      >
                        {grossProfit >= 0 ? `Margin: ${grossMarginPct}%` : 'Rugi / Margin Negatif'}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">Harga Jual</span>
                      <span className="text-sm font-extrabold text-[#1C1635]">
                        Rp {formatRupiah(sellingPriceOffline)}
                      </span>
                    </div>

                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">Total HPP</span>
                      <span className="text-sm font-extrabold text-slate-700">
                        Rp {formatRupiah(totalHpp)}
                      </span>
                    </div>

                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">Laba Kotor / {batchSummary.yieldUnit}</span>
                      <span
                        className={`text-sm font-extrabold ${grossProfit >= 0 ? 'text-emerald-600' : 'text-red-600'
                          }`}
                      >
                        {grossProfit >= 0 ? '+' : ''}Rp {formatRupiah(grossProfit)}
                      </span>
                      {batchSummary.yieldQuantity > 1 && (
                        <span className="block text-[10px] text-slate-500 font-semibold">
                          Batch ({batchSummary.yieldQuantity}): {estimatedBatchProfitOffline >= 0 ? '+' : ''}Rp {formatRupiah(estimatedBatchProfitOffline)}
                        </span>
                      )}
                    </div>

                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">Status Margin</span>
                      <span className="text-xs font-bold text-slate-700">
                        {sellingPriceOffline <= 0
                          ? 'Belum diisi'
                          : grossProfit < 0
                            ? 'Harga Di Bawah HPP'
                            : grossMarginPct >= 50
                              ? 'Sangat Sehat (>=50%)'
                              : 'Cukup (<50%)'}
                      </span>
                    </div>
                  </div>

                  {sellingPriceOffline > 0 && grossProfit < 0 && (
                    <div className="mt-3 p-2.5 rounded-xl bg-red-100/70 border border-red-200 text-xs font-bold text-red-700 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        Peringatan: Harga jual lebih rendah dari total HPP! Usaha akan merugi Rp {formatRupiah(Math.abs(grossProfit))} per porsi.
                      </span>
                    </div>
                  )}
                </div>

                {/* Step Navigation Button */}
                <div className="flex justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab(3)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Kembali</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ================================================================ */}
          {/* MODAL FOOTER                                                     */}
          {/* ================================================================ */}
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-white border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            {/* Inline validation status info */}
            <div className="min-w-0">
              {!isValid ? (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                  <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="truncate">
                    {validationErrors.name ||
                      validationErrors.yieldQuantity ||
                      validationErrors.recipe ||
                      validationErrors.recipeQty ||
                      validationErrors.recipeUnit ||
                      validationErrors.unpriced ||
                      validationErrors.hppCost ||
                      validationErrors.price ||
                      validationErrors.onlinePrice ||
                      validationErrors.toppings ||
                      validationErrors.toppingsDetail ||
                      'Data belum lengkap'}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="truncate">Data produk dan komposisi resep sudah valid.</span>
                </div>
              )}
            </div>

            {/* Buttons: Batal & Simpan Produk */}
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all cursor-pointer text-center"
              >
                Batal
              </button>

              <button
                type="button"
                disabled={!isValid || isSubmitting}
                onClick={handleSave}
                className={`w-full sm:w-auto px-6 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2 ${
                  isValid && !isSubmitting
                    ? 'bg-[#6C47FF] hover:bg-[#5835E5] text-white shadow-[#6C47FF]/25 cursor-pointer'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span className="truncate">
                  {isSubmitting
                    ? 'Menyimpan...'
                    : isEditing
                      ? 'Simpan Perubahan'
                      : 'Simpan Produk'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Quick-Add Master Bahan Baku Modal */}
      <IngredientFormModal
        isOpen={isQuickAddIngOpen}
        onClose={() => {
          setIsQuickAddIngOpen(false);
          setQuickAddRowIndex(null);
          setQuickAddInitialName('');
        }}
        ingredientToEdit={null}
        existingCategories={Array.from(
          new Set(ingredients.map((i) => i.category || 'Bahan Baku').filter(Boolean))
        )}
        initialName={quickAddInitialName}
        zIndexClass="z-[60]"
        onSave={handleSaveQuickIngredient}
      />

      {/* Inline Master Bahan Baku Price Update Modal */}
      <IngredientPriceUpdateModal
        isOpen={!!ingredientForPriceEdit}
        onClose={() => setIngredientForPriceEdit(null)}
        ingredient={ingredientForPriceEdit}
        products={storeProducts}
        zIndexClass="z-[60]"
        onSavePrice={handleSaveIngredientPriceFromForm}
      />

      {/* Edit Product Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isEditConfirmOpen}
        variant="primary"
        title="Simpan perubahan?"
        itemName={name.trim()}
        message="Pastikan perubahan data produk sudah sesuai."
        confirmLabel="Ya, simpan"
        cancelLabel="Tidak, kembali"
        isLoading={isSubmitting}
        zIndexClass="z-[70]"
        onCancel={() => setIsEditConfirmOpen(false)}
        onConfirm={executeSaveProduct}
      />
    </>
  );
};
