import { ProductItem, INITIAL_PRODUCTS } from './productHppData';

// ============================================================================
// 1. TYPE DEFINITIONS
// ============================================================================

export type PaymentMethod = 'tunai' | 'qris' | 'transfer';
export type PaymentAccountType = 'kas_tunai' | 'saldo_qris' | 'rekening_bank';
export type TransactionStatus =
  | 'draft'
  | 'menunggu_pembayaran'
  | 'diproses'
  | 'selesai'
  | 'lunas'
  | 'dibatalkan'
  | 'refund';

export type ChannelCategory = 'Offline Store' | 'Online Store';

export type ChannelType =
  | 'Offline Store'
  | 'Online Store'
  | 'Dine-In'
  | 'Takeaway'
  | 'GoFood'
  | 'GrabFood'
  | 'ShopeeFood'
  | 'Katering'
  | 'WhatsApp'
  | 'Instagram'
  | 'Kasir Toko';

export interface ShippingInfo {
  deliveryMethod: 'pickup' | 'delivery';
  address?: string;
  notes?: string;
  extraFee?: number;
}

export function getChannelCategory(channel: string | undefined): ChannelCategory {
  if (!channel) return 'Offline Store';
  const offlineTokens = ['offline', 'dine-in', 'takeaway', 'kasir', 'dine-in pos', 'toko'];
  const lower = channel.toLowerCase();
  for (const token of offlineTokens) {
    if (lower.includes(token)) return 'Offline Store';
  }
  return 'Online Store';
}

export function isCompletedTransaction(status: TransactionStatus): boolean {
  return status === 'lunas' || status === 'selesai';
}

export function getStatusBadgeInfo(status: TransactionStatus): {
  label: string;
  badgeClass: string;
  bgClass: string;
  dotColor: string;
} {
  switch (status) {
    case 'selesai':
    case 'lunas':
      return {
        label: 'Selesai',
        badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
        bgClass: 'bg-emerald-500',
        dotColor: '#10B981',
      };
    case 'diproses':
      return {
        label: 'Diproses',
        badgeClass: 'bg-blue-50 text-blue-700 border border-blue-200/80',
        bgClass: 'bg-blue-500',
        dotColor: '#3B82F6',
      };
    case 'menunggu_pembayaran':
      return {
        label: 'Menunggu Pembayaran',
        badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200/80',
        bgClass: 'bg-amber-500',
        dotColor: '#F59E0B',
      };
    case 'draft':
      return {
        label: 'Draft',
        badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200/80',
        bgClass: 'bg-slate-400',
        dotColor: '#94A3B8',
      };
    case 'dibatalkan':
    case 'refund':
      return {
        label: 'Dibatalkan',
        badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200/80',
        bgClass: 'bg-rose-500',
        dotColor: '#F43F5E',
      };
    default:
      return {
        label: status,
        badgeClass: 'bg-slate-100 text-slate-600 border border-slate-200',
        bgClass: 'bg-slate-400',
        dotColor: '#94A3B8',
      };
  }
}

export interface TransactionToppingItem {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  sellingPrice: number;
  hpp: number;
  subtotalPrice: number;
  subtotalHpp: number;
}

export interface TransactionItem {
  productId: string;
  productName: string;
  category: string;
  productKind: 'fixed' | 'topping';
  salesUnit: string;
  quantity: number;
  unitPrice: number;
  unitHpp: number;
  subtotalPrice: number;
  subtotalHpp: number;
  toppings?: TransactionToppingItem[];
  itemNotes?: string;
}

export interface PaymentDetails {
  method: PaymentMethod;
  account: PaymentAccountType;
  cashReceived?: number;
  cashChange?: number;
  qrisGross?: number;
  qrisAdminFee?: number;
  qrisNet?: number;
  bankName?: string;
  bankRef?: string;
  confirmedAt?: string;
  confirmedBy?: string;
}

export interface TransactionRecord {
  id: string;
  code: string; // e.g. JK-20261029-001
  createdAt: string; // ISO string
  updatedAt: string;
  channel: ChannelType;
  channelCategory?: ChannelCategory;
  orderSource?: string; // e.g. 'WhatsApp', 'Instagram', 'Kasir Toko', 'GoFood', dll.
  shippingInfo?: ShippingInfo;
  outlet: string;

  // Customer info (optional)
  customerName?: string;
  customerPhone?: string; // normalized, e.g. 628123456789

  // Items
  items: TransactionItem[];
  itemsSummary: string; // for quick display
  generalNotes?: string;

  // Calculations
  subtotal: number;
  discountType: 'nominal' | 'percent';
  discountValue: number;
  discountReason?: string;
  discountAmount: number; // calculated nominal discount
  extraFee?: number; // ongkir atau biaya tambahan
  totalAmount: number; // subtotal - discountAmount + extraFee (never negative)

  // Cost & Profit Snapshots (Never recalculated from master when master changes)
  totalHpp: number;
  grossProfit: number; // totalAmount - totalHpp
  grossMarginPct: number;

  // Status & Payment
  status: TransactionStatus;
  payment?: PaymentDetails;
  isStockDeducted?: boolean;

  // Audit & Cancellation / Refund Info
  cancellationReason?: string;
  cancelledAt?: string;
  refundReason?: string;
  refundAt?: string;
  actor: string; // 'Kasir Utama' / 'Siti Rahmawati'
}

export interface TransactionInputParams {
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
}

export interface AccountBalance {
  id: PaymentAccountType;
  name: string;
  accountNumber?: string;
  openingBalance: number;
  openingDate: string;
  openingNotes: string;
  currentBalance: number;
  isActive: boolean;
}

export interface LedgerMutation {
  id: string; // MUT-xxxx
  date: string;
  accountId: PaymentAccountType;
  accountName: string;
  type: 'masuk' | 'keluar';
  category: 'penjualan' | 'pengeluaran' | 'saldo_awal' | 'penyesuaian' | 'refund';
  amount: number;
  referenceId: string; // Transaction code or Expense ID
  description: string;
  adminFee?: number;
  balanceAfter: number;
  actor: string;
}

export type ExpenseCategory =
  | 'Bahan Baku'
  | 'Kemasan'
  | 'Operasional'
  | 'Transportasi'
  | 'Gaji'
  | 'Peralatan'
  | 'Lainnya';

export interface ExpenseRecord {
  id: string;
  date: string;
  category: ExpenseCategory;
  title: string;
  amount: number;
  paymentAccount: PaymentAccountType;
  status: 'Lunas' | 'Draft' | 'Dibatalkan';
  pic: string;
  outlet: string;
  referenceId: string;
  notes?: string;
  cancellationReason?: string;
  cancelledAt?: string;
}

// ============================================================================
// 2. INITIAL MOCK DATA
// ============================================================================

export const INITIAL_ACCOUNTS: AccountBalance[] = [
  {
    id: 'kas_tunai',
    name: 'Kas Tunai (Laci Kasir)',
    openingBalance: 0,
    openingDate: new Date().toISOString(),
    openingNotes: 'Modal awal kas tunai',
    currentBalance: 0,
    isActive: true,
  },
  {
    id: 'saldo_qris',
    name: 'Saldo QRIS Kiyaku',
    accountNumber: 'NMID: -',
    openingBalance: 0,
    openingDate: new Date().toISOString(),
    openingNotes: 'Penyelesaian digital QRIS',
    currentBalance: 0,
    isActive: true,
  },
  {
    id: 'rekening_bank',
    name: 'BCA Operasional (Bisnis)',
    accountNumber: 'BCA a/n Jajanan Kiyaku',
    openingBalance: 0,
    openingDate: new Date().toISOString(),
    openingNotes: 'Saldo awal rekening bank operasional',
    currentBalance: 0,
    isActive: true,
  },
];

// Helper to generate dynamic mock timestamps relative to today
export const createDynamicDate = (daysAgo: number, hours: number, minutes: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
};

export const INITIAL_MUTATIONS: LedgerMutation[] = [];

export const INITIAL_TRANSACTIONS: TransactionRecord[] = [];

export const INITIAL_EXPENSES: ExpenseRecord[] = [];

// ============================================================================
// 3. STORAGE & SINGLETON SERVICE WITH LOCALSTORAGE PERSISTENCE
// ============================================================================

const STORAGE_KEY_TX = 'kiyaku_transactions_v7';
const STORAGE_KEY_ACCOUNTS = 'kiyaku_accounts_v7';
const STORAGE_KEY_MUTATIONS = 'kiyaku_mutations_v7';
const STORAGE_KEY_EXPENSES = 'kiyaku_expenses_v7';

class TransactionStore {
  private transactions: TransactionRecord[] = [];
  private accounts: AccountBalance[] = [];
  private mutations: LedgerMutation[] = [];
  private expenses: ExpenseRecord[] = [];
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    try {
      const savedTx = localStorage.getItem(STORAGE_KEY_TX);
      this.transactions = savedTx ? JSON.parse(savedTx) : INITIAL_TRANSACTIONS;

      // Ensure channelCategory is populated on all records
      this.transactions = this.transactions.map((t) => ({
        ...t,
        channelCategory: t.channelCategory || getChannelCategory(t.channel),
      }));

      const savedAcc = localStorage.getItem(STORAGE_KEY_ACCOUNTS);
      this.accounts = savedAcc ? JSON.parse(savedAcc) : INITIAL_ACCOUNTS;

      const savedMut = localStorage.getItem(STORAGE_KEY_MUTATIONS);
      this.mutations = savedMut ? JSON.parse(savedMut) : INITIAL_MUTATIONS;

      const savedExp = localStorage.getItem(STORAGE_KEY_EXPENSES);
      this.expenses = savedExp ? JSON.parse(savedExp) : INITIAL_EXPENSES;
    } catch {
      this.transactions = INITIAL_TRANSACTIONS;
      this.accounts = INITIAL_ACCOUNTS;
      this.mutations = INITIAL_MUTATIONS;
      this.expenses = INITIAL_EXPENSES;
    }
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY_TX, JSON.stringify(this.transactions));
      localStorage.setItem(STORAGE_KEY_ACCOUNTS, JSON.stringify(this.accounts));
      localStorage.setItem(STORAGE_KEY_MUTATIONS, JSON.stringify(this.mutations));
      localStorage.setItem(STORAGE_KEY_EXPENSES, JSON.stringify(this.expenses));
    } catch {
      // localStorage fallback
    }
    this.notify();
  }

  public subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }

  // --- GETTERS ---
  public getTransactions(): TransactionRecord[] {
    return [...this.transactions];
  }

  public getDrafts(): TransactionRecord[] {
    return this.transactions.filter((t) => t.status === 'draft');
  }

  public getAccounts(): AccountBalance[] {
    return [...this.accounts];
  }

  public getMutations(): LedgerMutation[] {
    return [...this.mutations].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }

  public getExpenses(): ExpenseRecord[] {
    return [...this.expenses];
  }

  public getTotalBalance(): number {
    return this.accounts.reduce((sum, a) => sum + a.currentBalance, 0);
  }

  // --- ACTIONS ---

  /**
   * Normalize Indonesian phone number to E.164 (e.g. 0812... -> 62812...)
   */
  public normalizePhoneNumber(phone: string): string {
    const cleaned = phone.replace(/[^0-9]/g, '');
    if (!cleaned) return '';
    if (cleaned.startsWith('62')) return cleaned;
    if (cleaned.startsWith('0')) return '62' + cleaned.slice(1);
    return '62' + cleaned;
  }

  /**
   * Internal helper to compute normalized amounts and metadata from transaction input
   */
  private buildTransactionFields(params: TransactionInputParams) {
    const subtotal = params.items.reduce((s, it) => s + it.subtotalPrice, 0);
    const totalHpp = params.items.reduce((s, it) => s + it.subtotalHpp, 0);
    const extraFee = Math.max(0, params.extraFee || 0);

    const discType = params.discountType || 'nominal';
    const discVal = Math.max(0, params.discountValue || 0);
    let calculatedDiscount = 0;

    if (discType === 'percent') {
      const pct = Math.min(100, discVal);
      calculatedDiscount = Math.round((subtotal * pct) / 100);
    } else {
      calculatedDiscount = Math.min(subtotal, discVal);
    }

    const totalAmount = Math.max(0, subtotal - calculatedDiscount + extraFee);
    const grossProfit = totalAmount - totalHpp;
    const grossMarginPct = totalAmount > 0 ? Number(((grossProfit / totalAmount) * 100).toFixed(1)) : 0;

    const itemsSummary = params.items
      .map((it) => `${it.quantity}x ${it.productName}${it.toppings && it.toppings.length > 0 ? ` (+${it.toppings.length} top)` : ''}`)
      .join(', ');

    const normalizedPhone = params.customerPhone ? this.normalizePhoneNumber(params.customerPhone) : undefined;
    const channelCat = params.channelCategory || getChannelCategory(params.channel);

    return {
      subtotal,
      totalHpp,
      extraFee,
      discType,
      discVal,
      calculatedDiscount,
      totalAmount,
      grossProfit,
      grossMarginPct,
      itemsSummary,
      normalizedPhone,
      channelCat,
    };
  }

  /**
   * Create New Transaction or Draft
   */
  public createTransaction(params: TransactionInputParams): TransactionRecord {
    const now = params.customDate || new Date().toISOString();
    const computed = this.buildTransactionFields(params);

    const code = params.status === 'draft'
      ? `JK-DRAFT-${Math.floor(100 + Math.random() * 900)}`
      : `JK-${Date.now().toString().slice(-4)}`;

    const newRecord: TransactionRecord = {
      id: `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      code,
      createdAt: now,
      updatedAt: now,
      channel: params.channel,
      channelCategory: computed.channelCat,
      orderSource: params.orderSource || params.channel,
      shippingInfo: params.shippingInfo,
      extraFee: computed.extraFee > 0 ? computed.extraFee : undefined,
      outlet: params.outlet,
      customerName: params.customerName?.trim() || undefined,
      customerPhone: computed.normalizedPhone,
      items: params.items,
      itemsSummary: computed.itemsSummary,
      generalNotes: params.generalNotes?.trim() || undefined,
      subtotal: computed.subtotal,
      discountType: computed.discType,
      discountValue: computed.discVal,
      discountReason: params.discountReason?.trim() || undefined,
      discountAmount: computed.calculatedDiscount,
      totalAmount: computed.totalAmount,
      totalHpp: computed.totalHpp,
      grossProfit: computed.grossProfit,
      grossMarginPct: computed.grossMarginPct,
      status: params.status,
      payment: params.payment,
      actor: params.actor || 'Kasir Utama',
    };

    this.transactions.unshift(newRecord);

    // If transaction is completed right away, record account mutation!
    if (isCompletedTransaction(newRecord.status)) {
      if (newRecord.payment) {
        this.recordPaymentMutation(newRecord);
      }
    }

    this.persist();
    return newRecord;
  }

  /**
   * Update an existing Draft in place (and optionally transition it to an active/completed order)
   */
  public updateDraft(draftId: string, params: TransactionInputParams): TransactionRecord | null {
    const tx = this.transactions.find((t) => t.id === draftId && t.status === 'draft');
    if (!tx) return null;

    const now = new Date().toISOString();
    const computed = this.buildTransactionFields(params);

    tx.updatedAt = now;
    if (params.customDate) {
      tx.createdAt = params.customDate;
    }
    tx.channel = params.channel;
    tx.channelCategory = computed.channelCat;
    tx.orderSource = params.orderSource || params.channel;
    tx.shippingInfo = params.shippingInfo;
    tx.extraFee = computed.extraFee > 0 ? computed.extraFee : undefined;
    tx.outlet = params.outlet;
    tx.customerName = params.customerName?.trim() || undefined;
    tx.customerPhone = computed.normalizedPhone;
    tx.items = params.items;
    tx.itemsSummary = computed.itemsSummary;
    tx.generalNotes = params.generalNotes?.trim() || undefined;
    tx.subtotal = computed.subtotal;
    tx.discountType = computed.discType;
    tx.discountValue = computed.discVal;
    tx.discountReason = params.discountReason?.trim() || undefined;
    tx.discountAmount = computed.calculatedDiscount;
    tx.totalAmount = computed.totalAmount;
    tx.totalHpp = computed.totalHpp;
    tx.grossProfit = computed.grossProfit;
    tx.grossMarginPct = computed.grossMarginPct;
    tx.actor = params.actor || tx.actor || 'Kasir Utama';
    tx.status = params.status;

    if (params.status !== 'draft') {
      tx.code = `JK-${Date.now().toString().slice(-4)}`;
    }

    if (params.payment) {
      tx.payment = {
        ...params.payment,
        confirmedAt: params.payment.confirmedAt || now,
        confirmedBy: params.payment.confirmedBy || 'Kasir Utama',
      };
    }

    if (isCompletedTransaction(tx.status) && tx.payment) {
      this.recordPaymentMutation(tx);
    }

    this.persist();
    return tx;
  }

  /**
   * Update transaction status (e.g. from menunggu_pembayaran -> selesai)
   */
  public updateTransactionStatus(
    txId: string,
    newStatus: TransactionStatus,
    payment?: PaymentDetails
  ): boolean {
    const tx = this.transactions.find((t) => t.id === txId);
    if (!tx) return false;

    const wasCompleted = isCompletedTransaction(tx.status);
    const willBeCompleted = isCompletedTransaction(newStatus);
    const now = new Date().toISOString();

    tx.status = newStatus;
    tx.updatedAt = now;

    if (payment) {
      tx.payment = {
        ...payment,
        confirmedAt: payment.confirmedAt || now,
        confirmedBy: payment.confirmedBy || 'Kasir Utama',
      };
    }

    // If transitioned into completed, record financial ledger mutation!
    if (!wasCompleted && willBeCompleted) {
      if (tx.payment) {
        this.recordPaymentMutation(tx);
      }
    }

    this.persist();
    return true;
  }

  /**
   * Finalize a Draft into Selesai (Lunas) Transaction
   */
  public finalizeDraft(
    draftId: string,
    payment: PaymentDetails,
    updates?: Omit<TransactionInputParams, 'status' | 'payment'>
  ): TransactionRecord | null {
    if (updates) {
      return this.updateDraft(draftId, {
        ...updates,
        status: 'selesai',
        payment,
      });
    }

    const tx = this.transactions.find((t) => t.id === draftId);
    if (!tx || tx.status !== 'draft') return null;

    const now = new Date().toISOString();
    tx.status = 'selesai';
    tx.updatedAt = now;
    tx.code = `JK-${Date.now().toString().slice(-4)}`;
    tx.payment = {
      ...payment,
      confirmedAt: now,
      confirmedBy: payment.confirmedBy || 'Kasir Utama',
    };

    this.recordPaymentMutation(tx);

    this.persist();
    return tx;
  }

  /**
   * Cancel an order (Draft, Menunggu, or Selesai)
   */
  public cancelTransaction(txId: string, reason: string): boolean {
    const tx = this.transactions.find((t) => t.id === txId);
    if (!tx || tx.status === 'dibatalkan') return false;

    const wasCompleted = isCompletedTransaction(tx.status);
    tx.status = 'dibatalkan';
    tx.cancellationReason = reason;
    tx.cancelledAt = new Date().toISOString();

    // If it was already completed (lunas/selesai), we MUST reverse the balance mutation!
    if (wasCompleted && tx.payment) {
      const account = this.accounts.find((a) => a.id === tx.payment!.account);
      if (account) {
        let reverseAmount = tx.totalAmount;
        if (tx.payment.method === 'qris' && tx.payment.qrisNet) {
          reverseAmount = tx.payment.qrisNet;
        }

        account.currentBalance -= reverseAmount;

        const revMutation: LedgerMutation = {
          id: `MUT-${Date.now()}-REV`,
          date: new Date().toISOString(),
          accountId: account.id,
          accountName: account.name,
          type: 'keluar',
          category: 'penyesuaian',
          amount: reverseAmount,
          referenceId: tx.code,
          description: `Pembatalan Transaksi ${tx.code}: ${reason}`,
          balanceAfter: account.currentBalance,
          actor: 'Kasir Utama / Supervisor',
        };
        this.mutations.unshift(revMutation);
      }
    }

    this.persist();
    return true;
  }

  /**
   * Delete Draft safely
   */
  public deleteDraft(draftId: string): boolean {
    const idx = this.transactions.findIndex((t) => t.id === draftId && t.status === 'draft');
    if (idx === -1) return false;
    this.transactions.splice(idx, 1);
    this.persist();
    return true;
  }

  /**
   * Internal helper: Record incoming payment mutation into the proper account
   */
  private recordPaymentMutation(tx: TransactionRecord) {
    if (!tx.payment) return;

    const account = this.accounts.find((a) => a.id === tx.payment!.account);
    if (!account) return;

    let mutationAmount = tx.totalAmount;
    let desc = '';
    let adminFee: number | undefined = undefined;

    if (tx.payment.method === 'tunai') {
      desc = `Penerimaan Penjualan Tunai - ${tx.code}`;
      account.currentBalance += mutationAmount;
    } else if (tx.payment.method === 'qris') {
      adminFee = tx.payment.qrisAdminFee || 0;
      const net = tx.payment.qrisNet ?? Math.max(0, tx.totalAmount - adminFee);
      mutationAmount = net;
      desc = `Penerimaan QRIS - ${tx.code} (Bruto: Rp ${tx.totalAmount.toLocaleString('id-ID')}, Admin: Rp ${adminFee.toLocaleString('id-ID')})`;
      account.currentBalance += net;
    } else if (tx.payment.method === 'transfer') {
      desc = `Penerimaan Transfer Bank (${tx.payment.bankName || 'BCA'}) - ${tx.code}`;
      account.currentBalance += mutationAmount;
    }

    const mutation: LedgerMutation = {
      id: `MUT-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      date: tx.payment.confirmedAt || new Date().toISOString(),
      accountId: account.id,
      accountName: account.name,
      type: 'masuk',
      category: 'penjualan',
      amount: mutationAmount,
      adminFee,
      referenceId: tx.code,
      description: desc,
      balanceAfter: account.currentBalance,
      actor: tx.actor || 'Kasir Utama',
    };

    this.mutations.unshift(mutation);
  }

  /**
   * Record a paid expense and deduct from account
   */
  public recordExpense(data: {
    category: ExpenseCategory;
    title: string;
    amount: number;
    paymentAccount: PaymentAccountType;
    pic: string;
    outlet: string;
    notes?: string;
    customDate?: string;
  }): ExpenseRecord {
    const now = data.customDate || new Date().toISOString();
    const account = this.accounts.find((a) => a.id === data.paymentAccount);
    const expId = `EXP-${Date.now()}`;

    const newExp: ExpenseRecord = {
      id: expId,
      date: now,
      category: data.category,
      title: data.title,
      amount: data.amount,
      paymentAccount: data.paymentAccount,
      status: 'Lunas',
      pic: data.pic,
      outlet: data.outlet,
      referenceId: `REF-${Date.now().toString().slice(-4)}`,
      notes: data.notes,
    };

    this.expenses.unshift(newExp);

    if (account) {
      account.currentBalance -= data.amount;

      const mutation: LedgerMutation = {
        id: `MUT-${Date.now()}-EXP`,
        date: now,
        accountId: account.id,
        accountName: account.name,
        type: 'keluar',
        category: 'pengeluaran',
        amount: data.amount,
        referenceId: newExp.id,
        description: `Beban ${data.category}: ${data.title}`,
        balanceAfter: account.currentBalance,
        actor: data.pic || 'Siti Rahmawati',
      };

      this.mutations.unshift(mutation);
    }

    this.persist();
    return newExp;
  }

  /**
   * Cancel / Reverse an Expense
   */
  public cancelExpense(expenseId: string, reason: string): boolean {
    const exp = this.expenses.find((e) => e.id === expenseId);
    if (!exp || exp.status === 'Dibatalkan') return false;

    const account = this.accounts.find((a) => a.id === exp.paymentAccount);
    exp.status = 'Dibatalkan';
    exp.cancellationReason = reason;
    exp.cancelledAt = new Date().toISOString();

    if (account) {
      account.currentBalance += exp.amount; // Reversal refund

      const revMutation: LedgerMutation = {
        id: `MUT-${Date.now()}-EXP-REV`,
        date: new Date().toISOString(),
        accountId: account.id,
        accountName: account.name,
        type: 'masuk',
        category: 'penyesuaian',
        amount: exp.amount,
        referenceId: exp.id,
        description: `Reversal Beban: ${exp.title} (${reason})`,
        balanceAfter: account.currentBalance,
        actor: 'Siti Rahmawati (Pemilik)',
      };

      this.mutations.unshift(revMutation);
    }

    this.persist();
    return true;
  }
}

// Global Singleton
export const transactionStore = new TransactionStore();
