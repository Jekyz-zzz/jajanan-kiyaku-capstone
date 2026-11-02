import React, { useState } from 'react';
import { X, Plus, UtensilsCrossed, CheckCircle2, DollarSign } from 'lucide-react';
import { ProductItem } from '../../data/productHppData';

interface AddRecipeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddProduct: (newProd: ProductItem) => void;
}

export const AddRecipeModal: React.FC<AddRecipeModalProps> = ({
  isOpen,
  onClose,
  onAddProduct,
}) => {
  if (!isOpen) return null;

  const [name, setName] = useState('');
  const [category, setCategory] = useState<'Risoles & Pastel' | 'Dimsum' | 'Gorengan Crispy' | 'Minuman & Dessert'>('Risoles & Pastel');
  const [sellingPriceOffline, setSellingPriceOffline] = useState('10000');
  const [hpp, setHpp] = useState('3800');
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const offlinePrice = parseInt(sellingPriceOffline, 10) || 10000;
    const hppVal = parseInt(hpp, 10) || 3800;
    const onlinePrice = Math.round((offlinePrice / 0.8) / 500) * 500;
    const margin = Math.round(((offlinePrice - hppVal) / offlinePrice) * 1000) / 10;

    const newProd: ProductItem = {
      id: `prod-${Date.now()}`,
      name,
      category,
      status: 'Tersedia',
      productKind: 'fixed',
      salesUnit: 'porsi',
      sellingPriceOffline: offlinePrice,
      sellingPriceOnline: onlinePrice,
      hpp: hppVal,
      grossMargin: margin,
      portionVolume: 100,
      imageUrl: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=500&q=80',
      ingredientsCost: Math.round(hppVal * 0.7),
      packagingCost: Math.round(hppVal * 0.18),
      operationalCost: Math.round(hppVal * 0.12),
      recipe: [
        { ingredientId: 'ing-1', name: 'Bahan Pokok Adonan', quantity: 0.05, unit: 'kg', costPerUnit: 50000, subtotal: Math.round(hppVal * 0.7) },
      ],
    };

    setIsSuccess(true);
    setTimeout(() => {
      onAddProduct(newProd);
      setIsSuccess(false);
      onClose();
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1635]/65 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-md rounded-[32px] p-6 shadow-2xl border border-slate-100 font-['Plus_Jakarta_Sans']">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#EDE7F6] flex items-center justify-center text-[#3C21B7]">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1C1635]">
                Tambah Resep / Menu Baru
              </h2>
              <p className="text-xs text-slate-500">
                Input Spesifikasi Produk & HPP Dapur
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isSuccess ? (
          <div className="py-10 flex flex-col items-center justify-center text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3 animate-bounce">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-[#1C1635]">Menu Berhasil Ditambahkan!</h3>
            <p className="text-xs text-slate-500 mt-1">Produk baru siap dikalkulasikan dan terdaftar di katalog.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 my-4 text-xs">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Nama Menu Camilan
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Risoles Beef Mozzarella"
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#8B63DA]"
                required
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Kategori Menu
              </label>
              <select
                value={category}
                onChange={(e: any) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#8B63DA]"
              >
                <option value="Risoles & Pastel">Risoles & Pastel</option>
                <option value="Dimsum">Dimsum</option>
                <option value="Gorengan Crispy">Gorengan Crispy</option>
                <option value="Minuman & Dessert">Minuman & Dessert</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Estimasi HPP (Rp)
                </label>
                <input
                  type="number"
                  value={hpp}
                  onChange={(e) => setHpp(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-[#1C1635]"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Harga Jual POS (Rp)
                </label>
                <input
                  type="number"
                  value={sellingPriceOffline}
                  onChange={(e) => setSellingPriceOffline(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-[#3C21B7]"
                  required
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#3C21B7] hover:bg-[#2F1796] text-white font-semibold shadow-md shadow-[#3C21B7]/25 transition-all cursor-pointer"
              >
                Simpan Menu Baru
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
};
