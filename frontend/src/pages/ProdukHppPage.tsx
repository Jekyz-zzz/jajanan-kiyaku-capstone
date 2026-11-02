import React, { useState, useMemo } from 'react';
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
  Trash2
} from 'lucide-react';
import { INITIAL_PRODUCTS, ProductItem, DEFAULT_PRODUCT_CATEGORIES } from '../data/productHppData';
import { ProductCard } from '../components/produk-hpp/ProductCard';
import { ProductDetailModal } from '../components/produk-hpp/ProductDetailModal';
import { ProductFormModal } from '../components/produk-hpp/ProductFormModal';
import { ProductDeleteModal } from '../components/produk-hpp/ProductDeleteModal';

interface ProdukHppPageProps {
  onShowToast: (message: string) => void;
}

export const ProdukHppPage: React.FC<ProdukHppPageProps> = ({ onShowToast }) => {
  // Product state initialized from actual mock data
  const [products, setProducts] = useState<ProductItem[]>(INITIAL_PRODUCTS);

  // Search & Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Modals state
  const [selectedProductForDetail, setSelectedProductForDetail] = useState<ProductItem | null>(null);
  const [productToEdit, setProductToEdit] = useState<ProductItem | null>(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<ProductItem | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Available categories & statuses extracted from products and default standard categories
  const availableCategories = useMemo(() => {
    const existingCats = products.map((p) => p.category);
    const combined = Array.from(new Set([...DEFAULT_PRODUCT_CATEGORIES, ...existingCats]));
    return ['Semua', ...combined];
  }, [products]);

  const availableStatuses = ['Semua', 'Tersedia', 'Stok Kritis', 'Pre-Order'];

  // Summary Metrics calculated dynamically from active product data
  const totalProducts = products.length;
  const activeProducts = products.filter((p) => p.status === 'Tersedia').length;
  const totalCategories = new Set(products.map((p) => p.category)).size;
  const needsEvaluationCount = products.filter((p) => p.grossMargin < 50 || p.hpp === 0).length;

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase().trim());
      const matchCategory = categoryFilter === 'Semua' || p.category === categoryFilter;
      const matchStatus = statusFilter === 'Semua' || p.status === statusFilter;
      return matchSearch && matchCategory && matchStatus;
    });
  }, [products, searchQuery, categoryFilter, statusFilter]);

  // Handlers
  const handleOpenAdd = () => {
    setProductToEdit(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (prod: ProductItem) => {
    setProductToEdit(prod);
    setIsFormModalOpen(true);
  };

  const handleOpenDetail = (prod: ProductItem) => {
    setSelectedProductForDetail(prod);
  };

  const handleOpenDelete = (prod: ProductItem) => {
    setProductToDelete(prod);
    setIsDeleteModalOpen(true);
  };

  const handleSaveProduct = (savedProduct: ProductItem) => {
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === savedProduct.id);
      if (exists) {
        return prev.map((p) => (p.id === savedProduct.id ? savedProduct : p));
      } else {
        return [savedProduct, ...prev];
      }
    });
    const actionLabel = productToEdit ? 'diperbarui' : 'ditambahkan';
    onShowToast(`Produk "${savedProduct.name}" berhasil ${actionLabel}.`);
  };

  const handleDeleteConfirmed = (productId: string) => {
    const target = products.find((p) => p.id === productId);
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    if (target) {
      onShowToast(`Produk "${target.name}" telah dihapus.`);
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('Semua');
    setStatusFilter('Semua');
  };

  const isFiltered = searchQuery !== '' || categoryFilter !== 'Semua' || statusFilter !== 'Semua';

  return (
    <div className="w-full flex flex-col gap-4 sm:gap-5 font-['Plus_Jakarta_Sans'] pb-8">

      {/* 1. Page Header: Compact & consistent with Dashboard HeaderBar */}
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 pb-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1635]">
            Produk & HPP
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola produk, harga jual, dan biaya produksi.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-2 px-4 py-2 sm:py-2.5 rounded-2xl bg-[#8B63DA] hover:bg-[#7A52CE] active:bg-[#6941BD] text-white text-xs sm:text-sm font-semibold shadow-xs hover:shadow-sm transition-all cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            <span>Tambah Produk</span>
          </button>
        </div>
      </div>

      {/* 2. Summary Metrics: 4 clean cards matching Dashboard MetricCards */}
      <section aria-label="Ringkasan Katalog Produk" className="w-full">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">

          {/* Card 1: Total Produk */}
          <div className="bg-white rounded-[26px] p-5 shadow-xs border border-white/60 hover:shadow-md hover:border-[#8B63DA]/40 transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-full bg-purple-50 flex items-center justify-center text-[#3C21B7]">
                    <Package className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-semibold text-slate-700">Total Produk</span>
                </div>
                <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                  Katalog
                </span>
              </div>

              <div className="flex items-baseline gap-2">
                <span className="text-2xl lg:text-[26px] font-bold text-[#1C1635] tracking-tight tabular-nums">
                  {totalProducts} Menu
                </span>
              </div>

              <div className="text-[11px] text-slate-500 mt-1">
                Terdaftar dalam sistem operasional
              </div>
            </div>
          </div>

          {/* Card 2: Produk Aktif */}
          <div className="bg-white rounded-[26px] p-5 shadow-xs border border-white/60 hover:shadow-md hover:border-[#8B63DA]/40 transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-semibold text-slate-700">Produk Aktif</span>
                </div>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                  Siap Jual
                </span>
              </div>

              <div className="flex items-baseline gap-2">
                <span className="text-2xl lg:text-[26px] font-bold text-emerald-700 tracking-tight tabular-nums">
                  {activeProducts} Menu
                </span>
              </div>


            </div>
          </div>

          {/* Card 3: Kategori Menu */}
          <div className="bg-white rounded-[26px] p-5 shadow-xs border border-white/60 hover:shadow-md hover:border-[#8B63DA]/40 transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-full bg-indigo-50 flex items-center justify-center text-[#8B63DA]">
                    <Layers className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-semibold text-slate-700">Kategori Menu</span>
                </div>
                <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                  Klasifikasi
                </span>
              </div>

              <div className="flex items-baseline gap-2">
                <span className="text-2xl lg:text-[26px] font-bold text-[#1C1635] tracking-tight tabular-nums">
                  {totalCategories} Kategori
                </span>
              </div>

              <div className="text-[11px] text-slate-500 mt-1">
                Risoles, dimsum, & gorengan renyah
              </div>
            </div>
          </div>

          {/* Card 4: Margin Perlu Evaluasi */}
          <div className="bg-white rounded-[26px] p-5 shadow-xs border border-white/60 hover:shadow-md hover:border-[#8B63DA]/40 transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-full bg-amber-50 flex items-center justify-center text-amber-500">
                    <AlertTriangle className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-semibold text-slate-700">Margin Perlu Evaluasi</span>
                </div>
                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                  &lt; 50%
                </span>
              </div>

              <div className="flex items-baseline gap-2">
                <span className="text-2xl lg:text-[26px] font-bold text-amber-600 tracking-tight tabular-nums">
                  {needsEvaluationCount} Menu
                </span>
              </div>

              <div className="text-[11px] text-slate-500 mt-1">
                Margin kotor di bawah ambang target 50%
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* 3. Catalog Controls: Search, Filters, and Layout Switcher */}
      <div className="w-full bg-white/90 backdrop-blur-md rounded-[24px] p-3 sm:p-4 border border-white/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">

        {/* Search input with rounded pill design */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama produk cemilan..."
            className="w-full pl-10 pr-4 py-2 rounded-2xl bg-slate-50/80 border border-slate-200/80 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#8B63DA] transition-all"
          />
        </div>

        {/* Filters and View Mode Controls */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          {/* Category Filter */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">Kategori:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200/80 bg-slate-50 text-slate-700 font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B63DA] cursor-pointer"
            >
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200/80 bg-slate-50 text-slate-700 font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#8B63DA] cursor-pointer"
            >
              {availableStatuses.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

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

          {/* View Mode Toggle: Grid vs Table */}
          <div className="flex items-center bg-slate-100/90 p-1 rounded-xl shrink-0 border border-slate-200/60 ml-1">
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
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              Rumus: Laba Kotor = Harga Jual − HPP per Unit
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[760px]">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/70">
                <tr>
                  <th className="py-3 px-4">Nama Produk</th>
                  <th className="py-3 px-3">Kategori</th>
                  <th className="py-3 px-3 text-right">HPP per Unit</th>
                  <th className="py-3 px-3 text-right">Harga Jual</th>
                  <th className="py-3 px-3 text-right">Laba Kotor per Unit</th>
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
                              <div className="font-semibold text-slate-900 group-hover:text-[#3C21B7] transition-colors">
                                {product.name}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                ID: {product.id}
                              </div>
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
                              <span className="font-semibold text-[#3C21B7] text-xs">Mengikuti Topping</span>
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
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-medium ${product.status === 'Tersedia'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                                : product.status === 'Stok Kritis'
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200/60'
                                  : 'bg-purple-50 text-purple-700 border border-purple-200/60'
                              }`}
                          >
                            {product.status}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenDetail(product)}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#3C21B7] bg-[#FAF7FD] hover:bg-[#EDE7F6] border border-[#DECDF6] transition-colors cursor-pointer"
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

      {/* Footer Info Count */}
      <div className="flex items-center justify-between text-xs text-slate-400 px-1 pt-1">
        <span>Menampilkan {filteredProducts.length} dari {products.length} menu cemilan</span>
        <span>Kiyaku Business Management</span>
      </div>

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
        onClose={() => setIsFormModalOpen(false)}
        productToEdit={productToEdit}
        onSave={handleSaveProduct}
      />

      {/* 3. Delete Confirmation Modal */}
      <ProductDeleteModal
        product={productToDelete}
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirmed}
      />

    </div>
  );
};
