import React, { useState } from 'react';
import {
  X,
  Wrench,
  AlertTriangle,
  Layers,
  MapPin,
  Calendar,
  Truck,
  Edit3,
  Trash2,
  CheckCircle2,
  Plus,
  Minus,
  History,
  DollarSign,
  Wallet,
} from 'lucide-react';
import {
  EquipmentItem,
  EquipmentLog,
  EquipmentCondition,
} from '../../data/inventoryStore';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import { PaymentAccountType } from '../../data/transactionStore';

interface EquipmentDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  equipment: EquipmentItem | null;
  logs: EquipmentLog[];
  onEdit: (equipment: EquipmentItem) => void;
  onDelete: (id: string) => void;
  onRecordMaintenance: (
    id: string,
    notes: string,
    cost?: number,
    financialIntegration?: {
      recordExpense: boolean;
      paymentAccount: PaymentAccountType;
      pic?: string;
    }
  ) => boolean;
  onRecordDamage: (
    id: string,
    condition: 'Perlu Perbaikan' | 'Rusak',
    notes: string,
    actor?: string
  ) => boolean;
  onAdjustUnits: (
    id: string,
    delta: number,
    reason: string,
    actor?: string
  ) => boolean;
  onShowToast?: (msg: string) => void;
}

export const EquipmentDetailModal: React.FC<EquipmentDetailModalProps> = ({
  isOpen,
  onClose,
  equipment,
  logs,
  onEdit,
  onDelete,
  onRecordMaintenance,
  onRecordDamage,
  onAdjustUnits,
  onShowToast,
}) => {
  const { accounts } = useTransactionStore();

  const [activeTab, setActiveTab] = useState<'info' | 'servis' | 'kerusakan' | 'unit' | 'log'>('info');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Servis Form States
  const [serviceNotes, setServiceNotes] = useState('');
  const [serviceCost, setServiceCost] = useState<number | ''>('');
  const [recordServiceExpense, setRecordServiceExpense] = useState(true);
  const [serviceAccount, setServiceAccount] = useState<PaymentAccountType>('kas_tunai');
  const [servicePic, setServicePic] = useState('Agus Subekti (Dapur Pusat)');

  // Kerusakan Form States
  const [damageCondition, setDamageCondition] = useState<'Perlu Perbaikan' | 'Rusak'>('Perlu Perbaikan');
  const [damageNotes, setDamageNotes] = useState('');
  const [damagePic, setDamagePic] = useState('Tim Operasional Outlet');

  // Adjust Unit States
  const [unitDelta, setUnitDelta] = useState<number>(1);
  const [unitAdjustType, setUnitAdjustType] = useState<'tambah' | 'kurang'>('tambah');
  const [unitReason, setUnitReason] = useState('');
  const [unitPic, setUnitPic] = useState('Siti Rahmawati (Pemilik)');

  if (!isOpen || !equipment) return null;

  const eqLogs = logs.filter((l) => l.equipmentId === equipment.id);
  const totalAssetValue = (equipment.purchasePrice || 0) * equipment.totalUnits;

  // Handlers
  const handleServiceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const success = onRecordMaintenance(
      equipment.id,
      serviceNotes || 'Servis dan perawatan peralatan berkala',
      serviceCost !== '' ? Number(serviceCost) : undefined,
      recordServiceExpense && Number(serviceCost) > 0
        ? {
            recordExpense: true,
            paymentAccount: serviceAccount,
            pic: servicePic,
          }
        : undefined
    );
    if (success && onShowToast) {
      onShowToast(
        `Servis ${equipment.name} berhasil dicatat & kondisi kembali Baik.`
      );
    }
    setActiveTab('info');
    setServiceNotes('');
    setServiceCost('');
  };

  const handleDamageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const success = onRecordDamage(
      equipment.id,
      damageCondition,
      damageNotes || 'Peralatan mengalami gangguan operasional',
      damagePic
    );
    if (success && onShowToast) {
      onShowToast(
        `Kondisi ${equipment.name} diubah menjadi ${damageCondition}.`
      );
    }
    setActiveTab('info');
    setDamageNotes('');
  };

  const handleAdjustUnitsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const delta = unitAdjustType === 'tambah' ? Math.abs(unitDelta) : -Math.abs(unitDelta);
    if (unitAdjustType === 'kurang' && Math.abs(delta) >= equipment.totalUnits) {
      alert('Unit tidak boleh dikurangi hingga 0 atau minus');
      return;
    }
    const success = onAdjustUnits(
      equipment.id,
      delta,
      unitReason || 'Penyesuaian jumlah unit aset',
      unitPic
    );
    if (success && onShowToast) {
      onShowToast(
        `Jumlah unit ${equipment.name} diperbarui menjadi ${equipment.totalUnits + delta} unit.`
      );
    }
    setActiveTab('info');
    setUnitReason('');
  };

  const handleDelete = () => {
    onDelete(equipment.id);
    if (onShowToast) {
      onShowToast(`Peralatan "${equipment.name}" berhasil dihapus.`);
    }
    setShowDeleteConfirm(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/60 flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#6C47FF]/10 text-[#6C47FF] flex items-center justify-center font-bold text-lg shrink-0 mt-0.5">
              🛠️
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-[#1C1635]">{equipment.name}</h2>
                {/* Condition Badge */}
                {equipment.condition === 'Baik' ? (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    Kondisi Baik
                  </span>
                ) : equipment.condition === 'Perlu Perbaikan' ? (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200/80 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                    Perlu Perbaikan
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200/80 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                    Rusak
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
                <span>Kategori: <strong className="text-slate-700">{equipment.category}</strong></span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  {equipment.storageLocation}
                </span>
                <span>•</span>
                <span>ID: {equipment.id}</span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Sub-Header */}
        <div className="flex border-b border-slate-200/70 bg-white px-6 overflow-x-auto">
          <button
            onClick={() => setActiveTab('info')}
            className={`py-3 px-3.5 text-xs font-bold border-b-2 transition-all shrink-0 ${
              activeTab === 'info'
                ? 'border-[#6C47FF] text-[#6C47FF]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Ringkasan Peralatan
          </button>
          <button
            onClick={() => setActiveTab('servis')}
            className={`py-3 px-3.5 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'servis'
                ? 'border-emerald-600 text-emerald-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            Catat Servis
          </button>
          <button
            onClick={() => setActiveTab('kerusakan')}
            className={`py-3 px-3.5 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'kerusakan'
                ? 'border-rose-500 text-rose-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Catat Kerusakan
          </button>
          <button
            onClick={() => setActiveTab('unit')}
            className={`py-3 px-3.5 text-xs font-bold border-b-2 transition-all shrink-0 ${
              activeTab === 'unit'
                ? 'border-[#6C47FF] text-[#6C47FF]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            +/- Unit
          </button>
          <button
            onClick={() => setActiveTab('log')}
            className={`py-3 px-3.5 text-xs font-bold border-b-2 transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'log'
                ? 'border-[#6C47FF] text-[#6C47FF]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Riwayat Log ({eqLogs.length})
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* TAB 1: INFO RINGKASAN */}
          {activeTab === 'info' && (
            <div className="space-y-5">
              {/* Metric Hero Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                    Total Unit
                  </span>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-xl font-extrabold text-[#1C1635]">
                      {equipment.totalUnits}
                    </span>
                    <span className="text-xs text-slate-500 font-semibold">unit</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                    Kondisi
                  </span>
                  <div className="mt-1">
                    <span className="text-sm font-bold text-slate-800">{equipment.condition}</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                    Harga / Unit
                  </span>
                  <div className="mt-1">
                    <span className="text-sm font-extrabold text-slate-800">
                      {equipment.purchasePrice
                        ? `Rp ${equipment.purchasePrice.toLocaleString('id-ID')}`
                        : '-'}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#6C47FF]/5 border border-[#6C47FF]/20">
                  <span className="text-[11px] font-semibold text-[#6C47FF] uppercase tracking-wider block">
                    Estimasi Peralatan
                  </span>
                  <div className="mt-1">
                    <span className="text-base font-extrabold text-[#6C47FF]">
                      Rp {totalAssetValue.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Specs & Storage Details */}
              <div className="rounded-2xl border border-slate-200/80 overflow-hidden text-xs">
                <div className="grid grid-cols-2 divide-x divide-slate-100 border-b border-slate-100 bg-white p-3.5">
                  <div className="space-y-0.5">
                    <span className="text-slate-400 block font-medium">Lokasi Penyimpanan:</span>
                    <span className="font-semibold text-slate-800">
                      {equipment.storageLocation}
                    </span>
                  </div>
                  <div className="pl-3 space-y-0.5">
                    <span className="text-slate-400 block font-medium">Tanggal Pembelian:</span>
                    <span className="font-semibold text-slate-800">
                      {equipment.purchaseDate || '-'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 divide-x divide-slate-100 border-b border-slate-100 bg-white p-3.5">
                  <div className="space-y-0.5">
                    <span className="text-slate-400 block font-medium">Pemasok / Toko:</span>
                    <span className="font-semibold text-slate-800">
                      {equipment.supplier || 'Sentra Mebel / Toko Alat'}
                    </span>
                  </div>
                  <div className="pl-3 space-y-0.5">
                    <span className="text-slate-400 block font-medium">Terakhir Servis / Log:</span>
                    <span className="font-semibold text-slate-800">
                      {eqLogs.length > 0
                        ? new Date(eqLogs[0].date).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : 'Belum ada catatan log'}
                    </span>
                  </div>
                </div>

                <div className="bg-white p-3.5 space-y-0.5">
                  <span className="text-slate-400 block font-medium">Spesifikasi / Catatan:</span>
                  <p className="text-slate-700 leading-relaxed font-normal">
                    {equipment.notes || 'Tidak ada catatan spesifikasi khusus.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CATAT SERVIS */}
          {activeTab === 'servis' && (
            <form onSubmit={handleServiceSubmit} className="space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                Mencatat servis akan otomatis memulihkan status peralatan ini menjadi{' '}
                <strong className="font-bold text-emerald-900">"Baik"</strong>.
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Deskripsi Servis / Perbaikan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={serviceNotes}
                  onChange={(e) => setServiceNotes(e.target.value)}
                  placeholder="Contoh: Perbaikan termostat gas & pembersihan kerak burner"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Biaya Servis (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="5000"
                    value={serviceCost}
                    onChange={(e) =>
                      setServiceCost(e.target.value === '' ? '' : parseFloat(e.target.value))
                    }
                    placeholder="Contoh: 350.000"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Teknisi / PIC
                  </label>
                  <input
                    type="text"
                    value={servicePic}
                    onChange={(e) => setServicePic(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                  />
                </div>
              </div>

              {Number(serviceCost) > 0 && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700">
                      Catat Biaya sebagai Pengeluaran Kas/Bank
                    </span>
                    <input
                      type="checkbox"
                      checked={recordServiceExpense}
                      onChange={(e) => setRecordServiceExpense(e.target.checked)}
                      className="rounded text-[#6C47FF] focus:ring-[#6C47FF]"
                    />
                  </div>
                  {recordServiceExpense && (
                    <div className="pt-2 border-t border-slate-200">
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Rekening Pembayaran:
                      </label>
                      <select
                        value={serviceAccount}
                        onChange={(e) => setServiceAccount(e.target.value as PaymentAccountType)}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                      >
                        {accounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.name} (Rp {acc.currentBalance.toLocaleString('id-ID')})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-md shadow-emerald-500/20"
              >
                Simpan Catatan Servis
              </button>
            </form>
          )}

          {/* TAB 3: CATAT KERUSAKAN */}
          {activeTab === 'kerusakan' && (
            <form onSubmit={handleDamageSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Tingkat Kondisi Baru
                </label>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setDamageCondition('Perlu Perbaikan')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      damageCondition === 'Perlu Perbaikan'
                        ? 'border-amber-500 bg-amber-50 font-bold text-amber-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    ⚠️ Perlu Perbaikan (Rusak Ringan)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDamageCondition('Rusak')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      damageCondition === 'Rusak'
                        ? 'border-rose-500 bg-rose-50 font-bold text-rose-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    ❌ Rusak Total (Tidak Berfungsi)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Keterangan Kendala / Gejala Kerusakan
                </label>
                <textarea
                  rows={3}
                  required
                  value={damageNotes}
                  onChange={(e) => setDamageNotes(e.target.value)}
                  placeholder="Contoh: Selang regulator retak, handle patah, atau pemantik mati..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Pelapor / PIC
                </label>
                <input
                  type="text"
                  value={damagePic}
                  onChange={(e) => setDamagePic(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-md shadow-rose-500/20"
              >
                Laporkan Kerusakan
              </button>
            </form>
          )}

          {/* TAB 4: ADJUST UNITS */}
          {activeTab === 'unit' && (
            <form onSubmit={handleAdjustUnitsSubmit} className="space-y-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setUnitAdjustType('tambah')}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                    unitAdjustType === 'tambah'
                      ? 'border-[#6C47FF] bg-[#6C47FF]/10 text-[#6C47FF]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  + Tambah Unit
                </button>
                <button
                  type="button"
                  onClick={() => setUnitAdjustType('kurang')}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                    unitAdjustType === 'kurang'
                      ? 'border-rose-500 bg-rose-50 text-rose-600'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  - Kurang Unit
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Jumlah ({unitAdjustType === 'tambah' ? '+Unit' : '-Unit'})
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={unitDelta}
                    onChange={(e) => setUnitDelta(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Hasil Total Unit
                  </label>
                  <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-[#1C1635]">
                    {unitAdjustType === 'tambah'
                      ? equipment.totalUnits + unitDelta
                      : Math.max(0, equipment.totalUnits - unitDelta)}{' '}
                    unit
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Alasan Penyesuaian
                </label>
                <input
                  type="text"
                  required
                  value={unitReason}
                  onChange={(e) => setUnitReason(e.target.value)}
                  placeholder="Contoh: Pengadaan unit tambahan cabang baru / unit lama afkir"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-[#1C1635] focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold transition-all shadow-md shadow-[#6C47FF]/20"
              >
                Simpan Penyesuaian Unit
              </button>
            </form>
          )}

          {/* TAB 5: RIWAYAT LOG */}
          {activeTab === 'log' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Log riwayat perawatan, kerusakan, dan perubahan peralatan:
              </p>

              {eqLogs.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  Belum ada log aktivitas untuk peralatan ini.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 overflow-hidden bg-white">
                  {eqLogs.map((l) => (
                    <div key={l.id} className="p-3 text-xs flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            l.type === 'perawatan'
                              ? 'bg-emerald-50 text-emerald-600'
                              : l.type === 'kerusakan'
                              ? 'bg-rose-50 text-rose-600'
                              : 'bg-violet-50 text-[#6C47FF]'
                          }`}
                        >
                          {l.type === 'perawatan' ? (
                            <Wrench className="w-4 h-4" />
                          ) : l.type === 'kerusakan' ? (
                            <AlertTriangle className="w-4 h-4" />
                          ) : (
                            <Plus className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#1C1635]">
                              {l.type === 'perawatan'
                                ? 'Servis / Perawatan'
                                : l.type === 'kerusakan'
                                ? 'Laporan Kerusakan'
                                : l.type === 'pembelian'
                                ? 'Pembelian Baru'
                                : 'Penyesuaian Unit'}
                            </span>
                            {l.conditionAfter && (
                              <span className="text-[10px] font-semibold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                                {l.conditionAfter}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {l.notes} • Oleh: {l.actor}
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        {l.cost ? (
                          <span className="font-bold text-rose-600">
                            -Rp {l.cost.toLocaleString('id-ID')}
                          </span>
                        ) : l.unitsChange ? (
                          <span className="font-bold text-[#6C47FF]">
                            {l.unitsChange > 0 ? `+${l.unitsChange}` : l.unitsChange} Unit
                          </span>
                        ) : null}
                        <span className="text-[10px] text-slate-400 block">
                          {new Date(l.date).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Delete Confirmation Box */}
        {showDeleteConfirm && (
          <div className="p-4 mx-6 mb-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs space-y-2">
            <div className="flex items-center gap-2 text-rose-800 font-bold">
              <AlertTriangle className="w-4 h-4" />
              Yakin ingin menghapus peralatan ini?
            </div>
            <p className="text-rose-700">
              Data peralatan dan seluruh riwayat servis peralatan ini akan dihapus dari sistem.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-slate-700 font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700"
              >
                Ya, Hapus Peralatan
              </button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            className="p-2.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors flex items-center gap-1.5 text-xs font-semibold"
            title="Hapus Peralatan"
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">Hapus</span>
          </button>

          <button
            type="button"
            onClick={() => onEdit(equipment)}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold transition-all flex items-center gap-1.5"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit Data Peralatan
          </button>
        </div>
      </div>
    </div>
  );
};

