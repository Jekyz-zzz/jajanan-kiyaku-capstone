import React, { useState, useMemo } from 'react';
import {
  X,
  Wallet,
  Banknote,
  QrCode,
  CreditCard,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Receipt,
  FileText,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import {
  PaymentAccountType,
  TransactionRecord,
  isCompletedTransaction,
} from '../../data/transactionStore';
import { ReceiptDetailModal } from './ReceiptDetailModal';
import { useToast } from '../../contexts/ToastContext';

export type SelectedAccountType = PaymentAccountType | 'total_saldo';

interface AccountDetailModalProps {
  accountType: SelectedAccountType | null;
  isOpen: boolean;
  onClose: () => void;
}

export const AccountDetailModal: React.FC<AccountDetailModalProps> = ({
  accountType,
  isOpen,
  onClose,
}) => {
  const { accounts, mutations, transactions, totalBalance } = useTransactionStore();
  const { showToast } = useToast();

  const [activeSubTab, setActiveSubTab] = useState<'mutasi' | 'transaksi'>('mutasi');
  const [selectedTxForReceipt, setSelectedTxForReceipt] = useState<TransactionRecord | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Account object
  const currentAccount = useMemo(
    () => (accountType ? accounts.find((a) => a.id === accountType) : undefined),
    [accounts, accountType]
  );

  const totalOpeningBalance = useMemo(
    () => accounts.reduce((sum, a) => sum + (a.openingBalance || 0), 0),
    [accounts]
  );

  // Modal Title & Theme Config (Hooks called unconditionally before early return)
  const modalConfig = useMemo(() => {
    switch (accountType) {
      case 'kas_tunai':
        return {
          title: 'Detail Kas Tunai',
          subtitle: 'Saldo fisik uang tunai di laci kasir outlet',
          icon: Banknote,
          iconColor: 'bg-emerald-50 text-emerald-600',
          accountName: currentAccount?.name || 'Kas Tunai (Laci Kasir)',
          balance: currentAccount?.currentBalance || 0,
        };
      case 'saldo_qris':
        return {
          title: 'Detail Saldo QRIS',
          subtitle: 'Penerimaan digital setelah pemotongan biaya admin',
          icon: QrCode,
          iconColor: 'bg-purple-50 text-[#8B63DA]',
          accountName: currentAccount?.name || 'Saldo QRIS Kiyaku',
          balance: currentAccount?.currentBalance || 0,
        };
      case 'rekening_bank':
        return {
          title: 'Detail Rekening Bank',
          subtitle: 'Giro operasional usaha BCA Bisnis',
          icon: CreditCard,
          iconColor: 'bg-indigo-50 text-[#3C21B7]',
          accountName: currentAccount?.name || 'BCA Operasional (Bisnis)',
          balance: currentAccount?.currentBalance || 0,
        };
      case 'total_saldo':
      default:
        return {
          title: 'Detail Total Saldo',
          subtitle: 'Akumulasi saldo kas, QRIS, dan rekening bank',
          icon: Wallet,
          iconColor: 'bg-purple-50 text-[#3C21B7]',
          accountName: 'Seluruh Akun Keuangan',
          balance: totalBalance,
        };
    }
  }, [accountType, currentAccount, totalBalance]);

  // Mutations for this account
  const accountMutations = useMemo(() => {
    if (!accountType) return [];
    return mutations
      .filter((m) => {
        if (accountType === 'total_saldo') return true;
        return m.accountId === accountType;
      })
      .filter((m) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          m.id.toLowerCase().includes(q) ||
          m.referenceId.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q)
        );
      });
  }, [mutations, accountType, searchQuery]);

  // Completed paid transactions ('selesai' and 'lunas') linked to this account
  const accountTransactions = useMemo(() => {
    if (!accountType) return [];
    return transactions
      .filter((t) => isCompletedTransaction(t.status) && Boolean(t.payment))
      .filter((t) => {
        if (accountType === 'total_saldo') return true;
        return t.payment?.account === accountType;
      })
      .filter((t) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          t.code.toLowerCase().includes(q) ||
          (t.customerName && t.customerName.toLowerCase().includes(q)) ||
          t.itemsSummary.toLowerCase().includes(q)
        );
      });
  }, [transactions, accountType, searchQuery]);

  // Aggregate stats
  const totalIn = useMemo(() => {
    if (!accountType) return 0;
    return mutations
      .filter((m) => (accountType === 'total_saldo' ? true : m.accountId === accountType))
      .filter((m) => m.type === 'masuk')
      .reduce((sum, m) => sum + m.amount, 0);
  }, [mutations, accountType]);

  const totalOut = useMemo(() => {
    if (!accountType) return 0;
    return mutations
      .filter((m) => (accountType === 'total_saldo' ? true : m.accountId === accountType))
      .filter((m) => m.type === 'keluar')
      .reduce((sum, m) => sum + m.amount, 0);
  }, [mutations, accountType]);

  const totalAdminFee = useMemo(() => {
    if (accountType !== 'saldo_qris' && accountType !== 'total_saldo') return 0;
    return mutations
      .filter((m) => m.accountId === 'saldo_qris' && m.adminFee)
      .reduce((sum, m) => sum + (m.adminFee || 0), 0);
  }, [mutations, accountType]);

  if (!isOpen || !accountType) return null;

  const Icon = modalConfig.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-white w-full max-w-3xl rounded-[24px] sm:rounded-[28px] shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col overflow-hidden text-[#1C1635]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-2xl ${modalConfig.iconColor} flex items-center justify-center shrink-0`}>
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#1C1635] leading-snug tracking-tight truncate">
                {modalConfig.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Modal"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-[#1C1635] transition-colors cursor-pointer shrink-0"
            title="Tutup Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 flex flex-col gap-4">

        {/* 1. KPI Cards Ringkasan Saldo Akun */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          {/* Saldo Saat Ini */}
          <div className="p-3 rounded-2xl bg-[#FAF7FD] border border-[#DECDF6]/70">
            <span className="text-[10.5px] text-slate-500 font-medium block">Saldo Saat Ini</span>
            <span className="text-base sm:text-lg font-bold text-[#3C21B7] mt-0.5 block">
              Rp {modalConfig.balance.toLocaleString('id-ID')}
            </span>
          </div>

          {/* Total Uang Masuk */}
          <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/70">
            <span className="text-[10.5px] text-emerald-800 font-medium block">Total Uang Masuk</span>
            <span className="text-base sm:text-lg font-bold text-emerald-700 mt-0.5 block">
              +Rp {totalIn.toLocaleString('id-ID')}
            </span>
          </div>

          {/* Total Uang Keluar */}
          <div className="p-3 rounded-2xl bg-rose-50/70 border border-rose-200/70">
            <span className="text-[10.5px] text-rose-800 font-medium block">Total Uang Keluar</span>
            <span className="text-base sm:text-lg font-bold text-rose-700 mt-0.5 block">
              -Rp {totalOut.toLocaleString('id-ID')}
            </span>
          </div>

          {/* Saldo Awal / Biaya Admin */}
          {accountType === 'saldo_qris' ? (
            <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/70">
              <span className="text-[10.5px] text-amber-800 font-medium block">Biaya Admin QRIS</span>
              <span className="text-base sm:text-lg font-bold text-amber-700 mt-0.5 block">
                Rp {totalAdminFee.toLocaleString('id-ID')}
              </span>
            </div>
          ) : (
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
              <span className="text-[10.5px] text-slate-500 font-medium block">Saldo Awal Pembukaan</span>
              <span className="text-base sm:text-lg font-bold text-slate-800 mt-0.5 block tabular-nums">
                Rp {(accountType === 'total_saldo' ? totalOpeningBalance : currentAccount?.openingBalance || 0).toLocaleString('id-ID')}
              </span>
            </div>
          )}
        </div>

        {/* Jika Total Saldo, Tampilkan Rincian Tiap Akun */}
        {accountType === 'total_saldo' && (
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 text-xs">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
              Rincian Saldo per Akun
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {accounts.map((acc) => (
                <div key={acc.id} className="p-2.5 rounded-xl bg-white border border-slate-200/60 shadow-xs">
                  <span className="text-[11px] text-slate-500 font-medium block truncate">{acc.name}</span>
                  <span className="text-sm font-bold text-slate-800 mt-0.5 block">
                    Rp {acc.currentBalance.toLocaleString('id-ID')}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Awal: Rp {acc.openingBalance.toLocaleString('id-ID')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sub-tab Navigation: Riwayat Transaksi vs Penjualan */}
        <div className="flex items-center justify-between border-b border-slate-200/80 pb-2 gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveSubTab('mutasi')}
              className={`px-3 py-1.5 rounded-xl font-semibold transition-all cursor-pointer ${
                activeSubTab === 'mutasi'
                  ? 'bg-[#6C47FF] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Riwayat Transaksi ({accountMutations.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('transaksi')}
              className={`px-3 py-1.5 rounded-xl font-semibold transition-all cursor-pointer ${
                activeSubTab === 'transaksi'
                  ? 'bg-[#6C47FF] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Transaksi Penjualan ({accountTransactions.length})
            </button>
          </div>

          {/* Quick search input */}
          <div className="relative w-48 sm:w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari transaksi..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-2.5 py-1 bg-slate-50 border border-slate-200/80 rounded-xl text-slate-800 text-[11px] placeholder:text-slate-400 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* 2. TAB A: Riwayat Transaksi Akun */}
        {activeSubTab === 'mutasi' && (
          <div className="border border-slate-200/80 rounded-2xl overflow-hidden text-xs max-h-[360px] overflow-y-auto">
            <table className="w-full text-left">
              <thead className="bg-[#FAF7FD] text-slate-500 font-semibold text-[10px] uppercase border-b border-slate-200/70 sticky top-0 bg-opacity-95 backdrop-blur-xs">
                <tr>
                  <th className="py-2.5 px-3">Waktu & Ref</th>
                  <th className="py-2.5 px-3">Keterangan</th>
                  <th className="py-2.5 px-2.5 text-right">Nominal</th>
                  <th className="py-2.5 px-3 text-right">Saldo Sesudah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {accountMutations.length > 0 ? (
                  accountMutations.map((mut) => (
                    <tr key={mut.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2 px-3">
                        <div className="font-semibold text-slate-800">{mut.referenceId}</div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(mut.date).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          WIB
                        </div>
                      </td>

                      <td className="py-2 px-3">
                        <div className="text-slate-800 font-medium">{mut.description}</div>
                        {mut.adminFee && mut.adminFee > 0 && (
                          <div className="text-[10px] text-amber-700">
                            Biaya Admin: Rp {mut.adminFee.toLocaleString('id-ID')}
                          </div>
                        )}
                      </td>

                      <td
                        className={`py-2 px-2.5 text-right font-bold ${
                          mut.type === 'masuk' ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {mut.type === 'masuk' ? '+' : '-'}Rp {mut.amount.toLocaleString('id-ID')}
                      </td>

                      <td className="py-2 px-3 text-right font-semibold text-slate-900">
                        Rp {mut.balanceAfter.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400">
                      Tidak ada riwayat transaksi yang cocok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* 3. TAB B: Transaksi Penjualan Terkait Akun Ini */}
        {activeSubTab === 'transaksi' && (
          <div className="border border-slate-200/80 rounded-2xl overflow-hidden text-xs max-h-[360px] overflow-y-auto">
            <table className="w-full text-left">
              <thead className="bg-[#FAF7FD] text-slate-500 font-semibold text-[10px] uppercase border-b border-slate-200/70 sticky top-0 bg-opacity-95 backdrop-blur-xs">
                <tr>
                  <th className="py-2.5 px-3">No. Transaksi</th>
                  <th className="py-2.5 px-3">Pelanggan & Menu</th>
                  <th className="py-2.5 px-2.5 text-right">Nilai Belanja</th>
                  <th className="py-2.5 px-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {accountTransactions.length > 0 ? (
                  accountTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      onClick={() => setSelectedTxForReceipt(tx)}
                      className="hover:bg-purple-50/40 cursor-pointer transition-colors"
                    >
                      <td className="py-2 px-3">
                        <div className="font-bold text-[#3C21B7]">{tx.code}</div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(tx.createdAt).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>

                      <td className="py-2 px-3">
                        <div className="font-semibold text-slate-800">
                          {tx.customerName || 'Pelanggan Umum'} ·{' '}
                          <span className="font-normal text-slate-500 text-[11px]">{tx.itemsSummary}</span>
                        </div>
                        <div className="text-[10px] text-slate-400">{tx.outlet}</div>
                      </td>

                      <td className="py-2 px-2.5 text-right">
                        <div className="font-bold text-slate-900 tabular-nums">
                          Rp {tx.totalAmount.toLocaleString('id-ID')}
                        </div>
                        {tx.payment?.method === 'qris' && (tx.payment.qrisAdminFee || 0) > 0 && (
                          <div className="text-[10px] text-slate-500 tabular-nums">
                            Net Rp{' '}
                            {(
                              tx.payment.qrisNet ??
                              Math.max(0, tx.totalAmount - (tx.payment.qrisAdminFee || 0))
                            ).toLocaleString('id-ID')}{' '}
                            · Adm Rp {(tx.payment.qrisAdminFee || 0).toLocaleString('id-ID')}
                          </div>
                        )}
                      </td>

                      <td className="py-2 px-2.5 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTxForReceipt(tx);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#3C21B7] hover:text-white text-slate-700 text-[10.5px] font-semibold transition-colors cursor-pointer"
                        >
                          Lihat Struk
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400">
                      Belum ada riwayat transaksi pada akun ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        </div>

        {/* Footer */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 bg-slate-50/70 border-t border-slate-100 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>

      {/* Nested Receipt Modal if clicked */}
      <ReceiptDetailModal
        transaction={selectedTxForReceipt}
        isOpen={!!selectedTxForReceipt}
        onClose={() => setSelectedTxForReceipt(null)}
        onStatusUpdated={(msg, type) => {
          showToast(msg || 'Status transaksi berhasil diperbarui.', type || 'success');
        }}
      />
    </div>
  );
};
