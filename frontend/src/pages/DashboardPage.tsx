import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { HeaderBar } from '../components/dashboard/HeaderBar';
import { MetricCards } from '../components/dashboard/MetricCards';
import { AiInsightsCard } from '../components/dashboard/AiInsightsCard';
import { SalesChartCard } from '../components/dashboard/SalesChartCard';
import { TransactionsSummaryCard } from '../components/dashboard/TransactionsSummaryCard';
import { ReceiptDetailModal } from '../components/modals/ReceiptDetailModal';
import { ExportReportModal } from '../components/modals/ExportReportModal';
import { useTransactionStore } from '../hooks/useTransactionStore';
import { useAuthStore } from '../hooks/useAuthStore';
import { transactionStore } from '../data/transactionStore';
import { outletStore } from '../data/outletStore';
import { DashboardPeriodFilter } from '../types/dashboard';
import {
  computeDashboardPeriodRange,
  toLocalDateString,
} from '../components/keuangan/FinanceControlBar';

interface DashboardPageProps {
  onOpenAiAssistant: (initialPrompt?: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onOpenAiAssistant,
}) => {
  const { transactions } = useTransactionStore();
  const { isAdminPusat } = useAuthStore();

  useEffect(() => {
    void outletStore.syncFromBackend().catch(() => {});
    void transactionStore.syncFromBackend(isAdminPusat).catch(() => {});
  }, [isAdminPusat]);

  const [periodFilter, setPeriodFilter] = useState<DashboardPeriodFilter>(() => {
    const todayStr = toLocalDateString(new Date());
    return {
      mode: 'hari_ini',
      startDate: todayStr,
      endDate: todayStr,
    };
  });
  const [selectedReceiptTxId, setSelectedReceiptTxId] = useState<string | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  const periodRange = useMemo(
    () => computeDashboardPeriodRange(periodFilter),
    [periodFilter]
  );

  const selectedTxForReceipt = useMemo(
    () =>
      selectedReceiptTxId
        ? transactions.find((t) => t.id === selectedReceiptTxId) || null
        : null,
    [transactions, selectedReceiptTxId]
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25 }}
      className="w-full flex flex-col gap-4 sm:gap-5"
    >
      {/* 1. Sub-Header: Title, Global Period Filter & Synced Export */}
      <HeaderBar
        periodFilter={periodFilter}
        onPeriodChange={setPeriodFilter}
        onOpenExportModal={() => setIsExportModalOpen(true)}
      />

      {/* 2. Four Operational Metric Cards Row with Global Period Sync */}
      <MetricCards periodFilter={periodFilter} />

      {/* 3. Responsive Multi-Column Section (Tablet Portrait: Chart full + 2 cols; Desktop/Landscape: 25% : 50% : 25%) */}
      <div className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch min-h-[380px]">
        {/* Column 1: AI Assistant Card (ADMIN_PUSAT only) */}
        {isAdminPusat && (
          <div className="md:col-span-1 md:order-2 lg:order-1 lg:col-span-3 h-full">
            <AiInsightsCard onOpenAiAssistant={onOpenAiAssistant} />
          </div>
        )}

        {/* Column 2: Operational Completed Sales Chart */}
        <div className="md:col-span-2 md:order-1 lg:order-2 lg:col-span-6 h-full">
          <SalesChartCard periodFilter={periodFilter} />
        </div>

        {/* Column 3: Recent Orders (max 5 non-draft) & Best Sellers Summary Card */}
        <div className="md:col-span-1 md:order-3 lg:order-3 lg:col-span-3 h-full">
          <TransactionsSummaryCard
            periodFilter={periodFilter}
            onSelectTransaction={(tx) => setSelectedReceiptTxId(tx.id)}
          />
        </div>
      </div>

      {/* Synced Export Report Modal (follows active Dashboard periodFilter & global outlet) */}
      <ExportReportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        defaultScope="semua"
        periodLabel={periodRange.shortLabel}
        startDate={periodRange.start}
        endDate={periodRange.end}
      />

      {/* Receipt Detail Modal when clicking recent transaction directly */}
      <ReceiptDetailModal
        transaction={selectedTxForReceipt}
        isOpen={!!selectedTxForReceipt}
        onClose={() => setSelectedReceiptTxId(null)}
      />
    </motion.div>
  );
};
