import React, { useState } from 'react';
import { 
  Plus, 
  Upload, 
  BookOpen, 
  Calculator, 
  Boxes, 
  Search, 
  Filter, 
  Sparkles,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { ProdukHppMetrics } from './ProdukHppMetrics';
import { KatalogCemilan } from './KatalogCemilan';
import { HppCalculator } from './HppCalculator';
import { BahanBakuTable } from './BahanBakuTable';
import { LowMarginAlert } from './LowMarginAlert';
import { AiPricingAdvisorCard } from './AiPricingAdvisorCard';
import { RecipeDetailModal } from './RecipeDetailModal';
import { AddRecipeModal } from './AddRecipeModal';
import { ImportIngredientsModal } from './ImportIngredientsModal';
import { INITIAL_PRODUCTS, ProductItem } from '../../data/productHppData';

interface ProdukHppPageProps {
  initialSubTab?: 'katalog' | 'kalkulator' | 'bahan_baku';
}

export const ProdukHppPage: React.FC<ProdukHppPageProps> = ({
  initialSubTab = 'katalog',
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'katalog' | 'kalkulator' | 'bahan_baku'>(initialSubTab);
  const [products, setProducts] = useState<ProductItem[]>(INITIAL_PRODUCTS);
  const [selectedProductForRecipe, setSelectedProductForRecipe] = useState<ProductItem | null>(null);
  const [selectedProductForCalculator, setSelectedProductForCalculator] = useState<ProductItem | undefined>(undefined);
  
  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isRecipeDetailOpen, setIsRecipeDetailOpen] = useState(false);
  const [showLowMarginAlert, setShowLowMarginAlert] = useState(true);
  const [toastNotice, setToastNotice] = useState<string | null>(null);

  const showNotification = (msg: string) => {
    setToastNotice(msg);
    setTimeout(() => setToastNotice(null), 3000);
  };

  const handleOpenRecipeDetail = (product: ProductItem) => {
    setSelectedProductForRecipe(product);
    setIsRecipeDetailOpen(true);
  };

  const handleOpenCalculatorWithProduct = (product: ProductItem) => {
    setSelectedProductForCalculator(product);
    setActiveSubTab('kalkulator');
  };

  const handleOpenCalculatorForProductName = (productName: string) => {
    const found = products.find((p) => p.name === productName);
    if (found) {
      setSelectedProductForCalculator(found);
    }
    setActiveSubTab('kalkulator');
  };

  const handleApplyPriceToPos = (productId: string, offlinePrice: number, onlinePrice: number, newHpp: number) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id === productId) {
          const newMargin = Math.round(((offlinePrice - newHpp) / offlinePrice) * 1000) / 10;
          return {
            ...p,
            sellingPriceOffline: offlinePrice,
            sellingPriceOnline: onlinePrice,
            hpp: newHpp,
            grossMargin: newMargin,
          };
        }
        return p;
      })
    );
    showNotification(`Harga jual dan HPP berhasil disinkronkan ke POS (Dine-In Rp ${offlinePrice.toLocaleString('id-ID')})`);
  };

  const handleApplyAiRecommendation = (productName: string, newPrice: number) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.name === productName) {
          const newMargin = Math.round(((newPrice - p.hpp) / newPrice) * 1000) / 10;
          return {
            ...p,
            sellingPriceOffline: newPrice,
            sellingPriceOnline: Math.round((newPrice / 0.8) / 500) * 500,
            grossMargin: newMargin,
          };
        }
        return p;
      })
    );
    showNotification(`Harga ${productName} disesuaikan ke Rp ${newPrice.toLocaleString('id-ID')}. Margin kembali sehat di atas 45%!`);
  };

  const handleQuickEditPrice = (product: ProductItem) => {
    const newPriceStr = window.prompt(`Masukkan harga jual baru untuk ${product.name} (Harga saat ini: Rp ${product.sellingPriceOffline.toLocaleString('id-ID')}):`, product.sellingPriceOffline.toString());
    if (newPriceStr) {
      const newPrice = parseInt(newPriceStr, 10);
      if (!isNaN(newPrice) && newPrice > 0) {
        handleApplyPriceToPos(product.id, newPrice, Math.round((newPrice / 0.8) / 500) * 500, product.hpp);
      }
    }
  };

  return (
    <div className="w-full flex flex-col gap-5 font-['Plus_Jakarta_Sans']">
      
      {/* 1. Header Section: Title, Segmented Navigation, and Action Buttons */}
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 pb-1 border-b border-slate-200/50">
        
        {/* Left: Title & Segmented Navigation Pills */}
        <div className="flex flex-col md:flex-row md:items-center gap-3 sm:gap-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1635]">
              Produk & HPP
            </h1>
            <p className="text-xs text-slate-500 hidden sm:block">
              Manajemen Resep, Standarisasi Biaya Dapur & Kalkulator Margin
            </p>
          </div>

          {/* Segmented Navigation Pills: Katalog Cemilan, Kalkulator HPP, Bahan Baku */}
          <div className="flex items-center bg-white/60 p-1 rounded-2xl border border-white/80 shadow-xs">
            <button
              onClick={() => setActiveSubTab('katalog')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeSubTab === 'katalog'
                  ? 'bg-[#1C1635] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Katalog Cemilan
            </button>

            <button
              onClick={() => setActiveSubTab('kalkulator')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeSubTab === 'kalkulator'
                  ? 'bg-[#1C1635] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Kalkulator HPP & Margin
            </button>

            <button
              onClick={() => setActiveSubTab('bahan_baku')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeSubTab === 'bahan_baku'
                  ? 'bg-[#1C1635] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bahan Baku
            </button>
          </div>
        </div>

        {/* Right: Primary Action Buttons */}
        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <button
            onClick={() => setIsImportModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white/70 hover:bg-white border border-slate-200/70 text-slate-700 text-xs font-semibold shadow-xs transition-all cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            <span>Impor Data Bahan</span>
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#3C21B7] hover:bg-[#3119A3] active:scale-95 text-white text-xs font-bold shadow-md shadow-[#3C21B7]/25 transition-all cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            <span>+ Tambah Resep/Menu</span>
          </button>
        </div>

      </div>

      {/* 2. Summary Metrics (Four aligned cards) */}
      <ProdukHppMetrics
        onCardClick={(metricId) => {
          if (metricId === 'average_hpp' || metricId === 'margin') {
            setActiveSubTab('kalkulator');
          } else {
            setActiveSubTab('katalog');
          }
        }}
      />

      {/* 3. Supporting Component: Low-Margin Alert Banner (if any product is < 40%) */}
      {showLowMarginAlert && (
        <LowMarginAlert
          onOpenCalculatorForProduct={handleOpenCalculatorForProductName}
          onDismiss={() => setShowLowMarginAlert(false)}
        />
      )}

      {/* 4. Supporting Component: AI Pricing Advisor Card */}
      <AiPricingAdvisorCard
        onApplyRecommendation={handleApplyAiRecommendation}
      />

      {/* 5. Main Active Sub-Tab View */}
      {activeSubTab === 'katalog' && (
        <KatalogCemilan
          products={products}
          onOpenRecipeDetail={handleOpenRecipeDetail}
          onQuickEditPrice={handleQuickEditPrice}
          onOpenAddModal={() => setIsAddModalOpen(true)}
        />
      )}

      {activeSubTab === 'kalkulator' && (
        <HppCalculator
          products={products}
          selectedProduct={selectedProductForCalculator}
          onApplyPriceToPos={handleApplyPriceToPos}
          onSaveDraft={(draft) => showNotification('Draf resep berhasil disimpan ke sistem!')}
        />
      )}

      {activeSubTab === 'bahan_baku' && (
        <BahanBakuTable
          onOpenImportModal={() => setIsImportModalOpen(true)}
          onOpenAddIngredientModal={() => setIsAddModalOpen(true)}
        />
      )}

      {/* Modals */}
      <RecipeDetailModal
        product={selectedProductForRecipe}
        isOpen={isRecipeDetailOpen}
        onClose={() => setIsRecipeDetailOpen(false)}
        onOpenCalculator={handleOpenCalculatorWithProduct}
      />

      <AddRecipeModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAddProduct={(newProd) => {
          setProducts([newProd, ...products]);
          showNotification(`Menu "${newProd.name}" berhasil ditambahkan ke katalog!`);
        }}
      />

      <ImportIngredientsModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={(count) => showNotification(`${count} bahan baku berhasil disinkronkan dari CSV!`)}
      />

      {/* Toast Notice */}
      {toastNotice && (
        <div className="fixed bottom-24 left-6 z-50 bg-[#1C1635] text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs animate-in slide-in-from-bottom duration-200 border border-white/10">
          <div className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>{toastNotice}</span>
        </div>
      )}

    </div>
  );
};
