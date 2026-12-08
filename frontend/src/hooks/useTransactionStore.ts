import { useState, useEffect } from 'react';
import {
  transactionStore,
  TransactionRecord,
  TransactionInputParams,
  AccountBalance,
  LedgerMutation,
  ExpenseRecord,
  ExpenseCategory,
  PaymentDetails,
  ChannelType,
  ChannelCategory,
  ShippingInfo,
  TransactionItem,
  TransactionStatus,
  PaymentAccountType,
  RefundTransactionResult,
  getChannelCategory,
  isCompletedTransaction,
  getStatusBadgeInfo,
} from '../data/transactionStore';
import { getTransactionProductSales } from '../utils/operationalMetrics';

export function useTransactionStore() {
  const [transactions, setTransactions] = useState<TransactionRecord[]>(() =>
    transactionStore.getTransactions()
  );
  const [drafts, setDrafts] = useState<TransactionRecord[]>(() =>
    transactionStore.getDrafts()
  );
  const [accounts, setAccounts] = useState<AccountBalance[]>(() =>
    transactionStore.getAccounts()
  );
  const [mutations, setMutations] = useState<LedgerMutation[]>(() =>
    transactionStore.getMutations()
  );
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(() =>
    transactionStore.getExpenses()
  );
  const [totalBalance, setTotalBalance] = useState<number>(() =>
    transactionStore.getTotalBalance()
  );

  useEffect(() => {
    const unsubscribe = transactionStore.subscribe(() => {
      setTransactions(transactionStore.getTransactions());
      setDrafts(transactionStore.getDrafts());
      setAccounts(transactionStore.getAccounts());
      setMutations(transactionStore.getMutations());
      setExpenses(transactionStore.getExpenses());
      setTotalBalance(transactionStore.getTotalBalance());
    });
    return unsubscribe;
  }, []);

  // Summary Metrics calculated dynamically from real completed transactions
  const lunasTransactions = transactions.filter((t) => isCompletedTransaction(t.status));
  const totalRevenue = lunasTransactions.reduce((acc, t) => acc + t.totalAmount, 0);
  const totalProductSales = lunasTransactions.reduce((acc, t) => acc + getTransactionProductSales(t), 0);
  const totalOrders = lunasTransactions.length;
  const totalHpp = lunasTransactions.reduce((acc, t) => acc + t.totalHpp, 0);
  const totalGrossProfit = totalProductSales - totalHpp;
  const grossMarginPct = totalProductSales > 0 ? ((totalGrossProfit / totalProductSales) * 100).toFixed(1) : '0';
  const totalExpenseAmount = expenses.filter((e) => e.status === 'Lunas').reduce((acc, e) => acc + e.amount, 0);

  return {
    transactions,
    drafts,
    accounts,
    mutations,
    expenses,
    totalBalance,
    metrics: {
      totalRevenue,
      totalOrders,
      totalHpp,
      totalGrossProfit,
      grossMarginPct,
      totalExpenseAmount,
    },
    normalizePhoneNumber: (phone: string) => transactionStore.normalizePhoneNumber(phone),
    getChannelCategory,
    isCompletedTransaction,
    getStatusBadgeInfo,
    createTransaction: (params: TransactionInputParams) => transactionStore.createTransaction(params),
    updateDraft: (draftId: string, params: TransactionInputParams) =>
      transactionStore.updateDraft(draftId, params),
    updateTransactionStatus: (
      txId: string,
      newStatus: TransactionStatus,
      payment?: PaymentDetails
    ) => transactionStore.updateTransactionStatus(txId, newStatus, payment),
    finalizeDraft: (
      draftId: string,
      payment?: PaymentDetails,
      updates?: Omit<TransactionInputParams, 'status' | 'payment'>
    ) => transactionStore.finalizeDraft(draftId, payment, updates),
    cancelTransaction: (txId: string, reason: string) =>
      transactionStore.cancelTransaction(txId, reason),
    refundTransaction: (txId: string, reason: string): RefundTransactionResult =>
      transactionStore.refundTransaction(txId, reason),
    deleteDraft: (draftId: string) => transactionStore.deleteDraft(draftId),
    recordExpense: (data: {
      category: ExpenseCategory;
      title: string;
      amount: number;
      paymentAccount: PaymentAccountType;
      pic: string;
      outlet: string;
      notes?: string;
      customDate?: string;
    }) => transactionStore.recordExpense(data),
    cancelExpense: (expenseId: string, reason: string) =>
      transactionStore.cancelExpense(expenseId, reason),
  };
}
