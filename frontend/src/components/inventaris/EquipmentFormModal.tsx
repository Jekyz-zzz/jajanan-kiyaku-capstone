import React, { useState, useEffect } from 'react';
import {
  X,
  PlusCircle,
  Edit3,
  Layers,
  MapPin,
  Calendar,
  Wallet,
  CheckCircle2,
  DollarSign,
  AlertTriangle,
} from 'lucide-react';
import {
  EquipmentItem,
  EquipmentCategory,
  EquipmentCondition,
} from '../../data/inventoryStore';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import { PaymentAccountType } from '../../data/transactionStore';

interface EquipmentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: EquipmentItem | null;
  onSubmit: (
    data: {
      name: string;
      category: EquipmentCategory;
      totalUnits: number;
      condition: EquipmentCondition;
      storageLocation: string;
      purchaseDate: string;
      purchasePrice?: number;
      supplier?: string;
      notes?: string;
    },
    financialIntegration?: {
      recordExpense: boolean;
      paymentAccount: PaymentAccountType;
      pic?: string;
    }
  ) => void;
}

const CATEGORIES: { value: EquipmentCategory; label: string; desc: string }[] = [
  { value: 'Peralatan Produksi', label: 'Peralatan Produksi', desc: 'Kompor, wajan, deep fryer, blender' },
  { value: 'Peralatan Penjualan', label: 'Peralatan Penjualan', desc: 'Etalase warmer, meja kasir, laci uang' },
  { value: 'Perlengkapan CFD', label: 'Perlengkapan CFD', desc: 'Stand portabel, tenda 3x3, banner promosi' },
  { value: 'Peralatan Penyimpanan', label: 'Peralatan Penyimpanan', desc: 'Cooler box, wadah plastik kontainer' },
  { value: 'Perlengkapan Pendukung', label: 'Perlengkapan Pendukung', desc: 'Kursi lipat, payung peneduh, kabel roll' },
  { value: 'Lainnya', label: 'Lainnya', desc: 'Aset perlengkapan operasional lainnya' },
];

const LOCATIONS = [
  'Warung Pusat Rumah',
  'CFD Kerkof — Stand 1',
  'CFD Kerkof — Stand 2',
  'CFD Jl. Ibrahim Adjie',
  'Semua Outlet',
];

const PIC_OPTIONS = [
  'Pemilik Usaha',
  'Kasir Warung Pusat',
  'Kasir CFD Kerkof 1',
  'Kasir CFD Kerkof 2',
  'Kasir CFD Ibrahim Adjie',
  'Staf Logistik',
];

export const EquipmentFormModal: React.FC<EquipmentFormModalProps> = ({
  isOpen,
  onClose,
  initialData,
  onSubmit,
}) => {
  const { accounts } = useTransactionStore();
  const isEdit = Boolean(initialData);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<EquipmentCategory>('Peralatan Penjualan');
  const [totalUnits, setTotalUnits] = useState<number | ''>(1);
  const [condition, setCondition] = useState<EquipmentCondition>('Baik');
  const [storageLocation, setStorageLocation] = useState(LOCATIONS[0]);
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [purchasePrice, setPurchasePrice] = useState<number | ''>(500000);
  const [supplier, setSupplier] = useState('');
  const [notes, setNotes] = useState('');

  // Financial Integration
  const [recordExpense, setRecordExpense] = useState(true);
  const [paymentAccount, setPaymentAccount] = useState<PaymentAccountType>('rekening_bank');
  const [pic, setPic] = useState('Siti Rahmawati (Pemilik)');

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setCategory(initialData.category);
      setTotalUnits(initialData.totalUnits);
      setCondition(initialData.condition);
      setStorageLocation(initialData.storageLocation);
      setPurchaseDate(initialData.purchaseDate);
      setPurchasePrice(initialData.purchasePrice || '');
      setSupplier(initialData.supplier || '');
      setNotes(initialData.notes || '');
      setRecordExpense(false); // don't re-record expense when editing
    } else {
      setName('');
      setCategory('Peralatan Penjualan');
      setTotalUnits(1);
      setCondition('Baik');
      setStorageLocation(LOCATIONS[0]);
      setPurchaseDate(new Date().toISOString().slice(0, 10));
      setPurchasePrice(650000);
      setSupplier('');
      setNotes('');
      setRecordExpense(true);
    }
    setErrors({});
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Nama peralatan wajib diisi';
    if (!totalUnits || Number(totalUnits) < 1) errs.totalUnits = 'Minimal 1 unit';
    if (!storageLocation.trim()) errs.storageLocation = 'Lokasi penyimpanan wajib diisi';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    onSubmit(
      {
        name: name.trim(),
        category,
        totalUnits: Number(totalUnits) || 1,
        condition,
        storageLocation: storageLocation.trim(),
        purchaseDate,
        purchasePrice: purchasePrice !== '' ? Number(purchasePrice) : undefined,
        supplier: supplier.trim() || undefined,
        notes: notes.trim() || undefined,
      },
      !isEdit && recordExpense && Number(purchasePrice) > 0
        ? {
            recordExpense: true,
            paymentAccount,
            pic,
          }
        : undefined
    );
    onClose();
  };

  const totalCost =
    Number(totalUnits) > 0 && Number(purchasePrice) > 0
      ? Number(totalUnits) * Number(purchasePrice)
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 bg-slate-50/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#6C47FF]/10 text-[#6C47FF] flex items-center justify-center shrink-0">
              {isEdit ? <Edit3 className="w-5 h-5" /> : <PlusCircle className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1C1635]">
                {isEdit ? 'Edit Peralatan & Perlengkapan' : 'Tambah Peralatan Baru'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEdit
                  ? 'Perbarui kondisi, jumlah unit, dan lokasi penyimpanan aset'
                  : 'Catat perlengkapan operasional atau perlengkapan CFD'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5">
          {/* Nama Peralatan */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Nama Peralatan / Perlengkapan <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Meja Jualan Lipat Kayu & Aluminium"
              className={`w-full px-4 py-2.5 rounded-xl border ${
                errors.name ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
              } text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all`}
            />
            {errors.name && <p className="text-xs text-rose-500 mt-1">{errors.name}</p>}
          </div>

          {/* Kategori & Kondisi */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Kategori <span className="text-rose-500">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as EquipmentCategory)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Kondisi Fisik <span className="text-rose-500">*</span>
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as EquipmentCondition)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all"
              >
                <option value="Baik">Baik (Siap Pakai)</option>
                <option value="Perlu Perbaikan">Perlu Perbaikan (Servis Ringan)</option>
                <option value="Rusak">Rusak (Tidak Dapat Digunakan)</option>
              </select>
            </div>
          </div>

          {/* Jumlah Unit & Lokasi */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Jumlah Unit <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                value={totalUnits}
                onChange={(e) =>
                  setTotalUnits(e.target.value === '' ? '' : parseInt(e.target.value))
                }
                className={`w-full px-4 py-2.5 rounded-xl border ${
                  errors.totalUnits ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'
                } text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all`}
              />
              {errors.totalUnits && (
                <p className="text-xs text-rose-500 mt-1">{errors.totalUnits}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Lokasi Penyimpanan <span className="text-rose-500">*</span>
              </label>
              <input
                list="locations-list"
                value={storageLocation}
                onChange={(e) => setStorageLocation(e.target.value)}
                placeholder="Pilih atau ketik lokasi..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all"
              />
              <datalist id="locations-list">
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Tanggal Beli & Harga Beli Satuan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Tanggal Pembelian
              </label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Harga Pembelian / Unit (Rp)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-xs font-bold text-slate-400">
                  Rp
                </span>
                <input
                  type="number"
                  min="0"
                  step="5000"
                  value={purchasePrice}
                  onChange={(e) =>
                    setPurchasePrice(e.target.value === '' ? '' : parseFloat(e.target.value))
                  }
                  placeholder="500.000"
                  className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all"
                />
              </div>
            </div>
          </div>

          {/* Supplier & Catatan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Pemasok / Toko Pembelian
              </label>
              <input
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Contoh: Sentra Mebel Cipinang"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Catatan / Spesifikasi
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Meja display kasir dan etalase"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#1C1635] text-sm focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] transition-all"
              />
            </div>
          </div>

          {/* Integrasi Keuangan (Only when adding new item with price) */}
          {!isEdit && Number(purchasePrice) > 0 && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#6C47FF]" />
                  <span className="text-xs font-bold text-[#1C1635]">
                    Catat sebagai Pengeluaran Kas/Bank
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

              {recordExpense && (
                <div className="pt-2 border-t border-slate-200/70 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 uppercase tracking-wider mb-1">
                      Rekening Pembayaran
                    </label>
                    <select
                      value={paymentAccount}
                      onChange={(e) => setPaymentAccount(e.target.value as PaymentAccountType)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#1C1635]"
                    >
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} (Rp {acc.currentBalance.toLocaleString('id-ID')})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col justify-end">
                    <div className="p-2 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-between text-xs">
                      <span className="text-[#6C47FF] font-semibold">Total Pengeluaran:</span>
                      <span className="font-bold text-[#1C1635]">
                        Rp {totalCost.toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-sm font-semibold shadow-md shadow-[#6C47FF]/20 transition-all flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isEdit ? 'Simpan Perubahan' : 'Tambahkan Peralatan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

