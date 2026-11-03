import React from 'react';
import {
  X,
  Store,
  MapPin,
  User,
  Phone,
  FileText,
  Calendar,
  DollarSign,
  Receipt,
  Edit2,
  Power,
  ExternalLink,
  Clock,
} from 'lucide-react';
import { OutletItem, OutletPerformanceStats } from '../../data/outletStore';

export interface OutletDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  outlet: OutletItem | null;
  stats: OutletPerformanceStats | null;
  onEdit: (outlet: OutletItem) => void;
  onToggleStatus: (id: string) => void;
}

export const OutletDetailModal: React.FC<OutletDetailModalProps> = ({
  isOpen,
  onClose,
  outlet,
  stats,
  onEdit,
  onToggleStatus,
}) => {
  if (!isOpen || !outlet) return null;

  const isActive = outlet.status === 'Aktif';

  const formatWAUrl = (phone?: string) => {
    if (!phone) return '#';
    let clean = phone.replace(/[^0-9]/g, '');
    if (clean.startsWith('0')) clean = '62' + clean.slice(1);
    const msg = `Halo ${outlet.managerName}, saya menghubungi dari Manajemen Jajanan Kiyaku terkait operasional ${outlet.name}.`;
    return `https://wa.me/${clean}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']">
      <div className="relative w-full max-w-xl bg-white/95 backdrop-blur-md rounded-[28px] border border-white/80 shadow-2xl p-5 sm:p-6 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center shrink-0">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-[#1C1635] leading-snug">
                  {outlet.name}
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-500 border border-slate-200'
                  }`}
                >
                  {outlet.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {outlet.type} · {outlet.city}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="space-y-4 text-xs">
          {/* Quick Performance Summary Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-[#ECEAF8]/40 border border-[#6C47FF]/15">
              <div className="flex items-center gap-2 text-slate-500 mb-1">
                <Receipt className="w-4 h-4 text-[#6C47FF]" />
                <span className="text-[11px] font-semibold">Total Transaksi</span>
              </div>
              <div className="text-xl sm:text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums">
                {stats?.totalTransactions || 0}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {stats?.completedOrdersCount || 0} pesanan selesai
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50/50 border border-emerald-200/60">
              <div className="flex items-center gap-2 text-slate-500 mb-1">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                <span className="text-[11px] font-semibold">Ringkasan Penjualan</span>
              </div>
              <div className="text-xl sm:text-2xl font-bold text-emerald-700 tracking-tight tabular-nums">
                Rp {(stats?.totalSales || 0).toLocaleString('id-ID')}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Akumulasi pendapatan selesai</p>
            </div>
          </div>

          {/* Operational Details Card */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Alamat / Lokasi Operasional
                </span>
                <p className="text-xs text-slate-800 font-medium leading-relaxed mt-0.5">
                  {outlet.address}
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200/60 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-start gap-2.5">
                <User className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Penanggung Jawab
                  </span>
                  <p className="text-xs text-slate-800 font-semibold mt-0.5">
                    {outlet.managerName}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Nomor WhatsApp
                  </span>
                  {outlet.managerPhone ? (
                    <a
                      href={formatWAUrl(outlet.managerPhone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 font-semibold mt-0.5 group"
                    >
                      <span>{outlet.managerPhone}</span>
                      <ExternalLink className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                    </a>
                  ) : (
                    <span className="text-xs text-slate-400 mt-0.5 block">-</span>
                  )}
                </div>
              </div>
            </div>

            {outlet.description && (
              <div className="pt-2 border-t border-slate-200/60 flex items-start gap-2.5">
                <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Keterangan
                  </span>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    {outlet.description}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Riwayat Transaksi Terkini Outlet */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Aktivitas Transaksi Terbaru Outlet
              </span>
              <span className="text-[10px] text-slate-400">
                {stats?.recentTransactions?.length || 0} riwayat tercatat
              </span>
            </div>

            {stats && stats.recentTransactions.length > 0 ? (
              <div className="border border-slate-200/80 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 font-semibold text-[10.5px] uppercase border-b border-slate-200/70">
                      <tr>
                        <th className="py-2 px-3">Kode & Waktu</th>
                        <th className="py-2 px-3">Ringkasan Menu</th>
                        <th className="py-2 px-3 text-right">Nominal</th>
                        <th className="py-2 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {stats.recentTransactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="font-bold text-[#1C1635] block">{tx.code}</span>
                            <span className="text-[10px] text-slate-400">
                              {new Date(tx.createdAt).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 max-w-[180px] truncate text-slate-700">
                            {tx.itemsSummary}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-[#1C1635] whitespace-nowrap">
                            Rp {tx.totalAmount.toLocaleString('id-ID')}
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[9.5px] font-semibold ${
                                tx.status === 'lunas' || tx.status === 'selesai'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {tx.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-slate-50 text-center border border-slate-200/60">
                <p className="text-xs text-slate-500 font-medium">
                  Belum ada catatan transaksi di outlet ini.
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Transaksi baru yang diarahkan ke outlet ini akan otomatis terdata di sini.
                </p>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
            <button
              onClick={() => {
                onToggleStatus(outlet.id);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{isActive ? 'Nonaktifkan Outlet' : 'Aktifkan Outlet'}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  onClose();
                  onEdit(outlet);
                }}
                className="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                <span>Edit Outlet</span>
              </button>

              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

