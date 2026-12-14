import React, { useEffect, useState } from 'react';
import { Lock, Mail, Shield, Store, User } from 'lucide-react';
import { Modal } from '../common/Modal';
import { PrimaryButton } from '../common/PrimaryButton';
import { CustomDropdown } from '../common/CustomDropdown';
import { UserRole } from '../../services/api';

export type AdminAccountStatus = 'Active' | 'Pending' | 'Inactive';

export interface AdminAccountItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole | 'Admin';
  roleName?: string;
  isOutletAdmin?: boolean;
  outletId: string;
  outletName: string;
  status: AdminAccountStatus;
  lastLoginAt: string | null;
}

export interface AccountFormPayload {
  name: string;
  email: string;
  password?: string;
  roleCode: UserRole;
  isOutletAdmin: boolean;
  outletId: string;
  outletName: string;
}

export interface AccountFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  accountToEdit?: AdminAccountItem | null;
  outlets: Array<{ id: string; name: string }>;
  onSave: (payload: AccountFormPayload) => Promise<boolean> | boolean | void;
}

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'KASIR', label: 'Kasir / Admin Outlet (KASIR)' },
  { value: 'ADMIN_PUSAT', label: 'Admin Pusat (ADMIN_PUSAT)' },
];

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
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
  const [password, setPassword] = useState('');
  const [roleCode, setRoleCode] = useState<UserRole>('KASIR');
  const [isOutletAdmin, setIsOutletAdmin] = useState(true);
  const [outletId, setOutletId] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (accountToEdit) {
      setName(accountToEdit.name);
      setEmail(accountToEdit.email);
      setPassword('');
      setRoleCode(accountToEdit.role === 'ADMIN_PUSAT' ? 'ADMIN_PUSAT' : 'KASIR');
      setIsOutletAdmin(Boolean(accountToEdit.isOutletAdmin));
      setOutletId(accountToEdit.outletId || outlets[0]?.id || '');
    } else {
      setName('');
      setEmail('');
      setPassword('');
      setRoleCode('KASIR');
      setIsOutletAdmin(true);
      setOutletId(outlets[0]?.id || '');
    }
    setErrors({});
  }, [isOpen, accountToEdit, outlets]);

  const outletOptions = outlets.map((o) => ({
    value: o.id,
    label: o.name,
  }));

  const isKasirRole = roleCode === 'KASIR';

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!isEditing) {
      if (!name.trim() || name.trim().length < 2) {
        nextErrors.name = 'Nama lengkap minimal 2 karakter.';
      }
      if (!email.trim() || !isValidEmail(email.trim())) {
        nextErrors.email = 'Masukkan alamat email yang valid.';
      }
      if (password.length < 8) {
        nextErrors.password = 'Kata sandi awal minimal 8 karakter.';
      }
    }
    if (isKasirRole && !outletId) {
      nextErrors.outletId = 'Penempatan outlet wajib dipilih untuk KASIR.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const selectedOutlet = outlets.find((o) => o.id === outletId);
    setIsSaving(true);
    try {
      const saved = await onSave({
        name: name.trim(),
        email: email.trim(),
        ...(password ? { password } : {}),
        roleCode,
        isOutletAdmin: isKasirRole ? isOutletAdmin : false,
        outletId: isKasirRole ? outletId : '',
        outletName: isKasirRole ? selectedOutlet?.name || accountToEdit?.outletName || '-' : 'Semua Outlet (Pusat)',
      });

      if (saved !== false) {
        onClose();
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="lg"
      icon={<User className="w-4 h-4" />}
      title={isEditing ? 'Kelola Penempatan Outlet Akun' : 'Tambah Akun Pengguna'}
      subtitle={
        isEditing
          ? 'Perbarui penempatan outlet dan hak Admin Outlet (profil dasar & password tidak dapat diedit dari halaman ini).'
          : 'Buat akun baru untuk Admin Pusat atau Kasir / Admin Outlet.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="account-name"
            className="text-xs font-semibold text-slate-700 block mb-1.5"
          >
            Nama Lengkap {!isEditing && <span className="text-rose-500">*</span>}
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="account-name"
              type="text"
              disabled={isEditing}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
              }}
              placeholder="Contoh: Rina Kartika"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 border border-slate-200 disabled:opacity-60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] font-medium text-[#1C1635]"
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
              Email {!isEditing && <span className="text-rose-500">*</span>}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="account-email"
                type="email"
                disabled={isEditing}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                }}
                placeholder="admin.outlet@kiyaku.id"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 border border-slate-200 disabled:opacity-60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] font-medium text-[#1C1635]"
              />
            </div>
            {errors.email && <p className="text-[11px] text-rose-600 mt-1">{errors.email}</p>}
          </div>

          {!isEditing && (
            <div>
              <label
                htmlFor="account-password"
                className="text-xs font-semibold text-slate-700 block mb-1.5"
              >
                Password Awal <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="account-password"
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
                  }}
                  placeholder="Minimal 8 karakter"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] font-medium text-[#1C1635]"
                />
              </div>
              {errors.password && <p className="text-[11px] text-rose-600 mt-1">{errors.password}</p>}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1.5">
              Role Akun {!isEditing && <span className="text-rose-500">*</span>}
            </label>
            {isEditing ? (
              <div className="flex items-center px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-xs sm:text-sm font-semibold text-slate-600">
                <Shield className="w-4 h-4 mr-2 text-[#6C47FF]" />
                <span>{roleCode}</span>
              </div>
            ) : (
              <CustomDropdown
                value={roleCode}
                onChange={(val) => setRoleCode(val as UserRole)}
                options={ROLE_OPTIONS}
                placeholder="Pilih role"
                icon={<Shield className="w-3.5 h-3.5 text-[#6C47FF]" />}
                className="w-full"
              />
            )}
          </div>

          {isKasirRole && (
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
          )}
        </div>

        {isKasirRole && (
          <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isOutletAdmin}
              onChange={(e) => setIsOutletAdmin(e.target.checked)}
              className="rounded border-slate-300 text-[#6C47FF] focus:ring-[#6C47FF]"
            />
            <span className="text-xs font-medium text-slate-700">
              Tetapkan sebagai <strong>Admin Outlet</strong> (maksimal 1 Admin Outlet aktif per outlet)
            </span>
          </label>
        )}

        <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
          <PrimaryButton type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            Batal
          </PrimaryButton>
          <PrimaryButton type="submit" variant="primary" disabled={isSaving}>
            {isSaving ? 'Menyimpan...' : isEditing ? 'Simpan Penempatan' : 'Simpan Akun'}
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
};
