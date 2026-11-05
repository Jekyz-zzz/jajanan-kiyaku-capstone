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
} from 'lucide-react';
import {
  ProductItem,
  ProductCategory,
  ProductKind,
  ProductTopping,
  RecipeIngredient,
  DEFAULT_PRODUCT_CATEGORIES,
} from '../../data/productHppData';
import { inventoryStore, UnifiedIngredientItem } from '../../data/inventoryStore';
import { calculateUsageCost } from '../../data/productStore';
import { compressImageFile } from '../../utils/imageCompressor';
import { IngredientFormModal } from '../inventaris/IngredientFormModal';
import { IngredientSearchableDropdown } from './IngredientSearchableDropdown';
import { CustomDropdown } from '../common/CustomDropdown';
import { useProductCategories } from '../../hooks/useProductCategories';

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  productToEdit: ProductItem | null;
  onSave: (product: ProductItem) => void;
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Active section tab
  const [activeTab, setActiveTab] = useState<TabSection>(1);

  // Live ingredients & processed materials list from inventoryStore
  const [inventoryIngredients, setInventoryIngredients] = useState<UnifiedIngredientItem[]>(() =>
    inventoryStore.getAllUnifiedIngredients()
  );

  // Subscribe to inventory changes so new ingredients or price updates are reactive
  useEffect(() => {
    const unsub = inventoryStore.subscribe(() => {
      setInventoryIngredients(inventoryStore.getAllUnifiedIngredients());
    });
    return unsub;
  }, []);

  // Quick modal to add new ingredient directly into Inventaris without losing product form state
  const [isAddIngredientModalOpen, setIsAddIngredientModalOpen] = useState(false);
  const [targetForNewIngredient, setTargetForNewIngredient] = useState<'recipe' | 'topping'>('recipe');
  const [activeToppingIndexForNewIng, setActiveToppingIndexForNewIng] = useState<number | null>(null);

  // ==========================================================================
  // 1. INFORMASI PRODUK
  // ==========================================================================
  const { categories, addCategory } = useProductCategories();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Makanan');
  const [productKind, setProductKind] = useState<ProductKind>('fixed');
  const [salesUnit, setSalesUnit] = useState('porsi');
  const [status, setStatus] = useState<ProductItem['status']>('Tersedia');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [isProcessingImage, setIsProcessingImage] = useState(false);

  // ==========================================================================
  // 2. BAHAN BAKU & KOMPOSISI
  // ==========================================================================
  // Recipe ingredients (mandatory >= 1 for both fixed and base portion of topping)
  const [recipe, setRecipe] = useState<RecipeIngredient[]>([]);

  // Selected ingredient ID in dropdown to add
  const [selectedIngredientToAdd, setSelectedIngredientToAdd] = useState<string>('');

  // Topping list (specifically for productKind === 'topping')
  const [toppings, setToppings] = useState<ProductTopping[]>([]);

  // ==========================================================================
  // 3. PERHITUNGAN HPP
  // ==========================================================================
  const [packagingCostStr, setPackagingCostStr] = useState('0');
  const [operationalCostStr, setOperationalCostStr] = useState('0');

  // ==========================================================================
  // 4. HARGA JUAL
  // ==========================================================================
  const [sellingPriceOfflineStr, setSellingPriceOfflineStr] = useState('0');
  const [sellingPriceOnlineStr, setSellingPriceOnlineStr] = useState('0');

  // Helper numeric parser
  const parseNum = (val: string): number => {
    if (!val || val.trim() === '') return 0;
    const clean = val.replace(/\D/g, '');
    const num = parseInt(clean, 10);
    return isNaN(num) ? 0 : num;
  };

  // Helper format currency
  const formatRupiah = (val: number): string => {
    return new Intl.NumberFormat('id-ID').format(val || 0);
  };

  // ==========================================================================
  // RESET / INITIALIZE FORM WHEN MODAL OPENS
  // ==========================================================================
  useEffect(() => {
    if (isOpen) {
      setActiveTab(1);
      setSelectedIngredientToAdd('');

      if (productToEdit) {
        setName(productToEdit.name);
        setCategory((productToEdit.category as ProductCategory) || 'Makanan');
        setProductKind(productToEdit.productKind || 'fixed');
        setSalesUnit(productToEdit.salesUnit || 'porsi');
        setStatus(productToEdit.status || 'Tersedia');
        setPhotoDataUrl(productToEdit.imageUrl || '');

        // Rehydrate recipe with live ingredient prices
        const freshIngredients = inventoryStore.getIngredients();
        const rehydratedRecipe = (productToEdit.recipe || []).map((rec) => {
          const inv = freshIngredients.find((i) => i.id === rec.ingredientId);
          const costPerUnit = inv ? inv.unitPrice : rec.costPerUnit;
          const invUnit = inv ? inv.unit : rec.unit;
          const subtotal = Math.round(calculateUsageCost(costPerUnit, invUnit, rec.quantity, rec.unit));
          return {
            ...rec,
            name: inv ? inv.name : rec.name,
            costPerUnit,
            subtotal,
          };
        });
        setRecipe(rehydratedRecipe);

        // Rehydrate toppings
        const rehydratedToppings = (productToEdit.toppings || []).map((top) => {
          if (!top.ingredientId) return top;
          const inv = freshIngredients.find((i) => i.id === top.ingredientId);
          const unitPrice = inv ? inv.unitPrice : 0;
          const invUnit = inv ? inv.unit : (top.ingredientUnit || 'pcs');
          const dosage = top.quantity || 1;
          const dosageUnit = top.ingredientUnit || invUnit;
          const hpp = Math.round(calculateUsageCost(unitPrice, invUnit, dosage, dosageUnit));
          return {
            ...top,
            ingredientName: inv ? inv.name : top.ingredientName,
            hpp: hpp > 0 ? hpp : top.hpp,
          };
        });
        setToppings(rehydratedToppings);

        setPackagingCostStr(String(productToEdit.packagingCost || 0));
        setOperationalCostStr(String(productToEdit.operationalCost || 0));
        setSellingPriceOfflineStr(String(productToEdit.sellingPriceOffline || 0));
        setSellingPriceOnlineStr(String(productToEdit.sellingPriceOnline || 0));
      } else if (initialDraft) {
        // Pre-fill from AI Recommendation draft
        setName(initialDraft.name || '');
        setCategory((initialDraft.category as ProductCategory) || 'Makanan');
        setProductKind(initialDraft.productKind || 'fixed');
        setSalesUnit(initialDraft.salesUnit || 'porsi');
        setStatus('Tersedia');
        setPhotoDataUrl('');
        setPackagingCostStr(String(initialDraft.packagingCost || 500));
        setOperationalCostStr(String(initialDraft.operationalCost || 500));
        setSellingPriceOfflineStr(String(initialDraft.sellingPriceOffline || 0));
        setSellingPriceOnlineStr(String(initialDraft.sellingPriceOnline || 0));

        // Auto-match ingredients from inventory based on product name
        const freshIngredients = inventoryStore.getIngredients();
        const autoRecipe: RecipeIngredient[] = [];
        const lowerName = (initialDraft.name || '').toLowerCase();

        freshIngredients.forEach((ing) => {
          const ingLower = ing.name.toLowerCase();
          if (
            (lowerName.includes('dimsum') && (ingLower.includes('dimsum') || ingLower.includes('keju') || ingLower.includes('saus'))) ||
            (lowerName.includes('udang') && (ingLower.includes('udang') || ingLower.includes('keju') || ingLower.includes('tepung'))) ||
            (lowerName.includes('takoyaki') && (ingLower.includes('takoyaki') || ingLower.includes('udang') || ingLower.includes('saus'))) ||
            (lowerName.includes('matcha') && (ingLower.includes('matcha') || ingLower.includes('susu') || ingLower.includes('cup'))) ||
            (lowerName.includes('cokelat') && (ingLower.includes('cokelat') || ingLower.includes('susu') || ingLower.includes('cup'))) ||
            (lowerName.includes('cireng') && (ingLower.includes('tepung') || ingLower.includes('minyak') || ingLower.includes('bumbu')))
          ) {
            let defaultQty = 1;
            let defaultUnit = ing.unit;
            if (ing.unit === 'kg') {
              defaultQty = 50;
              defaultUnit = 'gram';
            } else if (ing.unit === 'liter' || ing.unit === 'l') {
              defaultQty = 50;
              defaultUnit = 'ml';
            }
            const subtotal = Math.round(calculateUsageCost(ing.unitPrice, ing.unit, defaultQty, defaultUnit));
            autoRecipe.push({
              ingredientId: ing.id,
              name: ing.name,
              quantity: defaultQty,
              unit: defaultUnit,
              costPerUnit: ing.unitPrice,
              subtotal,
            });
          }
        });

        // If no keyword match found, attach the first ingredient from inventory so recipe isn't empty
        if (autoRecipe.length === 0 && freshIngredients.length > 0) {
          const first = freshIngredients[0];
          autoRecipe.push({
            ingredientId: first.id,
            name: first.name,
            quantity: first.unit === 'kg' ? 50 : 1,
            unit: first.unit === 'kg' ? 'gram' : first.unit,
            costPerUnit: first.unitPrice,
            subtotal: Math.round(calculateUsageCost(first.unitPrice, first.unit, first.unit === 'kg' ? 50 : 1, first.unit === 'kg' ? 'gram' : first.unit)),
          });
        }

        setRecipe(autoRecipe);
        setToppings([]);
      } else {
        // Fresh blank product
        setName('');
        setCategory('Makanan');
        setProductKind('fixed');
        setSalesUnit('porsi');
        setStatus('Tersedia');
        setPhotoDataUrl('');
        setRecipe([]);
        setToppings([]);
        setPackagingCostStr('0');
        setOperationalCostStr('0');
        setSellingPriceOfflineStr('0');
        setSellingPriceOnlineStr('0');
      }
    }
  }, [isOpen, productToEdit, initialDraft]);

  // When category changes, set default salesUnit if untouched
  const handleCategorySelect = (newCat: ProductCategory) => {
    setCategory(newCat);
    if (!productToEdit) {
      setSalesUnit(newCat === 'Minuman' ? 'cup' : 'porsi');
    }
  };

  // ==========================================================================
  // RECIPE INGREDIENT ACTIONS
  // ==========================================================================
  const availableIngredientsForRecipe = useMemo(() => {
    const usedIds = new Set(recipe.map((r) => r.ingredientId));
    return inventoryIngredients.filter((ing) => !usedIds.has(ing.id));
  }, [inventoryIngredients, recipe]);

  const handleAddIngredient = (ingredientId: string) => {
    const inv = inventoryIngredients.find((i) => i.id === ingredientId);
    if (!inv) return;

    // Default quantity and usage unit based on inventory unit
    let defaultQty = 1;
    let defaultUnit = inv.unit;

    if (inv.unit === 'kg') {
      defaultQty = 50;
      defaultUnit = 'gram';
    } else if (inv.unit === 'liter' || inv.unit === 'l') {
      defaultQty = 50;
      defaultUnit = 'ml';
    }

    const subtotal = Math.round(calculateUsageCost(inv.unitPrice, inv.unit, defaultQty, defaultUnit));

    const newRecipeItem: RecipeIngredient = {
      ingredientId: inv.id,
      name: inv.name,
      quantity: defaultQty,
      unit: defaultUnit,
      costPerUnit: inv.unitPrice,
      subtotal,
    };

    setRecipe((prev) => [...prev, newRecipeItem]);
    setSelectedIngredientToAdd('');
  };

  const handleUpdateRecipeRow = (
    index: number,
    field: 'quantity' | 'unit',
    val: number | string
  ) => {
    setRecipe((prev) => {
      const updated = [...prev];
      const current = { ...updated[index] };
      const inv = inventoryIngredients.find((i) => i.id === current.ingredientId);
      const invUnitPrice = inv ? inv.unitPrice : current.costPerUnit;
      const invUnit = inv ? inv.unit : current.unit;

      if (field === 'quantity') {
        const qty = typeof val === 'number' ? Math.max(0, val) : parseFloat(val) || 0;
        current.quantity = qty;
      } else if (field === 'unit') {
        current.unit = String(val);
      }

      current.subtotal = Math.round(
        calculateUsageCost(invUnitPrice, invUnit, current.quantity, current.unit)
      );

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
    const newTopId = `top-${Date.now()}`;
    const newTop: ProductTopping = {
      id: newTopId,
      name: '',
      unit: 'pcs',
      hpp: 0,
      sellingPrice: 0,
      isActive: true,
      ingredientId: '',
      ingredientName: '',
      quantity: 1,
      ingredientUnit: 'pcs',
    };
    setToppings((prev) => [...prev, newTop]);
  };

  const handleUpdateTopping = (index: number, updates: Partial<ProductTopping>) => {
    setToppings((prev) => {
      const copy = [...prev];
      const item = { ...copy[index], ...updates };

      // If ingredient changed or quantity changed, recalculate HPP
      if (item.ingredientId) {
        const inv = inventoryIngredients.find((i) => i.id === item.ingredientId);
        if (inv) {
          item.ingredientName = inv.name;
          const unit = item.ingredientUnit || inv.unit;
          const qty = item.quantity || 1;
          item.hpp = Math.round(calculateUsageCost(inv.unitPrice, inv.unit, qty, unit));
        }
      }

      copy[index] = item;
      return copy;
    });
  };

  const handleRemoveTopping = (index: number) => {
    setToppings((prev) => prev.filter((_, i) => i !== index));
  };

  // ==========================================================================
  // HPP & MARGIN CALCULATIONS
  // ==========================================================================
  const rawIngredientsCost = useMemo(() => {
    return recipe.reduce((sum, item) => sum + item.subtotal, 0);
  }, [recipe]);

  const packagingCost = parseNum(packagingCostStr);
  const operationalCost = parseNum(operationalCostStr);

  const totalHpp = rawIngredientsCost + packagingCost + operationalCost;

  const sellingPriceOffline = parseNum(sellingPriceOfflineStr);
  const sellingPriceOnline = parseNum(sellingPriceOnlineStr);

  const grossProfit = sellingPriceOffline - totalHpp;
  const grossMarginPct =
    sellingPriceOffline > 0
      ? Math.round(((grossProfit / sellingPriceOffline) * 100) * 10) / 10
      : 0;

  // Validation: Check for ingredients with Rp0 in inventory
  const unpricedIngredients = useMemo(() => {
    const list: string[] = [];
    recipe.forEach((rec) => {
      const inv = inventoryIngredients.find((i) => i.id === rec.ingredientId);
      if (!inv || inv.unitPrice <= 0) {
        list.push(rec.name);
      }
    });

    if (productKind === 'topping') {
      toppings.forEach((top) => {
        if (top.isActive && top.ingredientId) {
          const inv = inventoryIngredients.find((i) => i.id === top.ingredientId);
          if (!inv || inv.unitPrice <= 0) {
            list.push(`Topping: ${top.name || inv?.name || 'Tanpa Nama'}`);
          }
        }
      });
    }

    return Array.from(new Set(list));
  }, [recipe, toppings, productKind, inventoryIngredients]);

  // Overall Form Validation
  const validationErrors = useMemo(() => {
    const errs: Record<string, string> = {};

    if (!name.trim()) {
      errs.name = 'Nama produk wajib diisi';
    }

    // Recipe is strictly mandatory: at least 1 ingredient
    if (recipe.length === 0) {
      errs.recipe = 'Wajib menambahkan minimal 1 bahan baku dari Inventaris';
    }

    // Every recipe ingredient must have quantity > 0
    const hasZeroQty = recipe.some((r) => r.quantity <= 0);
    if (hasZeroQty) {
      errs.recipeQty = 'Jumlah pemakaian bahan baku harus lebih dari 0';
    }

    // All ingredients must have valid price in inventory
    if (unpricedIngredients.length > 0) {
      errs.unpriced = `Harga belum diset di Inventaris untuk: ${unpricedIngredients.join(', ')}`;
    }

    // Selling price must be > 0 (for fixed product)
    if (productKind === 'fixed' && sellingPriceOffline <= 0) {
      errs.price = 'Harga jual wajib diisi lebih dari Rp0';
    }

    // For topping product:
    if (productKind === 'topping') {
      if (toppings.length === 0) {
        errs.toppings = 'Wajib menambahkan minimal 1 pilihan topping';
      } else {
        const invalidTopping = toppings.some(
          (t) => t.isActive && (!t.ingredientId || !t.name.trim() || t.sellingPrice <= 0 || t.hpp <= 0)
        );
        if (invalidTopping) {
          errs.toppingsDetail = 'Setiap pilihan topping aktif wajib memilih bahan, memiliki nama, dan harga > Rp0';
        }
      }
    }

    return errs;
  }, [name, recipe, unpricedIngredients, productKind, sellingPriceOffline, toppings]);

  const isValid = Object.keys(validationErrors).length === 0;

  // ==========================================================================
  // SAVE HANDLER
  // ==========================================================================
  const handleSave = () => {
    if (!isValid) return;

    const finalProduct: ProductItem = {
      id: productToEdit?.id || `prod-${Date.now()}`,
      name: name.trim(),
      category,
      status,
      productKind,
      salesUnit: salesUnit.trim().toLowerCase() || (category === 'Minuman' ? 'cup' : 'porsi'),
      sellingPriceOffline,
      sellingPriceOnline: sellingPriceOnline > 0 ? sellingPriceOnline : sellingPriceOffline,
      hpp: totalHpp,
      grossMargin: grossMarginPct,
      portionVolume: productToEdit?.portionVolume || 0,
      imageUrl: photoDataUrl || productToEdit?.imageUrl || '',
      ingredientsCost: rawIngredientsCost,
      packagingCost,
      operationalCost,
      recipe,
      toppings: productKind === 'topping' ? toppings : [],
    };

    onSave(finalProduct);
    onClose();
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
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']"
        onClick={onClose}
      >
        <div
          className="bg-white w-full max-w-3xl rounded-[28px] shadow-2xl border border-slate-200/90 max-h-[92vh] flex flex-col overflow-hidden text-[#1C1635]"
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
                        Format JPG atau PNG. Otomatis dikompresi agar ringan.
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
            {/* TAB 2: BAHAN BAKU & KOMPOSISI                                  */}
            {/* -------------------------------------------------------------- */}
            {activeTab === 2 && (
              <div className="space-y-5 animate-in fade-in duration-150">
                {/* Header Section Bahan Baku */}
                <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#1C1635] flex items-center gap-1.5">
                      <span>Komposisi Bahan Baku</span>
                      <span className="text-red-500">*</span>
                      {productKind === 'topping' && (
                        <span className="text-[11px] font-semibold text-slate-500">(Bahan Dasar Kuah/Porsi)</span>
                      )}
                    </h3>

                  </div>

                  {/* Tambah Bahan Baku Baru Ke Inventaris Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setTargetForNewIngredient('recipe');
                      setIsAddIngredientModalOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#6C47FF] text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 border border-indigo-100 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Bahan ke Inventaris</span>
                  </button>
                </div>

                {/* Selector Input: Choose ingredient from Inventaris */}
                <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-3">
                  <label className="block text-xs font-bold text-slate-700">
                    Pilih Bahan Baku dari Inventaris
                  </label>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <IngredientSearchableDropdown
                        items={availableIngredientsForRecipe}
                        selectedId={selectedIngredientToAdd}
                        onSelect={(id) => setSelectedIngredientToAdd(id)}
                        placeholder="-- Pilih bahan baku dari daftar Inventaris --"
                        disabled={availableIngredientsForRecipe.length === 0}
                      />
                    </div>

                    <button
                      type="button"
                      disabled={!selectedIngredientToAdd}
                      onClick={() => handleAddIngredient(selectedIngredientToAdd)}
                      className="px-4 py-2.5 rounded-xl bg-[#6C47FF] disabled:bg-slate-200 hover:bg-[#5835E5] text-white disabled:text-slate-400 text-xs font-bold transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:cursor-not-allowed w-full sm:w-auto shadow-xs"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambahkan</span>
                    </button>
                  </div>

                  {availableIngredientsForRecipe.length === 0 && (
                    <p className="text-[11px] text-slate-400 italic">
                      Semua bahan baku di Inventaris sudah dimasukkan ke resep ini.
                    </p>
                  )}
                </div>

                {/* Validation alert if no ingredients */}
                {validationErrors.recipe && (
                  <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                    <span>{validationErrors.recipe}</span>
                  </div>
                )}

                {/* Table / List of Recipe Ingredients */}
                {recipe.length > 0 && (
                  <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                    <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-200/60 flex items-center justify-between text-xs font-bold text-slate-600">
                      <span>Daftar Bahan Baku Digunakan ({recipe.length})</span>
                      <span>Subtotal: Rp {formatRupiah(rawIngredientsCost)}</span>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {recipe.map((row, idx) => {
                        const inv = inventoryIngredients.find((i) => i.id === row.ingredientId);
                        const isPriceZero = !inv || inv.unitPrice <= 0;

                        return (
                          <div
                            key={row.ingredientId}
                            className={`p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isPriceZero ? 'bg-amber-50/40' : 'hover:bg-slate-50/50'
                              }`}
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-xs text-[#1C1635] truncate">{row.name}</span>
                                {isPriceZero && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                    Harga Rp0
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                Harga Inventaris: Rp {formatRupiah(inv?.unitPrice || 0)} / {inv?.unit || 'unit'}
                              </p>
                            </div>

                            {/* Quantity & Unit Input */}
                            <div className="flex items-center gap-2 justify-between sm:justify-end flex-wrap sm:flex-nowrap">
                              <div className="flex items-center gap-1.5">
                                <div className="w-20 sm:w-24">
                                  <input
                                    type="number"
                                    min="0.001"
                                    step="any"
                                    value={row.quantity || ''}
                                    onChange={(e) =>
                                      handleUpdateRecipeRow(idx, 'quantity', parseFloat(e.target.value) || 0)
                                    }
                                    placeholder="0"
                                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-center text-[#1C1635] focus:outline-none focus:ring-1 focus:ring-[#6C47FF]"
                                  />
                                </div>

                                {/* Unit Selector (if kg -> can choose gram/kg, if liter -> ml/liter) */}
                                <div className="w-20 sm:w-24">
                                  {inv?.unit === 'kg' ? (
                                    <CustomDropdown
                                      options={['gram', 'kg']}
                                      value={row.unit}
                                      onChange={(val) => handleUpdateRecipeRow(idx, 'unit', val)}
                                      compact
                                      className="w-full"
                                    />
                                  ) : inv?.unit === 'liter' || inv?.unit === 'l' ? (
                                    <CustomDropdown
                                      options={['ml', 'liter']}
                                      value={row.unit}
                                      onChange={(val) => handleUpdateRecipeRow(idx, 'unit', val)}
                                      compact
                                      className="w-full"
                                    />
                                  ) : (
                                    <span className="block px-2.5 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-xl text-center">
                                      {row.unit}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                {/* Subtotal cost display */}
                                <div className="min-w-[65px] sm:w-28 text-right">
                                  <span className="block text-xs font-extrabold text-[#1C1635]">
                                    Rp {formatRupiah(row.subtotal)}
                                  </span>
                                </div>

                                {/* Delete button */}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveRecipeRow(idx)}
                                  className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-400 hover:text-red-500 flex items-center justify-center transition-all cursor-pointer shrink-0"
                                  title="Hapus bahan dari resep"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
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
                        <p className="text-xs text-slate-500 mt-0.5">
                          Setiap topping harus terhubung ke bahan baku di Inventaris dan memiliki harga jual.
                        </p>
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
                        {toppings.map((top, tIdx) => {
                          const topInv = inventoryIngredients.find((i) => i.id === top.ingredientId);

                          return (
                            <div
                              key={top.id}
                              className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-xs space-y-3"
                            >
                              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                                {/* Nama Topping */}
                                <div className="sm:col-span-3">
                                  <label className="text-[10px] font-bold text-slate-500 block mb-1">
                                    Nama Topping
                                  </label>
                                  <input
                                    type="text"
                                    value={top.name}
                                    onChange={(e) => handleUpdateTopping(tIdx, { name: e.target.value })}
                                    placeholder="Contoh: Sosis, Kerupuk"
                                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                                  />
                                </div>

                                {/* Link Bahan Baku Inventaris */}
                                <div className="sm:col-span-4">
                                  <label className="text-[10px] font-bold text-slate-500 block mb-1">
                                    Bahan Baku (Inventaris)
                                  </label>
                                  <div className="flex items-center gap-1">
                                    <div className="flex-1 min-w-0">
                                      <IngredientSearchableDropdown
                                        items={inventoryIngredients}
                                        selectedId={top.ingredientId || ''}
                                        onSelect={(id) => handleUpdateTopping(tIdx, { ingredientId: id })}
                                        placeholder="-- Pilih bahan baku --"
                                        compact
                                      />
                                    </div>
                                    <button
                                      type="button"
                                      title="Tambah bahan baru ke inventaris"
                                      onClick={() => {
                                        setTargetForNewIngredient('topping');
                                        setActiveToppingIndexForNewIng(tIdx);
                                        setIsAddIngredientModalOpen(true);
                                      }}
                                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs cursor-pointer shrink-0"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {/* Takaran */}
                                <div className="sm:col-span-2">
                                  <label className="text-[10px] font-bold text-slate-500 block mb-1">
                                    Takaran ({top.ingredientUnit || topInv?.unit || 'unit'})
                                  </label>
                                  <input
                                    type="number"
                                    min="0.1"
                                    step="any"
                                    value={top.quantity || 1}
                                    onChange={(e) =>
                                      handleUpdateTopping(tIdx, { quantity: parseFloat(e.target.value) || 0 })
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-center"
                                  />
                                </div>

                                {/* Harga Jual Topping */}
                                <div className="sm:col-span-2">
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
                          );
                        })}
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
                      <span>Harga Bahan Baku Belum Diatur di Inventaris</span>
                    </div>
                    <p className="text-amber-800">
                      Bahan berikut memiliki harga beli Rp0 di Inventaris: <strong>{unpricedIngredients.join(', ')}</strong>.
                      Perhitungan HPP belum bisa dianggap valid sebelum harga bahan diperbarui di modul Inventaris.
                    </p>
                  </div>
                )}

                {/* HPP Breakdown Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Biaya Bahan Baku */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                      Biaya Bahan Baku
                    </span>
                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="text-lg font-extrabold text-[#1C1635]">
                        Rp {formatRupiah(rawIngredientsCost)}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {recipe.length} bahan baku dari Inventaris
                    </p>
                  </div>

                  {/* Biaya Kemasan Input */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
                    <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                      Biaya Kemasan (Rp)
                    </label>
                    <input
                      type="text"
                      value={formatRupiah(packagingCost)}
                      onChange={(e) => setPackagingCostStr(e.target.value)}
                      placeholder="0"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-sm font-extrabold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">Mika, box kiyaku, plastik</p>
                  </div>

                  {/* Biaya Operasional Input */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
                    <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                      Biaya Operasional (Rp)
                    </label>
                    <input
                      type="text"
                      value={formatRupiah(operationalCost)}
                      onChange={(e) => setOperationalCostStr(e.target.value)}
                      placeholder="0"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-sm font-extrabold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">Gas, listrik, tenaga kerja per porsi</p>
                  </div>
                </div>

                {/* Total HPP Hero Card (Non-editable manual override) */}
                <div className="bg-gradient-to-br from-[#3C21B7] to-[#1C1635] text-white rounded-2xl p-5 shadow-md flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold text-white/70 uppercase tracking-wider block">
                      Total HPP {productKind === 'topping' ? 'Porsi Dasar' : 'per ' + salesUnit}
                    </span>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold text-white">
                        Rp {formatRupiah(totalHpp)}
                      </span>
                      {unpricedIngredients.length === 0 ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/30 text-emerald-200 border border-emerald-400/40">
                          HPP Valid
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/30 text-amber-200 border border-amber-400/40">
                          Perlu Lengkapi Harga
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-white/60 mt-1">
                      Dihitung otomatis: Biaya Bahan (Rp {formatRupiah(rawIngredientsCost)}) + Kemasan (Rp {formatRupiah(packagingCost)}) + Operasional (Rp {formatRupiah(operationalCost)}).
                    </p>
                  </div>

                  <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center shrink-0 border border-white/20">
                    <Calculator className="w-6 h-6 text-white" />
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Harga Jual Offline (Dine-in / Kasir Utama) */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Harga Jual Kasir / Dine-in <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                        Rp
                      </span>
                      <input
                        type="text"
                        value={formatRupiah(sellingPriceOffline)}
                        onChange={(e) => setSellingPriceOfflineStr(e.target.value)}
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
                        value={formatRupiah(sellingPriceOnline)}
                        onChange={(e) => setSellingPriceOnlineStr(e.target.value)}
                        placeholder="0"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-extrabold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF]"
                      />
                    </div>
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
                      <span className="text-[11px] text-slate-400 font-medium block">Laba Kotor</span>
                      <span
                        className={`text-sm font-extrabold ${grossProfit >= 0 ? 'text-emerald-600' : 'text-red-600'
                          }`}
                      >
                        {grossProfit >= 0 ? '+' : ''}Rp {formatRupiah(grossProfit)}
                      </span>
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
                      validationErrors.recipe ||
                      validationErrors.recipeQty ||
                      validationErrors.unpriced ||
                      validationErrors.price ||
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
                disabled={!isValid}
                onClick={handleSave}
                className={`w-full sm:w-auto px-6 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2 ${isValid
                  ? 'bg-[#6C47FF] hover:bg-[#5835E5] text-white shadow-[#6C47FF]/25 cursor-pointer'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="truncate">Simpan Produk</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* MODAL TAMBAH BAHAN BAKU LANGSUNG KE INVENTARIS                       */}
      {/* Dibuka tanpa menghilangkan data form produk yang sedang diisi        */}
      {/* ==================================================================== */}
      {isAddIngredientModalOpen && (
        <IngredientFormModal
          isOpen={isAddIngredientModalOpen}
          onClose={() => setIsAddIngredientModalOpen(false)}
          onSubmit={(newIngData) => {
            const created = inventoryStore.addIngredient(newIngData);
            if (targetForNewIngredient === 'recipe') {
              handleAddIngredient(created.id);
            } else if (targetForNewIngredient === 'topping' && activeToppingIndexForNewIng !== null) {
              handleUpdateTopping(activeToppingIndexForNewIng, {
                ingredientId: created.id,
                ingredientName: created.name,
                ingredientUnit: created.unit,
              });
            }
            setIsAddIngredientModalOpen(false);
          }}
        />
      )}
    </>
  );
};
