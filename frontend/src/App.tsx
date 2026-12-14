import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { PageContainer } from './components/common/PageContainer';
import { TopNavigation } from './components/navigation/TopNavigation';
import { MobileNavigation } from './components/navigation/MobileNavigation';
import { MobileBottomNav } from './components/navigation/MobileBottomNav';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { DashboardPage } from './pages/DashboardPage';
import { ProdukHppPage } from './pages/ProdukHppPage';
import { TransaksiPage } from './pages/TransaksiPage';
import { KeuanganPage } from './pages/KeuanganPage';
import { LaporanPage } from './pages/LaporanPage';
import { AnalitikPage } from './pages/AnalitikPage';
import { KelolaGeraiPage } from './pages/KelolaGeraiPage';
import { ManajemenAkunPage } from './pages/ManajemenAkunPage';
import { LoginPage } from './pages/LoginPage';
import { ActivateAccountPage } from './pages/ActivateAccountPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { FloatingAiAssistant } from './components/FloatingAiAssistant';
import { NewTransactionModal } from './components/modals/NewTransactionModal';
import { TransactionRecord } from './data/transactionStore';
import { useAuthStore } from './hooks/useAuthStore';

export const AuthenticatedApp: React.FC = () => {
  const { isLoggedIn, isAdminPusat } = useAuthStore();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Modals & Assistant States
  const [isNewTxModalOpen, setIsNewTxModalOpen] = useState(false);
  const [selectedDraftToOpen, setSelectedDraftToOpen] = useState<TransactionRecord | null>(null);
  const [isFloatingAiOpen, setIsFloatingAiOpen] = useState(false);
  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | null>(null);

  const { showToast } = useToast();

  const handleNewTransactionAdded = (tx: TransactionRecord) => {
    const label = tx.status === 'draft' ? 'Draft pesanan disimpan.' : `Pesanan ${tx.code} berhasil disimpan.`;
    showToast(label, 'success');
  };

  const OperationalShell = (
    <PageContainer>
      {/* Floating Horizontal Navigation Bar */}
      <TopNavigation
        onOpenNewTransaction={() => {
          setSelectedDraftToOpen(null);
          setIsNewTxModalOpen(true);
        }}
        onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        onShowToast={showToast}
      />

      {/* Mobile Navigation Drawer */}
      <MobileNavigation
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        onOpenNewTransaction={() => {
          setSelectedDraftToOpen(null);
          setIsNewTxModalOpen(true);
        }}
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
              onOpenAiAssistant={(prompt) => {
                if (prompt) {
                  setPendingAiPrompt(prompt);
                }
                setIsFloatingAiOpen(true);
              }}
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
          element={isAdminPusat ? <KeuanganPage /> : <Navigate to="/dashboard" replace />}
        />
        <Route path="/inventaris" element={<Navigate to="/produk-hpp" replace />} />
        <Route path="/laporan" element={<LaporanPage />} />
        <Route
          path="/analitik"
          element={isAdminPusat ? <AnalitikPage /> : <Navigate to="/dashboard" replace />}
        />
        <Route
          path="/kelola-gerai"
          element={<KelolaGeraiPage onShowToast={showToast} />}
        />
        <Route
          path="/kelola-outlet"
          element={<KelolaGeraiPage onShowToast={showToast} />}
        />
        <Route
          path="/manajemen-akun"
          element={isAdminPusat ? <ManajemenAkunPage /> : <Navigate to="/dashboard" replace />}
        />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>

      {/* Floating Action Toast Notification rendered by ToastProvider */}

      {/* Floating AI Assistant Chat Bubble fixed at bottom-right (ADMIN_PUSAT only) */}
      {isAdminPusat && (
        <FloatingAiAssistant
          isOpen={isFloatingAiOpen}
          setIsOpen={setIsFloatingAiOpen}
          initialPrompt={pendingAiPrompt}
          onConsumeInitialPrompt={() => setPendingAiPrompt(null)}
        />
      )}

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
    </PageContainer>
  );

  return (
    <Routes>
      <Route
        path="/login"
        element={isLoggedIn ? <Navigate to="/dashboard" replace /> : <LoginPage />}
      />
      <Route path="/activate-account" element={<ActivateAccountPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route
        path="*"
        element={isLoggedIn ? OperationalShell : <Navigate to="/login" replace />}
      />
    </Routes>
  );
};

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AuthenticatedApp />
      </BrowserRouter>
    </ToastProvider>
  );
}
