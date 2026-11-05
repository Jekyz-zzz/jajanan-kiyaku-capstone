import React, { useState, useEffect } from 'react';
import {
  X,
  ArrowDownLeft,
  ArrowUpRight,
  SlidersHorizontal,
  Wallet,
  Building2,
  User,
  AlertTriangle,
  CheckCircle2,
  Coins,
  ChevronDown,
  Info,
  Calendar,
} from 'lucide-react';
import {
  InventoryIngredientItem,
  STANDARD_OUTLETS,
  calculateWeightedAverage,
  DEFAULT_OUTLET,
} from '../../data/inventoryStore';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import { PaymentAccountType } from '../../data/transactionStore';
import { CustomDropdown } from '../common/CustomDropdown';

export type StockActionType = 'masuk' | 'keluar' | 'opname';

interface StockActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedIngredient?: InventoryIngredientItem | null;
  allIngredients: InventoryIngredientItem[];
  initialMode?: StockActionType;
  defaultOutlet?: string;
  onAddStock: (
    ingredientId: string,
    amount: number,
    notes: string,
    options?: {
      outlet?: string;
      recordExpense?: boolean;
      paymentAccount?: PaymentAccountType;
      pricePerUnit?: number;
      pic?: string;
      supplier?: string;
    }
  ) => boolean;
  onReduceStock: (
    ingredientId: string,
    amount: number,
    type: 'pemakaian' | 'rusak' | 'terbuang' | 'penyesuaian' | 'kedaluwarsa' | 'lainnya',
    notes: string,
    actor?: string,
    outlet?: string
  ) => boolean;
  onAdjustStock: (
    ingredientId: string,
    actualStock: number,
    reason: string,
    actor?: string,
    outlet?: string
  ) => boolean;
  onShowToast?: (msg: string) => void;
}

const PIC_OPTIONS = [
  'Pemilik Usaha',
  'Kasir Warung Pusat',
  'Kasir CFD Kerkof 1',
  'Kasir CFD Kerkof 2',
  'Kasir CFD Ibrahim Adjie',
  'Staf Logistik',
];

export const StockActionModal: React.FC<StockActionModalProps> = ({
  isOpen,
  onClose,
  selectedIngredient,
  allIngredients,
  initialMode = 'masuk',
  defaultOutlet = 'Warung Pusat Rumah',
  onAddStock,
  onReduceStock,
  onAdjustStock,
  onShowToast,
}) => {
  const { accounts } = useTransactionStore();

  const [mode, setMode] = useState<StockActionType>(initialMode);
  const [activeIngredientId, setActiveIngredientId] = useState<string>('');
  const [selectedOutlet, setSelectedOutlet] = useState<string>(
    defaultOutlet && defaultOutlet !== 'semua' ? defaultOutlet : DEFAULT_OUTLET
  );

  // Mode: Masuk states
  const [inAmount, setInAmount] = useState<number | ''>('');
  const [inNotes, setInNotes] = useState('');
  const [recordExpense, setRecordExpense] = useState(true);
  const [paymentAccount, setPaymentAccount] = useState<PaymentAccountType>('kas_tunai');
  const [pricePerUnit, setPricePerUnit] = useState<number | ''>('');
  const [inPic, setInPic] = useState('Siti Rahmawati (Pemilik)');

  // Mode: Keluar states
  const [outAmount, setOutAmount] = useState<number | ''>('');
  const [outReason, setOutReason] = useState<'pemakaian' | 'rusak' | 'terbuang' | 'penyesuaian' | 'kedaluwarsa' | 'lainnya'>('pemakaian');
  const [outNotes, setOutNotes] = useState('');
  const [outPic, setOutPic] = useState('Agus Subekti (Dapur Pusat)');

  // Mode: Opname states
  const [actualStock, setActualStock] = useState<number | ''>('');
  const [opnameReason, setOpnameReason] = useState('');
  const [opnamePic, setOpnamePic] = useState('Siti Rahmawati (Pemilik)');

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (selectedIngredient) {
      setActiveIngredientId(selectedIngredient.id);
      setPricePerUnit(selectedIngredient.unitPrice);
      const outletStock = selectedIngredient.outletStocks?.[selectedOutlet] ?? selectedIngredient.stockQuantity;
      setActualStock(outletStock);
    } else if (allIngredients.length > 0) {
      setActiveIngredientId(allIngredients[0].id);
      setPricePerUnit(allIngredients[0].unitPrice);
      const outletStock = allIngredients[0].outletStocks?.[selectedOutlet] ?? allIngredients[0].stockQuantity;
      setActualStock(outletStock);
    }
    setMode(initialMode);
    setInAmount('');
    setInNotes('');
    setOutAmount('');
    setOutNotes('');
    setOpnameReason('');
    setErrors({});
  }, [selectedIngredient, allIngredients, initialMode, isOpen, selectedOutlet]);

  const activeIngredient =
    allIngredients.find((i) => i.id === activeIngredientId) || selectedIngredient;

  // Sync unit price and current stock if ingredient changes in general picker
  const handleIngredientChange = (id: string) => {
    setActiveIngredientId(id);
    const ing = allIngredients.find((i) => i.id === id);
    if (ing) {
      setPricePerUnit(ing.unitPrice);
      const outletStock = ing.outletStocks?.[selectedOutlet] ?? ing.stockQuantity;
      setActualStock(outletStock);
    }
  };

  if (!isOpen || !activeIngredient) return null;

  const currentOutletStock =
    activeIngredient.outletStocks?.[selectedOutlet] ?? activeIngredient.stockQuantity;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    if (mode === 'masuk') {
      if (!inAmount || Number(inAmount) <= 0) {
        setErrors({ inAmount: 'Jumlah stok masuk harus lebih dari 0' });
        return;
      }
      const success = onAddStock(
        activeIngredient.id,
        Number(inAmount),
        inNotes || 'Pembelian tambah stok persediaan',
        {
          outlet: selectedOutlet,
          recordExpense,
          paymentAccount,
          pricePerUnit: Number(pricePerUnit) || activeIngredient.unitPrice,
          pic: inPic,
        }
      );
      if (success && onShowToast) {
        onShowToast(
          `Stok ${activeIngredient.name} (+${inAmount} ${activeIngredient.unit}) berhasil ditambah ke ${selectedOutlet}.`
        );
      }
      onClose();
    } else if (mode === 'keluar') {
      if (!outAmount || Number(outAmount) <= 0) {
        setErrors({ outAmount: 'Jumlah stok keluar harus lebih dari 0' });
        return;
      }
      if (Number(outAmount) > currentOutletStock) {
        setErrors({
          outAmount: `Jumlah melebihi stok di ${selectedOutlet} (${currentOutletStock} ${activeIngredient.unit})`,
        });
        return;
      }
      const success = onReduceStock(
        activeIngredient.id,
        Number(outAmount),
        outReason,
        outNotes || 'Pemakaian bahan di luar transaksi kasir',
        outPic,
        selectedOutlet
      );
      if (success && onShowToast) {
        onShowToast(
          `Pengurangan stok ${activeIngredient.name} (-${outAmount} ${activeIngredient.unit}) di ${selectedOutlet} berhasil.`
        );
      }
      onClose();
    } else if (mode === 'opname') {
      if (actualStock === '' || Number(actualStock) < 0) {
        setErrors({ actualStock: 'Stok fisik riil tidak boleh kosong atau negatif' });
        return;
      }
      const success = onAdjustStock(
        activeIngredient.id,
        Number(actualStock),
        opnameReason || 'Penyesuaian fisik stok opname berkala',
        opnamePic,
        selectedOutlet
      );
      if (success && onShowToast) {
        onShowToast(
          `Stok opname ${activeIngredient.name} di ${selectedOutlet} disesuaikan menjadi ${actualStock} ${activeIngredient.unit}.`
        );
      }
      onClose();
    }
  };

  const currentOpnameDiff =
    actualStock !== '' ? Number((Number(actualStock) - currentOutletStock).toFixed(3)) : 0;

  const totalExpensePreview =
    Number(inAmount) > 0 && Number(pricePerUnit) > 0
      ? Math.round(Number(inAmount) * Number(pricePerUnit))
      : 0;

  const newWeightedAvgPrice =
    Number(inAmount) > 0 && Number(pricePerUnit) > 0
      ? calculateWeightedAverage(
          activeIngredient.stockQuantity,
          activeIngredient.unitPrice,
          Number(inAmount),
          Number(pricePerUnit)
        )
      : activeIngredient.unitPrice;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 bg-slate-50/60 shrink-0">
          <h2 className="text-base font-bold text-[#1C1635]">Kelola Pergerakan Stok</h2>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="p-4 bg-slate-100/70 border-b border-slate-200/60">
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-white/80 backdrop-blur-sm rounded-2xl border border-slate-200/80">
            <button
              type="button"
              onClick={() => setMode('masuk')}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                mode === 'masuk'
                  ? 'bg-emerald-500 text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#1C1635] hover:bg-slate-50'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4" />
              Stok Masuk
            </button>
            <button
              type="button"
              onClick={() => setMode('keluar')}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                mode === 'keluar'
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#1C1635] hover:bg-slate-50'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              Stok Keluar
            </button>
            <button
              type="button"
              onClick={() => setMode('opname')}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                mode === 'opname'
                  ? 'bg-[#6C47FF] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#1C1635] hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              Stock Opname
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form id="stock-action-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Active Ingredient Selector / Banner */}
          <div className="p-4 rounded-2xl bg-[#6C47FF]/5 border border-[#6C47FF]/15">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Bahan Baku Terpilih
              </span>
              <span className="text-xs font-bold text-slate-700 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                Stok di {selectedOutlet}: {currentOutletStock} {activeIngredient.unit}
              </span>
            </div>

            {selectedIngredient ? (
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#1C1635]">{activeIngredient.name}</h3>
                  <p className="text-xs text-slate-500">
                    Jenis: Bahan Baku • Total Semua Outlet: {activeIngredient.stockQuantity}{' '}
                    {activeIngredient.unit}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-1">
                <CustomDropdown
                  options={allIngredients.map((ing) => ({
                    value: ing.id,
                    label: `${ing.name} (${ing.stockQuantity} ${ing.unit})`,
                  }))}
                  value={activeIngredientId}
                  onChange={handleIngredientChange}
                  searchable={true}
                  searchPlaceholder="Cari nama bahan baku..."
                  className="w-full"
                />
              </div>
            )}
          </div>

          {/* Outlet Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Outlet Tujuan / Lokasi Persediaan <span className="text-rose-500">*</span>
            </label>
            <CustomDropdown
              options={STANDARD_OUTLETS.map((o) => ({ value: o, label: o }))}
              value={selectedOutlet}
              onChange={setSelectedOutlet}
              icon={<Building2 className="w-3.5 h-3.5 text-[#6C47FF]" />}
              className="w-full"
            />
          </div>

          {/* ================= MODE: STOK MASUK ================= */}
          {mode === 'masuk' && (
            <div className="space-y-4">
              {/* Jumlah Masuk */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Jumlah Stok Masuk ({activeIngredient.unit}) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={inAmount}
                  onChange={(e) =>
                    setInAmount(e.target.value === '' ? '' : parseFloat(e.target.value))
                  }
                  placeholder={`Contoh: 10`}
                  className={`w-full px-4 py-2.5 rounded-xl border ${
                    errors.inAmount ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
                  } text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all`}
                />
                {errors.inAmount && (
                  <p className="text-xs text-rose-500 mt-1">{errors.inAmount}</p>
                )}
              </div>

              {/* Catatan / Keterangan Masuk */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Keterangan / Faktur Supplier
                </label>
                <input
                  type="text"
                  value={inNotes}
                  onChange={(e) => setInNotes(e.target.value)}
                  placeholder="Contoh: Tambah stok mingguan dari pemasok utama"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all"
                />
              </div>

              {/* INTEGRASI KEUANGAN SECTION */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-[#6C47FF]" />
                    <span className="text-xs font-bold text-[#1C1635]">
                      Catat Pengeluaran Kas/Bank
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={recordExpense}
                      onChange={(e) => setRecordExpense(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#6C47FF]"></div>
                  </label>
                </div>

                <p className="text-[11px] text-slate-500">
                  {recordExpense
                    ? 'Total biaya pembelian bahan akan langsung dicatat sebagai pengeluaran kas/bank.'
                    : 'Hanya menambah kuantitas fisik persediaan tanpa mencatat transaksi pengeluaran kas.'}
                </p>

                {recordExpense && (
                  <div className="pt-2 border-t border-slate-200/70 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wider mb-1">
                          Sumber Rekening Bayar
                        </label>
                        <CustomDropdown
                          options={accounts.map((acc) => ({
                            value: acc.id,
                            label: `${acc.name} (Rp ${acc.currentBalance.toLocaleString('id-ID')})`,
                          }))}
                          value={paymentAccount}
                          onChange={(val) => setPaymentAccount(val as PaymentAccountType)}
                          className="w-full"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wider mb-1">
                          Harga Beli per {activeIngredient.unit} (Rp)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="100"
                          value={pricePerUnit}
                          onChange={(e) =>
                            setPricePerUnit(
                              e.target.value === '' ? '' : parseFloat(e.target.value)
                            )
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wider mb-1">
                          Penanggung Jawab (PIC)
                        </label>
                        <CustomDropdown
                          options={PIC_OPTIONS}
                          value={inPic}
                          onChange={setInPic}
                          className="w-full"
                        />
                      </div>

                      <div className="flex flex-col justify-end">
                        <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
                          <span className="text-emerald-700 font-semibold">Total Biaya:</span>
                          <span className="font-bold text-emerald-800">
                            Rp {totalExpensePreview.toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Weighted Average Preview Card */}
              {Number(inAmount) > 0 && Number(pricePerUnit) > 0 && (
                <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100/80 text-xs space-y-1.5">
                  <div className="flex justify-between text-slate-600">
                    <span>Stok Outlet ({selectedOutlet}) Setelah Masuk:</span>
                    <span className="font-bold text-[#1C1635]">
                      {currentOutletStock + Number(inAmount)} {activeIngredient.unit}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 pt-1 border-t border-indigo-100">
                    <span>Harga Satuan Tertimbang Baru (Sistem):</span>
                    <span className="font-bold text-[#6C47FF]">
                      Rp {newWeightedAvgPrice.toLocaleString('id-ID')} / {activeIngredient.unit}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= MODE: STOK KELUAR ================= */}
          {mode === 'keluar' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Jumlah Stok Keluar ({activeIngredient.unit}) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max={activeIngredient.stockQuantity}
                  value={outAmount}
                  onChange={(e) =>
                    setOutAmount(e.target.value === '' ? '' : parseFloat(e.target.value))
                  }
                  placeholder={`Maksimal: ${activeIngredient.stockQuantity} ${activeIngredient.unit}`}
                  className={`w-full px-4 py-2.5 rounded-xl border ${
                    errors.outAmount ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
                  } text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all`}
                />
                {errors.outAmount && (
                  <p className="text-xs text-rose-500 mt-1">{errors.outAmount}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Alasan Pengeluaran <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setOutReason('pemakaian')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      outReason === 'pemakaian'
                        ? 'border-[#6C47FF] bg-[#6C47FF]/5 font-bold text-[#6C47FF]'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    🧪 Uji Coba / Riset Menu
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutReason('rusak')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      outReason === 'rusak'
                        ? 'border-rose-500 bg-rose-50 font-bold text-rose-600'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    💥 Rusak / Tumpah
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutReason('kedaluwarsa')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      outReason === 'kedaluwarsa'
                        ? 'border-amber-500 bg-amber-50 font-bold text-amber-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    ⏳ Basi / Kedaluwarsa
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutReason('lainnya')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      outReason === 'lainnya'
                        ? 'border-slate-700 bg-slate-100 font-bold text-slate-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    📝 Alasan Lainnya
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Petugas / PIC
                  </label>
                  <CustomDropdown
                    options={PIC_OPTIONS}
                    value={outPic}
                    onChange={setOutPic}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Catatan Detail
                  </label>
                  <input
                    type="text"
                    value={outNotes}
                    onChange={(e) => setOutNotes(e.target.value)}
                    placeholder="Contoh: Sampel tester varian baru"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ================= MODE: STOCK OPNAME ================= */}
          {mode === 'opname' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div>
                  <span className="text-[11px] text-slate-500 block">Stok di Sistem:</span>
                  <span className="text-base font-bold text-[#1C1635]">
                    {activeIngredient.stockQuantity} {activeIngredient.unit}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Selisih Fisik:</span>
                  <span
                    className={`text-base font-bold ${
                      currentOpnameDiff > 0
                        ? 'text-emerald-600'
                        : currentOpnameDiff < 0
                        ? 'text-rose-600'
                        : 'text-slate-500'
                    }`}
                  >
                    {currentOpnameDiff > 0 ? `+${currentOpnameDiff}` : currentOpnameDiff}{' '}
                    {activeIngredient.unit}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Jumlah Stok Fisik Riil Hasil Perhitungan ({activeIngredient.unit}){' '}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={actualStock}
                  onChange={(e) =>
                    setActualStock(e.target.value === '' ? '' : parseFloat(e.target.value))
                  }
                  placeholder={`Contoh: 12.5`}
                  className={`w-full px-4 py-2.5 rounded-xl border ${
                    errors.actualStock ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
                  } text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all`}
                />
                {errors.actualStock && (
                  <p className="text-xs text-rose-500 mt-1">{errors.actualStock}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Petugas Pemeriksa
                  </label>
                  <CustomDropdown
                    options={PIC_OPTIONS}
                    value={opnamePic}
                    onChange={setOpnamePic}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Alasan / Keterangan Opname
                  </label>
                  <input
                    type="text"
                    value={opnameReason}
                    onChange={(e) => setOpnameReason(e.target.value)}
                    placeholder="Contoh: Audit fisik penutupan akhir bulan"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                  />
                </div>
              </div>
            </div>
          )}

        </form>

        {/* Pinned Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-100 bg-slate-50/60 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-100 transition cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="stock-action-form"
            className={`px-4 py-2 rounded-xl text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer ${
              mode === 'masuk'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : mode === 'keluar'
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-[#6C47FF] hover:bg-[#5835E5]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              {mode === 'masuk'
                ? 'Tambah Stok'
                : mode === 'keluar'
                ? 'Kurangi Stok'
                : 'Simpan Opname'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

