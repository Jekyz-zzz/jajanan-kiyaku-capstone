import React, { useState, useEffect, useRef } from 'react';
import { X, Store, MapPin, User, Phone, FileText, CheckCircle2 } from 'lucide-react';
import { OutletItem, OutletType, OutletStatus } from '../../data/outletStore';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../../contexts/ToastContext';

export interface OutletFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  outletToEdit?: OutletItem | null;
  onSave: (data: Omit<OutletItem, 'id' | 'createdAt'>) => Promise<boolean | void> | boolean | void;
}

const OUTLET_TYPES: OutletType[] = [
  'Outlet Tetap',
  'Stand CFD',
  'Outlet Cabang',
  'Outlet Sementara',
  'Lainnya',
];

export const OutletFormModal: React.FC<OutletFormModalProps> = ({
  isOpen,
  onClose,
  outletToEdit,
  onSave,
}) => {
  const isEditing = !!outletToEdit;

  const [name, setName] = useState('');
  const [type, setType] = useState<OutletType>('Outlet Tetap');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [managerName, setManagerName] = useState('');
  const [managerPhone, setManagerPhone] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<OutletStatus>('Aktif');

  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    if (outletToEdit) {
      setName(outletToEdit.name);
      setType(outletToEdit.type);
      setAddress(outletToEdit.address);
      setCity(outletToEdit.city);
      setManagerName(outletToEdit.managerName);
      setManagerPhone(outletToEdit.managerPhone || '');
      setDescription(outletToEdit.description || '');
      setStatus(outletToEdit.status);
    } else {
      setName('');
      setType('Outlet Tetap');
      setAddress('');
      setCity('Jakarta Selatan');
      setManagerName('');
      setManagerPhone('');
      setDescription('');
      setStatus('Aktif');
    }
    setErrors({});
  }, [outletToEdit, isOpen]);

  const [isEditConfirmOpen, setIsEditConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (isOpen) {
      setIsEditConfirmOpen(false);
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const validate = () => {
    const errs: { [key: string]: string } = {};
    if (!name.trim()) errs.name = 'Nama outlet wajib diisi.';
    if (!address.trim()) errs.address = 'Alamat / lokasi outlet wajib diisi.';
    if (!managerName.trim()) errs.managerName = 'Nama penanggung jawab wajib diisi.';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const buildPayload = (): Omit<OutletItem, 'id' | 'createdAt'> => ({
    name: name.trim(),
    type,
    address: address.trim(),
    city: city.trim() || 'Jakarta',
    managerName: managerName.trim(),
    managerPhone: managerPhone.trim() || undefined,
    description: description.trim() || undefined,
    status,
  });

  const hasChanges = (): boolean => {
    if (!outletToEdit) return true;
    const next = buildPayload();
    return (
      next.name !== (outletToEdit.name || '').trim() ||
      next.type !== outletToEdit.type ||
      next.address !== (outletToEdit.address || '').trim() ||
      next.city !== (outletToEdit.city || 'Jakarta').trim() ||
      next.managerName !== (outletToEdit.managerName || '').trim() ||
      (next.managerPhone || '') !== (outletToEdit.managerPhone || '').trim() ||
      (next.description || '') !== (outletToEdit.description || '').trim() ||
      next.status !== outletToEdit.status
    );
  };

  const executeSave = async () => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      const result = await onSave(buildPayload());
      setIsEditConfirmOpen(false);
      if (result === false) {
        return;
      }
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan data gerai.';
      showToast(msg, 'error');
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current) return;
    if (!validate()) {
      showToast('Mohon lengkapi seluruh kolom wajib outlet.', 'error');
      return;
    }

    if (isEditing) {
      if (!hasChanges()) {
        showToast('Tidak ada perubahan data outlet.', 'info');
        return;
      }
      setIsEditConfirmOpen(true);
      return;
    }

    executeSave();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg bg-white rounded-[24px] sm:rounded-[28px] border border-slate-100 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden text-[#1C1635]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#1C1635] leading-snug tracking-tight truncate">
                {isEditing ? 'Edit Informasi Outlet' : 'Tambah Outlet Baru'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal outlet"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-[#1C1635] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body + Footer */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col text-xs">
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* Nama Outlet */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Nama Outlet <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Warung Pusat Rumah atau Stand CFD"
              className={`w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border ${
                errors.name ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-200 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF]'
              } text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all`}
            />
            {errors.name && <p className="text-[11px] text-rose-500 mt-1">{errors.name}</p>}
          </div>

          {/* Jenis Outlet & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Jenis Outlet
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as OutletType)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] cursor-pointer"
              >
                {OUTLET_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Status Operasional
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as OutletStatus)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] cursor-pointer"
              >
                <option value="Aktif">Aktif (Beroperasi)</option>
                <option value="Nonaktif">Nonaktif (Tutup Sementara)</option>
              </select>
            </div>
          </div>

          {/* Alamat & Kota */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Alamat atau Lokasi <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Jl. Kerkof / Depan Lapangan CFD..."
                className={`w-full pl-9 pr-3.5 py-2 rounded-xl bg-slate-50 border ${
                  errors.address ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-200 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF]'
                } text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all resize-none`}
              />
            </div>
            {errors.address && <p className="text-[11px] text-rose-500 mt-1">{errors.address}</p>}
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Kota / Wilayah
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Contoh: Jakarta Selatan, Depok, Tangerang Selatan"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF]"
            />
          </div>

          {/* Penanggung Jawab & WhatsApp */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Nama Penanggung Jawab <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  placeholder="Nama manajer / supervisor"
                  className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-50 border ${
                    errors.managerName ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-200 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF]'
                  } text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all`}
                />
              </div>
              {errors.managerName && (
                <p className="text-[11px] text-rose-500 mt-1">{errors.managerName}</p>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Nomor WhatsApp (Opsional)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="tel"
                  value={managerPhone}
                  onChange={(e) => setManagerPhone(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF]"
                />
              </div>
            </div>
          </div>

          {/* Keterangan Tambahan */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Keterangan Outlet (Opsional)
            </label>
            <div className="relative">
              <FileText className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Fokus penjualan, jam buka, atau catatan khusus outlet..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] resize-none"
              />
            </div>
          </div>

          </div>

          {/* Actions */}
          <div className="px-4 py-3.5 sm:px-6 sm:py-4 bg-slate-50/70 border-t border-slate-100 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] active:scale-[0.98] disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isSubmitting ? 'Menyimpan...' : isEditing ? 'Simpan Perubahan' : 'Tambah Outlet'}
              </span>
            </button>
          </div>
        </form>
      </div>
      <ConfirmDialog
        isOpen={isEditConfirmOpen}
        onCancel={() => {
          if (!isSubmitting) setIsEditConfirmOpen(false);
        }}
        onConfirm={executeSave}
        title="Simpan perubahan?"
        message="Pastikan informasi outlet sudah sesuai sebelum disimpan."
        itemName={name.trim() || outletToEdit?.name}
        confirmLabel="Ya, simpan"
        cancelLabel="Tidak, kembali"
        variant="primary"
        isLoading={isSubmitting}
        zIndexClass="z-[80]"
      />
    </div>
  );
};

