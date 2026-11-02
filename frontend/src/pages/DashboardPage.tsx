import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ChevronRight, AlertTriangle } from 'lucide-react';
import { useInventoryStore } from '../hooks/useInventoryStore';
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
  const { metrics: invMetrics } = useInventoryStore();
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

      {/* 2b. Contextual Inventory Health Banner if items are critical or needing repair */}
      {(invMetrics.criticalCount > 0 || invMetrics.maintenanceUnits > 0) && (
        <div className="bg-amber-50/90 border border-amber-200/80 rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs text-amber-950 shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping shrink-0" />
            <span className="font-semibold">
              <strong>Peringatan Inventaris:</strong>{' '}
              {invMetrics.criticalCount > 0 && (
                <span>{invMetrics.criticalCount} bahan baku mendekati batas minimum. </span>
              )}
              {invMetrics.maintenanceUnits > 0 && (
                <span>{invMetrics.maintenanceUnits} unit peralatan membutuhkan servis.</span>
              )}
            </span>
          </div>
          <Link
            to="/inventaris"
            className="inline-flex items-center gap-1 font-bold text-[#6C47FF] hover:text-[#5835E5] shrink-0 ml-3"
          >
            <span>Buka Inventaris</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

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
