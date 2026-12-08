import React from 'react';
import {
  X,
  History,
  TrendingUp,
  TrendingDown,
  Minus,
  PackageOpen,
} from 'lucide-react';
import { IngredientItem } from '../../data/productHppData';
import { IngredientPriceHistoryEntry } from '../../data/ingredientStore';
import { normalizeUnit } from '../../utils/unitConverter';

interface IngredientPriceHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  ingredient: IngredientItem | null;
  history: IngredientPriceHistoryEntry[];
  onRequestUpdatePrice?: (ingredient: IngredientItem) => void;
}

function formatCost(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  });
}

function formatDateTime(isoString: string): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return isoString;
  return dt.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const IngredientPriceHistoryModal: React.FC<IngredientPriceHistoryModalProps> = ({
  isOpen,
  onClose,
  ingredient,
  history,
  onRequestUpdatePrice,
}) => {
  if (!isOpen || !ingredient) return null;

  const baseUnit = normalizeUnit(ingredient.baseUnit || ingredient.unit) || ingredient.unit;
  const sortedHistory = history
    .slice()
    .sort((a, b) => new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime());

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-white w-full max-w-2xl rounded-[24px] sm:rounded-[28px] shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col overflow-hidden text-[#1C1635]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#1C1635] leading-snug tracking-tight truncate">
                Riwayat Harga Bahan Baku
              </h2>
              <p className="text-xs text-slate-500 truncate">
                <strong className="text-[#1C1635]">{ingredient.name}</strong> ·{' '}
                {ingredient.category || 'Bahan Baku'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal riwayat harga"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-[#1C1635] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 flex flex-col gap-4">

        {/* Active Price Summary */}
        <div className="rounded-2xl p-3.5 bg-[#F6F4FF] border border-[#6C47FF]/20 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <span className="text-[11px] text-slate-500 block">Harga Aktif Saat Ini</span>
            <span className="text-sm font-extrabold text-[#6C47FF] tabular-nums">
              Rp {formatCost(ingredient.unitPrice)} / {baseUnit}
            </span>
            <span className="text-[11px] text-slate-500 block tabular-nums">
              Pembelian: Rp {formatCost(ingredient.purchasePrice ?? ingredient.unitPrice)} /{' '}
              {formatCost(ingredient.purchaseQuantity ?? 1)}{' '}
              {normalizeUnit(ingredient.purchaseUnit || ingredient.unit) || baseUnit}
            </span>
          </div>

          {onRequestUpdatePrice && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestUpdatePrice(ingredient);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5B3AE0] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Perbarui Harga</span>
            </button>
          )}
        </div>

        {/* History List */}
        {sortedHistory.length > 0 ? (
          <div className="rounded-2xl border border-slate-200/80 overflow-hidden text-xs">
            <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-200/60 flex items-center justify-between text-slate-600 font-semibold">
              <span>Log Perubahan Harga ({sortedHistory.length} catatan)</span>
              <span className="text-[11px] text-slate-400">Urut terbaru</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[560px]">
                <thead className="bg-slate-50 text-slate-500 font-semibold text-[10px] uppercase border-b border-slate-200/70">
                  <tr>
                    <th className="py-2.5 px-3.5">Tanggal Perubahan</th>
                    <th className="py-2.5 px-3 text-right">Harga Pembelian</th>
                    <th className="py-2.5 px-3 text-right">Jumlah &amp; Satuan</th>
                    <th className="py-2.5 px-3 text-right">Harga / Satuan Dasar</th>
                    <th className="py-2.5 px-3.5 text-right">Perubahan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {sortedHistory.map((entry, idx) => {
                    const isLatest = idx === 0;
                    const isInitial = entry.source === 'initial' && entry.previousBaseUnitCost === undefined;
                    const isUp = entry.baseUnitNominalChange > 0;
                    const isDown = entry.baseUnitNominalChange < 0;

                    return (
                      <tr key={entry.id} className={isLatest ? 'bg-[#FAF7FD]/60' : 'hover:bg-slate-50/60'}>
                        <td className="py-2.5 px-3.5">
                          <div className="font-semibold text-slate-800 tabular-nums">
                            {formatDateTime(entry.changedAt)}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {isLatest && (
                              <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-[#ECEAF8] text-[#3C21B7]">
                                Aktif Terbaru
                              </span>
                            )}
                            {isInitial && (
                              <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-semibold bg-slate-100 text-slate-600">
                                Harga Awal
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-3 text-right font-semibold text-slate-800 tabular-nums">
                          Rp {formatCost(entry.purchasePrice)}
                        </td>

                        <td className="py-2.5 px-3 text-right text-slate-600 tabular-nums">
                          {formatCost(entry.purchaseQuantity)} {entry.purchaseUnit}
                        </td>

                        <td className="py-2.5 px-3 text-right font-bold text-[#1C1635] tabular-nums">
                          Rp {formatCost(entry.baseUnitCost)} / {entry.baseUnit}
                        </td>

                        <td className="py-2.5 px-3.5 text-right tabular-nums">
                          {isInitial ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                              <Minus className="w-3 h-3" />
                              <span>Awal</span>
                            </span>
                          ) : (
                            <div>
                              <span
                                className={`inline-flex items-center gap-1 font-bold ${
                                  isUp
                                    ? 'text-rose-600'
                                    : isDown
                                      ? 'text-emerald-600'
                                      : 'text-slate-500'
                                }`}
                              >
                                {isUp ? (
                                  <TrendingUp className="w-3 h-3" />
                                ) : isDown ? (
                                  <TrendingDown className="w-3 h-3" />
                                ) : null}
                                <span>
                                  {entry.baseUnitNominalChange > 0 ? '+' : ''}
                                  Rp {formatCost(entry.baseUnitNominalChange)}/{entry.baseUnit}
                                </span>
                              </span>
                              <div
                                className={`text-[10px] font-semibold ${
                                  isUp
                                    ? 'text-rose-500'
                                    : isDown
                                      ? 'text-emerald-600'
                                      : 'text-slate-400'
                                }`}
                              >
                                {entry.purchaseNominalChange !== 0 && (
                                  <span>
                                    ({entry.purchaseNominalChange > 0 ? '+' : ''}Rp{' '}
                                    {formatCost(entry.purchaseNominalChange)}) ·{' '}
                                  </span>
                                )}
                                {entry.percentageChange !== null
                                  ? `${entry.percentageChange > 0 ? '+' : ''}${entry.percentageChange.toLocaleString('id-ID')}%`
                                  : '-'}
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl p-8 bg-slate-50 border border-slate-200/70 text-center space-y-2">
            <PackageOpen className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">
              Belum ada catatan riwayat perubahan harga
            </p>
            <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
              Bahan baku ini menggunakan harga aktif Rp {formatCost(ingredient.unitPrice)}/{baseUnit}.
              Riwayat akan tercatat otomatis setiap kali harga diperbarui.
            </p>
          </div>
        )}

        </div>

        <div className="px-4 py-3.5 sm:px-6 sm:py-4 bg-slate-50/70 border-t border-slate-100 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
