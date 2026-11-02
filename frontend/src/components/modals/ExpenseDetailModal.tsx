import React, { useState } from 'react';
import {
  X,
  Receipt,
  Calendar,
  Wallet,
  Building2,
  User,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  Clock,
  Tag,
  FileText
} from 'lucide-react';
import { ExpenseRecord, PaymentAccountType } from '../../data/transactionStore';
import { useTransactionStore } from '../../hooks/useTransactionStore';

interface ExpenseDetailModalProps {
  expense: ExpenseRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onCancelled?: (expense: ExpenseRecord) => void;
}

export const ExpenseDetailModal: React.FC<ExpenseDetailModalProps> = ({
  expense,
  isOpen,
  onClose,
  onCancelled,
}) => {
  const { cancelExpense, accounts } = useTransactionStore();

  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen || !expense) return null;

  const accountObj = accounts.find((a) => a.id === expense.paymentAccount);
  const accountName =
    expense.paymentAccount === 'kas_tunai'
      ? 'Kas Tunai (Laci Kasir)'
      : expense.paymentAccount === 'saldo_qris'
      ? 'Saldo QRIS Kiyaku'
      : 'Rekening Bank BCA';

  const isCancelled = expense.status === 'Dibatalkan';

  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const handleExecuteCancel = () => {
    if (!cancelReason.trim()) {
      setErrorMsg('Harap masukkan alasan pembatalan');
      return;
    }

    const success = cancelExpense(expense.id, cancelReason.trim());
    if (success) {
      if (onCancelled) {
        onCancelled({ ...expense, status: 'Dibatalkan', cancellationReason: cancelReason });
      }
      setIsConfirmingCancel(false);
      onClose();
    } else {
      setErrorMsg('Gagal membatalkan pengeluaran');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 flex flex-col max-h-[92vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-purple-50/40 via-white to-slate-50/60">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md ${
              isCancelled ? 'bg-rose-500 shadow-rose-900/10' : 'bg-gradient-to-br from-[#8B63DA] to-[#3C21B7] shadow-purple-900/10'
            }`}>
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold text-slate-500">
                  {expense.referenceId || expense.id}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    isCancelled
                      ? 'bg-rose-100 text-rose-700 border border-rose-200'
                      : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  {isCancelled ? 'Dibatalkan' : 'Lunas'}
                </span>
              </div>
              <h2 className="text-base font-bold text-slate-800 font-jakarta mt-0.5">
                {expense.title}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Nominal Display Card */}
          <div className={`p-4 rounded-2xl border flex items-center justify-between ${
            isCancelled ? 'bg-slate-50 border-slate-200 opacity-70' : 'bg-rose-50/60 border-rose-100'
          }`}>
            <div>
              <span className="text-xs font-semibold text-slate-500 font-jakarta">
                Total Nominal Pengeluaran
              </span>
              <div className={`text-2xl font-extrabold font-jakarta tracking-tight ${
                isCancelled ? 'text-slate-500 line-through' : 'text-rose-600'
              }`}>
                -Rp {expense.amount.toLocaleString('id-ID')}
              </div>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 shadow-sm font-jakarta">
              {expense.category}
            </div>
          </div>

          {/* Cancellation Info Alert */}
          {isCancelled && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-rose-900">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                Pengeluaran Telah Dibatalkan (Reversal)
              </div>
              <div className="text-rose-700">
                <span className="font-semibold">Alasan:</span> {expense.cancellationReason || 'Tidak disebutkan'}
              </div>
              {expense.cancelledAt && (
                <div className="text-[11px] text-rose-600">
                  Waktu pembatalan: {formatDate(expense.cancelledAt)}
                </div>
              )}
            </div>
          )}

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-3.5 text-xs">
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
              <span className="text-slate-400 block mb-1 font-jakarta font-medium flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Tanggal
              </span>
              <span className="font-semibold text-slate-700 font-jakarta">
                {formatDate(expense.date)}
              </span>
            </div>

            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
              <span className="text-slate-400 block mb-1 font-jakarta font-medium flex items-center gap-1">
                <Wallet className="w-3.5 h-3.5" /> Sumber Akun
              </span>
              <span className="font-semibold text-slate-700 font-jakarta">
                {accountName}
              </span>
            </div>

            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
              <span className="text-slate-400 block mb-1 font-jakarta font-medium flex items-center gap-1">
                <User className="w-3.5 h-3.5" /> PIC / Pembuat
              </span>
              <span className="font-semibold text-slate-700 font-jakarta">
                {expense.pic}
              </span>
            </div>

            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
              <span className="text-slate-400 block mb-1 font-jakarta font-medium flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" /> Gerai / Outlet
              </span>
              <span className="font-semibold text-slate-700 font-jakarta">
                {expense.outlet}
              </span>
            </div>
          </div>

          {/* Catatan Tambahan */}
          {expense.notes && (
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100 text-xs">
              <span className="text-slate-400 block mb-1 font-jakarta font-medium flex items-center gap-1">
                <FileText className="w-3.5 h-3.5" /> Catatan Tambahan
              </span>
              <p className="text-slate-700 whitespace-pre-wrap font-jakarta">
                {expense.notes}
              </p>
            </div>
          )}

          {/* Confirmation Form for Cancellation */}
          {isConfirmingCancel && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl space-y-3 animate-in fade-in duration-150">
              <div className="flex items-start gap-2 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Konfirmasi Pembatalan Pengeluaran:</span>
                  <p className="text-amber-800 text-[11px] mt-0.5">
                    Saldo sebesar <b>Rp {expense.amount.toLocaleString('id-ID')}</b> akan dikembalikan secara otomatis ke akun <b>{accountName}</b>, dan transaksi reversal akan tercatat pada buku besar.
                  </p>
                </div>
              </div>

              {errorMsg && (
                <div className="text-rose-600 text-xs font-semibold">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1 font-jakarta">
                  Alasan Pembatalan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => {
                    setCancelReason(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="Contoh: Salah input nominal / pengembalian dana supplier"
                  className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsConfirmingCancel(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-600 text-xs font-semibold hover:bg-slate-100"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  onClick={handleExecuteCancel}
                  className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition flex items-center gap-1.5 shadow-sm"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Konfirmasi Reversal
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <div>
            {!isCancelled && !isConfirmingCancel && (
              <button
                type="button"
                onClick={() => setIsConfirmingCancel(true)}
                className="px-3.5 py-2 rounded-xl text-rose-600 hover:bg-rose-50 border border-rose-200 text-xs font-semibold transition flex items-center gap-1.5 font-jakarta"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Batalkan / Reversal</span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900 transition font-jakarta"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};

