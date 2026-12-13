import React, { useEffect, useState } from 'react';
import { Mail, Phone, Shield, Store, User } from 'lucide-react';
import { Modal } from '../common/Modal';
import { PrimaryButton } from '../common/PrimaryButton';
import { CustomDropdown } from '../common/CustomDropdown';

export type AdminAccountStatus = 'Active' | 'Pending' | 'Inactive';

export interface AdminAccountItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'Admin';
  outletId: string;
  outletName: string;
  status: AdminAccountStatus;
  lastLoginAt: string | null;
}

export interface AccountFormPayload {
  name: string;
  email: string;
  phone: string;
  outletId: string;
  outletName: string;
  role: 'Admin';
}

export interface AccountFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  accountToEdit?: AdminAccountItem | null;
  outlets: Array<{ id: string; name: string }>;
  onSave: (payload: AccountFormPayload) => boolean | void;
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidPhone(value: string): boolean {
  if (!/^[+\d\s()-]+$/.test(value)) return false;
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export const AccountFormModal: React.FC<AccountFormModalProps> = ({
  isOpen,
  onClose,
  accountToEdit,
  outlets,
  onSave,
}) => {
  const isEditing = Boolean(accountToEdit);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [outletId, setOutletId] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (accountToEdit) {
      setName(accountToEdit.name);
      setEmail(accountToEdit.email);
      setPhone(accountToEdit.phone);
      setOutletId(accountToEdit.outletId);
    } else {
      setName('');
      setEmail('');
      setPhone('');
      setOutletId(outlets[0]?.id || '');
    }
    setErrors({});
  }, [isOpen, accountToEdit, outlets]);

  const outletOptions = outlets.map((o) => ({
    value: o.id,
    label: o.name,
  }));

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) {
      nextErrors.name = 'Nama lengkap wajib diisi.';
    }
    if (!email.trim() || !isValidEmail(email.trim())) {
      nextErrors.email = 'Masukkan alamat email yang valid.';
    }
    if (!phone.trim() || !isValidPhone(phone.trim())) {
      nextErrors.phone = 'Masukkan nomor HP yang valid (10–15 digit).';
    }
    if (!outletId) {
      nextErrors.outletId = 'Penempatan outlet wajib dipilih.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const selectedOutlet = outlets.find((o) => o.id === outletId);
    const saved = onSave({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      outletId,
      outletName: selectedOutlet?.name || accountToEdit?.outletName || '-',
      role: 'Admin',
    });

    if (saved !== false) {
      onClose();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="lg"
      icon={<User className="w-4 h-4" />}
      title={isEditing ? 'Edit Akun Admin' : 'Tambah Akun Admin'}
      subtitle={
        isEditing
          ? 'Perbarui data kontak dan penempatan outlet Admin.'
          : 'Buat data akun Admin baru untuk operasional outlet.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="account-name"
            className="text-xs font-semibold text-slate-700 block mb-1.5"
          >
            Nama Lengkap <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="account-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
              }}
              placeholder="Contoh: Rina Kartika"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] font-medium text-[#1C1635]"
            />
          </div>
          {errors.name && <p className="text-[11px] text-rose-600 mt-1">{errors.name}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="account-email"
              className="text-xs font-semibold text-slate-700 block mb-1.5"
            >
              Email <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="account-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                }}
                placeholder="admin.outlet@kiyaku.id"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] font-medium text-[#1C1635]"
              />
            </div>
            {errors.email && <p className="text-[11px] text-rose-600 mt-1">{errors.email}</p>}
          </div>

          <div>
            <label
              htmlFor="account-phone"
              className="text-xs font-semibold text-slate-700 block mb-1.5"
            >
              Nomor HP <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="account-phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }));
                }}
                placeholder="0812-xxxx-xxxx"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] font-medium text-[#1C1635]"
              />
            </div>
            {errors.phone && <p className="text-[11px] text-rose-600 mt-1">{errors.phone}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1.5">
              Penempatan Outlet <span className="text-rose-500">*</span>
            </label>
            <CustomDropdown
              value={outletId}
              onChange={(val) => {
                setOutletId(val);
                if (errors.outletId) setErrors((prev) => ({ ...prev, outletId: '' }));
              }}
              options={outletOptions}
              placeholder="Pilih outlet"
              icon={<Store className="w-3.5 h-3.5 text-[#6C47FF]" />}
              className="w-full"
            />
            {errors.outletId && (
              <p className="text-[11px] text-rose-600 mt-1">{errors.outletId}</p>
            )}
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1.5">
              Role Akun
            </label>
            <div className="flex items-center px-3.5 py-2.5 rounded-xl bg-[#ECEAF8]/55 border border-[#6C47FF]/20 text-xs sm:text-sm font-semibold text-[#1C1635]">
              <span className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#6C47FF]" />
                <span>Admin</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Role ditetapkan sebagai Admin outlet.
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
          <PrimaryButton type="button" variant="outline" onClick={onClose}>
            Batal
          </PrimaryButton>
          <PrimaryButton type="submit" variant="primary">
            {isEditing ? 'Simpan Perubahan' : 'Simpan Akun Admin'}
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
};
