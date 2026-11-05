import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  ArrowRightLeft,
  Building2,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Package,
  Sparkles,
} from 'lucide-react';
import {
  InventoryIngredientItem,
  ProcessedIngredientItem,
  STANDARD_OUTLETS,
  DEFAULT_OUTLET,
} from '../../data/inventoryStore';
import { CustomDropdown } from '../common/CustomDropdown';

interface TransferStockModalProps {
  isOpen: boolean;
  onClose: () => void;
  rawIngredients: InventoryIngredientItem[];
  processedIngredients: ProcessedIngredientItem[];
  defaultOutlet?: string;
  onTransfer: (params: {
    itemType: 'bahan_baku' | 'bahan_olahan';
    itemId: string;
    fromOutlet: string;
    toOutlet: string;
    amount: number;
    notes?: string;
    actor?: string;
  }) => boolean;
  onShowToast?: (msg: string) => void;
}

export const TransferStockModal: React.FC<TransferStockModalProps> = ({
  isOpen,
  onClose,
  rawIngredients,
  processedIngredients,
  defaultOutlet = DEFAULT_OUTLET,
  onTransfer,
  onShowToast,
}) => {
  const [itemType, setItemType] = useState<'bahan_baku' | 'bahan_olahan'>('bahan_baku');
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [fromOutlet, setFromOutlet] = useState<string>(
    defaultOutlet && defaultOutlet !== 'semua' ? defaultOutlet : DEFAULT_OUTLET
  );
  const [toOutlet, setToOutlet] = useState<string>(
    STANDARD_OUTLETS.find((o) => o !== defaultOutlet) || STANDARD_OUTLETS[1]
  );
  const [amount, setAmount] = useState<number | ''>('');
  const [notes, setNotes] = useState('');
  const [actor, setActor] = useState('Staf Logistik Kiyaku');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (itemType === 'bahan_baku') {
      if (rawIngredients.length > 0) {
        setSelectedItemId(rawIngredients[0].id);
      }
    } else {
      if (processedIngredients.length > 0) {
        setSelectedItemId(processedIngredients[0].id);
      }
    }
    setAmount('');
    setNotes('');
    setErrors({});
  }, [isOpen, itemType, rawIngredients, processedIngredients]);

  // Selected item object
  const selectedItem = useMemo(() => {
    if (itemType === 'bahan_baku') {
      return rawIngredients.find((i) => i.id === selectedItemId);
    }
    return processedIngredients.find((p) => p.id === selectedItemId);
  }, [itemType, selectedItemId, rawIngredients, processedIngredients]);

  const fromStock = selectedItem?.outletStocks?.[fromOutlet] || 0;
  const toStock = selectedItem?.outletStocks?.[toOutlet] || 0;

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!selectedItemId) {
      errs.item = 'Pilih bahan yang ingin ditransfer';
    }

    if (fromOutlet === toOutlet) {
      errs.toOutlet = 'Outlet asal dan outlet tujuan tidak boleh sama';
    }

    if (!amount || Number(amount) <= 0) {
      errs.amount = 'Jumlah transfer harus lebih dari 0';
    } else if (Number(amount) > fromStock) {
      errs.amount = `Jumlah transfer (${amount}) melebihi stok yang ada di ${fromOutlet} (${fromStock} ${selectedItem?.unit})`;
    }

    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const success = onTransfer({
      itemType,
      itemId: selectedItemId,
      fromOutlet,
      toOutlet,
      amount: Number(amount),
      notes: notes.trim() || undefined,
      actor,
    });

    if (success) {
      if (onShowToast) {
        onShowToast(
          `Transfer ${selectedItem?.name} (${amount} ${selectedItem?.unit}) dari ${fromOutlet} ke ${toOutlet} berhasil.`
        );
      }
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm animate-fade-in font-['Plus_Jakarta_Sans']">
      <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 border-b border-slate-100 bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#6C47FF]/10 text-[#6C47FF] flex items-center justify-center shrink-0">
              <ArrowRightLeft className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-[#1C1635]">
              Transfer Stok Antar-Outlet
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form id="transfer-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {/* Tipe Bahan Toggle */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Jenis Bahan Yang Dipindahkan
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => setItemType('bahan_baku')}
                className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                  itemType === 'bahan_baku'
                    ? 'bg-white text-[#6C47FF] shadow-xs'
                    : 'text-slate-600 hover:text-[#1C1635]'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Bahan Baku</span>
              </button>
              <button
                type="button"
                onClick={() => setItemType('bahan_olahan')}
                className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                  itemType === 'bahan_olahan'
                    ? 'bg-white text-[#6C47FF] shadow-xs'
                    : 'text-slate-600 hover:text-[#1C1635]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Bahan Olahan</span>
              </button>
            </div>
          </div>

          {/* Pilih Bahan */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Pilih {itemType === 'bahan_baku' ? 'Bahan Baku' : 'Bahan Olahan'} <span className="text-rose-500">*</span>
            </label>
            <CustomDropdown
              options={
                itemType === 'bahan_baku'
                  ? rawIngredients.map((i) => ({
                      value: i.id,
                      label: i.name,
                      sublabel: `Stok di ${fromOutlet}: ${i.outletStocks?.[fromOutlet] || 0} ${i.unit}`,
                    }))
                  : processedIngredients.map((p) => ({
                      value: p.id,
                      label: p.name,
                      sublabel: `Stok di ${fromOutlet}: ${p.outletStocks?.[fromOutlet] || 0} ${p.unit}`,
                    }))
              }
              value={selectedItemId}
              onChange={setSelectedItemId}
              searchable={true}
              searchPlaceholder={`Cari ${itemType === 'bahan_baku' ? 'bahan baku' : 'bahan olahan'}...`}
              className="w-full"
            />
          </div>

          {/* Outlet Asal & Tujuan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200/90">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                Dari Outlet (Asal)
              </label>
              <CustomDropdown
                options={STANDARD_OUTLETS.map((o) => ({ value: o, label: o }))}
                value={fromOutlet}
                onChange={setFromOutlet}
                className="w-full"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Tersedia: <strong className="text-[#1C1635]">{fromStock} {selectedItem?.unit}</strong>
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                Ke Outlet (Tujuan)
              </label>
              <CustomDropdown
                options={STANDARD_OUTLETS.map((o) => ({
                  value: o,
                  label: o,
                  disabled: o === fromOutlet,
                }))}
                value={toOutlet}
                onChange={setToOutlet}
                className="w-full"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Stok saat ini: <strong className="text-[#1C1635]">{toStock} {selectedItem?.unit}</strong>
              </span>
              {errors.toOutlet && (
                <p className="text-[11px] text-rose-500 mt-0.5">{errors.toOutlet}</p>
              )}
            </div>
          </div>

          {/* Jumlah Transfer */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Jumlah Yang Dipindahkan ({selectedItem?.unit}) <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setAmount(fromStock)}
                className="text-[11px] font-bold text-[#6C47FF] hover:underline cursor-pointer"
              >
                Kirim Semua ({fromStock})
              </button>
            </div>
            <input
              type="number"
              step="any"
              min="0.001"
              max={fromStock}
              value={amount}
              onChange={(e) =>
                setAmount(e.target.value === '' ? '' : parseFloat(e.target.value))
              }
              placeholder={`Maksimal: ${fromStock} ${selectedItem?.unit}`}
              className={`w-full px-4 py-2.5 rounded-xl border ${
                errors.amount ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
              } text-[#1C1635] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20`}
            />
            {errors.amount && (
              <p className="text-xs text-rose-500 mt-1">{errors.amount}</p>
            )}
          </div>

          {/* Preview Simulasi Transfer */}
          {Number(amount) > 0 && Number(amount) <= fromStock && (
            <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100/80 text-xs space-y-1.5">
              <div className="flex items-center justify-between font-bold text-slate-700">
                <span>Simulasi Perubahan Stok:</span>
                <span className="text-[#6C47FF]">{amount} {selectedItem?.unit}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-indigo-100/70 text-[11px]">
                <div>
                  <span className="text-slate-500 block">{fromOutlet}:</span>
                  <span className="font-semibold text-slate-800">
                    {fromStock} → <strong className="text-rose-600">{fromStock - Number(amount)} {selectedItem?.unit}</strong>
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">{toOutlet}:</span>
                  <span className="font-semibold text-slate-800">
                    {toStock} → <strong className="text-emerald-600">{toStock + Number(amount)} {selectedItem?.unit}</strong>
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Catatan */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Catatan / Keperluan Transfer
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Pasokan tambahan menjelang CFD Kerkof hari Minggu"
              className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
            />
          </div>

        </form>

        {/* Pinned Footer */}
        <div className="px-5 sm:px-6 py-3 border-t border-slate-100 bg-slate-50/60 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-100 transition cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="transfer-form"
            className="px-4 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Kirim Transfer</span>
          </button>
        </div>
      </div>
    </div>
  );
};

