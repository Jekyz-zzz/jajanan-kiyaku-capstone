import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  UtensilsCrossed,
  Receipt,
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
      <div className="max-w-md mx-auto flex items-center justify-around">
        {/* 1. Dashboard */}
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all cursor-pointer ${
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
          <span className="text-[10px] mt-0.5 tracking-tight">Dashboard</span>
        </NavLink>

        {/* 2. Produk & HPP */}
        <NavLink
          to="/produk-hpp"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all cursor-pointer ${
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
          <span className="text-[10px] mt-0.5 tracking-tight">Produk</span>
        </NavLink>

        {/* 3. Center CTA: + Transaksi Baru (Thumb-friendly elevated circular button) */}
        <button
          type="button"
          onClick={onOpenNewTransaction}
          className="relative -top-3.5 flex flex-col items-center justify-center cursor-pointer group focus:outline-none"
          title="Buat Transaksi Baru"
        >
          <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#5835E5] to-[#7B57FF] text-white flex items-center justify-center shadow-md shadow-[#6C47FF]/35 group-active:scale-95 transition-transform border-2 border-white">
            <Plus className="w-6 h-6" strokeWidth={2.5} />
          </div>
          <span className="text-[10px] font-extrabold text-[#6C47FF] mt-0.5 tracking-tight whitespace-nowrap">
            + Transaksi
          </span>
        </button>

        {/* 4. Transaksi */}
        <NavLink
          to="/transaksi"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all cursor-pointer ${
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
          <span className="text-[10px] mt-0.5 tracking-tight">Transaksi</span>
        </NavLink>

        {/* 5. Menu Lainnya (Keuangan, Inventaris, Laporan, Outlet, dll) */}
        <button
          type="button"
          onClick={onOpenMenuDrawer}
          className="flex flex-col items-center justify-center py-1 px-2.5 rounded-xl text-slate-500 hover:text-[#1C1635] font-medium cursor-pointer"
        >
          <div className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors">
            <Menu className="w-4 h-4" />
          </div>
          <span className="text-[10px] mt-0.5 tracking-tight">Menu</span>
        </button>
      </div>
    </nav>
  );
};

