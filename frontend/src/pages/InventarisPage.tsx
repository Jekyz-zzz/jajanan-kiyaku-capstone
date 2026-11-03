import React, { useState, useMemo } from 'react';
import {
  Boxes,
  Plus,
  SlidersHorizontal,
  Search,
  Filter,
  Layers,
  AlertTriangle,
  CheckCircle2,
  Package,
  Wrench,
  Building2,
  Calendar,
  DollarSign,
  TrendingUp,
  MapPin,
  Clock,
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  Edit3,
  UtensilsCrossed,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { useInventoryStore } from '../hooks/useInventoryStore';
import {
  InventoryIngredientItem,
  EquipmentItem,
  IngredientCategory,
  EquipmentCategory,
  EquipmentCondition,
  StockStatus,
  getStockStatus,
} from '../data/inventoryStore';
import { IngredientFormModal } from '../components/inventaris/IngredientFormModal';
import { StockActionModal, StockActionType } from '../components/inventaris/StockActionModal';
import { IngredientDetailModal } from '../components/inventaris/IngredientDetailModal';
import { EquipmentFormModal } from '../components/inventaris/EquipmentFormModal';
import { EquipmentDetailModal } from '../components/inventaris/EquipmentDetailModal';

interface InventarisPageProps {
  onShowToast?: (msg: string) => void;
}

export const InventarisPage: React.FC<InventarisPageProps> = ({ onShowToast }) => {
  const {
    ingredients,
    equipment,
    stockLogs,
    equipmentLogs,
    metrics,
    addIngredient,
    updateIngredient,
    deleteIngredient,
    addStock,
    reduceStock,
    adjustStock,
    addEquipment,
    updateEquipment,
    deleteEquipment,
    recordEquipmentMaintenance,
    recordEquipmentDamage,
    adjustEquipmentUnits,
  } = useInventoryStore();

  // Active Main Tab
  const [activeTab, setActiveTab] = useState<'bahan' | 'peralatan'>('bahan');

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [ingredientCategoryFilter, setIngredientCategoryFilter] = useState<string>('semua');
  const [ingredientStatusFilter, setIngredientStatusFilter] = useState<string>('semua');

  const [equipmentCategoryFilter, setEquipmentCategoryFilter] = useState<string>('semua');
  const [equipmentConditionFilter, setEquipmentConditionFilter] = useState<string>('semua');
  const [equipmentLocationFilter, setEquipmentLocationFilter] = useState<string>('semua');

  // Modals State
  const [isIngredientFormOpen, setIsIngredientFormOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<InventoryIngredientItem | null>(null);

  const [isStockActionOpen, setIsStockActionOpen] = useState(false);
  const [stockActionIngredient, setStockActionIngredient] = useState<InventoryIngredientItem | null>(null);
  const [stockActionInitialMode, setStockActionInitialMode] = useState<StockActionType>('masuk');

  const [isIngredientDetailOpen, setIsIngredientDetailOpen] = useState(false);
  const [detailIngredient, setDetailIngredient] = useState<InventoryIngredientItem | null>(null);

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
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = item.name.toLowerCase().includes(q);
        const matchCat = item.category.toLowerCase().includes(q);
        const matchSup = (item.supplier || '').toLowerCase().includes(q);
        const matchNote = (item.notes || '').toLowerCase().includes(q);
        if (!matchName && !matchCat && !matchSup && !matchNote) return false;
      }
      // Category filter
      if (ingredientCategoryFilter !== 'semua' && item.category !== ingredientCategoryFilter) {
        return false;
      }
      // Status filter
      if (ingredientStatusFilter !== 'semua') {
        const status = getStockStatus(item.stockQuantity, item.minStock);
        if (status !== ingredientStatusFilter) return false;
      }
      return true;
    });
  }, [ingredients, searchQuery, ingredientCategoryFilter, ingredientStatusFilter]);

  const filteredEquipment = useMemo(() => {
    return equipment.filter((eq) => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = eq.name.toLowerCase().includes(q);
        const matchCat = eq.category.toLowerCase().includes(q);
        const matchLoc = eq.storageLocation.toLowerCase().includes(q);
        const matchNote = (eq.notes || '').toLowerCase().includes(q);
        if (!matchName && !matchCat && !matchLoc && !matchNote) return false;
      }
      // Category filter
      if (equipmentCategoryFilter !== 'semua' && eq.category !== equipmentCategoryFilter) {
        return false;
      }
      // Condition filter
      if (equipmentConditionFilter !== 'semua' && eq.condition !== equipmentConditionFilter) {
        return false;
      }
      // Location filter
      if (equipmentLocationFilter !== 'semua' && eq.storageLocation !== equipmentLocationFilter) {
        return false;
      }
      return true;
    });
  }, [equipment, searchQuery, equipmentCategoryFilter, equipmentConditionFilter, equipmentLocationFilter]);

  // Unique lists for dropdowns
  const availableLocations = useMemo(() => {
    const setLoc = new Set<string>();
    equipment.forEach((eq) => {
      if (eq.storageLocation) setLoc.add(eq.storageLocation);
    });
    return Array.from(setLoc);
  }, [equipment]);

  // Modal Triggers
  const handleOpenAddIngredient = () => {
    setEditingIngredient(null);
    setIsIngredientFormOpen(true);
  };

  const handleOpenEditIngredient = (item: InventoryIngredientItem) => {
    setEditingIngredient(item);
    setIsIngredientDetailOpen(false);
    setIsIngredientFormOpen(true);
  };

  const handleOpenDetailIngredient = (item: InventoryIngredientItem) => {
    setDetailIngredient(item);
    setIsIngredientDetailOpen(true);
  };

  const handleOpenStockAction = (
    item?: InventoryIngredientItem,
    initialMode: StockActionType = 'masuk'
  ) => {
    setStockActionIngredient(item || null);
    setStockActionInitialMode(initialMode);
    setIsStockActionOpen(true);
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
    <div className="space-y-6 pb-12 font-jakarta">
      {/* Toast Feedback */}
      {localToast && (
        <div className="fixed top-5 right-5 z-50 px-4 py-3 bg-white text-[#1C1635] rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-semibold animate-in fade-in slide-in-from-top-3 duration-200 border border-slate-200/80">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span>{localToast}</span>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 1. HEADER SECTION & MAIN ACTIONS                                     */}
      {/* ==================================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1C1635] tracking-tight">
            Inventaris
          </h1>

        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {activeTab === 'bahan' ? (
            <>
              <button
                onClick={() => handleOpenStockAction(undefined, 'masuk')}
                className="px-4 py-2.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#6C47FF]" />
                Tambah Stok
              </button>
              <button
                onClick={handleOpenAddIngredient}
                className="px-4 py-2.5 rounded-2xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold transition-all shadow-sm shadow-[#6C47FF]/25 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Tambah Bahan Baku
              </button>
            </>
          ) : (
            <button
              onClick={handleOpenAddEquipment}
              className="px-4 py-2.5 rounded-2xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold transition-all shadow-sm shadow-[#6C47FF]/25 flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Tambah Peralatan
            </button>
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 2. TAB NAVIGATION (BAHAN BAKU vs PERALATAN)                          */}
      {/* ==================================================================== */}
      <div className="bg-[#ECEAF8]/90 p-1 rounded-2xl border border-[#DECDF6] shadow-xs inline-flex items-center gap-1">
        <button
          onClick={() => {
            setActiveTab('bahan');
            setSearchQuery('');
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${activeTab === 'bahan'
            ? 'bg-[#6C47FF] text-white shadow-xs'
            : 'text-slate-600 hover:text-[#1C1635] hover:bg-white/60'
            }`}
        >
          <Package className="w-4 h-4" />
          <span>Bahan Baku</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${activeTab === 'bahan' ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
              }`}
          >
            {ingredients.length}
          </span>
        </button>

        <button
          onClick={() => {
            setActiveTab('peralatan');
            setSearchQuery('');
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${activeTab === 'peralatan'
            ? 'bg-[#6C47FF] text-white shadow-xs'
            : 'text-slate-600 hover:text-[#1C1635] hover:bg-white/60'
            }`}
        >
          <Wrench className="w-4 h-4" />
          <span>Peralatan & Perlengkapan</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${activeTab === 'peralatan' ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
              }`}
          >
            {equipment.length}
          </span>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* 3. SUMMARY STATS SECTION (4 KARTU RINGKASAN RESMI)                   */}
      {/* ==================================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Jumlah Bahan Baku */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Jumlah Bahan Baku
            </span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-[#1C1635]">
                {metrics.totalIngredientsCount}
              </span>
              <span className="text-xs text-slate-400 font-semibold">jenis bahan</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">Persediaan aktif</p>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-[#6C47FF] flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
        </div>

        {/* Card 2: Stok Menipis */}
        <div
          className={`rounded-2xl p-4 border shadow-xs flex items-center justify-between transition-all ${
            metrics.lowStockCount > 0
              ? 'bg-amber-50/70 border-amber-200/80 text-amber-950'
              : 'bg-white border-slate-200/80'
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Stok Menipis
              </span>
              {metrics.lowStockCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span
                className={`text-2xl font-extrabold ${
                  metrics.lowStockCount > 0 ? 'text-amber-700' : 'text-slate-700'
                }`}
              >
                {metrics.lowStockCount}
              </span>
              <span className="text-xs text-slate-500 font-semibold">jenis bahan</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">Mendekati batas minimum</p>
          </div>
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              metrics.lowStockCount > 0 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Stok Habis */}
        <div
          className={`rounded-2xl p-4 border shadow-xs flex items-center justify-between transition-all ${
            metrics.outOfStockCount > 0
              ? 'bg-rose-50/70 border-rose-200/80 text-rose-950'
              : 'bg-white border-slate-200/80'
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Stok Habis
              </span>
              {metrics.outOfStockCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span
                className={`text-2xl font-extrabold ${
                  metrics.outOfStockCount > 0 ? 'text-rose-700' : 'text-slate-700'
                }`}
              >
                {metrics.outOfStockCount}
              </span>
              <span className="text-xs text-slate-500 font-semibold">jenis bahan</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">Perlu segera tambah stok</p>
          </div>
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              metrics.outOfStockCount > 0 ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-500'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: Jumlah Peralatan */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Jumlah Peralatan
            </span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-[#1C1635]">
                {metrics.totalEquipmentTypes}
              </span>
              <span className="text-xs text-slate-400 font-semibold">
                jenis ({metrics.totalEquipmentUnits} unit)
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">Aset operasional outlet</p>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-[#6C47FF] flex items-center justify-center shrink-0">
            <Wrench className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 4. SEARCH & FILTER BAR                                               */}
      {/* ==================================================================== */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeTab === 'bahan'
                ? 'Cari nama bahan, pemasok, atau resep...'
                : 'Cari nama peralatan atau lokasi...'
            }
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-xs text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all"
          />
        </div>

        {/* Filter Dropdowns */}
        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          {activeTab === 'bahan' ? (
            <>
              {/* Category Filter */}
              <select
                value={ingredientCategoryFilter}
                onChange={(e) => setIngredientCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
              >
                <option value="semua">Semua Kategori</option>
                <option value="Bahan Pokok">Bahan Pokok</option>
                <option value="Protein">Protein</option>
                <option value="Sayuran">Sayuran</option>
                <option value="Bumbu & Rempah">Bumbu & Rempah</option>
                <option value="Dairy & Olahan">Dairy & Olahan</option>
                <option value="Kemasan">Kemasan</option>
                <option value="Lainnya">Lainnya</option>
              </select>

              {/* Status Filter */}
              <select
                value={ingredientStatusFilter}
                onChange={(e) => setIngredientStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
              >
                <option value="semua">Semua Status</option>
                <option value="Aman">Stok Aman</option>
                <option value="Stok Menipis">Stok Menipis</option>
                <option value="Stok Habis">Stok Habis</option>
              </select>
            </>
          ) : (
            <>
              {/* Equipment Category Filter */}
              <select
                value={equipmentCategoryFilter}
                onChange={(e) => setEquipmentCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
              >
                <option value="semua">Semua Kategori</option>
                <option value="Peralatan Produksi">Peralatan Produksi</option>
                <option value="Peralatan Penjualan">Peralatan Penjualan</option>
                <option value="Perlengkapan CFD">Perlengkapan CFD</option>
                <option value="Peralatan Penyimpanan">Peralatan Penyimpanan</option>
                <option value="Perlengkapan Pendukung">Perlengkapan Pendukung</option>
              </select>

              {/* Equipment Condition Filter */}
              <select
                value={equipmentConditionFilter}
                onChange={(e) => setEquipmentConditionFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
              >
                <option value="semua">Semua Kondisi</option>
                <option value="Baik">Kondisi Baik</option>
                <option value="Perlu Perbaikan">Perlu Perbaikan</option>
                <option value="Rusak">Rusak</option>
              </select>

              {/* Equipment Location Filter */}
              <select
                value={equipmentLocationFilter}
                onChange={(e) => setEquipmentLocationFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
              >
                <option value="semua">Semua Lokasi</option>
                {availableLocations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </>
          )}

          {/* Reset filter button if any active */}
          {(searchQuery ||
            ingredientCategoryFilter !== 'semua' ||
            ingredientStatusFilter !== 'semua' ||
            equipmentCategoryFilter !== 'semua' ||
            equipmentConditionFilter !== 'semua' ||
            equipmentLocationFilter !== 'semua') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setIngredientCategoryFilter('semua');
                  setIngredientStatusFilter('semua');
                  setEquipmentCategoryFilter('semua');
                  setEquipmentConditionFilter('semua');
                  setEquipmentLocationFilter('semua');
                }}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
                title="Reset Filter"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 5. CONTENT LIST (TABLE & RESPONSIVE CARDS)                           */}
      {/* ==================================================================== */}
      {activeTab === 'bahan' ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          {filteredIngredients.length === 0 ? (
            <div className="py-16 text-center">
              <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-700">Tidak ada bahan baku ditemukan</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Coba ubah kata kunci pencarian atau bersihkan filter yang sedang aktif.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <th className="py-3.5 px-5">Nama Bahan</th>
                      <th className="py-3.5 px-4">Kategori</th>
                      <th className="py-3.5 px-4">Stok Tersedia</th>
                      <th className="py-3.5 px-4">Batas Stok Minimum</th>
                      <th className="py-3.5 px-4">Harga per Satuan</th>
                      <th className="py-3.5 px-4">Nilai Persediaan</th>
                      <th className="py-3.5 px-4">Status Stok</th>
                      <th className="py-3.5 px-5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredIngredients.map((item) => {
                      const status = getStockStatus(item.stockQuantity, item.minStock);
                      const totalValue = Math.round(item.stockQuantity * item.unitPrice);

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50/70 transition-colors group cursor-pointer"
                          onClick={() => handleOpenDetailIngredient(item)}
                        >
                          {/* Nama Bahan */}
                          <td className="py-3.5 px-5">
                            <div className="font-bold text-[#1C1635] group-hover:text-[#6C47FF] transition-colors">
                              {item.name}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {item.supplier || 'Pemasok Umum'}
                            </div>
                          </td>

                          {/* Kategori */}
                          <td className="py-3.5 px-4">
                            <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-slate-100 text-slate-700">
                              {item.category}
                            </span>
                          </td>

                          {/* Stok Tersedia */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-1.5 font-bold text-[#1C1635]">
                              <span className="text-sm">{item.stockQuantity}</span>
                              <span className="text-slate-400 font-semibold">{item.unit}</span>
                            </div>
                          </td>

                          {/* Stok Minimum */}
                          <td className="py-3.5 px-4 text-slate-500 font-medium">
                            {item.minStock} {item.unit}
                          </td>

                          {/* Harga Beli / Satuan */}
                          <td className="py-3.5 px-4 font-semibold text-slate-700">
                            Rp {item.unitPrice.toLocaleString('id-ID')}
                          </td>

                          {/* Total Nilai */}
                          <td className="py-3.5 px-4 font-bold text-[#1C1635]">
                            Rp {totalValue.toLocaleString('id-ID')}
                          </td>

                          {/* Status */}
                          <td className="py-3.5 px-4">
                            {status === 'Aman' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                Aman
                              </span>
                            ) : status === 'Stok Menipis' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                Stok Menipis
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/80">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                                Stok Habis
                              </span>
                            )}
                          </td>

                          {/* Aksi Buttons */}
                          <td className="py-3.5 px-5 text-right">
                            <div
                              className="flex items-center justify-end gap-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() => handleOpenStockAction(item, 'masuk')}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold transition-all shadow-xs flex items-center gap-1"
                                title="Tambah / Kurangi Stok"
                              >
                                <SlidersHorizontal className="w-3 h-3 text-[#6C47FF]" />
                                <span>Stok</span>
                              </button>
                              <button
                                onClick={() => handleOpenDetailIngredient(item)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                title="Lihat Detail & Resep"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleOpenEditIngredient(item)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                title="Edit Bahan"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View */}
              <div className="md:hidden divide-y divide-slate-100">
                {filteredIngredients.map((item) => {
                  const status = getStockStatus(item.stockQuantity, item.minStock);
                  const totalValue = Math.round(item.stockQuantity * item.unitPrice);

                  return (
                    <div
                      key={item.id}
                      onClick={() => handleOpenDetailIngredient(item)}
                      className="p-4 active:bg-slate-50 transition-colors space-y-3 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm text-[#1C1635]">{item.name}</div>
                          <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-400">
                            <span>{item.category}</span>
                            <span>•</span>
                            <span>{item.supplier || 'Pemasok Umum'}</span>
                          </div>
                        </div>
                        {status === 'Aman' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                            Aman
                          </span>
                        ) : status === 'Stok Menipis' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                            Stok Menipis
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/80 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                            Stok Habis
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 bg-slate-50/70 p-2.5 rounded-xl text-xs">
                        <div>
                          <div className="text-[11px] text-slate-400 font-medium">Stok Tersedia</div>
                          <div className="font-bold text-slate-800 text-sm mt-0.5">
                            {item.stockQuantity} <span className="text-xs font-semibold text-slate-500">{item.unit}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">Min: {item.minStock} {item.unit}</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-400 font-medium">Nilai Total</div>
                          <div className="font-bold text-[#1C1635] text-sm mt-0.5">
                            Rp {totalValue.toLocaleString('id-ID')}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">@ Rp {item.unitPrice.toLocaleString('id-ID')}</div>
                        </div>
                      </div>

                      <div
                        className="flex items-center justify-between pt-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => handleOpenStockAction(item, 'masuk')}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 text-[#6C47FF]" />
                          <span>Atur Stok</span>
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleOpenDetailIngredient(item)}
                            className="p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                            title="Detail"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenEditIngredient(item)}
                            className="p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                            title="Edit"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      ) : (
        /* TAB 2: PERALATAN & PERLENGKAPAN */
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          {filteredEquipment.length === 0 ? (
            <div className="py-16 text-center">
              <Wrench className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-700">Tidak ada peralatan ditemukan</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Coba ubah filter atau kata kunci pencarian peralatan.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <th className="py-3.5 px-5">Nama Peralatan</th>
                      <th className="py-3.5 px-4">Kategori</th>
                      <th className="py-3.5 px-4">Jumlah Unit</th>
                      <th className="py-3.5 px-4">Kondisi</th>
                      <th className="py-3.5 px-4">Lokasi Penyimpanan</th>
                      <th className="py-3.5 px-4">Tanggal Pembelian</th>
                      <th className="py-3.5 px-4">Nilai Peralatan</th>
                      <th className="py-3.5 px-5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredEquipment.map((eq) => {
                      const totalAsset = (eq.purchasePrice || 0) * eq.totalUnits;

                      return (
                        <tr
                          key={eq.id}
                          className="hover:bg-slate-50/70 transition-colors group cursor-pointer"
                          onClick={() => handleOpenDetailEquipment(eq)}
                        >
                          {/* Nama Peralatan */}
                          <td className="py-3.5 px-5">
                            <div className="font-bold text-[#1C1635] group-hover:text-[#6C47FF] transition-colors">
                              {eq.name}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {eq.supplier || 'Peralatan Operasional'}
                            </div>
                          </td>

                          {/* Kategori */}
                          <td className="py-3.5 px-4">
                            <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-slate-100 text-slate-700">
                              {eq.category}
                            </span>
                          </td>

                          {/* Total Unit */}
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-[#1C1635] text-sm">{eq.totalUnits}</span>{' '}
                            <span className="text-slate-400 font-semibold">unit</span>
                          </td>

                          {/* Kondisi */}
                          <td className="py-3.5 px-4">
                            {eq.condition === 'Baik' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                Baik
                              </span>
                            ) : eq.condition === 'Perlu Perbaikan' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                Perlu Perbaikan
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/80">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                                Rusak
                              </span>
                            )}
                          </td>

                          {/* Lokasi */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-1 text-slate-700 font-medium">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{eq.storageLocation}</span>
                            </div>
                          </td>

                          {/* Tanggal Beli */}
                          <td className="py-3.5 px-4 text-slate-500 font-medium">
                            {eq.purchaseDate || '-'}
                          </td>

                          {/* Nilai Aset */}
                          <td className="py-3.5 px-4 font-bold text-[#1C1635]">
                            {totalAsset > 0 ? `Rp ${totalAsset.toLocaleString('id-ID')}` : '-'}
                          </td>

                          {/* Aksi Buttons */}
                          <td className="py-3.5 px-5 text-right">
                            <div
                              className="flex items-center justify-end gap-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() => handleOpenDetailEquipment(eq)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold transition-all shadow-xs flex items-center gap-1"
                              >
                                <Wrench className="w-3 h-3 text-[#6C47FF]" />
                                <span>Detail / Servis</span>
                              </button>
                              <button
                                onClick={() => handleOpenEditEquipment(eq)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                                title="Edit Peralatan"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View */}
              <div className="md:hidden divide-y divide-slate-100">
                {filteredEquipment.map((eq) => {
                  const totalAsset = (eq.purchasePrice || 0) * eq.totalUnits;

                  return (
                    <div
                      key={eq.id}
                      onClick={() => handleOpenDetailEquipment(eq)}
                      className="p-4 active:bg-slate-50 transition-colors space-y-3 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm text-[#1C1635]">{eq.name}</div>
                          <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-400">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium text-[10px]">
                              {eq.category}
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-slate-400" />
                              {eq.storageLocation}
                            </span>
                          </div>
                        </div>
                        {eq.condition === 'Baik' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                            Baik
                          </span>
                        ) : eq.condition === 'Perlu Perbaikan' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                            Perlu Perbaikan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/80 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                            Rusak
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 bg-slate-50/70 p-2.5 rounded-xl text-xs">
                        <div>
                          <div className="text-[11px] text-slate-400 font-medium">Jumlah Unit</div>
                          <div className="font-bold text-slate-800 text-sm mt-0.5">
                            {eq.totalUnits} <span className="text-xs font-semibold text-slate-500">unit</span>
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">Beli: {eq.purchaseDate || '-'}</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-400 font-medium">Nilai Peralatan</div>
                          <div className="font-bold text-[#1C1635] text-sm mt-0.5">
                            {totalAsset > 0 ? `Rp ${totalAsset.toLocaleString('id-ID')}` : '-'}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            {eq.purchasePrice ? `@ Rp ${eq.purchasePrice.toLocaleString('id-ID')}` : 'Tidak tercatat'}
                          </div>
                        </div>
                      </div>

                      <div
                        className="flex items-center justify-between pt-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => handleOpenDetailEquipment(eq)}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
                        >
                          <Wrench className="w-3.5 h-3.5 text-[#6C47FF]" />
                          <span>Detail / Servis</span>
                        </button>
                        <button
                          onClick={() => handleOpenEditEquipment(eq)}
                          className="p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                          title="Edit"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* 6. MODALS INTEGRATION                                                */}
      {/* ==================================================================== */}

      {/* Form Modal: Tambah / Edit Bahan */}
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
        }}
      />

      {/* Stock Action Modal: Masuk / Keluar / Opname */}
      <StockActionModal
        isOpen={isStockActionOpen}
        onClose={() => {
          setIsStockActionOpen(false);
          setStockActionIngredient(null);
        }}
        selectedIngredient={stockActionIngredient}
        allIngredients={ingredients}
        initialMode={stockActionInitialMode}
        onAddStock={addStock}
        onReduceStock={reduceStock}
        onAdjustStock={adjustStock}
        onShowToast={triggerToast}
      />

      {/* Detail Modal: Bahan Baku */}
      <IngredientDetailModal
        isOpen={isIngredientDetailOpen}
        onClose={() => {
          setIsIngredientDetailOpen(false);
          setDetailIngredient(null);
        }}
        ingredient={detailIngredient}
        stockLogs={stockLogs}
        onOpenStockAction={(ing) => {
          handleOpenStockAction(ing, 'masuk');
        }}
        onEdit={handleOpenEditIngredient}
        onDelete={deleteIngredient}
        onShowToast={triggerToast}
      />

      {/* Form Modal: Tambah / Edit Peralatan */}
      <EquipmentFormModal
        isOpen={isEquipmentFormOpen}
        onClose={() => {
          setIsEquipmentFormOpen(false);
          setEditingEquipment(null);
        }}
        initialData={editingEquipment}
        onSubmit={(data, financialIntegration) => {
          if (editingEquipment) {
            updateEquipment(editingEquipment.id, data);
            triggerToast(`Peralatan "${data.name}" berhasil diperbarui.`);
          } else {
            addEquipment(data, financialIntegration);
            triggerToast(
              `Peralatan "${data.name}" berhasil ditambahkan${financialIntegration?.recordExpense ? ' & biaya dicatat ke Keuangan' : ''
              }.`
            );
          }
        }}
      />

      {/* Detail Modal: Peralatan */}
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

