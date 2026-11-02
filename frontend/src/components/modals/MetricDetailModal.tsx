import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ShoppingBag, 
  Receipt, 
  ReceiptText, 
  TrendingUp, 
  Wallet, 
  ArrowUpRight, 
  ArrowDownRight,
  CheckCircle2, 
  ExternalLink,
  Plus,
  Download,
  Calendar,
  Layers,
  ChevronRight,
  CreditCard
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { Period } from '../../types/dashboard';
import { PERIOD_METRICS, PeriodMetrics } from '../../data/mockData';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import { TransactionRecord, ChannelType } from '../../data/transactionStore';
import { ReceiptDetailModal } from './ReceiptDetailModal';

export type MetricType = 'revenue' | 'orders' | 'expenses' | 'profit' | 'cash';

interface MetricDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  metricType: MetricType | null;
  selectedPeriod: Period;
  onPeriodChange: (period: Period) => void;
  onOpenPos: () => void;
  onOpenLedgerModal: () => void;
  onOpenExportModal: () => void;
}

export const MetricDetailModal: React.FC<MetricDetailModalProps> = ({
  isOpen,
  onClose,
  metricType,
  selectedPeriod,
  onPeriodChange,
  onOpenPos,
  onOpenLedgerModal,
  onOpenExportModal,
}) => {
  const navigate = useNavigate();
  const { transactions: storeTransactions } = useTransactionStore();

  const [selectedTxForReceipt, setSelectedTxForReceipt] = useState<TransactionRecord | null>(null);
  const [ordersFilter, setOrdersFilter] = useState<'Semua' | 'Terbaru' | 'Lunas'>('Semua');

  if (!metricType) return null;

  const data: PeriodMetrics = PERIOD_METRICS[selectedPeriod] || PERIOD_METRICS['1M'];

  const periods: { id: Period; label: string }[] = [
    { id: '1W', label: '7 Hari' },
    { id: '1M', label: '30 Hari' },
    { id: '3M', label: '3 Bulan' },
    { id: '6M', label: '6 Bulan' },
    { id: 'YTD', label: 'Tahun Berjalan' },
    { id: '1Y', label: '1 Tahun' },
  ];

  const getModalConfig = () => {
    switch (metricType) {
      case 'revenue':
        return {
          title: 'Detail Penjualan',
          subtitle: `Rincian omzet dan transaksi · Periode ${data.periodLabel}`,
          icon: ShoppingBag,
          iconColor: 'bg-indigo-50 text-[#3C21B7]',
        };
      case 'orders':
        return {
          title: 'Detail Transaksi',
          subtitle: `Daftar pesanan dan rincian transaksi · Periode ${data.periodLabel}`,
          icon: Receipt,
          iconColor: 'bg-purple-50 text-[#8B63DA]',
        };
      case 'expenses':
        return {
          title: 'Detail Pengeluaran',
          subtitle: `Rincian belanja bahan dan operasional · Periode ${data.periodLabel}`,
          icon: ReceiptText,
          iconColor: 'bg-amber-50 text-amber-700',
        };
      case 'profit':
        return {
          title: 'Detail Laba Usaha',
          subtitle: `Perhitungan laba kotor dan laba bersih · Periode ${data.periodLabel}`,
          icon: TrendingUp,
          iconColor: 'bg-emerald-50 text-emerald-700',
        };
      case 'cash':
        return {
          title: 'Detail Rekonsiliasi Kas',
          subtitle: `Pemeriksaan kas catatan dan fisik kasir · Periode ${data.periodLabel}`,
          icon: Wallet,
          iconColor: 'bg-purple-50 text-[#3C21B7]',
        };
      default:
        return {
          title: 'Detail Metrik',
          subtitle: 'Statistik Operasional',
          icon: Layers,
          iconColor: 'bg-slate-50 text-slate-700',
        };
    }
  };

  const config = getModalConfig();

  // Helper to open receipt for a clicked transaction
  const handleOpenTransaction = (tx: {
    id?: string;
    code: string;
    channel?: string;
    itemsSummary: string;
    amount: number;
    time?: string;
    status?: string;
    outlet?: string;
  }) => {
    const matched = storeTransactions.find((t) => t.code === tx.code || t.id === tx.id);
    if (matched) {
      setSelectedTxForReceipt(matched);
      return;
    }

    const channelMap: Record<string, ChannelType> = {
      'gofood': 'GoFood',
      'grabfood': 'GrabFood',
      'shopeefood': 'ShopeeFood',
      'katering': 'Katering',
      'takeaway': 'Takeaway',
      'dine-in': 'Dine-In',
    };
    const validChannel: ChannelType = channelMap[tx.channel?.toLowerCase() || ''] || 'Dine-In';

    // Synthesize rich TransactionRecord
    const synthetic: TransactionRecord = {
      id: tx.id || `tx-${tx.code}`,
      code: tx.code,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      channel: validChannel,
      outlet: tx.outlet || 'Gerai Tebet Central',
      customerName: 'Pelanggan Umum',
      items: [
        {
          productId: 'p-1',
          productName: tx.itemsSummary,
          category: 'Makanan',
          productKind: 'fixed',
          salesUnit: 'porsi',
          quantity: 1,
          unitPrice: tx.amount,
          unitHpp: Math.round(tx.amount * 0.4),
          subtotalPrice: tx.amount,
          subtotalHpp: Math.round(tx.amount * 0.4),
        },
      ],
      itemsSummary: tx.itemsSummary,
      subtotal: tx.amount,
      discountType: 'nominal',
      discountValue: 0,
      discountAmount: 0,
      totalAmount: tx.amount,
      totalHpp: Math.round(tx.amount * 0.4),
      grossProfit: Math.round(tx.amount * 0.6),
      grossMarginPct: 60,
      payment: {
        method: tx.channel?.toLowerCase().includes('qris')
          ? 'qris'
          : tx.channel?.toLowerCase().includes('bank')
          ? 'transfer'
          : 'tunai',
        account: tx.channel?.toLowerCase().includes('qris')
          ? 'saldo_qris'
          : tx.channel?.toLowerCase().includes('bank')
          ? 'rekening_bank'
          : 'kas_tunai',
        confirmedAt: new Date().toISOString(),
      },
      status: (tx.status?.toLowerCase() === 'batal'
        ? 'dibatalkan'
        : tx.status?.toLowerCase() === 'draft'
        ? 'draft'
        : 'lunas'),
      actor: 'Kasir Utama',
    };
    setSelectedTxForReceipt(synthetic);
  };

  // Filtered orders list
  const displayOrders = useMemo(() => {
    let list = [...data.transactions];
    if (ordersFilter === 'Lunas') {
      list = list.filter((t) => t.status?.toLowerCase() === 'lunas');
    } else if (ordersFilter === 'Terbaru') {
      // In mock data they are already ordered newest to oldest
      list = list.slice(0, 4);
    }
    return list;
  }, [data.transactions, ordersFilter]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={config.title}
      subtitle={config.subtitle}
      maxWidth="4xl"
    >
      <div className="font-['Plus_Jakarta_Sans'] space-y-4">
        {/* Top Control Bar: Period Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <span className="text-[11px] font-semibold text-slate-500 mr-1 flex items-center gap-1 shrink-0">
              <Calendar className="w-3 h-3 text-[#8B63DA]" />
              Periode:
            </span>
            {periods.map((p) => {
              const isSelected = selectedPeriod === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => onPeriodChange(p.id)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#1C1635] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 bg-slate-100/70 hover:bg-slate-100'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="text-[10.5px] text-slate-500 font-medium bg-[#FAF7FD] border border-[#DECDF6] px-2.5 py-0.5 rounded-full">
              {data.dateRange}
            </span>
          </div>
        </div>

        {/* ===================== VIEW A: TOTAL PENJUALAN ===================== */}
        {metricType === 'revenue' && (
          <div className="space-y-4">
            {/* Main KPI Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl bg-[#FAF7FD] border border-[#DECDF6]">
                <span className="text-xs text-slate-500 block font-medium">Total Penjualan Kotor</span>
                <span className="text-2xl font-bold text-[#1C1635] tabular-nums block mt-1">
                  Rp {data.revenue.toLocaleString('id-ID')}
                </span>
                <div className="flex items-center gap-1.5 text-[11px] mt-1">
                  <span className="text-emerald-600 font-semibold flex items-center">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    +{data.revenueGrowth}%
                  </span>
                  <span className="text-slate-400">vs periode lalu</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-slate-200/80">
                <span className="text-xs text-slate-500 block font-medium">Periode Sebelumnya</span>
                <span className="text-xl font-bold text-slate-700 tabular-nums block mt-1">
                  Rp {data.prevRevenue.toLocaleString('id-ID')}
                </span>
                <span className="text-[11px] text-slate-400 mt-1 block">Rentang waktu setara</span>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-slate-200/80">
                <span className="text-xs text-slate-500 block font-medium">Kontribusi Gerai Tertinggi</span>
                <span className="text-xl font-bold text-[#3C21B7] tabular-nums block mt-1">
                  {data.topOutletRevenue}
                </span>
                <span className="text-[11px] text-slate-600 mt-1 block font-medium">{data.topOutletName}</span>
              </div>
            </div>

            {/* Pemisahan Pemasukan, Pengeluaran & Biaya Admin */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 text-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
                Pemisahan Arus Dana & Biaya
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-white border border-slate-200/60">
                  <span className="text-slate-500 block">Pemasukan Penjualan</span>
                  <span className="text-base font-bold text-emerald-700 block mt-0.5">
                    Rp {data.revenue.toLocaleString('id-ID')}
                  </span>
                  <span className="text-[10px] text-slate-400">Terealisasi dari pesanan</span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200/60">
                  <span className="text-slate-500 block">Pengeluaran Usaha</span>
                  <span className="text-base font-bold text-rose-600 block mt-0.5">
                    Rp {data.expenses.toLocaleString('id-ID')}
                  </span>
                  <span className="text-[10px] text-slate-400">HPP bahan & operasional</span>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200/60">
                  <span className="text-slate-500 block">Biaya Admin QRIS</span>
                  <span className="text-base font-bold text-amber-700 block mt-0.5">
                    Rp 142.500
                  </span>
                  <span className="text-[10px] text-slate-400">Biaya transaksi pembayaran</span>
                </div>
              </div>
            </div>

            {/* Daftar Transaksi Penjualan Terkait */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Transaksi yang Membentuk Penjualan
                </h4>
                <span className="text-[11px] text-slate-400">Klik baris untuk melihat struk</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] text-slate-400 uppercase font-semibold">
                      <th className="py-2 px-2">No. Transaksi</th>
                      <th className="py-2 px-2">Kanal & Menu</th>
                      <th className="py-2 px-2">Gerai</th>
                      <th className="py-2 px-2 text-right">Nominal</th>
                      <th className="py-2 px-2 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {data.transactions.map((tx) => (
                      <tr
                        key={tx.id}
                        onClick={() => handleOpenTransaction(tx)}
                        className="hover:bg-purple-50/40 cursor-pointer transition-colors"
                      >
                        <td className="py-2 px-2 font-bold text-[#3C21B7]">{tx.code}</td>
                        <td className="py-2 px-2">
                          <div className="font-semibold text-slate-800">{tx.itemsSummary}</div>
                          <span className="text-[10px] text-slate-400">{tx.channel}</span>
                        </td>
                        <td className="py-2 px-2 text-slate-500">{tx.outlet}</td>
                        <td className="py-2 px-2 text-right font-bold text-slate-900 tabular-nums">
                          Rp {tx.amount.toLocaleString('id-ID')}
                        </td>
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenTransaction(tx);
                            }}
                            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-[#3C21B7] hover:text-white text-slate-700 text-[10.5px] font-semibold transition-colors cursor-pointer"
                          >
                            Lihat Struk
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Kontribusi Berdasarkan Kanal Penjualan */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Pemasukan per Metode & Kanal
                </h4>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {data.channels.map((ch, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-slate-800">{ch.channel}</span>
                      <span className="text-[10px] font-bold text-slate-500">{ch.percentage}%</span>
                    </div>
                    <div className="text-xs font-bold text-[#1C1635] tabular-nums">
                      Rp {ch.amount.toLocaleString('id-ID')}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {ch.orders} transaksi
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => {
                  onClose();
                  onOpenExportModal();
                }}
                className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Ekspor Laporan</span>
              </button>
              <button
                onClick={() => {
                  onClose();
                  onOpenPos();
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[#3C21B7] hover:bg-[#3119A3] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Transaksi Baru</span>
              </button>
            </div>
          </div>
        )}

        {/* ===================== VIEW B: JUMLAH TRANSAKSI ===================== */}
        {metricType === 'orders' && (
          <div className="space-y-4">
            {/* Main KPI Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-[#FAF7FD] to-[#F1E8FC] border border-[#DECDF6]">
                <span className="text-xs text-slate-600 block font-medium">Jumlah Pesanan</span>
                <span className="text-2xl font-bold text-[#1C1635] tabular-nums block mt-1">
                  {data.orders.toLocaleString('id-ID')} Transaksi
                </span>
                <div className="flex items-center gap-1.5 text-[11px] mt-1">
                  <span className="text-indigo-900 font-semibold flex items-center">
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#3C21B7]" />
                    +{data.ordersGrowth}%
                  </span>
                  <span className="text-slate-500">vs periode lalu ({data.prevOrders})</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-slate-200/80">
                <span className="text-xs text-slate-500 block font-medium">Rata-rata Nilai Belanja</span>
                <span className="text-xl font-bold text-[#3C21B7] tabular-nums block mt-1">
                  Rp {data.avgOrderValue.toLocaleString('id-ID')}
                </span>
                <span className="text-[11px] text-slate-400 mt-1 block">Rata-rata per struk</span>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-slate-200/80">
                <span className="text-xs text-slate-500 block font-medium">Jam Puncak Pesanan</span>
                <span className="text-xl font-bold text-slate-800 tabular-nums block mt-1">
                  {data.peakHour}
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block font-medium">
                  {data.peakOrders} pesanan saat jam sibuk
                </span>
              </div>
            </div>

            {/* Rincian Status Pesanan */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-emerald-900 block">Selesai & Lunas</span>
                  <span className="text-[11px] text-emerald-700">Telah dibayar & diterima</span>
                </div>
                <span className="text-base font-bold text-emerald-800 tabular-nums">
                  {data.ordersCompleted} trx
                </span>
              </div>

              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-amber-900 block">Sedang Diproses</span>
                  <span className="text-[11px] text-amber-700">Dapur / kurir antar</span>
                </div>
                <span className="text-base font-bold text-amber-800 tabular-nums">
                  {data.ordersProcessing} trx
                </span>
              </div>

              <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-rose-900 block">Dibatalkan</span>
                  <span className="text-[11px] text-rose-700">Batal atau salah input</span>
                </div>
                <span className="text-base font-bold text-rose-800 tabular-nums">
                  {data.ordersCancelled} trx
                </span>
              </div>
            </div>

            {/* Daftar Transaksi Relevan dengan Filter */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Daftar Transaksi
                </h4>
                <div className="flex items-center gap-1">
                  {(['Semua', 'Terbaru', 'Lunas'] as const).map((filterOption) => (
                    <button
                      key={filterOption}
                      type="button"
                      onClick={() => setOrdersFilter(filterOption)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        ordersFilter === filterOption
                          ? 'bg-[#3C21B7] text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {filterOption}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] text-slate-400 uppercase font-semibold">
                      <th className="py-2 px-2">No. Transaksi</th>
                      <th className="py-2 px-2">Kanal & Menu</th>
                      <th className="py-2 px-2">Gerai</th>
                      <th className="py-2 px-2 text-right">Nilai Belanja</th>
                      <th className="py-2 px-2 text-center">Status</th>
                      <th className="py-2 px-2 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {displayOrders.map((tx) => (
                      <tr
                        key={tx.id}
                        onClick={() => handleOpenTransaction(tx)}
                        className="hover:bg-purple-50/40 cursor-pointer transition-colors"
                      >
                        <td className="py-2 px-2 font-bold text-[#3C21B7]">{tx.code}</td>
                        <td className="py-2 px-2">
                          <div className="font-semibold text-slate-800">{tx.itemsSummary}</div>
                          <span className="text-[10px] text-slate-400">{tx.channel}</span>
                        </td>
                        <td className="py-2 px-2 text-slate-500">{tx.outlet}</td>
                        <td className="py-2 px-2 text-right font-bold text-slate-900 tabular-nums">
                          Rp {tx.amount.toLocaleString('id-ID')}
                        </td>
                        <td className="py-2 px-2 text-center">
                          <span className="text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full text-[10px]">
                            {tx.status}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenTransaction(tx);
                            }}
                            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-[#3C21B7] hover:text-white text-slate-700 text-[10.5px] font-semibold transition-colors cursor-pointer"
                          >
                            Lihat Struk
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => {
                  onClose();
                  onOpenPos();
                }}
                className="px-4 py-2 rounded-xl bg-[#3C21B7] hover:bg-[#3119A3] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Transaksi Baru</span>
              </button>
            </div>
          </div>
        )}

        {/* ===================== VIEW C: TOTAL PENGELUARAN ===================== */}
        {metricType === 'expenses' && (
          <div className="space-y-4">
            {/* Main KPI Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl bg-white border border-slate-200/80">
                <span className="text-xs text-slate-500 block font-medium">Total Realisasi Belanja</span>
                <span className="text-2xl font-bold text-[#1C1635] tabular-nums block mt-1">
                  Rp {data.expenses.toLocaleString('id-ID')}
                </span>
                <div className="flex items-center gap-1.5 text-[11px] mt-1 text-emerald-600 font-semibold">
                  <ArrowDownRight className="w-3.5 h-3.5" />
                  <span>{data.budgetVariancePercent}% vs Anggaran</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-slate-200/80">
                <span className="text-xs text-slate-500 block font-medium">Plafon Anggaran</span>
                <span className="text-xl font-bold text-slate-700 tabular-nums block mt-1">
                  Rp {data.budget.toLocaleString('id-ID')}
                </span>
                <span className="text-[11px] text-slate-400 mt-1 block">Batas pagu biaya periode</span>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200">
                <span className="text-xs text-emerald-900 block font-medium">Status Pengeluaran</span>
                <span className="text-xl font-bold text-emerald-800 block mt-1">Terkendali</span>
                <span className="text-[11px] text-emerald-700 mt-1 block">Di bawah pagu anggaran</span>
              </div>
            </div>

            {/* Kategori Pengeluaran: HPP vs Kemasan vs Operasional */}
            <div className="p-4 rounded-2xl bg-[#1C1635] text-white space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Kategori Pengeluaran Usaha
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Pemisahan antara Biaya Pokok (HPP) dan Beban Operasional Dapur
                  </p>
                </div>
                <span className="text-[10px] bg-white/10 px-2.5 py-1 rounded-full text-white">
                  3 Kategori
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-xs text-slate-400 block font-medium">1. Bahan Baku Pokok (HPP)</span>
                  <span className="text-lg font-bold text-[#CB98ED] tabular-nums block mt-0.5">
                    Rp {data.hppAmount.toLocaleString('id-ID')}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Porsi: <strong className="text-white">{data.hppPercent}%</strong> (Daging, Tepung, Telur, Minyak)
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-xs text-slate-400 block font-medium">2. Kemasan Makanan</span>
                  <span className="text-lg font-bold text-[#CB98ED] tabular-nums block mt-0.5">
                    Rp {data.packagingAmount.toLocaleString('id-ID')}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Porsi: <strong className="text-white">{data.packagingPercent}%</strong> (Box, Segel, Kantong)
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <span className="text-xs text-slate-400 block font-medium">3. Utilitas & Operasional</span>
                  <span className="text-lg font-bold text-[#CB98ED] tabular-nums block mt-0.5">
                    Rp {data.operationalAmount.toLocaleString('id-ID')}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Porsi: <strong className="text-white">{data.operationalPercent}%</strong> (Gas Elpiji, Listrik, Air)
                  </span>
                </div>
              </div>
            </div>

            {/* Tabel Catatan Pengeluaran */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Daftar Pengeluaran
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] text-slate-400 uppercase font-semibold">
                      <th className="py-2 px-2">Tanggal</th>
                      <th className="py-2 px-2">Kategori</th>
                      <th className="py-2 px-2">Keterangan Belanja</th>
                      <th className="py-2 px-2">Petugas</th>
                      <th className="py-2 px-2">Gerai</th>
                      <th className="py-2 px-2 text-right">Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {data.expenseRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50/80">
                        <td className="py-2 px-2 font-medium text-slate-600">{rec.date}</td>
                        <td className="py-2 px-2">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                              rec.category === 'Bahan Baku'
                                ? 'bg-purple-50 text-[#3C21B7]'
                                : rec.category === 'Kemasan'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {rec.category}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-slate-800 font-medium">{rec.title}</td>
                        <td className="py-2 px-2 text-slate-500">{rec.pic}</td>
                        <td className="py-2 px-2 text-slate-500">{rec.outlet}</td>
                        <td className="py-2 px-2 text-right font-bold text-[#1C1635] tabular-nums">
                          Rp {rec.amount.toLocaleString('id-ID')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => {
                  onClose();
                  navigate('/produk-hpp?tab=bahan_baku');
                }}
                className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Inventaris Bahan</span>
              </button>
            </div>
          </div>
        )}

        {/* ===================== VIEW D: LABA KOTOR ===================== */}
        {metricType === 'profit' && (
          <div className="space-y-4">
            {/* Rincian Perhitungan Laba 5 Baris Konsisten */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-[#8B63DA] via-[#7B53CD] to-[#5930BD] text-white space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-white/90">
                  Rincian Perhitungan Laba Usaha
                </span>
                <span className="text-[11px] font-bold bg-white/20 px-2.5 py-0.5 rounded-full text-white">
                  Margin Kotor {data.grossMarginPercent}%
                </span>
              </div>

              {/* Tabel Perhitungan 5 Komponen Sesuai Ketentuan */}
              <div className="bg-black/20 rounded-xl p-3.5 backdrop-blur-xs space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-white/80">1. Pendapatan setelah Diskon:</span>
                  <span className="font-bold text-white text-sm tabular-nums">
                    Rp {data.revenue.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex items-center justify-between text-white/90">
                  <span className="text-white/80">2. HPP (Bahan Pokok & Kemasan):</span>
                  <span className="font-bold text-rose-200 text-sm tabular-nums">
                    - Rp {data.hppAmount.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-white/20 font-bold">
                  <span className="text-[#CB98ED]">3. Laba Kotor:</span>
                  <span className="text-[#CB98ED] text-base tabular-nums">
                    = Rp {data.grossProfit.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex items-center justify-between text-white/90">
                  <span className="text-white/80">4. Pengeluaran Usaha di Luar HPP (Operasional):</span>
                  <span className="font-bold text-rose-200 text-sm tabular-nums">
                    - Rp {(data.packagingAmount + data.operationalAmount).toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-white/20 font-bold">
                  <span className="text-emerald-300">5. Laba Setelah Pengeluaran (Laba Bersih):</span>
                  <span className="text-emerald-300 text-base tabular-nums">
                    = Rp {data.netProfit.toLocaleString('id-ID')} ({data.netMarginPercent}%)
                  </span>
                </div>
              </div>
            </div>

            {/* Rincian Margin per Menu Camilan Kiyaku */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Margin Laba per Menu Camilan
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50">
                  <div>
                    <span className="font-bold text-slate-800 block">Risoles Smoked Beef & Ragout</span>
                    <span className="text-[11px] text-slate-500">HPP Rp 3.200 · Harga Jual Rp 9.500</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-emerald-700 block">Margin 66.3%</span>
                    <span className="text-[10px] text-slate-400">Target Sehat</span>
                  </div>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50">
                  <div>
                    <span className="font-bold text-slate-800 block">Cireng Crispy Bumbu Rujak Pedas</span>
                    <span className="text-[11px] text-slate-500">HPP Rp 4.200 · Harga Jual Rp 12.000</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-emerald-700 block">Margin 65.0%</span>
                    <span className="text-[10px] text-slate-400">Target Sehat</span>
                  </div>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50">
                  <div>
                    <span className="font-bold text-slate-800 block">Dimsum Ayam Udang Siomay (4 pcs)</span>
                    <span className="text-[11px] text-slate-500">HPP Rp 5.800 · Harga Jual Rp 16.000</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-emerald-700 block">Margin 63.8%</span>
                    <span className="text-[10px] text-slate-400">Target Sehat</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => {
                  onClose();
                  navigate('/produk-hpp?tab=kalkulator');
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[#3C21B7] hover:bg-[#3119A3] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Kalkulator HPP Produk</span>
              </button>
            </div>
          </div>
        )}

        {/* ===================== VIEW E: REKONSILIASI KAS ===================== */}
        {metricType === 'cash' && (
          <div className="space-y-4">
            {/* Pengecekan Kas Menurut Catatan vs Fisik Laci */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl bg-white border border-slate-200/80">
                <span className="text-xs text-slate-500 block font-medium">Kas Catatan Sistem</span>
                <span className="text-xl font-bold text-[#1C1635] tabular-nums block mt-1">
                  Rp {data.cashRecord.toLocaleString('id-ID')}
                </span>
                <span className="text-[11px] text-slate-400 mt-1 block">Saldo pembukuan</span>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-slate-200/80">
                <span className="text-xs text-slate-500 block font-medium">Kas Fisik Laci & Bank</span>
                <span className="text-xl font-bold text-slate-800 tabular-nums block mt-1">
                  Rp {data.cashActual.toLocaleString('id-ID')}
                </span>
                <span className="text-[11px] text-slate-400 mt-1 block">Hasil hitung fisik</span>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                <span className="text-xs text-emerald-900 block font-medium">Selisih Kas</span>
                <span className="text-xl font-bold text-emerald-800 tabular-nums block mt-1">
                  Rp {data.cashVariance.toLocaleString('id-ID')} (Sesuai)
                </span>
                <span className="text-[11px] text-emerald-700 mt-1 block font-medium">
                  Status Klop
                </span>
              </div>
            </div>

            {/* Ringkasan Kas per Cabang */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Kas Fisik per Gerai
              </h4>
              <div className="space-y-2 text-xs">
                {[
                  { name: 'Gerai Tebet Central (Pusat)', record: 18500000, actual: 18500000, status: 'Klop' },
                  { name: 'Gerai Senopati Express', record: 11200000, actual: 11200000, status: 'Klop' },
                  { name: 'Gerai Bintaro Sektor 9', record: 6800000, actual: 6800000, status: 'Klop' },
                  { name: 'Gerai Kelapa Gading Boulevard', record: 5200000, actual: 5200000, status: 'Klop' },
                  { name: 'Gerai Margonda Hub (Depok)', record: 3500000, actual: 3500000, status: 'Klop' },
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50">
                    <div>
                      <span className="font-semibold text-slate-800 block">{item.name}</span>
                      <span className="text-[11px] text-slate-500">Buku: Rp {item.record.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-[#1C1635] tabular-nums block">
                        Rp {item.actual.toLocaleString('id-ID')}
                      </span>
                      <span className="text-[10px] text-emerald-600 font-semibold">{item.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Nested Receipt Modal if clicked */}
      <ReceiptDetailModal
        transaction={selectedTxForReceipt}
        isOpen={!!selectedTxForReceipt}
        onClose={() => setSelectedTxForReceipt(null)}
      />
    </Modal>
  );
};
