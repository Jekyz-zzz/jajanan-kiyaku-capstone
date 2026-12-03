import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart2,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  HelpCircle,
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
import { isCompletedTransaction } from '../../data/transactionStore';
import {
  computeDashboardPeriodRange,
  toLocalDateString,
} from '../keuangan/FinanceControlBar';
import {
  computeRupiahAxisScale,
  formatIndonesianDateFull,
  formatRupiahFull,
  ID_MONTH_NAMES,
  ID_MONTH_NAMES_SHORT,
} from '../../utils/chartUtils';

interface SalesChartPoint {
  label: string;
  shortLabel: string;
  tooltipLabel: string;
  revenue: number;
  grossProfit: number;
  orders: number;
  isPeak?: boolean;
}

interface SalesChartCardProps {
  onOpenLedgerModal: () => void;
  periodFilter: DashboardPeriodFilter;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: SalesChartPoint }>;
  label?: string;
}

const CustomTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || !payload.length) return null;

  const data = payload[0].payload;
  const margin =
    data.revenue > 0 ? ((data.grossProfit / data.revenue) * 100).toFixed(1) : '0';

  return (
    <div className="bg-white text-[#1C1635] p-3 rounded-2xl shadow-xl border border-slate-200/80 text-xs font-['Plus_Jakarta_Sans'] min-w-[205px] pointer-events-none z-50">
      <div className="pb-1.5 border-b border-slate-100 mb-2 font-bold text-[#1C1635] tracking-tight">
        {data.tooltipLabel}
      </div>
      <div className="space-y-1 text-[11px]">
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500">Penjualan</span>
          <span className="font-bold text-[#6C47FF] tabular-nums">
            {formatRupiahFull(data.revenue)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500">Laba Kotor</span>
          <span className="font-bold text-emerald-600 tabular-nums">
            {formatRupiahFull(data.grossProfit)}{' '}
            <span className="text-[10px] text-emerald-700 font-normal">({margin}%)</span>
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500">Transaksi</span>
          <span className="font-semibold text-slate-800 tabular-nums">
            {data.orders.toLocaleString('id-ID')} transaksi
          </span>
        </div>
      </div>
    </div>
  );
};

const HOURLY_SLOTS = [
  { label: '06:00', rangeText: '00:00–06:00 WIB', startH: 0, endH: 6 },
  { label: '09:00', rangeText: '06:00–09:00 WIB', startH: 6, endH: 9 },
  { label: '12:00', rangeText: '09:00–12:00 WIB', startH: 9, endH: 12 },
  { label: '15:00', rangeText: '12:00–15:00 WIB', startH: 12, endH: 15 },
  { label: '18:00', rangeText: '15:00–18:00 WIB', startH: 15, endH: 18 },
  { label: '21:00', rangeText: '18:00–21:00 WIB', startH: 18, endH: 21 },
  { label: '24:00', rangeText: '21:00–23:59 WIB', startH: 21, endH: 24 },
];

export const SalesChartCard: React.FC<SalesChartCardProps> = ({
  onOpenLedgerModal,
  periodFilter,
}) => {
  const [chartMode, setChartMode] = useState<'bar' | 'line'>('bar');
  const [selectedPoint, setSelectedPoint] = useState<SalesChartPoint | null>(null);

  useEffect(() => {
    setSelectedPoint(null);
  }, [periodFilter.mode, periodFilter.startDate, periodFilter.endDate]);

  const { isOutletMatch } = useOutletStore();
  const { transactions } = useTransactionStore();

  const periodRange = useMemo(
    () => computeDashboardPeriodRange(periodFilter),
    [periodFilter]
  );

  const { chartData, totalRevenue, totalOrders, growthPercent } = useMemo(() => {
    const completedOutletTxs = transactions.filter(
      (t) => isOutletMatch(t.outlet) && isCompletedTransaction(t.status)
    );

    const periodTxs = completedOutletTxs.filter((t) => {
      const d = new Date(t.createdAt);
      return d >= periodRange.start && d <= periodRange.end;
    });

    const durationMs = Math.max(
      1,
      periodRange.end.getTime() - periodRange.start.getTime()
    );
    const prevEnd = new Date(periodRange.start.getTime() - 1);
    const prevStart = new Date(prevEnd.getTime() - durationMs);
    const prevRevenue = completedOutletTxs
      .filter((t) => {
        const d = new Date(t.createdAt);
        return d >= prevStart && d <= prevEnd;
      })
      .reduce((sum, t) => sum + (t.totalAmount || 0), 0);

    const calcBucket = (items: typeof periodTxs) => {
      const revenue = items.reduce((sum, t) => sum + (t.totalAmount || 0), 0);
      const hpp = items.reduce((sum, t) => sum + (t.totalHpp || 0), 0);
      return {
        revenue,
        grossProfit: revenue - hpp,
        orders: items.length,
      };
    };

    const rawPoints: SalesChartPoint[] = [];
    const isSingleDay =
      periodFilter.mode === 'hari_ini' ||
      periodRange.customStartDate === periodRange.customEndDate;

    if (isSingleDay) {
      const targetDay = new Date(
        periodRange.start.getFullYear(),
        periodRange.start.getMonth(),
        periodRange.start.getDate()
      );
      const fullDate = formatIndonesianDateFull(toLocalDateString(targetDay));

      HOURLY_SLOTS.forEach((slot) => {
        const slotStart = new Date(
          targetDay.getFullYear(),
          targetDay.getMonth(),
          targetDay.getDate(),
          slot.startH,
          0,
          0,
          0
        );
        const slotEnd = new Date(
          targetDay.getFullYear(),
          targetDay.getMonth(),
          targetDay.getDate(),
          slot.endH === 24 ? 23 : slot.endH,
          slot.endH === 24 ? 59 : 0,
          slot.endH === 24 ? 59 : 0,
          slot.endH === 24 ? 999 : 0
        );
        const slotTxs = periodTxs.filter((t) => {
          const d = new Date(t.createdAt);
          return d >= slotStart && d <= slotEnd;
        });

        rawPoints.push({
          label: `${slot.rangeText} (${fullDate})`,
          shortLabel: slot.label,
          tooltipLabel: `${slot.rangeText} (${fullDate})`,
          ...calcBucket(slotTxs),
        });
      });
    } else if (periodFilter.mode === 'bulan_ini') {
      const y = periodRange.start.getFullYear();
      const m = periodRange.start.getMonth();
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      const monthName = ID_MONTH_NAMES[m];
      const shortMonth = ID_MONTH_NAMES_SHORT[m];
      const weekRanges: Array<[number, number]> = [
        [1, 7],
        [8, 14],
        [15, 21],
        [22, daysInMonth],
      ];

      weekRanges.forEach(([startDay, endDay], idx) => {
        const wStart = new Date(y, m, startDay, 0, 0, 0, 0);
        const wEnd = new Date(y, m, endDay, 23, 59, 59, 999);
        const slotTxs = periodTxs.filter((t) => {
          const d = new Date(t.createdAt);
          return d >= wStart && d <= wEnd;
        });
        rawPoints.push({
          label: `Minggu ${idx + 1} (${startDay}–${endDay} ${monthName} ${y})`,
          shortLabel: `${startDay}–${endDay} ${shortMonth}`,
          tooltipLabel: `${startDay}–${endDay} ${monthName} ${y}`,
          ...calcBucket(slotTxs),
        });
      });
    } else if (periodFilter.mode === 'tahun_ini') {
      const y = periodRange.start.getFullYear();
      for (let mIdx = 0; mIdx < 12; mIdx++) {
        const monthKey = `${y}-${String(mIdx + 1).padStart(2, '0')}`;
        const slotTxs = periodTxs.filter((t) =>
          toLocalDateString(new Date(t.createdAt)).startsWith(monthKey)
        );
        const fullMonth = `${ID_MONTH_NAMES[mIdx]} ${y}`;
        rawPoints.push({
          label: fullMonth,
          shortLabel: ID_MONTH_NAMES_SHORT[mIdx],
          tooltipLabel: fullMonth,
          ...calcBucket(slotTxs),
        });
      }
    } else {
      // Rentang Tanggal (multi-hari): harian (<=31 hari), interval mingguan (<=92 hari), atau bulanan (>92 hari)
      const startDay = new Date(
        periodRange.start.getFullYear(),
        periodRange.start.getMonth(),
        periodRange.start.getDate()
      );
      const endDay = new Date(
        periodRange.end.getFullYear(),
        periodRange.end.getMonth(),
        periodRange.end.getDate()
      );
      const diffDays =
        Math.round((endDay.getTime() - startDay.getTime()) / (1000 * 60 * 60 * 24)) + 1;

      if (diffDays <= 31) {
        const cursor = new Date(startDay);
        while (cursor <= endDay) {
          const key = toLocalDateString(cursor);
          const day = cursor.getDate();
          const shortMonth = ID_MONTH_NAMES_SHORT[cursor.getMonth()];
          const slotTxs = periodTxs.filter(
            (t) => toLocalDateString(new Date(t.createdAt)) === key
          );
          const fullDate = formatIndonesianDateFull(key);
          rawPoints.push({
            label: fullDate,
            shortLabel: `${day} ${shortMonth}`,
            tooltipLabel: fullDate,
            ...calcBucket(slotTxs),
          });
          cursor.setDate(cursor.getDate() + 1);
        }
      } else if (diffDays <= 92) {
        const stepDays = Math.ceil(diffDays / 10);
        for (let i = 0; i < diffDays; i += stepDays) {
          const sDate = new Date(startDay);
          sDate.setDate(sDate.getDate() + i);
          const eDate = new Date(sDate);
          eDate.setDate(eDate.getDate() + stepDays - 1);
          if (eDate > endDay) eDate.setTime(endDay.getTime());

          const wStart = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate(), 0, 0, 0, 0);
          const wEnd = new Date(eDate.getFullYear(), eDate.getMonth(), eDate.getDate(), 23, 59, 59, 999);
          const slotTxs = periodTxs.filter((t) => {
            const d = new Date(t.createdAt);
            return d >= wStart && d <= wEnd;
          });
          const sFull = formatIndonesianDateFull(toLocalDateString(sDate));
          const eFull = formatIndonesianDateFull(toLocalDateString(eDate));
          const shortLbl = `${sDate.getDate()} ${ID_MONTH_NAMES_SHORT[sDate.getMonth()]}`;
          const rangeLbl = sFull === eFull ? sFull : `${sFull} – ${eFull}`;
          rawPoints.push({
            label: rangeLbl,
            shortLabel: shortLbl,
            tooltipLabel: rangeLbl,
            ...calcBucket(slotTxs),
          });
        }
      } else {
        let cy = startDay.getFullYear();
        let cm = startDay.getMonth();
        const ey = endDay.getFullYear();
        const em = endDay.getMonth();
        const spansMultipleYears = cy !== ey;

        while (cy < ey || (cy === ey && cm <= em)) {
          const monthKey = `${cy}-${String(cm + 1).padStart(2, '0')}`;
          const slotTxs = periodTxs.filter((t) =>
            toLocalDateString(new Date(t.createdAt)).startsWith(monthKey)
          );
          const shortYear = String(cy).slice(-2);
          const fullMonth = `${ID_MONTH_NAMES[cm]} ${cy}`;
          rawPoints.push({
            label: fullMonth,
            shortLabel: spansMultipleYears
              ? `${ID_MONTH_NAMES_SHORT[cm]} '${shortYear}`
              : ID_MONTH_NAMES_SHORT[cm],
            tooltipLabel: fullMonth,
            ...calcBucket(slotTxs),
          });
          cm += 1;
          if (cm > 11) {
            cm = 0;
            cy += 1;
          }
        }
      }
    }

    const peakRevenue = rawPoints.reduce(
      (max, p) => Math.max(max, p.revenue),
      0
    );
    const pointsWithPeak = rawPoints.map((p) => ({
      ...p,
      isPeak: peakRevenue > 0 && p.revenue === peakRevenue,
    }));

    const liveRevenue = periodTxs.reduce(
      (sum, t) => sum + (t.totalAmount || 0),
      0
    );
    const liveOrders = periodTxs.length;
    const computedGrowth =
      prevRevenue > 0
        ? Number((((liveRevenue - prevRevenue) / prevRevenue) * 100).toFixed(1))
        : null;

    return {
      chartData: pointsWithPeak,
      totalRevenue: liveRevenue,
      totalOrders: liveOrders,
      growthPercent: computedGrowth,
    };
  }, [transactions, isOutletMatch, periodRange, periodFilter.mode]);

  const yAxisScale = useMemo(() => {
    const maxVal = chartData.reduce(
      (max, d) => Math.max(max, d.revenue, chartMode === 'line' ? d.grossProfit : 0),
      0
    );
    return computeRupiahAxisScale(maxVal);
  }, [chartData, chartMode]);

  const handleExportCsv = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,Periode,Total Penjualan (Rp),Laba Kotor (Rp),Jumlah Transaksi\n' +
      chartData
        .map((d) => `"${d.label}",${Math.round(d.revenue)},${Math.round(d.grossProfit)},${d.orders}`)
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
      className="h-full bg-white rounded-[30px] p-4 sm:p-5 xl:p-6 shadow-xs border border-white/80 flex flex-col justify-between relative group font-['Plus_Jakarta_Sans']"
    >
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mb-1">
            <span>Tren Penjualan</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenLedgerModal();
              }}
              className="text-slate-400 hover:text-[#3C21B7] transition-colors cursor-pointer"
              title="Info Penjualan dan Laba"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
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
            <span>{totalOrders.toLocaleString('id-ID')} transaksi</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={handleExportCsv}
            className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-[#EDE7F6] text-slate-600 hover:text-[#3C21B7] flex items-center justify-center transition-colors cursor-pointer shadow-xs"
            title="Unduh CSV"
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
              Laba Kotor:{' '}
              <strong className="text-emerald-700 tabular-nums">
                {formatRupiahFull(selectedPoint.grossProfit)}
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
              Belum ada transaksi pada periode ini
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
                name="Penjualan"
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

      {/* Legend */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full flex items-center justify-end gap-3 pt-2 border-t border-slate-100 text-[11px] text-slate-500"
      >
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#8B63DA]" />
          <span className="font-medium text-slate-700">Penjualan</span>
        </span>
        {chartMode === 'line' && (
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-emerald-500" />
            <span className="font-medium text-emerald-700">Laba Kotor</span>
          </span>
        )}
      </div>
    </div>
  );
};
