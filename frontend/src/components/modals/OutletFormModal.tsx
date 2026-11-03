import React, { useState, useEffect } from 'react';
import { X, Store, MapPin, User, Phone, FileText, CheckCircle2 } from 'lucide-react';
import { OutletItem, OutletType, OutletStatus } from '../../data/outletStore';

export interface OutletFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  outletToEdit?: OutletItem | null;
  onSave: (data: Omit<OutletItem, 'id' | 'createdAt'>) => void;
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

  if (!isOpen) return null;

  const validate = () => {
    const errs: { [key: string]: string } = {};
    if (!name.trim()) errs.name = 'Nama outlet wajib diisi.';
    if (!address.trim()) errs.address = 'Alamat / lokasi outlet wajib diisi.';
    if (!managerName.trim()) errs.managerName = 'Nama penanggung jawab wajib diisi.';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    onSave({
      name: name.trim(),
      type,
      address: address.trim(),
      city: city.trim() || 'Jakarta',
      managerName: managerName.trim(),
      managerPhone: managerPhone.trim() || undefined,
      description: description.trim() || undefined,
      status,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']">
      <div className="relative w-full max-w-lg bg-white/95 backdrop-blur-md rounded-[28px] border border-white/80 shadow-2xl p-5 sm:p-6 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1C1635]">
                {isEditing ? 'Edit Informasi Outlet' : 'Tambah Outlet Baru'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEditing
                  ? 'Perbarui data operasional dan lokasi outlet'
                  : 'Daftarkan lokasi outlet, stand, atau cabang usaha'}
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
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

          {/* Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] active:scale-98 text-white text-xs font-bold shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isEditing ? 'Simpan Perubahan' : 'Tambah Outlet'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

