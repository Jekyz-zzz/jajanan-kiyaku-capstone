import React, { useState } from 'react';
import { Search, Plus, Upload, Edit2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { MASTER_INGREDIENTS, IngredientItem } from '../../data/productHppData';

interface BahanBakuTableProps {
  onOpenImportModal: () => void;
  onOpenAddIngredientModal: () => void;
}

export const BahanBakuTable: React.FC<BahanBakuTableProps> = ({
  onOpenImportModal,
  onOpenAddIngredientModal,
}) => {
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('Semua');

  const categories = ['Semua', 'Daging & Protein', 'Bahan Pokok', 'Saus & Bumbu', 'Kemasan'];

  const filtered = MASTER_INGREDIENTS.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase()) || item.supplier.toLowerCase().includes(search.toLowerCase());
    const matchesCat = filterCategory === 'Semua' || item.category === filterCategory;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="w-full bg-white rounded-[26px] p-5 sm:p-6 shadow-xs border border-white/80 flex flex-col gap-4">
      {/* Table Header & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-base font-bold text-[#1C1635]">
            Master Data Bahan Baku & Supplier
          </h3>
          <p className="text-xs text-slate-500">
            Daftar harga satuan yang terhubung langsung ke seluruh formula resep HPP
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenImportModal}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Impor Data CSV</span>
          </button>

          <button
            onClick={onOpenAddIngredientModal}
            className="px-3.5 py-2 rounded-xl bg-[#3C21B7] hover:bg-[#2F1796] text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-[#3C21B7]/20 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Bahan</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari bahan baku atau nama supplier..."
            className="w-full pl-9 pr-4 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#8B63DA]"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar text-xs">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setFilterCategory(c)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filterCategory === c
                  ? 'bg-[#1C1635] text-white font-semibold'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
              <th className="py-2.5 px-3">Nama Bahan Baku</th>
              <th className="py-2.5 px-3">Kategori</th>
              <th className="py-2.5 px-3">Harga Satuan</th>
              <th className="py-2.5 px-3">Stok Gudang</th>
              <th className="py-2.5 px-3">Supplier Utama</th>
              <th className="py-2.5 px-3 text-right">Terakhir Update</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((item) => {
              const isLowStock = item.stockQuantity <= item.minStock;
              return (
                <tr key={item.id} className="hover:bg-[#FAF7FD] transition-colors">
                  <td className="py-3 px-3 font-bold text-[#1C1635]">
                    {item.name}
                  </td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-medium">
                      {item.category}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono font-bold text-[#3C21B7]">
                    Rp {item.unitPrice.toLocaleString('id-ID')} / {item.unit}
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-1.5">
                      <span className={`font-semibold tabular-nums ${isLowStock ? 'text-amber-600' : 'text-slate-700'}`}>
                        {item.stockQuantity} {item.unit}
                      </span>
                      {isLowStock && (
                        <span className="text-[9px] bg-amber-100 text-amber-700 font-bold px-1.5 py-0.5 rounded-md">
                          Kritis
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-slate-600">
                    {item.supplier}
                  </td>
                  <td className="py-3 px-3 text-right text-slate-400 font-mono text-[11px]">
                    {item.lastUpdated}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
