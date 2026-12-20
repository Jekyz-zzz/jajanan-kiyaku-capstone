import { expensesApi, reportsApi, transactionsApi } from '../services/api';
import { ProductItem, INITIAL_PRODUCTS } from './productHppData';
import { calculateTransactionSummary } from '../utils/transactionCalculations';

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
      return {
        label: 'Dibatalkan',
        badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200/80',
        bgClass: 'bg-rose-500',
        dotColor: '#F43F5E',
      };
    case 'refund':
      return {
        label: 'Refund',
        badgeClass: 'bg-orange-50 text-orange-700 border border-orange-200/80',
        bgClass: 'bg-orange-500',
        dotColor: '#F97316',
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
  /** Set when the item came from a pasted WhatsApp order and needs cashier review. */
  aiReview?: { reason: string; unresolved: boolean };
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

export interface RefundTransactionResult {
  ok: boolean;
  error?: string;
  transaction?: TransactionRecord;
  mutation?: LedgerMutation;
  refundAmount?: number;
  qrisAdminFeeNote?: number;
}

const ALLOWED_STATUS_TRANSITIONS: Record<TransactionStatus, ReadonlySet<TransactionStatus>> = {
  draft: new Set(['draft', 'menunggu_pembayaran', 'diproses', 'selesai', 'lunas', 'dibatalkan']),
  menunggu_pembayaran: new Set(['diproses', 'selesai', 'lunas', 'dibatalkan']),
  diproses: new Set(['selesai', 'lunas', 'dibatalkan']),
  selesai: new Set([]),
  lunas: new Set([]),
  dibatalkan: new Set([]),
  refund: new Set([]),
};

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
    const subtotalRaw = params.items.reduce((s, it) => s + (it.subtotalPrice || 0), 0);
    const rawExtraFee = params.extraFee ?? 0;
    const discType = params.discountType || 'nominal';
    const rawDiscVal = params.discountValue ?? 0;

    if (rawExtraFee < 0) {
      throw new Error('Biaya tambahan / ongkir tidak boleh bernilai negatif.');
    }
    if (rawDiscVal < 0) {
      throw new Error('Diskon tidak boleh bernilai negatif.');
    }
    if (discType === 'percent' && rawDiscVal > 100) {
      throw new Error('Diskon persentase tidak boleh melebihi 100%.');
    }
    if (discType === 'nominal' && rawDiscVal > subtotalRaw) {
      throw new Error('Diskon nominal tidak boleh melebihi subtotal pesanan.');
    }

    const summary = calculateTransactionSummary({
      items: params.items,
      discountType: discType,
      discountValue: rawDiscVal,
      extraFee: rawExtraFee,
    });

    const itemsSummary = params.items
      .map((it) => `${it.quantity}x ${it.productName}${it.toppings && it.toppings.length > 0 ? ` (+${it.toppings.length} top)` : ''}`)
      .join(', ');

    const normalizedPhone = params.customerPhone ? this.normalizePhoneNumber(params.customerPhone) : undefined;
    const channelCat = params.channelCategory || getChannelCategory(params.channel);

    return {
      subtotal: summary.subtotal,
      totalHpp: summary.totalHpp,
      extraFee: summary.extraFee,
      discType: summary.discountType,
      discVal: summary.discountValue,
      calculatedDiscount: summary.discountAmount,
      totalAmount: summary.totalAmount,
      grossProfit: summary.grossProfit,
      grossMarginPct: summary.grossMarginPct,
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

    const effectivePayment = computed.totalAmount > 0 ? params.payment : undefined;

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
      payment: effectivePayment,
      actor: params.actor || 'Kasir Utama',
    };

    this.transactions.unshift(newRecord);

    // Only create account ledger mutation when transaction is completed and net amount > Rp0
    if (isCompletedTransaction(newRecord.status) && newRecord.totalAmount > 0 && newRecord.payment) {
      this.recordPaymentMutation(newRecord);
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

    if (computed.totalAmount <= 0) {
      tx.payment = undefined;
    } else if (params.payment) {
      tx.payment = {
        ...params.payment,
        confirmedAt: params.payment.confirmedAt || now,
        confirmedBy: params.payment.confirmedBy || 'Kasir Utama',
      };
    }

    if (isCompletedTransaction(tx.status) && tx.totalAmount > 0 && tx.payment) {
      this.recordPaymentMutation(tx);
    }

    this.persist();
    return tx;
  }

  /**
   * Update transaction status (e.g. from menunggu_pembayaran -> diproses -> selesai)
   * Enforces valid lifecycle transitions:
   * - Final states ('dibatalkan', 'refund', 'selesai', 'lunas') cannot transition via this method.
   * - Cancellations must go through cancelTransaction(); refunds through refundTransaction().
   */
  public updateTransactionStatus(
    txId: string,
    newStatus: TransactionStatus,
    payment?: PaymentDetails
  ): boolean {
    const tx = this.transactions.find((t) => t.id === txId);
    if (!tx) return false;

    const allowed = ALLOWED_STATUS_TRANSITIONS[tx.status];
    if (!allowed || !allowed.has(newStatus)) {
      return false;
    }

    const wasCompleted = isCompletedTransaction(tx.status);
    const willBeCompleted = isCompletedTransaction(newStatus);
    if (wasCompleted) {
      return false;
    }

    const effectivePayment =
      tx.totalAmount <= 0
        ? undefined
        : payment
        ? {
            ...payment,
            confirmedAt: payment.confirmedAt || new Date().toISOString(),
            confirmedBy: payment.confirmedBy || 'Kasir Utama',
          }
        : tx.payment;

    if (willBeCompleted && tx.totalAmount > 0 && !effectivePayment) {
      return false;
    }

    const now = new Date().toISOString();
    tx.status = newStatus;
    tx.updatedAt = now;
    tx.payment = effectivePayment;

    // Record incoming payment mutation once when transitioning to completed with totalAmount > Rp0
    if (willBeCompleted && tx.totalAmount > 0 && tx.payment) {
      this.recordPaymentMutation(tx);
    }

    this.persist();
    return true;
  }

  /**
   * Finalize a Draft into Selesai (Lunas) Transaction
   */
  public finalizeDraft(
    draftId: string,
    payment?: PaymentDetails,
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
    if (tx.totalAmount <= 0) {
      tx.payment = undefined;
    } else if (payment) {
      tx.payment = {
        ...payment,
        confirmedAt: now,
        confirmedBy: payment.confirmedBy || 'Kasir Utama',
      };
      this.recordPaymentMutation(tx);
    }

    this.persist();
    return tx;
  }

  /**
   * Cancel an order (Draft, Menunggu, Diproses, or Selesai)
   */
  public cancelTransaction(txId: string, reason: string): boolean {
    const tx = this.transactions.find((t) => t.id === txId);
    if (!tx || tx.status === 'dibatalkan' || tx.status === 'refund') return false;

    const trimmedReason = reason.trim();
    if (!trimmedReason) return false;

    const wasCompleted = isCompletedTransaction(tx.status);
    const now = new Date().toISOString();
    tx.status = 'dibatalkan';
    tx.updatedAt = now;
    tx.cancellationReason = trimmedReason;
    tx.cancelledAt = now;

    // Reverse account mutation only if completed transaction actually had > Rp0 cash movement
    if (wasCompleted && tx.payment && tx.totalAmount > 0) {
      const account = this.accounts.find((a) => a.id === tx.payment!.account);
      if (account) {
        let reverseAmount = tx.totalAmount;
        if (tx.payment.method === 'qris') {
          reverseAmount =
            tx.payment.qrisNet ??
            Math.max(0, tx.totalAmount - Math.max(0, tx.payment.qrisAdminFee || 0));
        }

        if (reverseAmount > 0) {
          account.currentBalance -= reverseAmount;

          const revMutation: LedgerMutation = {
            id: `MUT-${Date.now()}-REV`,
            date: now,
            accountId: account.id,
            accountName: account.name,
            type: 'keluar',
            category: 'penyesuaian',
            amount: reverseAmount,
            referenceId: tx.code,
            description: `Pembatalan Transaksi ${tx.code}: ${trimmedReason}`,
            balanceAfter: account.currentBalance,
            actor: 'Kasir Utama / Supervisor',
          };
          this.mutations.unshift(revMutation);
        }
      }
    }

    this.persist();
    return true;
  }

  /**
   * Full refund of a completed paid transaction through its original payment method & account.
   * Preserves historical transaction items/amounts and prevents duplicate refund mutations.
   */
  public refundTransaction(txId: string, reason: string): RefundTransactionResult {
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      return { ok: false, error: 'Alasan refund wajib diisi.' };
    }

    const tx = this.transactions.find((t) => t.id === txId);
    if (!tx) {
      return { ok: false, error: 'Transaksi tidak ditemukan.' };
    }

    if (tx.status === 'refund') {
      return { ok: false, error: 'Transaksi sudah pernah direfund dan bersifat final.' };
    }

    if (!isCompletedTransaction(tx.status)) {
      return {
        ok: false,
        error: 'Refund hanya dapat dilakukan untuk transaksi yang sudah selesai dibayar.',
      };
    }

    if (!tx.payment || tx.totalAmount <= 0) {
      return {
        ok: false,
        error: 'Transaksi tidak memiliki pembayaran dana berhasil yang dapat direfund.',
      };
    }

    const account = this.accounts.find((a) => a.id === tx.payment!.account);
    if (!account) {
      return {
        ok: false,
        error: 'Akun pembayaran asal transaksi tidak ditemukan.',
      };
    }

    const now = new Date().toISOString();
    const refundAmount = tx.totalAmount;
    const qrisAdminFee =
      tx.payment.method === 'qris' ? Math.max(0, tx.payment.qrisAdminFee || 0) : 0;

    account.currentBalance -= refundAmount;

    const methodLabel =
      tx.payment.method === 'tunai'
        ? 'Tunai'
        : tx.payment.method === 'qris'
        ? 'QRIS'
        : `Transfer (${tx.payment.bankName || 'Bank'})`;

    const description =
      tx.payment.method === 'qris' && qrisAdminFee > 0
        ? `Refund Penuh QRIS - ${tx.code} (Dana kembali penuh: Rp ${refundAmount.toLocaleString('id-ID')}; Biaya Admin QRIS awal: Rp ${qrisAdminFee.toLocaleString('id-ID')}) | Alasan: ${trimmedReason}`
        : `Refund Penuh ${methodLabel} - ${tx.code}: ${trimmedReason}`;

    const refundMutation: LedgerMutation = {
      id: `MUT-${Date.now()}-${Math.floor(100 + Math.random() * 900)}-REFUND`,
      date: now,
      accountId: account.id,
      accountName: account.name,
      type: 'keluar',
      category: 'refund',
      amount: refundAmount,
      adminFee: qrisAdminFee > 0 ? qrisAdminFee : undefined,
      referenceId: tx.code,
      description,
      balanceAfter: account.currentBalance,
      actor: 'Kasir Utama / Supervisor',
    };

    this.mutations.unshift(refundMutation);

    tx.status = 'refund';
    tx.refundReason = trimmedReason;
    tx.refundAt = now;
    tx.updatedAt = now;

    this.persist();

    return {
      ok: true,
      transaction: tx,
      mutation: refundMutation,
      refundAmount,
      qrisAdminFeeNote: qrisAdminFee > 0 ? qrisAdminFee : undefined,
    };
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
    if (!tx.payment || tx.totalAmount <= 0) return;

    const account = this.accounts.find((a) => a.id === tx.payment!.account);
    if (!account) return;

    let mutationAmount = tx.totalAmount;
    let desc = '';
    let adminFee: number | undefined = undefined;

    if (tx.payment.method === 'tunai') {
      desc = `Penerimaan Penjualan Tunai - ${tx.code}`;
    } else if (tx.payment.method === 'qris') {
      adminFee = tx.payment.qrisAdminFee || 0;
      const net = tx.payment.qrisNet ?? Math.max(0, tx.totalAmount - adminFee);
      mutationAmount = net;
      desc = `Penerimaan QRIS - ${tx.code} (Bruto: Rp ${tx.totalAmount.toLocaleString('id-ID')}, Admin: Rp ${adminFee.toLocaleString('id-ID')})`;
    } else if (tx.payment.method === 'transfer') {
      desc = `Penerimaan Transfer Bank (${tx.payment.bankName || 'BCA'}) - ${tx.code}`;
    }

    if (mutationAmount <= 0) return;

    account.currentBalance += mutationAmount;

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

  public getAccountUsageInfo(accountId: PaymentAccountType | string): {
    isUsed: boolean;
    mutationCount: number;
    expenseCount: number;
    isSystemAccount: boolean;
  } {
    const isSystemAccount = this.accounts.some((a) => a.id === accountId);
    const mutationCount = this.mutations.filter((m) => m.accountId === accountId).length;
    const expenseCount = this.expenses.filter((e) => e.paymentAccount === accountId).length;
    return {
      isUsed: mutationCount > 0 || expenseCount > 0,
      mutationCount,
      expenseCount,
      isSystemAccount,
    };
  }

  public deleteAccountSafe(accountId: PaymentAccountType | string): {
    ok: boolean;
    blockedByRelation?: boolean;
    mutationCount?: number;
    error?: string;
  } {
    const account = this.accounts.find((a) => a.id === accountId);
    if (!account) {
      return { ok: false, error: 'Akun keuangan tidak ditemukan.' };
    }
    const usage = this.getAccountUsageInfo(accountId);
    if (usage.isUsed || usage.isSystemAccount) {
      return {
        ok: false,
        blockedByRelation: true,
        mutationCount: usage.mutationCount,
        error: usage.isUsed
          ? `Akun ${account.name} masih memiliki ${usage.mutationCount} riwayat mutasi dan tidak dapat dihapus.`
          : `Akun ${account.name} adalah akun keuangan utama sistem dan tidak dapat dihapus.`,
      };
    }
    return { ok: false, blockedByRelation: true, error: 'Akun sistem tidak dapat dihapus.' };
  }

  public async syncFromBackend(isAdminPusat = false): Promise<void> {
    const [txRes, expRes] = await Promise.all([
      transactionsApi.list({ limit: 100, transactionType: 'SALE' }),
      expensesApi.list({ limit: 100 }),
    ]);

    const mapAccountType = (code?: string): PaymentAccountType => {
      const upper = String(code || '').toUpperCase();
      if (upper.includes('QRIS')) return 'saldo_qris';
      if (upper.includes('BANK') || upper.includes('BCA') || upper.includes('BRI') || upper.includes('TRANSFER')) {
        return 'rekening_bank';
      }
      return 'kas_tunai';
    };

    const mapStatus = (status: string): TransactionStatus => {
      if (status === 'COMPLETED') return 'selesai';
      if (status === 'CANCELLED') return 'dibatalkan';
      return 'draft';
    };

    if (Array.isArray(txRes.items)) {
      this.transactions = txRes.items.map((t: any): TransactionRecord => {
        const gross = Number(t.grossAmountExact ?? 0);
        const shipping = Number(t.shippingFeeExact ?? 0);
        const createdIso = t.transactionDate || t.createdAt || new Date().toISOString();
        return {
          id: String(t.id),
          code: t.transactionNumber,
          createdAt: createdIso,
          updatedAt: t.updatedAt || createdIso,
          channel: (t.salesChannelName || t.salesChannelCode || 'Offline Store') as ChannelType,
          channelCategory: getChannelCategory(t.salesChannelName || t.salesChannelCode),
          orderSource: t.salesChannelName || t.salesChannelCode || 'Offline Store',
          outlet: t.outletName || t.outletCode || '-',
          items: [],
          itemsSummary: t.notes || t.transactionNumber,
          generalNotes: t.notes ?? undefined,
          subtotal: gross - shipping,
          discountType: 'nominal',
          discountValue: 0,
          discountAmount: 0,
          extraFee: shipping,
          totalAmount: gross,
          totalHpp: 0,
          grossProfit: Number(t.netAmountExact ?? gross),
          grossMarginPct: 0,
          status: mapStatus(t.status),
          payment: (() => {
            const pmCode = String(t.paymentMethodCode || '').toUpperCase();
            if (pmCode === 'QRIS') return { method: 'qris' as PaymentMethod, account: 'saldo_qris' as PaymentAccountType };
            if (pmCode === 'BANK_TRANSFER' || pmCode === 'TRANSFER') {
              return { method: 'transfer' as PaymentMethod, account: 'rekening_bank' as PaymentAccountType };
            }
            return { method: 'tunai' as PaymentMethod, account: 'kas_tunai' as PaymentAccountType };
          })(),
          actor: String(t.createdBy || 'System'),
        };
      });
    }

    if (Array.isArray(expRes.items)) {
      this.expenses = expRes.items.map((e: any): ExpenseRecord => ({
        id: String(e.id),
        date: String(e.transactionDate || e.createdAt || new Date().toISOString()).slice(0, 10),
        category: (e.expenseCategoryName || 'Operasional') as ExpenseCategory,
        title: e.notes || e.expenseCategoryName || e.transactionNumber,
        amount: Number(e.grossAmountExact ?? 0),
        paymentAccount: e.fundingSource === 'EXTERNAL' ? 'kas_tunai' : mapAccountType(e.sourceAccountId),
        status: e.status === 'COMPLETED' ? 'Lunas' : e.status === 'CANCELLED' ? 'Dibatalkan' : 'Draft',
        pic: String(e.createdBy || 'System'),
        outlet: e.outletName || e.outletCode || '-',
        referenceId: e.transactionNumber,
        notes: e.notes ?? undefined,
      }));
    }

    if (isAdminPusat) {
      try {
        const finRes = await reportsApi.financial({ limit: 100 });
        if (Array.isArray(finRes.balances) && finRes.balances.length > 0) {
          this.accounts = finRes.balances.map((b: any): AccountBalance => ({
            id: mapAccountType(b.accountCode),
            name: b.accountName,
            accountNumber: b.accountCode,
            openingBalance: 0,
            openingDate: new Date().toISOString().slice(0, 10),
            openingNotes: `Saldo resmi database (${b.accountCode})`,
            currentBalance: Number(b.currentBalanceExact ?? 0),
            isActive: true,
          }));
        }
        if (Array.isArray(finRes.mutations)) {
          this.mutations = finRes.mutations.map((m: any): LedgerMutation => ({
            id: String(m.id),
            date: String(m.createdAt || new Date().toISOString()).slice(0, 10),
            accountId: mapAccountType(m.accountCode),
            accountName: m.accountCode,
            type: m.movementType === 'IN' ? 'masuk' : 'keluar',
            category:
              m.transactionTypeCode === 'EXPENSE'
                ? 'pengeluaran'
                : m.transactionTypeCode === 'BALANCE_ADJUSTMENT'
                ? 'penyesuaian'
                : 'penjualan',
            amount: Number(m.amountExact ?? 0),
            referenceId: m.transactionNumber,
            description: m.reversalOfTransactionId
              ? `Reversal #${m.reversalOfTransactionId} (${m.transactionNumber})`
              : `${m.transactionTypeCode} ${m.transactionNumber}`,
            balanceAfter: 0,
            actor: 'System',
          }));
        }
      } catch {
        // Keep existing balances/mutations if financial endpoint unavailable
      }
    }

    this.persist();
  }
}

// Global Singleton
export const transactionStore = new TransactionStore();
