import React, { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronDown, Check, X, Clock, ArrowRight } from 'lucide-react';

export type PeriodMode = 'hari_ini' | 'tanggal' | 'bulan' | 'tahun' | 'rentang';

export interface CompactPeriodValue {
  mode: PeriodMode;
  startDate: Date;
  endDate: Date;
  label: string;
  specificDate?: string; // 'YYYY-MM-DD'
  month?: number; // 0-11
  year?: number; // 2024..2026
  customStartDate?: string; // 'YYYY-MM-DD'
  customEndDate?: string; // 'YYYY-MM-DD'
}

interface CompactPeriodFilterProps {
  value: CompactPeriodValue;
  onChange: (val: CompactPeriodValue) => void;
  className?: string;
  compactOnMobile?: boolean;
}

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
];

const AVAILABLE_YEARS = [2026, 2025, 2024];

export const getDefaultPeriodValue = (): CompactPeriodValue => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  return {
    mode: 'bulan',
    startDate: start,
    endDate: end,
    label: `${MONTH_SHORT[now.getMonth()]} ${now.getFullYear()}`,
    month: now.getMonth(),
    year: now.getFullYear(),
  };
};

export const getTodayPeriodValue = (): CompactPeriodValue => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  return {
    mode: 'hari_ini',
    startDate: start,
    endDate: end,
    label: 'Hari Ini',
  };
};

export const CompactPeriodFilter: React.FC<CompactPeriodFilterProps> = ({
  value,
  onChange,
  className = '',
  compactOnMobile = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activePopover, setActivePopover] = useState<PeriodMode | null>(null);

  // Temporary picker states
  const todayIso = new Date().toISOString().slice(0, 10);
  const [tempDate, setTempDate] = useState(value.specificDate || todayIso);
  const [tempMonth, setTempMonth] = useState(value.month ?? new Date().getMonth());
  const [tempYear, setTempYear] = useState(value.year ?? new Date().getFullYear());
  const [tempRangeStart, setTempRangeStart] = useState(() => {
    if (value.customStartDate) return value.customStartDate;
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().slice(0, 10);
  });
  const [tempRangeEnd, setTempRangeEnd] = useState(value.customEndDate || todayIso);

  // Close popover when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setActivePopover(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // 1. Select Hari Ini
  const handleSelectToday = () => {
    setActivePopover(null);
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    onChange({
      mode: 'hari_ini',
      startDate: start,
      endDate: end,
      label: 'Hari Ini',
    });
  };

  // 2. Select Specific Tanggal
  const handleApplySpecificDate = (dateStr: string) => {
    setActivePopover(null);
    const [y, m, d] = dateStr.split('-').map(Number);
    const start = new Date(y, m - 1, d, 0, 0, 0);
    const end = new Date(y, m - 1, d, 23, 59, 59, 999);
    const formatted = start.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    onChange({
      mode: 'tanggal',
      startDate: start,
      endDate: end,
      label: formatted,
      specificDate: dateStr,
    });
  };

  // 3. Select Month & Year
  const handleApplyMonth = (mIdx: number, yr: number) => {
    setActivePopover(null);
    const start = new Date(yr, mIdx, 1, 0, 0, 0);
    const end = new Date(yr, mIdx + 1, 0, 23, 59, 59, 999);
    onChange({
      mode: 'bulan',
      startDate: start,
      endDate: end,
      label: `${MONTH_SHORT[mIdx]} ${yr}`,
      month: mIdx,
      year: yr,
    });
  };

  // 4. Select Full Year
  const handleApplyYear = (yr: number) => {
    setActivePopover(null);
    const start = new Date(yr, 0, 1, 0, 0, 0);
    const end = new Date(yr, 11, 31, 23, 59, 59, 999);
    onChange({
      mode: 'tahun',
      startDate: start,
      endDate: end,
      label: `Tahun ${yr}`,
      year: yr,
    });
  };

  // 5. Select Range
  const handleApplyRange = () => {
    setActivePopover(null);
    const [sy, sm, sd] = tempRangeStart.split('-').map(Number);
    const [ey, em, ed] = tempRangeEnd.split('-').map(Number);
    const start = new Date(sy, sm - 1, sd, 0, 0, 0);
    const end = new Date(ey, em - 1, ed, 23, 59, 59, 999);
    const fmtStart = start.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    const fmtEnd = end.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    onChange({
      mode: 'rentang',
      startDate: start,
      endDate: end,
      label: `${fmtStart} - ${fmtEnd}`,
      customStartDate: tempRangeStart,
      customEndDate: tempRangeEnd,
    });
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {/* Segmented Control Pill Container */}
      <div className="bg-[#ECEAF8]/90 backdrop-blur-md p-1 rounded-2xl border border-[#DECDF6] shadow-xs flex items-center gap-1 overflow-x-auto max-w-full font-['Plus_Jakarta_Sans'] no-scrollbar">
        {/* BUTTON 1: Hari Ini */}
        <button
          type="button"
          onClick={handleSelectToday}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer ${
            value.mode === 'hari_ini'
              ? 'bg-[#6C47FF] text-white font-bold shadow-xs'
              : 'text-slate-600 hover:text-[#1C1635] hover:bg-white/70'
          }`}
        >
          Hari Ini
        </button>

        {/* BUTTON 2: Tanggal Tertentu */}
        <button
          type="button"
          onClick={() => setActivePopover(activePopover === 'tanggal' ? null : 'tanggal')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-150 flex items-center gap-1.5 cursor-pointer ${
            value.mode === 'tanggal'
              ? 'bg-[#6C47FF] text-white font-bold shadow-xs'
              : 'text-slate-600 hover:text-[#1C1635] hover:bg-white/70'
          }`}
        >
          <Calendar className={`w-3.5 h-3.5 ${value.mode === 'tanggal' ? 'text-white' : 'text-[#6C47FF]'}`} />
          <span>{value.mode === 'tanggal' ? value.label : 'Tanggal'}</span>
          <ChevronDown className="w-3 h-3 opacity-60" />
        </button>

        {/* BUTTON 3: Bulan */}
        <button
          type="button"
          onClick={() => setActivePopover(activePopover === 'bulan' ? null : 'bulan')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-150 flex items-center gap-1.5 cursor-pointer ${
            value.mode === 'bulan'
              ? 'bg-[#6C47FF] text-white font-bold shadow-xs'
              : 'text-slate-600 hover:text-[#1C1635] hover:bg-white/70'
          }`}
        >
          <span>{value.mode === 'bulan' ? value.label : 'Bulan'}</span>
          <ChevronDown className="w-3 h-3 opacity-60" />
        </button>

        {/* BUTTON 4: Tahun */}
        <button
          type="button"
          onClick={() => setActivePopover(activePopover === 'tahun' ? null : 'tahun')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-150 flex items-center gap-1.5 cursor-pointer ${
            value.mode === 'tahun'
              ? 'bg-[#6C47FF] text-white font-bold shadow-xs'
              : 'text-slate-600 hover:text-[#1C1635] hover:bg-white/70'
          }`}
        >
          <span>{value.mode === 'tahun' ? value.label : 'Tahun'}</span>
          <ChevronDown className="w-3 h-3 opacity-60" />
        </button>

        {/* BUTTON 5: Rentang Tanggal */}
        <button
          type="button"
          onClick={() => setActivePopover(activePopover === 'rentang' ? null : 'rentang')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-150 flex items-center gap-1.5 cursor-pointer ${
            value.mode === 'rentang'
              ? 'bg-[#6C47FF] text-white font-bold shadow-xs'
              : 'text-slate-600 hover:text-[#1C1635] hover:bg-white/70'
          }`}
        >
          <span>{value.mode === 'rentang' ? value.label : 'Rentang'}</span>
          <ChevronDown className="w-3 h-3 opacity-60" />
        </button>
      </div>

      {/* ==================================================================== */}
      {/* POPOVER 1: PILIH TANGGAL TERTENTU                                    */}
      {/* ==================================================================== */}
      {activePopover === 'tanggal' && (
        <div className="absolute left-0 sm:left-auto right-0 sm:right-auto mt-2 w-72 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-white/80 p-3.5 z-50 animate-in fade-in zoom-in-95 duration-150 text-xs">
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-100">
            <span className="font-bold text-[#1C1635] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#6C47FF]" />
              <span>Pilih Tanggal Spesifik</span>
            </span>
            <button
              onClick={() => setActivePopover(null)}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            <input
              type="date"
              value={tempDate}
              onChange={(e) => setTempDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF]"
            />

            <div className="flex items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  const y = new Date();
                  y.setDate(y.getDate() - 1);
                  const str = y.toISOString().slice(0, 10);
                  setTempDate(str);
                  handleApplySpecificDate(str);
                }}
                className="flex-1 py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] transition-colors"
              >
                Kemarin
              </button>
              <button
                type="button"
                onClick={() => handleApplySpecificDate(tempDate)}
                className="flex-1 py-1.5 px-2 rounded-lg bg-[#6C47FF] hover:bg-[#5835E5] text-white font-bold text-[11px] shadow-xs transition-colors"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* POPOVER 2: PILIH BULAN & TAHUN                                       */}
      {/* ==================================================================== */}
      {activePopover === 'bulan' && (
        <div className="absolute left-0 sm:left-auto right-0 sm:right-auto mt-2 w-72 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-white/80 p-3.5 z-50 animate-in fade-in zoom-in-95 duration-150 text-xs">
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-100">
            <span className="font-bold text-[#1C1635]">Pilih Bulan & Tahun</span>
            <select
              value={tempYear}
              onChange={(e) => setTempYear(Number(e.target.value))}
              className="text-xs font-bold text-[#6C47FF] bg-purple-50 px-2.5 py-1 rounded-lg border border-purple-100 focus:outline-none cursor-pointer"
            >
              {AVAILABLE_YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {MONTH_SHORT.map((name, idx) => {
              const isSelected = (value.mode === 'bulan' && value.month === idx && (value.year || 2026) === tempYear);
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => handleApplyMonth(idx, tempYear)}
                  className={`py-2 px-1 rounded-xl text-center text-xs font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#6C47FF] text-white font-bold shadow-xs'
                      : 'bg-slate-50 hover:bg-purple-50/80 text-slate-700 hover:text-[#6C47FF]'
                  }`}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* POPOVER 3: PILIH TAHUN PENUH                                         */}
      {/* ==================================================================== */}
      {activePopover === 'tahun' && (
        <div className="absolute left-0 sm:left-auto right-0 sm:right-auto mt-2 w-56 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-white/80 p-3 z-50 animate-in fade-in zoom-in-95 duration-150 text-xs">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
            <span className="font-bold text-[#1C1635]">Pilih Tahun</span>
            <button
              onClick={() => setActivePopover(null)}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            {AVAILABLE_YEARS.map((yr) => {
              const isSelected = (value.mode === 'tahun' && value.year === yr);
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => handleApplyYear(yr)}
                  className={`w-full py-2 px-3 rounded-xl text-left text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#6C47FF] text-white font-bold shadow-xs'
                      : 'bg-slate-50 hover:bg-purple-50 text-slate-700 hover:text-[#6C47FF]'
                  }`}
                >
                  <span>Tahun {yr}</span>
                  {isSelected && <Check className="w-3.5 h-3.5" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* POPOVER 4: PILIH RENTANG TANGGAL (CUSTOM)                            */}
      {/* ==================================================================== */}
      {activePopover === 'rentang' && (
        <div className="absolute left-0 sm:left-auto right-0 sm:right-auto mt-2 w-72 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-white/80 p-3.5 z-50 animate-in fade-in zoom-in-95 duration-150 text-xs">
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-100">
            <span className="font-bold text-[#1C1635]">Rentang Tanggal</span>
            <button
              onClick={() => setActivePopover(null)}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={tempRangeStart}
                onChange={(e) => setTempRangeStart(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[#6C47FF]"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={tempRangeEnd}
                onChange={(e) => setTempRangeEnd(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[#6C47FF]"
              />
            </div>

            {/* Quick Range Presets */}
            <div className="flex items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  const prev = new Date();
                  prev.setDate(now.getDate() - 6);
                  setTempRangeStart(prev.toISOString().slice(0, 10));
                  setTempRangeEnd(now.toISOString().slice(0, 10));
                }}
                className="flex-1 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-semibold text-center transition-colors"
              >
                7 Hari Terakhir
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  const prev = new Date();
                  prev.setDate(now.getDate() - 29);
                  setTempRangeStart(prev.toISOString().slice(0, 10));
                  setTempRangeEnd(now.toISOString().slice(0, 10));
                }}
                className="flex-1 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-semibold text-center transition-colors"
              >
                30 Hari Terakhir
              </button>
            </div>

            <button
              type="button"
              onClick={handleApplyRange}
              className="w-full py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer mt-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Terapkan Rentang</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

