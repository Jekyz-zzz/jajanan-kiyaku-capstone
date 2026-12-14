import React, { useRef, useState } from 'react';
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
import { useOutletStore } from '../../hooks/useOutletStore';
import { useAuthStore } from '../../hooks/useAuthStore';
import { ExpenseCategory, PaymentAccountType, ExpenseRecord, transactionStore } from '../../data/transactionStore';
import { cashSessionsApi, expensesApi, referencesApi } from '../../services/api';
import { CustomDropdown } from '../common/CustomDropdown';
import { useToast } from '../../contexts/ToastContext';

interface NewExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExpenseAdded?: (expense: ExpenseRecord) => void;
  defaultOutlet?: string;
}

const CATEGORIES: { value: ExpenseCategory; label: string; desc: string }[] = [
  { value: 'Operasional', label: 'Operasional', desc: 'Listrik, air, gas, sewa & operasional outlet' },
  { value: 'Bahan Baku', label: 'Bahan Baku', desc: 'Daging, ayam, telur, tepung & bumbu resep' },
  { value: 'Kemasan', label: 'Kemasan', desc: 'Dus box kiyaku, plastik klip, paper bag' },
  { value: 'Transportasi', label: 'Transportasi', desc: 'Bensin, tol, kurir & distribusi antar outlet' },
  { value: 'Gaji', label: 'Gaji & Upah', desc: 'Gaji karyawan, lembur, uang makan kasir' },
  { value: 'Peralatan', label: 'Peralatan & Servis', desc: 'Service deep fryer, kompor & peralatan masak' },
  { value: 'Lainnya', label: 'Lainnya', desc: 'Beban administrasi, langganan IT, lain-lain' },
];

const PIC_OPTIONS = [
  'Pemilik Usaha',
  'Kasir Warung Pusat',
  'Kasir CFD Kerkof 1',
  'Kasir CFD Kerkof 2',
  'Kasir CFD Ibrahim Adjie',
  'Staf Logistik',
];

export const NewExpenseModal: React.FC<NewExpenseModalProps> = ({
  isOpen,
  onClose,
  onExpenseAdded,
  defaultOutlet,
}) => {
  const { accounts } = useTransactionStore();
  const { outlets: storeOutlets } = useOutletStore();
  const { user, isAdminPusat } = useAuthStore();
  const [fundingSource, setFundingSource] = useState<'INTERNAL' | 'EXTERNAL'>('INTERNAL');
  const { activeOutlets } = useOutletStore();

  const outletOptions = React.useMemo(() => {
    const names = activeOutlets.map((o) => o.name);
    if (names.length === 0) names.push('Warung Pusat Rumah');
    return Array.from(new Set([...names, 'Semua Outlet']));
  }, [activeOutlets]);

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
  const [pic, setPic] = useState('Pemilik Usaha');
  const [outlet, setOutlet] = useState(() =>
    defaultOutlet && defaultOutlet !== 'all' ? defaultOutlet : 'Warung Pusat Rumah'
  );

  React.useEffect(() => {
    if (isOpen && defaultOutlet && defaultOutlet !== 'all') {
      setOutlet(defaultOutlet);
    }
  }, [isOpen, defaultOutlet]);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const { showToast } = useToast();

  if (!isOpen) return null;

  const numericAmount = parseInt(amountStr.replace(/[^0-9]/g, '') || '0', 10);
  const selectedAccountObj = accounts.find((a) => a.id === paymentAccount);
  const currentBalance = selectedAccountObj?.currentBalance || 0;
  const isBalanceInsufficient = numericAmount > currentBalance;

  const handleQuickAddAmount = (addValue: number) => {
    const current = numericAmount;
    setAmountStr((current + addValue).toString());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current) return;
    setErrorMsg(null);

    if (!title.trim()) {
      const msg = 'Mohon isi judul atau keterangan pengeluaran.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return;
    }

    if (numericAmount <= 0) {
      const msg = 'Nominal pengeluaran harus lebih besar dari Rp 0.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      const matchedOutlet = storeOutlets.find(
        (o) => o.id === outlet || o.name.toLowerCase() === outlet.toLowerCase()
      );
      const outletId = matchedOutlet?.id || user?.outlets?.[0]?.id || '1';

      const [expCats, openSession] = await Promise.all([
        referencesApi.expenseCategories(),
        cashSessionsApi.current(outletId).catch(() => null),
      ]);
      const matchedCat =
        expCats.find((c) => c.name.toLowerCase().includes(category.toLowerCase())) || expCats[0];

      const sourceAccountId =
        fundingSource === 'INTERNAL'
          ? paymentAccount === 'rekening_bank'
            ? '2'
            : paymentAccount === 'saldo_qris'
            ? '3'
            : '1'
          : undefined;

      const draft = await expensesApi.create({
        outletId,
        cashSessionId: openSession?.id ? String(openSession.id) : undefined,
        expenseCategoryId: matchedCat.id,
        fundingSource,
        sourceAccountId,
        amount: numericAmount.toFixed(2),
        notes: notes.trim() ? `${title.trim()} - ${notes.trim()}` : title.trim(),
        fundingSourceLabel: fundingSource === 'EXTERNAL' ? pic : undefined,
      });

      const completed = await expensesApi.complete(String(draft.id));
      await transactionStore.syncFromBackend(isAdminPusat);

      const recorded: ExpenseRecord = {
        id: String(completed.id),
        date: String(completed.transactionDate || new Date().toISOString()).slice(0, 10),
        category,
        title: title.trim(),
        amount: Number(completed.grossAmountExact ?? numericAmount),
        paymentAccount,
        status: 'Lunas',
        pic: user?.name || pic,
        outlet: matchedOutlet?.name || outlet,
        referenceId: completed.transactionNumber,
        notes: completed.notes ?? undefined,
      };

      if (onExpenseAdded) {
        onExpenseAdded(recorded);
      } else {
        showToast(`Pengeluaran "${recorded.title}" berhasil dicatat.`, 'success');
      }

      onClose();
    } catch (err: any) {
      const msg = err?.message || 'Gagal menyimpan pengeluaran ke server.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-xl bg-white rounded-[24px] sm:rounded-[28px] shadow-2xl border border-slate-100 flex flex-col max-h-[90vh] overflow-hidden text-[#1C1635]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#1C1635] leading-snug tracking-tight truncate">
                Catat Pengeluaran Baru
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal pengeluaran"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-[#1C1635] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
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
              <CustomDropdown
                options={CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
                value={category}
                onChange={(val) => setCategory(val as ExpenseCategory)}
                className="w-full"
              />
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
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-jakarta">
              Sumber Pendanaan <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFundingSource('INTERNAL')}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                  fundingSource === 'INTERNAL'
                    ? 'bg-[#6C47FF]/10 border-[#6C47FF] text-[#6C47FF]'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                Kas Internal (Ledger OUT)
              </button>
              <button
                type="button"
                onClick={() => setFundingSource('EXTERNAL')}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                  fundingSource === 'EXTERNAL'
                    ? 'bg-[#6C47FF]/10 border-[#6C47FF] text-[#6C47FF]'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                Dana Eksternal / Pribadi
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-jakarta">
              Nominal Pengeluaran <span className="text-rose-500">*</span>
            </label>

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
              <CustomDropdown
                options={PIC_OPTIONS}
                value={pic}
                onChange={setPic}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 font-jakarta">
                Outlet
              </label>
              <CustomDropdown
                options={outletOptions}
                value={outlet}
                onChange={setOutlet}
                className="w-full"
              />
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
        </form>

        {/* Footer */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 bg-slate-50/70 border-t border-slate-100 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-[0.98]"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isSubmitting ? 'Menyimpan...' : 'Simpan Pengeluaran'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

