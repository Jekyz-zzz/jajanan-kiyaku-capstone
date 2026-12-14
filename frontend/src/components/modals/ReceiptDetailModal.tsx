import React, { useRef, useState } from 'react';
import {
  X,
  Printer,
  Send,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  Receipt,
  User,
  Calendar,
  CreditCard,
  Building2,
  Store,
  Globe,
  Truck,
  Phone,
  Clock,
  Banknote,
  QrCode,
  ShieldAlert,
  Share2
} from 'lucide-react';
import {
  TransactionRecord,
  PaymentMethod,
  PaymentAccountType,
  isCompletedTransaction,
  getStatusBadgeInfo,
  getChannelCategory,
} from '../../data/transactionStore';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import { useAuthStore } from '../../hooks/useAuthStore';
import { transactionsApi } from '../../services/api';
import { validateAndComputeQrisPayment } from '../../utils/transactionCalculations';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { ToastType } from '../common/Toast';
import { useToast } from '../../contexts/ToastContext';

interface ReceiptDetailModalProps {
  transaction: TransactionRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onStatusUpdated?: (message?: string, type?: ToastType) => void;
}

export const ReceiptDetailModal: React.FC<ReceiptDetailModalProps> = ({
  transaction,
  isOpen,
  onClose,
  onStatusUpdated,
}) => {
  const { cancelTransaction, refundTransaction, updateTransactionStatus, normalizePhoneNumber } = useTransactionStore();
  const { isAdminPusat, isOutletAdmin } = useAuthStore();
  const canRequestCorrection = isAdminPusat || isOutletAdmin;
  const [isCorrectionOpen, setIsCorrectionOpen] = useState(false);
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctionMsg, setCorrectionMsg] = useState<string | null>(null);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [isRefundConfirmOpen, setIsRefundConfirmOpen] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [refundFeedbackMsg, setRefundFeedbackMsg] = useState<string | null>(null);

  // Quick payment confirmation for pending / processing orders
  const [isPaymentConfirmOpen, setIsPaymentConfirmOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('tunai');
  const [payAccount, setPayAccount] = useState<PaymentAccountType>('kas_tunai');
  const [cashGiven, setCashGiven] = useState<string>('');
  const [qrisAdminFeeInput, setQrisAdminFeeInput] = useState<string>('');
  const [bankRef, setBankRef] = useState<string>('');
  const [isProcessConfirmOpen, setIsProcessConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const { showToast } = useToast();

  if (!isOpen || !transaction) return null;

  const isCompleted = isCompletedTransaction(transaction.status);
  const isPending = transaction.status === 'menunggu_pembayaran';
  const isProcessing = transaction.status === 'diproses';
  const isCancelled = transaction.status === 'dibatalkan';
  const isRefunded = transaction.status === 'refund';
  const isDraft = transaction.status === 'draft';
  const canRefund =
    isCompleted && Boolean(transaction.payment) && transaction.totalAmount > 0 && !isRefunded;
  const channelCat = transaction.channelCategory || getChannelCategory(transaction.channel);

  const statusBadge = getStatusBadgeInfo(transaction.status);

  const handlePrint = () => {
    window.print();
  };

  const getWhatsAppReceiptUrl = (tx: TransactionRecord) => {
    if (!tx.customerPhone) return '#';
    const normalized = normalizePhoneNumber(tx.customerPhone);
    const dateStr = new Date(tx.createdAt).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    let msg = `*NOTA PENJUALAN JAJANAN KIYAKU*\n`;
    msg += `No. Transaksi : ${tx.code}\n`;
    msg += `Waktu          : ${dateStr} WIB\n`;
    msg += `Outlet         : ${tx.outlet}\n`;
    msg += `Kanal          : ${channelCat}${tx.orderSource ? ` (${tx.orderSource})` : ''}\n`;
    if (tx.customerName) msg += `Pelanggan      : ${tx.customerName}\n`;
    msg += `--------------------------------\n`;

    tx.items.forEach((it, idx) => {
      msg += `${idx + 1}. ${it.productName} (${it.quantity}x)\n`;
      if (it.toppings && it.toppings.length > 0) {
        it.toppings.forEach((top) => {
          msg += `   + ${top.name} (${top.quantity}x @ Rp ${top.sellingPrice.toLocaleString('id-ID')})\n`;
        });
      }
      msg += `   Subtotal: Rp ${it.subtotalPrice.toLocaleString('id-ID')}\n`;
      if (it.itemNotes) msg += `   Catatan: ${it.itemNotes}\n`;
    });

    const txExtraFee = tx.extraFee ?? tx.shippingInfo?.extraFee ?? 0;

    msg += `--------------------------------\n`;
    msg += `Subtotal       : Rp ${tx.subtotal.toLocaleString('id-ID')}\n`;
    if (tx.discountAmount > 0) {
      msg += `Diskon (${tx.discountReason || 'Promo'}): -Rp ${tx.discountAmount.toLocaleString('id-ID')}\n`;
    }
    if (txExtraFee > 0) {
      msg += `Biaya Tambahan : +Rp ${txExtraFee.toLocaleString('id-ID')}\n`;
    }
    msg += `*TOTAL BAYAR   : Rp ${tx.totalAmount.toLocaleString('id-ID')}*\n`;

    if (isCompleted && tx.totalAmount === 0) {
      msg += `Metode Bayar   : DISKON 100% / RP 0 (LUNAS)\n`;
    } else if (isCompleted && tx.payment) {
      msg += `Metode Bayar   : ${tx.payment.method.toUpperCase()} (LUNAS)\n`;
      if (tx.payment.method === 'tunai' && tx.payment.cashReceived !== undefined) {
        msg += `Tunai Diterima : Rp ${tx.payment.cashReceived.toLocaleString('id-ID')}\n`;
        msg += `Kembalian      : Rp ${(tx.payment.cashChange || 0).toLocaleString('id-ID')}\n`;
      }
    } else {
      msg += `Status Pesanan : ${statusBadge.label.toUpperCase()}\n`;
    }

    if (tx.shippingInfo?.address) {
      msg += `Alamat Kirim   : ${tx.shippingInfo.address}\n`;
    }

    msg += `--------------------------------\n`;
    msg += `Terima kasih telah jajan di Jajanan Kiyaku!\nKunjungi kami kembali ya! ✨`;

    return `https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`;
  };

  const notifyStatus = (message: string, type: ToastType = 'success') => {
    if (onStatusUpdated) {
      onStatusUpdated(message, type);
    } else {
      showToast(message, type);
    }
  };

  const handleExecuteCancel = () => {
    if (submitLockRef.current) return;
    if (!cancelReason.trim()) {
      const msg = 'Harap berikan alasan pembatalan.';
      setFeedbackMsg(msg);
      showToast(msg, 'error');
      return;
    }
    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const success = cancelTransaction(transaction.id, cancelReason.trim());
      if (success) {
        setIsCancelConfirmOpen(false);
        notifyStatus(`Transaksi ${transaction.code} berhasil dibatalkan.`, 'success');
        onClose();
      } else {
        const msg = 'Gagal membatalkan transaksi.';
        setFeedbackMsg(msg);
        showToast(msg, 'error');
      }
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleMarkAsProcessing = () => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const success = updateTransactionStatus(transaction.id, 'diproses');
      setIsProcessConfirmOpen(false);
      if (success) {
        notifyStatus(`Pesanan ${transaction.code} ditandai sedang diproses.`, 'success');
        onClose();
      } else {
        showToast('Gagal memperbarui status pesanan.', 'error');
      }
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleConfirmFullPayment = () => {
    if (submitLockRef.current) return;

    if (transaction.totalAmount <= 0) {
      submitLockRef.current = true;
      setIsSubmitting(true);
      try {
        const success = updateTransactionStatus(transaction.id, 'selesai');
        setIsPaymentConfirmOpen(false);
        if (success) {
          notifyStatus(`Transaksi ${transaction.code} berhasil diselesaikan.`, 'success');
          onClose();
        } else {
          showToast('Gagal menyelesaikan transaksi.', 'error');
        }
      } finally {
        submitLockRef.current = false;
        setIsSubmitting(false);
      }
      return;
    }

    const cashNum = parseFloat(cashGiven) || 0;
    if (payMethod === 'tunai' && cashNum < transaction.totalAmount) {
      const msg = `Uang tunai kurang dari total tagihan (Rp ${transaction.totalAmount.toLocaleString('id-ID')}).`;
      setFeedbackMsg(msg);
      showToast(msg, 'error');
      return;
    }

    const qrisCalc = validateAndComputeQrisPayment(transaction.totalAmount, qrisAdminFeeInput);
    if (payMethod === 'qris' && !qrisCalc.isValid) {
      const msg = qrisCalc.error || 'Biaya admin QRIS tidak valid.';
      setFeedbackMsg(msg);
      showToast(msg, 'error');
      return;
    }

    const paymentDetails = {
      method: payMethod,
      account: payAccount,
      cashReceived: payMethod === 'tunai' ? cashNum : undefined,
      cashChange: payMethod === 'tunai' ? Math.max(0, cashNum - transaction.totalAmount) : undefined,
      qrisGross: payMethod === 'qris' ? qrisCalc.qrisGross : undefined,
      qrisAdminFee: payMethod === 'qris' ? qrisCalc.qrisAdminFee : undefined,
      qrisNet: payMethod === 'qris' ? qrisCalc.qrisNet : undefined,
      bankName: payMethod === 'transfer' ? 'BCA' : undefined,
      bankRef: payMethod === 'transfer' ? bankRef || 'TRF-MANUAL' : undefined,
      confirmedAt: new Date().toISOString(),
      confirmedBy: 'Kasir Utama',
    };

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const success = updateTransactionStatus(transaction.id, 'selesai', paymentDetails);
      setIsPaymentConfirmOpen(false);
      if (success) {
        notifyStatus(`Pembayaran ${transaction.code} dikonfirmasi & diselesaikan.`, 'success');
        onClose();
      } else {
        showToast('Gagal menyimpan konfirmasi pembayaran.', 'error');
      }
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleExecuteRefund = () => {
    if (submitLockRef.current) return;
    if (!refundReason.trim()) {
      const msg = 'Alasan refund wajib diisi.';
      setRefundFeedbackMsg(msg);
      showToast(msg, 'error');
      return;
    }
    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const res = refundTransaction(transaction.id, refundReason.trim());
      if (res.ok) {
        setIsRefundConfirmOpen(false);
        setRefundReason('');
        setRefundFeedbackMsg(null);
        notifyStatus(
          `Refund penuh Rp ${(res.refundAmount || transaction.totalAmount).toLocaleString('id-ID')} untuk ${transaction.code} berhasil dicatat.`,
          'success'
        );
        onClose();
      } else {
        const msg = res.error || 'Gagal memproses refund transaksi.';
        setRefundFeedbackMsg(msg);
        showToast(msg, 'error');
      }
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
        className="bg-white w-full max-w-lg rounded-[24px] sm:rounded-[28px] shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col overflow-hidden text-[#1C1635]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              channelCat === 'Offline Store' ? 'bg-[#ECEAF8] text-[#6C47FF]' : 'bg-emerald-50 text-emerald-600'
            }`}>
              {channelCat === 'Offline Store' ? <Store className="w-5 h-5" /> : <Globe className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-[#1C1635] leading-snug tracking-tight">
                  Detail Pesanan {transaction.code}
                </h2>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${statusBadge.badgeClass}`}>
                  {statusBadge.label}
                </span>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                  channelCat === 'Offline Store' ? 'bg-[#ECEAF8] text-[#6C47FF]' : 'bg-emerald-50 text-emerald-700'
                }`}>
                  {channelCat}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {new Date(transaction.createdAt).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}{' '}
                WIB · {transaction.outlet}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail pesanan"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-[#1C1635] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 flex flex-col gap-3.5">

        {/* Info Banner for Refunded Orders */}
        {isRefunded && (
          <div className="p-3.5 bg-orange-50/90 border border-orange-200/80 rounded-2xl text-xs space-y-1">
            <span className="font-bold text-orange-900 block">
              Transaksi Telah Direfund Penuh
            </span>
            <p className="text-orange-800 text-[11px]">
              Dana sebesar <strong>Rp {transaction.totalAmount.toLocaleString('id-ID')}</strong> telah dikembalikan melalui{' '}
              <strong className="uppercase">{transaction.payment?.method || 'metode asal'}</strong>.
              {transaction.refundReason ? ` Alasan: ${transaction.refundReason}` : ''}
            </p>
          </div>
        )}

        {/* Action Banner for Pending / Processing Orders */}
        {!isCompleted && !isCancelled && !isRefunded && !isDraft && (
          <div className="p-3.5 bg-amber-50/80 border border-amber-200/80 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div>
              <span className="font-bold text-amber-900 block">
                {isPending ? 'Pesanan Menunggu Pembayaran' : 'Pesanan Sedang Diproses'}
              </span>
              <p className="text-amber-700 text-[11px]">
                {isPending
                  ? 'Konfirmasi pembayaran untuk menyelesaikan pesanan.'
                  : 'Tandai selesai setelah pesanan diserahkan dan dibayar.'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isPending && (
                <button
                  type="button"
                  onClick={() => setIsProcessConfirmOpen(true)}
                  disabled={isSubmitting}
                  className="px-3 py-1.5 rounded-xl bg-amber-200 hover:bg-amber-300 text-amber-900 font-semibold text-[11px] transition-colors cursor-pointer disabled:opacity-50"
                >
                  Proses Pesanan
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsPaymentConfirmOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] shadow-xs transition-colors cursor-pointer"
              >
                Terima Pembayaran & Selesaikan
              </button>
            </div>
          </div>
        )}

        {/* Modal Mini Form: Confirm Payment */}
        {isPaymentConfirmOpen && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#1C1635]">Konfirmasi Pembayaran Pesanan</span>
              <button
                type="button"
                onClick={() => setIsPaymentConfirmOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {transaction.totalAmount <= 0 ? (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 font-medium">
                Total tagihan pesanan adalah <strong>Rp 0</strong> (Diskon 100%). Klik selesai untuk mencatat pesanan lunas tanpa mutasi kas.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setPayMethod('tunai');
                  setPayAccount('kas_tunai');
                  setQrisAdminFeeInput('');
                }}
                className={`p-2.5 rounded-xl border text-center font-semibold transition-all ${
                  payMethod === 'tunai' ? 'bg-[#3C21B7] text-white border-[#3C21B7]' : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <Banknote className="w-4 h-4 mx-auto mb-1" />
                <span>Tunai</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPayMethod('qris');
                  setPayAccount('saldo_qris');
                }}
                className={`p-2.5 rounded-xl border text-center font-semibold transition-all ${
                  payMethod === 'qris' ? 'bg-[#3C21B7] text-white border-[#3C21B7]' : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <QrCode className="w-4 h-4 mx-auto mb-1" />
                <span>QRIS</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPayMethod('transfer');
                  setPayAccount('rekening_bank');
                  setQrisAdminFeeInput('');
                }}
                className={`p-2.5 rounded-xl border text-center font-semibold transition-all ${
                  payMethod === 'transfer' ? 'bg-[#3C21B7] text-white border-[#3C21B7]' : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <CreditCard className="w-4 h-4 mx-auto mb-1" />
                <span>Transfer</span>
              </button>
            </div>

            {payMethod === 'tunai' && (
              <div>
                <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
                  Nominal Tunai Diterima (Tagihan: Rp {transaction.totalAmount.toLocaleString('id-ID')})
                </label>
                <input
                  type="number"
                  placeholder={`Rp ${transaction.totalAmount}`}
                  value={cashGiven}
                  onChange={(e) => setCashGiven(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B63DA]"
                />
              </div>
            )}

            {payMethod === 'qris' && (() => {
              const qrisPreview = validateAndComputeQrisPayment(
                transaction.totalAmount,
                qrisAdminFeeInput
              );
              return (
                <div className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-600 block">
                    Biaya Admin QRIS (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={qrisAdminFeeInput}
                    onChange={(e) => setQrisAdminFeeInput(e.target.value)}
                    className={`w-full bg-slate-50 border rounded-lg px-2.5 py-1.5 text-xs font-bold tabular-nums text-slate-800 focus:outline-none ${
                      !qrisPreview.isValid
                        ? 'border-rose-400 bg-rose-50/40'
                        : 'border-slate-200 focus:border-[#6C47FF]'
                    }`}
                  />
                  {!qrisPreview.isValid ? (
                    <p className="text-[11px] font-semibold text-rose-600">
                      {qrisPreview.error}
                    </p>
                  ) : (
                    <div className="flex justify-between text-[11px] font-semibold text-emerald-700 tabular-nums">
                      <span>Dana Bersih Diterima:</span>
                      <span>Rp {qrisPreview.qrisNet.toLocaleString('id-ID')}</span>
                    </div>
                  )}
                </div>
              );
            })()}

            {payMethod === 'transfer' && (
              <div>
                <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
                  No. Referensi / Pengirim Transfer
                </label>
                <input
                  type="text"
                  placeholder="Contoh: BCA Ref-98129"
                  value={bankRef}
                  onChange={(e) => setBankRef(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B63DA]"
                />
              </div>
            )}
              </>
            )}

            {feedbackMsg && <p className="text-rose-600 font-semibold text-[11px]">{feedbackMsg}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsPaymentConfirmOpen(false)}
                disabled={isSubmitting}
                className="px-3 py-1.5 rounded-xl text-slate-600 hover:bg-slate-200 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmFullPayment}
                disabled={isSubmitting}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs disabled:opacity-50"
              >
                {isSubmitting ? 'Memproses...' : 'Catat Lunas & Selesaikan'}
              </button>
            </div>
          </div>
        )}

        {/* Printable Thermal Receipt Layout (58mm / 80mm format ready) */}
        <div
          id="printable-receipt"
          className="p-4 sm:p-5 rounded-2xl bg-[#FAF7FD] border border-[#DECDF6] text-xs text-slate-800 shadow-xs space-y-3 font-['Plus_Jakarta_Sans']"
        >
          {/* Header Struk */}
          <div className="text-center pb-3 border-b border-dashed border-[#DECDF6]">
            <h4 className="font-extrabold text-base tracking-tight text-[#1C1635]">
              JAJANAN KIYAKU
            </h4>
            <p className="text-[11px] text-slate-600 mt-0.5">{transaction.outlet}</p>
            <div className="text-[10px] text-slate-500 mt-1 flex items-center justify-center gap-2">
              <span>No. {transaction.code}</span>
              <span>•</span>
              <span>{channelCat}{transaction.orderSource ? ` · ${transaction.orderSource}` : ''}</span>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {new Date(transaction.createdAt).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}{' '}
              WIB
            </p>

            {transaction.customerName && (
              <p className="text-[11px] font-semibold text-[#3C21B7] mt-1.5">
                Pelanggan: {transaction.customerName}
                {transaction.customerPhone ? ` (+${transaction.customerPhone})` : ''}
              </p>
            )}

            {transaction.shippingInfo?.address && (
              <p className="text-[10.5px] text-slate-600 mt-0.5">
                Alamat: {transaction.shippingInfo.address}
              </p>
            )}
          </div>

          {/* Rincian Produk & Topping */}
          <div className="space-y-2.5 border-b border-dashed border-[#DECDF6] pb-3">
            {transaction.items.map((it, idx) => (
              <div key={idx} className="flex justify-between items-start text-xs">
                <div className="pr-2">
                  <div className="font-semibold text-slate-900">
                    {it.quantity}x {it.productName}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    @ Rp {it.unitPrice.toLocaleString('id-ID')}
                  </div>
                  {it.toppings && it.toppings.length > 0 && (
                    <div className="text-[10px] text-slate-500 pl-2 mt-0.5 space-y-0.5">
                      {it.toppings.map((top, ti) => (
                        <div key={ti}>
                          + {top.name} ({top.quantity}x @ Rp {top.sellingPrice.toLocaleString('id-ID')})
                        </div>
                      ))}
                    </div>
                  )}
                  {it.itemNotes && (
                    <div className="text-[10px] text-slate-400 italic pl-2 mt-0.5">
                      Catatan: {it.itemNotes}
                    </div>
                  )}
                </div>
                <div className="font-bold text-slate-900 shrink-0">
                  Rp {it.subtotalPrice.toLocaleString('id-ID')}
                </div>
              </div>
            ))}
          </div>

          {/* Ringkasan Finansial Struk */}
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>Rp {transaction.subtotal.toLocaleString('id-ID')}</span>
            </div>

            {transaction.discountAmount > 0 && (
              <div className="flex justify-between text-rose-600">
                <span>Diskon ({transaction.discountReason || 'Promo'})</span>
                <span>-Rp {transaction.discountAmount.toLocaleString('id-ID')}</span>
              </div>
            )}

            {(transaction.extraFee ?? transaction.shippingInfo?.extraFee ?? 0) > 0 && (
              <div className="flex justify-between text-slate-700">
                <span>Biaya Tambahan / Ongkir</span>
                <span>
                  +Rp {(transaction.extraFee ?? transaction.shippingInfo?.extraFee ?? 0).toLocaleString('id-ID')}
                </span>
              </div>
            )}

            <div className="flex justify-between font-bold text-sm text-[#1C1635] pt-1.5 border-t border-slate-200">
              <span>Total Tagihan</span>
              <span>Rp {transaction.totalAmount.toLocaleString('id-ID')}</span>
            </div>

            {/* Payment Details */}
            {isCompleted && transaction.totalAmount === 0 ? (
              <div className="pt-2 text-[11px] text-emerald-700 border-t border-dashed border-[#DECDF6] flex justify-between font-semibold">
                <span>Metode Pembayaran:</span>
                <span>Diskon 100% (LUNAS · Rp 0)</span>
              </div>
            ) : transaction.payment ? (
              <div className="pt-2 text-[11px] text-slate-600 border-t border-dashed border-[#DECDF6] space-y-0.5">
                <div className="flex justify-between">
                  <span>Metode Pembayaran:</span>
                  <span className="font-semibold uppercase text-[#3C21B7]">
                    {transaction.payment.method} ({isCompleted ? 'LUNAS' : transaction.status.toUpperCase()})
                  </span>
                </div>
                {transaction.payment.method === 'tunai' && transaction.payment.cashReceived !== undefined && (
                  <>
                    <div className="flex justify-between">
                      <span>Tunai Diterima:</span>
                      <span>Rp {transaction.payment.cashReceived.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Kembalian:</span>
                      <span>Rp {(transaction.payment.cashChange || 0).toLocaleString('id-ID')}</span>
                    </div>
                  </>
                )}
                {transaction.payment.method === 'qris' && (
                  <div className="flex justify-between">
                    <span>Admin QRIS:</span>
                    <span>Rp {(transaction.payment.qrisAdminFee || 0).toLocaleString('id-ID')}</span>
                  </div>
                )}
                {transaction.payment.method === 'transfer' && transaction.payment.bankRef && (
                  <div className="flex justify-between">
                    <span>Ref Bank:</span>
                    <span>{transaction.payment.bankRef}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="pt-2 text-[11px] text-amber-700 border-t border-dashed border-[#DECDF6] flex justify-between font-semibold">
                <span>Status Pembayaran:</span>
                <span>{statusBadge.label}</span>
              </div>
            )}
          </div>

          {/* Struk Footer Note */}
          <div className="text-center pt-2 text-[10px] text-slate-400 border-t border-dashed border-[#DECDF6]">
            <p>Terima kasih telah jajan di Jajanan Kiyaku!</p>
          </div>
        </div>

        {/* Ringkasan Laba Internal (ADMIN_PUSAT only — HPP/margin tersembunyi untuk KASIR) */}
        {isAdminPusat && (
          <div className="p-3 bg-purple-50/70 border border-purple-200/60 rounded-xl text-xs space-y-1">
            <span className="text-[10px] font-bold text-[#3C21B7] uppercase tracking-wider block">
              Ringkasan Internal (Tidak Dicetak)
            </span>
            <div className="flex justify-between text-slate-600">
              <span>Snapshot HPP Bahan:</span>
              <span className="font-medium text-slate-800">
                Rp {transaction.totalHpp.toLocaleString('id-ID')}
              </span>
            </div>
            <div
              className={`flex justify-between font-bold ${
                transaction.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              <span>Estimasi Laba Kotor:</span>
              <span>
                {transaction.grossProfit >= 0 ? '+' : '-'}Rp{' '}
                {Math.abs(transaction.grossProfit).toLocaleString('id-ID')} ({transaction.grossMarginPct}%)
              </span>
            </div>
          </div>
        )}

        {/* Pengajuan Koreksi Transaksi COMPLETED (Admin Outlet & ADMIN_PUSAT only) */}
        {isCompleted && canRequestCorrection && (
          <div className="space-y-2">
            {!isCorrectionOpen ? (
              <button
                type="button"
                onClick={() => {
                  setCorrectionMsg(null);
                  setIsCorrectionOpen(true);
                }}
                className="text-xs text-[#6C47FF] hover:text-[#5835E5] font-semibold flex items-center gap-1.5 cursor-pointer py-1"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Ajukan Koreksi Transaksi (Reversal + Pengganti)</span>
              </button>
            ) : (
              <div className="p-3.5 rounded-xl bg-indigo-50/80 border border-indigo-200 text-xs space-y-2.5">
                <span className="font-bold text-indigo-950 block">
                  Ajukan Koreksi {transaction.code}
                </span>
                <input
                  type="text"
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  placeholder="Alasan koreksi (minimal 5 karakter)..."
                  className="w-full px-3 py-2 rounded-lg border border-indigo-200 bg-white text-xs"
                />
                {correctionMsg && <p className="text-[11px] text-rose-600">{correctionMsg}</p>}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={async () => {
                      if (correctionReason.trim().length < 5) {
                        setCorrectionMsg('Alasan koreksi minimal 5 karakter.');
                        return;
                      }
                      setIsSubmitting(true);
                      setCorrectionMsg(null);
                      try {
                        await transactionsApi.submitCorrection(transaction.id, {
                          reason: correctionReason.trim(),
                          proposedPayload: {
                            transactionType: 'SALE',
                            salesChannelId: '1',
                            items: (transaction.items || []).map((it) => ({
                              productId: String(it.productId),
                              quantity: it.quantity,
                              customComponentIds: [],
                            })),
                            paymentMethodId: '1',
                            accountId: '1',
                            notes: `Koreksi: ${correctionReason.trim()}`,
                          },
                        });
                        notifyStatus('Pengajuan koreksi berhasil dikirim ke Admin Pusat.', 'success');
                        setIsCorrectionOpen(false);
                        setCorrectionReason('');
                      } catch (err: any) {
                        setCorrectionMsg(err?.message || 'Gagal mengajukan koreksi.');
                      } finally {
                        setIsSubmitting(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#6C47FF] text-white font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {isSubmitting ? 'Mengirim...' : 'Kirim Pengajuan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCorrectionOpen(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Refund & Pembatalan Pesanan */}
        {isCompleted && (
          <div className="space-y-2.5">
            {!isCancelConfirmOpen && !isRefundConfirmOpen && (
              <div className="flex flex-wrap items-center gap-4">
                {canRefund && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsCancelConfirmOpen(false);
                      setRefundFeedbackMsg(null);
                      setIsRefundConfirmOpen(true);
                    }}
                    className="text-xs text-orange-700 hover:text-orange-900 font-semibold flex items-center gap-1.5 cursor-pointer py-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Refund Penuh</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsRefundConfirmOpen(false);
                    setFeedbackMsg(null);
                    setIsCancelConfirmOpen(true);
                  }}
                  className="text-xs text-rose-600 hover:text-rose-800 font-semibold flex items-center gap-1.5 cursor-pointer py-1"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Batalkan Transaksi & Koreksi Saldo Kas</span>
                </button>
              </div>
            )}

            {isRefundConfirmOpen && canRefund && transaction.payment && (
              <div className="p-3.5 rounded-xl bg-orange-50/90 border border-orange-200 text-xs space-y-2.5">
                <span className="font-bold text-orange-900 block">
                  Konfirmasi Refund Penuh {transaction.code}
                </span>
                <div className="bg-white/80 rounded-lg p-2.5 border border-orange-200/70 space-y-1 text-[11.5px]">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Nominal Pengembalian Penuh:</span>
                    <strong className="text-[#1C1635] tabular-nums">
                      Rp {transaction.totalAmount.toLocaleString('id-ID')}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Metode & Akun Asal:</span>
                    <strong className="text-orange-800 uppercase">
                      {transaction.payment.method} (
                      {transaction.payment.account === 'kas_tunai'
                        ? 'Kas Tunai'
                        : transaction.payment.account === 'saldo_qris'
                        ? 'Saldo QRIS'
                        : 'Rekening Bank'}
                      )
                    </strong>
                  </div>
                  {transaction.payment.method === 'qris' &&
                    (transaction.payment.qrisAdminFee || 0) > 0 && (
                      <div className="flex justify-between text-amber-800 pt-1 border-t border-orange-100">
                        <span>Catatan Biaya Admin QRIS Awal:</span>
                        <span className="font-semibold tabular-nums">
                          Rp {(transaction.payment.qrisAdminFee || 0).toLocaleString('id-ID')}
                        </span>
                      </div>
                    )}
                </div>
                <input
                  type="text"
                  placeholder="Alasan refund (contoh: Pesanan tidak sesuai / Komplain kualitas)"
                  value={refundReason}
                  onChange={(e) => {
                    setRefundReason(e.target.value);
                    if (refundFeedbackMsg) setRefundFeedbackMsg(null);
                  }}
                  className="w-full bg-white border border-orange-200 rounded-lg p-2 text-xs text-slate-800 focus:outline-none focus:border-orange-400"
                />
                {refundFeedbackMsg && (
                  <p className="text-rose-600 font-semibold text-[11px]">{refundFeedbackMsg}</p>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRefundConfirmOpen(false);
                      setRefundFeedbackMsg(null);
                    }}
                    disabled={isSubmitting}
                    className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-white cursor-pointer disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleExecuteRefund}
                    disabled={isSubmitting}
                    className="px-3.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {isSubmitting ? 'Memproses...' : 'Ya, Proses Refund'}
                  </button>
                </div>
              </div>
            )}

            {isCancelConfirmOpen && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs space-y-2">
                <span className="font-bold text-rose-800 block">
                  Konfirmasi Pembatalan Transaksi {transaction.code}
                </span>
                <p className="text-slate-600 text-[11.5px]">
                  {transaction.totalAmount > 0 && transaction.payment
                    ? 'Pembatalan transaksi lunas akan mengembalikan saldo kas terkait.'
                    : 'Pembatalan transaksi diskon 100% (Rp 0) tidak mengubah saldo kas.'}
                </p>
                <input
                  type="text"
                  placeholder="Alasan pembatalan (contoh: Salah input menu / Pembeli batal)"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full bg-white border border-rose-200 rounded-lg p-2 text-xs text-slate-800 focus:outline-none"
                />
                {feedbackMsg && <p className="text-rose-600 font-semibold text-[11px]">{feedbackMsg}</p>}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsCancelConfirmOpen(false)}
                    disabled={isSubmitting}
                    className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleExecuteCancel}
                    disabled={isSubmitting}
                    className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {isSubmitting ? 'Memproses...' : 'Ya, Batalkan & Reversal'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        </div>

        {/* Action Buttons: Cetak & WhatsApp */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-6 sm:py-4 bg-slate-50/70 border-t border-slate-100 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {transaction.customerPhone ? (
              <a
                href={getWhatsAppReceiptUrl(transaction)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim via WhatsApp</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="min-h-[38px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 text-slate-400 text-xs font-medium cursor-not-allowed"
                title="Nomor WhatsApp pelanggan tidak diisi saat transaksi"
              >
                <Send className="w-3.5 h-3.5" />
                <span>WhatsApp (No. Kosong)</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[38px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ECEAF8]/70 hover:bg-[#ECEAF8] text-[#6C47FF] border border-[#6C47FF]/20 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Nota Thermal</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
      <ConfirmDialog
        isOpen={isProcessConfirmOpen}
        onCancel={() => {
          if (!isSubmitting) setIsProcessConfirmOpen(false);
        }}
        onConfirm={handleMarkAsProcessing}
        title="Proses pesanan ini?"
        message="Status transaksi akan diperbarui menjadi Diproses."
        itemName={transaction.code}
        confirmLabel="Ya, proses"
        cancelLabel="Batal"
        variant="primary"
        isLoading={isSubmitting}
        zIndexClass="z-[80]"
      />
    </div>
  );
};
