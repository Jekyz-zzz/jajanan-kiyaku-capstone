import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { UtensilsCrossed, CheckCircle2 } from 'lucide-react';
import { ProductItem } from '../../data/productHppData';
import { Modal } from '../common/Modal';
import { PrimaryButton } from '../common/PrimaryButton';

const addRecipeSchema = z.object({
  name: z.string().min(3, 'Nama camilan minimal 3 karakter'),
  category: z.enum(['Risoles & Pastel', 'Dimsum', 'Gorengan Crispy', 'Minuman & Dessert']),
  sellingPriceOffline: z.number().min(1000, 'Harga jual offline minimal Rp 1.000'),
  hpp: z.number().min(500, 'HPP minimal Rp 500'),
});

type AddRecipeFormData = z.infer<typeof addRecipeSchema>;

export interface AddRecipeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddProduct: (newProd: ProductItem) => void;
}

export const AddRecipeModal: React.FC<AddRecipeModalProps> = ({
  isOpen,
  onClose,
  onAddProduct,
}) => {
  const [isSuccess, setIsSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddRecipeFormData>({
    resolver: zodResolver(addRecipeSchema),
    defaultValues: {
      name: '',
      category: 'Risoles & Pastel',
      sellingPriceOffline: 10000,
      hpp: 3800,
    },
  });

  const offlinePrice = watch('sellingPriceOffline') || 10000;
  const hppVal = watch('hpp') || 3800;
  const previewOnlinePrice = Math.round((offlinePrice / 0.8) / 500) * 500;
  const previewMargin = offlinePrice > 0 ? Math.round(((offlinePrice - hppVal) / offlinePrice) * 1000) / 10 : 0;

  const onFormSubmit = (data: AddRecipeFormData) => {
    const newProd: ProductItem = {
      id: `prod-${Date.now()}`,
      name: data.name,
      category: data.category,
      status: 'Tersedia',
      productKind: 'fixed',
      salesUnit: 'porsi',
      sellingPriceOffline: data.sellingPriceOffline,
      sellingPriceOnline: previewOnlinePrice,
      hpp: data.hpp,
      grossMargin: previewMargin,
      portionVolume: 100,
      imageUrl: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=500&q=80',
      ingredientsCost: Math.round(data.hpp * 0.7),
      packagingCost: Math.round(data.hpp * 0.18),
      operationalCost: Math.round(data.hpp * 0.12),
      recipe: [
        { 
          ingredientId: 'ing-1', 
          name: 'Bahan Pokok Adonan & Isian', 
          quantity: 0.05, 
          unit: 'kg', 
          costPerUnit: 50000, 
          subtotal: Math.round(data.hpp * 0.7) 
        },
      ],
    };

    setIsSuccess(true);
    setTimeout(() => {
      onAddProduct(newProd);
      setIsSuccess(false);
      reset();
      onClose();
    }, 600);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Tambah Resep & Menu Baru"
      subtitle="Input Spesifikasi Produk & Estimasi HPP Awal"
      icon={
        <div className="w-9 h-9 rounded-2xl bg-[#EDE7F6] flex items-center justify-center text-[#3C21B7]">
          <UtensilsCrossed className="w-5 h-5" />
        </div>
      }
      maxWidth="md"
    >
      {isSuccess ? (
        <div className="py-10 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3 animate-bounce">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-[#1C1635]">Menu Berhasil Ditambahkan!</h3>
          <p className="text-xs text-slate-500 mt-1">
            Menu siap disimulasikan pada Kalkulator HPP & POS.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-4 my-2">
          
          {/* Nama Produk */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Menu Camilan
            </label>
            <input
              type="text"
              {...register('name')}
              placeholder="Contoh: Risoles Rogut Sapi Spesial"
              className="w-full text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200/80 rounded-2xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#8B63DA]"
            />
            {errors.name && (
              <p className="text-[11px] text-rose-500 mt-1">{errors.name.message}</p>
            )}
          </div>

          {/* Kategori */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kategori Produk
            </label>
            <select
              {...register('category')}
              className="w-full text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200/80 rounded-2xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#8B63DA]"
            >
              <option value="Risoles & Pastel">Risoles & Pastel</option>
              <option value="Dimsum">Dimsum</option>
              <option value="Gorengan Crispy">Gorengan Crispy</option>
              <option value="Minuman & Dessert">Minuman & Dessert</option>
            </select>
          </div>

          {/* Pricing Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Estimasi HPP (Rp)
              </label>
              <input
                type="number"
                {...register('hpp', { valueAsNumber: true })}
                className="w-full text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200/80 rounded-2xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#8B63DA]"
              />
              {errors.hpp && (
                <p className="text-[11px] text-rose-500 mt-1">{errors.hpp.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Harga Jual Offline (Rp)
              </label>
              <input
                type="number"
                {...register('sellingPriceOffline', { valueAsNumber: true })}
                className="w-full text-xs font-bold text-[#3C21B7] bg-slate-50 border border-slate-200/80 rounded-2xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#8B63DA]"
              />
              {errors.sellingPriceOffline && (
                <p className="text-[11px] text-rose-500 mt-1">{errors.sellingPriceOffline.message}</p>
              )}
            </div>
          </div>

          {/* Live Calculation Preview Card */}
          <div className="p-3 bg-[#FAF7FD] border border-[#DECDF6] rounded-2xl text-xs space-y-1.5">
            <div className="flex items-center justify-between text-slate-600">
              <span>Proyeksi Margin Kotor:</span>
              <span className={`font-bold ${previewMargin >= 60 ? 'text-emerald-600' : previewMargin >= 40 ? 'text-amber-600' : 'text-rose-600'}`}>
                {previewMargin}% {previewMargin >= 60 ? '(Optimal)' : '(Di Bawah Target)'}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>Rekomendasi Harga Online (Komisi 20%):</span>
              <span className="font-bold text-[#1C1635]">
                Rp {previewOnlinePrice.toLocaleString('id-ID')}
              </span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <PrimaryButton
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
            >
              Batal
            </PrimaryButton>
            <PrimaryButton
              type="submit"
              variant="secondary"
              size="sm"
              isLoading={isSubmitting}
            >
              Simpan Resep Baru
            </PrimaryButton>
          </div>

        </form>
      )}
    </Modal>
  );
};
