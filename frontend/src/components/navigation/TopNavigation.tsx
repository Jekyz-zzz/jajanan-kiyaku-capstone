import React, { useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  UtensilsCrossed,
  Receipt,
  Wallet,
  Boxes,
  FileBarChart,
  Bell,
  Plus,
  LogOut,
  Menu
} from 'lucide-react';
import { OUTLETS, OutletOption } from '../../data/mockData';

interface TopNavigationProps {
  selectedOutlet: OutletOption;
  setSelectedOutlet: (outlet: OutletOption) => void;
  onOpenNewTransaction: () => void;
  onOpenLedgerModal: () => void;
  onOpenMobileMenu: () => void;
}

export const TopNavigation: React.FC<TopNavigationProps> = ({
  selectedOutlet,
  setSelectedOutlet,
  onOpenNewTransaction,
  onOpenLedgerModal,
  onOpenMobileMenu,
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const navItems = [
    {
      path: '/dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      path: '/produk-hpp',
      label: 'Produk & HPP',
      icon: UtensilsCrossed,
    },
    {
      path: '/transaksi',
      label: 'Transaksi',
      icon: Receipt,
    },
    {
      path: '/keuangan',
      label: 'Keuangan',
      icon: Wallet,
    },
    {
      path: '/inventaris',
      label: 'Inventaris',
      icon: Boxes,
    },
    {
      path: '/laporan',
      label: 'Laporan',
      icon: FileBarChart,
    },
  ];

  return (
    <header className="w-full relative z-40">
      {/* Floating horizontal navigation bar with rounded pill styling */}
      <nav
        aria-label="Navigasi Utama Kiyaku"
        className="w-full bg-[#EDE7F6]/90 backdrop-blur-xl border border-white/70 rounded-[26px] px-3 sm:px-4 lg:px-5 py-2 sm:py-2.5 flex items-center justify-between gap-2 shadow-xs transition-all"
      >
        {/* Left: Kiyaku Logo & Wordmark */}
        <div className="flex items-center gap-2.5 shrink-0">
          <NavLink
            to="/dashboard"
            className="w-9 h-9 rounded-xl overflow-hidden flex items-center justify-center shrink-0 hover:scale-105 active:scale-95 transition-transform cursor-pointer"
            title="Jajanan Kiyaku Dashboard"
          >
            <img
              src="/logo-kiyaku.png"
              alt="Logo Jajanan Kiyaku"
              className="w-full h-full object-contain"
            />
          </NavLink>

          <div className="hidden sm:flex flex-col justify-center">
            <span className="text-sm font-bold tracking-tight text-[#1C1635] leading-none">
              Jajanan Kiyaku
            </span>
          </div>
        </div>

        {/* Center: Navigation Menu Items - Desktop & Tablet (Direct navigation, no dropdowns) */}
        <div className="hidden md:flex items-center justify-center gap-0.5 lg:gap-1.5 flex-1 max-w-2xl mx-1 sm:mx-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname.startsWith(item.path);

            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 lg:px-3 lg:py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${isActive
                    ? 'bg-white text-[#1C1635] font-bold shadow-xs ring-1 ring-black/5'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#3C21B7]' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>

        {/* Right: Kasir POS, Notifications & User Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">

          {/* Quick Transaction Action Button */}
          <button
            onClick={onOpenNewTransaction}
            className="flex items-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-[#8B63DA] hover:bg-[#7B53CD] active:bg-[#6A42BD] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
            <span className="hidden sm:inline">Transaksi Baru</span>
            <span className="sm:hidden">POS</span>
          </button>

          {/* Notifications Bell */}
          <div className="relative shrink-0">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="w-8 h-8 rounded-full bg-white/70 hover:bg-white border border-slate-200/50 flex items-center justify-center text-slate-600 hover:text-slate-900 shadow-xs transition-colors cursor-pointer relative"
              title="Notifikasi Operasional"
            >
              <Bell className="w-3.5 h-3.5" />
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#8B63DA]" />
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-100 p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-800">Notifikasi Gerai (3)</span>
                  <span className="text-[10px] text-[#8B63DA] font-semibold cursor-pointer">Tandai Baca</span>
                </div>
                <div className="mt-2 space-y-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-[#FAF7FD] border border-[#E9DCF8]">
                    <p className="font-semibold text-[#1C1635]">Stok Risoles Menipis</p>
                    <p className="text-slate-500 text-[11px] mt-0.5">Gerai Tebet tersisa 14 porsi, proyeksi habis pukul 16:30.</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <p className="font-semibold text-slate-800">Pesanan Katering Masuk</p>
                    <p className="text-slate-500 text-[11px] mt-0.5">85 snack box untuk Gerai Senopati (Rp 3.440.000).</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* User Profile Avatar */}
          <div className="relative shrink-0">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="w-8 h-8 rounded-full ring-2 ring-[#8B63DA]/30 overflow-hidden shadow-xs hover:ring-[#8B63DA] transition-all cursor-pointer flex items-center justify-center bg-gradient-to-tr from-[#CB98ED] to-[#8B63DA]"
              title="Profil & Pengaturan Toko"
            >
              <img
                src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80"
                alt="Pengelola Kiyaku"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
              <span className="text-[10px] font-bold text-white uppercase">SK</span>
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-100 p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-2 border-b border-slate-100 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#EDE7F6] text-[#3C21B7] flex items-center justify-center font-bold text-xs">
                    SK
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 leading-tight">Siti Rahmawati</p>
                    <p className="text-[10px] text-slate-500">Pemilik & Kepala Dapur</p>
                  </div>
                </div>

                {/* Outlet selector inside profile */}
                <div className="px-2 py-2 border-b border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                    Pilih Outlet
                  </span>
                  <select
                    value={selectedOutlet.id}
                    onChange={(e) => {
                      const found = OUTLETS.find((o) => o.id === e.target.value);
                      if (found) setSelectedOutlet(found);
                    }}
                    className="w-full text-xs font-semibold text-[#1C1635] bg-[#FAF7FD] border border-[#DECDF6] rounded-xl px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-[#8B63DA]"
                  >
                    {OUTLETS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-1 space-y-0.5 text-xs text-slate-700">
                  <button
                    onClick={() => onOpenLedgerModal()}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Wallet className="w-3.5 h-3.5 text-slate-400" />
                    <span>Buku Kas & Rekonsiliasi</span>
                  </button>
                  <button
                    onClick={() => navigate('/produk-hpp')}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <UtensilsCrossed className="w-3.5 h-3.5 text-slate-400" />
                    <span>Manajemen Resep & HPP</span>
                  </button>
                  <div className="border-t border-slate-100 my-1" />
                  <button className="w-full text-left px-3 py-2 rounded-xl hover:bg-rose-50 text-rose-600 flex items-center gap-2 cursor-pointer">
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Keluar Akun</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Menu Hamburger Button */}
          <button
            onClick={onOpenMobileMenu}
            className="md:hidden w-8 h-8 rounded-full bg-white/70 hover:bg-white border border-slate-200/50 flex items-center justify-center text-slate-600"
            title="Buka Menu"
          >
            <Menu className="w-4 h-4" />
          </button>

        </div>
      </nav>
    </header>
  );
};
