import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Sparkles,
  Plus,
  Trash2,
  Building2,
  AlertCircle,
  CheckCircle2,
  Calculator,
  ArrowRight,
  Layers,
  Scale,
} from 'lucide-react';
import {
  InventoryIngredientItem,
  ProcessedIngredientItem,
  STANDARD_OUTLETS,
  DEFAULT_OUTLET,
  ALL_UNIT_OPTIONS,
  convertUnit,
} from '../../data/inventoryStore';
import { calculateUsageCost } from '../../data/productStore';
import { CustomDropdown } from '../common/CustomDropdown';

interface RawUsageRow {
  ingredientId: string;
  quantity: number | '';
  unit: string;
}

interface ProcessIngredientModalProps {
  isOpen: boolean;
  onClose: () => void;
  rawIngredients: InventoryIngredientItem[];
  existingProcessedList: ProcessedIngredientItem[];
  defaultOutlet?: string;
  onProcess: (params: {
    outlet: string;
    processedId?: string;
    processedName: string;
    unit: string;
    producedQuantity: number;
    rawMaterials: Array<{
      ingredientId: string;
      quantity: number;
      unit: string;
    }>;
    actor: string;
    notes?: string;
  }) => ProcessedIngredientItem | null;
  onShowToast?: (msg: string) => void;
}

export const ProcessIngredientModal: React.FC<ProcessIngredientModalProps> = ({
  isOpen,
  onClose,
  rawIngredients,
  existingProcessedList,
  defaultOutlet = DEFAULT_OUTLET,
  onProcess,
  onShowToast,
}) => {
  const [outlet, setOutlet] = useState<string>(
    defaultOutlet && defaultOutlet !== 'semua' ? defaultOutlet : DEFAULT_OUTLET
  );

  // Target Processed Item Mode: 'existing' | 'new'
  const [targetMode, setTargetMode] = useState<'existing' | 'new'>('existing');
  const [selectedProcessedId, setSelectedProcessedId] = useState<string>('');
  const [newProcessedName, setNewProcessedName] = useState('');
  const [outputQuantity, setOutputQuantity] = useState<number | ''>('');
  const [outputUnit, setOutputUnit] = useState('ml');
  const [notes, setNotes] = useState('');
  const [actor, setActor] = useState('Agus Subekti (Dapur Pusat)');

  // Raw Materials Used list
  const [rawMaterials, setRawMaterials] = useState<RawUsageRow[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Initialize form state
  useEffect(() => {
    if (existingProcessedList.length > 0) {
      setTargetMode('existing');
      setSelectedProcessedId(existingProcessedList[0].id);
      setOutputUnit(existingProcessedList[0].unit);
    } else {
      setTargetMode('new');
      setSelectedProcessedId('');
      setOutputUnit('ml');
    }

    // Default first raw ingredient
    if (rawIngredients.length > 0) {
      const firstIng = rawIngredients[0];
      setRawMaterials([
        {
          ingredientId: firstIng.id,
          quantity: 1,
          unit: firstIng.unit,
        },
      ]);
    } else {
      setRawMaterials([]);
    }

    setOutputQuantity('');
    setNewProcessedName('');
    setNotes('');
    setErrors({});
    if (defaultOutlet && defaultOutlet !== 'semua') {
      setOutlet(defaultOutlet);
    }
  }, [isOpen, existingProcessedList, rawIngredients, defaultOutlet]);

  // Sync unit if existing processed item selected
  const handleSelectExistingProcessed = (id: string) => {
    setSelectedProcessedId(id);
    const item = existingProcessedList.find((p) => p.id === id);
    if (item) {
      setOutputUnit(item.unit);
    }
  };

  // Add another raw ingredient row
  const handleAddRawRow = () => {
    const usedIds = new Set(rawMaterials.map((r) => r.ingredientId));
    const available = rawIngredients.find((i) => !usedIds.has(i.id)) || rawIngredients[0];
    if (available) {
      setRawMaterials((prev) => [
        ...prev,
        {
          ingredientId: available.id,
          quantity: 1,
          unit: available.unit,
        },
      ]);
    }
  };

  const handleRemoveRawRow = (idx: number) => {
    setRawMaterials((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateRawRow = (idx: number, field: keyof RawUsageRow, val: any) => {
    setRawMaterials((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: val };

      // If ingredient changed, sync unit
      if (field === 'ingredientId') {
        const found = rawIngredients.find((i) => i.id === val);
        if (found) {
          copy[idx].unit = found.unit;
        }
      }
      return copy;
    });
  };

  // Calculate total raw material cost
  const calculatedCostSummary = useMemo(() => {
    let totalCost = 0;
    const details = rawMaterials.map((row) => {
      const ing = rawIngredients.find((i) => i.id === row.ingredientId);
      const qty = typeof row.quantity === 'number' ? row.quantity : 0;
      if (!ing || qty <= 0) return { name: '', subtotal: 0, currentStock: 0, sufficient: true };

      const subtotal = Math.round(calculateUsageCost(ing.unitPrice, ing.unit, qty, row.unit));
      totalCost += subtotal;

      const currentStock = ing.outletStocks?.[outlet] || 0;
      const convertedUsage = convertUnit(qty, row.unit, ing.unit);
      const sufficient = currentStock >= convertedUsage;

      return {
        name: ing.name,
        subtotal,
        currentStock,
        sufficient,
        convertedUsage,
        ingUnit: ing.unit,
      };
    });

    const producedQty = typeof outputQuantity === 'number' ? outputQuantity : 0;
    const costPerUnit = producedQty > 0 ? Math.round(totalCost / producedQty) : 0;

    return {
      totalCost,
      costPerUnit,
      details,
    };
  }, [rawMaterials, rawIngredients, outlet, outputQuantity]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    const targetName =
      targetMode === 'existing'
        ? existingProcessedList.find((p) => p.id === selectedProcessedId)?.name || ''
        : newProcessedName.trim();

    if (!targetName) {
      errs.targetName = 'Nama bahan olahan wajib diisi';
    }

    if (!outputQuantity || Number(outputQuantity) <= 0) {
      errs.outputQuantity = 'Jumlah hasil olahan harus lebih dari 0';
    }

    if (rawMaterials.length === 0) {
      errs.raw = 'Minimal pilih satu bahan baku asal';
    }

    // Check availability
    let insufficient = false;
    rawMaterials.forEach((r, idx) => {
      const detail = calculatedCostSummary.details[idx];
      if (detail && !detail.sufficient) {
        insufficient = true;
        errs[`raw_${idx}`] = `Stok di ${outlet} tidak mencukupi (Tersedia: ${detail.currentStock} ${detail.ingUnit})`;
      }
    });

    if (insufficient) {
      errs.general = `Sebagian bahan baku tidak mencukupi di ${outlet}. Silakan sesuaikan jumlah atau lakukan restock/transfer terlebih dahulu.`;
    }

    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const formattedRaw = rawMaterials.map((r) => ({
      ingredientId: r.ingredientId,
      quantity: Number(r.quantity) || 0,
      unit: r.unit,
    }));

    const result = onProcess({
      outlet,
      processedId: targetMode === 'existing' ? selectedProcessedId : undefined,
      processedName: targetName,
      unit: outputUnit.trim().toLowerCase(),
      producedQuantity: Number(outputQuantity),
      rawMaterials: formattedRaw,
      actor,
      notes: notes.trim() || undefined,
    });

    if (result) {
      if (onShowToast) {
        onShowToast(
          `Pengolahan "${targetName}" (${outputQuantity} ${outputUnit}) berhasil dicatat di ${outlet}.`
        );
      }
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm animate-fade-in font-['Plus_Jakarta_Sans']">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 border-b border-slate-100 bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#6C47FF]/10 text-[#6C47FF] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-[#1C1635]">
              Olah Bahan Olahan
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
        <form id="process-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Outlet Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Outlet Lokasi Pengolahan <span className="text-rose-500">*</span>
            </label>
            <CustomDropdown
              options={STANDARD_OUTLETS.map((o) => ({ value: o, label: o }))}
              value={outlet}
              onChange={setOutlet}
              icon={<Building2 className="w-3.5 h-3.5 text-[#6C47FF]" />}
              className="w-full"
            />
          </div>

          {/* Section 1: Bahan Baku Asal Yang Digunakan */}
          <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#1C1635]">
                  1. Bahan Baku Asal Yang Digunakan
                </h3>
                <p className="text-[11px] text-slate-500">
                  Stok bahan baku akan otomatis terpotong dari {outlet}
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddRawRow}
                className="px-2.5 py-1.5 rounded-xl bg-[#6C47FF]/10 hover:bg-[#6C47FF] text-[#6C47FF] hover:text-white text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Bahan</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {rawMaterials.map((row, idx) => {
                const ing = rawIngredients.find((i) => i.id === row.ingredientId);
                const detail = calculatedCostSummary.details[idx];

                return (
                  <div
                    key={idx}
                    className="p-3 bg-white rounded-xl border border-slate-200/90 shadow-2xs space-y-2"
                  >
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      {/* Ingredient selector */}
                      <div className="flex-1 min-w-0">
                        <CustomDropdown
                          options={rawIngredients.map((i) => {
                            const stockAtOutlet = i.outletStocks?.[outlet] || 0;
                            return {
                              value: i.id,
                              label: i.name,
                              sublabel: `Tersedia: ${stockAtOutlet} ${i.unit}`,
                            };
                          })}
                          value={row.ingredientId}
                          onChange={(val) => handleUpdateRawRow(idx, 'ingredientId', val)}
                          searchable={true}
                          searchPlaceholder="Cari bahan..."
                          className="w-full"
                        />
                      </div>

                      {/* Quantity & Unit input */}
                      <div className="flex items-center gap-1.5">
                        <div className="w-24">
                          <input
                            type="number"
                            step="any"
                            min="0.001"
                            value={row.quantity}
                            onChange={(e) =>
                              handleUpdateRawRow(
                                idx,
                                'quantity',
                                e.target.value === '' ? '' : parseFloat(e.target.value)
                              )
                            }
                            placeholder="Qty"
                            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-center text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                          />
                        </div>

                        {/* Unit selector compatible with ingredient */}
                        <div className="w-24">
                          {ing?.unit === 'kg' ? (
                            <CustomDropdown
                              options={['kg', 'gram']}
                              value={row.unit}
                              onChange={(val) => handleUpdateRawRow(idx, 'unit', val)}
                              compact
                              className="w-full"
                            />
                          ) : ing?.unit === 'liter' || ing?.unit === 'l' ? (
                            <CustomDropdown
                              options={['liter', 'ml']}
                              value={row.unit}
                              onChange={(val) => handleUpdateRawRow(idx, 'unit', val)}
                              compact
                              className="w-full"
                            />
                          ) : (
                            <span className="block px-2.5 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-xl text-center truncate">
                              {row.unit}
                            </span>
                          )}
                        </div>

                        {rawMaterials.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveRawRow(idx)}
                            className="p-2 text-slate-400 hover:text-rose-500 rounded-xl hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Hapus baris"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Subtotal & validation indicator */}
                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                      <span className="text-slate-500">
                        Subtotal Biaya Bahan: <strong className="text-[#1C1635]">Rp {detail?.subtotal.toLocaleString('id-ID')}</strong>
                      </span>
                      {detail && !detail.sufficient && (
                        <span className="text-rose-500 font-bold flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" />
                          Stok kurang (Tersedia: {detail.currentStock} {detail.ingUnit})
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 2: Bahan Olahan Hasil */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-3.5">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1C1635]">
                2. Hasil Bahan Olahan
              </h3>
              <p className="text-[11px] text-slate-500">
                Stok bahan olahan akan bertambah pada {outlet}
              </p>
            </div>

            {/* Target mode toggle */}
            {existingProcessedList.length > 0 && (
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setTargetMode('existing')}
                  className={`py-2 rounded-lg transition-all ${
                    targetMode === 'existing'
                      ? 'bg-white text-[#6C47FF] shadow-xs'
                      : 'text-slate-600 hover:text-[#1C1635]'
                  }`}
                >
                  Pilih Bahan Olahan Ada
                </button>
                <button
                  type="button"
                  onClick={() => setTargetMode('new')}
                  className={`py-2 rounded-lg transition-all ${
                    targetMode === 'new'
                      ? 'bg-white text-[#6C47FF] shadow-xs'
                      : 'text-slate-600 hover:text-[#1C1635]'
                  }`}
                >
                  + Buat Olahan Baru
                </button>
              </div>
            )}

            {/* Choose or input name */}
            {targetMode === 'existing' && existingProcessedList.length > 0 ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Pilih Bahan Olahan <span className="text-rose-500">*</span>
                </label>
                <CustomDropdown
                  options={existingProcessedList.map((p) => ({
                    value: p.id,
                    label: p.name,
                    sublabel: `Stok: ${p.outletStocks?.[outlet] || 0} ${p.unit}`,
                  }))}
                  value={selectedProcessedId}
                  onChange={handleSelectExistingProcessed}
                  searchable={true}
                  searchPlaceholder="Cari bahan olahan..."
                  className="w-full"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Nama Bahan Olahan Baru <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={newProcessedName}
                  onChange={(e) => setNewProcessedName(e.target.value)}
                  placeholder="Contoh: Telur Kocok Seblak, Adonan Takoyaki Gurih"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                />
                {errors.targetName && (
                  <p className="text-xs text-rose-500 mt-1">{errors.targetName}</p>
                )}
              </div>
            )}

            {/* Output Quantity & Unit */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Jumlah Hasil Olahan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  value={outputQuantity}
                  onChange={(e) =>
                    setOutputQuantity(e.target.value === '' ? '' : parseFloat(e.target.value))
                  }
                  placeholder="Contoh: 400"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                />
                {errors.outputQuantity && (
                  <p className="text-xs text-rose-500 mt-1">{errors.outputQuantity}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Satuan Hasil <span className="text-rose-500">*</span>
                </label>
                <CustomDropdown
                  options={[
                    { value: 'ml', label: 'Mililiter (ml)' },
                    { value: 'gram', label: 'Gram (gr)' },
                    { value: 'liter', label: 'Liter (L)' },
                    { value: 'kg', label: 'Kilogram (kg)' },
                    { value: 'porsi', label: 'Porsi' },
                    { value: 'pcs', label: 'Pieces (pcs)' },
                    { value: 'pack', label: 'Pack / Bungkus' },
                  ]}
                  value={outputUnit}
                  onChange={setOutputUnit}
                  className="w-full"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Live Cost Preview (Akuntansi Kiyaku) */}
          <div className="p-4 rounded-2xl bg-[#6C47FF]/5 border border-[#6C47FF]/15 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#1C1635]">
              <span className="flex items-center gap-1.5">
                <Calculator className="w-4 h-4 text-[#6C47FF]" />
                Total Biaya Bahan Asal:
              </span>
              <span className="text-sm text-[#6C47FF]">
                Rp {calculatedCostSummary.totalCost.toLocaleString('id-ID')}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs font-bold text-slate-700 pt-2 border-t border-[#6C47FF]/15">
              <span>HPP per Satuan Olahan:</span>
              <span className="text-sm font-extrabold text-emerald-700">
                Rp {calculatedCostSummary.costPerUnit.toLocaleString('id-ID')} / {outputUnit}
              </span>
            </div>

            <p className="text-[11px] text-slate-500 italic pt-1">
              * Biaya bahan asal dialihkan ke nilai persediaan bahan olahan. Tidak ada biaya ganda yang tercatat.
            </p>
          </div>

          {/* Catatan */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Catatan Pengolahan (Opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Racikan bumbu kloter pagi persiapan CFD"
              className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
            />
          </div>

          {errors.general && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errors.general}</span>
            </div>
          )}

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
            form="process-form"
            className="px-4 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Proses & Simpan</span>
          </button>
        </div>
      </div>
    </div>
  );
};

