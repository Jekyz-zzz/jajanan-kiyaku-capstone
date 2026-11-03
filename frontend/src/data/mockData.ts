import { Period, ChartDataPoint, RecentTransaction, BestSellingCategory, AIInsightItem } from '../types/dashboard';

export interface OutletOption {
  id: string;
  name: string;
  city: string;
}

export const OUTLETS: OutletOption[] = [
  { id: 'all', name: 'Semua Outlet (4 Outlet)', city: 'Semua Lokasi' },
  { id: 'warung_pusat', name: 'Warung Pusat Rumah', city: '-' },
  { id: 'cfd_kerkof_1', name: 'CFD Kerkof — Stand 1', city: 'CFD Kerkof' },
  { id: 'cfd_kerkof_2', name: 'CFD Kerkof — Stand 2', city: 'CFD Kerkof' },
  { id: 'cfd_ibrahim_adjie', name: 'CFD Jl. Ibrahim Adjie', city: 'Jl. Ibrahim Adjie' },
];

export const PERIOD_CHART_DATA: Record<Period, ChartDataPoint[]> = {
  '1W': [
    { label: 'Senin', shortLabel: 'Sen', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Selasa', shortLabel: 'Sel', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Rabu', shortLabel: 'Rab', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Kamis', shortLabel: 'Kam', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Jumat', shortLabel: 'Jum', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Sabtu', shortLabel: 'Sab', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Minggu', shortLabel: 'Min', revenue: 0, grossProfit: 0, orders: 0 },
  ],
  '1M': [
    { label: 'Minggu 1', shortLabel: 'M-1', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Minggu 2', shortLabel: 'M-2', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Minggu 3', shortLabel: 'M-3', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Minggu 4', shortLabel: 'M-4', revenue: 0, grossProfit: 0, orders: 0 },
  ],
  '3M': [
    { label: 'Bulan 1', shortLabel: 'B-1', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Bulan 2', shortLabel: 'B-2', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Bulan 3', shortLabel: 'B-3', revenue: 0, grossProfit: 0, orders: 0 },
  ],
  '6M': [
    { label: 'Bulan 1', shortLabel: 'B-1', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Bulan 2', shortLabel: 'B-2', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Bulan 3', shortLabel: 'B-3', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Bulan 4', shortLabel: 'B-4', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Bulan 5', shortLabel: 'B-5', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Bulan 6', shortLabel: 'B-6', revenue: 0, grossProfit: 0, orders: 0 },
  ],
  'YTD': [
    { label: 'Kuartal 1', shortLabel: 'Q1', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Kuartal 2', shortLabel: 'Q2', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Kuartal 3', shortLabel: 'Q3', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Kuartal 4', shortLabel: 'Q4', revenue: 0, grossProfit: 0, orders: 0 },
  ],
  '1Y': [
    { label: 'Semester 1', shortLabel: 'S1', revenue: 0, grossProfit: 0, orders: 0 },
    { label: 'Semester 2', shortLabel: 'S2', revenue: 0, grossProfit: 0, orders: 0 },
  ],
};

export interface ChannelContribution {
  channel: 'GoFood' | 'Dine-In POS' | 'GrabFood' | 'Katering' | 'ShopeeFood';
  amount: number;
  orders: number;
  percentage: number;
  badgeColor: string;
}

export interface DailyBreakdownRow {
  date: string;
  revenue: number;
  orders: number;
  grossProfit: number;
  topItem: string;
}

export interface ExpenseRecord {
  id: string;
  date: string;
  category: 'Bahan Baku' | 'Kemasan' | 'Operasional';
  title: string;
  amount: number;
  pic: string;
  outlet: string;
}

export interface PeriodMetrics {
  period: Period;
  periodLabel: string;
  dateRange: string;
  
  // Total Penjualan
  revenue: number; // in Rupiah
  revenueFormatted: string;
  prevRevenue: number;
  revenueGrowth: number;
  isRevenueUp: boolean;
  topOutletRevenue: string;
  topOutletName: string;
  
  // Jumlah Transaksi
  orders: number;
  ordersFormatted: string;
  prevOrders: number;
  ordersGrowth: number;
  isOrdersUp: boolean;
  avgOrderValue: number;
  peakHour: string;
  peakOrders: number;
  ordersCompleted: number;
  ordersProcessing: number;
  ordersCancelled: number;
  
  // Total Pengeluaran
  expenses: number;
  expensesFormatted: string;
  budget: number;
  budgetVariancePercent: number;
  hppAmount: number;
  hppPercent: number;
  packagingAmount: number;
  packagingPercent: number;
  operationalAmount: number;
  operationalPercent: number;
  
  // Laba Kotor
  grossProfit: number;
  grossProfitFormatted: string;
  grossMarginPercent: number;
  targetMarginPercent: number;
  netProfit: number;
  netMarginPercent: number;
  
  // Rekonsiliasi Kas
  cashRecord: number;
  cashActual: number;
  cashVariance: number;
  reconciliationStatus: 'Klop' | 'Selisih' | 'Menunggu Audit';
  lastReconciledDate: string;
  
  // Breakdown Data
  channels: ChannelContribution[];
  dailyBreakdown: DailyBreakdownRow[];
  expenseRecords: ExpenseRecord[];
  transactions: RecentTransaction[];
}

const createCleanPeriodMetrics = (period: Period, periodLabel: string, dateRange: string): PeriodMetrics => ({
  period,
  periodLabel,
  dateRange,
  revenue: 0,
  revenueFormatted: 'Rp 0',
  prevRevenue: 0,
  revenueGrowth: 0,
  isRevenueUp: false,
  topOutletRevenue: 'Rp 0',
  topOutletName: 'Warung Pusat Rumah',
  orders: 0,
  ordersFormatted: '0 Transaksi',
  prevOrders: 0,
  ordersGrowth: 0,
  isOrdersUp: false,
  avgOrderValue: 0,
  peakHour: '-',
  peakOrders: 0,
  ordersCompleted: 0,
  ordersProcessing: 0,
  ordersCancelled: 0,
  expenses: 0,
  expensesFormatted: 'Rp 0',
  budget: 0,
  budgetVariancePercent: 0,
  hppAmount: 0,
  hppPercent: 0,
  packagingAmount: 0,
  packagingPercent: 0,
  operationalAmount: 0,
  operationalPercent: 0,
  grossProfit: 0,
  grossProfitFormatted: 'Rp 0',
  grossMarginPercent: 0,
  targetMarginPercent: 60.0,
  netProfit: 0,
  netMarginPercent: 0,
  cashRecord: 0,
  cashActual: 0,
  cashVariance: 0,
  reconciliationStatus: 'Klop',
  lastReconciledDate: '-',
  channels: [],
  dailyBreakdown: [],
  expenseRecords: [],
  transactions: [],
});

export const PERIOD_METRICS: Record<Period, PeriodMetrics> = {
  '1W': createCleanPeriodMetrics('1W', '7 Hari Terakhir', '7 Hari Terakhir'),
  '1M': createCleanPeriodMetrics('1M', '30 Hari (Bulan Berjalan)', 'Bulan Ini'),
  '3M': createCleanPeriodMetrics('3M', '3 Bulan Terakhir', '3 Bulan Terakhir'),
  '6M': createCleanPeriodMetrics('6M', '6 Bulan Terakhir', '6 Bulan Terakhir'),
  'YTD': createCleanPeriodMetrics('YTD', 'Tahun Berjalan', 'Januari - Sekarang'),
  '1Y': createCleanPeriodMetrics('1Y', '1 Tahun Penuh', '1 Tahun Terakhir'),
};

export const RECENT_TRANSACTIONS: RecentTransaction[] = [];

export const BEST_SELLING_CATEGORIES: BestSellingCategory[] = [];

export const AI_INSIGHTS: AIInsightItem[] = [
  {
    id: 'insight-1',
    category: 'Sistem Siap Digunakan',
    question: 'Bagaimana status awal operasional Jajanan Kiyaku?',
    summary: 'Katalog 7 menu Kiyaku dan 4 outlet telah disiapkan tanpa transaksi aktif.',
    recommendation: 'Mulai catat transaksi penjualan perdana Anda melalui tombol Tambah Transaksi di kasir POS.',
    impact: 'Mulai merekam omzet, laba kotor, dan arus kas usaha secara otomatis.',
  },
  {
    id: 'insight-2',
    category: 'Pengaturan HPP & Harga',
    question: 'Bagaimana cara menentukan margin keuntungan produk?',
    summary: 'Harga jual awal dan HPP diset Rp 0 agar dapat disesuaikan dengan resep dan bahan baku aktual usaha Anda.',
    recommendation: 'Buka modul Produk & HPP untuk menentukan harga jual, gramatur resep, dan biaya operasional per porsi.',
    impact: 'Memastikan kalkulasi laba kotor akurat sejak hari pertama beroperasi.',
  },
  {
    id: 'insight-3',
    category: 'Monitoring Multi-Outlet',
    question: 'Bagaimana kesiapan pengelolaan outlet & CFD?',
    summary: 'Tersedia 4 titik usaha: Warung Pusat Rumah, CFD Kerkof Stand 1 & 2, serta CFD Jl. Ibrahim Adjie.',
    recommendation: 'Lengkapi alamat dan penanggung jawab di menu Kelola Outlet untuk mempermudah delegasi operasional.',
    impact: 'Laporan per outlet akan langsung terpisah rapi saat transaksi dicatat.',
  },
];
