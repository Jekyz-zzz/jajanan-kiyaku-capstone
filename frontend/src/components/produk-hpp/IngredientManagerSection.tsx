import React, { useMemo, useState } from 'react';
import {
  Search,
  RotateCcw,
  PackageOpen,
  Layers,
  Link2,
  PowerOff,
  Edit2,
  Trash2,
  Power,
  AlertTriangle,
  X,
  Plus,
  TrendingUp,
  History,
} from 'lucide-react';
import { IngredientItem, ProductItem } from '../../data/productHppData';
import {
  IngredientInput,
  IngredientMutationResult,
  IngredientPriceUpdateInput,
} from '../../data/ingredientStore';
import { useIngredientStore } from '../../hooks/useIngredientStore';
import { CustomDropdown } from '../common/CustomDropdown';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { ToastType } from '../common/Toast';
import { IngredientFormModal } from './IngredientFormModal';
import { IngredientPriceUpdateModal } from './IngredientPriceUpdateModal';
import { IngredientPriceHistoryModal } from './IngredientPriceHistoryModal';
import { normalizeUnit } from '../../utils/unitConverter';

interface IngredientManagerSectionProps {
  products: ProductItem[];
  onShowToast: (message: string, type?: ToastType) => void;
  isAddModalSignal?: number;
}

function formatCost(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  });
}

export const IngredientManagerSection: React.FC<IngredientManagerSectionProps> = ({
  products,
  onShowToast,
  isAddModalSignal = 0,
}) => {
  const {
    ingredients,
    addIngredientAsync,
    updateIngredientAsync,
    updateIngredientPriceAsync,
    deleteIngredientAsync,
    getIngredientUsageInfo,
    getPriceHistory,
  } = useIngredientStore({ includeInactive: true });

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Aktif' | 'Nonaktif'>('Semua');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [ingredientToEdit, setIngredientToEdit] = useState<IngredientItem | null>(null);
  const [ingredientForPriceUpdate, setIngredientForPriceUpdate] = useState<IngredientItem | null>(null);
  const [ingredientForHistory, setIngredientForHistory] = useState<IngredientItem | null>(null);
  const [ingredientToDelete, setIngredientToDelete] = useState<IngredientItem | null>(null);
  const [ingredientToToggle, setIngredientToToggle] = useState<IngredientItem | null>(null);
  const [isActionSubmitting, setIsActionSubmitting] = useState(false);
  const actionLockRef = React.useRef(false);

  // Sync external header "+ Tambah Bahan Baku" click signal
  const lastSignalRef = React.useRef(isAddModalSignal);
  React.useEffect(() => {
    if (isAddModalSignal > lastSignalRef.current) {
      lastSignalRef.current = isAddModalSignal;
      setIngredientToEdit(null);
      setIsFormOpen(true);
    }
  }, [isAddModalSignal]);

  // Count how many products reference each ingredient
  const usageCountMap = useMemo(() => {
    const map = new Map<string, number>();

    ingredients.forEach((ing) => {
      const ingId = ing.id;
      const ingNameLower = ing.name.trim().toLowerCase();
      const count = products.filter((prod) => {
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
      map.set(ingId, count);
    });

    return map;
  }, [ingredients, products]);

  // Available categories from stored ingredients
  const availableCategories = useMemo(() => {
    const unique = Array.from(
      new Set(ingredients.map((i) => (i.category || 'Bahan Baku').trim()).filter(Boolean))
    );
    return ['Semua', ...unique];
  }, [ingredients]);

  // Summary metrics
  const totalIngredients = ingredients.length;
  const activeCount = ingredients.filter((i) => i.isActive !== false).length;
  const inactiveCount = totalIngredients - activeCount;
  const categoryCount = Math.max(0, availableCategories.length - 1);
  const linkedCount = ingredients.filter((i) => (usageCountMap.get(i.id) || 0) > 0).length;

  // Filtered list
  const filteredIngredients = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return ingredients.filter((ing) => {
      const matchSearch =
        !q ||
        ing.name.toLowerCase().includes(q) ||
        (ing.code || '').toLowerCase().includes(q) ||
        (ing.supplier || '').toLowerCase().includes(q);
      const matchCategory =
        categoryFilter === 'Semua' || (ing.category || 'Bahan Baku') === categoryFilter;
      const isIngActive = ing.isActive !== false;
      const matchStatus =
        statusFilter === 'Semua' ||
        (statusFilter === 'Aktif' && isIngActive) ||
        (statusFilter === 'Nonaktif' && !isIngActive);
      return matchSearch && matchCategory && matchStatus;
    });
  }, [ingredients, searchQuery, categoryFilter, statusFilter]);

  const isFiltered =
    searchQuery.trim() !== '' || categoryFilter !== 'Semua' || statusFilter !== 'Semua';

  const handleResetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('Semua');
    setStatusFilter('Semua');
  };

  const handleOpenAdd = () => {
    setIngredientToEdit(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (ing: IngredientItem) => {
    setIngredientToEdit(ing);
    setIsFormOpen(true);
  };

  const handleSaveIngredient = async (
    input: IngredientInput,
    editId?: string
  ): Promise<IngredientMutationResult> => {
    if (editId) {
      const res = await updateIngredientAsync(editId, input);
      if (res.ok && res.ingredient) {
        onShowToast('Perubahan berhasil disimpan.', 'success');
      }
      return res;
    }

    const res = await addIngredientAsync(input);
    if (res.ok && res.ingredient) {
      onShowToast('Bahan baku berhasil ditambahkan.', 'success');
    }
    return res;
  };

  const handleSaveIngredientPrice = async (
    id: string,
    input: IngredientPriceUpdateInput
  ): Promise<IngredientMutationResult> => {
    const res = await updateIngredientPriceAsync(id, input);
    if (res.ok && res.ingredient) {
      if (!res.priceChanged) {
        onShowToast('Harga bahan tidak berubah.', 'info');
      } else {
        onShowToast('Harga bahan berhasil diperbarui.', 'success');
      }
    }
    return res;
  };

  const executeToggleActive = async (ing: IngredientItem, forceActive?: boolean) => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setIsActionSubmitting(true);

    const nextActive = typeof forceActive === 'boolean' ? forceActive : ing.isActive === false;
    const res = await updateIngredientAsync(ing.id, { isActive: nextActive });
    if (res.ok) {
      onShowToast(
        nextActive
          ? 'Bahan baku berhasil diaktifkan kembali.'
          : 'Bahan baku berhasil dinonaktifkan.',
        'success'
      );
    } else {
      onShowToast(res.error || 'Gagal memperbarui status bahan baku.', 'error');
    }

    actionLockRef.current = false;
    setIsActionSubmitting(false);
    setIngredientToToggle(null);
  };

  const handleToggleActive = (ing: IngredientItem) => {
    setIngredientToToggle(ing);
  };

  const handleConfirmDelete = async (id: string) => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setIsActionSubmitting(true);

    const res = await deleteIngredientAsync(id);
    if (res.ok) {
      onShowToast('Bahan baku berhasil dihapus.', 'success');
    } else {
      onShowToast(
        res.blockedByRelation ? 'Bahan baku tidak dapat dihapus.' : res.error || 'Gagal menghapus bahan baku.',
        res.blockedByRelation ? 'warning' : 'error'
      );
    }

    actionLockRef.current = false;
    setIsActionSubmitting(false);
    setIngredientToDelete(null);
  };

  return (
    <div className="w-full flex flex-col gap-4 sm:gap-5">
      {/* 1. Summary Metrics */}
      <section aria-label="Ringkasan Master Bahan Baku" className="w-full">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white rounded-[22px] sm:rounded-[26px] p-3.5 sm:p-4 xl:p-5 shadow-xs border border-white/60 flex flex-col justify-between">
            <div className="flex items-center gap-2 mb-2.5">
              <div className="w-6 h-6 rounded-full bg-purple-50 flex items-center justify-center text-[#6C47FF] shrink-0">
                <PackageOpen className="w-3.5 h-3.5" />
              </div>
              <span className="text-[11px] sm:text-xs font-semibold text-slate-600">Total Bahan</span>
            </div>
            <div className="text-lg sm:text-xl xl:text-[26px] font-bold text-[#1C1635] tracking-tight tabular-nums">
              {totalIngredients} <span className="text-xs font-semibold text-emerald-600">({activeCount} aktif)</span>
            </div>
          </div>

          <div className="bg-white rounded-[22px] sm:rounded-[26px] p-3.5 sm:p-4 xl:p-5 shadow-xs border border-white/60 flex flex-col justify-between">
            <div className="flex items-center gap-2 mb-2.5">
              <div className="w-6 h-6 rounded-full bg-purple-50 flex items-center justify-center text-[#6C47FF] shrink-0">
                <Layers className="w-3.5 h-3.5" />
              </div>
              <span className="text-[11px] sm:text-xs font-semibold text-slate-600">Kategori</span>
            </div>
            <div className="text-lg sm:text-xl xl:text-[26px] font-bold text-[#1C1635] tracking-tight tabular-nums">
              {categoryCount} Kategori
            </div>
          </div>

          <div className="bg-white rounded-[22px] sm:rounded-[26px] p-3.5 sm:p-4 xl:p-5 shadow-xs border border-white/60 flex flex-col justify-between">
            <div className="flex items-center gap-2 mb-2.5">
              <div className="w-6 h-6 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0">
                <Link2 className="w-3.5 h-3.5" />
              </div>
              <span className="text-[11px] sm:text-xs font-semibold text-slate-600">Dipakai Resep</span>
            </div>
            <div className="text-lg sm:text-xl xl:text-[26px] font-bold text-emerald-700 tracking-tight tabular-nums">
              {linkedCount} Bahan
            </div>
          </div>

          <div className="bg-white rounded-[22px] sm:rounded-[26px] p-3.5 sm:p-4 xl:p-5 shadow-xs border border-white/60 flex flex-col justify-between">
            <div className="flex items-center gap-2 mb-2.5">
              <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                <PowerOff className="w-3.5 h-3.5" />
              </div>
              <span className="text-[11px] sm:text-xs font-semibold text-slate-600">Nonaktif</span>
            </div>
            <div className="text-lg sm:text-xl xl:text-[26px] font-bold text-slate-700 tracking-tight tabular-nums">
              {inactiveCount} Bahan
            </div>
          </div>
        </div>
      </section>

      {/* 2. Search & Filters */}
      <div className="w-full bg-white/90 backdrop-blur-md rounded-[24px] p-3 sm:p-4 border border-white/80 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 text-xs">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama bahan baku, kode, atau supplier..."
            className="w-full pl-10 pr-4 py-2 rounded-2xl bg-slate-50/80 border border-slate-200/80 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF] transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 py-0.5">
          <CustomDropdown
            options={availableCategories}
            value={categoryFilter}
            onChange={setCategoryFilter}
            prefix="Kategori:"
            compact
            className="shrink-0"
          />

          <CustomDropdown
            options={['Semua', 'Aktif', 'Nonaktif']}
            value={statusFilter}
            onChange={(val) => setStatusFilter(val as 'Semua' | 'Aktif' | 'Nonaktif')}
            prefix="Status:"
            compact
            className="shrink-0"
          />

          {isFiltered && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="text-[11px]">Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. Ingredients List */}
      {filteredIngredients.length > 0 ? (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block w-full bg-white rounded-[26px] border border-white/80 shadow-xs overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between text-xs text-slate-500 bg-slate-50/50">
              <span className="font-semibold text-slate-700">
                Daftar Bahan Baku ({filteredIngredients.length})
              </span>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[720px]">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/70">
                  <tr>
                    <th className="py-3 px-4">Nama Bahan</th>
                    <th className="py-3 px-3">Kategori</th>
                    <th className="py-3 px-3 text-right">Harga Terbaru</th>
                    <th className="py-3 px-3 text-center">Satuan Dasar</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredIngredients.map((ing) => {
                    const isIngActive = ing.isActive !== false;
                    const baseUnit = normalizeUnit(ing.baseUnit || ing.unit) || ing.unit;
                    const purchaseQty = ing.purchaseQuantity ?? 1;
                    const purchaseUnit = normalizeUnit(ing.purchaseUnit || ing.unit) || baseUnit;
                    const purchasePrice = ing.purchasePrice ?? ing.unitPrice;
                    const linkedProducts = usageCountMap.get(ing.id) || 0;

                    return (
                      <tr
                        key={ing.id}
                        className={`transition-colors group ${
                          isIngActive ? 'hover:bg-[#FAF7FD]/60' : 'bg-slate-50/60 opacity-75'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 group-hover:text-[#6C47FF] transition-colors">
                            {ing.name}
                          </div>
                          {linkedProducts > 0 && (
                            <span className="text-[11px] text-emerald-700 font-medium">
                              Dipakai di {linkedProducts} produk
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700">
                            {ing.category || 'Bahan Baku'}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-right tabular-nums">
                          <div className="font-bold text-[#1C1635]">
                            Rp {formatCost(purchasePrice)}/
                            {purchaseQty !== 1 ? `${formatCost(purchaseQty)} ` : ''}
                            {purchaseUnit}
                          </div>
                          <div className="text-[11px] font-medium text-[#6C47FF]">
                            Rp {formatCost(ing.unitPrice)}/{baseUnit}
                          </div>
                        </td>

                        <td className="py-3 px-3 text-center font-semibold text-slate-600">
                          {baseUnit}
                        </td>

                        <td className="py-3 px-3 text-center">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
                              isIngActive
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                                : 'bg-slate-100 text-slate-500 border border-slate-200'
                            }`}
                          >
                            {isIngActive ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setIngredientForPriceUpdate(ing)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#3C21B7] bg-[#ECEAF8]/80 hover:bg-[#ECEAF8] border border-[#6C47FF]/20 transition-colors cursor-pointer"
                              title="Perbarui harga pembelian"
                            >
                              <TrendingUp className="w-3 h-3" />
                              <span>Perbarui Harga</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setIngredientForHistory(ing)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-600 bg-slate-100/80 hover:bg-slate-200/80 transition-colors cursor-pointer"
                              title="Lihat riwayat perubahan harga"
                            >
                              <History className="w-3 h-3" />
                              <span>Riwayat</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(ing)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#6C47FF] hover:bg-[#ECEAF8]/60 transition-colors cursor-pointer"
                              title="Edit info bahan baku"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(ing)}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                isIngActive
                                  ? 'text-slate-500 hover:text-amber-600 hover:bg-amber-50'
                                  : 'text-emerald-600 hover:bg-emerald-50'
                              }`}
                              title={isIngActive ? 'Nonaktifkan bahan' : 'Aktifkan kembali'}
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setIngredientToDelete(ing)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Hapus bahan baku"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="grid grid-cols-1 gap-2.5 md:hidden">
            {filteredIngredients.map((ing) => {
              const isIngActive = ing.isActive !== false;
              const baseUnit = normalizeUnit(ing.baseUnit || ing.unit) || ing.unit;
              const purchaseQty = ing.purchaseQuantity ?? 1;
              const purchaseUnit = normalizeUnit(ing.purchaseUnit || ing.unit) || baseUnit;
              const purchasePrice = ing.purchasePrice ?? ing.unitPrice;
              const linkedProducts = usageCountMap.get(ing.id) || 0;

              return (
                <div
                  key={ing.id}
                  className={`bg-white rounded-[20px] p-3.5 border border-white/80 shadow-xs space-y-2.5 ${
                    isIngActive ? '' : 'opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-sm font-bold text-[#1C1635] truncate">{ing.name}</h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                            isIngActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {isIngActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {ing.category || 'Bahan Baku'}
                        {linkedProducts > 0 ? ` · ${linkedProducts} produk` : ''}
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-xs font-extrabold text-[#1C1635]">
                        Rp {formatCost(purchasePrice)}/
                        {purchaseQty !== 1 ? `${formatCost(purchaseQty)} ` : ''}
                        {purchaseUnit}
                      </div>
                      <div className="text-[11px] font-semibold text-[#6C47FF]">
                        Rp {formatCost(ing.unitPrice)}/{baseUnit}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setIngredientForPriceUpdate(ing)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#6C47FF] text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <TrendingUp className="w-3 h-3" />
                      <span>Perbarui Harga</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIngredientForHistory(ing)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <History className="w-3 h-3" />
                      <span>Riwayat</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(ing)}
                      className="p-1.5 rounded-xl bg-[#ECEAF8] text-[#3C21B7] cursor-pointer"
                      title="Edit bahan"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(ing)}
                      className="p-1.5 rounded-xl bg-slate-100 text-slate-600 cursor-pointer"
                      title={isIngActive ? 'Nonaktifkan' : 'Aktifkan'}
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIngredientToDelete(ing)}
                      className="p-1.5 rounded-xl bg-rose-50 text-rose-600 cursor-pointer"
                      title="Hapus bahan baku"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="w-full bg-white rounded-[26px] p-10 sm:p-14 text-center border border-white/80 shadow-xs flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
            <PackageOpen className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-[#1C1635]">
            {isFiltered ? 'Tidak ada bahan baku yang cocok' : 'Belum ada data bahan baku'}
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm">
            {isFiltered
              ? 'Coba ubah kata kunci pencarian atau reset filter untuk melihat bahan baku lain.'
              : 'Tambahkan bahan baku beserta harga beli dan satuan dasarnya untuk dipakai pada resep produk.'}
          </p>
          {isFiltered ? (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              Reset Semua Filter
            </button>
          ) : (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5B3AE0] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Bahan Baku</span>
            </button>
          )}
        </div>
      )}

      {/* Add / Edit Modal */}
      <IngredientFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        ingredientToEdit={ingredientToEdit}
        existingCategories={availableCategories.filter((c) => c !== 'Semua')}
        products={products}
        onSave={handleSaveIngredient}
      />

      {/* Dedicated Update Price Modal */}
      <IngredientPriceUpdateModal
        isOpen={!!ingredientForPriceUpdate}
        onClose={() => setIngredientForPriceUpdate(null)}
        ingredient={ingredientForPriceUpdate}
        products={products}
        onSavePrice={handleSaveIngredientPrice}
      />

      {/* Price History Modal */}
      <IngredientPriceHistoryModal
        isOpen={!!ingredientForHistory}
        onClose={() => setIngredientForHistory(null)}
        ingredient={ingredientForHistory}
        history={ingredientForHistory ? getPriceHistory(ingredientForHistory.id) : []}
        onRequestUpdatePrice={(ing) => setIngredientForPriceUpdate(ing)}
      />

      {/* Delete Confirmation / Relation Protection Modal */}
      {(() => {
        const usage = ingredientToDelete ? getIngredientUsageInfo(ingredientToDelete.id) : null;
        const isUsed = Boolean(usage?.isUsed);
        const isIngActive = ingredientToDelete?.isActive !== false;
        const sampleProducts = usage?.referencingProductNames.slice(0, 3).join(', ') || '';

        if (ingredientToDelete && isUsed) {
          return (
            <ConfirmDialog
              isOpen
              onCancel={() => {
                if (!isActionSubmitting) setIngredientToDelete(null);
              }}
              onConfirm={() => {
                const target = ingredientToDelete;
                setIngredientToDelete(null);
                if (target) executeToggleActive(target, false);
              }}
              title="Data tidak dapat dihapus"
              itemName={ingredientToDelete.name}
              message={`Bahan baku ini masih digunakan pada ${usage?.referencingProductCount} resep produk (${sampleProducts}${
                (usage?.referencingProductCount || 0) > 3 ? ', dll.' : ''
              }). Untuk menjaga akurasi HPP dan komposisi resep, bahan baku tidak dapat dihapus.${
                isIngActive
                  ? ' Gunakan fitur Nonaktifkan jika bahan sudah tidak dipakai lagi.'
                  : ' Bahan ini sudah berstatus Nonaktif.'
              }`}
              variant="warning"
              confirmLabel="Nonaktifkan Bahan"
              cancelLabel="Tutup"
              hideConfirmButton={!isIngActive}
              isLoading={isActionSubmitting}
            />
          );
        }

        return (
          <ConfirmDialog
            isOpen={!!ingredientToDelete}
            onCancel={() => {
              if (!isActionSubmitting) setIngredientToDelete(null);
            }}
            onConfirm={() => {
              if (ingredientToDelete) handleConfirmDelete(ingredientToDelete.id);
            }}
            title="Hapus bahan baku ini?"
            message="Bahan baku belum digunakan pada resep produk mana pun dan dapat dihapus."
            itemName={ingredientToDelete?.name}
            variant="danger"
            confirmLabel="Ya, hapus"
            cancelLabel="Batal"
            isLoading={isActionSubmitting}
            secondaryAction={
              ingredientToDelete && isIngActive
                ? {
                    label: 'Nonaktifkan Saja',
                    onClick: () => {
                      const target = ingredientToDelete;
                      setIngredientToDelete(null);
                      if (target) executeToggleActive(target, false);
                    },
                  }
                : undefined
            }
          />
        );
      })()}

      {/* Toggle Active Confirmation Modal */}
      <ConfirmDialog
        isOpen={!!ingredientToToggle}
        onCancel={() => {
          if (!isActionSubmitting) setIngredientToToggle(null);
        }}
        onConfirm={() => {
          if (ingredientToToggle) executeToggleActive(ingredientToToggle);
        }}
        title={
          ingredientToToggle?.isActive === false
            ? 'Aktifkan kembali bahan baku ini?'
            : 'Nonaktifkan bahan baku ini?'
        }
        message={
          ingredientToToggle?.isActive === false
            ? 'Bahan baku akan muncul kembali pada pilihan resep produk.'
            : 'Bahan nonaktif tidak akan muncul di pilihan resep baru, namun riwayat dan produk terkait tetap aman.'
        }
        itemName={ingredientToToggle?.name}
        variant={ingredientToToggle?.isActive === false ? 'primary' : 'warning'}
        confirmLabel={ingredientToToggle?.isActive === false ? 'Ya, aktifkan' : 'Ya, nonaktifkan'}
        cancelLabel="Batal"
        isLoading={isActionSubmitting}
      />
    </div>
  );
};
