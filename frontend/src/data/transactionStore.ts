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

  // Audit & Cancellation / Refund Info
  cancellationReason?: string;
  cancelledAt?: string;
  refundReason?: string;
  refundAt?: string;
  actor: string; // 'Kasir Utama' / 'Siti Rahmawati'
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
    openingBalance: 5000000,
    openingDate: '2026-10-01T08:00:00Z',
    openingNotes: 'Modal kas kecil awal bulan Oktober 2026',
    currentBalance: 12450000,
    isActive: true,
  },
  {
    id: 'saldo_qris',
    name: 'Saldo QRIS Kiyaku',
    accountNumber: 'NMID: ID1020340982341',
    openingBalance: 0,
    openingDate: '2026-10-01T08:00:00Z',
    openingNotes: 'Penyelesaian digital QRIS Bank Indonesia',
    currentBalance: 18620000,
    isActive: true,
  },
  {
    id: 'rekening_bank',
    name: 'BCA Operasional (Bisnis)',
    accountNumber: 'BCA 872-049-1122 a/n Jajanan Kiyaku',
    openingBalance: 10000000,
    openingDate: '2026-10-01T08:00:00Z',
    openingNotes: 'Saldo pembukaan rekening giro operasional',
    currentBalance: 14130000,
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

export const INITIAL_MUTATIONS: LedgerMutation[] = [
  {
    id: 'MUT-TODAY-01',
    date: createDynamicDate(0, 14, 16),
    accountId: 'saldo_qris',
    accountName: 'Saldo QRIS Kiyaku',
    type: 'masuk',
    category: 'penjualan',
    amount: 79440,
    adminFee: 560,
    referenceId: 'JK-1048',
    description: 'Penerimaan QRIS - JK-1048 (Bruto: Rp 80.000, Admin: Rp 560)',
    balanceAfter: 18620000,
    actor: 'Kasir Gerai Tebet',
  },
  {
    id: 'MUT-TODAY-02',
    date: createDynamicDate(0, 13, 42),
    accountId: 'kas_tunai',
    accountName: 'Kas Tunai (Laci Kasir)',
    type: 'masuk',
    category: 'penjualan',
    amount: 78000,
    referenceId: 'JK-1047',
    description: 'Penerimaan Penjualan Tunai - JK-1047',
    balanceAfter: 12540000,
    actor: 'Kasir Senopati',
  },
  {
    id: 'MUT-TODAY-03',
    date: createDynamicDate(0, 12, 21),
    accountId: 'rekening_bank',
    accountName: 'BCA Operasional (Bisnis)',
    type: 'masuk',
    category: 'penjualan',
    amount: 210000,
    referenceId: 'JK-1046',
    description: 'Penerimaan Transfer Bank (BCA) - JK-1046',
    balanceAfter: 14130000,
    actor: 'Kasir Gerai Tebet',
  },
  {
    id: 'MUT-TODAY-04',
    date: createDynamicDate(0, 10, 15),
    accountId: 'kas_tunai',
    accountName: 'Kas Tunai (Laci Kasir)',
    type: 'keluar',
    category: 'pengeluaran',
    amount: 150000,
    referenceId: 'REF-EXP-02',
    description: 'Beban Transportasi: Bensin & Tol Distribusi Frozen Food Gerai',
    balanceAfter: 12462000,
    actor: 'Budi Santoso',
  },
  {
    id: 'MUT-TODAY-05',
    date: createDynamicDate(0, 9, 31),
    accountId: 'kas_tunai',
    accountName: 'Kas Tunai (Laci Kasir)',
    type: 'masuk',
    category: 'penjualan',
    amount: 39000,
    referenceId: 'JK-1042',
    description: 'Penerimaan Penjualan Tunai - JK-1042',
    balanceAfter: 12612000,
    actor: 'Kasir Gerai Tebet',
  },
  {
    id: 'MUT-TODAY-06',
    date: createDynamicDate(0, 8, 30),
    accountId: 'kas_tunai',
    accountName: 'Kas Tunai (Laci Kasir)',
    type: 'keluar',
    category: 'pengeluaran',
    amount: 440000,
    referenceId: 'REF-EXP-01',
    description: 'Beban Operasional: Refill 2 Tabung Gas Elpiji 12kg',
    balanceAfter: 12573000,
    actor: 'Agus Subekti',
  },
  {
    id: 'MUT-YEST-01',
    date: createDynamicDate(1, 14, 0),
    accountId: 'kas_tunai',
    accountName: 'Kas Tunai (Laci Kasir)',
    type: 'keluar',
    category: 'pengeluaran',
    amount: 550000,
    referenceId: 'REF-EXP-04',
    description: 'Beban Kemasan: Dus Box Cemilan & Plastik Klip Kiyaku',
    balanceAfter: 13013000,
    actor: 'Budi Santoso',
  },
  {
    id: 'MUT-YEST-02',
    date: createDynamicDate(1, 9, 30),
    accountId: 'rekening_bank',
    accountName: 'BCA Operasional (Bisnis)',
    type: 'keluar',
    category: 'pengeluaran',
    amount: 1250000,
    referenceId: 'REF-EXP-03',
    description: 'Beban Bahan Baku: Belanja Daging Smoked Beef & Fillet Ayam Segar',
    balanceAfter: 13920000,
    actor: 'Siti Rahmawati',
  },
  {
    id: 'MUT-INIT-001',
    date: createDynamicDate(30, 8, 0),
    accountId: 'kas_tunai',
    accountName: 'Kas Tunai (Laci Kasir)',
    type: 'masuk',
    category: 'saldo_awal',
    amount: 5000000,
    referenceId: 'OPENING-CASH',
    description: 'Pencatatan Saldo Awal Kas Tunai',
    balanceAfter: 5000000,
    actor: 'Siti Rahmawati (Pemilik)',
  },
  {
    id: 'MUT-INIT-002',
    date: createDynamicDate(30, 8, 0),
    accountId: 'rekening_bank',
    accountName: 'BCA Operasional (Bisnis)',
    type: 'masuk',
    category: 'saldo_awal',
    amount: 10000000,
    referenceId: 'OPENING-BANK',
    description: 'Pencatatan Saldo Awal Rekening Bank BCA',
    balanceAfter: 10000000,
    actor: 'Siti Rahmawati (Pemilik)',
  },
];

export const INITIAL_TRANSACTIONS: TransactionRecord[] = [
  // --- TRANSAKSI HARI INI ---
  {
    id: 'tx-today-1',
    code: 'JK-1048',
    createdAt: createDynamicDate(0, 14, 15),
    updatedAt: createDynamicDate(0, 14, 15),
    channel: 'Online Store',
    channelCategory: 'Online Store',
    orderSource: 'WhatsApp',
    outlet: 'Gerai Tebet Central (Pusat)',
    customerName: 'Nadia Safira',
    customerPhone: '6281289123456',
    itemsSummary: '4x Risoles Smoked Beef Mayo Melt, 2x Es Kopi Susu Aren Kiyaku',
    generalNotes: 'Minta saus sambal ekstra, diantar ke kantor',
    items: [
      {
        productId: 'prod-1',
        productName: 'Risoles Smoked Beef Mayo Melt',
        category: 'Camilan',
        productKind: 'fixed',
        salesUnit: 'pcs',
        quantity: 4,
        unitPrice: 12500,
        unitHpp: 3200,
        subtotalPrice: 50000,
        subtotalHpp: 12800,
      },
      {
        productId: 'prod-8',
        productName: 'Es Kopi Susu Aren Kiyaku',
        category: 'Minuman',
        productKind: 'fixed',
        salesUnit: 'gelas',
        quantity: 2,
        unitPrice: 18500,
        unitHpp: 4800,
        subtotalPrice: 37000,
        subtotalHpp: 9600,
      },
    ],
    subtotal: 87000,
    discountType: 'nominal',
    discountValue: 7000,
    discountReason: 'Promo Pelanggan Setia WA',
    discountAmount: 7000,
    totalAmount: 80000,
    totalHpp: 22400,
    grossProfit: 57600,
    grossMarginPct: 72.0,
    status: 'selesai',
    payment: {
      method: 'qris',
      account: 'saldo_qris',
      qrisGross: 80000,
      qrisAdminFee: 560,
      qrisNet: 79440,
      confirmedAt: createDynamicDate(0, 14, 16),
      confirmedBy: 'Kasir Gerai Tebet',
    },
    actor: 'Kasir Gerai Tebet',
  },
  {
    id: 'tx-today-2',
    code: 'JK-1047',
    createdAt: createDynamicDate(0, 13, 40),
    updatedAt: createDynamicDate(0, 13, 40),
    channel: 'Offline Store',
    channelCategory: 'Offline Store',
    orderSource: 'Dine-In',
    outlet: 'Gerai Senopati Express',
    customerName: 'Bpk. Hendra (Meja 03)',
    customerPhone: '628176543210',
    itemsSummary: '3x Dimsum Ayam Udang Siomay, 2x Es Kopi Susu Aren Kiyaku',
    items: [
      {
        productId: 'prod-2',
        productName: 'Dimsum Ayam Udang Siomay (4 pcs)',
        category: 'Camilan',
        productKind: 'fixed',
        salesUnit: 'porsi',
        quantity: 3,
        unitPrice: 16000,
        unitHpp: 5800,
        subtotalPrice: 48000,
        subtotalHpp: 17400,
      },
      {
        productId: 'prod-8',
        productName: 'Es Kopi Susu Aren Kiyaku',
        category: 'Minuman',
        productKind: 'fixed',
        salesUnit: 'gelas',
        quantity: 2,
        unitPrice: 15000,
        unitHpp: 4800,
        subtotalPrice: 30000,
        subtotalHpp: 9600,
      },
    ],
    subtotal: 78000,
    discountType: 'nominal',
    discountValue: 0,
    discountAmount: 0,
    totalAmount: 78000,
    totalHpp: 27000,
    grossProfit: 51000,
    grossMarginPct: 65.4,
    status: 'selesai',
    payment: {
      method: 'tunai',
      account: 'kas_tunai',
      cashReceived: 100000,
      cashChange: 22000,
      confirmedAt: createDynamicDate(0, 13, 42),
      confirmedBy: 'Kasir Senopati',
    },
    actor: 'Kasir Senopati',
  },
  {
    id: 'tx-today-3',
    code: 'JK-1046',
    createdAt: createDynamicDate(0, 12, 20),
    updatedAt: createDynamicDate(0, 12, 20),
    channel: 'Online Store',
    channelCategory: 'Online Store',
    orderSource: 'GoFood',
    outlet: 'Gerai Tebet Central (Pusat)',
    customerName: 'Anindya Putri',
    customerPhone: '6281298765432',
    itemsSummary: '10x Risoles Smoked Beef Mayo Melt, 5x Dimsum Ayam Udang Siomay',
    items: [
      {
        productId: 'prod-1',
        productName: 'Risoles Smoked Beef Mayo Melt',
        category: 'Camilan',
        productKind: 'fixed',
        salesUnit: 'pcs',
        quantity: 10,
        unitPrice: 12500,
        unitHpp: 3200,
        subtotalPrice: 125000,
        subtotalHpp: 32000,
      },
      {
        productId: 'prod-2',
        productName: 'Dimsum Ayam Udang Siomay (4 pcs)',
        category: 'Camilan',
        productKind: 'fixed',
        salesUnit: 'porsi',
        quantity: 5,
        unitPrice: 20000,
        unitHpp: 5800,
        subtotalPrice: 100000,
        subtotalHpp: 29000,
      },
    ],
    subtotal: 225000,
    discountType: 'nominal',
    discountValue: 15000,
    discountReason: 'Voucher GoFood Mantap',
    discountAmount: 15000,
    totalAmount: 210000,
    totalHpp: 61000,
    grossProfit: 149000,
    grossMarginPct: 71.0,
    status: 'selesai',
    payment: {
      method: 'transfer',
      account: 'rekening_bank',
      bankName: 'BCA',
      bankRef: 'GOF-TX-88219',
      confirmedAt: createDynamicDate(0, 12, 21),
      confirmedBy: 'Kasir Gerai Tebet',
    },
    actor: 'Kasir Gerai Tebet',
  },
  {
    id: 'tx-today-4',
    code: 'JK-1045',
    createdAt: createDynamicDate(0, 11, 35),
    updatedAt: createDynamicDate(0, 11, 35),
    channel: 'Offline Store',
    channelCategory: 'Offline Store',
    orderSource: 'Takeaway',
    outlet: 'Gerai Bintaro Sektor 9',
    customerName: 'Rizky Firmansyah',
    customerPhone: '6285711223344',
    itemsSummary: '2x Cireng Crispy Bumbu Rujak Pedas, 2x Pastel Ragout Ayam Telur Sayur',
    items: [
      {
        productId: 'prod-4',
        productName: 'Cireng Crispy Bumbu Rujak Pedas',
        category: 'Camilan',
        productKind: 'fixed',
        salesUnit: 'porsi',
        quantity: 2,
        unitPrice: 12000,
        unitHpp: 4200,
        subtotalPrice: 24000,
        subtotalHpp: 8400,
      },
      {
        productId: 'prod-3',
        productName: 'Pastel Ragout Ayam Telur Sayur',
        category: 'Camilan',
        productKind: 'fixed',
        salesUnit: 'pcs',
        quantity: 2,
        unitPrice: 8500,
        unitHpp: 3300,
        subtotalPrice: 17000,
        subtotalHpp: 6600,
      },
    ],
    subtotal: 41000,
    discountType: 'nominal',
    discountValue: 0,
    discountAmount: 0,
    totalAmount: 41000,
    totalHpp: 15000,
    grossProfit: 26000,
    grossMarginPct: 63.4,
    status: 'selesai',
    payment: {
      method: 'qris',
      account: 'saldo_qris',
      qrisGross: 41000,
      qrisAdminFee: 287,
      qrisNet: 40713,
      confirmedAt: createDynamicDate(0, 11, 36),
      confirmedBy: 'Kasir Bintaro',
    },
    actor: 'Kasir Bintaro',
  },
  {
    id: 'tx-today-5',
    code: 'JK-1044',
    createdAt: createDynamicDate(0, 10, 50),
    updatedAt: createDynamicDate(0, 10, 50),
    channel: 'Online Store',
    channelCategory: 'Online Store',
    orderSource: 'Instagram',
    shippingInfo: {
      deliveryMethod: 'delivery',
      address: 'Jl. Radio Dalam No. 14, Kebayoran Baru',
      notes: 'Kirim via kurir instan siang ini',
      extraFee: 10000,
    },
    outlet: 'Gerai Senopati Express',
    customerName: 'Karin Anggraeni',
    customerPhone: '6287812345678',
    itemsSummary: '5x Risoles Smoked Beef Mayo Melt',
    generalNotes: 'Packaging box pita ulang tahun',
    items: [
      {
        productId: 'prod-1',
        productName: 'Risoles Smoked Beef Mayo Melt',
        category: 'Camilan',
        productKind: 'fixed',
        salesUnit: 'pcs',
        quantity: 5,
        unitPrice: 12500,
        unitHpp: 3200,
        subtotalPrice: 62500,
        subtotalHpp: 16000,
      },
    ],
    subtotal: 62500,
    discountType: 'nominal',
    discountValue: 0,
    discountAmount: 0,
    extraFee: 10000,
    totalAmount: 72500,
    totalHpp: 16000,
    grossProfit: 56500,
    grossMarginPct: 77.9,
    status: 'diproses',
    actor: 'Admin Online',
  },
  {
    id: 'tx-today-6',
    code: 'JK-1043',
    createdAt: createDynamicDate(0, 10, 15),
    updatedAt: createDynamicDate(0, 10, 15),
    channel: 'Online Store',
    channelCategory: 'Online Store',
    orderSource: 'WhatsApp',
    shippingInfo: {
      deliveryMethod: 'pickup',
      notes: 'Akan diambil jam 15:30 WIB sore',
    },
    outlet: 'Gerai Tebet Central (Pusat)',
    customerName: 'Ibu Melati (Pesanan Kantor)',
    customerPhone: '6281311223344',
    itemsSummary: '15x Risoles Smoked Beef Mayo Melt, 10x Pastel Ragout Ayam',
    generalNotes: 'Pisahkan kemasan per 5 pcs dalam box',
    items: [
      {
        productId: 'prod-1',
        productName: 'Risoles Smoked Beef Mayo Melt',
        category: 'Camilan',
        productKind: 'fixed',
        salesUnit: 'pcs',
        quantity: 15,
        unitPrice: 12500,
        unitHpp: 3200,
        subtotalPrice: 187500,
        subtotalHpp: 48000,
      },
      {
        productId: 'prod-3',
        productName: 'Pastel Ragout Ayam Telur Sayur',
        category: 'Camilan',
        productKind: 'fixed',
        salesUnit: 'pcs',
        quantity: 10,
        unitPrice: 11000,
        unitHpp: 3300,
        subtotalPrice: 110000,
        subtotalHpp: 33000,
      },
    ],
    subtotal: 297500,
    discountType: 'nominal',
    discountValue: 20000,
    discountReason: 'Diskon Box Jumbo Kantor',
    discountAmount: 20000,
    totalAmount: 277500,
    totalHpp: 81000,
    grossProfit: 196500,
    grossMarginPct: 70.8,
    status: 'menunggu_pembayaran',
    actor: 'Admin Online',
  },
  {
    id: 'tx-today-7',
    code: 'JK-1042',
    createdAt: createDynamicDate(0, 9, 30),
    updatedAt: createDynamicDate(0, 9, 30),
    channel: 'Offline Store',
    channelCategory: 'Offline Store',
    orderSource: 'Dine-In',
    outlet: 'Gerai Tebet Central (Pusat)',
    customerName: 'Dimas Kurniawan',
    itemsSummary: '2x Cireng Crispy Bumbu Rujak Pedas, 1x Es Kopi Susu Aren Kiyaku',
    items: [
      {
        productId: 'prod-4',
        productName: 'Cireng Crispy Bumbu Rujak Pedas',
        category: 'Camilan',
        productKind: 'fixed',
        salesUnit: 'porsi',
        quantity: 2,
        unitPrice: 12000,
        unitHpp: 4200,
        subtotalPrice: 24000,
        subtotalHpp: 8400,
      },
      {
        productId: 'prod-8',
        productName: 'Es Kopi Susu Aren Kiyaku',
        category: 'Minuman',
        productKind: 'fixed',
        salesUnit: 'gelas',
        quantity: 1,
        unitPrice: 15000,
        unitHpp: 4800,
        subtotalPrice: 15000,
        subtotalHpp: 4800,
      },
    ],
    subtotal: 39000,
    discountType: 'nominal',
    discountValue: 0,
    discountAmount: 0,
    totalAmount: 39000,
    totalHpp: 13200,
    grossProfit: 25800,
    grossMarginPct: 66.2,
    status: 'selesai',
    payment: {
      method: 'tunai',
      account: 'kas_tunai',
      cashReceived: 50000,
      cashChange: 11000,
      confirmedAt: createDynamicDate(0, 9, 31),
      confirmedBy: 'Kasir Gerai Tebet',
    },
    actor: 'Kasir Gerai Tebet',
  },
  {
    id: 'tx-today-8',
    code: 'JK-DRAFT-01',
    createdAt: createDynamicDate(0, 9, 0),
    updatedAt: createDynamicDate(0, 9, 0),
    channel: 'Offline Store',
    channelCategory: 'Offline Store',
    orderSource: 'Dine-In',
    outlet: 'Gerai Tebet Central (Pusat)',
    customerName: 'Meja 04 (Bpk. Surya)',
    customerPhone: '628176543210',
    itemsSummary: '1x Seblak Komplit Prasmanan Kiyaku (Cuanki Lidah x2, Tulang Ayam x1)',
    generalNotes: 'Kuah level 3 ekstra pedas, daun jeruk banyak',
    items: [
      {
        productId: 'prod-7',
        productName: 'Seblak Komplit Prasmanan Kiyaku',
        category: 'Makanan',
        productKind: 'topping',
        salesUnit: 'porsi',
        quantity: 1,
        unitPrice: 12000,
        unitHpp: 6840,
        subtotalPrice: 12000,
        subtotalHpp: 6840,
        toppings: [
          {
            id: 'top-1',
            name: 'Cuanki Lidah Kering (2 pcs)',
            unit: 'porsi',
            quantity: 2,
            sellingPrice: 2500,
            hpp: 800,
            subtotalPrice: 5000,
            subtotalHpp: 1600,
          },
          {
            id: 'top-2',
            name: 'Tulang Ayam Gurih (80g)',
            unit: 'porsi',
            quantity: 1,
            sellingPrice: 7000,
            hpp: 2240,
            subtotalPrice: 7000,
            subtotalHpp: 2240,
          },
        ],
      },
    ],
    subtotal: 12000,
    discountType: 'nominal',
    discountValue: 0,
    discountAmount: 0,
    totalAmount: 12000,
    totalHpp: 6840,
    grossProfit: 5160,
    grossMarginPct: 43.0,
    status: 'draft',
    actor: 'Kasir Utama',
  },

  // --- TRANSAKSI KEMARIN (Untuk Pembanding Perubahan Hari Sebelumnya) ---
  {
    id: 'tx-yest-1',
    code: 'JK-1035',
    createdAt: createDynamicDate(1, 16, 20),
    updatedAt: createDynamicDate(1, 16, 20),
    channel: 'Offline Store',
    channelCategory: 'Offline Store',
    orderSource: 'Dine-In',
    outlet: 'Gerai Senopati Express',
    customerName: 'Maya Indriani',
    customerPhone: '6281233445566',
    itemsSummary: '6x Risoles Smoked Beef Mayo Melt, 2x Es Kopi Susu Aren Kiyaku',
    items: [
      {
        productId: 'prod-1',
        productName: 'Risoles Smoked Beef Mayo Melt',
        category: 'Camilan',
        productKind: 'fixed',
        salesUnit: 'pcs',
        quantity: 6,
        unitPrice: 9500,
        unitHpp: 3200,
        subtotalPrice: 57000,
        subtotalHpp: 19200,
      },
      {
        productId: 'prod-8',
        productName: 'Es Kopi Susu Aren Kiyaku',
        category: 'Minuman',
        productKind: 'fixed',
        salesUnit: 'gelas',
        quantity: 2,
        unitPrice: 15000,
        unitHpp: 4800,
        subtotalPrice: 30000,
        subtotalHpp: 9600,
      },
    ],
    subtotal: 87000,
    discountType: 'nominal',
    discountValue: 0,
    discountAmount: 0,
    totalAmount: 87000,
    totalHpp: 28800,
    grossProfit: 58200,
    grossMarginPct: 66.9,
    status: 'selesai',
    payment: {
      method: 'qris',
      account: 'saldo_qris',
      qrisGross: 87000,
      qrisAdminFee: 609,
      qrisNet: 86391,
      confirmedAt: createDynamicDate(1, 16, 22),
      confirmedBy: 'Kasir Senopati',
    },
    actor: 'Kasir Senopati',
  },
  {
    id: 'tx-yest-2',
    code: 'JK-1034',
    createdAt: createDynamicDate(1, 14, 45),
    updatedAt: createDynamicDate(1, 14, 45),
    channel: 'Online Store',
    channelCategory: 'Online Store',
    orderSource: 'GrabFood',
    outlet: 'Gerai Tebet Central (Pusat)',
    customerName: 'Bagus Prakoso',
    customerPhone: '628567890123',
    itemsSummary: '8x Risoles Smoked Beef Mayo Melt, 4x Dimsum Ayam Udang Siomay',
    items: [
      {
        productId: 'prod-1',
        productName: 'Risoles Smoked Beef Mayo Melt',
        category: 'Camilan',
        productKind: 'fixed',
        salesUnit: 'pcs',
        quantity: 8,
        unitPrice: 12500,
        unitHpp: 3200,
        subtotalPrice: 100000,
        subtotalHpp: 25600,
      },
      {
        productId: 'prod-2',
        productName: 'Dimsum Ayam Udang Siomay (4 pcs)',
        category: 'Camilan',
        productKind: 'fixed',
        salesUnit: 'porsi',
        quantity: 4,
        unitPrice: 20000,
        unitHpp: 5800,
        subtotalPrice: 80000,
        subtotalHpp: 23200,
      },
    ],
    subtotal: 180000,
    discountType: 'nominal',
    discountValue: 10000,
    discountReason: 'Voucher GrabFood Diskon',
    discountAmount: 10000,
    totalAmount: 170000,
    totalHpp: 48800,
    grossProfit: 121200,
    grossMarginPct: 71.3,
    status: 'selesai',
    payment: {
      method: 'transfer',
      account: 'rekening_bank',
      bankName: 'BCA',
      bankRef: 'GRB-TX-99120',
      confirmedAt: createDynamicDate(1, 14, 46),
      confirmedBy: 'Kasir Gerai Tebet',
    },
    actor: 'Kasir Gerai Tebet',
  },
  {
    id: 'tx-yest-3',
    code: 'JK-1033',
    createdAt: createDynamicDate(1, 12, 10),
    updatedAt: createDynamicDate(1, 12, 10),
    channel: 'Offline Store',
    channelCategory: 'Offline Store',
    orderSource: 'Kasir Toko',
    outlet: 'Gerai Bintaro Sektor 9',
    customerName: 'Ibu Ratna',
    customerPhone: '6281388776655',
    itemsSummary: '10x Pastel Ragout Ayam Telur Sayur',
    items: [
      {
        productId: 'prod-3',
        productName: 'Pastel Ragout Ayam Telur Sayur',
        category: 'Camilan',
        productKind: 'fixed',
        salesUnit: 'pcs',
        quantity: 10,
        unitPrice: 8500,
        unitHpp: 3300,
        subtotalPrice: 85000,
        subtotalHpp: 33000,
      },
    ],
    subtotal: 85000,
    discountType: 'nominal',
    discountValue: 5000,
    discountReason: 'Diskon Belanja Siang',
    discountAmount: 5000,
    totalAmount: 80000,
    totalHpp: 33000,
    grossProfit: 47000,
    grossMarginPct: 58.8,
    status: 'selesai',
    payment: {
      method: 'tunai',
      account: 'kas_tunai',
      cashReceived: 100000,
      cashChange: 20000,
      confirmedAt: createDynamicDate(1, 12, 12),
      confirmedBy: 'Kasir Bintaro',
    },
    actor: 'Kasir Bintaro',
  },
];

export const INITIAL_EXPENSES: ExpenseRecord[] = [
  {
    id: 'exp-today-1',
    date: createDynamicDate(0, 8, 30),
    category: 'Operasional',
    title: 'Refill 2 Tabung Gas Elpiji 12kg',
    amount: 440000,
    paymentAccount: 'kas_tunai',
    status: 'Lunas',
    pic: 'Agus Subekti',
    outlet: 'Gerai Tebet Central (Pusat)',
    referenceId: 'OP-GAS-001',
    notes: 'Gas operasional kompor kuah & penggorengan gerai',
  },
  {
    id: 'exp-today-2',
    date: createDynamicDate(0, 10, 15),
    category: 'Transportasi',
    title: 'Bensin & Tol Distribusi Frozen Food Gerai',
    amount: 150000,
    paymentAccount: 'kas_tunai',
    status: 'Lunas',
    pic: 'Budi Santoso',
    outlet: 'Semua Gerai',
    referenceId: 'TR-DIS-002',
    notes: 'Antar stok risoles dan dimsum beku dari Tebet ke Bintaro & Senopati',
  },
  {
    id: 'exp-yesterday-1',
    date: createDynamicDate(1, 9, 30),
    category: 'Bahan Baku',
    title: 'Belanja Daging Smoked Beef & Fillet Ayam Segar',
    amount: 1250000,
    paymentAccount: 'rekening_bank',
    status: 'Lunas',
    pic: 'Siti Rahmawati',
    outlet: 'Dapur Pusat Tebet',
    referenceId: 'PO-BB-1028',
    notes: 'Transfer vendor Frozen Food Prima',
  },
  {
    id: 'exp-yesterday-2',
    date: createDynamicDate(1, 14, 0),
    category: 'Kemasan',
    title: 'Dus Box Cemilan & Plastik Klip Kiyaku',
    amount: 550000,
    paymentAccount: 'kas_tunai',
    status: 'Lunas',
    pic: 'Budi Santoso',
    outlet: 'Semua Gerai',
    referenceId: 'PO-KM-1027',
    notes: 'Pembelian tunai distributor percetakan kemasan',
  },
  {
    id: 'exp-3days-1',
    date: createDynamicDate(3, 11, 20),
    category: 'Operasional',
    title: 'Tagihan Listrik PLN & Air PDAM Gerai Tebet',
    amount: 1150000,
    paymentAccount: 'rekening_bank',
    status: 'Lunas',
    pic: 'Siti Rahmawati',
    outlet: 'Gerai Tebet Central (Pusat)',
    referenceId: 'OP-UTIL-1025',
    notes: 'Pembayaran rutin tagihan utilitas operasional bulanan',
  },
  {
    id: 'exp-5days-1',
    date: createDynamicDate(5, 16, 45),
    category: 'Peralatan',
    title: 'Penggantian Termostat Deep Fryer Otomatis',
    amount: 320000,
    paymentAccount: 'kas_tunai',
    status: 'Lunas',
    pic: 'Agus Subekti',
    outlet: 'Gerai Senopati Express',
    referenceId: 'EQ-REP-1023',
    notes: 'Perbaikan teknisi resmi alat penggorengan',
  },
  {
    id: 'exp-6days-1',
    date: createDynamicDate(6, 17, 0),
    category: 'Gaji',
    title: 'Insentif & Uang Makan Mingguan Kasir Part-Time',
    amount: 750000,
    paymentAccount: 'kas_tunai',
    status: 'Lunas',
    pic: 'Siti Rahmawati',
    outlet: 'Semua Gerai',
    referenceId: 'HR-INS-1022',
    notes: 'Insentif shift akhir pekan 3 gerai',
  },
  {
    id: 'exp-12days-1',
    date: createDynamicDate(12, 10, 0),
    category: 'Lainnya',
    title: 'Perpanjangan Domain & Server Web Menu Online',
    amount: 280000,
    paymentAccount: 'rekening_bank',
    status: 'Lunas',
    pic: 'Siti Rahmawati',
    outlet: 'Dapur Pusat Tebet',
    referenceId: 'IT-SUB-1016',
    notes: 'Langganan tahunan cloud hosting sistem kasir',
  },
];

// ============================================================================
// 3. STORAGE & SINGLETON SERVICE WITH LOCALSTORAGE PERSISTENCE
// ============================================================================

const STORAGE_KEY_TX = 'kiyaku_transactions_v5';
const STORAGE_KEY_ACCOUNTS = 'kiyaku_accounts_v5';
const STORAGE_KEY_MUTATIONS = 'kiyaku_mutations_v5';
const STORAGE_KEY_EXPENSES = 'kiyaku_expenses_v5';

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
   * Create New Transaction or Draft
   */
  public createTransaction(params: {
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
  }): TransactionRecord {
    const now = params.customDate || new Date().toISOString();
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

    const code = params.status === 'draft'
      ? `JK-DRAFT-${Math.floor(100 + Math.random() * 900)}`
      : `JK-${Date.now().toString().slice(-4)}`;

    const normalizedPhone = params.customerPhone ? this.normalizePhoneNumber(params.customerPhone) : undefined;
    const channelCat = params.channelCategory || getChannelCategory(params.channel);

    const newRecord: TransactionRecord = {
      id: `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      code,
      createdAt: now,
      updatedAt: now,
      channel: params.channel,
      channelCategory: channelCat,
      orderSource: params.orderSource || params.channel,
      shippingInfo: params.shippingInfo,
      extraFee: extraFee > 0 ? extraFee : undefined,
      outlet: params.outlet,
      customerName: params.customerName?.trim() || undefined,
      customerPhone: normalizedPhone,
      items: params.items,
      itemsSummary,
      generalNotes: params.generalNotes?.trim() || undefined,
      subtotal,
      discountType: discType,
      discountValue: discVal,
      discountReason: params.discountReason?.trim() || undefined,
      discountAmount: calculatedDiscount,
      totalAmount,
      totalHpp,
      grossProfit,
      grossMarginPct,
      status: params.status,
      payment: params.payment,
      actor: params.actor || 'Kasir Utama',
    };

    this.transactions.unshift(newRecord);

    // If transaction is completed right away, record account mutation!
    if (isCompletedTransaction(newRecord.status) && newRecord.payment) {
      this.recordPaymentMutation(newRecord);
    }

    this.persist();
    return newRecord;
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
    if (!wasCompleted && willBeCompleted && tx.payment) {
      this.recordPaymentMutation(tx);
    }

    this.persist();
    return true;
  }

  /**
   * Finalize a Draft into Selesai (Lunas) Transaction
   */
  public finalizeDraft(draftId: string, payment: PaymentDetails): TransactionRecord | null {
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
