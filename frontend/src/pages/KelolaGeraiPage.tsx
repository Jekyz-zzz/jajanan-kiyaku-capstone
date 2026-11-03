import React, { useState, useMemo } from 'react';
import {
  Store,
  Plus,
  Search,
  MapPin,
  User,
  Phone,
  RotateCcw,
  Eye,
  Edit2,
  Power,
  ExternalLink,
  Receipt,
  DollarSign,
  Building2,
  Calendar,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useOutletStore } from '../hooks/useOutletStore';
import { OutletItem, OutletType, OutletStatus } from '../data/outletStore';
import { OutletFormModal } from '../components/modals/OutletFormModal';
import { OutletDetailModal } from '../components/modals/OutletDetailModal';

interface KelolaGeraiPageProps {
  onShowToast?: (message: string) => void;
}

export const KelolaGeraiPage: React.FC<KelolaGeraiPageProps> = ({ onShowToast }) => {
  const {
    outlets,
    activeOutlets,
    addOutlet,
    updateOutlet,
    toggleOutletStatus,
    getStats,
  } = useOutletStore();

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('Semua');
  const [statusFilter, setStatusFilter] = useState<string>('Semua');

  // Modal states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingOutlet, setEditingOutlet] = useState<OutletItem | null>(null);
  const [detailOutlet, setDetailOutlet] = useState<OutletItem | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Filtered outlets
  const filteredOutlets = useMemo(() => {
    return outlets.filter((item) => {
      const matchSearch =
        searchQuery === '' ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.managerName.toLowerCase().includes(searchQuery.toLowerCase());

      const matchType = typeFilter === 'Semua' || item.type === typeFilter;
      const matchStatus = statusFilter === 'Semua' || item.status === statusFilter;

      return matchSearch && matchType && matchStatus;
    });
  }, [outlets, searchQuery, typeFilter, statusFilter]);

  const handleOpenAdd = () => {
    setEditingOutlet(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (outlet: OutletItem) => {
    setEditingOutlet(outlet);
    setIsFormOpen(true);
  };

  const handleOpenDetail = (outlet: OutletItem) => {
    setDetailOutlet(outlet);
    setIsDetailOpen(true);
  };

  const handleSaveOutlet = (data: Omit<OutletItem, 'id' | 'createdAt'>) => {
    if (editingOutlet) {
      updateOutlet(editingOutlet.id, data);
      if (onShowToast) onShowToast(`Outlet "${data.name}" berhasil diperbarui.`);
    } else {
      const added = addOutlet(data);
      if (onShowToast) onShowToast(`Outlet "${added.name}" berhasil ditambahkan.`);
    }
  };

  const handleToggleStatus = (id: string) => {
    const res = toggleOutletStatus(id);
    if (res && onShowToast) {
      onShowToast(`Status outlet "${res.name}" diubah menjadi ${res.status}.`);
    }
    // Update active detail if currently viewing
    if (detailOutlet && detailOutlet.id === id && res) {
      setDetailOutlet(res);
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setTypeFilter('Semua');
    setStatusFilter('Semua');
  };

  const isFiltered =
    searchQuery.trim() !== '' || typeFilter !== 'Semua' || statusFilter !== 'Semua';

  return (
    <div className="w-full flex flex-col gap-4 sm:gap-5 font-['Plus_Jakarta_Sans'] pb-12 animate-in fade-in duration-200">
      {/* 1. Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/90 backdrop-blur-md p-4 sm:p-5 rounded-[26px] border border-white/80 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#1C1635] tracking-tight">
            Kelola Outlet
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Atur lokasi operasional, penanggung jawab, dan status outlet usaha Jajanan Kiyaku.
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] active:scale-98 text-white text-xs sm:text-sm font-semibold shadow-xs transition-all cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          <span>Tambah Outlet</span>
        </button>
      </div>

      {/* 2. Ringkasan Statistik Outlet */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-white/80 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 block mb-1">Total Outlet</span>
          <div className="text-2xl font-bold text-[#1C1635] tracking-tight tabular-nums">
            {outlets.length}
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5">Terdaftar dalam sistem</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-white/80 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 block mb-1">Outlet Aktif</span>
          <div className="text-2xl font-bold text-emerald-600 tracking-tight tabular-nums">
            {activeOutlets.length}
          </div>
          <p className="text-[10px] text-emerald-600/80 mt-0.5">Siap mencatat penjualan</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-white/80 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 block mb-1">Stand CFD & Event</span>
          <div className="text-2xl font-bold text-[#6C47FF] tracking-tight tabular-nums">
            {outlets.filter((o) => o.type === 'Stand CFD' || o.type === 'Outlet Sementara').length}
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5">Lokasi berkala / pop-up</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-white/80 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 block mb-1">Outlet Nonaktif</span>
          <div className="text-2xl font-bold text-slate-400 tracking-tight tabular-nums">
            {outlets.filter((o) => o.status === 'Nonaktif').length}
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5">Tutup / istirahat musim</p>
        </div>
      </div>

      {/* 3. Search & Filter Bar */}
      <div className="bg-white/90 backdrop-blur-md rounded-2xl p-3 sm:p-4 border border-white/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama outlet, kota, alamat, atau penanggung jawab..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50/80 border border-slate-200/80 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all"
          />
        </div>

        {/* Grouped Select Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Filter Jenis */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-semibold text-slate-500">Jenis:</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200/80 bg-slate-50 text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#6C47FF] cursor-pointer"
            >
              <option value="Semua">Semua Jenis</option>
              <option value="Outlet Tetap">Outlet Tetap</option>
              <option value="Stand CFD">Stand CFD</option>
              <option value="Outlet Cabang">Outlet Cabang</option>
              <option value="Outlet Sementara">Outlet Sementara</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>

          {/* Filter Status */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-semibold text-slate-500">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200/80 bg-slate-50 text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#6C47FF] cursor-pointer"
            >
              <option value="Semua">Semua Status</option>
              <option value="Aktif">Aktif Saja</option>
              <option value="Nonaktif">Nonaktif Saja</option>
            </select>
          </div>

          {/* Reset */}
          {isFiltered && (
            <button
              onClick={handleResetFilters}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              title="Reset Filter"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="text-[11px]">Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* 4. Daftar Kartu Gerai (Grid Responsive 1 / 2 / 3 cols) */}
      {filteredOutlets.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredOutlets.map((outlet) => {
            const stats = getStats(outlet);
            const isActive = outlet.status === 'Aktif';

            return (
              <div
                key={outlet.id}
                className="bg-white/95 backdrop-blur-md rounded-[26px] p-5 border border-white/80 shadow-xs hover:shadow-md hover:border-[#6C47FF]/25 transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#ECEAF8] text-[#6C47FF] border border-[#6C47FF]/20 uppercase tracking-wider">
                      {outlet.type}
                    </span>

                    <button
                      onClick={() => handleToggleStatus(outlet.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold transition-all cursor-pointer ${
                        isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200'
                      }`}
                      title={isActive ? 'Klik untuk menonaktifkan outlet' : 'Klik untuk mengaktifkan outlet'}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isActive ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}
                      />
                      <span>{outlet.status}</span>
                    </button>
                  </div>

                  {/* Gerai Name & City */}
                  <div className="mb-3">
                    <h3
                      onClick={() => handleOpenDetail(outlet)}
                      className="text-base font-bold text-[#1C1635] group-hover:text-[#6C47FF] transition-colors leading-snug cursor-pointer line-clamp-1"
                      title={outlet.name}
                    >
                      {outlet.name}
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">{outlet.city}</p>
                  </div>

                  {/* Address */}
                  <div className="flex items-start gap-2 text-xs text-slate-600 mb-3 bg-slate-50/80 p-2.5 rounded-xl border border-slate-100">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span className="line-clamp-2 leading-relaxed">{outlet.address}</span>
                  </div>

                  {/* Manager & WhatsApp */}
                  <div className="flex items-center justify-between text-xs py-2 border-t border-slate-100 mb-3">
                    <div className="flex items-center gap-1.5 text-slate-700">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-semibold truncate max-w-[140px]">{outlet.managerName}</span>
                    </div>

                    {outlet.managerPhone ? (
                      <a
                        href={`https://wa.me/${outlet.managerPhone.replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-[11px] text-emerald-600 hover:text-emerald-700 font-semibold cursor-pointer"
                        title="Kirim pesan WhatsApp"
                      >
                        <Phone className="w-3 h-3" />
                        <span>WhatsApp</span>
                      </a>
                    ) : (
                      <span className="text-[10px] text-slate-400">-</span>
                    )}
                  </div>

                  {/* Metrics Box (Multi-Gerai Sales Summary) */}
                  <div className="grid grid-cols-2 gap-2 bg-[#ECEAF8]/35 border border-[#6C47FF]/10 rounded-xl p-2.5 mb-4 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 font-medium block">Total Transaksi</span>
                      <span className="font-bold text-[#1C1635] text-sm tabular-nums">
                        {stats.totalTransactions}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-medium block">Ringkasan Penjualan</span>
                      <span className="font-bold text-emerald-700 text-sm tabular-nums truncate block">
                        Rp {stats.totalSales.toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 text-xs">
                  <button
                    onClick={() => handleOpenDetail(outlet)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-white hover:bg-[#ECEAF8] text-[#6C47FF] border border-[#6C47FF]/20 font-semibold transition-all cursor-pointer shadow-2xs"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Lihat Detail</span>
                  </button>

                  <button
                    onClick={() => handleOpenEdit(outlet)}
                    className="p-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Edit Data Outlet"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => handleToggleStatus(outlet.id)}
                    className={`p-2 rounded-xl transition-colors cursor-pointer ${
                      isActive
                        ? 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                        : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                    }`}
                    title={isActive ? 'Nonaktifkan outlet' : 'Aktifkan outlet'}
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Empty State */
        <div className="w-full bg-white/95 rounded-[26px] p-12 text-center border border-white/80 shadow-xs flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
            <Store className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-[#1C1635]">Tidak ada outlet yang cocok</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm">
            Tidak ditemukan outlet dengan kata kunci atau filter yang Anda pilih.
          </p>
          {isFiltered && (
            <button
              onClick={handleResetFilters}
              className="mt-4 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              Reset Semua Filter
            </button>
          )}
        </div>
      )}

      {/* Modals */}
      <OutletFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        outletToEdit={editingOutlet}
        onSave={handleSaveOutlet}
      />

      <OutletDetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        outlet={detailOutlet}
        stats={detailOutlet ? getStats(detailOutlet) : null}
        onEdit={(o) => {
          setIsDetailOpen(false);
          handleOpenEdit(o);
        }}
        onToggleStatus={handleToggleStatus}
      />
    </div>
  );
};

