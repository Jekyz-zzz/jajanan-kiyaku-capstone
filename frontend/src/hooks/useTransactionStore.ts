import { useState, useEffect } from 'react';
import {
  transactionStore,
  TransactionRecord,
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
  getChannelCategory,
  isCompletedTransaction,
  getStatusBadgeInfo,
} from '../data/transactionStore';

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
  const totalOrders = lunasTransactions.length;
  const totalHpp = lunasTransactions.reduce((acc, t) => acc + t.totalHpp, 0);
  const totalGrossProfit = totalRevenue - totalHpp;
  const grossMarginPct = totalRevenue > 0 ? ((totalGrossProfit / totalRevenue) * 100).toFixed(1) : '0';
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
    createTransaction: (params: {
      channel: ChannelType;
      channelCategory?: ChannelCategory;
      orderSource?: string;
      shippingInfo?: ShippingInfo;
      extraFee?: number;
      outlet: string;
      customerName?: string;
      customerPhone?: string;
      items: TransactionItem[];
      generalNotes?: string;
      discountType?: 'nominal' | 'percent';
      discountValue?: number;
      discountReason?: string;
      status: TransactionStatus;
      payment?: PaymentDetails;
      actor?: string;
      customDate?: string;
    }) => transactionStore.createTransaction(params),
    updateTransactionStatus: (
      txId: string,
      newStatus: TransactionStatus,
      payment?: PaymentDetails
    ) => transactionStore.updateTransactionStatus(txId, newStatus, payment),
    finalizeDraft: (draftId: string, payment: PaymentDetails) =>
      transactionStore.finalizeDraft(draftId, payment),
    cancelTransaction: (txId: string, reason: string) =>
      transactionStore.cancelTransaction(txId, reason),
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
