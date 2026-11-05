import React, { useState, useEffect, useRef } from 'react';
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
  Menu,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  ShoppingBag,
  Wrench,
  X,
  User,
  Settings,
  Store,
} from 'lucide-react';
import { OUTLETS, OutletOption } from '../../data/mockData';
import { useInventoryStore } from '../../hooks/useInventoryStore';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import { useOutletStore } from '../../hooks/useOutletStore';
import { ProfileModal } from '../modals/ProfileModal';
import { SettingsModal } from '../modals/SettingsModal';
import { useProfileStore } from '../../hooks/useProfileStore';
import { CustomDropdown } from '../common/CustomDropdown';

interface TopNavigationProps {
  selectedOutlet?: OutletOption;
  setSelectedOutlet?: (outlet: OutletOption) => void;
  onOpenNewTransaction: () => void;
  onOpenLedgerModal: () => void;
  onOpenMobileMenu: () => void;
  onShowToast?: (msg: string) => void;
}

export const TopNavigation: React.FC<TopNavigationProps> = ({
  selectedOutlet,
  setSelectedOutlet,
  onOpenNewTransaction,
  onOpenLedgerModal,
  onOpenMobileMenu,
  onShowToast,
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  const { metrics: invMetrics, equipment } = useInventoryStore();
  const { transactions } = useTransactionStore();
  const { activeOutlets, activeOutletId, activeOutletName, setActiveOutlet, outletOptions } = useOutletStore();
  const { profile } = useProfileStore();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [isAllRead, setIsAllRead] = useState(false);

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Compute real notifications from actual state
  interface NotificationItem {
    id: string;
    type: 'critical_stock' | 'equipment_maintenance' | 'recent_order';
    title: string;
    description: string;
    time: string;
    link: string;
  }

  const realNotifications: NotificationItem[] = [];

  // 1. Critical ingredients
  invMetrics.criticalIngredients.slice(0, 3).forEach((ing) => {
    realNotifications.push({
      id: `stock-${ing.id}`,
      type: 'critical_stock',
      title: ing.stockQuantity <= 0 ? `Stok Habis: ${ing.name}` : `Stok Menipis: ${ing.name}`,
      description: `Tersisa ${ing.stockQuantity} ${ing.unit} (Batas minimum: ${ing.minStock} ${ing.unit})`,
      time: ing.lastUpdated || 'Hari ini',
      link: '/inventaris',
    });
  });

  // 2. Equipment needing maintenance
  equipment
    .filter((eq) => eq.condition !== 'Baik')
    .slice(0, 2)
    .forEach((eq) => {
      realNotifications.push({
        id: `eq-${eq.id}`,
        type: 'equipment_maintenance',
        title: `Peralatan ${eq.condition}: ${eq.name}`,
        description: `${eq.totalUnits} unit di ${eq.storageLocation}`,
        time: 'Peringatan Peralatan',
        link: '/inventaris',
      });
    });

  // 3. Latest transaction
  if (transactions.length > 0) {
    const latest = transactions[0];
    const timeFormatted = new Date(latest.createdAt).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
    realNotifications.push({
      id: `tx-${latest.id}`,
      type: 'recent_order',
      title: `Pesanan Baru: ${latest.code}`,
      description: `${latest.itemsSummary.split(',')[0]} · Rp ${latest.totalAmount.toLocaleString(
        'id-ID'
      )}`,
      time: `${timeFormatted} WIB`,
      link: '/transaksi',
    });
  }

  const unreadCount = isAllRead ? 0 : realNotifications.length;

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
      {/* Floating horizontal navigation bar with translucent violet & glassmorphism */}
      <nav
        aria-label="Navigasi Utama Kiyaku"
        className="w-full bg-[#E5DFFA]/85 backdrop-blur-xl border border-white/80 rounded-[24px] sm:rounded-[26px] px-2.5 sm:px-4 lg:px-5 py-2 sm:py-2.5 flex items-center justify-between gap-1.5 sm:gap-2 shadow-xs transition-all"
      >
        {/* Left: Kiyaku Logo & Wordmark */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <NavLink
            to="/dashboard"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl overflow-hidden flex items-center justify-center shrink-0 hover:scale-105 active:scale-95 transition-transform cursor-pointer"
            title="Jajanan Kiyaku Dashboard"
          >
            <img
              src="/logo-kiyaku.png"
              alt="Logo Jajanan Kiyaku"
              className="w-full h-full object-contain"
            />
          </NavLink>

          <div className="hidden sm:flex flex-col justify-center">
            <span className="text-xs sm:text-sm font-bold tracking-tight text-[#1C1635] leading-none">
              Jajanan Kiyaku
            </span>
          </div>

          {/* Global Outlet Selector Pill (Desktop / Tablet) */}
          <div className="hidden lg:flex items-center shrink-0 ml-1">
            <CustomDropdown
              value={activeOutletId}
              onChange={setActiveOutlet}
              options={outletOptions}
              compact
              icon={<Store className="w-3.5 h-3.5 text-[#6C47FF]" />}
              className="w-44 xl:w-48"
            />
          </div>
        </div>

        {/* Center: Navigation Menu Items */}
        <div className="hidden md:flex items-center justify-center gap-0.5 lg:gap-1 xl:gap-1.5 flex-1 max-w-2xl mx-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname.startsWith(item.path);

            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={`flex items-center gap-1.5 px-2 py-1.5 lg:px-2.5 xl:px-3 rounded-xl text-[11.5px] lg:text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${isActive
                  ? 'bg-white text-[#6C47FF] font-bold shadow-xs ring-1 ring-[#6C47FF]/15'
                  : 'text-slate-700 hover:text-[#1C1635] hover:bg-white/60'
                  }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#6C47FF]' : 'text-slate-400'}`} />
                {item.label === 'Produk & HPP' ? (
                  <>
                    <span className="hidden xl:inline">Produk & HPP</span>
                    <span className="xl:hidden">Produk</span>
                  </>
                ) : (
                  <span>{item.label}</span>
                )}
              </NavLink>
            );
          })}
        </div>

        {/* Right: Actions, Notifications & Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Transaction Action Button (Desktop/Tablet only; Mobile uses bottom CTA) */}
          <button
            onClick={onOpenNewTransaction}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] active:bg-[#4A2BC9] text-white text-xs font-bold shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
            title="Buka Transaksi Baru"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
            <span>Transaksi Baru</span>
          </button>

          {/* Notifications Bell */}
          <div className="relative shrink-0" ref={notifRef}>
            <button
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowProfileMenu(false);
              }}
              className="w-8 h-8 rounded-full bg-white hover:bg-slate-50 border border-slate-200/80 flex items-center justify-center text-slate-600 hover:text-slate-900 shadow-xs transition-colors cursor-pointer relative"
              title="Notifikasi Operasional"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#6C47FF]" />
              )}
            </button>

            {/* Notification Popover (White Card, Shadow Soft, Viewport Safe) */}
            {showNotifications && (
              <div className="absolute right-0 mt-2.5 w-80 sm:w-88 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-xl border border-slate-200/80 p-3.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-[#1C1635]">Notifikasi Operasional</span>
                    {unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#ECEAF8] text-[#6C47FF]">
                        {unreadCount}
                      </span>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      onClick={() => setIsAllRead(true)}
                      className="text-[11px] text-[#6C47FF] hover:text-[#5835E5] font-semibold cursor-pointer"
                    >
                      Tandai Semua Dibaca
                    </button>
                  )}
                </div>

                {realNotifications.length === 0 ? (
                  <div className="py-7 text-center text-xs text-slate-400">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
                    <p className="font-semibold text-slate-700">Semua Terpantau Aman</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Tidak ada peringatan stok atau pesanan tertunda.
                    </p>
                  </div>
                ) : (
                  <div className="mt-2.5 space-y-2 max-h-[320px] overflow-y-auto pr-0.5">
                    {realNotifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => {
                          setShowNotifications(false);
                          navigate(n.link);
                        }}
                        className="p-2.5 rounded-xl border border-slate-100 hover:border-[#6C47FF]/30 hover:bg-slate-50 transition-all cursor-pointer flex items-start gap-2.5"
                      >
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${n.type === 'critical_stock'
                            ? 'bg-amber-50 text-amber-600'
                            : n.type === 'equipment_maintenance'
                              ? 'bg-rose-50 text-rose-600'
                              : 'bg-emerald-50 text-emerald-600'
                            }`}
                        >
                          {n.type === 'critical_stock' ? (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          ) : n.type === 'equipment_maintenance' ? (
                            <Wrench className="w-3.5 h-3.5" />
                          ) : (
                            <ShoppingBag className="w-3.5 h-3.5" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <p className="font-bold text-xs text-[#1C1635] truncate">{n.title}</p>
                            {!isAllRead && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#6C47FF] shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 leading-snug line-clamp-2">
                            {n.description}
                          </p>
                          <span className="text-[10px] text-slate-400 mt-1 block">{n.time}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* User Profile Avatar */}
          <div className="relative shrink-0" ref={profileRef}>
            <button
              onClick={() => {
                setShowProfileMenu(!showProfileMenu);
                setShowNotifications(false);
              }}
              className="w-8 h-8 rounded-full ring-2 ring-[#6C47FF]/20 overflow-hidden shadow-xs hover:ring-[#6C47FF] transition-all cursor-pointer flex items-center justify-center bg-[#ECEAF8] text-[#6C47FF] border border-white"
              title={`Profil Pengelola (${profile.name})`}
            >
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-[11px] font-extrabold tracking-wider text-[#6C47FF] uppercase">
                  {profile.initials}
                </span>
              )}
            </button>

            {/* Profile Popover (Soft Glassmorphism, Clean, Viewport Safe) */}
            {showProfileMenu && (
              <div className="absolute right-0 mt-2.5 w-64 max-w-[calc(100vw-2rem)] bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-white/80 p-2.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-2 border-b border-slate-100 flex items-center gap-2.5">
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.name}
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-purple-100"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center font-extrabold text-xs shrink-0 border border-purple-100">
                      {profile.initials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1C1635] truncate leading-tight">
                      {profile.name}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">{profile.role}</p>
                  </div>
                </div>

                {/* Outlet selector */}
                <div className="px-2 py-2 border-b border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                    Outlet Aktif
                  </span>
                  <CustomDropdown
                    value={activeOutletId}
                    onChange={(val) => {
                      setActiveOutlet(val);
                      const found = OUTLETS.find((o) => o.id === val);
                      if (found && setSelectedOutlet) setSelectedOutlet(found);
                    }}
                    options={outletOptions}
                    compact
                    icon={<Store className="w-3.5 h-3.5 text-[#6C47FF]" />}
                    className="w-full"
                  />
                </div>

                {/* Profile Menu Actions: Profil Saya, Kelola Gerai, Pengaturan, Keluar */}
                <div className="mt-1 space-y-0.5 text-xs text-slate-700">
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      setIsProfileModalOpen(true);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>Profil Saya</span>
                    </span>
                    <ChevronRight className="w-3 h-3 text-slate-400" />
                  </button>

                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      navigate('/kelola-gerai');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Store className="w-3.5 h-3.5 text-[#6C47FF]" />
                      <span className="font-semibold text-[#1C1635]">Kelola Outlet</span>
                    </span>
                    <ChevronRight className="w-3 h-3 text-slate-400" />
                  </button>

                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      setIsSettingsModalOpen(true);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Settings className="w-3.5 h-3.5 text-slate-400" />
                      <span>Pengaturan</span>
                    </span>
                    <ChevronRight className="w-3 h-3 text-slate-400" />
                  </button>

                  <div className="border-t border-slate-100 my-1" />

                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      alert('Sesi operasional kasir tetap aman dan tersinkronisasi.');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-rose-50 text-rose-600 flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5 text-rose-400" />
                    <span>Keluar Akun</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Menu Hamburger Button */}
          <button
            onClick={onOpenMobileMenu}
            className="md:hidden w-8 h-8 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/80 flex items-center justify-center text-[#1C1635] shadow-xs active:scale-95 transition-all cursor-pointer shrink-0"
            title="Menu Navigasi"
            aria-label="Buka Menu"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </nav>

      {/* Modals triggered from Profile Menu */}
      <ProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        selectedOutlet={selectedOutlet}
        onShowToast={onShowToast}
      />

      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        onShowToast={onShowToast}
      />
    </header>
  );
};
