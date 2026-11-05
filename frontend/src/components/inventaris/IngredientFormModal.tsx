import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  PackagePlus,
  Edit3,
  CheckCircle2,
  Search,
  ChevronDown,
  Check,
  Plus,
  Scale,
} from 'lucide-react';
import { InventoryIngredientItem, IngredientCategory } from '../../data/inventoryStore';
import { CustomDropdown } from '../common/CustomDropdown';

interface IngredientFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: InventoryIngredientItem | null;
  onSubmit: (data: Omit<InventoryIngredientItem, 'id'>) => void;
}

const COMMON_UNITS = [
  { value: 'kg', label: 'Kilogram (kg)' },
  { value: 'gram', label: 'Gram (g)' },
  { value: 'liter', label: 'Liter (L)' },
  { value: 'ml', label: 'Mililiter (ml)' },
  { value: 'butir', label: 'Butir' },
  { value: 'pcs', label: 'Pcs / Buah' },
  { value: 'lembar', label: 'Lembar' },
  { value: 'batang', label: 'Batang' },
  { value: 'bungkus', label: 'Bungkus / Pack' },
  { value: 'botol', label: 'Botol' },
];

const INGREDIENT_PRESETS: Array<{
  name: string;
  category: IngredientCategory;
  unit: string;
  unitPrice: number;
}> = [
  { name: 'Tepung Tapioka Premium', category: 'Bahan Baku', unit: 'kg', unitPrice: 14000 },
  { name: 'Tepung Terigu Serbaguna', category: 'Bahan Baku', unit: 'kg', unitPrice: 12500 },
  { name: 'Minyak Goreng Sawit', category: 'Bahan Baku', unit: 'liter', unitPrice: 16500 },
  { name: 'Telur Ayam Segar', category: 'Bahan Baku', unit: 'kg', unitPrice: 28000 },
  { name: 'Daging Ayam Fillet', category: 'Bahan Baku', unit: 'kg', unitPrice: 38000 },
  { name: 'Sosis Sapi & Ayam', category: 'Bahan Baku', unit: 'pcs', unitPrice: 1200 },
  { name: 'Bakso Sapi Kiyaku', category: 'Bahan Baku', unit: 'pcs', unitPrice: 1500 },
  { name: 'Cumi / Seafood Olahan', category: 'Bahan Baku', unit: 'kg', unitPrice: 55000 },
  { name: 'Bawang Merah Brebes', category: 'Bahan Baku', unit: 'kg', unitPrice: 32000 },
  { name: 'Bawang Putih Kating', category: 'Bahan Baku', unit: 'kg', unitPrice: 36000 },
  { name: 'Cabai Rawit Merah', category: 'Bahan Baku', unit: 'kg', unitPrice: 45000 },
  { name: 'Kencur Segar', category: 'Bahan Baku', unit: 'kg', unitPrice: 28000 },
  { name: 'Garam Dapur Halus', category: 'Bahan Baku', unit: 'kg', unitPrice: 8000 },
  { name: 'Penyedap Rasa & Kaldu', category: 'Bahan Baku', unit: 'bungkus', unitPrice: 6500 },
  { name: 'Kecap Manis & Asin', category: 'Bahan Baku', unit: 'botol', unitPrice: 18000 },
  { name: 'Sawi Hijau Segar', category: 'Bahan Baku', unit: 'kg', unitPrice: 10000 },
  { name: 'Kol / Kubis Segar', category: 'Bahan Baku', unit: 'kg', unitPrice: 9000 },
  { name: 'Daun Bawang & Seledri', category: 'Bahan Baku', unit: 'kg', unitPrice: 18000 },
  { name: 'Kerupuk Aci Seblak Mentah', category: 'Bahan Baku', unit: 'kg', unitPrice: 19000 },
  { name: 'Makaroni Kuning / Spiral', category: 'Bahan Baku', unit: 'kg', unitPrice: 21000 },
  { name: 'Mie Kuning Kering', category: 'Bahan Baku', unit: 'bungkus', unitPrice: 4000 },
  { name: 'Keju Mozzarella / Cheddar', category: 'Bahan Baku', unit: 'kg', unitPrice: 85000 },
  { name: 'Cup Minuman 16oz + Tutup Seal', category: 'Bahan Baku', unit: 'pcs', unitPrice: 650 },
  { name: 'Mika & Wadah Makanan Food-Grade', category: 'Bahan Baku', unit: 'pcs', unitPrice: 750 },
  { name: 'Kantong Plastik & Box Kemasan Kiyaku', category: 'Bahan Baku', unit: 'pcs', unitPrice: 500 },
];

export const IngredientFormModal: React.FC<IngredientFormModalProps> = ({
  isOpen,
  onClose,
  initialData,
  onSubmit,
}) => {
  const isEdit = Boolean(initialData);

  const [name, setName] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [unit, setUnit] = useState('kg');
  const [stockQuantity, setStockQuantity] = useState<number | ''>(0);
  const [minStock, setMinStock] = useState<number | ''>(5);
  const [unitPrice, setUnitPrice] = useState<number | ''>(25000);
  const [supplier, setSupplier] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setSearchTerm(initialData.name);
      setUnit(initialData.unit);
      setStockQuantity(initialData.stockQuantity);
      setMinStock(initialData.minStock);
      setUnitPrice(initialData.unitPrice);
      setSupplier(initialData.supplier || '');
      setNotes(initialData.notes || '');
    } else {
      setName('');
      setSearchTerm('');
      setUnit('kg');
      setStockQuantity(10);
      setMinStock(5);
      setUnitPrice(25000);
      setSupplier('');
      setNotes('');
    }
    setIsDropdownOpen(false);
    setErrors({});
  }, [initialData, isOpen]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsDropdownOpen(false);
    };

    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDropdownOpen]);

  const filteredPresets = INGREDIENT_PRESETS.filter((preset) => {
    if (!searchTerm.trim()) return true;
    return preset.name.toLowerCase().includes(searchTerm.trim().toLowerCase());
  });

  const hasExactMatch = INGREDIENT_PRESETS.some(
    (preset) => preset.name.toLowerCase() === searchTerm.trim().toLowerCase()
  );

  const handleSelectPreset = (preset: (typeof INGREDIENT_PRESETS)[0]) => {
    setName(preset.name);
    setSearchTerm(preset.name);
    setUnit(preset.unit);
    if (!isEdit) {
      setUnitPrice(preset.unitPrice);
    }
    setIsDropdownOpen(false);
    if (errors.name) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.name;
        return next;
      });
    }
  };

  const handleSelectCustomName = (customName: string) => {
    const trimmed = customName.trim();
    if (!trimmed) return;
    setName(trimmed);
    setSearchTerm(trimmed);
    setIsDropdownOpen(false);
    if (errors.name) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.name;
        return next;
      });
    }
  };

  if (!isOpen) return null;

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Nama bahan baku wajib diisi';
    if (!unit.trim()) errs.unit = 'Satuan takaran wajib dipilih';
    if (stockQuantity === '' || Number(stockQuantity) < 0) {
      errs.stockQuantity = 'Stok tidak boleh negatif';
    }
    if (minStock === '' || Number(minStock) < 0) {
      errs.minStock = 'Stok minimum tidak boleh negatif';
    }
    if (unitPrice === '' || Number(unitPrice) < 0) {
      errs.unitPrice = 'Harga beli per satuan tidak boleh negatif';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const nowIso = new Date().toISOString();
    const qty = Number(stockQuantity) || 0;
    const outletStocks: Record<string, number> = initialData?.outletStocks
      ? { ...initialData.outletStocks }
      : {
          'Warung Pusat Rumah': qty,
          'CFD Kerkof — Stand 1': 0,
          'CFD Kerkof — Stand 2': 0,
          'CFD Jl. Ibrahim Adjie': 0,
        };

    onSubmit({
      name: name.trim(),
      category: 'Bahan Baku',
      unit: unit.trim().toLowerCase(),
      stockQuantity: qty,
      outletStocks,
      minStock: Number(minStock) || 0,
      unitPrice: Number(unitPrice) || 0,
      supplier: supplier.trim() || undefined,
      notes: notes.trim() || undefined,
      lastUpdated: nowIso,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in font-jakarta">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl border border-slate-200/80 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-100 bg-slate-50/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#6C47FF]/10 text-[#6C47FF] flex items-center justify-center shrink-0">
              {isEdit ? <Edit3 className="w-4 h-4" /> : <PackagePlus className="w-4 h-4" />}
            </div>
            <h2 className="text-base font-bold text-[#1C1635]">
              {isEdit ? 'Edit Bahan Baku' : 'Tambah Bahan Baku'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body Scrollable */}
        <form
          id="ingredient-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5"
        >
          {/* Nama Bahan Baku (Searchable Dropdown) */}
          <div className="relative" ref={dropdownRef}>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Bahan Baku <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                <Search className="w-3.5 h-3.5" />
              </div>
              <input
                type="text"
                value={searchTerm}
                onFocus={() => setIsDropdownOpen(true)}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchTerm(val);
                  setName(val);
                  setIsDropdownOpen(true);
                  if (errors.name) {
                    setErrors((prev) => {
                      const next = { ...prev };
                      delete next.name;
                      return next;
                    });
                  }
                }}
                placeholder="Cari atau ketik nama bahan..."
                className={`w-full pl-8 pr-16 py-2 rounded-xl border ${
                  errors.name ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
                } text-[#1C1635] text-xs focus:outline-none focus:ring-1 focus:ring-[#6C47FF]`}
              />

              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setName('');
                      setIsDropdownOpen(true);
                    }}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded-md"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen((prev) => !prev)}
                  className="p-1 text-slate-400 hover:text-[#6C47FF] rounded-md"
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      isDropdownOpen ? 'rotate-180 text-[#6C47FF]' : ''
                    }`}
                  />
                </button>
              </div>
            </div>

            {errors.name && <p className="text-[11px] text-rose-500 mt-1">{errors.name}</p>}

            {/* Dropdown Menu Popup */}
            {isDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                  {filteredPresets.length > 0 ? (
                    filteredPresets.map((preset) => {
                      const isSelected = name.trim().toLowerCase() === preset.name.toLowerCase();
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => handleSelectPreset(preset)}
                          className={`w-full text-left px-3.5 py-2 text-xs transition-colors cursor-pointer flex items-center justify-between ${
                            isSelected
                              ? 'bg-[#6C47FF]/10 text-[#6C47FF] font-bold'
                              : 'hover:bg-slate-50 text-[#1C1635]'
                          }`}
                        >
                          <span className="truncate">{preset.name}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-[#6C47FF] shrink-0 ml-2" />}
                        </button>
                      );
                    })
                  ) : (
                    <div className="px-3.5 py-2.5 text-center text-xs text-slate-400">
                      Bahan tidak ditemukan di daftar
                    </div>
                  )}
                </div>

                {searchTerm.trim() && !hasExactMatch && (
                  <div className="p-1.5 border-t border-slate-100 bg-slate-50">
                    <button
                      type="button"
                      onClick={() => handleSelectCustomName(searchTerm)}
                      className="w-full text-left px-3 py-1.5 rounded-lg bg-white hover:bg-[#6C47FF]/10 text-[#6C47FF] border border-[#6C47FF]/20 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      <Plus className="w-3 h-3" />
                      <span className="truncate">Tambah "{searchTerm.trim()}"</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Satuan Stok & Takaran */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Satuan Stok & Takaran <span className="text-rose-500">*</span>
            </label>
            <CustomDropdown
              options={COMMON_UNITS}
              value={unit}
              onChange={setUnit}
              icon={<Scale className="w-3.5 h-3.5 text-[#6C47FF]" />}
              className="w-full"
            />
            {errors.unit && <p className="text-[11px] text-rose-500 mt-1">{errors.unit}</p>}
          </div>

          {/* Stok Awal & Stok Minimum */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isEdit ? 'Stok Tersedia' : 'Stok Awal'} ({unit}) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={stockQuantity}
                onChange={(e) =>
                  setStockQuantity(e.target.value === '' ? '' : parseFloat(e.target.value))
                }
                className={`w-full px-3 py-2 rounded-xl border ${
                  errors.stockQuantity ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
                } text-[#1C1635] text-xs focus:outline-none focus:ring-1 focus:ring-[#6C47FF]`}
              />
              {errors.stockQuantity && (
                <p className="text-[11px] text-rose-500 mt-1">{errors.stockQuantity}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Batas Minimum ({unit}) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={minStock}
                onChange={(e) =>
                  setMinStock(e.target.value === '' ? '' : parseFloat(e.target.value))
                }
                className={`w-full px-3 py-2 rounded-xl border ${
                  errors.minStock ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
                } text-[#1C1635] text-xs focus:outline-none focus:ring-1 focus:ring-[#6C47FF]`}
              />
              {errors.minStock && (
                <p className="text-[11px] text-rose-500 mt-1">{errors.minStock}</p>
              )}
            </div>
          </div>

          {/* Harga Beli Satuan */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Harga Satuan (Rp / {unit}) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2 text-xs font-bold text-slate-400">
                Rp
              </span>
              <input
                type="number"
                min="0"
                step="100"
                value={unitPrice}
                onChange={(e) =>
                  setUnitPrice(e.target.value === '' ? '' : parseFloat(e.target.value))
                }
                className={`w-full pl-9 pr-3 py-2 rounded-xl border ${
                  errors.unitPrice ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
                } text-[#1C1635] text-xs focus:outline-none focus:ring-1 focus:ring-[#6C47FF]`}
              />
            </div>
            {errors.unitPrice && <p className="text-[11px] text-rose-500 mt-1">{errors.unitPrice}</p>}
          </div>

          {/* Pemasok */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Pemasok / Supplier (Opsional)
            </label>
            <input
              type="text"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="Nama supplier..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-[#1C1635] text-xs focus:outline-none focus:ring-1 focus:ring-[#6C47FF]"
            />
          </div>

          {/* Catatan */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Catatan (Opsional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan penyimpanan..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-[#1C1635] text-xs focus:outline-none focus:ring-1 focus:ring-[#6C47FF] resize-none"
            />
          </div>
        </form>

        {/* Pinned Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-100 bg-slate-50/60 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-100 transition cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="ingredient-form"
            className="px-4 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{isEdit ? 'Simpan' : 'Tambah Bahan'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
