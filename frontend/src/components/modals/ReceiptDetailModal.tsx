import React, { useState } from 'react';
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

interface ReceiptDetailModalProps {
  transaction: TransactionRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onStatusUpdated?: () => void;
}

export const ReceiptDetailModal: React.FC<ReceiptDetailModalProps> = ({
  transaction,
  isOpen,
  onClose,
  onStatusUpdated,
}) => {
  const { cancelTransaction, updateTransactionStatus, normalizePhoneNumber } = useTransactionStore();
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Quick payment confirmation for pending / processing orders
  const [isPaymentConfirmOpen, setIsPaymentConfirmOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('tunai');
  const [payAccount, setPayAccount] = useState<PaymentAccountType>('kas_tunai');
  const [cashGiven, setCashGiven] = useState<string>('');
  const [bankRef, setBankRef] = useState<string>('');

  if (!isOpen || !transaction) return null;

  const isCompleted = isCompletedTransaction(transaction.status);
  const isPending = transaction.status === 'menunggu_pembayaran';
  const isProcessing = transaction.status === 'diproses';
  const isCancelled = transaction.status === 'dibatalkan';
  const isDraft = transaction.status === 'draft';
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
    msg += `Gerai          : ${tx.outlet}\n`;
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

    msg += `--------------------------------\n`;
    msg += `Subtotal       : Rp ${tx.subtotal.toLocaleString('id-ID')}\n`;
    if (tx.discountAmount > 0) {
      msg += `Diskon (${tx.discountReason || 'Promo'}): -Rp ${tx.discountAmount.toLocaleString('id-ID')}\n`;
    }
    if (tx.extraFee && tx.extraFee > 0) {
      msg += `Biaya Tambahan : +Rp ${tx.extraFee.toLocaleString('id-ID')}\n`;
    }
    msg += `*TOTAL BAYAR   : Rp ${tx.totalAmount.toLocaleString('id-ID')}*\n`;

    if (isCompleted && tx.payment) {
      msg += `Metode Bayar   : ${tx.payment.method.toUpperCase()} (LUNAS)\n`;
      if (tx.payment.method === 'tunai' && tx.payment.cashReceived) {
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

  const handleExecuteCancel = () => {
    if (!cancelReason.trim()) {
      setFeedbackMsg('Harap berikan alasan pembatalan.');
      return;
    }
    const success = cancelTransaction(transaction.id, cancelReason.trim());
    if (success) {
      setIsCancelConfirmOpen(false);
      if (onStatusUpdated) onStatusUpdated();
      onClose();
    } else {
      setFeedbackMsg('Gagal membatalkan transaksi.');
    }
  };

  const handleMarkAsProcessing = () => {
    updateTransactionStatus(transaction.id, 'diproses');
    if (onStatusUpdated) onStatusUpdated();
    onClose();
  };

  const handleConfirmFullPayment = () => {
    const cashNum = parseFloat(cashGiven) || 0;
    if (payMethod === 'tunai' && cashNum < transaction.totalAmount) {
      setFeedbackMsg(`Uang tunai kurang dari total tagihan (Rp ${transaction.totalAmount.toLocaleString('id-ID')}).`);
      return;
    }

    const paymentDetails = {
      method: payMethod,
      account: payAccount,
      cashReceived: payMethod === 'tunai' ? cashNum : undefined,
      cashChange: payMethod === 'tunai' ? Math.max(0, cashNum - transaction.totalAmount) : undefined,
      qrisGross: payMethod === 'qris' ? transaction.totalAmount : undefined,
      bankName: payMethod === 'transfer' ? 'BCA' : undefined,
      bankRef: payMethod === 'transfer' ? bankRef || 'TRF-MANUAL' : undefined,
      confirmedAt: new Date().toISOString(),
      confirmedBy: 'Kasir Utama',
    };

    updateTransactionStatus(transaction.id, 'selesai', paymentDetails);
    setIsPaymentConfirmOpen(false);
    if (onStatusUpdated) onStatusUpdated();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1C1635]/65 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-lg rounded-2xl p-5 shadow-2xl border border-slate-100 max-h-[92vh] overflow-y-auto font-['Plus_Jakarta_Sans'] flex flex-col gap-3.5 text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="flex items-start justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              channelCat === 'Offline Store' ? 'bg-[#EDE7F6] text-[#3C21B7]' : 'bg-emerald-50 text-emerald-600'
            }`}>
              {channelCat === 'Offline Store' ? <Store className="w-5 h-5" /> : <Globe className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-[#1C1635]">
                  Detail Pesanan {transaction.code}
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${statusBadge.badgeClass}`}>
                  {statusBadge.label}
                </span>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                  channelCat === 'Offline Store' ? 'bg-purple-100 text-[#3C21B7]' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {channelCat}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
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
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Banner for Pending / Processing Orders */}
        {!isCompleted && !isCancelled && !isDraft && (
          <div className="p-3.5 bg-amber-50/80 border border-amber-200/80 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div>
              <span className="font-bold text-amber-900 block">
                {isPending ? 'Pesanan Menunggu Pembayaran' : 'Pesanan Sedang Diproses'}
              </span>
              <p className="text-amber-700 text-[11px]">
                {isPending
                  ? 'Konfirmasi pembayaran pelanggan untuk mencatat penjualan lunas ke pembukuan.'
                  : 'Pesanan sedang disiapkan, selesaikan jika pesanan telah diserahkan/dibayar.'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isPending && (
                <button
                  type="button"
                  onClick={handleMarkAsProcessing}
                  className="px-3 py-1.5 rounded-xl bg-amber-200 hover:bg-amber-300 text-amber-900 font-semibold text-[11px] transition-colors cursor-pointer"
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

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setPayMethod('tunai');
                  setPayAccount('kas_tunai');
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

            {feedbackMsg && <p className="text-rose-600 font-semibold text-[11px]">{feedbackMsg}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsPaymentConfirmOpen(false)}
                className="px-3 py-1.5 rounded-xl text-slate-600 hover:bg-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmFullPayment}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs"
              >
                Catat Lunas & Selesaikan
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

            {transaction.extraFee && transaction.extraFee > 0 && (
              <div className="flex justify-between text-slate-700">
                <span>Biaya Tambahan / Ongkir</span>
                <span>+Rp {transaction.extraFee.toLocaleString('id-ID')}</span>
              </div>
            )}

            <div className="flex justify-between font-bold text-sm text-[#1C1635] pt-1.5 border-t border-slate-200">
              <span>Total Tagihan</span>
              <span>Rp {transaction.totalAmount.toLocaleString('id-ID')}</span>
            </div>

            {/* Payment Details */}
            {transaction.payment ? (
              <div className="pt-2 text-[11px] text-slate-600 border-t border-dashed border-[#DECDF6] space-y-0.5">
                <div className="flex justify-between">
                  <span>Metode Pembayaran:</span>
                  <span className="font-semibold uppercase text-[#3C21B7]">
                    {transaction.payment.method} ({isCompleted ? 'LUNAS' : transaction.status.toUpperCase()})
                  </span>
                </div>
                {transaction.payment.method === 'tunai' && transaction.payment.cashReceived && (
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
            <p>Simpan struk ini sebagai bukti transaksi yang sah ✨</p>
          </div>
        </div>

        {/* Catatan Finansial Internal Toko (Hanya Kasir / Pemilik Toko, Tersembunyi saat Cetak Struk) */}
        <div className="p-3 bg-purple-50/70 border border-purple-200/60 rounded-xl text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-[#3C21B7] uppercase tracking-wider">
              🔒 Catatan Finansial Internal Toko
            </span>
            <span className="text-[9.5px] text-slate-400">Tidak dicetak di nota pelanggan</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Snapshot HPP Bahan:</span>
            <span className="font-medium text-slate-800">
              Rp {transaction.totalHpp.toLocaleString('id-ID')}
            </span>
          </div>
          <div className="flex justify-between text-emerald-700 font-bold">
            <span>Estimasi Laba Kotor:</span>
            <span>
              +Rp {transaction.grossProfit.toLocaleString('id-ID')} ({transaction.grossMarginPct}%)
            </span>
          </div>
        </div>

        {/* Pembatalan Pesanan */}
        {isCompleted && (
          <div>
            {!isCancelConfirmOpen ? (
              <button
                type="button"
                onClick={() => setIsCancelConfirmOpen(true)}
                className="text-xs text-rose-600 hover:text-rose-800 font-semibold flex items-center gap-1.5 cursor-pointer py-1"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Batalkan Transaksi & Koreksi Mutasi Kas</span>
              </button>
            ) : (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs space-y-2">
                <span className="font-bold text-rose-800 block">
                  Konfirmasi Pembatalan Transaksi {transaction.code}
                </span>
                <p className="text-slate-600 text-[11.5px]">
                  Pembatalan transaksi lunas akan otomatis mencatat mutasi pengeluaran penyesuaian (reversal)
                  pada akun kas terkait dan mengembalikan saldo.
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
                    className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleExecuteCancel}
                    className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer shadow-xs"
                  >
                    Ya, Batalkan & Reversal
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Action Buttons: Cetak & WhatsApp */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2">
            {transaction.customerPhone ? (
              <a
                href={getWhatsAppReceiptUrl(transaction)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim via WhatsApp</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 text-slate-400 text-xs font-medium cursor-not-allowed"
                title="Nomor WhatsApp pelanggan tidak diisi saat transaksi"
              >
                <Send className="w-3.5 h-3.5" />
                <span>WhatsApp (No. Kosong)</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7FD] hover:bg-[#F3EBFB] text-[#3C21B7] border border-[#DECDF6] text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Nota Thermal</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
