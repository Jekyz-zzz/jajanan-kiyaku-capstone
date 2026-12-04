import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Receipt, ShoppingBag } from 'lucide-react';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import { useOutletStore } from '../../hooks/useOutletStore';
import { TransactionRecord, getStatusBadgeInfo } from '../../data/transactionStore';
import { DashboardPeriodFilter } from '../../types/dashboard';
import { computeDashboardPeriodRange } from '../keuangan/FinanceControlBar';

export interface TransactionsSummaryCardProps {
  periodFilter: DashboardPeriodFilter;
  onSelectTransaction?: (tx: TransactionRecord) => void;
}

export const TransactionsSummaryCard: React.FC<TransactionsSummaryCardProps> = ({
  periodFilter,
  onSelectTransaction,
}) => {
  const navigate = useNavigate();
  const { transactions } = useTransactionStore();
  const { isOutletMatch } = useOutletStore();

  const periodRange = useMemo(
    () => computeDashboardPeriodRange(periodFilter),
    [periodFilter]
  );

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (!isOutletMatch(t.outlet)) return false;
      const d = new Date(t.createdAt);
      return d >= periodRange.start && d <= periodRange.end;
    });
  }, [transactions, isOutletMatch, periodRange]);

  const recentTwo = filteredTransactions.slice(0, 2);

  // Dynamic calculation of best selling products within selected period & outlet
  const bestSellers = useMemo(() => {
    if (filteredTransactions.length === 0) return [];

    const productMap = new Map<string, { name: string; portions: number }>();
    let totalPortions = 0;

    filteredTransactions.forEach((tx) => {
      if (tx.status === 'lunas' || tx.status === 'selesai') {
        tx.items.forEach((it) => {
          totalPortions += it.quantity;
          const existing = productMap.get(it.productName);
          if (existing) {
            existing.portions += it.quantity;
          } else {
            productMap.set(it.productName, {
              name: it.productName,
              portions: it.quantity,
            });
          }
        });
      }
    });

    if (totalPortions === 0) return [];

    return Array.from(productMap.values())
      .sort((a, b) => b.portions - a.portions)
      .slice(0, 3)
      .map((item) => ({
        ...item,
        percentage: Number(((item.portions / totalPortions) * 100).toFixed(1)),
      }));
  }, [filteredTransactions]);

  const handleViewAllTransactions = () => {
    const params = new URLSearchParams();
    params.set('startDate', periodRange.customStartDate);
    params.set('endDate', periodRange.customEndDate);
    navigate(`/transaksi?${params.toString()}`);
  };

  const handleViewProducts = () => {
    navigate('/produk-hpp');
  };

  return (
    <div className="h-full flex flex-col justify-between font-['Plus_Jakarta_Sans']">
      {/* Top Header: Transaksi Terbaru & Lihat Semua -> Transaksi */}
      <div className="flex items-center justify-between px-2 pb-2">
        <h3 className="text-base sm:text-lg font-bold text-[#1C1635] tracking-tight">
          Transaksi Terbaru
        </h3>
        <button
          type="button"
          onClick={handleViewAllTransactions}
          className="text-xs font-semibold text-slate-500 hover:text-[#6C47FF] flex items-center gap-0.5 transition-colors cursor-pointer"
        >
          <span>Lihat Semua</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* White Surface Card */}
      <div className="flex-1 bg-white rounded-[30px] p-4 xl:p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
        {/* UPPER SECTION: Transaksi Penjualan Masuk */}
        <div>
          <span className="text-[11px] font-semibold text-slate-500 block mb-3 uppercase tracking-wider">
            Pesanan Masuk Terkini
          </span>

          {recentTwo.length === 0 ? (
            <div className="py-6 px-4 rounded-2xl bg-slate-50/70 border border-slate-100 flex flex-col items-center justify-center text-center">
              <Receipt className="w-6 h-6 text-slate-300 mb-1.5" />
              <span className="text-xs font-semibold text-slate-600">Belum ada transaksi</span>
            </div>
          ) : (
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
                    onClick={() =>
                      onSelectTransaction ? onSelectTransaction(tx) : handleViewAllTransactions()
                    }
                    className="flex items-center justify-between group cursor-pointer hover:bg-slate-50 p-1.5 rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-[#ECEAF8] text-[#6C47FF] border border-[#DECDF6] flex items-center justify-center font-bold text-xs shrink-0">
                        {initials}
                      </div>
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold text-[#1C1635] leading-tight group-hover:text-[#6C47FF] transition-colors">
                          {tx.itemsSummary.split(',')[0]} ({tx.channel})
                        </h4>
                        <p className="text-[10px] text-slate-400">
                          {tx.outlet} · {tx.status === 'lunas' ? 'Lunas' : getStatusBadgeInfo(tx.status).label}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs sm:text-sm font-bold text-[#1C1635] tabular-nums tracking-tight block">
                        Rp {tx.totalAmount.toLocaleString('id-ID')}
                      </span>
                      <span className="text-[9px] text-emerald-600 font-semibold">
                        {timeStr} WIB
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="border-t border-slate-100 my-3.5" />

        {/* LOWER SECTION: Produk Terlaris -> Produk & HPP */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Produk Terlaris
            </span>
            <button
              type="button"
              onClick={handleViewProducts}
              className="text-[11px] font-semibold text-slate-500 hover:text-[#6C47FF] flex items-center gap-0.5 transition-colors cursor-pointer"
            >
              <span>Selengkapnya</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {bestSellers.length === 0 ? (
            <div className="py-6 px-4 rounded-2xl bg-slate-50/70 border border-slate-100 flex flex-col items-center justify-center text-center">
              <ShoppingBag className="w-6 h-6 text-slate-300 mb-1.5" />
              <span className="text-xs font-semibold text-slate-600">
                Belum ada data penjualan
              </span>
            </div>
          ) : (
            <div className="space-y-3">
              {bestSellers.map((item, idx) => {
                const barColors = ['bg-[#6C47FF]', 'bg-[#7B57FF]', 'bg-[#CB98ED]'];
                const barColor = barColors[idx % barColors.length];

                return (
                  <div key={item.name} className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-semibold text-[#1C1635] block">
                        {item.name}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {item.portions} porsi terjual
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${barColor} rounded-full`}
                          style={{ width: `${Math.min(100, item.percentage)}%` }}
                        />
                      </div>
                      <div className="text-right w-10">
                        <span className="text-xs font-bold text-[#1C1635] tabular-nums block">
                          {item.percentage}%
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
