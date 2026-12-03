import React from 'react';
import { Store, Calendar, ArrowRight } from 'lucide-react';
import { CustomDropdown } from '../common/CustomDropdown';
import { Period, DashboardPeriodFilter } from '../../types/dashboard';

export type FinancePeriodMode = 'hari_ini' | 'kemarin' | 'bulan' | 'tahun' | 'custom';

export const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const AVAILABLE_YEARS = [
  2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035,
  2036, 2037, 2038, 2039, 2040,
];

// Helper: local inclusive date parsing to avoid UTC shift bug
export function parseDateBoundary(dateStr: string, isEnd: boolean): Date {
  const parts = dateStr.split('-').map(Number);
  const y = parts[0] || new Date().getFullYear();
  const m = parts[1] ? parts[1] - 1 : 0;
  const d = parts[2] || 1;
  if (isEnd) {
    return new Date(y, m, d, 23, 59, 59, 999);
  }
  return new Date(y, m, d, 0, 0, 0, 0);
}

// Helper: Normalize outlet name for safe comparison without leaking between CFD Stand 1 and Stand 2
export function isOutletMatch(
  recordOutlet: string | undefined,
  selectedOutlet: string
): boolean {
  if (!selectedOutlet || selectedOutlet === 'all' || selectedOutlet === 'Semua Outlet' || selectedOutlet === 'semua') {
    return true;
  }
  if (!recordOutlet) return false;

  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[—–-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const normRecord = normalize(recordOutlet);
  const normSelected = normalize(selectedOutlet);

  if (normRecord === normSelected) return true;

  // Strict isolation between CFD Kerkof Stand 1 and Stand 2
  if (normSelected.includes('stand 1') && !normRecord.includes('stand 1')) {
    return false;
  }
  if (normSelected.includes('stand 2') && !normRecord.includes('stand 2')) {
    return false;
  }

  return normRecord.includes(normSelected) || normSelected.includes(normRecord);
}

export interface DateRangeResult {
  start: Date;
  end: Date;
  label: string;
}

export function calculateDateRange(
  periodMode: FinancePeriodMode,
  selectedMonth: number,
  selectedYear: number,
  customStartDate: string,
  customEndDate: string
): DateRangeResult {
  const curr = new Date();
  const y = curr.getFullYear();
  const m = curr.getMonth();
  const d = curr.getDate();

  switch (periodMode) {
    case 'hari_ini': {
      const start = new Date(y, m, d, 0, 0, 0, 0);
      const end = new Date(y, m, d, 23, 59, 59, 999);
      const label = `Hari Ini`;
      return { start, end, label };
    }
    case 'kemarin': {
      const yDate = new Date(y, m, d - 1);
      const start = new Date(yDate.getFullYear(), yDate.getMonth(), yDate.getDate(), 0, 0, 0, 0);
      const end = new Date(yDate.getFullYear(), yDate.getMonth(), yDate.getDate(), 23, 59, 59, 999);
      const label = `Kemarin`;
      return { start, end, label };
    }
    case 'bulan': {
      const start = new Date(selectedYear, selectedMonth, 1, 0, 0, 0, 0);
      const end = new Date(selectedYear, selectedMonth + 1, 0, 23, 59, 59, 999);
      const monthName = MONTH_NAMES[selectedMonth] || 'Bulan Ini';
      const label = `${monthName} ${selectedYear}`;
      return { start, end, label };
    }
    case 'tahun': {
      const start = new Date(selectedYear, 0, 1, 0, 0, 0, 0);
      const end = new Date(selectedYear, 11, 31, 23, 59, 59, 999);
      const label = `Tahun ${selectedYear}`;
      return { start, end, label };
    }
    case 'custom': {
      const start = parseDateBoundary(customStartDate || `${y}-01-01`, false);
      const end = parseDateBoundary(customEndDate || `${y}-12-31`, true);
      const label = `${start.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}`;
      return { start, end, label };
    }
  }
}

// Helper: format local Date to YYYY-MM-DD without UTC shift
export function toLocalDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface DashboardMappedPeriod {
  start: Date;
  end: Date;
  shortLabel: string;
  financeMode: FinancePeriodMode;
  month: number;
  year: number;
  customStartDate: string;
  customEndDate: string;
}

export function computeDashboardPeriodRange(
  filter: DashboardPeriodFilter
): DashboardMappedPeriod {
  const curr = new Date();
  const y = curr.getFullYear();
  const m = curr.getMonth();
  const d = curr.getDate();

  switch (filter.mode) {
    case 'hari_ini': {
      const start = new Date(y, m, d, 0, 0, 0, 0);
      const end = new Date(y, m, d, 23, 59, 59, 999);
      const dateStr = toLocalDateString(start);
      return {
        start,
        end,
        shortLabel: 'Hari Ini',
        financeMode: 'hari_ini',
        month: m,
        year: y,
        customStartDate: dateStr,
        customEndDate: dateStr,
      };
    }
    case 'bulan_ini': {
      const start = new Date(y, m, 1, 0, 0, 0, 0);
      const end = new Date(y, m + 1, 0, 23, 59, 59, 999);
      return {
        start,
        end,
        shortLabel: 'Bulan Ini',
        financeMode: 'bulan',
        month: m,
        year: y,
        customStartDate: toLocalDateString(start),
        customEndDate: toLocalDateString(end),
      };
    }
    case 'tahun_ini': {
      const start = new Date(y, 0, 1, 0, 0, 0, 0);
      const end = new Date(y, 11, 31, 23, 59, 59, 999);
      return {
        start,
        end,
        shortLabel: 'Tahun Ini',
        financeMode: 'tahun',
        month: m,
        year: y,
        customStartDate: toLocalDateString(start),
        customEndDate: toLocalDateString(end),
      };
    }
    case 'rentang_tanggal': {
      const todayStr = toLocalDateString(curr);
      const rawStart = filter.startDate || todayStr;
      const rawEnd = filter.endDate || rawStart;
      const [effectiveStart, effectiveEnd] =
        rawStart <= rawEnd ? [rawStart, rawEnd] : [rawEnd, rawStart];

      const start = parseDateBoundary(effectiveStart, false);
      const end = parseDateBoundary(effectiveEnd, true);

      const startLabel = start.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
      });
      const endLabel = end.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
      });

      return {
        start,
        end,
        shortLabel:
          effectiveStart === effectiveEnd ? startLabel : `${startLabel} – ${endLabel}`,
        financeMode: 'custom',
        month: start.getMonth(),
        year: start.getFullYear(),
        customStartDate: effectiveStart,
        customEndDate: effectiveEnd,
      };
    }
  }
}

export function mapDashboardPeriodToFinanceRange(period: Period): DashboardMappedPeriod {
  const curr = new Date();
  const y = curr.getFullYear();
  const m = curr.getMonth();
  const d = curr.getDate();

  switch (period) {
    case '1W': {
      const start = new Date(y, m, d - 6, 0, 0, 0, 0);
      const end = new Date(y, m, d, 23, 59, 59, 999);
      return {
        start,
        end,
        shortLabel: '7 Hari',
        financeMode: 'custom',
        month: m,
        year: y,
        customStartDate: toLocalDateString(start),
        customEndDate: toLocalDateString(end),
      };
    }
    case '3M': {
      const start = new Date(y, m - 2, 1, 0, 0, 0, 0);
      const end = new Date(y, m, d, 23, 59, 59, 999);
      return {
        start,
        end,
        shortLabel: '3 Bulan',
        financeMode: 'custom',
        month: m,
        year: y,
        customStartDate: toLocalDateString(start),
        customEndDate: toLocalDateString(end),
      };
    }
    case '6M': {
      const start = new Date(y, m - 5, 1, 0, 0, 0, 0);
      const end = new Date(y, m, d, 23, 59, 59, 999);
      return {
        start,
        end,
        shortLabel: '6 Bulan',
        financeMode: 'custom',
        month: m,
        year: y,
        customStartDate: toLocalDateString(start),
        customEndDate: toLocalDateString(end),
      };
    }
    case 'YTD': {
      const start = new Date(y, 0, 1, 0, 0, 0, 0);
      const end = new Date(y, 11, 31, 23, 59, 59, 999);
      return {
        start,
        end,
        shortLabel: 'Tahun Ini',
        financeMode: 'tahun',
        month: m,
        year: y,
        customStartDate: toLocalDateString(start),
        customEndDate: toLocalDateString(end),
      };
    }
    case '1Y': {
      const start = new Date(y - 1, m, d, 0, 0, 0, 0);
      const end = new Date(y, m, d, 23, 59, 59, 999);
      return {
        start,
        end,
        shortLabel: '1 Tahun',
        financeMode: 'custom',
        month: m,
        year: y,
        customStartDate: toLocalDateString(start),
        customEndDate: toLocalDateString(end),
      };
    }
    case '1M':
    default: {
      const start = new Date(y, m, 1, 0, 0, 0, 0);
      const end = new Date(y, m + 1, 0, 23, 59, 59, 999);
      return {
        start,
        end,
        shortLabel: 'Bulan Ini',
        financeMode: 'bulan',
        month: m,
        year: y,
        customStartDate: toLocalDateString(start),
        customEndDate: toLocalDateString(end),
      };
    }
  }
}

export interface FinanceControlBarProps {
  selectedOutlet?: string;
  onOutletChange?: (outlet: string) => void;
  outletOptions?: Array<{ id: string; name: string }>;
  showOutletFilter?: boolean;

  periodMode: FinancePeriodMode;
  onPeriodModeChange: (mode: FinancePeriodMode) => void;

  selectedMonth: number;
  onMonthChange: (month: number) => void;

  selectedYear: number;
  onYearChange: (year: number) => void;

  customStartDate: string;
  customEndDate: string;
  onCustomDateChange: (start: string, end: string) => void;
}

export const FinanceControlBar: React.FC<FinanceControlBarProps> = ({
  selectedOutlet = 'all',
  onOutletChange,
  outletOptions,
  showOutletFilter,
  periodMode,
  onPeriodModeChange,
  selectedMonth,
  onMonthChange,
  selectedYear,
  onYearChange,
  customStartDate,
  customEndDate,
  onCustomDateChange,
}) => {
  const shouldShowOutlet = showOutletFilter ?? Boolean(onOutletChange && outletOptions);

  const normalizedOutletValue = React.useMemo(() => {
    if (
      !selectedOutlet ||
      selectedOutlet === 'all' ||
      selectedOutlet === 'semua' ||
      selectedOutlet === 'Semua Outlet'
    ) {
      return 'all';
    }
    const found = outletOptions?.find(
      (o) => o.id === selectedOutlet || o.name.toLowerCase() === selectedOutlet.toLowerCase()
    );
    return found ? found.id : selectedOutlet;
  }, [selectedOutlet, outletOptions]);

  const formattedOutletOptions = React.useMemo(() => {
    return [
      { value: 'all', label: 'Semua Outlet' },
      ...(outletOptions || []).map((o) => ({ value: o.id || o.name, label: o.name })),
    ];
  }, [outletOptions]);

  return (
    <div className="bg-white p-2.5 sm:p-3 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col gap-2 font-jakarta">
      {/* Baris 1: Filter Outlet & Pilihan Periode */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-2.5">
        {/* Dropdown Outlet */}
        {shouldShowOutlet && onOutletChange && outletOptions && (
          <CustomDropdown
            options={formattedOutletOptions}
            value={normalizedOutletValue}
            onChange={(val) => onOutletChange(val)}
            icon={<Store className="w-3.5 h-3.5 text-[#6C47FF]" />}
            compact
            className="w-full md:w-auto shrink-0"
          />
        )}

        {/* Pilihan Periode Desktop: Segmented Control */}
        <div className="hidden md:flex items-center bg-slate-100/90 p-1 rounded-xl gap-0.5 text-xs font-semibold text-slate-600 shrink-0 select-none">
          {(['hari_ini', 'kemarin', 'bulan', 'tahun', 'custom'] as FinancePeriodMode[]).map((mode) => {
            const labelMap: Record<FinancePeriodMode, string> = {
              hari_ini: 'Hari Ini',
              kemarin: 'Kemarin',
              bulan: 'Bulan',
              tahun: 'Tahun',
              custom: 'Custom',
            };
            const isActive = periodMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  if (periodMode !== mode) {
                    onPeriodModeChange(mode);
                  }
                }}
                className={`px-3 py-1 rounded-lg text-xs transition-colors duration-150 ease-out whitespace-nowrap cursor-pointer border ${
                  isActive
                    ? 'bg-white text-[#6C47FF] font-bold shadow-xs border-slate-200/60'
                    : 'border-transparent text-slate-600 hover:text-[#1C1635] hover:bg-white/70 active:bg-white/90'
                }`}
              >
                {labelMap[mode]}
              </button>
            );
          })}
        </div>

        {/* Pilihan Periode Mobile: Dropdown Ringkas */}
        <div className="md:hidden w-full">
          <CustomDropdown
            options={[
              { value: 'hari_ini', label: 'Hari Ini' },
              { value: 'kemarin', label: 'Kemarin' },
              { value: 'bulan', label: 'Bulan' },
              { value: 'tahun', label: 'Tahun' },
              { value: 'custom', label: 'Custom' },
            ]}
            value={periodMode}
            onChange={(val) => onPeriodModeChange(val as FinancePeriodMode)}
            icon={<Calendar className="w-3.5 h-3.5 text-[#6C47FF]" />}
            compact
            className="w-full"
          />
        </div>
      </div>

      {/* Baris Kontekstual: Hanya Muncul Ketika Dibutuhkan */}
      {periodMode === 'bulan' && (
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
          <CustomDropdown
            options={MONTH_NAMES.map((name, idx) => ({ value: String(idx), label: name }))}
            value={String(selectedMonth)}
            onChange={(val) => onMonthChange(Number(val))}
            compact
            className="flex-1 sm:flex-initial"
          />
          <CustomDropdown
            options={AVAILABLE_YEARS.map((yr) => ({ value: String(yr), label: String(yr) }))}
            value={String(selectedYear)}
            onChange={(val) => onYearChange(Number(val))}
            compact
            className="flex-1 sm:flex-initial"
          />
        </div>
      )}

      {periodMode === 'tahun' && (
        <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-xs">
          <CustomDropdown
            options={AVAILABLE_YEARS.map((yr) => ({ value: String(yr), label: `Tahun ${yr}` }))}
            value={String(selectedYear)}
            onChange={(val) => onYearChange(Number(val))}
            compact
            className="w-full sm:w-auto"
          />
        </div>
      )}

      {periodMode === 'custom' && (
        <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-xs">
          <input
            type="date"
            value={customStartDate}
            onChange={(e) => {
              const val = e.target.value;
              if (val > customEndDate) onCustomDateChange(val, val);
              else onCustomDateChange(val, customEndDate);
            }}
            className="flex-1 sm:flex-initial sm:w-44 bg-slate-50 hover:bg-white border border-slate-200/90 hover:border-[#6C47FF]/50 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#1C1635] focus:outline-none focus:border-[#6C47FF] focus:ring-1 focus:ring-[#6C47FF]/20 cursor-pointer transition-colors duration-150 ease-out min-w-0"
          />
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <input
            type="date"
            value={customEndDate}
            onChange={(e) => {
              const val = e.target.value;
              if (val < customStartDate) onCustomDateChange(val, val);
              else onCustomDateChange(customStartDate, val);
            }}
            className="flex-1 sm:flex-initial sm:w-44 bg-slate-50 hover:bg-white border border-slate-200/90 hover:border-[#6C47FF]/50 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#1C1635] focus:outline-none focus:border-[#6C47FF] focus:ring-1 focus:ring-[#6C47FF]/20 cursor-pointer transition-colors duration-150 ease-out min-w-0"
          />
        </div>
      )}
    </div>
  );
};
