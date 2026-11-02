import React from 'react';
import { ChevronRight } from 'lucide-react';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import { TransactionRecord } from '../../data/transactionStore';

export interface TransactionsSummaryCardProps {
  onViewAllTransactions: () => void;
  onSelectTransaction?: (tx: TransactionRecord) => void;
}

export const TransactionsSummaryCard: React.FC<TransactionsSummaryCardProps> = ({
  onViewAllTransactions,
  onSelectTransaction,
}) => {
  const { transactions } = useTransactionStore();
  const recentTwo = transactions.slice(0, 2);

  return (
    <div className="h-full flex flex-col justify-between font-['Plus_Jakarta_Sans']">
      {/* Top Header: Transaksi Terbaru & Lihat Semua */}
      <div className="flex items-center justify-between px-2 pb-2">
        <h3 className="text-base sm:text-lg font-bold text-[#1C1635] tracking-tight">
          Transaksi Terbaru
        </h3>
        <button
          onClick={onViewAllTransactions}
          className="text-xs font-semibold text-slate-500 hover:text-[#3C21B7] flex items-center gap-0.5 transition-colors cursor-pointer"
        >
          <span>Lihat Semua</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Dark Indigo Container matching reference card */}
      <div className="flex-1 bg-[#1C1635] rounded-[30px] p-5 sm:p-6 text-white flex flex-col justify-between shadow-lg shadow-[#1C1635]/15">
        
        {/* UPPER SECTION: Transaksi Penjualan Masuk */}
        <div>
          <span className="text-[11px] font-semibold text-slate-400 block mb-3 uppercase tracking-wider">
            Pesanan Masuk Terkini
          </span>

          <div className="space-y-3">
            {recentTwo.map((tx, idx) => {
              const initials = tx.code.slice(0, 2);
              const timeStr = new Date(tx.createdAt).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div 
                  key={tx.id || idx}
                  onClick={() => onSelectTransaction ? onSelectTransaction(tx) : onViewAllTransactions()}
                  className="flex items-center justify-between group cursor-pointer hover:bg-white/5 p-1.5 rounded-xl transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-slate-700/70 border border-slate-600 flex items-center justify-center font-bold text-white text-xs">
                      {initials}
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-white leading-tight group-hover:text-[#CB98ED] transition-colors">
                        {tx.itemsSummary.split(',')[0]} ({tx.channel})
                      </h4>
                      <p className="text-[10px] text-slate-400">
                        {tx.outlet} · {tx.status === 'lunas' ? 'Lunas' : tx.status === 'draft' ? 'Draft' : 'Batal'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs sm:text-sm font-bold text-white tabular-nums tracking-tight block">
                      Rp {tx.totalAmount.toLocaleString('id-ID')}
                    </span>
                    <span className="text-[9px] text-emerald-400 font-medium">
                      {timeStr} WIB
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Hairline Divider */}
        <div className="border-t border-slate-800/80 my-3.5" />

        {/* LOWER SECTION: Produk Terlaris & Kontribusi Penjualan per Produk */}
        <div>
          <span className="text-[11px] font-semibold text-slate-400 block mb-3 uppercase tracking-wider">
            Kontribusi Produk Terlaris
          </span>

          <div className="space-y-3">
            {/* Category 1: Risoles Aneka Rasa */}
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-200 block">
                  Risoles Aneka Rasa
                </span>
                <span className="text-[10px] text-slate-400">
                  1.480 porsi terjual
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-[#8B63DA] rounded-full" style={{ width: '42.5%' }} />
                </div>
                <div className="text-right w-10">
                  <span className="text-xs font-bold text-white tabular-nums block">
                    42.5%
                  </span>
                </div>
              </div>
            </div>

            {/* Category 2: Dimsum Kukus & Goreng */}
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-200 block">
                  Dimsum Kukus & Goreng
                </span>
                <span className="text-[10px] text-slate-400">
                  1.120 porsi terjual
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-[#CB98ED] rounded-full" style={{ width: '31.8%' }} />
                </div>
                <div className="text-right w-10">
                  <span className="text-xs font-bold text-white tabular-nums block">
                    31.8%
                  </span>
                </div>
              </div>
            </div>

            {/* Category 3: Pastel & Cireng Crispy */}
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-200 block">
                  Pastel & Cireng Crispy
                </span>
                <span className="text-[10px] text-slate-400">
                  890 porsi terjual
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-16 h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-[#7B53CD] rounded-full" style={{ width: '25.7%' }} />
                </div>
                <div className="text-right w-10">
                  <span className="text-xs font-bold text-white tabular-nums block">
                    25.7%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
