import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  X,
  LayoutDashboard,
  UtensilsCrossed,
  Receipt,
  Wallet,
  Boxes,
  FileBarChart,
  Plus,
  ChevronRight,
  Store,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { OUTLETS, OutletOption } from '../../data/mockData';

interface MobileNavigationProps {
  isOpen: boolean;
  onClose: () => void;
  selectedOutlet: OutletOption;
  setSelectedOutlet: (outlet: OutletOption) => void;
  onOpenNewTransaction: () => void;
  onOpenLedgerModal: () => void;
}

export const MobileNavigation: React.FC<MobileNavigationProps> = ({
  isOpen,
  onClose,
  selectedOutlet,
  setSelectedOutlet,
  onOpenNewTransaction,
  onOpenLedgerModal,
}) => {
  const navigate = useNavigate();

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
      description: 'Kelola produk, harga jual, dan biaya produksi'
    },
    {
      path: '/transaksi',
      label: 'Transaksi',
      icon: Receipt,
      description: 'Kasir POS & riwayat pesanan'
    },
    {
      path: '/keuangan',
      label: 'Keuangan',
      icon: Wallet,
      description: 'Pemasukan, pengeluaran & saldo'
    },
    {
      path: '/inventaris',
      label: 'Inventaris',
      icon: Boxes,
      description: 'Manajemen persediaan & bahan'
    },
    {
      path: '/laporan',
      label: 'Laporan',
      icon: FileBarChart,
      description: 'Laba rugi bulanan & ekspor'
    },
    {
      path: '/kelola-gerai',
      label: 'Kelola Gerai',
      icon: Store,
      description: 'Lokasi cabang & stand operasional'
    },
  ];

  return (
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
              <div className="flex items-center justify-between pb-4 border-b border-purple-200/60 mb-4">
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
                    <p className="text-[10px] text-slate-500">Menu & Navigasi Cepat</p>
                  </div>
                </div>

                <button
                  onClick={onClose}
                  className="w-8 h-8 rounded-full bg-white/70 hover:bg-white flex items-center justify-center text-slate-600 cursor-pointer shadow-xs"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Outlet Selector */}
              <div className="mb-4 bg-white/80 p-3 rounded-2xl border border-white">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Outlet Aktif
                </label>
                <select
                  value={selectedOutlet.id}
                  onChange={(e) => {
                    const found = OUTLETS.find((o) => o.id === e.target.value);
                    if (found) setSelectedOutlet(found);
                  }}
                  className="w-full text-xs font-semibold text-[#1C1635] bg-transparent focus:outline-none"
                >
                  {OUTLETS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Main Nav Links (Direct Navigation, No Submenus) */}
              <div className="space-y-1.5 mb-4">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block px-1 mb-1">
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
                        `flex items-center gap-3 p-2.5 rounded-2xl transition-all ${isActive
                          ? 'bg-white text-[#1C1635] shadow-xs font-bold ring-1 ring-black/5'
                          : 'text-slate-700 hover:bg-white/60 font-medium'
                        }`
                      }
                    >
                      <div className="w-8 h-8 rounded-xl bg-white text-[#6C47FF] flex items-center justify-center shrink-0 shadow-xs">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold">{item.label}</div>
                        <div className="text-[10px] text-slate-400 truncate">{item.description}</div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </NavLink>
                  );
                })}
              </div>

              {/* Quick Actions */}
              <div className="space-y-2 pt-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block px-1">
                  Aksi Cepat
                </span>

                <button
                  onClick={() => {
                    onClose();
                    onOpenNewTransaction();
                  }}
                  className="w-full py-2.5 px-3 rounded-2xl bg-[#6C47FF] hover:bg-[#5B3AE0] text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-xs cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Transaksi Baru</span>
                </button>

                <button
                  onClick={() => {
                    onClose();
                    navigate('/kelola-gerai');
                  }}
                  className="w-full py-2.5 px-3 rounded-2xl bg-white text-[#6C47FF] border border-[#6C47FF]/20 hover:bg-[#6C47FF]/5 text-xs font-semibold flex items-center justify-center gap-2 shadow-xs cursor-pointer transition-colors"
                >
                  <Store className="w-4 h-4 text-[#6C47FF]" />
                  <span>Pengaturan Gerai</span>
                </button>
              </div>
            </div>

            {/* Bottom info */}
            <div className="pt-4 border-t border-purple-200/60 text-[10px] text-slate-400 text-center">
              Jajanan Kiyaku SaaS © 2026
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
