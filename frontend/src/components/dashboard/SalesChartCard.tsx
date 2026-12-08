import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart2,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  Activity,
  Calendar,
  X,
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
  Cell,
} from 'recharts';
import { DashboardPeriodFilter } from '../../types/dashboard';
import { useOutletStore } from '../../hooks/useOutletStore';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import { computeDashboardPeriodRange } from '../keuangan/FinanceControlBar';
import {
  computeRupiahAxisScale,
  formatRupiahFull,
} from '../../utils/chartUtils';
import {
  buildOperationalSalesChart,
  OperationalSalesChartPoint,
} from '../../utils/operationalMetrics';

interface SalesChartCardProps {
  periodFilter: DashboardPeriodFilter;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: OperationalSalesChartPoint }>;
  label?: string;
}

const CustomTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || !payload.length) return null;

  const data = payload[0].payload;

  return (
    <div className="bg-white text-[#1C1635] p-3 rounded-2xl shadow-xl border border-slate-200/80 text-xs font-['Plus_Jakarta_Sans'] min-w-[195px] pointer-events-none z-50">
      <div className="pb-1.5 border-b border-slate-100 mb-2 font-bold text-[#1C1635] tracking-tight">
        {data.tooltipLabel}
      </div>
      <div className="space-y-1 text-[11px]">
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500">Penjualan Selesai</span>
          <span className="font-bold text-[#6C47FF] tabular-nums">
            {formatRupiahFull(data.revenue)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500">Transaksi Selesai</span>
          <span className="font-semibold text-slate-800 tabular-nums">
            {data.orders.toLocaleString('id-ID')} transaksi
          </span>
        </div>
      </div>
    </div>
  );
};

export const SalesChartCard: React.FC<SalesChartCardProps> = ({
  periodFilter,
}) => {
  const [chartMode, setChartMode] = useState<'bar' | 'line'>('bar');
  const [selectedPoint, setSelectedPoint] =
    useState<OperationalSalesChartPoint | null>(null);

  useEffect(() => {
    setSelectedPoint(null);
  }, [periodFilter.mode, periodFilter.startDate, periodFilter.endDate]);

  const { isOutletMatch } = useOutletStore();
  const { transactions } = useTransactionStore();

  const periodRange = useMemo(
    () => computeDashboardPeriodRange(periodFilter),
    [periodFilter]
  );

  const { chartData, totalRevenue, totalOrders, growthPercent } = useMemo(
    () =>
      buildOperationalSalesChart({
        transactions,
        periodFilter,
        periodRange,
        matchOutlet: isOutletMatch,
      }),
    [transactions, periodFilter, periodRange, isOutletMatch]
  );

  const yAxisScale = useMemo(() => {
    const maxVal = chartData.reduce((max, d) => Math.max(max, d.revenue), 0);
    return computeRupiahAxisScale(maxVal);
  }, [chartData]);

  const handleExportCsv = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,Periode,Penjualan Selesai (Rp),Jumlah Transaksi Selesai\n' +
      chartData
        .map((d) => `"${d.label}",${Math.round(d.revenue)},${d.orders}`)
        .join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Kiyaku_Rekap_Penjualan_${periodRange.customStartDate}_${periodRange.customEndDate}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      onClick={() => setSelectedPoint(null)}
      className="h-full bg-white rounded-[26px] p-4 sm:p-5 xl:p-6 shadow-xs border border-slate-200/80 flex flex-col justify-between relative group font-['Plus_Jakarta_Sans']"
    >
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mb-1">
            <span>Penjualan Selesai</span>
          </div>

          <div className="text-2xl sm:text-3xl font-bold text-[#1C1635] tracking-tight tabular-nums">
            {formatRupiahFull(totalRevenue)}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5 flex-wrap">
            {growthPercent !== null && (
              <>
                <span
                  className={`font-semibold flex items-center gap-0.5 ${
                    growthPercent >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {growthPercent >= 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {growthPercent >= 0 ? `+${growthPercent}%` : `${growthPercent}%`} vs periode lalu
                </span>
                <span>·</span>
              </>
            )}
            <span>{totalOrders.toLocaleString('id-ID')} transaksi selesai</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={handleExportCsv}
            className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-[#EDE7F6] text-slate-600 hover:text-[#3C21B7] flex items-center justify-center transition-colors cursor-pointer shadow-xs"
            title="Unduh CSV"
          >
            <ArrowUpRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setChartMode(chartMode === 'bar' ? 'line' : 'bar')}
            className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer shadow-xs ${
              chartMode === 'bar'
                ? 'bg-[#EDE7F6] text-[#3C21B7]'
                : 'bg-slate-50 text-slate-600 hover:text-[#3C21B7]'
            }`}
            title={chartMode === 'bar' ? 'Tampilan Garis' : 'Tampilan Batang'}
          >
            {chartMode === 'bar' ? (
              <BarChart2 className="w-4 h-4" />
            ) : (
              <Activity className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Selected Point Detail */}
      {selectedPoint && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-[#FAF7FD] border border-[#8B63DA]/30 rounded-2xl px-3.5 py-2 my-2 flex items-center justify-between text-xs animate-in fade-in slide-in-from-top-1 duration-150"
        >
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-1.5 font-bold text-[#1C1635]">
              <Calendar className="w-3.5 h-3.5 text-[#8B63DA]" />
              <span>{selectedPoint.tooltipLabel}</span>
            </div>
            <span className="text-slate-300 hidden sm:inline">·</span>
            <span className="text-slate-600">
              Penjualan:{' '}
              <strong className="text-[#1C1635] tabular-nums">
                {formatRupiahFull(selectedPoint.revenue)}
              </strong>
            </span>
            <span className="text-slate-300 hidden sm:inline">·</span>
            <span className="text-slate-600">
              Transaksi:{' '}
              <strong className="text-[#3C21B7] tabular-nums">
                {selectedPoint.orders.toLocaleString('id-ID')}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedPoint(null)}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-200/50 transition-colors cursor-pointer shrink-0 ml-2"
            title="Tutup"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Chart Canvas */}
      <div
        className="relative mt-3 mb-2 flex-1 min-h-[210px] w-full"
        onClick={(e) => e.stopPropagation()}
      >
        {chartData.every((d) => d.revenue === 0) && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
            <span className="px-3.5 py-1.5 rounded-full bg-slate-50/90 text-slate-500 text-xs font-semibold backdrop-blur-xs border border-slate-200/80 shadow-xs">
              Belum ada transaksi selesai pada periode ini
            </span>
          </div>
        )}
        <ResponsiveContainer width="100%" height="100%">
          {chartMode === 'bar' ? (
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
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
                interval={chartData.length > 8 ? 'preserveStartEnd' : 0}
                minTickGap={16}
                tick={{ fontSize: 11, fill: '#8F85A3', fontWeight: 500 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={yAxisScale.yAxisWidth}
                domain={[0, yAxisScale.domainMax]}
                ticks={yAxisScale.ticks}
                tick={{ fontSize: 10, fill: '#8F85A3' }}
                tickFormatter={(val) => formatRupiahFull(Number(val))}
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
                      fill={
                        isSelected
                          ? '#7B53CD'
                          : entry.isPeak
                            ? 'url(#primaryBarGrad)'
                            : 'url(#softBarGrad)'
                      }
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
              margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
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
                interval={chartData.length > 8 ? 'preserveStartEnd' : 0}
                minTickGap={16}
                tick={{ fontSize: 11, fill: '#8F85A3', fontWeight: 500 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={yAxisScale.yAxisWidth}
                domain={[0, yAxisScale.domainMax]}
                ticks={yAxisScale.ticks}
                tick={{ fontSize: 10, fill: '#8F85A3' }}
                tickFormatter={(val) => formatRupiahFull(Number(val))}
              />
              <Tooltip
                content={<CustomTooltip />}
                cursor={{ fill: 'transparent' }}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="revenue"
                name="Penjualan Selesai"
                stroke="url(#lineGrad)"
                strokeWidth={3}
                dot={{ fill: '#8B63DA', strokeWidth: 2, r: 4 }}
                activeDot={{
                  r: 6,
                  fill: '#3C21B7',
                  stroke: '#FFFFFF',
                  strokeWidth: 2,
                }}
                animationDuration={350}
                onClick={(entry: any) => {
                  if (entry && entry.payload) {
                    setSelectedPoint(entry.payload);
                  }
                }}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Legend */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full flex items-center justify-end gap-3 pt-2 border-t border-slate-100 text-[11px] text-slate-500"
      >
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#8B63DA]" />
          <span className="font-medium text-slate-700">Penjualan Selesai</span>
        </span>
      </div>
    </div>
  );
};
