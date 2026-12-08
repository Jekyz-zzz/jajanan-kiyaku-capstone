import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  UtensilsCrossed,
  Receipt,
  ChartNoAxesCombined,
  Plus,
  Menu,
} from 'lucide-react';

interface MobileBottomNavProps {
  onOpenNewTransaction: () => void;
  onOpenMenuDrawer: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  onOpenNewTransaction,
  onOpenMenuDrawer,
}) => {
  const location = useLocation();

  const isCurrentActive = (path: string) => {
    return location.pathname.startsWith(path);
  };

  return (
    <nav
      aria-label="Navigasi Bawah Mobile"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xl border-t border-[#DECDF6]/90 shadow-[0_-4px_24px_rgba(28,22,53,0.08)] px-2 py-1.5 font-['Plus_Jakarta_Sans']"
      style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
    >
      <div className="max-w-md mx-auto grid grid-cols-6 items-center gap-0.5">
        {/* 1. Dashboard */}
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer ${
              isActive
                ? 'text-[#6C47FF] font-bold'
                : 'text-slate-500 hover:text-[#1C1635] font-medium'
            }`
          }
        >
          <div
            className={`w-7 h-7 rounded-xl flex items-center justify-center transition-all ${
              isCurrentActive('/dashboard') ? 'bg-[#ECEAF8] text-[#6C47FF]' : 'text-slate-500'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
          </div>
          <span className="text-[9.5px] sm:text-[10px] mt-0.5 tracking-tight truncate max-w-full">Dashboard</span>
        </NavLink>

        {/* 2. Produk & HPP */}
        <NavLink
          to="/produk-hpp"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer ${
              isActive
                ? 'text-[#6C47FF] font-bold'
                : 'text-slate-500 hover:text-[#1C1635] font-medium'
            }`
          }
        >
          <div
            className={`w-7 h-7 rounded-xl flex items-center justify-center transition-all ${
              isCurrentActive('/produk-hpp') ? 'bg-[#ECEAF8] text-[#6C47FF]' : 'text-slate-500'
            }`}
          >
            <UtensilsCrossed className="w-4 h-4" />
          </div>
          <span className="text-[9.5px] sm:text-[10px] mt-0.5 tracking-tight truncate max-w-full">Produk</span>
        </NavLink>

        {/* 3. Center CTA: + Icon Only (Thumb-friendly compact elevated button) */}
        <button
          type="button"
          onClick={onOpenNewTransaction}
          className="relative -top-2 flex items-center justify-center cursor-pointer group focus:outline-none shrink-0 mx-auto"
          title="Buat Transaksi Baru"
          aria-label="Buat Transaksi Baru"
        >
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#5835E5] to-[#7B57FF] text-white flex items-center justify-center shadow-md shadow-[#6C47FF]/35 group-active:scale-95 transition-transform border-2 border-white">
            <Plus className="w-5 h-5" strokeWidth={2.5} />
          </div>
        </button>

        {/* 4. Transaksi */}
        <NavLink
          to="/transaksi"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer ${
              isActive
                ? 'text-[#6C47FF] font-bold'
                : 'text-slate-500 hover:text-[#1C1635] font-medium'
            }`
          }
        >
          <div
            className={`w-7 h-7 rounded-xl flex items-center justify-center transition-all ${
              isCurrentActive('/transaksi') ? 'bg-[#ECEAF8] text-[#6C47FF]' : 'text-slate-500'
            }`}
          >
            <Receipt className="w-4 h-4" />
          </div>
          <span className="text-[9.5px] sm:text-[10px] mt-0.5 tracking-tight truncate max-w-full">Transaksi</span>
        </NavLink>

        {/* 5. Analitik */}
        <NavLink
          to="/analitik"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer ${
              isActive
                ? 'text-[#6C47FF] font-bold'
                : 'text-slate-500 hover:text-[#1C1635] font-medium'
            }`
          }
        >
          <div
            className={`w-7 h-7 rounded-xl flex items-center justify-center transition-all ${
              isCurrentActive('/analitik') ? 'bg-[#ECEAF8] text-[#6C47FF]' : 'text-slate-500'
            }`}
          >
            <ChartNoAxesCombined className="w-4 h-4" />
          </div>
          <span className="text-[9.5px] sm:text-[10px] mt-0.5 tracking-tight truncate max-w-full">Analitik</span>
        </NavLink>

        {/* 6. Menu Lainnya (Keuangan, Laporan, Outlet, dll) */}
        <button
          type="button"
          onClick={onOpenMenuDrawer}
          className="flex flex-col items-center justify-center py-1 px-1 rounded-xl text-slate-500 hover:text-[#1C1635] font-medium cursor-pointer"
        >
          <div className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors">
            <Menu className="w-4 h-4" />
          </div>
          <span className="text-[9.5px] sm:text-[10px] mt-0.5 tracking-tight truncate max-w-full">Menu</span>
        </button>
      </div>
    </nav>
  );
};

