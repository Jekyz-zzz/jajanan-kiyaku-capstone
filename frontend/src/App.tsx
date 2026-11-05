import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { PageContainer } from './components/common/PageContainer';
import { TopNavigation } from './components/navigation/TopNavigation';
import { MobileNavigation } from './components/navigation/MobileNavigation';
import { MobileBottomNav } from './components/navigation/MobileBottomNav';
import { Toast } from './components/common/Toast';
import { DashboardPage } from './pages/DashboardPage';
import { ProdukHppPage } from './pages/ProdukHppPage';
import { TransaksiPage } from './pages/TransaksiPage';
import { KeuanganPage } from './pages/KeuanganPage';
import { InventarisPage } from './pages/InventarisPage';
import { LaporanPage } from './pages/LaporanPage';
import { KelolaGeraiPage } from './pages/KelolaGeraiPage';
import { FloatingAiAssistant } from './components/FloatingAiAssistant';
import { FinancialLedgerModal } from './components/modals/FinancialLedgerModal';
import { ExportReportModal } from './components/modals/ExportReportModal';
import { NewTransactionModal } from './components/modals/NewTransactionModal';
import { OUTLETS, OutletOption } from './data/mockData';
import { TransactionRecord } from './data/transactionStore';

export default function App() {
  const [selectedOutlet, setSelectedOutlet] = useState<OutletOption>(OUTLETS[0]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Modals & Assistant States
  const [isLedgerModalOpen, setIsLedgerModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isNewTxModalOpen, setIsNewTxModalOpen] = useState(false);
  const [selectedDraftToOpen, setSelectedDraftToOpen] = useState<TransactionRecord | null>(null);
  const [isFloatingAiOpen, setIsFloatingAiOpen] = useState(false);

  // Quick feedback toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleNewTransactionAdded = (tx: TransactionRecord) => {
    const channelName = tx.channelCategory || tx.channel;
    const statusText =
      tx.status === 'draft'
        ? 'disimpan sebagai draft'
        : tx.status === 'menunggu_pembayaran'
        ? 'disimpan (menunggu bayar)'
        : tx.status === 'diproses'
        ? 'sedang diproses'
        : 'dicatat selesai';
    showToast(
      `Pesanan ${tx.code} (${channelName}) senilai Rp ${tx.totalAmount.toLocaleString('id-ID')} berhasil ${statusText}!`
    );
  };

  return (
    <BrowserRouter>
      {/* Seamless Open Page Container with proportional responsive padding and max-width */}
      <PageContainer>
        {/* Floating Horizontal Navigation Bar */}
        <TopNavigation
          selectedOutlet={selectedOutlet}
          setSelectedOutlet={setSelectedOutlet}
          onOpenNewTransaction={() => {
            setSelectedDraftToOpen(null);
            setIsNewTxModalOpen(true);
          }}
          onOpenLedgerModal={() => setIsLedgerModalOpen(true)}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onShowToast={showToast}
        />

        {/* Mobile Navigation Drawer */}
        <MobileNavigation
          isOpen={isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
          selectedOutlet={selectedOutlet}
          setSelectedOutlet={setSelectedOutlet}
          onOpenNewTransaction={() => {
            setSelectedDraftToOpen(null);
            setIsNewTxModalOpen(true);
          }}
          onOpenLedgerModal={() => setIsLedgerModalOpen(true)}
          onShowToast={showToast}
        />

        {/* Mobile Bottom Thumb Navigation */}
        <MobileBottomNav
          onOpenNewTransaction={() => {
            setSelectedDraftToOpen(null);
            setIsNewTxModalOpen(true);
          }}
          onOpenMenuDrawer={() => setIsMobileMenuOpen(true)}
        />

        {/* Main Routed Content */}
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route
            path="/dashboard"
            element={
              <DashboardPage
                onOpenLedgerModal={() => setIsLedgerModalOpen(true)}
                onOpenExportModal={() => setIsExportModalOpen(true)}
                onOpenNewTransaction={() => {
                  setSelectedDraftToOpen(null);
                  setIsNewTxModalOpen(true);
                }}
                onOpenAiAssistant={() => setIsFloatingAiOpen(true)}
              />
            }
          />
          <Route
            path="/produk-hpp"
            element={<ProdukHppPage onShowToast={showToast} />}
          />
          <Route
            path="/transaksi"
            element={
              <TransaksiPage
                onOpenNewTransaction={() => {
                  setSelectedDraftToOpen(null);
                  setIsNewTxModalOpen(true);
                }}
                onOpenDraft={(draft) => {
                  setSelectedDraftToOpen(draft);
                  setIsNewTxModalOpen(true);
                }}
              />
            }
          />
          <Route
            path="/keuangan"
            element={<KeuanganPage />}
          />
          <Route
            path="/inventaris"
            element={<InventarisPage onShowToast={showToast} />}
          />
          <Route
            path="/laporan"
            element={<LaporanPage />}
          />
          <Route
            path="/kelola-gerai"
            element={<KelolaGeraiPage onShowToast={showToast} />}
          />
          <Route
            path="/kelola-outlet"
            element={<KelolaGeraiPage onShowToast={showToast} />}
          />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </PageContainer>

      {/* Floating Action Toast Notification */}
      <Toast message={toastMessage} onClose={() => setToastMessage(null)} />

      {/* Floating AI Assistant Chat Bubble fixed at bottom-right */}
      <FloatingAiAssistant
        isOpen={isFloatingAiOpen}
        setIsOpen={setIsFloatingAiOpen}
      />

      {/* Financial Ledger Explanation Modal */}
      <FinancialLedgerModal
        isOpen={isLedgerModalOpen}
        onClose={() => setIsLedgerModalOpen(false)}
      />

      {/* Export Report Modal (CSV / PDF) */}
      <ExportReportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
      />

      {/* Quick New Transaction / POS Modal */}
      <NewTransactionModal
        isOpen={isNewTxModalOpen}
        onClose={() => {
          setIsNewTxModalOpen(false);
          setSelectedDraftToOpen(null);
        }}
        onSuccess={handleNewTransactionAdded}
        initialDraft={selectedDraftToOpen}
      />
    </BrowserRouter>
  );
}
