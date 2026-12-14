import React, { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Receipt,
  Plus,
  Search,
  RotateCcw,
  Send,
  Calendar,
  Store,
  Globe,
  ShoppingBag,
  ArrowUpRight,
  ArrowDownRight,
  ChevronRight,
  X,
} from "lucide-react";
import { useTransactionStore } from "../hooks/useTransactionStore";
import { useOutletStore } from "../hooks/useOutletStore";
import { useAuthStore } from "../hooks/useAuthStore";
import { transactionStore } from "../data/transactionStore";
import { productStore } from "../data/productStore";
import { outletStore } from "../data/outletStore";
import { CashSessionAndCorrectionsPanel } from "../components/transaksi/CashSessionAndCorrectionsPanel";
import {
  TransactionRecord,
  TransactionItem,
  isCompletedTransaction,
  getStatusBadgeInfo,
  getChannelCategory,
} from "../data/transactionStore";
import { ReceiptDetailModal } from "../components/modals/ReceiptDetailModal";
import { CustomDropdown } from "../components/common/CustomDropdown";
import { toLocalDateString } from "../components/keuangan/FinanceControlBar";
import { useToast } from "../contexts/ToastContext";

interface TransaksiPageProps {
  onOpenNewTransaction: () => void;
  onOpenDraft?: (draft: TransactionRecord) => void;
}

type DateFilterOption = "hari_ini" | "kemarin" | "7_hari" | "semua" | "custom" | "range";

export const TransaksiPage: React.FC<TransaksiPageProps> = ({
  onOpenNewTransaction,
  onOpenDraft,
}) => {
  const { transactions, normalizePhoneNumber } = useTransactionStore();
  const { isAdminPusat } = useAuthStore();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  useEffect(() => {
    void transactionStore.syncFromBackend(isAdminPusat).catch(() => {});
    void outletStore.syncFromBackend().catch(() => {});
    void productStore.syncFromBackend(isAdminPusat).catch(() => {});
  }, [isAdminPusat]);

  // Helper date strings (local Indonesian timezone)
  const todayStr = useMemo(() => toLocalDateString(new Date()), []);
  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toLocalDateString(d);
  }, []);

  // 1. Date Filter (Default: Hari Ini)
  const [dateFilter, setDateFilter] = useState<DateFilterOption>("hari_ini");
  const [customDate, setCustomDate] = useState<string>(todayStr);
  const [customStartDate, setCustomStartDate] = useState<string>(todayStr);
  const [customEndDate, setCustomEndDate] = useState<string>(todayStr);

  // Sync initial filter if navigated from Dashboard with startDate & endDate
  useEffect(() => {
    const paramStart = searchParams.get("startDate");
    const paramEnd = searchParams.get("endDate");
    if (!paramStart && !paramEnd) return;

    const effStart = paramStart || paramEnd || todayStr;
    const effEnd = paramEnd || paramStart || todayStr;
    const [normStart, normEnd] =
      effStart <= effEnd ? [effStart, effEnd] : [effEnd, effStart];

    if (normStart === todayStr && normEnd === todayStr) {
      setDateFilter("hari_ini");
    } else if (normStart === yesterdayStr && normEnd === yesterdayStr) {
      setDateFilter("kemarin");
    } else if (normStart === normEnd) {
      setDateFilter("custom");
      setCustomDate(normStart);
    } else {
      setDateFilter("range");
      setCustomStartDate(normStart);
      setCustomEndDate(normEnd);
    }
  }, [searchParams, todayStr, yesterdayStr]);

  const {
    activeOutletId,
    isOutletMatch,
  } = useOutletStore();

  // 2. Search & Table Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [channelFilter, setChannelFilter] = useState<string>("Semua");
  const [statusFilter, setStatusFilter] = useState<string>("Semua");

  // 3. Modal State for viewing receipt/details
  const [selectedTxForReceipt, setSelectedTxForReceipt] =
    useState<TransactionRecord | null>(null);

  // Filter transactions by global active outlet & selected Date Filter
  const dateFilteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (activeOutletId !== "all" && !isOutletMatch(t.outlet)) return false;
      const txDateStr = toLocalDateString(new Date(t.createdAt));
      if (dateFilter === "hari_ini") {
        return txDateStr === todayStr;
      }
      if (dateFilter === "kemarin") {
        return txDateStr === yesterdayStr;
      }
      if (dateFilter === "7_hari") {
        const start7 = new Date();
        start7.setDate(start7.getDate() - 6);
        const start7Str = toLocalDateString(start7);
        return txDateStr >= start7Str && txDateStr <= todayStr;
      }
      if (dateFilter === "custom") {
        return txDateStr === customDate;
      }
      if (dateFilter === "range") {
        const [s, e] =
          customStartDate <= customEndDate
            ? [customStartDate, customEndDate]
            : [customEndDate, customStartDate];
        return txDateStr >= s && txDateStr <= e;
      }
      return true; // 'semua'
    });
  }, [transactions, dateFilter, todayStr, yesterdayStr, customDate, customStartDate, customEndDate, activeOutletId, isOutletMatch]);

  // Yesterday completed transactions for Day-Over-Day comparison
  const yesterdayTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (activeOutletId !== "all" && !isOutletMatch(t.outlet)) return false;
      const txDateStr = toLocalDateString(new Date(t.createdAt));
      return txDateStr === yesterdayStr && isCompletedTransaction(t.status);
    });
  }, [transactions, yesterdayStr, activeOutletId, isOutletMatch]);

  const yesterdaySalesTotal = useMemo(() => {
    return yesterdayTransactions.reduce((sum, t) => sum + t.totalAmount, 0);
  }, [yesterdayTransactions]);

  // ============================================================================
  // SUMMARY METRICS COMPUTATION (CLEAN & CONCISE)
  // ============================================================================
  const summaryMetrics = useMemo(() => {
    const all = dateFilteredTransactions;
    const completed = all.filter((t) => isCompletedTransaction(t.status));

    // 1. Total Penjualan
    const totalSales = completed.reduce((sum, t) => sum + t.totalAmount, 0);
    const completedCount = completed.length;

    // Perubahan vs kemarin
    let growthVsYesterday: number | null = null;
    if (dateFilter === "hari_ini" && yesterdaySalesTotal > 0) {
      growthVsYesterday = Number(
        (
          ((totalSales - yesterdaySalesTotal) / yesterdaySalesTotal) *
          100
        ).toFixed(1),
      );
    }

    // 2. Offline Store
    const offlineAll = all.filter(
      (t) =>
        (t.channelCategory || getChannelCategory(t.channel)) ===
        "Offline Store",
    );
    const offlineCompleted = offlineAll.filter((t) =>
      isCompletedTransaction(t.status),
    );
    const offlineSales = offlineCompleted.reduce(
      (sum, t) => sum + t.totalAmount,
      0,
    );
    const offlineOrders = offlineCompleted.length;

    // 3. Online Store
    const onlineAll = all.filter(
      (t) =>
        (t.channelCategory || getChannelCategory(t.channel)) === "Online Store",
    );
    const onlineCompleted = onlineAll.filter((t) =>
      isCompletedTransaction(t.status),
    );
    const onlineSales = onlineCompleted.reduce(
      (sum, t) => sum + t.totalAmount,
      0,
    );
    const onlineOrders = onlineCompleted.length;

    // 4. Total Pesanan
    const totalOrders = all.length;
    const finishedOrders = completedCount;
    const pendingOrders = all.filter(
      (t) => t.status === "menunggu_pembayaran" || t.status === "diproses",
    ).length;

    // Distribusi Kanal (Persentase)
    const totalChannelSales = offlineSales + onlineSales;
    const offlinePct =
      totalChannelSales > 0
        ? Math.round((offlineSales / totalChannelSales) * 100)
        : 50;
    const onlinePct = totalChannelSales > 0 ? 100 - offlinePct : 50;

    return {
      totalSales,
      completedCount,
      growthVsYesterday,
      offline: {
        sales: offlineSales,
        orders: offlineOrders,
        pct: offlinePct,
      },
      online: {
        sales: onlineSales,
        orders: onlineOrders,
        pct: onlinePct,
      },
      orders: {
        total: totalOrders,
        finished: finishedOrders,
        pending: pendingOrders,
      },
    };
  }, [dateFilteredTransactions, dateFilter, yesterdaySalesTotal]);

  // ============================================================================
  // FILTERED TRANSACTIONS FOR TABLE
  // ============================================================================
  const filteredTableTransactions = useMemo(() => {
    return dateFilteredTransactions.filter((t) => {
      // Channel Filter
      if (channelFilter !== "Semua") {
        const cat = t.channelCategory || getChannelCategory(t.channel);
        if (cat !== channelFilter) return false;
      }

      // Status Filter
      if (statusFilter !== "Semua") {
        if (statusFilter === "Selesai" && !isCompletedTransaction(t.status))
          return false;
        if (statusFilter === "Diproses" && t.status !== "diproses")
          return false;
        if (
          statusFilter === "Menunggu Pembayaran" &&
          t.status !== "menunggu_pembayaran"
        )
          return false;
        if (
          statusFilter === "Dibatalkan" &&
          t.status !== "dibatalkan" &&
          t.status !== "refund"
        )
          return false;
        if (statusFilter === "Draft" && t.status !== "draft") return false;
      }

      // Outlet Filter (Multi-Gerai Global Active Outlet)
      if (activeOutletId !== "all") {
        if (!isOutletMatch(t.outlet)) return false;
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchCode = t.code.toLowerCase().includes(q);
        const matchCust = t.customerName?.toLowerCase().includes(q) || false;
        const matchPhone = t.customerPhone?.includes(q) || false;
        const matchItems = t.itemsSummary.toLowerCase().includes(q);
        const matchSource = t.orderSource?.toLowerCase().includes(q) || false;
        return (
          matchCode || matchCust || matchPhone || matchItems || matchSource
        );
      }

      return true;
    });
  }, [
    dateFilteredTransactions,
    channelFilter,
    statusFilter,
    activeOutletId,
    searchQuery,
    isOutletMatch,
  ]);

  // Format concise product summary for table
  const formatTableProductSummary = (items: TransactionItem[]) => {
    if (!items || items.length === 0) return "-";
    if (items.length === 1) {
      return `${items[0].quantity}x ${items[0].productName}`;
    }
    const first = `${items[0].quantity}x ${items[0].productName}`;
    const extra = items.length - 1;
    return `${first} +${extra} menu`;
  };

  // WhatsApp receipt generator link
  const getWhatsAppReceiptUrl = (tx: TransactionRecord) => {
    if (!tx.customerPhone) return "#";
    const normalized = normalizePhoneNumber(tx.customerPhone);
    const dateStr = new Date(tx.createdAt).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const channelCat = tx.channelCategory || getChannelCategory(tx.channel);

    let msg = `*STRUK PEMBELIAN JAJANAN KIYAKU*\n`;
    msg += `No. Transaksi : ${tx.code}\n`;
    msg += `Waktu          : ${dateStr} WIB\n`;
    msg += `Outlet         : ${tx.outlet}\n`;
    msg += `Kanal          : ${channelCat}${tx.orderSource ? ` (${tx.orderSource})` : ""}\n`;
    if (tx.customerName) msg += `Pelanggan      : ${tx.customerName}\n`;
    msg += `--------------------------------\n`;

    tx.items.forEach((it, idx) => {
      msg += `${idx + 1}. ${it.productName} (${it.quantity}x)\n`;
      if (it.toppings && it.toppings.length > 0) {
        it.toppings.forEach((top) => {
          msg += `   + ${top.name} (${top.quantity}x @ Rp ${top.sellingPrice.toLocaleString("id-ID")})\n`;
        });
      }
      msg += `   Subtotal: Rp ${it.subtotalPrice.toLocaleString("id-ID")}\n`;
      if (it.itemNotes) msg += `   Catatan: ${it.itemNotes}\n`;
    });

    const txExtraFee = tx.extraFee ?? tx.shippingInfo?.extraFee ?? 0;

    msg += `--------------------------------\n`;
    msg += `Subtotal       : Rp ${tx.subtotal.toLocaleString("id-ID")}\n`;
    if (tx.discountAmount > 0) {
      msg += `Diskon (${tx.discountReason || "Promo"}): -Rp ${tx.discountAmount.toLocaleString("id-ID")}\n`;
    }
    if (txExtraFee > 0) {
      msg += `Biaya Tambahan : +Rp ${txExtraFee.toLocaleString("id-ID")}\n`;
    }
    msg += `*TOTAL BAYAR   : Rp ${tx.totalAmount.toLocaleString("id-ID")}*\n`;
    const paymentLabel = tx.payment?.method?.toUpperCase()
      ? tx.payment.method.toUpperCase()
      : isCompletedTransaction(tx.status) && tx.totalAmount === 0
      ? "DISKON 100% (RP 0 / LUNAS)"
      : "LUNAS";
    msg += `Metode Pembayaran: ${paymentLabel}\n`;
    msg += `--------------------------------\n`;
    msg += `Terima kasih telah jajan di Jajanan Kiyaku!\nKunjungi kami kembali ya!`;

    return `https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`;
  };

  // Card filter interaction handlers
  const handleCardClickOffline = () => {
    setChannelFilter((prev) =>
      prev === "Offline Store" ? "Semua" : "Offline Store",
    );
  };

  const handleCardClickOnline = () => {
    setChannelFilter((prev) =>
      prev === "Online Store" ? "Semua" : "Online Store",
    );
  };

  const handleCardClickTotalOrders = () => {
    setChannelFilter("Semua");
    setStatusFilter("Semua");
  };

  const handleCardClickTotalSales = () => {
    setStatusFilter((prev) => (prev === "Selesai" ? "Semua" : "Selesai"));
  };

  const hasActiveFilter =
    channelFilter !== "Semua" ||
    statusFilter !== "Semua" ||
    searchQuery.trim() !== "";

  return (
    <div className="w-full flex flex-col gap-4 font-jakarta pb-12 animate-in fade-in duration-150">
      {/* =========================================================================
          1. HEADER HALAMAN: CLEAN & KONSISTEN
      ========================================================================= */}
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 pb-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1635]">
            Transaksi
          </h1>
        </div>

        <button
          type="button"
          onClick={onOpenNewTransaction}
          className="hidden sm:flex items-center justify-center gap-2 px-4 py-2 sm:py-2.5 rounded-2xl bg-[#6C47FF] hover:bg-[#5B3AE0] active:scale-98 text-white text-xs sm:text-sm font-semibold shadow-xs hover:shadow-sm transition-all cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          <span>Transaksi Baru</span>
        </button>
      </div>

      <CashSessionAndCorrectionsPanel
        outletId={activeOutletId}
        onSessionChanged={() => {
          void transactionStore.syncFromBackend(isAdminPusat).catch(() => {});
        }}
      />

      {/* =========================================================================
          2. SUMMARY CARDS (MINIMAL, CLEAN, INFORMATIF)
      ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* 1. Total Penjualan */}
        <div
          onClick={handleCardClickTotalSales}
          className={`p-4 rounded-2xl bg-white border shadow-xs transition-all cursor-pointer ${
            statusFilter === "Selesai"
              ? "border-[#6C47FF] ring-1 ring-[#6C47FF]/20 bg-purple-50/20"
              : "border-slate-100 hover:border-slate-200"
          }`}
          title="Klik untuk memfilter transaksi selesai"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span className="font-semibold text-slate-600">
              Total Penjualan
            </span>
            {summaryMetrics.growthVsYesterday !== null && (
              <span
                className={`flex items-center gap-0.5 text-[11px] font-bold ${
                  summaryMetrics.growthVsYesterday >= 0
                    ? "text-emerald-600"
                    : "text-rose-600"
                }`}
              >
                {summaryMetrics.growthVsYesterday >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                {summaryMetrics.growthVsYesterday >= 0
                  ? `+${summaryMetrics.growthVsYesterday}%`
                  : `${summaryMetrics.growthVsYesterday}%`}
              </span>
            )}
          </div>

          <div className="text-lg sm:text-xl xl:text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums truncate">
            Rp {summaryMetrics.totalSales.toLocaleString("id-ID")}
          </div>

          <p className="text-xs text-slate-500 mt-1">
            {summaryMetrics.completedCount} transaksi
          </p>
        </div>

        {/* 2. Offline Store */}
        <div
          onClick={handleCardClickOffline}
          className={`p-4 rounded-2xl bg-white border shadow-xs transition-all cursor-pointer ${
            channelFilter === "Offline Store"
              ? "border-[#6C47FF] ring-1 ring-[#6C47FF]/20 bg-purple-50/20"
              : "border-slate-100 hover:border-slate-200"
          }`}
          title="Klik untuk memfilter pesanan Penjualan Langsung"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span className="font-semibold text-slate-600 flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5 text-[#6C47FF]" />
              Penjualan Langsung
            </span>
            <span className="text-[11px] font-medium text-slate-400 tabular-nums">
              {summaryMetrics.offline.pct}%
            </span>
          </div>

          <div className="text-lg sm:text-xl xl:text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums truncate">
            Rp {summaryMetrics.offline.sales.toLocaleString("id-ID")}
          </div>

          <p className="text-xs text-slate-500 mt-1">
            {summaryMetrics.offline.orders} transaksi
          </p>
        </div>

        {/* 3. Online Store */}
        <div
          onClick={handleCardClickOnline}
          className={`p-4 rounded-2xl bg-white border shadow-xs transition-all cursor-pointer ${
            channelFilter === "Online Store"
              ? "border-emerald-600 ring-1 ring-emerald-600/20 bg-emerald-50/20"
              : "border-slate-100 hover:border-slate-200"
          }`}
          title="Klik untuk memfilter pesanan Pesanan Online"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span className="font-semibold text-slate-600 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-emerald-600" />
              Pesanan Online
            </span>
            <span className="text-[11px] font-medium text-slate-400 tabular-nums">
              {summaryMetrics.online.pct}%
            </span>
          </div>

          <div className="text-lg sm:text-xl xl:text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums truncate">
            Rp {summaryMetrics.online.sales.toLocaleString("id-ID")}
          </div>

          <p className="text-xs text-slate-500 mt-1">
            {summaryMetrics.online.orders} transaksi
          </p>
        </div>

        {/* 4. Total Pesanan */}
        <div
          onClick={handleCardClickTotalOrders}
          className="p-4 rounded-2xl bg-white border border-slate-100 shadow-xs hover:border-slate-200 transition-all cursor-pointer"
          title="Klik untuk menampilkan seluruh pesanan"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span className="font-semibold text-slate-600 flex items-center gap-1.5">
              <ShoppingBag className="w-3.5 h-3.5 text-slate-600" />
              Total Pesanan
            </span>
          </div>

          <div className="text-lg sm:text-xl xl:text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums">
            {summaryMetrics.orders.total} pesanan
          </div>

          <p className="text-xs text-slate-500 mt-1">
            {summaryMetrics.orders.finished} selesai ·{" "}
            {summaryMetrics.orders.pending} diproses
          </p>
        </div>
      </div>

      {/* =========================================================================
          3. FILTER & TABEL TRANSAKSI
      ========================================================================= */}
      <div className="space-y-2">
        <h2 className="text-base sm:text-lg font-bold text-[#1C1635] px-1">
          Riwayat Transaksi
        </h2>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
          {/* Unified Filter Bar */}
          <div className="p-3.5 sm:p-4 border-b border-slate-100 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-2.5 text-xs">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari transaksi, pelanggan, atau menu..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200/80 rounded-xl text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#6C47FF]"
              />
            </div>

            {/* Grouped Select Controls */}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:flex xl:items-center gap-2">
              {/* Filter Tanggal */}
              <div className="flex flex-wrap items-center gap-1 col-span-2 sm:col-span-1">
                <CustomDropdown
                  value={dateFilter}
                  onChange={(val) => setDateFilter(val as DateFilterOption)}
                  options={[
                    { value: "hari_ini", label: "Hari Ini" },
                    { value: "kemarin", label: "Kemarin" },
                    { value: "7_hari", label: "7 Hari Terakhir" },
                    { value: "semua", label: "Semua Tanggal" },
                    { value: "custom", label: "Pilih Tanggal..." },
                    { value: "range", label: "Rentang Tanggal" },
                  ]}
                  compact
                  icon={<Calendar className="w-3.5 h-3.5 text-slate-400" />}
                  className="w-full xl:w-36"
                />

                {dateFilter === "custom" && (
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="bg-white border border-slate-200 rounded-xl px-2 py-1 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#6C47FF] ml-1 shrink-0"
                  />
                )}

                {dateFilter === "range" && (
                  <div className="flex items-center gap-1 ml-1 shrink-0">
                    <input
                      type="date"
                      aria-label="Tanggal mulai"
                      value={customStartDate}
                      max={customEndDate || undefined}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="bg-white border border-slate-200 rounded-xl px-2 py-1 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#6C47FF]"
                    />
                    <span className="text-slate-400">–</span>
                    <input
                      type="date"
                      aria-label="Tanggal akhir"
                      value={customEndDate}
                      min={customStartDate || undefined}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="bg-white border border-slate-200 rounded-xl px-2 py-1 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#6C47FF]"
                    />
                  </div>
                )}
              </div>

              {/* Filter Kanal */}
              <CustomDropdown
                value={channelFilter}
                onChange={setChannelFilter}
                options={[
                  { value: "Semua", label: "Semua Kanal" },
                  { value: "Offline Store", label: "Penjualan Langsung" },
                  { value: "Online Store", label: "Pesanan Online" },
                ]}
                compact
                className="w-full xl:w-36"
              />

              {/* Filter Status */}
              <CustomDropdown
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: "Semua", label: "Semua Status" },
                  { value: "Selesai", label: "Selesai" },
                  { value: "Diproses", label: "Diproses" },
                  { value: "Menunggu Pembayaran", label: "Menunggu" },
                  { value: "Dibatalkan", label: "Dibatalkan" },
                  { value: "Draft", label: "Draft" },
                ]}
                compact
                className="w-full xl:w-32"
              />

              {/* Reset Filter Button if active */}
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setChannelFilter("Semua");
                    setStatusFilter("Semua");
                    setSearchQuery("");
                  }}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors justify-self-start"
                  title="Reset filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Desktop & Tablet Transactions Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="bg-slate-50/60 text-slate-400 font-semibold text-[11px] uppercase border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4">No. Transaksi</th>
                  <th className="py-3 px-3">Pelanggan</th>
                  <th className="py-3 px-3">Kanal</th>
                  <th className="py-3 px-4">Produk</th>
                  <th className="py-3 px-3 text-right">Total</th>
                  <th className="py-3 px-3 text-center">Pembayaran</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTableTransactions.length > 0 ? (
                  filteredTableTransactions.map((tx) => {
                    const channelCat =
                      tx.channelCategory || getChannelCategory(tx.channel);
                    const statusInfo = getStatusBadgeInfo(tx.status);
                    const isDraft = tx.status === "draft";

                    return (
                      <tr
                        key={tx.id}
                        onClick={() => setSelectedTxForReceipt(tx)}
                        className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        {/* No. Transaksi & Waktu */}
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-[#1C1635]">
                            {tx.code}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {new Date(tx.createdAt).toLocaleDateString(
                              "id-ID",
                              {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              },
                            )}{" "}
                            WIB
                          </div>
                        </td>

                        {/* Pelanggan & WhatsApp */}
                        <td className="py-3.5 px-3">
                          <div className="font-medium text-slate-800">
                            {tx.customerName || "Pelanggan Umum"}
                          </div>
                          {tx.customerPhone ? (
                            <div className="text-[11px] text-slate-400">
                              +{tx.customerPhone}
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-300">-</div>
                          )}
                        </td>

                        {/* Kanal */}
                        <td className="py-3.5 px-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10.5px] font-medium ${
                              channelCat === "Offline Store"
                                ? "bg-purple-50 text-[#6C47FF]"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {channelCat === "Offline Store"
                              ? "Penjualan Langsung"
                              : "Pesanan Online"}
                            {tx.orderSource && ` · ${tx.orderSource}`}
                          </span>
                        </td>

                        {/* Ringkasan Produk (Simple & Concise) */}
                        <td className="py-3.5 px-4 max-w-xs">
                          <div
                            className="font-medium text-slate-800 truncate"
                            title={tx.itemsSummary}
                          >
                            {formatTableProductSummary(tx.items)}
                          </div>
                        </td>

                        {/* Total */}
                        <td className="py-3.5 px-3 text-right">
                          <span className="font-bold text-slate-900">
                            Rp {tx.totalAmount.toLocaleString("id-ID")}
                          </span>
                        </td>

                        {/* Pembayaran */}
                        <td className="py-3.5 px-3 text-center">
                          {isCompletedTransaction(tx.status) && tx.totalAmount === 0 ? (
                            <span className="text-[11px] font-semibold text-emerald-700">
                              Lunas (Rp 0)
                            </span>
                          ) : tx.payment ? (
                            <span className="text-[11px] font-semibold text-slate-600 uppercase">
                              {tx.payment.method}
                            </span>
                          ) : (
                            <span className="text-[11px] text-amber-600 font-medium">
                              Belum Bayar
                            </span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusInfo.badgeClass}`}
                          >
                            {statusInfo.label}
                          </span>
                        </td>

                        {/* Aksi */}
                        <td
                          className="py-3.5 px-4 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedTxForReceipt(tx)}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#ECEAF8] hover:text-[#6C47FF] text-slate-700 text-[11px] font-medium transition-colors cursor-pointer"
                            >
                              Detail
                            </button>

                            {tx.customerPhone && (
                              <a
                                href={getWhatsAppReceiptUrl(tx)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-6 h-6 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-600 flex items-center justify-center transition-colors"
                                title="Kirim via WhatsApp"
                              >
                                <Send className="w-3 h-3" />
                              </a>
                            )}

                            {isDraft && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (onOpenDraft) onOpenDraft(tx);
                                  else onOpenNewTransaction();
                                }}
                                className="px-2 py-1 rounded-lg bg-[#6C47FF] hover:bg-[#5B3AE0] text-white text-[10px] font-semibold transition-colors"
                              >
                                Bayar
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-10 text-center text-slate-400"
                    >
                      <Receipt className="w-8 h-8 mx-auto mb-1.5 text-slate-300" />
                      <p className="font-medium text-slate-600">
                        Tidak ada transaksi
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile View: Clean Responsive Card List */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredTableTransactions.length > 0 ? (
              filteredTableTransactions.map((tx) => {
                const channelCat =
                  tx.channelCategory || getChannelCategory(tx.channel);
                const statusInfo = getStatusBadgeInfo(tx.status);
                const isDraft = tx.status === "draft";

                return (
                  <div
                    key={tx.id}
                    onClick={() => setSelectedTxForReceipt(tx)}
                    className="p-3.5 space-y-2 active:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-bold text-xs text-[#1C1635]">
                          {tx.code}
                        </span>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {new Date(tx.createdAt).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          WIB
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${statusInfo.badgeClass}`}
                      >
                        {statusInfo.label}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 truncate mr-2">
                        {tx.customerName || "Pelanggan Umum"}
                      </span>
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-medium shrink-0 ${
                          channelCat === "Offline Store"
                            ? "bg-purple-50 text-[#6C47FF]"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {channelCat === "Offline Store" ? "Offline" : "Online"}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-1">
                      {formatTableProductSummary(tx.items)}
                    </p>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                          Total
                        </span>
                        <span className="font-extrabold text-sm text-[#1C1635]">
                          Rp {tx.totalAmount.toLocaleString("id-ID")}
                        </span>
                      </div>

                      <div
                        className="flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {tx.customerPhone && (
                          <a
                            href={getWhatsAppReceiptUrl(tx)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-xs"
                            title="Kirim via WhatsApp"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {isDraft && (
                          <button
                            type="button"
                            onClick={() => {
                              if (onOpenDraft) onOpenDraft(tx);
                              else onOpenNewTransaction();
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#6C47FF] text-white text-[11px] font-bold"
                          >
                            Bayar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedTxForReceipt(tx)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold"
                        >
                          Detail
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-8 text-center text-slate-400">
                <Receipt className="w-8 h-8 mx-auto mb-1.5 text-slate-300" />
                <p className="font-medium text-slate-600 text-xs">
                  Tidak ada transaksi yang cocok
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Detail Transaksi & Cetak Nota */}
      <ReceiptDetailModal
        transaction={selectedTxForReceipt}
        isOpen={!!selectedTxForReceipt}
        onClose={() => setSelectedTxForReceipt(null)}
        onStatusUpdated={(msg, type) => {
          showToast(msg || "Status transaksi berhasil diperbarui.", type || "success");
        }}
      />
    </div>
  );
};
