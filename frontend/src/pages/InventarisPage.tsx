import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  Package,
  Wrench,
  Clock,
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  Edit3,
  Sparkles,
  ArrowRightLeft,
  Store,
} from 'lucide-react';
import { useInventoryStore } from '../hooks/useInventoryStore';
import {
  InventoryIngredientItem,
  ProcessedIngredientItem,
  EquipmentItem,
  IngredientCategory,
  STANDARD_OUTLETS,
  DEFAULT_OUTLET,
  getStockStatus,
} from '../data/inventoryStore';
import { IngredientFormModal } from '../components/inventaris/IngredientFormModal';
import { StockActionModal, StockActionType } from '../components/inventaris/StockActionModal';
import { IngredientDetailModal } from '../components/inventaris/IngredientDetailModal';
import { ProcessIngredientModal } from '../components/inventaris/ProcessIngredientModal';
import { TransferStockModal } from '../components/inventaris/TransferStockModal';
import { ProcessedIngredientDetailModal } from '../components/inventaris/ProcessedIngredientDetailModal';
import { EquipmentFormModal } from '../components/inventaris/EquipmentFormModal';
import { EquipmentDetailModal } from '../components/inventaris/EquipmentDetailModal';
import { CustomDropdown } from '../components/common/CustomDropdown';
import { useOutletStore } from '../hooks/useOutletStore';

interface InventarisPageProps {
  onShowToast?: (msg: string) => void;
}

type MainTab = 'bahan_baku' | 'bahan_olahan' | 'riwayat_stok' | 'peralatan';

export const InventarisPage: React.FC<InventarisPageProps> = ({ onShowToast }) => {
  const {
    activeOutletId,
    activeOutletName,
    setActiveOutlet,
    outletOptions,
    isAllOutlets,
  } = useOutletStore();

  // Active outlet string for inventory queries: 'semua' if all outlets, or the outlet name
  const inventoryOutletFilter = useMemo(() => {
    return isAllOutlets ? 'semua' : activeOutletName;
  }, [isAllOutlets, activeOutletName]);

  const {
    ingredients,
    processedIngredients,
    stockLogs,
    processingLogs,
    equipment,
    equipmentLogs,
    metrics,
    addIngredient,
    updateIngredient,
    deleteIngredient,
    addStock,
    reduceStock,
    adjustStock,
    processIngredients,
    reduceProcessedStock,
    adjustProcessedStock,
    deleteProcessedIngredient,
    transferStock,
    addEquipment,
    updateEquipment,
    deleteEquipment,
    recordEquipmentMaintenance,
    recordEquipmentDamage,
    adjustEquipmentUnits,
  } = useInventoryStore(inventoryOutletFilter);

  // Active Navigation Tab
  const [activeTab, setActiveTab] = useState<MainTab>('bahan_baku');

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [ingredientStatusFilter, setIngredientStatusFilter] = useState<string>('semua');
  const [stockLogTypeFilter, setStockLogTypeFilter] = useState<string>('semua');
  const [equipmentConditionFilter, setEquipmentConditionFilter] = useState<string>('semua');

  // Modals State
  const [isIngredientFormOpen, setIsIngredientFormOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<InventoryIngredientItem | null>(null);

  const [isStockActionOpen, setIsStockActionOpen] = useState(false);
  const [stockActionIngredient, setStockActionIngredient] = useState<InventoryIngredientItem | null>(null);
  const [stockActionInitialMode, setStockActionInitialMode] = useState<StockActionType>('masuk');

  const [isIngredientDetailOpen, setIsIngredientDetailOpen] = useState(false);
  const [detailIngredient, setDetailIngredient] = useState<InventoryIngredientItem | null>(null);

  // Bahan Olahan Modals
  const [isProcessModalOpen, setIsProcessModalOpen] = useState(false);
  const [isProcessedDetailOpen, setIsProcessedDetailOpen] = useState(false);
  const [detailProcessedItem, setDetailProcessedItem] = useState<ProcessedIngredientItem | null>(null);

  // Transfer Modal
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

  // Equipment Modals
  const [isEquipmentFormOpen, setIsEquipmentFormOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<EquipmentItem | null>(null);

  const [isEquipmentDetailOpen, setIsEquipmentDetailOpen] = useState(false);
  const [detailEquipment, setDetailEquipment] = useState<EquipmentItem | null>(null);

  // Local Toast notification
  const [localToast, setLocalToast] = useState<string | null>(null);
  const triggerToast = (msg: string) => {
    if (onShowToast) {
      onShowToast(msg);
    } else {
      setLocalToast(msg);
      setTimeout(() => setLocalToast(null), 3500);
    }
  };

  // --- FILTERED DATA ---
  const filteredIngredients = useMemo(() => {
    return ingredients.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = item.name.toLowerCase().includes(q);
        const matchSup = (item.supplier || '').toLowerCase().includes(q);
        if (!matchName && !matchSup) return false;
      }
      if (ingredientStatusFilter !== 'semua') {
        const status = getStockStatus(item.stockQuantity, item.minStock);
        if (status !== ingredientStatusFilter) return false;
      }
      return true;
    });
  }, [ingredients, searchQuery, ingredientStatusFilter]);

  const filteredProcessed = useMemo(() => {
    return processedIngredients.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = item.name.toLowerCase().includes(q);
        const matchNote = (item.notes || '').toLowerCase().includes(q);
        if (!matchName && !matchNote) return false;
      }
      return true;
    });
  }, [processedIngredients, searchQuery]);

  const filteredLogs = useMemo(() => {
    return stockLogs.filter((log) => {
      if (stockLogTypeFilter !== 'semua' && log.type !== stockLogTypeFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = log.ingredientName.toLowerCase().includes(q);
        const matchNote = log.notes.toLowerCase().includes(q);
        const matchActor = log.actor.toLowerCase().includes(q);
        if (!matchName && !matchNote && !matchActor) return false;
      }
      return true;
    });
  }, [stockLogs, stockLogTypeFilter, searchQuery]);

  const filteredEquipment = useMemo(() => {
    return equipment.filter((eq) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = eq.name.toLowerCase().includes(q);
        const matchCat = eq.category.toLowerCase().includes(q);
        const matchLoc = eq.storageLocation.toLowerCase().includes(q);
        if (!matchName && !matchCat && !matchLoc) return false;
      }
      if (equipmentConditionFilter !== 'semua' && eq.condition !== equipmentConditionFilter) {
        return false;
      }
      return true;
    });
  }, [equipment, searchQuery, equipmentConditionFilter]);

  // Handlers
  const handleOpenAddIngredient = () => {
    setEditingIngredient(null);
    setIsIngredientFormOpen(true);
  };

  const handleOpenEditIngredient = (ing: InventoryIngredientItem) => {
    setEditingIngredient(ing);
    setIsIngredientDetailOpen(false);
    setIsIngredientFormOpen(true);
  };

  const handleOpenDetailIngredient = (ing: InventoryIngredientItem) => {
    setDetailIngredient(ing);
    setIsIngredientDetailOpen(true);
  };

  const handleOpenStockAction = (
    ing: InventoryIngredientItem | undefined,
    mode: StockActionType
  ) => {
    setStockActionIngredient(ing || null);
    setStockActionInitialMode(mode);
    setIsStockActionOpen(true);
  };

  const handleOpenDetailProcessed = (proc: ProcessedIngredientItem) => {
    setDetailProcessedItem(proc);
    setIsProcessedDetailOpen(true);
  };

  const handleOpenAddEquipment = () => {
    setEditingEquipment(null);
    setIsEquipmentFormOpen(true);
  };

  const handleOpenEditEquipment = (eq: EquipmentItem) => {
    setEditingEquipment(eq);
    setIsEquipmentDetailOpen(false);
    setIsEquipmentFormOpen(true);
  };

  const handleOpenDetailEquipment = (eq: EquipmentItem) => {
    setDetailEquipment(eq);
    setIsEquipmentDetailOpen(true);
  };

  return (
    <div className="w-full flex flex-col gap-4 sm:gap-5 pb-10 font-jakarta">
      {/* Toast Feedback */}
      {localToast && (
        <div className="fixed top-5 right-5 z-50 px-4 py-3 bg-white text-[#1C1635] rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-semibold border border-slate-200/80">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>{localToast}</span>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 1. JUDUL HALAMAN & AKSI UTAMA                                        */}
      {/* ==================================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#1C1635] tracking-tight">
          Inventaris
        </h1>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setIsTransferModalOpen(true)}
            className="px-3 py-1.5 sm:py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 text-[#6C47FF]" />
            <span>Transfer Stok</span>
          </button>

          <button
            onClick={() => setIsProcessModalOpen(true)}
            className="px-3 py-1.5 sm:py-2 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-[#6C47FF] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Olah Bahan</span>
          </button>

          {activeTab === 'bahan_baku' && (
            <button
              onClick={handleOpenAddIngredient}
              className="px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Bahan</span>
            </button>
          )}

          {activeTab === 'peralatan' && (
            <button
              onClick={handleOpenAddEquipment}
              className="px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Alat</span>
            </button>
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 2. KONTROL OUTLET DAN PENCARIAN / FILTER                            */}
      {/* ==================================================================== */}
      <div className="bg-white p-2.5 sm:p-3 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1">
          {/* Dropdown Outlet */}
          <CustomDropdown
            options={outletOptions}
            value={activeOutletId}
            onChange={setActiveOutlet}
            icon={<Store className="w-3.5 h-3.5 text-[#6C47FF]" />}
            compact
            className="shrink-0"
          />

          {/* Search Input */}
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'bahan_baku'
                  ? 'Cari nama bahan baku...'
                  : activeTab === 'bahan_olahan'
                    ? 'Cari bahan olahan...'
                    : activeTab === 'riwayat_stok'
                      ? 'Cari riwayat stok...'
                      : 'Cari peralatan...'
              }
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-[#1C1635] focus:outline-none focus:ring-1 focus:ring-[#6C47FF]"
            />
          </div>

          {/* Filter Status (Tab Bahan Baku) - Kategori Bahan Pokok/Protein telah dihapus sesuai ketentuan */}
          {activeTab === 'bahan_baku' && (
            <div className="flex items-center gap-2 shrink-0">
              <CustomDropdown
                options={[
                  { value: 'semua', label: 'Semua Status' },
                  { value: 'Aman', label: 'Aman' },
                  { value: 'Stok Menipis', label: 'Menipis' },
                  { value: 'Stok Habis', label: 'Habis' },
                ]}
                value={ingredientStatusFilter}
                onChange={setIngredientStatusFilter}
                compact
                className="shrink-0"
              />
            </div>
          )}

          {activeTab === 'riwayat_stok' && (
            <CustomDropdown
              options={[
                { value: 'semua', label: 'Semua Aktivitas' },
                { value: 'stok_masuk', label: 'Pembelian Masuk' },
                { value: 'stok_keluar', label: 'Pengurangan Manual' },
                { value: 'pengolahan_masuk', label: 'Hasil Olahan' },
                { value: 'pengolahan_keluar', label: 'Bahan Olahan Terpakai' },
                { value: 'transfer_outlet', label: 'Transfer Outlet' },
                { value: 'penjualan', label: 'Penjualan POS' },
                { value: 'penyesuaian', label: 'Stock Opname' },
              ]}
              value={stockLogTypeFilter}
              onChange={setStockLogTypeFilter}
              compact
              className="shrink-0"
            />
          )}

          {activeTab === 'peralatan' && (
            <CustomDropdown
              options={[
                { value: 'semua', label: 'Semua Kondisi' },
                { value: 'Baik', label: 'Baik' },
                { value: 'Perlu Perbaikan', label: 'Perlu Perbaikan' },
                { value: 'Rusak', label: 'Rusak' },
              ]}
              value={equipmentConditionFilter}
              onChange={setEquipmentConditionFilter}
              compact
              className="shrink-0"
            />
          )}
        </div>

        {/* Ringkasan Nilai & Stok Kritis (Minimalis, Tanpa Card Terpisah) */}
        <div className="flex items-center gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100 text-xs shrink-0">

          {metrics.criticalCount > 0 && (
            <div className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-bold text-[11px] flex items-center gap-1">
              <AlertTriangle className="w-3 h-3 text-amber-600" />
              <span>{metrics.criticalCount} Menipis</span>
            </div>
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 3. NAVIGASI TAB KATEGORI                                             */}
      {/* ==================================================================== */}
      <div className="flex items-center gap-1 bg-[#ECEAF8]/80 p-1 rounded-2xl border border-[#DECDF6] overflow-x-auto no-scrollbar w-fit select-none">
        <button
          onClick={() => {
            setActiveTab('bahan_baku');
            setSearchQuery('');
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors duration-150 ease-out cursor-pointer whitespace-nowrap border ${activeTab === 'bahan_baku'
              ? 'bg-[#6C47FF] text-white border-transparent shadow-xs'
              : 'border-transparent text-slate-600 hover:text-[#1C1635] hover:bg-white/60'
            }`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>Bahan Baku</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] ${activeTab === 'bahan_baku' ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
              }`}
          >
            {ingredients.length}
          </span>
        </button>

        <button
          onClick={() => {
            setActiveTab('bahan_olahan');
            setSearchQuery('');
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors duration-150 ease-out cursor-pointer whitespace-nowrap border ${activeTab === 'bahan_olahan'
              ? 'bg-[#6C47FF] text-white border-transparent shadow-xs'
              : 'border-transparent text-slate-600 hover:text-[#1C1635] hover:bg-white/60'
            }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Bahan Olahan</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] ${activeTab === 'bahan_olahan' ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
              }`}
          >
            {processedIngredients.length}
          </span>
        </button>

        <button
          onClick={() => {
            setActiveTab('riwayat_stok');
            setSearchQuery('');
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors duration-150 ease-out cursor-pointer whitespace-nowrap border ${activeTab === 'riwayat_stok'
              ? 'bg-[#6C47FF] text-white border-transparent shadow-xs'
              : 'border-transparent text-slate-600 hover:text-[#1C1635] hover:bg-white/60'
            }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Riwayat Stok</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] ${activeTab === 'riwayat_stok' ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
              }`}
          >
            {stockLogs.length}
          </span>
        </button>

        <button
          onClick={() => {
            setActiveTab('peralatan');
            setSearchQuery('');
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors duration-150 ease-out cursor-pointer whitespace-nowrap border ${activeTab === 'peralatan'
              ? 'bg-[#6C47FF] text-white border-transparent shadow-xs'
              : 'border-transparent text-slate-600 hover:text-[#1C1635] hover:bg-white/60'
            }`}
        >
          <Wrench className="w-3.5 h-3.5" />
          <span>Peralatan</span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] ${activeTab === 'peralatan' ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
              }`}
          >
            {equipment.length}
          </span>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* 4. KONTEN INVENTARIS                                                 */}
      {/* ==================================================================== */}

      {/* TAB 1: BAHAN BAKU */}
      {activeTab === 'bahan_baku' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-4">Nama Bahan</th>
                  <th className="py-2.5 px-4">Stok Tersedia</th>
                  <th className="py-2.5 px-4">Harga Satuan</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredIngredients.length > 0 ? (
                  filteredIngredients.map((item) => {
                    const status = getStockStatus(item.stockQuantity, item.minStock);

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-purple-50/20 transition-colors group cursor-pointer"
                        onClick={() => handleOpenDetailIngredient(item)}
                      >
                        <td className="py-3 px-4">
                          <span className="font-bold text-[#1C1635] block group-hover:text-[#6C47FF] transition-colors">
                            {item.name}
                          </span>
                          <span className="text-[11px] text-slate-400 font-normal">
                            Bahan Baku · Satuan: {item.unit}
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          <span
                            className={`font-extrabold ${status === 'Stok Habis'
                                ? 'text-rose-600'
                                : status === 'Stok Menipis'
                                  ? 'text-amber-600'
                                  : 'text-[#1C1635]'
                              }`}
                          >
                            {item.stockQuantity} {item.unit}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-slate-700 font-medium">
                          Rp {item.unitPrice.toLocaleString('id-ID')} /{item.unit}
                        </td>

                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${status === 'Aman'
                                ? 'bg-emerald-50 text-emerald-700'
                                : status === 'Stok Menipis'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                          >
                            {status}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleOpenStockAction(item, 'masuk')}
                              className="p-1.5 rounded-lg hover:bg-emerald-50 text-slate-400 hover:text-emerald-600 transition cursor-pointer"
                              title="Tambah Stok"
                            >
                              <ArrowDownLeft className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleOpenStockAction(item, 'keluar')}
                              className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                              title="Kurangi Stok"
                            >
                              <ArrowUpRight className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleOpenEditIngredient(item)}
                              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-[#6C47FF] transition cursor-pointer"
                              title="Edit"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      Tidak ada bahan baku yang sesuai.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredIngredients.length > 0 ? (
              filteredIngredients.map((item) => {
                const status = getStockStatus(item.stockQuantity, item.minStock);

                return (
                  <div
                    key={item.id}
                    onClick={() => handleOpenDetailIngredient(item)}
                    className="p-3.5 space-y-2 active:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-[#1C1635] truncate">{item.name}</span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${status === 'Aman'
                            ? 'bg-emerald-50 text-emerald-700'
                            : status === 'Stok Menipis'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                      >
                        {status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        Stok: <strong className="text-[#1C1635]">{item.stockQuantity} {item.unit}</strong>
                      </span>
                      <span className="text-slate-600 font-semibold">
                        Rp {item.unitPrice.toLocaleString('id-ID')}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleOpenStockAction(item, 'masuk')}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1"
                      >
                        <ArrowDownLeft className="w-3 h-3 text-emerald-600" />
                        <span>+ Stok</span>
                      </button>
                      <button
                        onClick={() => handleOpenStockAction(item, 'keluar')}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1"
                      >
                        <ArrowUpRight className="w-3 h-3 text-rose-600" />
                        <span>- Stok</span>
                      </button>
                      <button
                        onClick={() => handleOpenDetailIngredient(item)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold"
                      >
                        Detail
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                Tidak ada bahan baku yang sesuai.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: BAHAN OLAHAN */}
      {activeTab === 'bahan_olahan' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-4">Nama Bahan Olahan</th>
                  <th className="py-2.5 px-4">Stok Tersedia</th>
                  <th className="py-2.5 px-4">HPP Satuan</th>
                  <th className="py-2.5 px-4">Nilai Persediaan</th>
                  <th className="py-2.5 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProcessed.length > 0 ? (
                  filteredProcessed.map((item) => {
                    const totalVal = Math.round(item.stockQuantity * item.costPerUnit);

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-purple-50/20 transition-colors group cursor-pointer"
                        onClick={() => handleOpenDetailProcessed(item)}
                      >
                        <td className="py-3 px-4">
                          <span className="font-bold text-[#1C1635] block group-hover:text-[#6C47FF] transition-colors">
                            {item.name}
                          </span>
                          <span className="text-[11px] text-slate-400 font-normal">
                            Satuan: {item.unit}
                          </span>
                        </td>

                        <td className="py-3 px-4 font-extrabold text-[#1C1635]">
                          {item.stockQuantity} {item.unit}
                        </td>

                        <td className="py-3 px-4 text-[#6C47FF] font-bold">
                          Rp {item.costPerUnit.toLocaleString('id-ID')} /{item.unit}
                        </td>

                        <td className="py-3 px-4 text-emerald-700 font-bold">
                          Rp {totalVal.toLocaleString('id-ID')}
                        </td>

                        <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => setIsProcessModalOpen(true)}
                              className="px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-[#6C47FF] text-[#6C47FF] hover:text-white transition text-xs font-bold cursor-pointer"
                            >
                              Olah Lagi
                            </button>
                            <button
                              onClick={() => handleOpenDetailProcessed(item)}
                              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition cursor-pointer"
                              title="Detail"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      Belum ada bahan olahan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredProcessed.length > 0 ? (
              filteredProcessed.map((item) => {
                const totalVal = Math.round(item.stockQuantity * item.costPerUnit);

                return (
                  <div
                    key={item.id}
                    onClick={() => handleOpenDetailProcessed(item)}
                    className="p-3.5 space-y-2 active:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-[#1C1635] truncate">{item.name}</span>
                      <span className="text-xs font-bold text-[#6C47FF]">
                        {item.stockQuantity} {item.unit}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>HPP: Rp {item.costPerUnit.toLocaleString('id-ID')}</span>
                      <span className="font-semibold text-emerald-700">Rp {totalVal.toLocaleString('id-ID')}</span>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => setIsProcessModalOpen(true)}
                        className="px-2.5 py-1 rounded-lg bg-purple-50 text-[#6C47FF] text-xs font-bold"
                      >
                        Olah Lagi
                      </button>
                      <button
                        onClick={() => handleOpenDetailProcessed(item)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold"
                      >
                        Detail
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                Belum ada bahan olahan.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: RIWAYAT STOK */}
      {activeTab === 'riwayat_stok' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-4">Waktu</th>
                  <th className="py-2.5 px-4">Bahan</th>
                  <th className="py-2.5 px-4">Aktivitas</th>
                  <th className="py-2.5 px-4">Perubahan</th>
                  <th className="py-2.5 px-4">Outlet</th>
                  <th className="py-2.5 px-4">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.length > 0 ? (
                  filteredLogs.map((log) => {
                    const isPositive = log.changeAmount > 0;
                    return (
                      <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                          {new Date(log.date).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>

                        <td className="py-2.5 px-4 font-bold text-[#1C1635]">
                          <span>{log.ingredientName}</span>
                          {log.itemType === 'bahan_olahan' && (
                            <span className="ml-1 px-1 rounded text-[9px] bg-purple-50 text-purple-700 font-bold">
                              Olahan
                            </span>
                          )}
                        </td>

                        <td className="py-2.5 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${log.type === 'stok_masuk'
                                ? 'bg-emerald-50 text-emerald-700'
                                : log.type === 'pengolahan_masuk'
                                  ? 'bg-indigo-50 text-[#6C47FF]'
                                  : log.type === 'transfer_outlet'
                                    ? 'bg-purple-50 text-purple-700'
                                    : log.type === 'penjualan'
                                      ? 'bg-sky-50 text-sky-700'
                                      : 'bg-rose-50 text-rose-700'
                              }`}
                          >
                            {log.type === 'stok_masuk'
                              ? 'Pembelian Masuk'
                              : log.type === 'pengolahan_masuk'
                                ? 'Hasil Olahan'
                                : log.type === 'pengolahan_keluar'
                                  ? 'Bahan Terpakai'
                                  : log.type === 'transfer_outlet'
                                    ? 'Transfer Outlet'
                                    : log.type === 'penjualan'
                                      ? 'Penjualan POS'
                                      : 'Pengurangan Manual'}
                          </span>
                        </td>

                        <td className="py-2.5 px-4">
                          <span
                            className={`font-extrabold ${isPositive ? 'text-emerald-700' : 'text-rose-600'
                              }`}
                          >
                            {isPositive ? `+${log.changeAmount}` : log.changeAmount} {log.unit}
                          </span>
                        </td>

                        <td className="py-2.5 px-4 text-slate-600">
                          {log.outlet}
                        </td>

                        <td className="py-2.5 px-4 text-slate-500 max-w-xs truncate">
                          {log.notes}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      Belum ada riwayat pergerakan stok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredLogs.length > 0 ? (
              filteredLogs.map((log) => {
                const isPositive = log.changeAmount > 0;
                return (
                  <div key={log.id} className="p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-[#1C1635] truncate">{log.ingredientName}</span>
                      <span
                        className={`text-xs font-extrabold ${isPositive ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                      >
                        {isPositive ? `+${log.changeAmount}` : log.changeAmount} {log.unit}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{log.outlet}</span>
                      <span>
                        {new Date(log.date).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    {log.notes && (
                      <p className="text-[11px] text-slate-400 truncate pt-0.5">{log.notes}</p>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                Belum ada riwayat pergerakan stok.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PERALATAN */}
      {activeTab === 'peralatan' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-4">Nama Peralatan</th>
                  <th className="py-2.5 px-4">Kategori</th>
                  <th className="py-2.5 px-4">Jumlah</th>
                  <th className="py-2.5 px-4">Kondisi</th>
                  <th className="py-2.5 px-4">Lokasi</th>
                  <th className="py-2.5 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEquipment.length > 0 ? (
                  filteredEquipment.map((eq) => (
                    <tr
                      key={eq.id}
                      className="hover:bg-slate-50/70 transition-colors group cursor-pointer"
                      onClick={() => handleOpenDetailEquipment(eq)}
                    >
                      <td className="py-2.5 px-4 font-bold text-[#1C1635]">
                        {eq.name}
                      </td>

                      <td className="py-2.5 px-4 text-slate-600">
                        {eq.category}
                      </td>

                      <td className="py-2.5 px-4 font-extrabold text-[#1C1635]">
                        {eq.totalUnits} unit
                      </td>

                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${eq.condition === 'Baik'
                              ? 'bg-emerald-50 text-emerald-700'
                              : eq.condition === 'Perlu Perbaikan'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                        >
                          {eq.condition}
                        </span>
                      </td>

                      <td className="py-2.5 px-4 text-slate-700 font-medium">
                        {eq.storageLocation}
                      </td>

                      <td className="py-2.5 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => handleOpenEditEquipment(eq)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-[#6C47FF] transition cursor-pointer"
                          title="Edit"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      Tidak ada peralatan yang sesuai.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredEquipment.length > 0 ? (
              filteredEquipment.map((eq) => (
                <div
                  key={eq.id}
                  onClick={() => handleOpenDetailEquipment(eq)}
                  className="p-3 space-y-1.5 active:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-[#1C1635] truncate">{eq.name}</span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${eq.condition === 'Baik'
                          ? 'bg-emerald-50 text-emerald-700'
                          : eq.condition === 'Perlu Perbaikan'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                    >
                      {eq.condition}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{eq.storageLocation}</span>
                    <strong className="text-[#1C1635]">{eq.totalUnits} unit</strong>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                Tidak ada peralatan yang sesuai.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 5. MODALS                                                            */}
      {/* ==================================================================== */}

      <IngredientFormModal
        isOpen={isIngredientFormOpen}
        onClose={() => {
          setIsIngredientFormOpen(false);
          setEditingIngredient(null);
        }}
        initialData={editingIngredient}
        onSubmit={(data) => {
          if (editingIngredient) {
            updateIngredient(editingIngredient.id, data);
            triggerToast(`Bahan baku "${data.name}" berhasil diperbarui.`);
          } else {
            addIngredient(data);
            triggerToast(`Bahan baku "${data.name}" berhasil ditambahkan.`);
          }
          setIsIngredientFormOpen(false);
          setEditingIngredient(null);
        }}
      />

      <StockActionModal
        isOpen={isStockActionOpen}
        onClose={() => {
          setIsStockActionOpen(false);
          setStockActionIngredient(null);
        }}
        selectedIngredient={stockActionIngredient}
        allIngredients={ingredients}
        initialMode={stockActionInitialMode}
        defaultOutlet={activeOutletId !== 'all' ? activeOutletName : DEFAULT_OUTLET}
        onAddStock={addStock}
        onReduceStock={reduceStock}
        onAdjustStock={adjustStock}
        onShowToast={triggerToast}
      />

      <IngredientDetailModal
        isOpen={isIngredientDetailOpen}
        onClose={() => {
          setIsIngredientDetailOpen(false);
          setDetailIngredient(null);
        }}
        ingredient={detailIngredient}
        stockLogs={stockLogs}
        onEdit={handleOpenEditIngredient}
        onDelete={(id: string) => {
          deleteIngredient(id);
          triggerToast('Bahan baku berhasil dihapus.');
        }}
        onOpenStockAction={(ing: InventoryIngredientItem) => {
          setIsIngredientDetailOpen(false);
          handleOpenStockAction(ing, 'masuk');
        }}
        onShowToast={triggerToast}
      />

      <ProcessIngredientModal
        isOpen={isProcessModalOpen}
        onClose={() => setIsProcessModalOpen(false)}
        rawIngredients={ingredients}
        existingProcessedList={processedIngredients}
        defaultOutlet={activeOutletId !== 'all' ? activeOutletName : DEFAULT_OUTLET}
        onProcess={processIngredients}
        onShowToast={triggerToast}
      />

      <TransferStockModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        rawIngredients={ingredients}
        processedIngredients={processedIngredients}
        defaultOutlet={activeOutletId !== 'all' ? activeOutletName : DEFAULT_OUTLET}
        onTransfer={transferStock}
        onShowToast={triggerToast}
      />

      <ProcessedIngredientDetailModal
        isOpen={isProcessedDetailOpen}
        onClose={() => {
          setIsProcessedDetailOpen(false);
          setDetailProcessedItem(null);
        }}
        processedItem={detailProcessedItem}
        processingLogs={processingLogs}
        onOpenProcessMore={() => {
          setIsProcessedDetailOpen(false);
          setIsProcessModalOpen(true);
        }}
        onDelete={(id: string) => {
          deleteProcessedIngredient(id);
          triggerToast('Bahan olahan berhasil dihapus.');
          setIsProcessedDetailOpen(false);
        }}
        onShowToast={triggerToast}
      />

      <EquipmentFormModal
        isOpen={isEquipmentFormOpen}
        onClose={() => {
          setIsEquipmentFormOpen(false);
          setEditingEquipment(null);
        }}
        initialData={editingEquipment}
        onSubmit={(data, fin) => {
          if (editingEquipment) {
            updateEquipment(editingEquipment.id, data);
            triggerToast(`Peralatan "${data.name}" diperbarui.`);
          } else {
            addEquipment(data, fin);
            triggerToast(`Peralatan "${data.name}" ditambahkan.`);
          }
          setIsEquipmentFormOpen(false);
          setEditingEquipment(null);
        }}
      />

      <EquipmentDetailModal
        isOpen={isEquipmentDetailOpen}
        onClose={() => {
          setIsEquipmentDetailOpen(false);
          setDetailEquipment(null);
        }}
        equipment={detailEquipment}
        logs={equipmentLogs}
        onEdit={handleOpenEditEquipment}
        onDelete={deleteEquipment}
        onRecordMaintenance={recordEquipmentMaintenance}
        onRecordDamage={recordEquipmentDamage}
        onAdjustUnits={adjustEquipmentUnits}
        onShowToast={triggerToast}
      />
    </div>
  );
};
