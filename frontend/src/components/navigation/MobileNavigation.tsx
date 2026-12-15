import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  X,
  LayoutDashboard,
  UtensilsCrossed,
  Receipt,
  Wallet,
  FileBarChart,
  BarChart3,
  Plus,
  ChevronRight,
  Store,
  Sparkles,
  User,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { OUTLETS, OutletOption } from '../../data/mockData';
import { useProfileStore } from '../../hooks/useProfileStore';
import { useOutletStore } from '../../hooks/useOutletStore';
import { useAuthStore } from '../../hooks/useAuthStore';
import { ProfileModal } from '../modals/ProfileModal';
import { CustomDropdown } from '../common/CustomDropdown';

interface MobileNavigationProps {
  isOpen: boolean;
  onClose: () => void;
  selectedOutlet?: OutletOption;
  setSelectedOutlet?: (outlet: OutletOption) => void;
  onOpenNewTransaction: () => void;
  onShowToast?: (msg: string) => void;
}

export const MobileNavigation: React.FC<MobileNavigationProps> = ({
  isOpen,
  onClose,
  selectedOutlet,
  setSelectedOutlet,
  onOpenNewTransaction,
  onShowToast,
}) => {
  const navigate = useNavigate();
  const { profile } = useProfileStore();
  const { activeOutletId, setActiveOutlet, outletOptions } = useOutletStore();
  const { isAdminPusat } = useAuthStore();
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const navItems = [
    {
      path: '/dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      description: 'Omzet, order, beban & performa'
    },
    {
      path: '/produk-hpp',
      label: 'Produk & HPP',
      icon: UtensilsCrossed,
      description: 'Kelola produk, resep, dan HPP otomatis'
    },
    {
      path: '/transaksi',
      label: 'Transaksi',
      icon: Receipt,
      description: 'Kasir POS & riwayat pesanan'
    },
    ...(isAdminPusat
      ? [
          {
            path: '/keuangan',
            label: 'Keuangan',
            icon: Wallet,
            description: 'Pemasukan, pengeluaran & saldo kas',
          },
        ]
      : []),
    {
      path: '/laporan',
      label: 'Laporan',
      icon: FileBarChart,
      description: 'Laba rugi bulanan & ekspor data'
    },
    ...(isAdminPusat
      ? [
          {
            path: '/analitik',
            label: 'Analitik',
            icon: BarChart3,
            description: 'Insight Data Science & tren usaha'
          },
        ]
      : []),
    {
      path: '/kelola-gerai',
      label: 'Kelola Outlet',
      icon: Store,
      description: 'Lokasi cabang & stand operasional'
    },
  ];

  return (
    <>
      <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#1C1635]/60 backdrop-blur-xs"
          />

          {/* Drawer Panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="relative w-80 max-w-[85vw] h-full bg-[#ECEAF8] p-5 shadow-2xl flex flex-col justify-between overflow-y-auto font-['Plus_Jakarta_Sans'] border-l border-white/60"
          >
            <div>
              {/* Header */}
              <div className="flex items-center justify-between pb-3.5 border-b border-slate-200/80 mb-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl overflow-hidden flex items-center justify-center shrink-0">
                    <img
                      src="/logo-kiyaku.png"
                      alt="Logo Jajanan Kiyaku"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#1C1635]">Jajanan Kiyaku</h3>
                  </div>
                </div>

                <button
                  onClick={onClose}
                  className="w-8 h-8 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/80 flex items-center justify-center text-slate-600 cursor-pointer shadow-xs active:scale-95 transition-all"
                  aria-label="Tutup Menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* User Profile Card */}
              <div className="mb-3.5 bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">
                <div
                  onClick={() => setIsProfileModalOpen(true)}
                  className="flex items-center gap-2.5 cursor-pointer hover:opacity-85 transition-opacity"
                  title="Klik untuk melihat dan mengedit profil"
                >
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.name}
                      className="w-9 h-9 rounded-full object-cover shrink-0 border border-purple-100 shadow-xs"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center font-extrabold text-xs shrink-0 border border-purple-100 shadow-xs">
                      {profile.initials}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#1C1635] truncate">{profile.name}</span>
                      <ShieldCheck className="w-3.5 h-3.5 text-[#6C47FF] shrink-0" />
                    </div>
                    <p className="text-[10px] text-slate-400 truncate">{profile.role}</p>
                  </div>
                  <span className="text-[10px] text-[#6C47FF] font-semibold underline">Edit</span>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-col gap-1.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Store className="w-3 h-3 text-[#6C47FF]" />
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
                    className="w-full text-xs"
                  />
                </div>
              </div>

              {/* Main Nav Links */}
              <div className="space-y-1 mb-4">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block px-1 mb-1.5">
                  Menu Utama
                </span>
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `flex items-center gap-3 p-2 rounded-2xl transition-all ${isActive
                          ? 'bg-white text-[#1C1635] shadow-xs font-bold ring-1 ring-purple-100'
                          : 'text-slate-700 hover:bg-white/60 font-medium'
                        }`
                      }
                    >
                      <div className="w-8 h-8 rounded-xl bg-white text-[#6C47FF] flex items-center justify-center shrink-0 shadow-xs border border-purple-50">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold">{item.label}</div>
                        <div className="text-[10px] text-slate-400 truncate">{item.description}</div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                    </NavLink>
                  );
                })}
              </div>

              {/* Quick Actions */}
              <div className="space-y-2 pt-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block px-1">
                  Aksi Cepat
                </span>

                <button
                  onClick={() => {
                    onClose();
                    onOpenNewTransaction();
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs cursor-pointer active:scale-98 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>Transaksi Baru</span>
                </button>

                <button
                  onClick={() => {
                    onClose();
                    navigate('/kelola-gerai');
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-white text-slate-700 hover:text-[#6C47FF] border border-slate-200/80 text-xs font-semibold flex items-center justify-center gap-2 shadow-xs cursor-pointer active:scale-98 transition-all"
                >
                  <Store className="w-4 h-4 text-[#6C47FF]" />
                  <span>Kelola Outlet</span>
                </button>

                {isAdminPusat && (
                  <button
                    onClick={() => {
                      onClose();
                      navigate('/manajemen-akun');
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-white text-slate-700 hover:text-[#6C47FF] border border-slate-200/80 text-xs font-semibold flex items-center justify-center gap-2 shadow-xs cursor-pointer active:scale-98 transition-all"
                  >
                    <Users className="w-4 h-4 text-[#6C47FF]" />
                    <span>Manajemen Akun</span>
                  </button>
                )}
              </div>
            </div>

            {/* Bottom spacer */}
            <div className="pt-2" />
          </motion.div>
        </div>
      )}
    </AnimatePresence>

    {/* Profile Modal for Mobile Drawer */}
    <ProfileModal
      isOpen={isProfileModalOpen}
      onClose={() => setIsProfileModalOpen(false)}
      selectedOutlet={selectedOutlet}
      onShowToast={onShowToast}
    />
  </>
);
};
