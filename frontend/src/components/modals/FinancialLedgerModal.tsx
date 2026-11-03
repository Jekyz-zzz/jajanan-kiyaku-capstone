import React from 'react';
import { 
  ShoppingBag, 
  ReceiptText, 
  Percent, 
  PieChart, 
  Wallet, 
  Scale, 
  Info,
  CheckCircle2
} from 'lucide-react';
import { Modal } from '../common/Modal';

export interface FinancialLedgerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FinancialLedgerModal: React.FC<FinancialLedgerModalProps> = ({ isOpen, onClose }) => {
  const financialConcepts = [
    {
      title: '1. Total Penjualan (Omzet Kotor)',
      badge: 'Rp 48.750.000',
      badgeColor: 'bg-indigo-50 text-[#3C21B7] border-[#CB98ED]/40',
      icon: ShoppingBag,
      definition: 'Akumulasi nilai penjualan kotor dari seluruh outlet (Dine-In, GoFood, GrabFood, ShopeeFood, dan Katering) dalam periode berjalan sebelum dikurangi biaya apa pun.',
      formula: 'Total Penjualan = Jumlah Unit Terjual × Harga Jual Produk',
      note: 'Bukan keuntungan bersih usaha; mencerminkan volume transaksi.',
    },
    {
      title: '2. Harga Pokok Penjualan (HPP)',
      badge: 'Rp 18.230.000 (37.4%)',
      badgeColor: 'bg-amber-50 text-amber-800 border-amber-200',
      icon: ReceiptText,
      definition: 'Total biaya bahan baku langsung (daging smoked beef, telur, tepung, minyak) serta kemasan makanan yang melekat pada produk yang telah terjual.',
      formula: 'HPP = Biaya Bahan Baku Terpakai + Biaya Kemasan Makanan',
      note: 'Tidak mencakup sewa outlet atau gaji karyawan.',
    },
    {
      title: '3. Laba Kotor Usaha',
      badge: 'Rp 30.520.000 (Margin 62.6%)',
      badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
      icon: Percent,
      definition: 'Selisih langsung antara Total Penjualan dan HPP. Mengukur efisiensi penetapan harga resep camilan.',
      formula: 'Laba Kotor = Total Penjualan - HPP',
      note: 'Target operasional Kiyaku: minimal 60% agar menutup biaya operasional.',
    },
    {
      title: '4. Laba Bersih Usaha',
      badge: 'Rp 12.290.000 (Margin 25.2%)',
      badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      icon: PieChart,
      definition: 'Sisa keuntungan bersih setelah Laba Kotor dikurangi seluruh beban operasional (gaji karyawan, sewa outlet, listrik, gas elpiji, dan komisi platform).',
      formula: 'Laba Bersih = Laba Kotor - Beban Operasional (OpEx)',
      note: 'Hak bersih pemilik usaha yang dapat disisihkan sebagai dividen atau kas cadangan.',
    },
  ];

  const reconciliationConcepts = [
    {
      title: 'Saldo Kas Menurut Catatan',
      value: 'Rp 45.200.000',
      desc: 'Nilai kas yang seharusnya ada menurut pembukuan sistem dasbor.',
    },
    {
      title: 'Saldo Kas Aktual (Fisik & Rekening)',
      value: 'Rp 45.200.000',
      desc: 'Uang riil yang dihitung di laci kasir outlet ditambah saldo bank operasional.',
    },
    {
      title: 'Selisih Kas',
      value: 'Rp 0 (Sesuai / Klop)',
      desc: 'Perbedaan antara kas aktual dan catatan. Nilai Rp 0 menunjukkan pencatatan tertib.',
    },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Struktur Keuangan Usaha"
      subtitle="Standar Pencatatan Transaksi & Keuangan Jajanan Kiyaku"
      maxWidth="2xl"
    >
      {/* Notice on simulated sample data */}
      <div className="my-2 p-3.5 bg-[#ECEAF8]/50 border border-[#6C47FF]/20 rounded-2xl flex items-start gap-3">
        <Info className="w-5 h-5 text-[#6C47FF] shrink-0 mt-0.5" />
        <div className="text-xs text-slate-700">
          <span className="font-bold text-[#1C1635]">Simulasi Data: </span>
          Angka pada dashboard memisahkan secara terstruktur antara Penjualan, HPP, Laba Kotor, Laba Bersih, dan Rekonsiliasi Kas.
        </div>
      </div>

      {/* Bagian 1: Pemisahan Metrik Keuangan */}
      <div className="my-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
          1. Pemisahan Istilah Keuangan Utama
        </h4>
        <div className="space-y-3">
          {financialConcepts.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-[#8B63DA]/50 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-[#ECEAF8] flex items-center justify-center text-[#6C47FF]">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h5 className="text-xs sm:text-sm font-bold text-[#1C1635]">{item.title}</h5>
                  </div>
                  <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${item.badgeColor} tabular-nums`}>
                    {item.badge}
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed mb-2">
                  {item.definition}
                </p>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] bg-slate-50 p-2 rounded-xl border border-slate-100 gap-1.5 font-medium">
                  <span className="text-slate-500">Rumus: <strong className="text-slate-800 font-semibold">{item.formula}</strong></span>
                  <span className="text-[#6C47FF] font-medium">{item.note}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bagian 2: Rekonsiliasi Kas */}
      <div className="my-4 pt-3 border-t border-slate-100">
        <div className="flex items-center gap-2 mb-2.5">
          <Scale className="w-4 h-4 text-[#6C47FF]" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            2. Rekonsiliasi Kas
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          {reconciliationConcepts.map((item, idx) => (
            <div key={idx} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
              <span className="text-[10px] text-slate-400 block font-medium">{item.title}</span>
              <span className="font-bold text-[#1C1635] text-sm tabular-nums block mt-0.5 text-emerald-700">
                {item.value}
              </span>
              <p className="text-[10px] text-slate-500 mt-1 leading-snug">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end pt-3 border-t border-slate-100">
        <button
          onClick={onClose}
          className="px-4 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5B3AE0] text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          Tutup
        </button>
      </div>
    </Modal>
  );
};
