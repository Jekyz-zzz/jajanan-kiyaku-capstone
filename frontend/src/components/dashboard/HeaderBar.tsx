import React from 'react';
import { BarChart3, Download, Store } from 'lucide-react';
import { useOutletStore } from '../../hooks/useOutletStore';
import { CustomDropdown } from '../common/CustomDropdown';

export interface HeaderBarProps {
  onOpenMarginAnalysis: () => void;
  onOpenExportModal: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  onOpenMarginAnalysis,
  onOpenExportModal,
}) => {
  const { activeOutletId, setActiveOutlet, outletOptions } = useOutletStore();

  return (
    <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 pb-1">
      {/* Left: Clean Single Page Title & Global Outlet Context */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1635] font-['Plus_Jakarta_Sans']">
          Dashboard
        </h1>
        <div className="w-48 sm:w-52">
          <CustomDropdown
            value={activeOutletId}
            onChange={setActiveOutlet}
            options={outletOptions}
            compact
            icon={<Store className="w-3.5 h-3.5 text-[#6C47FF]" />}
            className="w-full text-xs"
          />
        </div>
      </div>

      {/* Right: Action Buttons (Rekapitulasi Kas & Ekspor Laporan) */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto justify-start sm:justify-end shrink-0">
        <button
          onClick={onOpenMarginAnalysis}
          className="flex-1 sm:flex-none justify-center flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-2xl bg-white/80 hover:bg-white border border-slate-200/80 text-slate-700 text-xs sm:text-sm font-semibold shadow-xs transition-all cursor-pointer whitespace-nowrap active:scale-98"
          title="Lihat Rincian Rekonsiliasi Kas dan Laba"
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
