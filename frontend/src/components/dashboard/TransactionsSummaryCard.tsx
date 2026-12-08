import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Receipt, ShoppingBag } from 'lucide-react';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import { useOutletStore } from '../../hooks/useOutletStore';
import { useProductStore } from '../../hooks/useProductStore';
import {
  TransactionRecord,
  getStatusBadgeInfo,
} from '../../data/transactionStore';
import { DashboardPeriodFilter } from '../../types/dashboard';
import { computeDashboardPeriodRange } from '../keuangan/FinanceControlBar';
import {
  computeBestSellingProducts,
  getRecentOperationalOrders,
} from '../../utils/operationalMetrics';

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
  const { products } = useProductStore();

  const periodRange = useMemo(
    () => computeDashboardPeriodRange(periodFilter),
    [periodFilter]
  );

  const productNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) {
      map.set(p.id, p.name);
    }
    return map;
  }, [products]);

  // Max 5 latest non-draft orders sorted descending by createdAt
  const recentOrders = useMemo(
    () =>
      getRecentOperationalOrders({
        transactions,
        periodRange,
        matchOutlet: isOutletMatch,
        limit: 5,
      }),
    [transactions, periodRange, isOutletMatch]
  );

  // Top 3 best selling products from completed transactions grouped by stable productId
  const bestSellers = useMemo(
    () =>
      computeBestSellingProducts({
        transactions,
        periodRange,
        matchOutlet: isOutletMatch,
        productNameById,
        limit: 3,
      }),
    [transactions, periodRange, isOutletMatch, productNameById]
  );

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
      <div className="flex-1 bg-white rounded-[26px] p-4 sm:p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
        {/* UPPER SECTION: Pesanan Masuk Terkini (max 5, non-draft, terbaru) */}
        <div>
          <span className="text-[11px] font-semibold text-slate-500 block mb-3 uppercase tracking-wider">
            Pesanan Masuk Terkini
          </span>

          {recentOrders.length === 0 ? (
            <div className="py-6 px-4 rounded-2xl bg-slate-50/70 border border-slate-100 flex flex-col items-center justify-center text-center">
              <Receipt className="w-6 h-6 text-slate-300 mb-1.5" />
              <span className="text-xs font-semibold text-slate-600">
                Belum ada pesanan masuk
              </span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentOrders.map((tx) => {
                const badge = getStatusBadgeInfo(tx.status);
                const isCancelled = tx.status === 'dibatalkan' || tx.status === 'refund';
                const initials = tx.code.slice(0, 2);
                const timeStr = new Date(tx.createdAt).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const shortStatusLabel =
                  tx.status === 'menunggu_pembayaran' ? 'Menunggu' : badge.label;

                return (
                  <div
                    key={tx.id}
                    onClick={() =>
                      onSelectTransaction ? onSelectTransaction(tx) : handleViewAllTransactions()
                    }
                    className="flex items-center justify-between gap-2 group cursor-pointer hover:bg-slate-50 p-1.5 rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[#ECEAF8] text-[#6C47FF] border border-[#DECDF6] flex items-center justify-center font-bold text-[11px] shrink-0">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-[#1C1635] leading-tight group-hover:text-[#6C47FF] transition-colors truncate">
                          {tx.itemsSummary.split(',')[0]} ({tx.channel})
                        </h4>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span
                            className={`inline-flex items-center px-1.5 py-0.2 rounded-md text-[9px] font-bold leading-4 ${badge.badgeClass}`}
                          >
                            {shortStatusLabel}
                          </span>
                          <span className="text-[10px] text-slate-400 truncate max-w-[110px]">
                            {tx.outlet}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`text-xs font-bold tabular-nums tracking-tight block ${
                          isCancelled
                            ? 'text-slate-400 line-through'
                            : 'text-[#1C1635]'
                        }`}
                      >
                        Rp {tx.totalAmount.toLocaleString('id-ID')}
                      </span>
                      <span className="text-[9px] text-slate-400 font-semibold tabular-nums">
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
            <div className="py-5 px-4 rounded-2xl bg-slate-50/70 border border-slate-100 flex flex-col items-center justify-center text-center">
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
                  <div key={item.productId} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-[#1C1635] block truncate">
                        {item.name}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {item.portions.toLocaleString('id-ID')} porsi terjual
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="w-14 h-1.5 bg-slate-100 rounded-full overflow-hidden">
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
