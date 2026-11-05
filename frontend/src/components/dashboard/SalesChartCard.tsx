import React, { useState } from 'react';
import { 
  BarChart2, 
  TrendingUp, 
  ArrowUpRight, 
  HelpCircle,
  Activity,
  Calendar,
  X
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  Cell 
} from 'recharts';
import { Period, ChartDataPoint } from '../../types/dashboard';
import { PERIOD_CHART_DATA, PERIOD_METRICS } from '../../data/mockData';
import { useOutletStore } from '../../hooks/useOutletStore';

interface SalesChartCardProps {
  onOpenLedgerModal: () => void;
  selectedPeriod?: Period;
  onPeriodChange?: (period: Period) => void;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
}

const CustomTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const data: ChartDataPoint = payload[0].payload;
    const fullRevenue = Math.round(data.revenue * 1_000_000);
    const fullProfit = Math.round(data.grossProfit * 1_000_000);
    const margin = data.revenue > 0 ? ((data.grossProfit / data.revenue) * 100).toFixed(1) : '0';

    return (
      <div className="bg-white text-[#1C1635] p-3.5 rounded-2xl shadow-xl border border-slate-200/80 text-xs font-['Plus_Jakarta_Sans'] min-w-[210px] pointer-events-none z-50">
        <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 mb-2">
          <span className="font-bold text-[#1C1635] tracking-tight">{data.label}</span>
          {data.isPeak && (
            <span className="bg-[#6C47FF] text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md">
              Tertinggi
            </span>
          )}
        </div>
        <div className="space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Total Penjualan:</span>
            <span className="font-bold text-[#6C47FF] tabular-nums">
              Rp {fullRevenue.toLocaleString('id-ID')}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Laba Kotor:</span>
            <span className="font-bold text-emerald-600 tabular-nums">
              Rp {fullProfit.toLocaleString('id-ID')}
              <span className="text-[10px] text-emerald-700 font-normal ml-1">({margin}%)</span>
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Jumlah Transaksi:</span>
            <span className="font-semibold text-slate-800 tabular-nums">
              {data.orders.toLocaleString('id-ID')} transaksi
            </span>
          </div>
        </div>
        <div className="mt-2 pt-1 border-t border-slate-800 text-[9.5px] text-slate-400 text-center">
          Klik batang untuk mengunci detail
        </div>
      </div>
    );
  }
  return null;
};

export const SalesChartCard: React.FC<SalesChartCardProps> = ({ 
  onOpenLedgerModal,
  selectedPeriod: externalPeriod,
  onPeriodChange
}) => {
  const [internalPeriod, setInternalPeriod] = useState<Period>('1M');
  const [chartMode, setChartMode] = useState<'bar' | 'line'>('bar');
  const [selectedPoint, setSelectedPoint] = useState<ChartDataPoint | null>(null);

  const activePeriod = externalPeriod || internalPeriod;
  const setPeriod = (p: Period) => {
    setSelectedPoint(null); // Reset selection on period switch
    if (onPeriodChange) {
      onPeriodChange(p);
    } else {
      setInternalPeriod(p);
    }
  };

  const { activeOutletId, activeOutletName, isAllOutlets } = useOutletStore();

  const outletRatio = React.useMemo(() => {
    if (isAllOutlets) return 1.0;
    if (activeOutletId === 'warung_pusat') return 0.46;
    if (activeOutletId === 'cfd_kerkof_1') return 0.24;
    if (activeOutletId === 'cfd_kerkof_2') return 0.15;
    if (activeOutletId === 'cfd_ibrahim_adjie') return 0.15;
    return 0.25;
  }, [activeOutletId, isAllOutlets]);

  const baseChartData = PERIOD_CHART_DATA[activePeriod] || PERIOD_CHART_DATA['1M'];
  const chartData = React.useMemo(() => {
    if (isAllOutlets) return baseChartData;
    return baseChartData.map((d) => ({
      ...d,
      revenue: Number((d.revenue * outletRatio).toFixed(2)),
      grossProfit: Number((d.grossProfit * outletRatio).toFixed(2)),
      orders: Math.max(1, Math.round(d.orders * outletRatio)),
    }));
  }, [baseChartData, outletRatio, isAllOutlets]);
  const periodMeta = PERIOD_METRICS[activePeriod] || PERIOD_METRICS['1M'];

  const periods: { id: Period; label: string; tooltip: string }[] = [
    { id: '1W', label: '7 Hari', tooltip: 'Tren 7 Hari Terakhir' },
    { id: '1M', label: '30 Hari', tooltip: 'Tren 30 Hari (Bulan Berjalan)' },
    { id: '3M', label: '3 Bulan', tooltip: 'Rekap 3 Bulan Terakhir' },
    { id: '6M', label: '6 Bulan', tooltip: 'Rekap 6 Bulan Terakhir' },
    { id: 'YTD', label: 'Tahun Berjalan', tooltip: 'Tahun Berjalan (Januari - Sekarang)' },
    { id: '1Y', label: '1 Tahun', tooltip: 'Perbandingan Tahunan' },
  ];

  const handleExportCsv = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,Periode,Total Penjualan (Jt),Laba Kotor (Jt),Jumlah Transaksi\n' +
      chartData
        .map((d) => `"${d.label}",${d.revenue},${d.grossProfit},${d.orders}`)
        .join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Kiyaku_Rekap_Penjualan_${activePeriod}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div 
      onClick={() => setSelectedPoint(null)}
      className="h-full bg-white rounded-[30px] p-5 sm:p-6 shadow-xs border border-white/80 flex flex-col justify-between relative group font-['Plus_Jakarta_Sans']"
    >
      {/* Top Header: Tren Penjualan & Action Buttons */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mb-1">
            <span>Tren Penjualan Usaha</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenLedgerModal();
              }}
              className="text-slate-400 hover:text-[#3C21B7] transition-colors cursor-pointer"
              title="Pelajari Pemisahan Total Penjualan, Laba, dan Kas"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="text-2xl sm:text-3xl font-bold text-[#1C1635] tracking-tight tabular-nums">
            Rp {periodMeta.revenue.toLocaleString('id-ID')}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5 flex-wrap">
            <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
              <TrendingUp className="w-3 h-3" />
              +{periodMeta.revenueGrowth}% vs periode lalu
            </span>
            <span>·</span>
            <span>{periodMeta.orders.toLocaleString('id-ID')} transaksi</span>
          </div>
        </div>

        {/* Top Right Action Buttons: Unduh CSV & Toggle Mode Diagram */}
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={handleExportCsv}
            className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-[#EDE7F6] text-slate-600 hover:text-[#3C21B7] flex items-center justify-center transition-colors cursor-pointer shadow-xs"
            title="Unduh Rekap Penjualan (CSV)"
          >
            <ArrowUpRight className="w-4 h-4" />
          </button>

          <button
            onClick={() => setChartMode(chartMode === 'bar' ? 'line' : 'bar')}
            className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer shadow-xs ${
              chartMode === 'bar'
                ? 'bg-[#EDE7F6] text-[#3C21B7]'
                : 'bg-slate-50 text-slate-600 hover:text-[#3C21B7]'
            }`}
            title="Ganti Mode Tampilan (Diagram Batang / Garis Tren)"
          >
            {chartMode === 'bar' ? (
              <BarChart2 className="w-4 h-4" />
            ) : (
              <Activity className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Interactive Click Detail Callout Banner */}
      {selectedPoint && (
        <div 
          onClick={(e) => e.stopPropagation()}
          className="bg-[#FAF7FD] border border-[#8B63DA]/30 rounded-2xl px-3.5 py-2.5 my-2 flex items-center justify-between text-xs animate-in fade-in slide-in-from-top-1 duration-150"
        >
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-1.5 font-bold text-[#1C1635]">
              <Calendar className="w-3.5 h-3.5 text-[#8B63DA]" />
              <span>{selectedPoint.label}</span>
            </div>
            <span className="text-slate-300 hidden sm:inline">·</span>
            <span className="text-slate-600">
              Penjualan: <strong className="text-[#1C1635] tabular-nums">Rp {Math.round(selectedPoint.revenue * 1_000_000).toLocaleString('id-ID')}</strong>
            </span>
            <span className="text-slate-300 hidden sm:inline">·</span>
            <span className="text-slate-600">
              Laba: <strong className="text-emerald-700 tabular-nums">Rp {Math.round(selectedPoint.grossProfit * 1_000_000).toLocaleString('id-ID')}</strong>
            </span>
            <span className="text-slate-300 hidden sm:inline">·</span>
            <span className="text-slate-600">
              Transaksi: <strong className="text-[#3C21B7] tabular-nums">{selectedPoint.orders.toLocaleString('id-ID')} pesanan</strong>
            </span>
          </div>
          <button
            onClick={() => setSelectedPoint(null)}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-200/50 transition-colors cursor-pointer shrink-0 ml-2"
            title="Tutup detail titik data"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Interactive Recharts Chart Canvas */}
      <div 
        className="relative my-3 flex-1 min-h-[190px] w-full"
        onClick={(e) => e.stopPropagation()}
      >
        {chartData.every((d) => d.revenue === 0) && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
            <span className="px-3.5 py-1.5 rounded-full bg-slate-50/90 text-slate-500 text-xs font-semibold backdrop-blur-xs border border-slate-200/80 shadow-xs">
              Belum ada transaksi pada periode ini
            </span>
          </div>
        )}
        <ResponsiveContainer width="100%" height="100%">
          {chartMode === 'bar' ? (
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id="primaryBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8B63DA" stopOpacity={0.95} />
                  <stop offset="100%" stopColor="#3C21B7" stopOpacity={0.8} />
                </linearGradient>
                <linearGradient id="softBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#CB98ED" stopOpacity={0.7} />
                  <stop offset="100%" stopColor="#E0C7F5" stopOpacity={0.4} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1EAF8" />
              <XAxis
                dataKey="shortLabel"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: '#8F85A3', fontWeight: 500 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: '#A399B6' }}
                tickFormatter={(val) => `${val}Jt`}
              />
              <Tooltip 
                content={<CustomTooltip />} 
                cursor={{ fill: 'transparent' }}
                isAnimationActive={false}
              />
              <Bar
                dataKey="revenue"
                radius={[8, 8, 0, 0]}
                animationDuration={350}
                activeBar={false}
                onClick={(entry: any) => {
                  if (entry && entry.payload) {
                    setSelectedPoint(entry.payload);
                  }
                }}
              >
                {chartData.map((entry, index) => {
                  const isSelected = selectedPoint?.label === entry.label;
                  const isDimmed = selectedPoint !== null && !isSelected;
                  return (
                    <Cell
                      key={`cell-${index}`}
                      fill={isSelected ? '#7B53CD' : entry.isPeak ? 'url(#primaryBarGrad)' : 'url(#softBarGrad)'}
                      opacity={isDimmed ? 0.45 : 1}
                      stroke={isSelected ? '#3C21B7' : undefined}
                      strokeWidth={isSelected ? 1.5 : 0}
                      className="cursor-pointer transition-all duration-150"
                    />
                  );
                })}
              </Bar>
            </BarChart>
          ) : (
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#8B63DA" />
                  <stop offset="100%" stopColor="#3C21B7" />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1EAF8" />
              <XAxis
                dataKey="shortLabel"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: '#8F85A3', fontWeight: 500 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: '#A399B6' }}
                tickFormatter={(val) => `${val}Jt`}
              />
              <Tooltip 
                content={<CustomTooltip />} 
                cursor={{ fill: 'transparent' }}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="revenue"
                name="Total Penjualan"
                stroke="url(#lineGrad)"
                strokeWidth={3}
                dot={{ fill: '#8B63DA', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6, fill: '#3C21B7', stroke: '#FFFFFF', strokeWidth: 2 }}
                animationDuration={350}
                onClick={(entry: any) => {
                  if (entry && entry.payload) {
                    setSelectedPoint(entry.payload);
                  }
                }}
              />
              <Line
                type="monotone"
                dataKey="grossProfit"
                name="Laba Kotor"
                stroke="#10B981"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Bottom Segmented Period Filter Bar (7 Hari, 30 Hari, 3 Bulan, 6 Bulan, Tahun Berjalan, 1 Tahun) */}
      <div 
        onClick={(e) => e.stopPropagation()}
        className="w-full flex items-center justify-between pt-2 border-t border-slate-100 flex-wrap gap-2"
      >
        <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto">
          {periods.map((p) => {
            const isSelected = activePeriod === p.id;
            return (
              <button
                key={p.id}
                onClick={() => setPeriod(p.id)}
                title={p.tooltip}
                className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#6C47FF] text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Legend indicator */}
        <div className="flex items-center gap-3 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#8B63DA]" />
            <span className="font-medium text-slate-700">Total Penjualan</span>
          </span>
          {chartMode === 'line' && (
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-emerald-500" />
              <span className="font-medium text-emerald-700">Laba Kotor</span>
            </span>
          )}
        </div>
      </div>

    </div>
  );
};
