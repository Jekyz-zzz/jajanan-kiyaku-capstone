import React, { useEffect, useState, useRef } from 'react';
import { 
  X, 
  UtensilsCrossed, 
  UploadCloud, 
  Trash2, 
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ChevronRight,
  ChevronLeft,
  Plus,
  Minus,
  Sparkles,
  Calculator,
  Info,
  ChefHat,
  PackageCheck,
  Flame,
  Soup,
  Coins
} from 'lucide-react';
import { 
  ProductItem, 
  DEFAULT_PRODUCT_CATEGORIES, 
  ProductCategory, 
  ProductKind, 
  ProductTopping, 
  RecipeIngredient, 
  MASTER_INGREDIENTS 
} from '../../data/productHppData';
import { compressImageFile } from '../../utils/imageCompressor';

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  productToEdit: ProductItem | null;
  onSave: (product: ProductItem) => void;
}

type StepNumber = 1 | 2 | 3 | 4;

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  productToEdit,
  onSave,
}) => {
  const isEditing = !!productToEdit;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Active Wizard Step
  const [currentStep, setCurrentStep] = useState<StepNumber>(1);

  // ==========================================
  // Form State - Langkah 1: Informasi Produk
  // ==========================================
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('Camilan');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [salesUnit, setSalesUnit] = useState('porsi');
  const [status, setStatus] = useState<ProductItem['status']>('Tersedia');
  const [productKind, setProductKind] = useState<ProductKind>('fixed');

  // Foto produk
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [photoMeta, setPhotoMeta] = useState<{ sizeKb?: number; format?: string } | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  // ==============================================================
  // Form State - Produk Komposisi Tetap (Preserved completely)
  // ==============================================================
  const [fixedIngredientsList, setFixedIngredientsList] = useState<RecipeIngredient[]>([]);
  const [fixedManualIngredientsCostStr, setFixedManualIngredientsCostStr] = useState('');
  const [fixedPackagingCostStr, setFixedPackagingCostStr] = useState('');
  const [fixedOperationalCostStr, setFixedOperationalCostStr] = useState('');
  const [fixedSellingPriceOfflineStr, setFixedSellingPriceOfflineStr] = useState('');
  const [fixedSellingPriceOnlineStr, setFixedSellingPriceOnlineStr] = useState('');

  // ==============================================================
  // Form State - Produk dengan Pilihan Topping (4 BAGIAN UTAMA)
  // ==============================================================
  // Bagian 1: Bahan Baku (Topping)
  const [toppingsList, setToppingsList] = useState<ProductTopping[]>([]);

  // Bagian 2: Bumbu (Komponen Kuah & Dasar)
  const [bumbuList, setBumbuList] = useState<RecipeIngredient[]>([]);
  const [manualBumbuCostStr, setManualBumbuCostStr] = useState('');

  // Bagian 3: Packaging (Kemasan per Pesanan)
  const [packBowlStr, setPackBowlStr] = useState('750');
  const [packPlasticStr, setPackPlasticStr] = useState('150');
  const [packCutleryStr, setPackCutleryStr] = useState('100');

  // Bagian 4: Operasional (Biaya Dapur per Pesanan)
  const [opsGasStr, setOpsGasStr] = useState('400');
  const [opsElectricStr, setOpsElectricStr] = useState('200');
  const [opsLaborStr, setOpsLaborStr] = useState('200');

  // Simulation state for Topping order preview
  const [simSelectedToppings, setSimSelectedToppings] = useState<{ [id: string]: number }>({});

  // Validation errors
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  // Helper for numeric strings
  const parseNominal = (val: string): number => {
    if (!val || val.trim() === '') return 0;
    const clean = val.replace(/\D/g, '');
    const num = parseInt(clean, 10);
    return isNaN(num) ? 0 : num;
  };

  // Helper to calculate Topping HPP automatically from raw ingredient & dosage
  const calculateToppingHpp = (ingredientId: string, quantity: number, unit: string): number => {
    const master = MASTER_INGREDIENTS.find((m) => m.id === ingredientId);
    if (!master || !quantity || quantity <= 0) return 0;

    if (master.unit === 'kg' && unit === 'gram') {
      return Math.round((quantity / 1000) * master.unitPrice);
    }
    if (master.unit === 'liter' && unit === 'ml') {
      return Math.round((quantity / 1000) * master.unitPrice);
    }
    return Math.round(quantity * master.unitPrice);
  };

  // Reset or populate state when modal opens
  useEffect(() => {
    if (isOpen) {
      setCurrentStep(1);
      setImageError(null);
      setIsProcessingImage(false);
      setErrors({});

      if (productToEdit) {
        setName(productToEdit.name);
        
        // Category
        const isDefault = DEFAULT_PRODUCT_CATEGORIES.includes(productToEdit.category as ProductCategory);
        if (isDefault) {
          setCategory(productToEdit.category);
          setIsCustomCategory(false);
          setCustomCategoryName('');
        } else {
          setCategory('CUSTOM');
          setIsCustomCategory(true);
          setCustomCategoryName(productToEdit.category);
        }

        setSalesUnit(productToEdit.salesUnit || 'porsi');
        setStatus(productToEdit.status);
        const kind = productToEdit.productKind || 'fixed';
        setProductKind(kind);

        setPhotoDataUrl(productToEdit.imageUrl || '');
        setPhotoMeta(null);

        if (kind === 'fixed') {
          // Populate fixed product fields
          setFixedIngredientsList(productToEdit.recipe ? [...productToEdit.recipe] : []);
          setFixedManualIngredientsCostStr(productToEdit.ingredientsCost ? productToEdit.ingredientsCost.toString() : '');
          setFixedPackagingCostStr(productToEdit.packagingCost ? productToEdit.packagingCost.toString() : '');
          setFixedOperationalCostStr(productToEdit.operationalCost ? productToEdit.operationalCost.toString() : '');
          setFixedSellingPriceOfflineStr(productToEdit.sellingPriceOffline ? productToEdit.sellingPriceOffline.toString() : '');
          setFixedSellingPriceOnlineStr(productToEdit.sellingPriceOnline ? productToEdit.sellingPriceOnline.toString() : '');
        } else {
          // Populate topping product fields (4 Bagian)
          // Bagian 1: Toppings
          setToppingsList(productToEdit.toppings ? [...productToEdit.toppings] : []);

          // Bagian 2: Bumbu
          setBumbuList(productToEdit.recipe ? [...productToEdit.recipe] : []);
          setManualBumbuCostStr(productToEdit.ingredientsCost ? productToEdit.ingredientsCost.toString() : '');

          // Bagian 3: Packaging
          if (productToEdit.packagingCost) {
            setPackBowlStr(Math.round(productToEdit.packagingCost * 0.75).toString());
            setPackPlasticStr(Math.round(productToEdit.packagingCost * 0.15).toString());
            setPackCutleryStr(Math.round(productToEdit.packagingCost * 0.10).toString());
          } else {
            setPackBowlStr('750');
            setPackPlasticStr('150');
            setPackCutleryStr('100');
          }

          // Bagian 4: Operasional
          if (productToEdit.operationalCost) {
            setOpsGasStr(Math.round(productToEdit.operationalCost * 0.50).toString());
            setOpsElectricStr(Math.round(productToEdit.operationalCost * 0.25).toString());
            setOpsLaborStr(Math.round(productToEdit.operationalCost * 0.25).toString());
          } else {
            setOpsGasStr('400');
            setOpsElectricStr('200');
            setOpsLaborStr('200');
          }
        }
      } else {
        // Default New Product
        setName('');
        setCategory('Camilan');
        setIsCustomCategory(false);
        setCustomCategoryName('');
        setSalesUnit('porsi');
        setStatus('Tersedia');
        setProductKind('fixed');

        setPhotoDataUrl('');
        setPhotoMeta(null);

        // Fixed defaults
        setFixedIngredientsList([]);
        setFixedManualIngredientsCostStr('');
        setFixedPackagingCostStr('');
        setFixedOperationalCostStr('');
        setFixedSellingPriceOfflineStr('');
        setFixedSellingPriceOnlineStr('');

        // Topping defaults
        setToppingsList([
          { 
            id: 'top-1', 
            name: 'Cuanki Lidah Kering', 
            unit: 'porsi', 
            ingredientId: 'ing-16', 
            ingredientName: 'Cuanki Lidah Kering Spesial', 
            quantity: 2, 
            ingredientUnit: 'pcs', 
            hpp: 800, 
            sellingPrice: 2500, 
            isActive: true 
          },
          { 
            id: 'top-2', 
            name: 'Tulang Ayam Gurih', 
            unit: 'porsi', 
            ingredientId: 'ing-17', 
            ingredientName: 'Tulang Ayam Rebus Berbumbu', 
            quantity: 0.08, 
            ingredientUnit: 'kg', 
            hpp: 2240, 
            sellingPrice: 5000, 
            isActive: true 
          },
          { 
            id: 'top-3', 
            name: 'Telur Ayam Utuh', 
            unit: 'butir', 
            ingredientId: 'ing-4', 
            ingredientName: 'Telur Ayam Negeri Segar', 
            quantity: 1, 
            ingredientUnit: 'butir', 
            hpp: 1850, 
            sellingPrice: 4000, 
            isActive: true 
          },
          { 
            id: 'top-4', 
            name: 'Kerupuk Oren Ekstra', 
            unit: 'porsi', 
            ingredientId: 'ing-15', 
            ingredientName: 'Kerupuk Oren Mentah Gurih', 
            quantity: 0.05, 
            ingredientUnit: 'kg', 
            hpp: 1100, 
            sellingPrice: 2000, 
            isActive: true 
          },
        ]);

        setBumbuList([
          { ingredientId: 'ing-19', name: 'Bumbu Kencur & Cabai Kuah Seblak (40g)', quantity: 0.04, unit: 'kg', costPerUnit: 35000, subtotal: 1400 },
          { ingredientId: 'ing-15', name: 'Kerupuk Oren Mentah Gurih (25g)', quantity: 0.025, unit: 'kg', costPerUnit: 22000, subtotal: 550 },
          { ingredientId: 'ing-9', name: 'Minyak Goreng Tumis Bumbu (3ml)', quantity: 0.003, unit: 'liter', costPerUnit: 17500, subtotal: 50 },
        ]);
        setManualBumbuCostStr('2000');

        setPackBowlStr('750');
        setPackPlasticStr('150');
        setPackCutleryStr('100');

        setOpsGasStr('400');
        setOpsElectricStr('200');
        setOpsLaborStr('200');
      }

      setSimSelectedToppings({});
    }
  }, [isOpen, productToEdit]);

  if (!isOpen) return null;

  // ==========================================
  // Calculations: Komposisi Tetap
  // ==========================================
  const fixedCalcIngredients = fixedIngredientsList.reduce((sum, item) => sum + (item.subtotal || 0), 0);
  const fixedIngredientsCost = fixedCalcIngredients > 0 ? fixedCalcIngredients : parseNominal(fixedManualIngredientsCostStr);
  const fixedPackagingCost = parseNominal(fixedPackagingCostStr);
  const fixedOperationalCost = parseNominal(fixedOperationalCostStr);
  const fixedOfflinePrice = parseNominal(fixedSellingPriceOfflineStr);
  const fixedOnlinePrice = parseNominal(fixedSellingPriceOnlineStr);

  const fixedTotalHpp = fixedIngredientsCost + fixedPackagingCost + fixedOperationalCost;
  const fixedGrossProfit = fixedOfflinePrice - fixedTotalHpp;
  const fixedGrossMargin = fixedOfflinePrice > 0 ? Math.round(((fixedOfflinePrice - fixedTotalHpp) / fixedOfflinePrice) * 1000) / 10 : 0;

  // ==========================================
  // Calculations: Produk dengan Pilihan Topping
  // ==========================================
  // Bagian 2: Bumbu
  const calcBumbuCost = bumbuList.reduce((sum, item) => sum + (item.subtotal || 0), 0);
  const bumbuCost = calcBumbuCost > 0 ? calcBumbuCost : parseNominal(manualBumbuCostStr);

  // Bagian 3: Packaging
  const totalPackagingCost = parseNominal(packBowlStr) + parseNominal(packPlasticStr) + parseNominal(packCutleryStr);

  // Bagian 4: Operasional
  const totalOperationalCost = parseNominal(opsGasStr) + parseNominal(opsElectricStr) + parseNominal(opsLaborStr);

  // HPP Dasar Pesanan = total biaya bumbu + packaging + operasional
  const baseHppPesanan = bumbuCost + totalPackagingCost + totalOperationalCost;

  // Order Simulator Calculations (Sesuai Ketentuan User)
  // Total harga jual pesanan = total harga jual topping sesuai kuantitas yang dipilih (tanpa harga dasar otomatis)
  let simToppingsPrice = 0;
  let simToppingsHpp = 0;
  toppingsList.forEach((top) => {
    const qty = simSelectedToppings[top.id] || 0;
    if (qty > 0) {
      simToppingsPrice += top.sellingPrice * qty;
      simToppingsHpp += top.hpp * qty;
    }
  });

  const simTotalPriceOrder = simToppingsPrice;
  const simTotalHppOrder = baseHppPesanan + simToppingsHpp;
  const simGrossProfitOrder = simTotalPriceOrder - simTotalHppOrder;
  const simMarginPctOrder = simTotalPriceOrder > 0 ? ((simGrossProfitOrder / simTotalPriceOrder) * 100).toFixed(1) : '0';

  // ==========================================
  // Handlers
  // ==========================================
  const handleNumericInput = (val: string, setter: (s: string) => void) => {
    const clean = val.replace(/\D/g, '');
    setter(clean);
  };

  // Fixed product price handler
  const handleFixedOfflinePriceChange = (val: string) => {
    const clean = val.replace(/\D/g, '');
    setFixedSellingPriceOfflineStr(clean);
    if (clean) {
      const num = parseInt(clean, 10);
      if (!isNaN(num) && num > 0) {
        const suggestedOnline = Math.round((num / 0.8) / 500) * 500;
        setFixedSellingPriceOnlineStr(suggestedOnline.toString());
      }
    } else {
      setFixedSellingPriceOnlineStr('');
    }
  };

  // Image Upload Handler
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImageError(null);
    setIsProcessingImage(true);

    try {
      const result = await compressImageFile(file, 1200, 1200, 0.82);
      setPhotoDataUrl(result.dataUrl);
      setPhotoMeta({
        sizeKb: result.sizeKb,
        format: result.format,
      });
    } catch (err: any) {
      setImageError(err.message || 'Gagal memproses gambar. Gunakan file JPG/PNG/WebP maks 5 MB.');
    } finally {
      setIsProcessingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemovePhoto = () => {
    setPhotoDataUrl('');
    setPhotoMeta(null);
    setImageError(null);
  };

  // Category select
  const handleCategorySelect = (val: string) => {
    if (val === 'CUSTOM') {
      setIsCustomCategory(true);
      setCategory('CUSTOM');
    } else {
      setIsCustomCategory(false);
      setCategory(val);
      setCustomCategoryName('');
    }
  };

  // Ingredient row helper for Fixed & Bumbu
  const handleAddIngredientRow = (isFixed: boolean) => {
    const defaultMaster = MASTER_INGREDIENTS[0];
    const newRow: RecipeIngredient = {
      ingredientId: defaultMaster.id,
      name: defaultMaster.name,
      quantity: 1,
      unit: defaultMaster.unit,
      costPerUnit: defaultMaster.unitPrice,
      subtotal: defaultMaster.unitPrice,
    };
    if (isFixed) {
      setFixedIngredientsList((prev) => [...prev, newRow]);
    } else {
      setBumbuList((prev) => [...prev, newRow]);
    }
  };

  const handleUpdateIngredient = (
    index: number, 
    updates: Partial<RecipeIngredient>, 
    isFixed: boolean
  ) => {
    const setter = isFixed ? setFixedIngredientsList : setBumbuList;
    setter((prev) => {
      const updated = [...prev];
      const target = { ...updated[index], ...updates };

      const master = MASTER_INGREDIENTS.find((m) => m.id === target.ingredientId);
      if (master) {
        let cost = master.unitPrice;
        let qty = target.quantity;

        if (master.unit === 'kg' && target.unit === 'gram') {
          target.subtotal = Math.round((qty / 1000) * cost);
        } else if (master.unit === 'liter' && target.unit === 'ml') {
          target.subtotal = Math.round((qty / 1000) * cost);
        } else {
          target.subtotal = Math.round(qty * cost);
        }
        target.costPerUnit = cost;
      }

      updated[index] = target;
      return updated;
    });
  };

  const handleRemoveIngredientRow = (index: number, isFixed: boolean) => {
    const setter = isFixed ? setFixedIngredientsList : setBumbuList;
    setter((prev) => prev.filter((_, i) => i !== index));
  };

  // ==========================================
  // Topping Management (Bagian 1)
  // ==========================================
  const handleAddToppingRow = () => {
    const defaultMaster = MASTER_INGREDIENTS[15] || MASTER_INGREDIENTS[0];
    const newTop: ProductTopping = {
      id: `top-${Date.now()}`,
      name: '',
      unit: 'porsi',
      ingredientId: defaultMaster.id,
      ingredientName: defaultMaster.name,
      quantity: 1,
      ingredientUnit: defaultMaster.unit,
      hpp: defaultMaster.unitPrice,
      sellingPrice: Math.round((defaultMaster.unitPrice * 2) / 500) * 500 || 2000,
      isActive: true,
    };
    setToppingsList((prev) => [...prev, newTop]);
  };

  const handleUpdateTopping = (index: number, updates: Partial<ProductTopping>) => {
    setToppingsList((prev) => {
      const copy = [...prev];
      const target = { ...copy[index], ...updates };

      // If ingredient, quantity, or unit changed, re-calculate HPP automatically
      if ('ingredientId' in updates || 'quantity' in updates || 'ingredientUnit' in updates) {
        const ingId = target.ingredientId || '';
        const qty = target.quantity || 0;
        const unit = target.ingredientUnit || 'pcs';
        const master = MASTER_INGREDIENTS.find((m) => m.id === ingId);
        if (master) {
          target.ingredientName = master.name;
          target.hpp = calculateToppingHpp(ingId, qty, unit);
        }
      }

      copy[index] = target;
      return copy;
    });
  };

  const handleRemoveTopping = (index: number) => {
    setToppingsList((prev) => prev.filter((_, i) => i !== index));
  };

  // Step Validation
  const validateStep = (step: StepNumber): boolean => {
    const errs: { [key: string]: string } = {};

    if (step === 1) {
      if (!name.trim()) {
        errs.name = 'Nama produk wajib diisi.';
      } else if (name.trim().length < 3) {
        errs.name = 'Nama produk minimal 3 karakter.';
      }
      if (isCustomCategory && !customCategoryName.trim()) {
        errs.category = 'Tuliskan nama kategori baru.';
      }
      if (!salesUnit.trim()) {
        errs.salesUnit = 'Satuan penjualan wajib diisi (misal: porsi, pcs, gelas).';
      }
    }

    if (step === 2) {
      if (productKind === 'fixed') {
        if (fixedIngredientsCost <= 0) {
          errs.fixedIngredients = 'Masukkan minimal satu bahan baku atau estimasi total biaya bahan.';
        }
      } else {
        // Topping validation (Bagian 1: Bahan Baku Topping)
        if (toppingsList.length === 0) {
          errs.toppings = 'Tambahkan minimal 1 pilihan topping untuk produk seblak prasmanan.';
        }
        toppingsList.forEach((top, idx) => {
          if (!top.name.trim()) {
            errs[`top_name_${idx}`] = 'Nama topping wajib diisi.';
          }
          if (top.sellingPrice <= 0) {
            errs[`top_price_${idx}`] = 'Harga jual topping harus lebih dari Rp 0.';
          }
        });
      }
    }

    if (step === 3 && productKind === 'topping') {
      // Bagian 2: Bumbu validation
      if (bumbuCost <= 0) {
        errs.bumbu = 'Masukkan minimal satu bahan bumbu kuah seblak atau estimasi biaya bumbu.';
      }
    }

    if (step === 4) {
      if (productKind === 'fixed') {
        if (!fixedSellingPriceOfflineStr || fixedOfflinePrice <= 0) {
          errs.fixedSellingPrice = 'Harga jual offline wajib diisi dan harus lebih dari Rp 0.';
        }
        if (fixedTotalHpp <= 0) {
          errs.fixedHpp = 'Total HPP minimal lebih dari Rp 0.';
        }
      } else {
        // Topping product final validation
        if (baseHppPesanan <= 0) {
          errs.baseHpp = 'HPP dasar pesanan (bumbu + packaging + operasional) harus lebih dari Rp 0.';
        }
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleNextStep = () => {
    if (validateStep(currentStep)) {
      if (currentStep < 4) {
        setCurrentStep((prev) => (prev + 1) as StepNumber);
      }
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as StepNumber);
    }
  };

  // Final Form Submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(4)) return;

    const finalCategory = isCustomCategory ? customCategoryName.trim() : category;

    if (productKind === 'fixed') {
      // Save Komposisi Tetap
      const finalRecipe: RecipeIngredient[] = fixedIngredientsList.length > 0
        ? fixedIngredientsList
        : [
            {
              ingredientId: 'ing-manual',
              name: 'Bahan Baku & Bumbu Dapur',
              quantity: 1,
              unit: salesUnit,
              costPerUnit: fixedIngredientsCost,
              subtotal: fixedIngredientsCost,
            }
          ];

      const savedProduct: ProductItem = {
        id: productToEdit ? productToEdit.id : `prod-${Date.now()}`,
        name: name.trim(),
        category: finalCategory,
        status,
        productKind: 'fixed',
        salesUnit: salesUnit.trim().toLowerCase(),
        sellingPriceOffline: fixedOfflinePrice,
        sellingPriceOnline: fixedOnlinePrice > 0 ? fixedOnlinePrice : Math.round((fixedOfflinePrice / 0.8) / 500) * 500,
        hpp: fixedTotalHpp,
        grossMargin: fixedGrossMargin,
        portionVolume: productToEdit ? productToEdit.portionVolume : 400,
        imageUrl: photoDataUrl.trim() || (productToEdit ? productToEdit.imageUrl : ''),
        ingredientsCost: fixedIngredientsCost,
        packagingCost: fixedPackagingCost,
        operationalCost: fixedOperationalCost,
        recipe: finalRecipe,
        toppings: [],
      };

      onSave(savedProduct);
    } else {
      // Save Produk dengan Pilihan Topping (4 Bagian)
      // Harga jual pesanan murni mengikuti topping pilihan pelanggan, tidak ada harga dasar otomatis
      const savedProduct: ProductItem = {
        id: productToEdit ? productToEdit.id : `prod-${Date.now()}`,
        name: name.trim(),
        category: finalCategory,
        status,
        productKind: 'topping',
        salesUnit: salesUnit.trim().toLowerCase(),
        sellingPriceOffline: 0, // Mengikuti topping pilihan pelanggan
        sellingPriceOnline: 0,
        hpp: baseHppPesanan, // HPP Dasar Pesanan = Bumbu + Packaging + Operasional
        grossMargin: 0,
        portionVolume: productToEdit ? productToEdit.portionVolume : 450,
        imageUrl: photoDataUrl.trim() || (productToEdit ? productToEdit.imageUrl : ''),
        ingredientsCost: bumbuCost, // 2. Bumbu
        packagingCost: totalPackagingCost, // 3. Packaging
        operationalCost: totalOperationalCost, // 4. Operasional
        recipe: bumbuList.length > 0 ? bumbuList : [
          {
            ingredientId: 'ing-bumbu-dasar',
            name: 'Bumbu Kuah Seblak & Rempah',
            quantity: 1,
            unit: 'porsi',
            costPerUnit: bumbuCost,
            subtotal: bumbuCost,
          }
        ],
        toppings: toppingsList, // 1. Bahan Baku (Topping)
      };

      onSave(savedProduct);
    }

    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-200 font-['Plus_Jakarta_Sans']"
      onClick={onClose}
    >
      <div 
        className="bg-white w-full max-w-2xl rounded-[28px] p-5 sm:p-6 shadow-2xl border border-slate-100 max-h-[92vh] overflow-y-auto flex flex-col gap-4 text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Title & Step Progress Indicator */}
        <div className="pb-3 border-b border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#EDE7F6] flex items-center justify-center text-[#3C21B7] shrink-0">
                <UtensilsCrossed className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#1C1635] leading-snug">
                  {isEditing ? 'Edit Data Produk & HPP' : 'Tambah Produk Baru'}
                </h2>
                <p className="text-xs text-slate-500">
                  {productKind === 'fixed' 
                    ? `Langkah ${currentStep} dari 4: ${
                        currentStep === 1 ? 'Informasi Produk' :
                        currentStep === 2 ? 'Bahan dan Biaya Produk' :
                        currentStep === 3 ? 'Kemasan & Biaya Operasional' :
                        'Harga Jual & Ringkasan HPP'
                      }`
                    : `Langkah ${currentStep} dari 4: ${
                        currentStep === 1 ? 'Informasi Produk' :
                        currentStep === 2 ? '1. Bahan Baku (Topping)' :
                        currentStep === 3 ? '2. Bumbu Kuah Dasar' :
                        '3. Packaging, 4. Operasional & Simulasi HPP'
                      }`
                  }
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer shrink-0"
              title="Tutup Form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Stepper Progress Bar */}
          <div className="grid grid-cols-4 gap-1.5 pt-1">
            {[1, 2, 3, 4].map((step) => {
              const isActive = currentStep === step;
              const isPassed = currentStep > step;

              return (
                <div key={step} className="flex flex-col gap-1">
                  <div 
                    className={`h-1.5 rounded-full transition-all ${
                      isActive 
                        ? 'bg-[#8B63DA]' 
                        : isPassed 
                        ? 'bg-emerald-500' 
                        : 'bg-slate-100'
                    }`}
                  />
                  <span className={`text-[10px] font-semibold truncate ${
                    isActive ? 'text-[#3C21B7]' : isPassed ? 'text-emerald-700' : 'text-slate-400'
                  }`}>
                    {step === 1 && '1. Info Produk'}
                    {step === 2 && (productKind === 'fixed' ? '2. Bahan Baku' : '1. Topping')}
                    {step === 3 && (productKind === 'fixed' ? '3. Kemasan' : '2. Bumbu')}
                    {step === 4 && (productKind === 'fixed' ? '4. Harga & HPP' : '3 & 4. Biaya & HPP')}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 text-xs">
          
          {/* ============================================================== */}
          {/* LANGKAH 1 — INFORMASI PRODUK & PILIHAN JENIS PRODUK           */}
          {/* ============================================================== */}
          {currentStep === 1 && (
            <div className="space-y-4 animate-in fade-in duration-150">
              {/* Nama Produk */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Produk <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Risoles Smoked Beef Mayo atau Seblak Prasmanan"
                  className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50/70 text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#8B63DA] transition-all text-xs ${
                    errors.name ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200/80'
                  }`}
                />
                {errors.name && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.name}</p>
                )}
              </div>

              {/* Kategori, Satuan Penjualan, & Status Ketersediaan */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Kategori */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Kategori <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={category}
                    onChange={(e) => handleCategorySelect(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#8B63DA] transition-all cursor-pointer font-medium text-xs"
                  >
                    {DEFAULT_PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="CUSTOM">+ Tambah Kategori Baru...</option>
                  </select>
                </div>

                {/* Satuan Penjualan */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Satuan Penjualan <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={salesUnit}
                    onChange={(e) => setSalesUnit(e.target.value)}
                    placeholder="porsi / pcs / gelas / box"
                    className={`w-full px-3 py-2.5 rounded-xl border bg-slate-50/70 text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#8B63DA] transition-all text-xs ${
                      errors.salesUnit ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200/80'
                    }`}
                  />
                  {errors.salesUnit && (
                    <p className="text-[11px] text-rose-500 mt-1">{errors.salesUnit}</p>
                  )}
                </div>

                {/* Status Ketersediaan */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Status Ketersediaan
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ProductItem['status'])}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#8B63DA] transition-all cursor-pointer font-medium text-xs"
                  >
                    <option value="Tersedia">Tersedia (Siap Jual)</option>
                    <option value="Stok Kritis">Stok Kritis</option>
                    <option value="Pre-Order">Pre-Order</option>
                  </select>
                </div>
              </div>

              {/* Custom Category Input if selected */}
              {isCustomCategory && (
                <div className="p-3 bg-[#FAF7FD] rounded-xl border border-[#DECDF6] animate-in fade-in duration-150">
                  <label className="block font-semibold text-[#1C1635] mb-1">
                    Nama Kategori Baru
                  </label>
                  <input
                    type="text"
                    value={customCategoryName}
                    onChange={(e) => setCustomCategoryName(e.target.value)}
                    placeholder="Contoh: Katering / Snack Box"
                    className="w-full px-3 py-2 rounded-lg border border-purple-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#8B63DA] text-xs"
                  />
                </div>
              )}

              {/* JENIS PRODUK — KARTU PILIHAN */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Jenis Produk <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  
                  {/* Pilihan A: Produk dengan Komposisi Tetap */}
                  <div
                    onClick={() => setProductKind('fixed')}
                    className={`p-3.5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                      productKind === 'fixed'
                        ? 'border-[#8B63DA] bg-[#FAF7FD] shadow-xs'
                        : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                            productKind === 'fixed' ? 'bg-[#3C21B7] text-white' : 'bg-slate-100 text-slate-600'
                          }`}>
                            <ChefHat className="w-4 h-4" />
                          </div>
                          <span className="font-bold text-[#1C1635] text-xs">
                            Pilihan A — Komposisi Tetap
                          </span>
                        </div>
                        <input
                          type="radio"
                          name="productKind"
                          checked={productKind === 'fixed'}
                          onChange={() => setProductKind('fixed')}
                          className="w-4 h-4 text-[#8B63DA] focus:ring-[#8B63DA]"
                        />
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Untuk produk yang bahan dan takarannya sudah ditentukan per porsi atau unit.
                      </p>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-200/60 text-[10px] text-slate-400">
                      <span className="font-semibold text-slate-500">Contoh:</span> Risoles, Dimsum, Pastel, Jus buah.
                    </div>
                  </div>

                  {/* Pilihan B: Produk dengan Pilihan Topping */}
                  <div
                    onClick={() => setProductKind('topping')}
                    className={`p-3.5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                      productKind === 'topping'
                        ? 'border-[#8B63DA] bg-[#FAF7FD] shadow-xs'
                        : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                            productKind === 'topping' ? 'bg-[#3C21B7] text-white' : 'bg-slate-100 text-slate-600'
                          }`}>
                            <Sparkles className="w-4 h-4" />
                          </div>
                          <span className="font-bold text-[#1C1635] text-xs">
                            Pilihan B — Pilihan Topping
                          </span>
                        </div>
                        <input
                          type="radio"
                          name="productKind"
                          checked={productKind === 'topping'}
                          onChange={() => setProductKind('topping')}
                          className="w-4 h-4 text-[#8B63DA] focus:ring-[#8B63DA]"
                        />
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Untuk produk yang harga akhirnya mengikuti topping yang dipilih pelanggan.
                      </p>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-200/60 text-[10px] text-slate-400">
                      <span className="font-semibold text-slate-500">Contoh:</span> Seblak prasmanan, mie custom topping.
                    </div>
                  </div>

                </div>
              </div>

              {/* FOTO PRODUK UPLOAD AREA */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Foto Produk (Opsional)
                </label>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/jpeg,image/png,image/webp,image/jpg"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {photoDataUrl ? (
                  <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#FAF7FD] border border-[#DECDF6]">
                    <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 shadow-xs">
                      <img
                        src={photoDataUrl}
                        alt="Preview Foto Produk"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 text-emerald-700 font-semibold text-xs mb-0.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Foto siap digunakan</span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {photoMeta ? `Dioptimalkan: ${photoMeta.format} · ~${photoMeta.sizeKb} KB` : 'Foto produk terpasang'}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isProcessingImage}
                          className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-slate-200/80 hover:bg-slate-50 text-slate-700 text-[11px] font-medium shadow-xs transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3 text-slate-500" />
                          <span>Ganti Foto</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleRemovePhoto}
                          className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-rose-200/80 hover:bg-rose-50 text-rose-600 text-[11px] font-medium shadow-xs transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-200 hover:border-[#8B63DA] rounded-2xl p-3.5 bg-slate-50/60 hover:bg-[#FAF7FD]/50 transition-all flex flex-col items-center justify-center text-center cursor-pointer group"
                  >
                    {isProcessingImage ? (
                      <div className="flex flex-col items-center gap-2 py-2 text-slate-500">
                        <Loader2 className="w-5 h-5 animate-spin text-[#8B63DA]" />
                        <span className="text-xs font-medium">Mengompres & memproses foto...</span>
                      </div>
                    ) : (
                      <>
                        <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center text-[#8B63DA] shadow-xs group-hover:scale-105 transition-transform mb-1 border border-slate-100">
                          <UploadCloud className="w-4 h-4" />
                        </div>
                        <div className="text-xs font-semibold text-slate-700 group-hover:text-[#3C21B7]">
                          Upload Foto Produk
                        </div>
                        <p className="text-[10.5px] text-slate-400 mt-0.5">
                          Format JPG, PNG, atau WebP (Maks. 5 MB)
                        </p>
                      </>
                    )}
                  </div>
                )}
                {imageError && (
                  <div className="flex items-center gap-1.5 text-rose-500 text-[11px] mt-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{imageError}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* FLOW A (KOMPOSISI TETAP): LANGKAH 2 — BAHAN DAN BIAYA PRODUK   */}
          {/* ============================================================== */}
          {currentStep === 2 && productKind === 'fixed' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#1C1635]">
                    Bahan dan Biaya Produk
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Masukkan bahan baku yang digunakan untuk 1 {salesUnit} produk. Biaya dihitung otomatis berdasarkan harga beli master.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleAddIngredientRow(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#8B63DA] hover:bg-[#7A52CE] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Bahan</span>
                </button>
              </div>

              {/* Dynamic ingredients table */}
              {fixedIngredientsList.length > 0 ? (
                <div className="rounded-2xl border border-slate-200/80 overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-slate-500 font-semibold text-[10.5px] uppercase border-b border-slate-200/70">
                      <tr>
                        <th className="py-2.5 px-3">Bahan Baku</th>
                        <th className="py-2.5 px-2 w-24">Takaran</th>
                        <th className="py-2.5 px-2 w-24">Satuan</th>
                        <th className="py-2.5 px-3 text-right">Subtotal</th>
                        <th className="py-2.5 px-2 text-center w-10">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {fixedIngredientsList.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="py-2 px-3">
                            <select
                              value={row.ingredientId}
                              onChange={(e) => {
                                const selectedMaster = MASTER_INGREDIENTS.find((m) => m.id === e.target.value);
                                if (selectedMaster) {
                                  handleUpdateIngredient(idx, {
                                    ingredientId: selectedMaster.id,
                                    name: selectedMaster.name,
                                    unit: selectedMaster.unit,
                                    costPerUnit: selectedMaster.unitPrice,
                                  }, true);
                                }
                              }}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B63DA]"
                            >
                              {MASTER_INGREDIENTS.map((ing) => (
                                <option key={ing.id} value={ing.id}>
                                  {ing.name} (Rp {ing.unitPrice.toLocaleString('id-ID')}/{ing.unit})
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="py-2 px-2">
                            <input
                              type="number"
                              step="any"
                              value={row.quantity || ''}
                              onChange={(e) => handleUpdateIngredient(idx, { quantity: parseFloat(e.target.value) || 0 }, true)}
                              placeholder="1"
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-800 text-right focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B63DA]"
                            />
                          </td>

                          <td className="py-2 px-2">
                            <select
                              value={row.unit}
                              onChange={(e) => handleUpdateIngredient(idx, { unit: e.target.value }, true)}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700 font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B63DA]"
                            >
                              <option value="lembar">lembar</option>
                              <option value="butir">butir</option>
                              <option value="kg">kg</option>
                              <option value="gram">gram</option>
                              <option value="liter">liter</option>
                              <option value="ml">ml</option>
                              <option value="pcs">pcs</option>
                              <option value="porsi">porsi</option>
                            </select>
                          </td>

                          <td className="py-2 px-3 text-right font-bold text-slate-800">
                            Rp {(row.subtotal || 0).toLocaleString('id-ID')}
                          </td>

                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveIngredientRow(idx, true)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              title="Hapus bahan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center">
                  <p className="text-xs font-semibold text-slate-600">
                    Belum ada bahan baku yang dimasukkan
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1 max-w-sm mx-auto">
                    Klik tombol <strong>"+ Tambah Bahan"</strong> di atas untuk merinci gramatur resep, atau masukkan estimasi total biaya bahan di bawah ini.
                  </p>
                  <div className="mt-3 max-w-xs mx-auto">
                    <label className="block text-[11px] font-medium text-slate-700 mb-1 text-left">
                      Estimasi Total Biaya Bahan Baku Langsung (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={fixedManualIngredientsCostStr}
                      onChange={(e) => handleNumericInput(e.target.value, setFixedManualIngredientsCostStr)}
                      placeholder="Contoh: 3500"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#8B63DA]"
                    />
                  </div>
                </div>
              )}

              <div className="p-3.5 rounded-2xl bg-[#FAF7FD] border border-[#DECDF6] flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                    Total Biaya Bahan Baku per {salesUnit}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Dihitung otomatis dari penjumlahan seluruh bahan di atas
                  </span>
                </div>
                <div className="text-base sm:text-lg font-bold text-[#1C1635]">
                  Rp {fixedIngredientsCost.toLocaleString('id-ID')}
                </div>
              </div>

              {errors.fixedIngredients && (
                <p className="text-[11px] text-rose-500">{errors.fixedIngredients}</p>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* FLOW A (KOMPOSISI TETAP): LANGKAH 3 — KEMASAN & OPERASIONAL    */}
          {/* ============================================================== */}
          {currentStep === 3 && productKind === 'fixed' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div>
                <h3 className="text-sm font-bold text-[#1C1635]">
                  Kemasan dan Biaya Operasional
                </h3>
                <p className="text-[11px] text-slate-500">
                  Alokasi biaya pendukung produksi per {salesUnit}.
                </p>
              </div>

              {/* Edukatif Anti-Double-Counting Box */}
              <div className="p-3.5 rounded-2xl bg-[#EDE7F6]/60 border border-[#DECDF6] flex items-start gap-2.5 text-xs">
                <Info className="w-4 h-4 text-[#3C21B7] shrink-0 mt-0.5" />
                <div className="text-slate-700 space-y-1">
                  <span className="font-bold text-[#1C1635] block">
                    Panduan Bebas Duplikasi Biaya (Anti-Double Counting)
                  </span>
                  <p className="text-[11px] leading-relaxed">
                    Biaya bahan baku yang sudah tercatat pada <strong>Langkah 2</strong> tidak boleh dimasukkan lagi ke dalam biaya operasional. Alokasi operasional di sini murni untuk biaya gas LPG, listrik, dan tenaga langsung per porsi.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/60">
                  <label className="block font-bold text-slate-700 mb-1">
                    Biaya Kemasan per {salesUnit} (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={fixedPackagingCostStr}
                    onChange={(e) => handleNumericInput(e.target.value, setFixedPackagingCostStr)}
                    placeholder="Contoh: 650"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#8B63DA] text-xs"
                  />
                  <span className="text-[10.5px] text-slate-400 mt-1 block">
                    Kotak kardus food-grade, mika, plastik kemasan, & stiker segel.
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/60">
                  <label className="block font-bold text-slate-700 mb-1">
                    Alokasi Operasional per {salesUnit} (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={fixedOperationalCostStr}
                    onChange={(e) => handleNumericInput(e.target.value, setFixedOperationalCostStr)}
                    placeholder="Contoh: 400"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#8B63DA] text-xs"
                  />
                  <span className="text-[10.5px] text-slate-400 mt-1 block">
                    Alokasi gas kompor, listrik pendingin, & tenaga dapur per porsi.
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FAF7FD] border border-[#DECDF6] flex items-center justify-between">
                <span className="font-semibold text-slate-700 text-xs">
                  Total Biaya Kemasan & Operasional:
                </span>
                <span className="text-base font-bold text-[#1C1635]">
                  Rp {(fixedPackagingCost + fixedOperationalCost).toLocaleString('id-ID')}
                </span>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* FLOW A (KOMPOSISI TETAP): LANGKAH 4 — HARGA JUAL & HPP         */}
          {/* ============================================================== */}
          {currentStep === 4 && productKind === 'fixed' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div>
                <h3 className="text-sm font-bold text-[#1C1635]">
                  Harga Jual & Ringkasan HPP
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tentukan harga jual menu untuk menghitung estimasi laba kotor dan margin.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Harga Jual Offline / POS (Rp) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={fixedSellingPriceOfflineStr}
                    onChange={(e) => handleFixedOfflinePriceChange(e.target.value)}
                    placeholder="Contoh: 9500"
                    className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50/70 font-bold text-[#1C1635] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#8B63DA] transition-all text-xs ${
                      errors.fixedSellingPrice ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200/80'
                    }`}
                  />
                  {errors.fixedSellingPrice ? (
                    <p className="text-[11px] text-rose-500 mt-1">{errors.fixedSellingPrice}</p>
                  ) : (
                    <span className="text-[10px] text-slate-400 mt-0.5 block">
                      Harga yang dibayar pelanggan di kasir gerai fisik.
                    </span>
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Harga Jual Online (GoFood / GrabFood) (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={fixedSellingPriceOnlineStr}
                    onChange={(e) => handleNumericInput(e.target.value, setFixedSellingPriceOnlineStr)}
                    placeholder="Contoh: 12000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 font-bold text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#8B63DA] transition-all text-xs"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Penyesuaian markup potongan komisi aplikasi online ~20-25%.
                  </span>
                </div>
              </div>

              {/* Ringkasan HPP Komposisi Tetap */}
              <div className="p-4 rounded-2xl bg-[#FAF7FD] border border-[#DECDF6] space-y-3">
                <span className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider block">
                  Ringkasan Komponen HPP & Laba per {salesUnit}
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                    <span className="text-[10px] text-slate-400 block font-medium">Bahan Baku</span>
                    <span className="text-xs sm:text-sm font-bold text-slate-800 mt-0.5 block">
                      Rp {fixedIngredientsCost.toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                    <span className="text-[10px] text-slate-400 block font-medium">Kemasan</span>
                    <span className="text-xs sm:text-sm font-bold text-slate-800 mt-0.5 block">
                      Rp {fixedPackagingCost.toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                    <span className="text-[10px] text-slate-400 block font-medium">Operasional</span>
                    <span className="text-xs sm:text-sm font-bold text-slate-800 mt-0.5 block">
                      Rp {fixedOperationalCost.toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-purple-50/80 border border-purple-200/80">
                    <span className="text-[10px] text-[#3C21B7] block font-medium">Total HPP</span>
                    <span className="text-xs sm:text-sm font-bold text-[#3C21B7] mt-0.5 block">
                      Rp {fixedTotalHpp.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#DECDF6] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-slate-500 text-[11px] block">Estimasi Laba Kotor:</span>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="text-base font-bold text-emerald-700">
                        {fixedGrossProfit >= 0 ? `+Rp ${fixedGrossProfit.toLocaleString('id-ID')}` : `-Rp ${Math.abs(fixedGrossProfit).toLocaleString('id-ID')}`}
                      </span>
                      <span className="text-xs font-semibold text-emerald-600">
                        ({fixedGrossMargin}%)
                      </span>
                      <span className="text-[10.5px] text-slate-500">
                        {fixedGrossMargin >= 50 ? '· Target margin sehat tercapai' : '· Margin di bawah 50%'}
                      </span>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-500 text-right">
                    Rumus: Harga Jual (Rp {fixedOfflinePrice.toLocaleString('id-ID')}) − Total HPP (Rp {fixedTotalHpp.toLocaleString('id-ID')})
                  </div>
                </div>
              </div>

              {errors.fixedHpp && (
                <p className="text-[11px] text-rose-500">{errors.fixedHpp}</p>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* FLOW B (PILIHAN TOPPING): LANGKAH 2 — 1. BAHAN BAKU (TOPPING)  */}
          {/* ============================================================== */}
          {currentStep === 2 && productKind === 'topping' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#FAF7FD] text-[#3C21B7] border border-[#DECDF6] mb-1">
                    <Sparkles className="w-3 h-3" />
                    <span>Bagian 1 dari 4 Bagian Utama</span>
                  </div>
                  <h3 className="text-sm font-bold text-[#1C1635]">
                    1. Bahan Baku (Topping)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Kelola pilihan topping yang dapat dipilih pelanggan. HPP dan laba dihitung otomatis berdasarkan bahan baku dan takarannya.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleAddToppingRow}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#8B63DA] hover:bg-[#7A52CE] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Topping</span>
                </button>
              </div>

              {/* Toppings dynamic cards list */}
              {toppingsList.length > 0 ? (
                <div className="space-y-3">
                  {toppingsList.map((top, idx) => {
                    const topProfit = (top.sellingPrice || 0) - (top.hpp || 0);
                    const topMargin = top.sellingPrice > 0 ? ((topProfit / top.sellingPrice) * 100).toFixed(0) : '0';

                    return (
                      <div 
                        key={top.id || idx} 
                        className={`p-3.5 rounded-2xl border transition-all ${
                          top.isActive ? 'bg-white border-slate-200/90 shadow-xs' : 'bg-slate-50/60 border-slate-200/50 opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-[#EDE7F6] text-[#3C21B7] font-bold text-[10px] flex items-center justify-center">
                              {idx + 1}
                            </span>
                            <span className="font-bold text-[#1C1635] text-xs">
                              {top.name || `Topping Baru #${idx + 1}`}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleUpdateTopping(idx, { isActive: !top.isActive })}
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-all cursor-pointer ${
                                top.isActive 
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                                  : 'bg-slate-100 text-slate-400 border border-slate-200'
                              }`}
                            >
                              {top.isActive ? 'Aktif' : 'Nonaktif'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveTopping(idx)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              title="Hapus topping"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Fields Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          {/* Nama Topping */}
                          <div className="sm:col-span-4">
                            <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                              Nama Pilihan Topping <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={top.name}
                              onChange={(e) => handleUpdateTopping(idx, { name: e.target.value })}
                              placeholder="Misal: Cuanki Lidah Kering"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/60 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B63DA]"
                            />
                            {errors[`top_name_${idx}`] && (
                              <p className="text-[9.5px] text-rose-500 mt-0.5">{errors[`top_name_${idx}`]}</p>
                            )}
                          </div>

                          {/* Satuan Penjualan */}
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                              Satuan Jual
                            </label>
                            <input
                              type="text"
                              value={top.unit}
                              onChange={(e) => handleUpdateTopping(idx, { unit: e.target.value })}
                              placeholder="porsi / pcs"
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50/60 text-xs text-slate-700 text-center"
                            />
                          </div>

                          {/* Bahan Baku yang Digunakan */}
                          <div className="sm:col-span-3">
                            <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                              Bahan Baku Master
                            </label>
                            <select
                              value={top.ingredientId || ''}
                              onChange={(e) => {
                                const selectedMaster = MASTER_INGREDIENTS.find((m) => m.id === e.target.value);
                                if (selectedMaster) {
                                  handleUpdateTopping(idx, {
                                    ingredientId: selectedMaster.id,
                                    ingredientName: selectedMaster.name,
                                    ingredientUnit: selectedMaster.unit,
                                  });
                                }
                              }}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50/60 text-[11px] text-slate-800"
                            >
                              {MASTER_INGREDIENTS.map((ing) => (
                                <option key={ing.id} value={ing.id}>
                                  {ing.name} (Rp {ing.unitPrice.toLocaleString('id-ID')}/{ing.unit})
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Takaran Pemakaian */}
                          <div className="sm:col-span-3">
                            <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                              Takaran Bahan ({top.ingredientUnit || 'unit'})
                            </label>
                            <input
                              type="number"
                              step="any"
                              value={top.quantity || ''}
                              onChange={(e) => handleUpdateTopping(idx, { quantity: parseFloat(e.target.value) || 0 })}
                              placeholder="2"
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50/60 text-xs font-semibold text-slate-800 text-right focus:bg-white"
                            />
                          </div>
                        </div>

                        {/* Financial Bar per Topping (HPP Otomatis, Harga Jual, Laba & Margin) */}
                        <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#FAF7FD] p-2 rounded-xl border border-[#DECDF6]/60">
                          <div className="flex items-center gap-3">
                            <div>
                              <span className="text-[9.5px] text-slate-400 block font-medium">HPP Otomatis:</span>
                              <span className="font-bold text-slate-800 text-xs">
                                Rp {(top.hpp || 0).toLocaleString('id-ID')}
                              </span>
                            </div>

                            <div className="h-6 w-px bg-[#DECDF6]" />

                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] text-slate-600 font-semibold">Harga Jual (Rp):</span>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={top.sellingPrice ? top.sellingPrice.toString() : ''}
                                onChange={(e) => {
                                  const clean = e.target.value.replace(/\D/g, '');
                                  handleUpdateTopping(idx, { sellingPrice: parseInt(clean, 10) || 0 });
                                }}
                                placeholder="2500"
                                className="w-24 px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#1C1635] text-right"
                              />
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-slate-500">Laba Bersih Topping:</span>
                            <span className="font-bold text-emerald-700 text-xs">
                              {topProfit >= 0 ? `+Rp ${topProfit.toLocaleString('id-ID')}` : `-Rp ${Math.abs(topProfit).toLocaleString('id-ID')}`}
                            </span>
                            <span className="text-[9.5px] font-bold bg-emerald-100/80 text-emerald-800 px-1.5 py-0.5 rounded">
                              {topMargin}%
                            </span>
                          </div>
                        </div>

                        {errors[`top_price_${idx}`] && (
                          <p className="text-[9.5px] text-rose-500 mt-1">{errors[`top_price_${idx}`]}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center">
                  <p className="text-xs font-semibold text-slate-600">
                    Belum ada pilihan topping
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Klik tombol <strong>"+ Tambah Topping"</strong> di atas untuk memasukkan pilihan topping seblak.
                  </p>
                </div>
              )}

              {errors.toppings && (
                <p className="text-[11px] text-rose-500">{errors.toppings}</p>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* FLOW B (PILIHAN TOPPING): LANGKAH 3 — 2. BUMBU KUAH DASAR      */}
          {/* ============================================================== */}
          {currentStep === 3 && productKind === 'topping' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#FAF7FD] text-[#3C21B7] border border-[#DECDF6] mb-1">
                    <Soup className="w-3 h-3" />
                    <span>Bagian 2 dari 4 Bagian Utama</span>
                  </div>
                  <h3 className="text-sm font-bold text-[#1C1635]">
                    2. Bumbu (Komponen Kuah & Bumbu Dasar)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Catat bahan bumbu dasar kuah seblak per pesanan. Terpisah dari topping agar tidak terjadi penghitungan ganda.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleAddIngredientRow(false)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#8B63DA] hover:bg-[#7A52CE] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Bahan Bumbu</span>
                </button>
              </div>

              {/* Edukatif Bumbu Box */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs flex items-center justify-between">
                <span className="text-slate-600">
                  Total Biaya Bumbu Kuah Dasar:
                </span>
                <span className="text-sm font-bold text-[#1C1635]">
                  Rp {bumbuCost.toLocaleString('id-ID')} / pesanan
                </span>
              </div>

              {/* Bumbu Dynamic Table */}
              {bumbuList.length > 0 ? (
                <div className="rounded-2xl border border-slate-200/80 overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-slate-500 font-semibold text-[10.5px] uppercase border-b border-slate-200/70">
                      <tr>
                        <th className="py-2.5 px-3">Bahan Bumbu Dasar</th>
                        <th className="py-2.5 px-2 w-24">Jumlah</th>
                        <th className="py-2.5 px-2 w-24">Satuan</th>
                        <th className="py-2.5 px-3 text-right">Biaya Otomatis</th>
                        <th className="py-2.5 px-2 text-center w-10">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {bumbuList.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="py-2 px-3">
                            <select
                              value={row.ingredientId}
                              onChange={(e) => {
                                const selectedMaster = MASTER_INGREDIENTS.find((m) => m.id === e.target.value);
                                if (selectedMaster) {
                                  handleUpdateIngredient(idx, {
                                    ingredientId: selectedMaster.id,
                                    name: selectedMaster.name,
                                    unit: selectedMaster.unit,
                                    costPerUnit: selectedMaster.unitPrice,
                                  }, false);
                                }
                              }}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800"
                            >
                              {MASTER_INGREDIENTS.map((ing) => (
                                <option key={ing.id} value={ing.id}>
                                  {ing.name} (Rp {ing.unitPrice.toLocaleString('id-ID')}/{ing.unit})
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="py-2 px-2">
                            <input
                              type="number"
                              step="any"
                              value={row.quantity || ''}
                              onChange={(e) => handleUpdateIngredient(idx, { quantity: parseFloat(e.target.value) || 0 }, false)}
                              placeholder="Takaran"
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-800 text-right"
                            />
                          </td>

                          <td className="py-2 px-2">
                            <select
                              value={row.unit}
                              onChange={(e) => handleUpdateIngredient(idx, { unit: e.target.value }, false)}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700"
                            >
                              <option value="kg">kg</option>
                              <option value="gram">gram</option>
                              <option value="liter">liter</option>
                              <option value="ml">ml</option>
                              <option value="sdm">sdm</option>
                              <option value="pcs">pcs</option>
                            </select>
                          </td>

                          <td className="py-2 px-3 text-right font-bold text-slate-800">
                            Rp {(row.subtotal || 0).toLocaleString('id-ID')}
                          </td>

                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveIngredientRow(idx, false)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                              title="Hapus bahan bumbu"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center">
                  <p className="text-xs text-slate-600 font-medium">Belum ada bahan bumbu terdaftar.</p>
                  <div className="mt-2 max-w-xs mx-auto">
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Estimasi Biaya Bumbu Kuah Dasar Langsung (Rp):
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={manualBumbuCostStr}
                      onChange={(e) => handleNumericInput(e.target.value, setManualBumbuCostStr)}
                      placeholder="2000"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-right"
                    />
                  </div>
                </div>
              )}

              {errors.bumbu && (
                <p className="text-[11px] text-rose-500">{errors.bumbu}</p>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* FLOW B (PILIHAN TOPPING): LANGKAH 4 — 3. PACKAGING & 4. OPS    */}
          {/* ============================================================== */}
          {currentStep === 4 && productKind === 'topping' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              
              {/* BAGIAN 3: PACKAGING */}
              <div className="p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF7FD] text-[#3C21B7] border border-[#DECDF6] mb-0.5">
                      <PackageCheck className="w-3 h-3" />
                      <span>Bagian 3 dari 4 Bagian Utama</span>
                    </div>
                    <h4 className="font-bold text-[#1C1635] text-xs">
                      3. Packaging (Kemasan per Pesanan)
                    </h4>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">Total Packaging:</span>
                    <span className="font-bold text-[#1C1635] text-xs sm:text-sm">
                      Rp {totalPackagingCost.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                      Mangkuk Paper Bowl (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={packBowlStr}
                      onChange={(e) => handleNumericInput(e.target.value, setPackBowlStr)}
                      placeholder="750"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-800 text-right"
                    />
                  </div>

                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                      Plastik Kuah & Kresek (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={packPlasticStr}
                      onChange={(e) => handleNumericInput(e.target.value, setPackPlasticStr)}
                      placeholder="150"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-800 text-right"
                    />
                  </div>

                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                      Sendok / Alat Makan (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={packCutleryStr}
                      onChange={(e) => handleNumericInput(e.target.value, setPackCutleryStr)}
                      placeholder="100"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-800 text-right"
                    />
                  </div>
                </div>
              </div>

              {/* BAGIAN 4: OPERASIONAL */}
              <div className="p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF7FD] text-[#3C21B7] border border-[#DECDF6] mb-0.5">
                      <Flame className="w-3 h-3" />
                      <span>Bagian 4 dari 4 Bagian Utama</span>
                    </div>
                    <h4 className="font-bold text-[#1C1635] text-xs">
                      4. Operasional (Alokasi Biaya Dapur)
                    </h4>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">Total Operasional:</span>
                    <span className="font-bold text-[#1C1635] text-xs sm:text-sm">
                      Rp {totalOperationalCost.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                      Gas LPG Kompor (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={opsGasStr}
                      onChange={(e) => handleNumericInput(e.target.value, setOpsGasStr)}
                      placeholder="400"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-800 text-right"
                    />
                  </div>

                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                      Listrik & Air Gerai (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={opsElectricStr}
                      onChange={(e) => handleNumericInput(e.target.value, setOpsElectricStr)}
                      placeholder="200"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-800 text-right"
                    />
                  </div>

                  <div className="p-2.5 rounded-xl bg-white border border-slate-200/70">
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                      Tenaga Kerja Dapur (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={opsLaborStr}
                      onChange={(e) => handleNumericInput(e.target.value, setOpsLaborStr)}
                      placeholder="200"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-800 text-right"
                    />
                  </div>
                </div>

                {/* Anti-Double-Counting Notice */}
                <div className="text-[10.5px] text-slate-500 bg-white p-2.5 rounded-xl border border-slate-200 flex items-start gap-2">
                  <Info className="w-3.5 h-3.5 text-[#3C21B7] shrink-0 mt-0.5" />
                  <span>
                    <strong>Anti-Duplikasi Biaya:</strong> Biaya bumbu dan packaging yang sudah dicatat di Bagian 2 & 3 tidak boleh dimasukkan lagi ke dalam operasional.
                  </span>
                </div>
              </div>

              {/* RINGKASAN HPP DASAR PESANAN */}
              <div className="p-3.5 rounded-2xl bg-[#FAF7FD] border border-[#DECDF6] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    HPP Dasar Pesanan
                  </span>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Bumbu (Rp {bumbuCost.toLocaleString('id-ID')}) + Packaging (Rp {totalPackagingCost.toLocaleString('id-ID')}) + Operasional (Rp {totalOperationalCost.toLocaleString('id-ID')})
                  </div>
                </div>
                <div className="text-base sm:text-lg font-bold text-[#3C21B7]">
                  Rp {baseHppPesanan.toLocaleString('id-ID')} / pesanan
                </div>
              </div>

              {/* SIMULATOR TRANSAKSI PESANAN KASIR POS */}
              {toppingsList.length > 0 && (
                <div className="p-4 rounded-2xl bg-white border border-[#DECDF6] shadow-xs space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-[#3C21B7] text-white flex items-center justify-center">
                      <Calculator className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-[#1C1635] text-xs">
                        Simulasi Transaksi Pesanan Seblak Prasmanan
                      </h4>
                      <p className="text-[10px] text-slate-500">
                        Coba pilih kuantitas topping untuk melihat kalkulasi harga jual, HPP, dan laba pesanan secara langsung:
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {toppingsList.filter((t) => t.isActive).map((top) => {
                      const qty = simSelectedToppings[top.id] || 0;
                      return (
                        <div key={top.id} className="p-2 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between">
                          <div className="truncate mr-1">
                            <div className="font-semibold text-slate-800 text-[11px] truncate">{top.name}</div>
                            <div className="text-[9.5px] text-slate-400">Rp {top.sellingPrice.toLocaleString('id-ID')}</div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setSimSelectedToppings((p) => ({ ...p, [top.id]: Math.max(0, (p[top.id] || 0) - 1) }))}
                              className="w-5 h-5 rounded bg-white border border-slate-200 flex items-center justify-center text-slate-700"
                            >
                              -
                            </button>
                            <span className="w-4 text-center text-xs font-bold">{qty}</span>
                            <button
                              type="button"
                              onClick={() => setSimSelectedToppings((p) => ({ ...p, [top.id]: (p[top.id] || 0) + 1 }))}
                              className="w-5 h-5 rounded bg-[#8B63DA] text-white flex items-center justify-center"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Simulator Calculations Output Box */}
                  <div className="p-3 rounded-xl bg-gradient-to-r from-emerald-50/80 to-purple-50/80 border border-[#DECDF6] grid grid-cols-3 gap-2 text-center">
                    <div>
                      <span className="text-[10px] text-slate-500 block">Total Harga Jual</span>
                      <span className="font-bold text-[#1C1635] text-xs sm:text-sm mt-0.5 block">
                        Rp {simTotalPriceOrder.toLocaleString('id-ID')}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-500 block">Total HPP Pesanan</span>
                      <span className="font-bold text-slate-700 text-xs sm:text-sm mt-0.5 block">
                        Rp {simTotalHppOrder.toLocaleString('id-ID')}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-emerald-800 block">Laba Kotor (+Margin)</span>
                      <span className="font-bold text-emerald-700 text-xs sm:text-sm mt-0.5 block">
                        +Rp {simGrossProfitOrder.toLocaleString('id-ID')} ({simMarginPctOrder}%)
                      </span>
                    </div>
                  </div>

                  <p className="text-[9.5px] text-slate-400 text-center">
                    Total Harga Jual = Σ Harga Topping · Total HPP = HPP Dasar (Rp {baseHppPesanan.toLocaleString('id-ID')}) + Σ HPP Topping
                  </p>
                </div>
              )}

              {errors.baseHpp && (
                <p className="text-[11px] text-rose-500">{errors.baseHpp}</p>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* STEP NAVIGATION FOOTER BUTTONS                                 */}
          {/* ============================================================== */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2.5">
            {/* Left button */}
            <div>
              {currentStep === 1 ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Batal
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePrevStep}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-xs transition-all cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Kembali</span>
                </button>
              )}
            </div>

            {/* Right button */}
            <div className="flex items-center gap-2">
              {currentStep < 4 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#8B63DA] hover:bg-[#7A52CE] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
                >
                  <span>Lanjut</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isProcessingImage}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#3C21B7] hover:bg-[#3119A3] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isEditing ? 'Perbarui Produk' : 'Simpan Produk'}</span>
                </button>
              )}
            </div>
          </div>

        </form>
      </div>
    </div>
  );
};
