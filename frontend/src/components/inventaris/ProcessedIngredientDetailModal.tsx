import React from 'react';
import {
  X,
  Sparkles,
  Calendar,
  Building2,
  Trash2,
  ArrowRightLeft,
  Layers,
  Clock,
  Plus,
} from 'lucide-react';
import { ProcessedIngredientItem, ProcessingLog, STANDARD_OUTLETS } from '../../data/inventoryStore';

interface ProcessedIngredientDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  processedItem: ProcessedIngredientItem | null;
  processingLogs: ProcessingLog[];
  onOpenProcessMore?: (item: ProcessedIngredientItem) => void;
  onOpenTransfer?: (item: ProcessedIngredientItem) => void;
  onDelete?: (id: string) => void;
  onShowToast?: (msg: string) => void;
}

export const ProcessedIngredientDetailModal: React.FC<ProcessedIngredientDetailModalProps> = ({
  isOpen,
  onClose,
  processedItem,
  processingLogs,
  onOpenProcessMore,
  onOpenTransfer,
  onDelete,
  onShowToast,
}) => {
  if (!isOpen || !processedItem) return null;

  const itemLogs = processingLogs.filter((l) => l.processedId === processedItem.id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm animate-fade-in font-['Plus_Jakarta_Sans']">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#6C47FF]/10 text-[#6C47FF] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1C1635]">
                {processedItem.name}
              </h2>
              <p className="text-xs text-slate-500">
                Bahan Olahan Produksi Dapur Kiyaku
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

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Key Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Total Persediaan
              </span>
              <span className="text-lg font-extrabold text-[#1C1635]">
                {processedItem.stockQuantity} <span className="text-xs font-normal text-slate-500">{processedItem.unit}</span>
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100/80">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Biaya Produksi (HPP)
              </span>
              <span className="text-lg font-extrabold text-[#6C47FF]">
                Rp {processedItem.costPerUnit.toLocaleString('id-ID')} <span className="text-xs font-normal text-slate-500">/{processedItem.unit}</span>
              </span>
            </div>

            <div className="col-span-2 sm:col-span-1 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                Nilai Persediaan
              </span>
              <span className="text-lg font-extrabold text-emerald-700">
                Rp {Math.round(processedItem.stockQuantity * processedItem.costPerUnit).toLocaleString('id-ID')}
              </span>
            </div>
          </div>

          {/* Stok Per Outlet */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/90 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-[#6C47FF]" />
              Rincian Persediaan Per Outlet
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {STANDARD_OUTLETS.map((o) => {
                const stock = processedItem.outletStocks?.[o] || 0;
                return (
                  <div
                    key={o}
                    className="p-2.5 rounded-xl bg-slate-50 flex items-center justify-between border border-slate-100"
                  >
                    <span className="text-slate-600 truncate">{o}:</span>
                    <span className="font-bold text-[#1C1635]">
                      {stock} {processedItem.unit}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Komposisi Bahan Asal */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/90 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#6C47FF]" />
              Komposisi Resep Bahan Baku Asal
            </h3>
            <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
              {processedItem.composition && processedItem.composition.length > 0 ? (
                processedItem.composition.map((c, i) => (
                  <div key={i} className="p-3 flex items-center justify-between text-xs hover:bg-slate-50/60">
                    <div>
                      <span className="font-bold text-[#1C1635] block">{c.ingredientName}</span>
                      <span className="text-slate-400 text-[11px]">
                        Takaran: {c.quantity} {c.unit} @ Rp {c.costPerUnit.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <span className="font-bold text-[#6C47FF]">
                      Rp {c.subtotal.toLocaleString('id-ID')}
                    </span>
                  </div>
                ))
              ) : (
                <div className="p-3 text-center text-xs text-slate-400">
                  Data komposisi belum dicatat
                </div>
              )}
            </div>
          </div>

          {/* Riwayat Pengolahan */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#6C47FF]" />
              Riwayat Pengolahan Terakhir
            </h3>
            <div className="space-y-2">
              {itemLogs.length > 0 ? (
                itemLogs.slice(0, 5).map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs flex items-center justify-between"
                  >
                    <div>
                      <span className="font-bold text-[#1C1635] block">
                        Batch +{log.producedQuantity} {log.unit} ({log.outlet})
                      </span>
                      <span className="text-slate-400 text-[11px]">
                        {new Date(log.date).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })} • Petugas: {log.actor}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-emerald-700 block">
                        Rp {log.costPerUnit.toLocaleString('id-ID')}/{log.unit}
                      </span>
                      <span className="text-[11px] text-slate-400">Total: Rp {log.totalCost.toLocaleString('id-ID')}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 text-center text-xs text-slate-400">
                  Belum ada log pengolahan tercatat
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/70">
          <div>
            {onDelete && (
              <button
                type="button"
                onClick={() => {
                  if (confirm(`Hapus bahan olahan "${processedItem.name}"?`)) {
                    onDelete(processedItem.id);
                    if (onShowToast) onShowToast(`Bahan olahan "${processedItem.name}" dihapus.`);
                    onClose();
                  }
                }}
                className="px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onOpenTransfer && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTransfer(processedItem);
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 text-[#6C47FF]" />
                <span>Transfer Stok</span>
              </button>
            )}

            {onOpenProcessMore && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenProcessMore(processedItem);
                }}
                className="px-5 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm shadow-[#6C47FF]/20"
              >
                <Plus className="w-4 h-4" />
                <span>Olah Tambahan</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

