import { Period, ChartDataPoint, RecentTransaction, BestSellingCategory, AIInsightItem } from '../types/dashboard';

export interface OutletOption {
  id: string;
  name: string;
  city: string;
}

export const OUTLETS: OutletOption[] = [
  { id: 'all', name: 'Semua Gerai (5 Cabang)', city: 'Jabodetabek' },
  { id: 'tebet', name: 'Gerai Tebet Central (Pusat)', city: 'Jakarta Selatan' },
  { id: 'senopati', name: 'Gerai Senopati Express', city: 'Jakarta Selatan' },
  { id: 'bintaro', name: 'Gerai Bintaro Sektor 9', city: 'Tangerang Selatan' },
  { id: 'kelapa_gading', name: 'Gerai Kelapa Gading Boulevard', city: 'Jakarta Utara' },
  { id: 'depok', name: 'Gerai Margonda Hub', city: 'Depok' },
];

export const PERIOD_CHART_DATA: Record<Period, ChartDataPoint[]> = {
  '1W': [
    { label: 'Senin, 22 Okt', shortLabel: 'Sen', revenue: 1.65, grossProfit: 1.03, orders: 63 },
    { label: 'Selasa, 23 Okt', shortLabel: 'Sel', revenue: 1.55, grossProfit: 0.97, orders: 59 },
    { label: 'Rabu, 24 Okt', shortLabel: 'Rab', revenue: 1.70, grossProfit: 1.06, orders: 65 },
    { label: 'Kamis, 25 Okt', shortLabel: 'Kam', revenue: 1.85, grossProfit: 1.16, orders: 71 },
    { label: 'Jumat, 26 Okt', shortLabel: 'Jum', revenue: 2.10, grossProfit: 1.31, orders: 81, isPeak: true },
    { label: 'Sabtu, 27 Okt', shortLabel: 'Sab', revenue: 1.95, grossProfit: 1.22, orders: 75 },
    { label: 'Minggu, 28 Okt', shortLabel: 'Min', revenue: 1.65, grossProfit: 1.05, orders: 64 },
  ],
  '1M': [
    { label: 'Minggu 1 (1-7 Okt)', shortLabel: 'M-1', revenue: 10.8, grossProfit: 6.76, orders: 408 },
    { label: 'Minggu 2 (8-14 Okt)', shortLabel: 'M-2', revenue: 11.5, grossProfit: 7.20, orders: 435 },
    { label: 'Minggu 3 (15-21 Okt)', shortLabel: 'M-3', revenue: 12.2, grossProfit: 7.64, orders: 461 },
    { label: 'Minggu 4 (22-28 Okt)', shortLabel: 'M-4', revenue: 14.25, grossProfit: 8.92, orders: 538, isPeak: true },
  ],
  '3M': [
    { label: 'Agustus 2026', shortLabel: 'Agu', revenue: 44.5, grossProfit: 27.85, orders: 1686 },
    { label: 'September 2026', shortLabel: 'Sep', revenue: 47.8, grossProfit: 29.92, orders: 1810 },
    { label: 'Oktober 2026 (Berjalan)', shortLabel: 'Okt', revenue: 50.5, grossProfit: 31.63, orders: 1914, isPeak: true },
  ],
  '6M': [
    { label: 'Mei 2026', shortLabel: 'Mei', revenue: 41.2, grossProfit: 25.79, orders: 1565 },
    { label: 'Juni 2026', shortLabel: 'Jun', revenue: 43.0, grossProfit: 26.92, orders: 1633 },
    { label: 'Juli 2026', shortLabel: 'Jul', revenue: 44.2, grossProfit: 27.67, orders: 1679 },
    { label: 'Agustus 2026', shortLabel: 'Agu', revenue: 44.5, grossProfit: 27.85, orders: 1686 },
    { label: 'September 2026', shortLabel: 'Sep', revenue: 47.8, grossProfit: 29.92, orders: 1810 },
    { label: 'Oktober 2026', shortLabel: 'Okt', revenue: 50.5, grossProfit: 31.63, orders: 1914, isPeak: true },
  ],
  'YTD': [
    { label: 'Kuartal 1 (Jan-Mar)', shortLabel: 'Q1', revenue: 124.0, grossProfit: 77.62, orders: 4705 },
    { label: 'Kuartal 2 (Apr-Jun)', shortLabel: 'Q2', revenue: 138.5, grossProfit: 86.70, orders: 5255 },
    { label: 'Kuartal 3 (Jul-Sep)', shortLabel: 'Q3', revenue: 152.2, grossProfit: 95.28, orders: 5775 },
    { label: 'Kuartal 4 (Berjalan)', shortLabel: 'Q4', revenue: 50.5, grossProfit: 31.63, orders: 1915, isPeak: true },
  ],
  '1Y': [
    { label: 'Tahun 2025 (Historis)', shortLabel: '2025', revenue: 433.2, grossProfit: 271.18, orders: 16440 },
    { label: 'Tahun 2026 (YTD Berjalan)', shortLabel: '2026', revenue: 548.0, grossProfit: 343.05, orders: 20800, isPeak: true },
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
  budgetVariancePercent: number; // e.g. -3.8%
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

export const PERIOD_METRICS: Record<Period, PeriodMetrics> = {
  '1M': {
    period: '1M',
    periodLabel: '30 Hari (Bulan Berjalan)',
    dateRange: '1 Okt 2026 - 28 Okt 2026',
    revenue: 48750000,
    revenueFormatted: 'Rp 48,75 Jt',
    prevRevenue: 42680000,
    revenueGrowth: 14.2,
    isRevenueUp: true,
    topOutletRevenue: 'Rp 32,50 Jt',
    topOutletName: 'Cabang Tebet (Pusat)',
    orders: 1842,
    ordersFormatted: '1.842 Transaksi',
    prevOrders: 1771,
    ordersGrowth: 3.99,
    isOrdersUp: true,
    avgOrderValue: 26466,
    peakHour: '12:00 - 14:00 WIB',
    peakOrders: 312,
    ordersCompleted: 1782,
    ordersProcessing: 42,
    ordersCancelled: 18,
    expenses: 18230000,
    expensesFormatted: 'Rp 18,23 Jt',
    budget: 20180000,
    budgetVariancePercent: -3.8,
    hppAmount: 11302600,
    hppPercent: 62.0,
    packagingAmount: 3646000,
    packagingPercent: 20.0,
    operationalAmount: 3281400,
    operationalPercent: 18.0,
    grossProfit: 30520000,
    grossProfitFormatted: 'Rp 30,52 Jt',
    grossMarginPercent: 62.6,
    targetMarginPercent: 60.0,
    netProfit: 12290000,
    netMarginPercent: 25.2,
    cashRecord: 45200000,
    cashActual: 45200000,
    cashVariance: 0,
    reconciliationStatus: 'Klop',
    lastReconciledDate: '28 Okt 2026, 15:00 WIB',
    channels: [
      { channel: 'GoFood', amount: 18525000, orders: 690, percentage: 38.0, badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { channel: 'Dine-In POS', amount: 16575000, orders: 635, percentage: 34.0, badgeColor: 'bg-purple-50 text-purple-700 border-purple-200' },
      { channel: 'GrabFood', amount: 8775000, orders: 332, percentage: 18.0, badgeColor: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
      { channel: 'Katering', amount: 4875000, orders: 185, percentage: 10.0, badgeColor: 'bg-amber-50 text-amber-700 border-amber-200' },
    ],
    dailyBreakdown: [
      { date: '28 Okt 2026', revenue: 2150000, orders: 82, grossProfit: 1345900, topItem: 'Risoles Smoked Beef Mayo' },
      { date: '27 Okt 2026', revenue: 2420000, orders: 94, grossProfit: 1514920, topItem: 'Paket Box Sultan' },
      { date: '26 Okt 2026', revenue: 2310000, orders: 88, grossProfit: 1446060, topItem: 'Dimsum Siomay Ayam' },
      { date: '25 Okt 2026', revenue: 1980000, orders: 74, grossProfit: 1239480, topItem: 'Risoles Smoked Beef Mayo' },
      { date: '24 Okt 2026', revenue: 1850000, orders: 70, grossProfit: 1158100, topItem: 'Pastel Ragout Ayam' },
      { date: '23 Okt 2026', revenue: 1720000, orders: 66, grossProfit: 1076720, topItem: 'Cireng Crispy Bumbu Rujak' },
      { date: '22 Okt 2026', revenue: 1680000, orders: 64, grossProfit: 1051680, topItem: 'Risoles Smoked Beef Mayo' },
    ],
    expenseRecords: [
      { id: 'exp-101', date: '28 Okt 2026', category: 'Bahan Baku', title: 'Belanja Daging Smoked Beef & Fillet Ayam', amount: 3450000, pic: 'Siti Rahmawati', outlet: 'Dapur Pusat Tebet' },
      { id: 'exp-102', date: '27 Okt 2026', category: 'Kemasan', title: 'Restock Box Kardus Snack & Stiker Segel', amount: 1650000, pic: 'Budi Santoso', outlet: 'Semua Gerai' },
      { id: 'exp-103', date: '26 Okt 2026', category: 'Operasional', title: 'Penggantian 4 Tabung Gas Elpiji 12kg', amount: 880000, pic: 'Agus Subekti', outlet: 'Gerai Senopati' },
      { id: 'exp-104', date: '25 Okt 2026', category: 'Bahan Baku', title: 'Minyak Goreng Sawit Curah 6 Jerigen (120L)', amount: 2100000, pic: 'Siti Rahmawati', outlet: 'Dapur Pusat Tebet' },
      { id: 'exp-105', date: '24 Okt 2026', category: 'Operasional', title: 'Tagihan Listrik & Air Dapur Produksi', amount: 1450000, pic: 'Siti Rahmawati', outlet: 'Dapur Pusat Tebet' },
    ],
    transactions: [
      { id: 'tx-1', code: 'JK-9942', channel: 'GoFood', itemsSummary: 'Paket Box Komplit Snack Sultan (8 pcs)', amount: 1950000, time: '14:38 WIB', status: 'Lunas', outlet: 'Gerai Tebet Central' },
      { id: 'tx-2', code: 'JK-9941', channel: 'GrabFood', itemsSummary: 'Risoles Smoked Beef Mayo x 25 Box', amount: 1440000, time: '14:15 WIB', status: 'Lunas', outlet: 'Gerai Senopati Express' },
      { id: 'tx-3', code: 'JK-9940', channel: 'Katering', itemsSummary: 'Katering Arisan: Pastel & Dimsum (40 pax)', amount: 3250000, time: '13:52 WIB', status: 'Lunas', outlet: 'Gerai Bintaro Sektor 9' },
      { id: 'tx-4', code: 'JK-9939', channel: 'Dine-In', itemsSummary: 'Cireng Crispy Bumbu Rujak + 2 Es Kopi', amount: 85000, time: '13:20 WIB', status: 'Lunas', outlet: 'Gerai Kelapa Gading' },
      { id: 'tx-5', code: 'JK-9938', channel: 'GoFood', itemsSummary: 'Dimsum Siomay Ayam Udang (5 Porsi)', amount: 100000, time: '12:45 WIB', status: 'Lunas', outlet: 'Gerai Tebet Central' },
    ],
  },
  '1W': {
    period: '1W',
    periodLabel: '7 Hari Terakhir',
    dateRange: '22 Okt 2026 - 28 Okt 2026',
    revenue: 12450000,
    revenueFormatted: 'Rp 12,45 Jt',
    prevRevenue: 10980000,
    revenueGrowth: 13.4,
    isRevenueUp: true,
    topOutletRevenue: 'Rp 7,85 Jt',
    topOutletName: 'Cabang Tebet (Pusat)',
    orders: 478,
    ordersFormatted: '478 Transaksi',
    prevOrders: 432,
    ordersGrowth: 10.6,
    isOrdersUp: true,
    avgOrderValue: 26046,
    peakHour: '12:00 - 14:00 WIB',
    peakOrders: 81,
    ordersCompleted: 465,
    ordersProcessing: 9,
    ordersCancelled: 4,
    expenses: 4650000,
    expensesFormatted: 'Rp 4,65 Jt',
    budget: 5100000,
    budgetVariancePercent: -8.8,
    hppAmount: 2883000,
    hppPercent: 62.0,
    packagingAmount: 930000,
    packagingPercent: 20.0,
    operationalAmount: 837000,
    operationalPercent: 18.0,
    grossProfit: 7800000,
    grossProfitFormatted: 'Rp 7,80 Jt',
    grossMarginPercent: 62.6,
    targetMarginPercent: 60.0,
    netProfit: 3150000,
    netMarginPercent: 25.3,
    cashRecord: 45200000,
    cashActual: 45200000,
    cashVariance: 0,
    reconciliationStatus: 'Klop',
    lastReconciledDate: '28 Okt 2026, 15:00 WIB',
    channels: [
      { channel: 'GoFood', amount: 4850000, orders: 186, percentage: 39.0, badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { channel: 'Dine-In POS', amount: 4230000, orders: 162, percentage: 34.0, badgeColor: 'bg-purple-50 text-purple-700 border-purple-200' },
      { channel: 'GrabFood', amount: 2240000, orders: 86, percentage: 18.0, badgeColor: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
      { channel: 'Katering', amount: 1130000, orders: 44, percentage: 9.0, badgeColor: 'bg-amber-50 text-amber-700 border-amber-200' },
    ],
    dailyBreakdown: [
      { date: '28 Okt 2026', revenue: 1650000, orders: 64, grossProfit: 1032900, topItem: 'Risoles Smoked Beef' },
      { date: '27 Okt 2026', revenue: 1950000, orders: 75, grossProfit: 1220700, topItem: 'Paket Box Sultan' },
      { date: '26 Okt 2026', revenue: 2100000, orders: 81, grossProfit: 1314600, topItem: 'Dimsum Siomay' },
      { date: '25 Okt 2026', revenue: 1850000, orders: 71, grossProfit: 1158100, topItem: 'Pastel Ragout Ayam' },
      { date: '24 Okt 2026', revenue: 1700000, orders: 65, grossProfit: 1064200, topItem: 'Cireng Bumbu Rujak' },
      { date: '23 Okt 2026', revenue: 1550000, orders: 59, grossProfit: 970300, topItem: 'Risoles Smoked Beef' },
      { date: '22 Okt 2026', revenue: 1650000, orders: 63, grossProfit: 1032900, topItem: 'Risoles Smoked Beef' },
    ],
    expenseRecords: [
      { id: 'exp-201', date: '28 Okt 2026', category: 'Bahan Baku', title: 'Belanja Smoked beef & Daging Ayam', amount: 1650000, pic: 'Siti Rahmawati', outlet: 'Dapur Pusat' },
      { id: 'exp-202', date: '27 Okt 2026', category: 'Kemasan', title: 'Dus Box Cemilan & Plastik Klip', amount: 750000, pic: 'Budi Santoso', outlet: 'Semua Gerai' },
      { id: 'exp-203', date: '25 Okt 2026', category: 'Operasional', title: 'Refill 3 Tabung Gas Elpiji 12kg', amount: 660000, pic: 'Agus Subekti', outlet: 'Gerai Tebet' },
    ],
    transactions: [
      { id: 'tx-1', code: 'JK-9942', channel: 'GoFood', itemsSummary: 'Paket Box Komplit Snack Sultan (8 pcs)', amount: 1950000, time: '14:38 WIB', status: 'Lunas', outlet: 'Gerai Tebet Central' },
      { id: 'tx-2', code: 'JK-9941', channel: 'GrabFood', itemsSummary: 'Risoles Smoked Beef Mayo x 25 Box', amount: 1440000, time: '14:15 WIB', status: 'Lunas', outlet: 'Gerai Senopati Express' },
      { id: 'tx-3', code: 'JK-9940', channel: 'Katering', itemsSummary: 'Katering Arisan: Pastel & Dimsum', amount: 3250000, time: '13:52 WIB', status: 'Lunas', outlet: 'Gerai Bintaro Sektor 9' },
    ],
  },
  '3M': {
    period: '3M',
    periodLabel: '3 Bulan Terakhir',
    dateRange: '1 Agu 2026 - 28 Okt 2026',
    revenue: 142800000,
    revenueFormatted: 'Rp 142,80 Jt',
    prevRevenue: 120500000,
    revenueGrowth: 18.5,
    isRevenueUp: true,
    topOutletRevenue: 'Rp 88,20 Jt',
    topOutletName: 'Cabang Tebet (Pusat)',
    orders: 5410,
    ordersFormatted: '5.410 Transaksi',
    prevOrders: 4720,
    ordersGrowth: 14.6,
    isOrdersUp: true,
    avgOrderValue: 26395,
    peakHour: '12:00 - 14:00 WIB',
    peakOrders: 890,
    ordersCompleted: 5250,
    ordersProcessing: 110,
    ordersCancelled: 50,
    expenses: 53400000,
    expensesFormatted: 'Rp 53,40 Jt',
    budget: 58500000,
    budgetVariancePercent: -8.7,
    hppAmount: 33108000,
    hppPercent: 62.0,
    packagingAmount: 10680000,
    packagingPercent: 20.0,
    operationalAmount: 9612000,
    operationalPercent: 18.0,
    grossProfit: 89400000,
    grossProfitFormatted: 'Rp 89,40 Jt',
    grossMarginPercent: 62.6,
    targetMarginPercent: 60.0,
    netProfit: 36000000,
    netMarginPercent: 25.2,
    cashRecord: 45200000,
    cashActual: 45200000,
    cashVariance: 0,
    reconciliationStatus: 'Klop',
    lastReconciledDate: '28 Okt 2026, 15:00 WIB',
    channels: [
      { channel: 'GoFood', amount: 54264000, orders: 2056, percentage: 38.0, badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { channel: 'Dine-In POS', amount: 48552000, orders: 1839, percentage: 34.0, badgeColor: 'bg-purple-50 text-purple-700 border-purple-200' },
      { channel: 'GrabFood', amount: 25704000, orders: 974, percentage: 18.0, badgeColor: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
      { channel: 'Katering', amount: 14280000, orders: 541, percentage: 10.0, badgeColor: 'bg-amber-50 text-amber-700 border-amber-200' },
    ],
    dailyBreakdown: [
      { date: 'Oktober 2026 (Berjalan)', revenue: 50500000, orders: 1914, grossProfit: 31613000, topItem: 'Risoles Mayo Melt' },
      { date: 'September 2026', revenue: 47800000, orders: 1810, grossProfit: 29922800, topItem: 'Dimsum Siomay Udang' },
      { date: 'Agustus 2026', revenue: 44500000, orders: 1686, grossProfit: 27857000, topItem: 'Risoles Mayo Melt' },
    ],
    expenseRecords: [
      { id: 'exp-301', date: 'Okt 2026', category: 'Bahan Baku', title: 'Akumulasi Bahan Baku Bulan Oktober', amount: 11302600, pic: 'Siti Rahmawati', outlet: 'Semua Gerai' },
      { id: 'exp-302', date: 'Sep 2026', category: 'Bahan Baku', title: 'Akumulasi Bahan Baku Bulan September', amount: 10850000, pic: 'Siti Rahmawati', outlet: 'Semua Gerai' },
      { id: 'exp-303', date: 'Agu 2026', category: 'Bahan Baku', title: 'Akumulasi Bahan Baku Bulan Agustus', amount: 10955400, pic: 'Siti Rahmawati', outlet: 'Semua Gerai' },
    ],
    transactions: [
      { id: 'tx-1', code: 'JK-9942', channel: 'GoFood', itemsSummary: 'Paket Box Komplit Snack Sultan', amount: 1950000, time: '14:38 WIB', status: 'Lunas', outlet: 'Gerai Tebet Central' },
      { id: 'tx-2', code: 'JK-9941', channel: 'GrabFood', itemsSummary: 'Risoles Smoked Beef Mayo', amount: 1440000, time: '14:15 WIB', status: 'Lunas', outlet: 'Gerai Senopati' },
    ],
  },
  '6M': {
    period: '6M',
    periodLabel: '6 Bulan Terakhir',
    dateRange: '1 Mei 2026 - 28 Okt 2026',
    revenue: 278500000,
    revenueFormatted: 'Rp 278,50 Jt',
    prevRevenue: 229800000,
    revenueGrowth: 21.2,
    isRevenueUp: true,
    topOutletRevenue: 'Rp 172,60 Jt',
    topOutletName: 'Cabang Tebet (Pusat)',
    orders: 10580,
    ordersFormatted: '10.580 Transaksi',
    prevOrders: 9120,
    ordersGrowth: 16.0,
    isOrdersUp: true,
    avgOrderValue: 26323,
    peakHour: '12:00 - 14:00 WIB',
    peakOrders: 1820,
    ordersCompleted: 10280,
    ordersProcessing: 200,
    ordersCancelled: 100,
    expenses: 104200000,
    expensesFormatted: 'Rp 104,20 Jt',
    budget: 114000000,
    budgetVariancePercent: -8.6,
    hppAmount: 64604000,
    hppPercent: 62.0,
    packagingAmount: 20840000,
    packagingPercent: 20.0,
    operationalAmount: 18756000,
    operationalPercent: 18.0,
    grossProfit: 174300000,
    grossProfitFormatted: 'Rp 174,30 Jt',
    grossMarginPercent: 62.6,
    targetMarginPercent: 60.0,
    netProfit: 70200000,
    netMarginPercent: 25.2,
    cashRecord: 45200000,
    cashActual: 45200000,
    cashVariance: 0,
    reconciliationStatus: 'Klop',
    lastReconciledDate: '28 Okt 2026, 15:00 WIB',
    channels: [
      { channel: 'GoFood', amount: 105830000, orders: 4020, percentage: 38.0, badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { channel: 'Dine-In POS', amount: 94690000, orders: 3597, percentage: 34.0, badgeColor: 'bg-purple-50 text-purple-700 border-purple-200' },
      { channel: 'GrabFood', amount: 50130000, orders: 1904, percentage: 18.0, badgeColor: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
      { channel: 'Katering', amount: 27850000, orders: 1059, percentage: 10.0, badgeColor: 'bg-amber-50 text-amber-700 border-amber-200' },
    ],
    dailyBreakdown: [
      { date: 'Oktober 2026', revenue: 50500000, orders: 1914, grossProfit: 31613000, topItem: 'Risoles Mayo' },
      { date: 'September 2026', revenue: 47800000, orders: 1810, grossProfit: 29922800, topItem: 'Dimsum Siomay' },
      { date: 'Agustus 2026', revenue: 44500000, orders: 1686, grossProfit: 27857000, topItem: 'Risoles Mayo' },
      { date: 'Juli 2026', revenue: 44200000, orders: 1679, grossProfit: 27669200, topItem: 'Pastel Ragout' },
      { date: 'Juni 2026', revenue: 43000000, orders: 1633, grossProfit: 26918000, topItem: 'Risoles Mayo' },
      { date: 'Mei 2026', revenue: 41200000, orders: 1565, grossProfit: 25791200, topItem: 'Cireng Crispy' },
    ],
    expenseRecords: [
      { id: 'exp-601', date: 'Semester 2', category: 'Bahan Baku', title: 'Total Belanja Bahan Baku 6 Bulan', amount: 64604000, pic: 'Siti Rahmawati', outlet: 'Dapur Pusat' },
      { id: 'exp-602', date: 'Semester 2', category: 'Kemasan', title: 'Total Kemasan Dus & Plastik 6 Bulan', amount: 20840000, pic: 'Budi Santoso', outlet: 'Semua Gerai' },
    ],
    transactions: [
      { id: 'tx-1', code: 'JK-9942', channel: 'GoFood', itemsSummary: 'Paket Box Komplit Snack Sultan', amount: 1950000, time: '14:38 WIB', status: 'Lunas', outlet: 'Gerai Tebet Central' },
    ],
  },
  'YTD': {
    period: 'YTD',
    periodLabel: 'Tahun Berjalan 2026',
    dateRange: '1 Jan 2026 - 28 Okt 2026',
    revenue: 465200000,
    revenueFormatted: 'Rp 465,20 Jt',
    prevRevenue: 372700000,
    revenueGrowth: 24.8,
    isRevenueUp: true,
    topOutletRevenue: 'Rp 288,40 Jt',
    topOutletName: 'Cabang Tebet (Pusat)',
    orders: 17650,
    ordersFormatted: '17.650 Transaksi',
    prevOrders: 14800,
    ordersGrowth: 19.3,
    isOrdersUp: true,
    avgOrderValue: 26357,
    peakHour: '12:00 - 14:00 WIB',
    peakOrders: 3200,
    ordersCompleted: 17150,
    ordersProcessing: 320,
    ordersCancelled: 180,
    expenses: 174100000,
    expensesFormatted: 'Rp 174,10 Jt',
    budget: 190000000,
    budgetVariancePercent: -8.4,
    hppAmount: 107942000,
    hppPercent: 62.0,
    packagingAmount: 34820000,
    packagingPercent: 20.0,
    operationalAmount: 31338000,
    operationalPercent: 18.0,
    grossProfit: 291100000,
    grossProfitFormatted: 'Rp 291,10 Jt',
    grossMarginPercent: 62.6,
    targetMarginPercent: 60.0,
    netProfit: 117200000,
    netMarginPercent: 25.2,
    cashRecord: 45200000,
    cashActual: 45200000,
    cashVariance: 0,
    reconciliationStatus: 'Klop',
    lastReconciledDate: '28 Okt 2026, 15:00 WIB',
    channels: [
      { channel: 'GoFood', amount: 176776000, orders: 6707, percentage: 38.0, badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { channel: 'Dine-In POS', amount: 158168000, orders: 6001, percentage: 34.0, badgeColor: 'bg-purple-50 text-purple-700 border-purple-200' },
      { channel: 'GrabFood', amount: 83736000, orders: 3177, percentage: 18.0, badgeColor: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
      { channel: 'Katering', amount: 46520000, orders: 1765, percentage: 10.0, badgeColor: 'bg-amber-50 text-amber-700 border-amber-200' },
    ],
    dailyBreakdown: [
      { date: 'Kuartal 3 (Jul-Sep)', revenue: 152200000, orders: 5775, grossProfit: 95277200, topItem: 'Risoles Smoked Beef Mayo' },
      { date: 'Kuartal 2 (Apr-Jun)', revenue: 138500000, orders: 5255, grossProfit: 86701000, topItem: 'Dimsum Siomay Ayam Udang' },
      { date: 'Kuartal 1 (Jan-Mar)', revenue: 124000000, orders: 4705, grossProfit: 77624000, topItem: 'Risoles Smoked Beef Mayo' },
    ],
    expenseRecords: [
      { id: 'exp-ytd-1', date: 'Tahun 2026', category: 'Bahan Baku', title: 'Belanja Bahan Baku YTD', amount: 107942000, pic: 'Siti Rahmawati', outlet: 'Dapur Pusat Tebet' },
      { id: 'exp-ytd-2', date: 'Tahun 2026', category: 'Kemasan', title: 'Belanja Kemasan Dus & Kantong YTD', amount: 34820000, pic: 'Budi Santoso', outlet: 'Semua Gerai' },
    ],
    transactions: [
      { id: 'tx-1', code: 'JK-9942', channel: 'GoFood', itemsSummary: 'Paket Box Komplit Snack Sultan', amount: 1950000, time: '14:38 WIB', status: 'Lunas', outlet: 'Gerai Tebet Central' },
    ],
  },
  '1Y': {
    period: '1Y',
    periodLabel: '1 Tahun Penuh',
    dateRange: 'Nov 2025 - Okt 2026',
    revenue: 548000000,
    revenueFormatted: 'Rp 548,00 Jt',
    prevRevenue: 433200000,
    revenueGrowth: 26.5,
    isRevenueUp: true,
    topOutletRevenue: 'Rp 340,50 Jt',
    topOutletName: 'Cabang Tebet (Pusat)',
    orders: 20800,
    ordersFormatted: '20.800 Transaksi',
    prevOrders: 16440,
    ordersGrowth: 26.5,
    isOrdersUp: true,
    avgOrderValue: 26346,
    peakHour: '12:00 - 14:00 WIB',
    peakOrders: 3900,
    ordersCompleted: 20200,
    ordersProcessing: 400,
    ordersCancelled: 200,
    expenses: 205000000,
    expensesFormatted: 'Rp 205,00 Jt',
    budget: 225000000,
    budgetVariancePercent: -8.9,
    hppAmount: 127100000,
    hppPercent: 62.0,
    packagingAmount: 41000000,
    packagingPercent: 20.0,
    operationalAmount: 36900000,
    operationalPercent: 18.0,
    grossProfit: 343000000,
    grossProfitFormatted: 'Rp 343,00 Jt',
    grossMarginPercent: 62.6,
    targetMarginPercent: 60.0,
    netProfit: 138000000,
    netMarginPercent: 25.2,
    cashRecord: 45200000,
    cashActual: 45200000,
    cashVariance: 0,
    reconciliationStatus: 'Klop',
    lastReconciledDate: '28 Okt 2026, 15:00 WIB',
    channels: [
      { channel: 'GoFood', amount: 208240000, orders: 7904, percentage: 38.0, badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
      { channel: 'Dine-In POS', amount: 186320000, orders: 7072, percentage: 34.0, badgeColor: 'bg-purple-50 text-purple-700 border-purple-200' },
      { channel: 'GrabFood', amount: 98640000, orders: 3744, percentage: 18.0, badgeColor: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
      { channel: 'Katering', amount: 54800000, orders: 2080, percentage: 10.0, badgeColor: 'bg-amber-50 text-amber-700 border-amber-200' },
    ],
    dailyBreakdown: [
      { date: 'Tahun 2026 (YTD)', revenue: 465200000, orders: 17650, grossProfit: 291215200, topItem: 'Risoles Smoked Beef Mayo' },
      { date: 'Nov - Des 2025', revenue: 82800000, orders: 3150, grossProfit: 51832800, topItem: 'Pastel Ragout Ayam' },
    ],
    expenseRecords: [
      { id: 'exp-1y-1', date: '1 Tahun', category: 'Bahan Baku', title: 'Akumulasi Bahan Baku 1 Tahun', amount: 127100000, pic: 'Siti Rahmawati', outlet: 'Dapur Pusat' },
      { id: 'exp-1y-2', date: '1 Tahun', category: 'Kemasan', title: 'Akumulasi Kemasan 1 Tahun', amount: 41000000, pic: 'Budi Santoso', outlet: 'Semua Gerai' },
    ],
    transactions: [
      { id: 'tx-1', code: 'JK-9942', channel: 'GoFood', itemsSummary: 'Paket Box Komplit Snack Sultan', amount: 1950000, time: '14:38 WIB', status: 'Lunas', outlet: 'Gerai Tebet Central' },
    ],
  },
};

export const RECENT_TRANSACTIONS: RecentTransaction[] = PERIOD_METRICS['1M'].transactions;

export const BEST_SELLING_CATEGORIES: BestSellingCategory[] = [
  {
    id: 'cat-1',
    name: 'Risoles & Pastel Ragout',
    portionCount: 1480,
    percentage: 42.5,
    sparkline: [25, 40, 35, 65, 80, 95, 75, 100],
  },
  {
    id: 'cat-2',
    name: 'Dimsum Kukus & Goreng',
    portionCount: 1120,
    percentage: 31.8,
    sparkline: [30, 45, 50, 70, 60, 85, 90, 80],
  },
  {
    id: 'cat-3',
    name: 'Gorengan Gurih & Cireng',
    portionCount: 890,
    percentage: 16.4,
    sparkline: [20, 30, 40, 35, 55, 65, 70, 75],
  },
  {
    id: 'cat-4',
    name: 'Minuman Kopi Aren & Teh',
    portionCount: 420,
    percentage: 9.3,
    sparkline: [15, 25, 30, 45, 50, 60, 55, 65],
  },
];

export const AI_INSIGHTS: AIInsightItem[] = [
  {
    id: 'insight-1',
    category: 'Optimasi Menu & Margin',
    question: 'Bagaimana tren margin kotor menu camilan Kiyaku dalam 3 bulan terakhir?',
    summary: 'Margin kotor camilan gurih naik 4.2% menjadi 62.6% berkat negosiasi supplier tepung terigu & minyak kelapa sawit curah.',
    recommendation: 'Jadikan Risoles Mayo & Dimsum bundling utama menu GoFood/GrabFood untuk mendongkrak average basket size hingga Rp 85.000.',
    impact: 'Potensi penambahan laba bersih +Rp 4.200.000 / bulan',
  },
  {
    id: 'insight-2',
    category: 'Manajemen Stok & Bahan Baku',
    question: 'Berapa proyeksi kebutuhan bahan baku risoles & kulit lumpia akhir pekan ini?',
    summary: 'Diproyeksikan peningkatan pesanan snack box sebesar 28% karena momen gajian dan event akhir pekan di area Tebet & Senopati.',
    recommendation: 'Restock 45 kg daging smoked beef dan 80 pak kulit lumpia sebelum Jumat pukul 10:00 WIB agar tidak kehabisan stok saat jam sibuk.',
    impact: 'Mencegah potensi kehilangan omzet senilai Rp 6.800.000',
  },
  {
    id: 'insight-3',
    category: 'Analisis Beban & Efisiensi',
    question: 'Bagaimana efisiensi operasional gerai Tebet vs Senopati bulan ini?',
    summary: 'Beban operasional gerai Senopati turun 5.9% berkat pengalihan jam shift masak efisien dari 3 shift menjadi 2 shift intan.',
    recommendation: 'Terapkan SOP jadwal penggorengan batch cerdas yang sama pada gerai Kelapa Gading untuk menekan konsumsi gas elpiji & minyak.',
    impact: 'Penghematan biaya operasional Rp 2.150.000 / gerai',
  },
];
