import React, { useState } from 'react';
import {
  X,
  PlusCircle,
  Receipt,
  Calendar,
  Wallet,
  Building2,
  User,
  AlertTriangle,
  CheckCircle2,
  Coins,
  ChevronDown,
  Info
} from 'lucide-react';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import { ExpenseCategory, PaymentAccountType, ExpenseRecord } from '../../data/transactionStore';

interface NewExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExpenseAdded?: (expense: ExpenseRecord) => void;
}

const CATEGORIES: { value: ExpenseCategory; label: string; desc: string }[] = [
  { value: 'Operasional', label: 'Operasional', desc: 'Listrik, air, gas, sewa & operasional gerai' },
  { value: 'Bahan Baku', label: 'Bahan Baku', desc: 'Daging, ayam, telur, tepung & bumbu resep' },
  { value: 'Kemasan', label: 'Kemasan', desc: 'Dus box kiyaku, plastik klip, paper bag' },
  { value: 'Transportasi', label: 'Transportasi', desc: 'Bensin, tol, kurir & distribusi antar gerai' },
  { value: 'Gaji', label: 'Gaji & Upah', desc: 'Gaji karyawan, lembur, uang makan kasir' },
  { value: 'Peralatan', label: 'Peralatan & Servis', desc: 'Service deep fryer, kompor & peralatan masak' },
  { value: 'Lainnya', label: 'Lainnya', desc: 'Beban administrasi, langganan IT, lain-lain' },
];

const PIC_OPTIONS = [
  'Siti Rahmawati (Pemilik)',
  'Agus Subekti (Dapur Pusat)',
  'Budi Santoso (Logistik & Driver)',
  'Kasir Tebet Central',
  'Kasir Senopati Express',
  'Kasir Bintaro Sektor 9',
];

const OUTLET_OPTIONS = [
  'Gerai Tebet Central (Pusat)',
  'Gerai Senopati Express',
  'Gerai Bintaro Sektor 9',
  'Dapur Pusat Tebet',
  'Semua Gerai',
];

export const NewExpenseModal: React.FC<NewExpenseModalProps> = ({
  isOpen,
  onClose,
  onExpenseAdded,
}) => {
  const { accounts, recordExpense } = useTransactionStore();

  // Helper for local datetime string
  const getTodayDateTime = () => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  };

  const [dateStr, setDateStr] = useState(getTodayDateTime());
  const [category, setCategory] = useState<ExpenseCategory>('Operasional');
  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [paymentAccount, setPaymentAccount] = useState<PaymentAccountType>('kas_tunai');
  const [pic, setPic] = useState('Siti Rahmawati (Pemilik)');
  const [outlet, setOutlet] = useState('Gerai Tebet Central (Pusat)');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const numericAmount = parseInt(amountStr.replace(/[^0-9]/g, '') || '0', 10);
  const selectedAccountObj = accounts.find((a) => a.id === paymentAccount);
  const currentBalance = selectedAccountObj?.currentBalance || 0;
  const isBalanceInsufficient = numericAmount > currentBalance;

  const handleQuickAddAmount = (addValue: number) => {
    const current = numericAmount;
    setAmountStr((current + addValue).toString());
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim()) {
      setErrorMsg('Mohon isi judul atau keterangan pengeluaran');
      return;
    }

    if (numericAmount <= 0) {
      setErrorMsg('Nominal pengeluaran harus lebih besar dari Rp 0');
      return;
    }

    try {
      const recorded = recordExpense({
        category,
        title: title.trim(),
        amount: numericAmount,
        paymentAccount,
        pic,
        outlet,
        notes: notes.trim() || undefined,
        customDate: new Date(dateStr).toISOString(),
      });

      if (onExpenseAdded) {
        onExpenseAdded(recorded);
      }

      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menyimpan pengeluaran');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-100 flex flex-col max-h-[92vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-purple-50/50 via-white to-indigo-50/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#8B63DA] to-[#3C21B7] flex items-center justify-center text-white shadow-md shadow-purple-900/10">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800 tracking-tight font-jakarta">
                Catat Pengeluaran Baru
              </h2>
              <p className="text-xs text-slate-500 font-jakarta">
                Beban operasional & pembelian langsung memotong saldo kas/bank usaha
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {errorMsg && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Tanggal & Kategori Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-jakarta">
                Tanggal & Waktu
              </label>
              <div className="relative">
                <input
                  type="datetime-local"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B63DA]/30 focus:border-[#8B63DA] transition font-jakarta"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-jakarta">
                Kategori Pengeluaran
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B63DA]/30 focus:border-[#8B63DA] transition font-jakarta"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Judul Pengeluaran */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-jakarta">
              Keterangan / Judul Pengeluaran <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Refill Gas Elpiji 12kg (2 tabung)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B63DA]/30 focus:border-[#8B63DA] transition placeholder:text-slate-400 font-jakarta"
              required
            />
          </div>

          {/* Nominal Pengeluaran */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700 font-jakarta">
                Nominal Pengeluaran <span className="text-rose-500">*</span>
              </label>
              <span className="text-xs font-medium text-purple-700 font-jakarta">
                Rp {numericAmount.toLocaleString('id-ID')}
              </span>
            </div>

            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 font-bold text-sm">
                Rp
              </div>
              <input
                type="text"
                value={numericAmount > 0 ? numericAmount.toLocaleString('id-ID') : ''}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9]/g, '');
                  setAmountStr(raw);
                }}
                placeholder="0"
                className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-800 text-lg font-bold focus:outline-none focus:ring-2 focus:ring-[#8B63DA]/30 focus:border-[#8B63DA] transition font-jakarta"
                required
              />
            </div>

            {/* Quick chips */}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {[50000, 100000, 250000, 500000, 1000000].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleQuickAddAmount(chip)}
                  className="px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-100 hover:bg-purple-100 hover:text-purple-700 text-slate-600 transition"
                >
                  +{chip >= 1000000 ? `${chip / 1000000}jt` : `${chip / 1000}rb`}
                </button>
              ))}
              {numericAmount > 0 && (
                <button
                  type="button"
                  onClick={() => setAmountStr('0')}
                  className="px-2.5 py-1 text-xs font-medium rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition ml-auto"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Sumber Akun Pembayaran */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2 font-jakarta">
              Sumber Dana (Akun Pengeluaran)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {accounts.map((acc) => {
                const isSelected = paymentAccount === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setPaymentAccount(acc.id)}
                    className={`p-3 rounded-2xl border text-left transition relative ${
                      isSelected
                        ? 'border-[#8B63DA] bg-purple-50/50 ring-2 ring-[#8B63DA]/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-slate-700 truncate">
                        {acc.id === 'kas_tunai'
                          ? 'Kas Tunai'
                          : acc.id === 'saldo_qris'
                          ? 'Saldo QRIS'
                          : 'BCA Giro'}
                      </span>
                      {isSelected && (
                        <CheckCircle2 className="w-4 h-4 text-[#8B63DA] shrink-0" />
                      )}
                    </div>
                    <div className="text-xs font-semibold text-slate-800 font-jakarta">
                      Rp {acc.currentBalance.toLocaleString('id-ID')}
                    </div>
                  </button>
                );
              })}
            </div>

            {isBalanceInsufficient && (
              <div className="mt-2 p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-800 flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>
                  Peringatan: Nominal melebihi saldo akun saat ini (Rp{' '}
                  {currentBalance.toLocaleString('id-ID')}).
                </span>
              </div>
            )}
          </div>

          {/* PIC & Outlet Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-jakarta">
                Penanggung Jawab (PIC)
              </label>
              <select
                value={pic}
                onChange={(e) => setPic(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B63DA]/30 focus:border-[#8B63DA] transition font-jakarta"
              >
                {PIC_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-jakarta">
                Gerai / Outlet
              </label>
              <select
                value={outlet}
                onChange={(e) => setOutlet(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B63DA]/30 focus:border-[#8B63DA] transition font-jakarta"
              >
                {OUTLET_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Catatan Tambahan */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-jakarta">
              Catatan / No. Struk (Opsional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nomor invoice distributor, link nota foto, atau catatan detail pengeluaran..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-[#8B63DA]/30 focus:border-[#8B63DA] transition placeholder:text-slate-400 font-jakarta resize-none"
            />
          </div>

          {/* Notice about HPP and OpEx */}
          {(category === 'Bahan Baku' || category === 'Kemasan') && (
            <div className="p-3 bg-purple-50/70 border border-purple-200/80 rounded-2xl text-[11px] text-purple-900 flex items-start gap-2">
              <Info className="w-4 h-4 text-[#8B63DA] shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Info Integrasi HPP:</span> Pengeluaran bahan baku & kemasan otomatis tercatat pada Arus Kas dan Buku Besar. Pada laporan Keuntungan Bersih, biaya bahan dihitung akurat per unit produk terjual untuk mencegah pencatatan biaya ganda.
              </div>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-100 transition font-jakarta"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#8B63DA] to-[#3C21B7] text-white text-sm font-bold shadow-md shadow-purple-900/10 hover:opacity-95 transition font-jakarta flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Simpan Pengeluaran</span>
          </button>
        </div>
      </div>
    </div>
  );
};

