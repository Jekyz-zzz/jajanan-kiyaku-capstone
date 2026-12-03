export type Period = '1W' | '1M' | '3M' | '6M' | 'YTD' | '1Y';

export type DashboardPeriodMode =
  | 'hari_ini'
  | 'bulan_ini'
  | 'tahun_ini'
  | 'rentang_tanggal';

export interface DashboardPeriodFilter {
  mode: DashboardPeriodMode;
  startDate: string; // YYYY-MM-DD (local date)
  endDate: string; // YYYY-MM-DD (local date)
}

export interface MetricCardData {
  id: string;
  title: string;
  typeLabel: string;
  value: string;
  numericValue: number;
  changePercent: string;
  isPositive: boolean;
  timeAgo: string;
  sublabel: string;
  description: string;
}

export interface ChartDataPoint {
  label: string;
  shortLabel: string;
  revenue: number; // in IDR (millions)
  grossProfit: number;
  orders: number;
  isPeak?: boolean;
}

export interface RecentTransaction {
  id: string;
  code: string;
  channel: 'GoFood' | 'GrabFood' | 'ShopeeFood' | 'Dine-In' | 'Katering';
  itemsSummary: string;
  amount: number;
  time: string;
  status: 'Lunas' | 'Diproses' | 'Selesai';
  outlet: string;
}

export interface BestSellingCategory {
  id: string;
  name: string;
  portionCount: number;
  percentage: number;
  sparkline: number[]; // relative bar heights 0-100
}

export interface AIInsightItem {
  id: string;
  category: string;
  question: string;
  summary: string;
  recommendation: string;
  impact: string;
}
