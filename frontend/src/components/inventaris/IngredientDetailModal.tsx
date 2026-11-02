import React, { useState } from 'react';
import {
  X,
  Layers,
  Scale,
  Calendar,
  Truck,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  SlidersHorizontal,
  Edit3,
  Trash2,
  UtensilsCrossed,
  History,
  ArrowDownLeft,
  ArrowUpRight,
  Sparkles,
  ShoppingBag,
} from 'lucide-react';
import {
  InventoryIngredientItem,
  StockLog,
  getStockStatus,
} from '../../data/inventoryStore';
import { INITIAL_PRODUCTS, ProductItem } from '../../data/productHppData';

interface IngredientDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  ingredient: InventoryIngredientItem | null;
  stockLogs: StockLog[];
  onOpenStockAction: (ingredient: InventoryIngredientItem) => void;
  onEdit: (ingredient: InventoryIngredientItem) => void;
  onDelete: (id: string) => void;
  onShowToast?: (msg: string) => void;
}

export const IngredientDetailModal: React.FC<IngredientDetailModalProps> = ({
  isOpen,
  onClose,
  ingredient,
  stockLogs,
  onOpenStockAction,
  onEdit,
  onDelete,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<'info' | 'produk' | 'riwayat'>('info');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  if (!isOpen || !ingredient) return null;

  const status = getStockStatus(ingredient.stockQuantity, ingredient.minStock);

  // Filter stock logs for this specific ingredient
  const ingredientLogs = stockLogs.filter((log) => log.ingredientId === ingredient.id);

  // Find products that use this ingredient in recipe or toppings
  interface ProductUsage {
    product: ProductItem;
    usageType: 'resep' | 'topping';
    amountPerPortion: number;
    unit: string;
    maxPortionsCanMake: number;
  }

  const relatedProducts: ProductUsage[] = [];

  INITIAL_PRODUCTS.forEach((prod) => {
    // Check base recipe
    if (prod.recipe) {
      const match = prod.recipe.find((r) => r.ingredientId === ingredient.id);
      if (match) {
        const canMake =
          match.quantity > 0 ? Math.floor(ingredient.stockQuantity / match.quantity) : 0;
        relatedProducts.push({
          product: prod,
          usageType: 'resep',
          amountPerPortion: match.quantity,
          unit: match.unit,
          maxPortionsCanMake: canMake,
        });
      }
    }

    // Check toppings
    if (prod.toppings) {
      const matchTop = prod.toppings.find((t) => t.ingredientId === ingredient.id);
      if (matchTop) {
        const topDose = matchTop.quantity || 1;
        const canMake = topDose > 0 ? Math.floor(ingredient.stockQuantity / topDose) : 0;
        relatedProducts.push({
          product: prod,
          usageType: 'topping',
          amountPerPortion: topDose,
          unit: matchTop.ingredientUnit || matchTop.unit,
          maxPortionsCanMake: canMake,
        });
      }
    }
  });

  const handleDelete = () => {
    onDelete(ingredient.id);
    if (onShowToast) {
      onShowToast(`Bahan baku "${ingredient.name}" berhasil dihapus.`);
    }
    setShowDeleteConfirm(false);
    onClose();
  };

  const totalAssetValue = Math.round(ingredient.stockQuantity * ingredient.unitPrice);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/60 flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#6C47FF]/10 text-[#6C47FF] flex items-center justify-center font-bold text-lg shrink-0 mt-0.5">
              📦
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-[#1C1635]">{ingredient.name}</h2>
                {/* Status Badge */}
                {status === 'Aman' ? (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    Aman
                  </span>
                ) : status === 'Stok Menipis' ? (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200/80 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                    Stok Menipis
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200/80 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></span>
                    Stok Habis
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                <span>Kategori: <strong className="text-slate-700">{ingredient.category}</strong></span>
                <span>•</span>
                <span>ID: {ingredient.id}</span>
                <span>•</span>
                <span>Diperbarui: {ingredient.lastUpdated}</span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Sub-Header */}
        <div className="flex border-b border-slate-200/70 bg-white px-6">
          <button
            onClick={() => setActiveTab('info')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'info'
                ? 'border-[#6C47FF] text-[#6C47FF]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Ringkasan & Stok
          </button>
          <button
            onClick={() => setActiveTab('produk')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'produk'
                ? 'border-[#6C47FF] text-[#6C47FF]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <UtensilsCrossed className="w-3.5 h-3.5" />
            Produk Terkait ({relatedProducts.length})
          </button>
          <button
            onClick={() => setActiveTab('riwayat')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'riwayat'
                ? 'border-[#6C47FF] text-[#6C47FF]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Kartu Stok ({ingredientLogs.length})
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* TAB 1: INFO & STOK */}
          {activeTab === 'info' && (
            <div className="space-y-5">
              {/* Metric Hero Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                    Stok Saat Ini
                  </span>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-xl font-extrabold text-[#1C1635]">
                      {ingredient.stockQuantity}
                    </span>
                    <span className="text-xs text-slate-500 font-semibold">{ingredient.unit}</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                    Batas Minimum
                  </span>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-xl font-extrabold text-[#1C1635]">
                      {ingredient.minStock}
                    </span>
                    <span className="text-xs text-slate-500 font-semibold">{ingredient.unit}</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                    Harga Beli / Satuan
                  </span>
                  <div className="mt-1">
                    <span className="text-base font-extrabold text-[#1C1635]">
                      Rp {ingredient.unitPrice.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#6C47FF]/5 border border-[#6C47FF]/20">
                  <span className="text-[11px] font-semibold text-[#6C47FF] uppercase tracking-wider block">
                    Total Nilai Aset
                  </span>
                  <div className="mt-1">
                    <span className="text-base font-extrabold text-[#6C47FF]">
                      Rp {totalAssetValue.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Visual Stock Level Progress */}
              <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 font-semibold">Tingkat Ketersediaan Stok</span>
                  <span className="font-bold text-slate-800">
                    {ingredient.stockQuantity <= 0
                      ? 'Kosong (0%)'
                      : ingredient.stockQuantity <= ingredient.minStock
                      ? `Kritis (${Math.round((ingredient.stockQuantity / (ingredient.minStock || 1)) * 50)}%)`
                      : 'Kapasitas Aman'}
                  </span>
                </div>
                <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      ingredient.stockQuantity <= 0
                        ? 'bg-rose-500 w-0'
                        : ingredient.stockQuantity <= ingredient.minStock
                        ? 'bg-amber-500 w-1/3'
                        : 'bg-emerald-500 w-full'
                    }`}
                  ></div>
                </div>
              </div>

              {/* Detailed Specs */}
              <div className="rounded-2xl border border-slate-200/80 overflow-hidden text-xs">
                <div className="grid grid-cols-2 divide-x divide-slate-100 border-b border-slate-100 bg-white p-3">
                  <div className="space-y-0.5">
                    <span className="text-slate-400 block font-medium">Pemasok / Supplier:</span>
                    <span className="font-semibold text-slate-800">
                      {ingredient.supplier || 'Pembelian Pasar / Belum diatur'}
                    </span>
                  </div>
                  <div className="pl-3 space-y-0.5">
                    <span className="text-slate-400 block font-medium">Tanggal Kedaluwarsa:</span>
                    <span className="font-semibold text-slate-800">
                      {ingredient.expiryDate || 'Tidak ada tanggal / Bahan tahan lama'}
                    </span>
                  </div>
                </div>

                <div className="bg-white p-3 space-y-0.5">
                  <span className="text-slate-400 block font-medium">Catatan / Standar Mutu:</span>
                  <p className="text-slate-700 leading-relaxed font-normal">
                    {ingredient.notes || 'Tidak ada catatan khusus.'}
                  </p>
                </div>
              </div>

              {/* Quick AI Recipe Production Tip */}
              {relatedProducts.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100 flex items-start gap-3">
                  <Sparkles className="w-4 h-4 text-[#6C47FF] shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Stok saat ini ({ingredient.stockQuantity} {ingredient.unit}) dapat memproduksi
                    hingga{' '}
                    <strong className="text-[#6C47FF]">
                      {Math.max(...relatedProducts.map((p) => p.maxPortionsCanMake))} porsi
                    </strong>{' '}
                    menu utama tokomu sebelum kehabisan.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PRODUK TERKAIT */}
          {activeTab === 'produk' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Menu yang menggunakan <strong>{ingredient.name}</strong> dalam racikan resep standar atau topping tambahannya:
              </p>

              {relatedProducts.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  Belum ada produk yang menautkan bahan ini dalam resepnya.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {relatedProducts.map(({ product, usageType, amountPerPortion, unit, maxPortionsCanMake }) => (
                    <div
                      key={`${product.id}-${usageType}`}
                      className="p-3.5 rounded-2xl bg-white border border-slate-200/80 hover:border-[#6C47FF]/30 transition-all flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700 font-bold text-xs">
                          {product.category === 'Minuman' ? '🥤' : '🥟'}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-bold text-[#1C1635]">{product.name}</h4>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                usageType === 'resep'
                                  ? 'bg-violet-50 text-[#6C47FF]'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {usageType === 'resep' ? 'Resep Pokok' : 'Topping'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Takaran: {amountPerPortion} {unit} per porsi • Harga: Rp{' '}
                            {product.sellingPriceOffline.toLocaleString('id-ID')}
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-[11px] text-slate-400 block">Dapat Dibuat</span>
                        <span
                          className={`text-xs font-bold ${
                            maxPortionsCanMake <= 5 ? 'text-amber-600' : 'text-emerald-600'
                          }`}
                        >
                          {maxPortionsCanMake} porsi
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: RIWAYAT KARTU STOK */}
          {activeTab === 'riwayat' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Log riwayat pergerakan stok masuk, penjualan POS, dan penyesuaian:
              </p>

              {ingredientLogs.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  Belum ada catatan riwayat pergerakan stok untuk bahan ini.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 overflow-hidden bg-white">
                  {ingredientLogs.map((log) => {
                    const isPositive = log.changeAmount > 0;
                    return (
                      <div key={log.id} className="p-3 text-xs flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              log.type === 'stok_masuk'
                                ? 'bg-emerald-50 text-emerald-600'
                                : log.type === 'penjualan'
                                ? 'bg-blue-50 text-blue-600'
                                : log.type === 'retur_penjualan'
                                ? 'bg-indigo-50 text-indigo-600'
                                : log.type === 'penyesuaian'
                                ? 'bg-purple-50 text-purple-600'
                                : 'bg-rose-50 text-rose-600'
                            }`}
                          >
                            {isPositive ? (
                              <ArrowDownLeft className="w-4 h-4" />
                            ) : (
                              <ArrowUpRight className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[#1C1635]">
                                {log.type === 'stok_masuk'
                                  ? 'Stok Masuk'
                                  : log.type === 'penjualan'
                                  ? 'Penjualan Kasir POS'
                                  : log.type === 'retur_penjualan'
                                  ? 'Retur / Reversal'
                                  : log.type === 'penyesuaian'
                                  ? 'Stock Opname'
                                  : 'Stok Keluar Dapur'}
                              </span>
                              {log.referenceId && (
                                <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                                  {log.referenceId}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {log.notes} • Oleh: {log.actor}
                            </p>
                          </div>
                        </div>

                        <div className="text-right">
                          <span
                            className={`font-bold ${
                              isPositive ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {isPositive ? `+${log.changeAmount}` : log.changeAmount} {log.unit}
                          </span>
                          <span className="text-[10px] text-slate-400 block">
                            Sisa: {log.stockAfter} {log.unit}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Delete Confirmation Box */}
        {showDeleteConfirm && (
          <div className="p-4 mx-6 mb-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs space-y-2">
            <div className="flex items-center gap-2 text-rose-800 font-bold">
              <AlertTriangle className="w-4 h-4" />
              Yakin ingin menghapus bahan baku ini?
            </div>
            <p className="text-rose-700">
              Menghapus bahan ini akan menghilangkan catatan saldo stok dan riwayat kartu stoknya.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-slate-700 font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700"
              >
                Ya, Hapus Bahan
              </button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            className="p-2.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors flex items-center gap-1.5 text-xs font-semibold"
            title="Hapus Bahan"
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">Hapus</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(ingredient)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold transition-all flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit Data
            </button>
            <button
              type="button"
              onClick={() => onOpenStockAction(ingredient)}
              className="px-5 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold shadow-md shadow-[#6C47FF]/20 transition-all flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Kelola Stok
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
