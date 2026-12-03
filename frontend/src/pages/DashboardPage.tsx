import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { HeaderBar } from '../components/dashboard/HeaderBar';
import { MetricCards } from '../components/dashboard/MetricCards';
import { AiInsightsCard } from '../components/dashboard/AiInsightsCard';
import { SalesChartCard } from '../components/dashboard/SalesChartCard';
import { TransactionsSummaryCard } from '../components/dashboard/TransactionsSummaryCard';
import { MetricDetailModal, MetricType } from '../components/modals/MetricDetailModal';
import { ReceiptDetailModal } from '../components/modals/ReceiptDetailModal';
import { TransactionRecord } from '../data/transactionStore';
import { DashboardPeriodFilter, Period } from '../types/dashboard';
import { toLocalDateString } from '../components/keuangan/FinanceControlBar';

interface DashboardPageProps {
  onOpenLedgerModal: () => void;
  onOpenExportModal: () => void;
  onOpenNewTransaction: () => void;
  onOpenAiAssistant: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onOpenLedgerModal,
  onOpenExportModal,
  onOpenNewTransaction,
  onOpenAiAssistant,
}) => {
  const [periodFilter, setPeriodFilter] = useState<DashboardPeriodFilter>(() => {
    const todayStr = toLocalDateString(new Date());
    return {
      mode: 'hari_ini',
      startDate: todayStr,
      endDate: todayStr,
    };
  });
  const [selectedMetricDetail, setSelectedMetricDetail] = useState<MetricType | null>(null);
  const [selectedTxForReceipt, setSelectedTxForReceipt] = useState<TransactionRecord | null>(null);

  // Mapped fallback Period for Rekapitulasi Kas modal compatibility
  const modalPeriod: Period = useMemo(() => {
    if (periodFilter.mode === 'tahun_ini') return 'YTD';
    return '1M';
  }, [periodFilter.mode]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25 }}
      className="w-full flex flex-col gap-4 sm:gap-5"
    >
      {/* 1. Sub-Header: Title, Global Period Filter & Action Buttons */}
      <HeaderBar
        periodFilter={periodFilter}
        onPeriodChange={setPeriodFilter}
        onOpenMarginAnalysis={() => setSelectedMetricDetail('cash')}
        onOpenExportModal={onOpenExportModal}
      />

      {/* 2. Four Metric Cards Row with Global Period Sync */}
      <MetricCards periodFilter={periodFilter} />

      {/* 3. Responsive Multi-Column Section (Tablet Portrait: Chart full + 2 cols; Desktop/Landscape: 25% : 50% : 25%) */}
      <div className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch min-h-[380px]">
        {/* Column 1: AI Business Insights Card */}
        <div className="md:col-span-1 md:order-2 lg:order-1 lg:col-span-3 h-full">
          <AiInsightsCard onOpenAiAssistant={onOpenAiAssistant} />
        </div>

        {/* Column 2: Prominent Sales Performance Chart */}
        <div className="md:col-span-2 md:order-1 lg:order-2 lg:col-span-6 h-full">
          <SalesChartCard
            periodFilter={periodFilter}
            onOpenLedgerModal={onOpenLedgerModal}
          />
        </div>

        {/* Column 3: Recent Transactions & Best Sellers Summary Card */}
        <div className="md:col-span-1 md:order-3 lg:order-3 lg:col-span-3 h-full">
          <TransactionsSummaryCard
            periodFilter={periodFilter}
            onSelectTransaction={setSelectedTxForReceipt}
          />
        </div>
      </div>

      {/* Rekapitulasi Kas Modal */}
      <MetricDetailModal
        isOpen={!!selectedMetricDetail}
        onClose={() => setSelectedMetricDetail(null)}
        metricType={selectedMetricDetail}
        selectedPeriod={modalPeriod}
        onPeriodChange={(p) => {
          const curr = new Date();
          const todayStr = toLocalDateString(curr);
          if (p === 'YTD' || p === '1Y') {
            setPeriodFilter({ mode: 'tahun_ini', startDate: todayStr, endDate: todayStr });
          } else {
            setPeriodFilter({ mode: 'bulan_ini', startDate: todayStr, endDate: todayStr });
          }
        }}
        onOpenPos={onOpenNewTransaction}
        onOpenLedgerModal={onOpenLedgerModal}
        onOpenExportModal={onOpenExportModal}
      />

      {/* Receipt Detail Modal when clicking recent transaction directly */}
      <ReceiptDetailModal
        transaction={selectedTxForReceipt}
        isOpen={!!selectedTxForReceipt}
        onClose={() => setSelectedTxForReceipt(null)}
      />
    </motion.div>
  );
};
