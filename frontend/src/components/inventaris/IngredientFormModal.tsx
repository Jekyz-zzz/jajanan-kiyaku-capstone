import React, { useState, useEffect } from 'react';
import {
  X,
  PackagePlus,
  Edit3,
  Layers,
  Scale,
  DollarSign,
  AlertCircle,
  Truck,
  Calendar,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import {
  InventoryIngredientItem,
  IngredientCategory,
} from '../../data/inventoryStore';

interface IngredientFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: InventoryIngredientItem | null;
  onSubmit: (data: {
    name: string;
    category: IngredientCategory;
    unit: string;
    stockQuantity: number;
    minStock: number;
    unitPrice: number;
    supplier?: string;
    expiryDate?: string;
    notes?: string;
  }) => void;
}

const CATEGORIES: { value: IngredientCategory; label: string; desc: string }[] = [
  { value: 'Bahan Pokok', label: 'Bahan Pokok', desc: 'Tepung takoyaki, kulit dimsum, kerupuk, minyak goreng' },
  { value: 'Protein', label: 'Protein', desc: 'Udang, daging ayam giling, sosis, bakso, telur' },
  { value: 'Sayuran', label: 'Sayuran', desc: 'Sawi hijau, kol, daun bawang, sayuran segar' },
  { value: 'Bumbu & Rempah', label: 'Bumbu & Rempah', desc: 'Bawang, merica, garam, kaldu, penyedap rasa' },
  { value: 'Dairy & Olahan', label: 'Dairy & Olahan', desc: 'Keju quick melt, mayones, susu, kental manis' },
  { value: 'Kemasan', label: 'Kemasan', desc: 'Box kemasan kiyaku, mika, plastik klip, kantong' },
  { value: 'Lainnya', label: 'Lainnya', desc: 'Bahan pembantu & operasional dapur lainnya' },
];

const COMMON_UNITS = [
  { value: 'kg', label: 'Kilogram (kg)' },
  { value: 'gram', label: 'Gram (gr)' },
  { value: 'liter', label: 'Liter (L)' },
  { value: 'ml', label: 'Mililiter (ml)' },
  { value: 'pcs', label: 'Pieces (pcs)' },
  { value: 'pack', label: 'Pack / Bungkus' },
  { value: 'lembar', label: 'Lembar' },
  { value: 'butir', label: 'Butir' },
  { value: 'set', label: 'Set' },
];

export const IngredientFormModal: React.FC<IngredientFormModalProps> = ({
  isOpen,
  onClose,
  initialData,
  onSubmit,
}) => {
  const isEdit = Boolean(initialData);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<IngredientCategory>('Bahan Pokok');
  const [unit, setUnit] = useState('kg');
  const [stockQuantity, setStockQuantity] = useState<number | ''>(0);
  const [minStock, setMinStock] = useState<number | ''>(5);
  const [unitPrice, setUnitPrice] = useState<number | ''>(25000);
  const [supplier, setSupplier] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setCategory(initialData.category);
      setUnit(initialData.unit);
      setStockQuantity(initialData.stockQuantity);
      setMinStock(initialData.minStock);
      setUnitPrice(initialData.unitPrice);
      setSupplier(initialData.supplier || '');
      setExpiryDate(initialData.expiryDate || '');
      setNotes(initialData.notes || '');
    } else {
      setName('');
      setCategory('Bahan Pokok');
      setUnit('kg');
      setStockQuantity(10);
      setMinStock(5);
      setUnitPrice(25000);
      setSupplier('');
      setExpiryDate('');
      setNotes('');
    }
    setErrors({});
  }, [initialData, isOpen]);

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

    onSubmit({
      name: name.trim(),
      category,
      unit: unit.trim().toLowerCase(),
      stockQuantity: Number(stockQuantity) || 0,
      minStock: Number(minStock) || 0,
      unitPrice: Number(unitPrice) || 0,
      supplier: supplier.trim() || undefined,
      expiryDate: expiryDate || undefined,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 bg-slate-50/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#6C47FF]/10 text-[#6C47FF] flex items-center justify-center shrink-0">
              {isEdit ? <Edit3 className="w-5 h-5" /> : <PackagePlus className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1C1635]">
                {isEdit ? 'Edit Bahan Baku' : 'Tambah Bahan Baku Baru'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEdit
                  ? 'Perbarui informasi dan spesifikasi bahan baku'
                  : 'Catat bahan baku resep & perlengkapan produksi baru'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5">
          {/* Nama Bahan */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Nama Bahan Baku <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Daging Sapi Smoked Beef Premium"
              className={`w-full px-4 py-2.5 rounded-xl border ${
                errors.name ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
              } text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all`}
            />
            {errors.name && <p className="text-xs text-rose-500 mt-1">{errors.name}</p>}
          </div>

          {/* Kategori & Satuan Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Kategori */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Kategori <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IngredientCategory)}
                  className="w-full appearance-none px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all pr-8"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
                <div className="absolute right-3 top-3 pointer-events-none text-slate-400">
                  <Layers className="w-4 h-4" />
                </div>
              </div>
            </div>

            {/* Satuan */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Satuan Takaran <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full appearance-none px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all pr-8"
                >
                  {COMMON_UNITS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
                <div className="absolute right-3 top-3 pointer-events-none text-slate-400">
                  <Scale className="w-4 h-4" />
                </div>
              </div>
            </div>
          </div>

          {/* Stok Awal & Stok Minimum */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                {isEdit ? 'Stok Tersedia Saat Ini' : 'Stok Awal'} ({unit}){' '}
                <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={stockQuantity}
                onChange={(e) =>
                  setStockQuantity(e.target.value === '' ? '' : parseFloat(e.target.value))
                }
                className={`w-full px-4 py-2.5 rounded-xl border ${
                  errors.stockQuantity ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
                } text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all`}
              />
              {errors.stockQuantity && (
                <p className="text-xs text-rose-500 mt-1">{errors.stockQuantity}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Batas Stok Kritis ({unit}) <span className="text-rose-500">*</span>
                </label>
              </div>
              <input
                type="number"
                step="any"
                min="0"
                value={minStock}
                onChange={(e) =>
                  setMinStock(e.target.value === '' ? '' : parseFloat(e.target.value))
                }
                className={`w-full px-4 py-2.5 rounded-xl border ${
                  errors.minStock ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
                } text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all`}
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                Notifikasi peringatan jika stok di bawah angka ini
              </span>
              {errors.minStock && (
                <p className="text-xs text-rose-500 mt-1">{errors.minStock}</p>
              )}
            </div>
          </div>

          {/* Harga Beli per Satuan */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Harga Beli per Satuan (Rp / {unit}) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-2.5 text-xs font-bold text-slate-400">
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
                placeholder="25.000"
                className={`w-full pl-11 pr-4 py-2.5 rounded-xl border ${
                  errors.unitPrice ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
                } text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all`}
              />
            </div>
            {errors.unitPrice && <p className="text-xs text-rose-500 mt-1">{errors.unitPrice}</p>}
          </div>

          {/* Supplier & Tanggal Kedaluwarsa */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Pemasok / Supplier
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  placeholder="Contoh: PT Prima Meat Mandiri"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Estimasi Kedaluwarsa
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all"
              />
            </div>
          </div>

          {/* Catatan */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Catatan / Standar Mutu
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan penyimpanan chiller, potongan khusus, atau tips penanganan..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all resize-none"
            />
          </div>

          {/* Preview Nilai Inventaris */}
          {Number(stockQuantity) > 0 && Number(unitPrice) > 0 && (
            <div className="p-3.5 rounded-2xl bg-[#6C47FF]/5 border border-[#6C47FF]/15 flex items-center justify-between text-xs">
              <span className="text-slate-600 font-medium">
                Estimasi Total Nilai Persediaan Bahan:
              </span>
              <span className="font-bold text-[#6C47FF] text-sm">
                Rp {Math.round(Number(stockQuantity) * Number(unitPrice)).toLocaleString('id-ID')}
              </span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-sm font-semibold shadow-md shadow-[#6C47FF]/20 transition-all flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isEdit ? 'Simpan Perubahan' : 'Tambahkan Bahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

