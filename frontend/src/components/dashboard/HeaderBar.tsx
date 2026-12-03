import React from "react";
import { BarChart3, Calendar, Download } from "lucide-react";
import {
  DashboardPeriodFilter,
  DashboardPeriodMode,
} from "../../types/dashboard";
import { CustomDropdown } from "../common/CustomDropdown";

const DASHBOARD_PERIOD_OPTIONS: { value: DashboardPeriodMode; label: string }[] = [
  { value: "hari_ini", label: "Hari Ini" },
  { value: "bulan_ini", label: "Bulan Ini" },
  { value: "tahun_ini", label: "Tahun Ini" },
  { value: "rentang_tanggal", label: "Rentang Tanggal" },
];

export interface HeaderBarProps {
  periodFilter: DashboardPeriodFilter;
  onPeriodChange: (filter: DashboardPeriodFilter) => void;
  onOpenMarginAnalysis: () => void;
  onOpenExportModal: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  periodFilter,
  onPeriodChange,
  onOpenMarginAnalysis,
  onOpenExportModal,
}) => {
  return (
    <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 pb-1">
      {/* Left: Page Title */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1635] font-['Plus_Jakarta_Sans']">
          Dashboard
        </h1>
      </div>

      {/* Right: Global Period Filter & Action Buttons */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto justify-start sm:justify-end shrink-0">
        <CustomDropdown
          options={DASHBOARD_PERIOD_OPTIONS}
          value={periodFilter.mode}
          onChange={(val) =>
            onPeriodChange({
              ...periodFilter,
              mode: val as DashboardPeriodMode,
            })
          }
          icon={<Calendar className="w-4 h-4 text-[#6C47FF]" />}
          compact
          align="right"
          triggerClassName="!rounded-2xl !bg-white/85 hover:!bg-white !border-slate-200/80 !text-slate-700 !text-xs sm:!text-sm !font-semibold !shadow-xs !py-2 !px-3"
        />

        {periodFilter.mode === "rentang_tanggal" && (
          <div className="flex flex-wrap items-center gap-1.5 bg-white/85 border border-slate-200/80 rounded-2xl px-3 py-1.5 shadow-xs">
            <input
              type="date"
              aria-label="Tanggal mulai"
              value={periodFilter.startDate}
              max={periodFilter.endDate || undefined}
              onChange={(e) => {
                const nextStart = e.target.value;
                onPeriodChange({
                  ...periodFilter,
                  startDate: nextStart,
                  endDate:
                    periodFilter.endDate && nextStart > periodFilter.endDate
                      ? nextStart
                      : periodFilter.endDate,
                });
              }}
              className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
            />
            <span className="text-slate-400 text-xs">–</span>
            <input
              type="date"
              aria-label="Tanggal akhir"
              value={periodFilter.endDate}
              min={periodFilter.startDate || undefined}
              onChange={(e) => {
                const nextEnd = e.target.value;
                onPeriodChange({
                  ...periodFilter,
                  endDate: nextEnd,
                  startDate:
                    periodFilter.startDate && nextEnd < periodFilter.startDate
                      ? nextEnd
                      : periodFilter.startDate,
                });
              }}
              className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
            />
          </div>
        )}

        <button
          onClick={onOpenMarginAnalysis}
          className="flex-1 sm:flex-none justify-center flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-2xl bg-white/80 hover:bg-white border border-slate-200/80 text-slate-700 text-xs sm:text-sm font-semibold shadow-xs transition-all cursor-pointer whitespace-nowrap active:scale-98"
          title="Rincian Rekonsiliasi Kas dan Laba"
        >
          <BarChart3 className="w-4 h-4 text-[#6C47FF]" />
          <span>Rekapitulasi Kas</span>
        </button>

        <button
          onClick={onOpenExportModal}
          className="flex-1 sm:flex-none justify-center flex items-center gap-2 px-3 sm:px-4 py-2 rounded-2xl bg-white/95 hover:bg-white border border-[#6C47FF]/25 hover:border-[#6C47FF]/50 text-[#6C47FF] text-xs sm:text-sm font-semibold shadow-xs hover:shadow-sm transition-all cursor-pointer whitespace-nowrap group active:scale-98"
        >
          <Download className="w-4 h-4 text-[#6C47FF] group-hover:translate-y-0.5 transition-transform" />
          <span>Ekspor Laporan</span>
        </button>
      </div>
    </div>
  );
};
