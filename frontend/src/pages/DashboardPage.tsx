import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { HeaderBar } from '../components/dashboard/HeaderBar';
import { MetricCards } from '../components/dashboard/MetricCards';
import { AiInsightsCard } from '../components/dashboard/AiInsightsCard';
import { SalesChartCard } from '../components/dashboard/SalesChartCard';
import { TransactionsSummaryCard } from '../components/dashboard/TransactionsSummaryCard';
import { MetricDetailModal, MetricType } from '../components/modals/MetricDetailModal';
import { ReceiptDetailModal } from '../components/modals/ReceiptDetailModal';
import { TransactionRecord } from '../data/transactionStore';
import { Period } from '../types/dashboard';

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
  const [selectedPeriod, setSelectedPeriod] = useState<Period>('1M');
  const [selectedMetricDetail, setSelectedMetricDetail] = useState<MetricType | null>(null);
  const [selectedTxForReceipt, setSelectedTxForReceipt] = useState<TransactionRecord | null>(null);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25 }}
      className="w-full flex flex-col gap-4 sm:gap-5"
    >
      {/* 1. Sub-Header: Title and Action Buttons */}
      <HeaderBar
        onOpenMarginAnalysis={() => setSelectedMetricDetail('cash')}
        onOpenExportModal={onOpenExportModal}
      />

      {/* 2. Four Metric Cards Row (Revenue, Orders, Expenses, Gross Profit) with Period Sync */}
      <MetricCards
        selectedPeriod={selectedPeriod}
        onCardClick={(metricId) => {
          setSelectedMetricDetail(metricId);
        }}
      />

      {/* 3. Asymmetrical Three-Column Main Section (25% AI Insights : 50% Chart : 25% Transactions) */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch min-h-[380px]">
        
        {/* Column 1: AI Business Insights Card (~25% / 3 cols) */}
        <div className="lg:col-span-3 h-full">
          <AiInsightsCard onOpenAiAssistant={onOpenAiAssistant} />
        </div>

        {/* Column 2: Prominent Sales Performance Chart (~50% / 6 cols) */}
        <div className="lg:col-span-6 h-full">
          <SalesChartCard 
            selectedPeriod={selectedPeriod}
            onPeriodChange={setSelectedPeriod}
            onOpenLedgerModal={() => setSelectedMetricDetail('revenue')} 
          />
        </div>

        {/* Column 3: Recent Transactions Summary Dark Card (~25% / 3 cols) */}
        <div className="lg:col-span-3 h-full">
          <TransactionsSummaryCard 
            onViewAllTransactions={() => setSelectedMetricDetail('orders')} 
            onSelectTransaction={setSelectedTxForReceipt}
          />
        </div>

      </div>

      {/* Dedicated Metric Detail Modal (Contextual for Penjualan, Transaksi, Pengeluaran, Laba Kotor, Rekonsiliasi Kas) */}
      <MetricDetailModal
        isOpen={!!selectedMetricDetail}
        onClose={() => setSelectedMetricDetail(null)}
        metricType={selectedMetricDetail}
        selectedPeriod={selectedPeriod}
        onPeriodChange={setSelectedPeriod}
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
