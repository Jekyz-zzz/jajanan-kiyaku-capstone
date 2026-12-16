import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Search,
  RotateCcw,
  Package,
  Layers,
  CheckCircle2,
  AlertTriangle,
  LayoutGrid,
  List,
  Eye,
  Edit2,
  Trash2,
  PackageOpen,
  Power
} from 'lucide-react';
import { ProductItem, DEFAULT_PRODUCT_CATEGORIES } from '../data/productHppData';
import { useProductStore } from '../hooks/useProductStore';
import { useIngredientStore } from '../hooks/useIngredientStore';
import { useAuthStore } from '../hooks/useAuthStore';
import { productStore } from '../data/productStore';
import { ingredientStore } from '../data/ingredientStore';
import { ProductCard } from '../components/produk-hpp/ProductCard';
import { ProductDetailModal } from '../components/produk-hpp/ProductDetailModal';
import { ProductFormModal } from '../components/produk-hpp/ProductFormModal';
import { ProductDeleteModal } from '../components/produk-hpp/ProductDeleteModal';
import { IngredientManagerSection } from '../components/produk-hpp/IngredientManagerSection';
import { aiRecommendationBridge } from '../data/aiRecommendationBridge';
import { CustomDropdown } from '../components/common/CustomDropdown';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useProductCategories } from '../hooks/useProductCategories';

import { ToastType } from '../components/common/Toast';
import { formatProductDisplayName } from '../utils/priceCalculator';

interface ProdukHppPageProps {
  onShowToast: (message: string, type?: ToastType) => void;
}

export const ProdukHppPage: React.FC<ProdukHppPageProps> = ({ onShowToast }) => {
  // Product & ingredient states from persistent reactive stores
  const {
    products,
    addProductAsync,
    updateProductAsync,
    toggleProductActiveAsync,
    getProductUsageInfo,
    deleteProductSafeAsync,
  } = useProductStore();
  const { ingredients } = useIngredientStore({ includeInactive: true });
  const { isAdminPusat } = useAuthStore();

  useEffect(() => {
    if (isAdminPusat) {
      void ingredientStore.syncFromBackend().catch(() => {});
    }
    void productStore.syncFromBackend(isAdminPusat).catch(() => {});
  }, [isAdminPusat]);

  // Active sub-tab: Produk & HPP vs Master Bahan Baku
  const [activeTab, setActiveTab] = useState<'products' | 'ingredients'>('products');
  const [ingredientAddSignal, setIngredientAddSignal] = useState(0);

  // Search & Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Modals state
  const [selectedProductForDetail, setSelectedProductForDetail] = useState<ProductItem | null>(null);
  const [productToEdit, setProductToEdit] = useState<ProductItem | null>(null);
  const [aiDraft, setAiDraft] = useState<Partial<ProductItem> | null>(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<ProductItem | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [productToToggle, setProductToToggle] = useState<ProductItem | null>(null);
  const [isTogglingProduct, setIsTogglingProduct] = useState(false);

  // Listen to incoming AI HPP Recommendations
  useEffect(() => {
    const checkPending = () => {
      const pending = aiRecommendationBridge.consumePendingRecommendation();
      if (pending) {
        setActiveTab('products');
        setProductToEdit(null);
        setAiDraft({
          name: pending.productName,
          category: pending.category,
          sellingPriceOffline: pending.recommendedPrice,
          sellingPriceOnline: pending.suggestedOnlinePrice || Math.round((pending.recommendedPrice * 1.25) / 500) * 500,
          packagingCost: 500,
          operationalCost: 500,
        });
        setIsFormModalOpen(true);
        onShowToast('Rekomendasi harga diterapkan ke form.', 'info');
      }
    };

    checkPending();
    const unsub = aiRecommendationBridge.subscribe((rec) => {
      if (rec) {
        checkPending();
      }
    });
    return unsub;
  }, [onShowToast]);

  // Available categories & statuses extracted from products and default standard categories
  const { categories } = useProductCategories();
  const availableCategories = useMemo(() => {
    const existingCats = products.map((p) => p.category);
    const combined = Array.from(new Set([...categories, ...existingCats]));
    return ['Semua', ...combined];
  }, [categories, products]);

  const availableStatuses = ['Semua', 'Tersedia', 'Stok Kritis', 'Pre-Order', 'Nonaktif'];

  // Summary Metrics calculated dynamically from active product data
  const totalProducts = products.length;
  const activeProducts = products.filter(
    (p) => p.isActive !== false && p.status === 'Tersedia'
  ).length;
  const totalCategories = new Set(products.map((p) => p.category)).size;
  const needsEvaluationCount = products.filter((p) => p.grossMargin < 50 || p.hpp === 0).length;

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase().trim());
      const matchCategory = categoryFilter === 'Semua' || p.category === categoryFilter;
      const isActive = p.isActive !== false;
      const matchStatus =
        statusFilter === 'Semua'
          ? true
          : statusFilter === 'Nonaktif'
            ? !isActive
            : isActive && p.status === statusFilter;
      return matchSearch && matchCategory && matchStatus;
    });
  }, [products, searchQuery, categoryFilter, statusFilter]);

  // Handlers
  const handleOpenAdd = () => {
    setProductToEdit(null);
    setAiDraft(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (prod: ProductItem) => {
    setProductToEdit(prod);
    setAiDraft(null);
    setIsFormModalOpen(true);
  };

  const handleOpenDetail = (prod: ProductItem) => {
    setSelectedProductForDetail(prod);
  };

  const handleOpenDelete = (prod: ProductItem) => {
    setProductToDelete(prod);
    setIsDeleteModalOpen(true);
  };

  const handleSaveProduct = async (savedProduct: ProductItem): Promise<boolean> => {
    try {
      if (productToEdit) {
        const updated = await updateProductAsync(savedProduct.id, savedProduct);
        if (updated) {
          onShowToast('Perubahan berhasil disimpan.', 'success');
          return true;
        }
        onShowToast('Gagal menyimpan data.', 'error');
        return false;
      }

      const added = await addProductAsync(savedProduct);
      if (added && added.id) {
        onShowToast('Produk berhasil ditambahkan.', 'success');
        return true;
      }
      onShowToast('Gagal menyimpan data.', 'error');
      return false;
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || err?.message || 'Gagal menyimpan data.';
      onShowToast(msg, 'error');
      return false;
    }
  };

  const handleDeleteConfirmed = async (productId: string): Promise<boolean> => {
    try {
      const res = await deleteProductSafeAsync(productId);
      if (res.ok) {
        onShowToast('Produk berhasil dihapus.', 'success');
        return true;
      }
      onShowToast(
        res.blockedByRelation ? 'Produk tidak dapat dihapus.' : res.error || 'Gagal menghapus produk.',
        res.blockedByRelation ? 'warning' : 'error'
      );
      return false;
    } catch {
      onShowToast('Gagal menghapus produk.', 'error');
      return false;
    }
  };

  const executeToggleProductActive = async (prod: ProductItem, forceActive?: boolean): Promise<boolean> => {
    if (isTogglingProduct) return false;
    setIsTogglingProduct(true);
    try {
      const res = await toggleProductActiveAsync(prod.id, forceActive);
      if (res.ok && res.product) {
        const isNowActive = res.product.isActive !== false;
        onShowToast(
          isNowActive ? 'Produk berhasil diaktifkan kembali.' : 'Produk berhasil dinonaktifkan.',
          'success'
        );
        return true;
      }
      onShowToast(res.error || 'Gagal mengubah status produk.', 'error');
      return false;
    } finally {
      setIsTogglingProduct(false);
      setProductToToggle(null);
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('Semua');
    setStatusFilter('Semua');
  };

  const isFiltered = searchQuery !== '' || categoryFilter !== 'Semua' || statusFilter !== 'Semua';

  return (
    <div className="w-full flex flex-col gap-4 sm:gap-5 font-jakarta pb-8">

      {/* 1. Page Header: Compact & consistent with Dashboard HeaderBar */}
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 pb-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1635]">
            {activeTab === 'products' ? 'Produk & HPP' : 'Master Bahan Baku'}
          </h1>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          {activeTab === 'products' ? (
            <button
              onClick={handleOpenAdd}
              className="flex items-center gap-2 px-4 py-2 sm:py-2.5 rounded-2xl bg-[#6C47FF] hover:bg-[#5B3AE0] active:scale-98 text-white text-xs sm:text-sm font-semibold shadow-xs hover:shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              <span>Tambah Produk</span>
            </button>
          ) : (
            <button
              onClick={() => setIngredientAddSignal((c) => c + 1)}
              className="flex items-center gap-2 px-4 py-2 sm:py-2.5 rounded-2xl bg-[#6C47FF] hover:bg-[#5B3AE0] active:scale-98 text-white text-xs sm:text-sm font-semibold shadow-xs hover:shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              <span>Tambah Bahan Baku</span>
            </button>
          )}
        </div>
      </div>

      {/* 1b. Module Tab Switcher */}
      <div
        role="tablist"
        aria-label="Navigasi Modul Produk & Bahan Baku"
        className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex items-center sm:self-start bg-white/90 p-1.5 rounded-2xl border border-white/80 shadow-xs gap-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'products'}
          onClick={() => setActiveTab('products')}
          className={`flex items-center justify-center sm:justify-start gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'products'
              ? 'bg-[#6C47FF] text-white shadow-xs'
              : 'text-slate-600 hover:text-[#1C1635] hover:bg-slate-50'
          }`}
        >
          <Package className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Produk &amp; HPP</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
              activeTab === 'products'
                ? 'bg-white/20 text-white'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {totalProducts}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ingredients'}
          onClick={() => setActiveTab('ingredients')}
          className={`flex items-center justify-center sm:justify-start gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'ingredients'
              ? 'bg-[#6C47FF] text-white shadow-xs'
              : 'text-slate-600 hover:text-[#1C1635] hover:bg-slate-50'
          }`}
        >
          <PackageOpen className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Master Bahan Baku</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
              activeTab === 'ingredients'
                ? 'bg-white/20 text-white'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {ingredients.length}
          </span>
        </button>
      </div>

      {activeTab === 'ingredients' ? (
        <IngredientManagerSection
          products={products}
          onShowToast={onShowToast}
          isAddModalSignal={ingredientAddSignal}
        />
      ) : (
        <>

      {/* 2. Summary Metrics: 4 clean cards */}
      <section aria-label="Ringkasan Katalog Produk" className="w-full">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">

          {/* Card 1: Total Produk */}
          <div className="bg-white rounded-[24px] p-4 sm:p-5 shadow-xs border border-slate-200/80 transition-all flex flex-col justify-between">
            <div className="flex items-center gap-2 mb-2.5">
              <div className="w-7 h-7 rounded-xl bg-[#ECEAF8] flex items-center justify-center text-[#6C47FF] shrink-0">
                <Package className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-slate-600">Total Produk</span>
            </div>
            <span className="text-lg sm:text-xl xl:text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums">
              {totalProducts} Menu
            </span>
          </div>

          {/* Card 2: Produk Aktif */}
          <div className="bg-white rounded-[24px] p-4 sm:p-5 shadow-xs border border-slate-200/80 transition-all flex flex-col justify-between">
            <div className="flex items-center gap-2 mb-2.5">
              <div className="w-7 h-7 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-slate-600">Siap Jual</span>
            </div>
            <span className="text-lg sm:text-xl xl:text-2xl font-bold text-emerald-700 tracking-tight tabular-nums">
              {activeProducts} Menu
            </span>
          </div>

          {/* Card 3: Kategori Menu */}
          <div className="bg-white rounded-[24px] p-4 sm:p-5 shadow-xs border border-slate-200/80 transition-all flex flex-col justify-between">
            <div className="flex items-center gap-2 mb-2.5">
              <div className="w-7 h-7 rounded-xl bg-[#ECEAF8] flex items-center justify-center text-[#6C47FF] shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-slate-600">Kategori</span>
            </div>
            <span className="text-lg sm:text-xl xl:text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums">
              {totalCategories} Kategori
            </span>
          </div>

          {/* Card 4: Margin Perlu Evaluasi */}
          <div className="bg-white rounded-[24px] p-4 sm:p-5 shadow-xs border border-slate-200/80 transition-all flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1 mb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-xl bg-amber-50 flex items-center justify-center text-amber-500 shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-600">Margin &lt;50%</span>
              </div>
            </div>
            <span className="text-lg sm:text-xl xl:text-2xl font-bold text-amber-600 tracking-tight tabular-nums">
              {needsEvaluationCount} Menu
            </span>
          </div>

        </div>
      </section>

      {/* 3. Catalog Controls: Search, Filters, and Layout Switcher */}
      <div className="w-full bg-white/90 backdrop-blur-md rounded-[24px] p-3 sm:p-4 border border-white/80 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 text-xs">

        {/* Search input with rounded pill design */}
        <div className="relative flex-1 lg:max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama produk cemilan..."
            className="w-full pl-10 pr-4 py-2 rounded-2xl bg-slate-50/80 border border-slate-200/80 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF] transition-all"
          />
        </div>

        {/* Filters and View Mode Controls */}
        <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 py-0.5">
          {/* Category Filter */}
          <CustomDropdown
            options={availableCategories}
            value={categoryFilter}
            onChange={setCategoryFilter}
            prefix="Kategori:"
            compact
            className="shrink-0"
          />

          {/* Status Filter */}
          <CustomDropdown
            options={availableStatuses}
            value={statusFilter}
            onChange={setStatusFilter}
            prefix="Status:"
            compact
            className="shrink-0"
          />

          {/* Reset Filters button */}
          {isFiltered && (
            <button
              onClick={handleResetFilters}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              title="Reset Filter"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="text-[11px]">Reset</span>
            </button>
          )}

          {/* View Mode Toggle: Grid vs Table (Desktop only; Mobile uses responsive Card Grid) */}
          <div className="hidden sm:flex items-center bg-slate-100/90 p-1 rounded-xl shrink-0 border border-slate-200/60 ml-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${viewMode === 'grid'
                ? 'bg-white text-[#1C1635] shadow-xs'
                : 'text-slate-500 hover:text-slate-900'
                }`}
              title="Tampilan Katalog Kartu Foto"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Katalog</span>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${viewMode === 'table'
                ? 'bg-white text-[#1C1635] shadow-xs'
                : 'text-slate-500 hover:text-slate-900'
                }`}
              title="Tampilan Tabel Ringkas"
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tabel</span>
            </button>
          </div>

        </div>

      </div>

      {/* 4. Main Product Catalog Interface */}
      {viewMode === 'grid' ? (
        /* A. RESPONSIVE CARD GRID (4 cols desktop, 3 cols laptop, 2 cols tablet, 1-2 mobile) */
        <div>
          {filteredProducts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onOpenDetail={handleOpenDetail}
                  onOpenEdit={handleOpenEdit}
                  onOpenDelete={handleOpenDelete}
                  onToggleActive={(prod) => setProductToToggle(prod)}
                />
              ))}
            </div>
          ) : (
            /* Empty State */
            <div className="w-full bg-white rounded-[26px] p-10 sm:p-14 text-center border border-white/80 shadow-xs flex flex-col items-center justify-center">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#1C1635]">
                Tidak ada produk yang cocok
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Tidak ditemukan produk cemilan dengan kata kunci atau filter yang Anda pilih.
              </p>
              {isFiltered && (
                <button
                  onClick={handleResetFilters}
                  className="mt-4 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Reset Semua Filter
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        /* B. OPTIONAL COMPACT TABLE VIEW */
        <div className="w-full bg-white rounded-[26px] border border-white/80 shadow-xs overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between text-xs text-slate-500 bg-slate-50/50">
            <span className="font-semibold text-slate-700">
              Daftar Produk ({filteredProducts.length} dari {products.length})
            </span>

          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[760px]">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/70">
                <tr>
                  <th className="py-3 px-4">Nama Produk</th>
                  <th className="py-3 px-3">Kategori</th>
                  <th className="py-3 px-3 text-right">HPP </th>
                  <th className="py-3 px-3 text-right">Harga Jual</th>
                  <th className="py-3 px-3 text-right">Laba Kotor</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.length > 0 ? (
                  filteredProducts.map((product) => {
                    const grossProfit = product.sellingPriceOffline - product.hpp;
                    const marginPct = product.sellingPriceOffline > 0
                      ? ((grossProfit / product.sellingPriceOffline) * 100).toFixed(1)
                      : '0';
                    const isMarginHealthy = parseFloat(marginPct) >= 50;

                    return (
                      <tr
                        key={product.id}
                        className="hover:bg-[#FAF7FD]/50 transition-colors group"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            {product.imageUrl ? (
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                className="w-9 h-9 rounded-xl object-cover shrink-0 bg-slate-100 border border-slate-200/60"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = 'none';
                                }}
                              />
                            ) : null}
                            <div>
                              <div className="font-semibold text-slate-900 group-hover:text-[#6C47FF] transition-colors">
                                {formatProductDisplayName(product)}
                              </div>
                              {product.yieldQuantity && product.yieldQuantity > 1 && (
                                <div className="text-[11px] text-slate-400">
                                  Batch: {product.yieldQuantity} {product.yieldUnit || product.salesUnit}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          <span className="text-slate-600 font-medium">
                            {product.category}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-right font-medium text-slate-700">
                          {product.productKind === 'topping' ? (
                            <div>
                              <span>Rp {product.hpp.toLocaleString('id-ID')}</span>
                              <span className="block text-[10px] text-slate-400">Dasar (+topping)</span>
                            </div>
                          ) : (
                            <span>Rp {product.hpp.toLocaleString('id-ID')}</span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right font-bold text-[#1C1635]">
                          {product.productKind === 'topping' ? (
                            <div>
                              <span>Rp {product.sellingPriceOffline.toLocaleString('id-ID')}</span>
                              <span className="block text-[10px] text-slate-400 font-normal">Dasar POS</span>
                            </div>
                          ) : (
                            <span>Rp {product.sellingPriceOffline.toLocaleString('id-ID')}</span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right">
                          {product.productKind === 'topping' ? (
                            <div>
                              <span className="font-semibold text-[#6C47FF] text-xs">Mengikuti Topping</span>
                              <span className="block text-[10px] text-slate-400">
                                {product.toppings?.filter((t) => t.isActive).length || 0} topping aktif
                              </span>
                            </div>
                          ) : (
                            <div>
                              <div className="font-bold text-emerald-700">
                                +Rp {grossProfit.toLocaleString('id-ID')}
                              </div>
                              <div className={`text-[10px] font-semibold ${isMarginHealthy ? 'text-slate-400' : 'text-amber-600'}`}>
                                ({marginPct}%) {isMarginHealthy ? '' : '⚠️'}
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3 text-center">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-medium ${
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
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenDetail(product)}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#6C47FF] bg-[#ECEAF8]/60 hover:bg-[#ECEAF8] border border-[#6C47FF]/20 transition-colors cursor-pointer"
                              title="Lihat rincian kalkulasi HPP"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Rincian</span>
                            </button>
                            <button
                              onClick={() => handleOpenEdit(product)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                              title="Edit produk"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setProductToToggle(product)}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                product.isActive !== false
                                  ? 'text-slate-400 hover:text-amber-600 hover:bg-amber-50'
                                  : 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100'
                              }`}
                              title={
                                product.isActive !== false
                                  ? 'Nonaktifkan produk'
                                  : 'Aktifkan kembali produk'
                              }
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleOpenDelete(product)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Hapus produk"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                        <p className="font-semibold text-slate-800 text-sm">
                          Tidak ada produk yang cocok
                        </p>
                        {isFiltered && (
                          <button
                            onClick={handleResetFilters}
                            className="mt-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors cursor-pointer"
                          >
                            Reset Semua Filter
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}


      {/* Modals */}
      {/* 1. Practical HPP & Recipe Detail Modal */}
      <ProductDetailModal
        product={selectedProductForDetail}
        isOpen={!!selectedProductForDetail}
        onClose={() => setSelectedProductForDetail(null)}
        onEdit={(prod) => {
          setSelectedProductForDetail(null);
          handleOpenEdit(prod);
        }}
      />

      {/* 2. Add / Edit Product Modal with structured fields */}
      <ProductFormModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setAiDraft(null);
        }}
        productToEdit={productToEdit}
        initialDraft={aiDraft}
        onSave={handleSaveProduct}
      />

      {/* 3. Delete Confirmation / Protection Modal */}
      <ProductDeleteModal
        product={productToDelete}
        usageInfo={productToDelete ? getProductUsageInfo(productToDelete.id) : undefined}
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirmed}
        onDeactivate={(productId) => {
          const target = products.find((p) => p.id === productId);
          return target ? executeToggleProductActive(target, false) : false;
        }}
      />

      {/* 4. Toggle Active Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!productToToggle}
        variant={productToToggle?.isActive === false ? 'primary' : 'warning'}
        title={
          productToToggle?.isActive === false
            ? 'Aktifkan kembali produk ini?'
            : 'Nonaktifkan produk ini?'
        }
        itemName={productToToggle?.name}
        message={
          productToToggle?.isActive === false
            ? 'Produk akan tampil kembali pada menu kasir POS.'
            : 'Produk nonaktif tidak akan muncul pada pilihan transaksi baru, namun riwayat penjualan dan laporan tetap aman.'
        }
        confirmLabel={
          productToToggle?.isActive === false ? 'Ya, aktifkan' : 'Ya, nonaktifkan'
        }
        cancelLabel="Batal"
        isLoading={isTogglingProduct}
        onCancel={() => {
          if (!isTogglingProduct) setProductToToggle(null);
        }}
        onConfirm={() => {
          if (productToToggle) executeToggleProductActive(productToToggle);
        }}
      />
        </>
      )}

    </div>
  );
};
