import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  User,
  Store,
  Camera,
  Eye,
  EyeOff,
  LogOut,
} from 'lucide-react';
import { OutletOption } from '../../data/mockData';
import { useProfileStore } from '../../hooks/useProfileStore';
import { useOutletStore } from '../../hooks/useOutletStore';
import { useAuthStore } from '../../hooks/useAuthStore';
import { getInitials } from '../../data/profileStore';
import { compressImageFile } from '../../utils/imageCompressor';
import { LogoutConfirmModal } from './LogoutConfirmModal';
import { PasswordRecoveryFlow } from '../auth/PasswordRecoveryFlow';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { ToastType } from '../common/Toast';
import { useToast } from '../../contexts/ToastContext';

export interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedOutlet?: OutletOption;
  onShowToast?: (msg: string, type?: ToastType) => void;
}

type TabType = 'profil' | 'keamanan' | 'preferensi';

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  selectedOutlet,
  onShowToast,
}) => {
  const navigate = useNavigate();
  const { profile, updateProfile } = useProfileStore();
  const { activeOutletName } = useOutletStore();
  const { logout } = useAuthStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<TabType>('profil');
  const [isRecoveringPassword, setIsRecoveringPassword] = useState(false);

  // Form State
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [city, setCity] = useState(profile.city);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl || '');
  const [compactMode, setCompactMode] = useState(profile.compactMode || false);

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);

  // Logout Confirmation State
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Errors & Loading
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isUploading, setIsUploading] = useState(false);
  const [isSaveConfirmOpen, setIsSaveConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const { showToast: contextShowToast } = useToast();
  const notify = onShowToast ?? contextShowToast;

  // Synchronize initial state when modal opens
  useEffect(() => {
    if (isOpen) {
      setIsSaveConfirmOpen(false);
      setIsSubmitting(false);
      submitLockRef.current = false;
      setName(profile.name);
      setEmail(profile.email);
      setPhone(profile.phone);
      setCity(profile.city);
      setAvatarUrl(profile.avatarUrl || '');
      setCompactMode(profile.compactMode || false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setErrors({});
      setActiveTab('profil');
      setShowLogoutConfirm(false);
      setIsRecoveringPassword(false);
    }
  }, [isOpen, profile]);

  if (!isOpen) return null;

  // Handle Image Upload
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      const res = await compressImageFile(file, 256, 256, 0.85);
      setAvatarUrl(res.dataUrl);
      setErrors((prev) => ({ ...prev, photo: '' }));
    } catch (err: any) {
      setErrors((prev) => ({ ...prev, photo: err.message || 'Gagal mengunggah foto.' }));
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemovePhoto = () => {
    setAvatarUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Validation
  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};

    if (!name.trim()) {
      errs.name = 'Nama lengkap pengguna wajib diisi';
    }

    if (!email.trim()) {
      errs.email = 'Alamat email wajib diisi';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errs.email = 'Format alamat email tidak valid';
    }

    if (activeTab === 'keamanan' && (newPassword || confirmPassword || currentPassword)) {
      if (!currentPassword) {
        errs.currentPassword = 'Kata sandi saat ini wajib diisi';
      }
      if (!newPassword) {
        errs.newPassword = 'Kata sandi baru wajib diisi';
      } else if (newPassword.length < 6) {
        errs.newPassword = 'Kata sandi minimal 6 karakter';
      }
      if (newPassword && confirmPassword && newPassword !== confirmPassword) {
        errs.confirmPassword = 'Konfirmasi kata sandi tidak cocok';
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const hasChanges = () => {
    return (
      name.trim() !== (profile.name || '').trim() ||
      email.trim() !== (profile.email || '').trim() ||
      phone.trim() !== (profile.phone || '').trim() ||
      city.trim() !== (profile.city || '').trim() ||
      (avatarUrl || '') !== (profile.avatarUrl || '') ||
      compactMode !== (profile.compactMode || false) ||
      Boolean(newPassword)
    );
  };

  // Save Changes
  const handleSave = () => {
    if (submitLockRef.current) return;
    if (!validateForm()) {
      notify('Periksa kembali isian profil yang belum valid.', 'error');
      return;
    }
    if (!hasChanges()) {
      notify('Tidak ada perubahan data profil.', 'info');
      return;
    }
    setIsSaveConfirmOpen(true);
  };

  const executeSave = () => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      updateProfile({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        city: city.trim(),
        avatarUrl: avatarUrl || '',
        initials: getInitials(name.trim()),
        compactMode,
      });

      const msg =
        activeTab === 'keamanan' && newPassword
          ? 'Profil dan kata sandi berhasil diperbarui.'
          : 'Perubahan profil berhasil disimpan.';

      setIsSaveConfirmOpen(false);
      notify(msg, 'success');
      onClose();
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Gagal menyimpan perubahan profil.';
      notify(errMsg, 'error');
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleConfirmLogout = () => {
    setShowLogoutConfirm(false);
    logout();
    onClose();
    navigate('/login', { replace: true });
  };

  const currentInitials = getInitials(name || profile.name);

  return (
    <>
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
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center shrink-0">
                <User className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-[#1C1635] leading-snug tracking-tight truncate">
                  Profil Saya
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-[#1C1635] transition-colors cursor-pointer shrink-0"
              aria-label="Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">

          {/* Tab Selection (hidden during forgot-password flow) */}
          {!isRecoveringPassword && (
            <div className="flex items-center gap-1.5 p-1 bg-slate-100/80 rounded-2xl mb-5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('profil')}
                className={`flex-1 py-1.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'profil'
                    ? 'bg-white text-[#6C47FF] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Informasi Profil
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('keamanan')}
                className={`flex-1 py-1.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'keamanan'
                    ? 'bg-white text-[#6C47FF] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Kata Sandi
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('preferensi')}
                className={`flex-1 py-1.5 rounded-xl transition-all cursor-pointer ${
                  activeTab === 'preferensi'
                    ? 'bg-white text-[#6C47FF] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Preferensi
              </button>
            </div>
          )}

          {/* TAB 1: INFORMASI PROFIL */}
          {!isRecoveringPassword && activeTab === 'profil' && (
            <div className="space-y-4">
              {/* Avatar / Photo Upload Row */}
              <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-[#ECEAF8]/40 border border-[#DECDF6]/60">
                <div className="relative">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={name}
                      className="w-16 h-16 rounded-full object-cover ring-2 ring-white shadow-md"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center text-xl font-bold ring-2 ring-white shadow-md">
                      {currentInitials}
                    </div>
                  )}
                  {isUploading && (
                    <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center text-white text-[10px]">
                      ...
                    </div>
                  )}
                </div>

                <div className="flex-1">
                  <span className="text-xs font-bold text-[#1C1635] block mb-2">
                    Foto Profil
                  </span>

                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoSelect}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-2.5 py-1 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-[11px] font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                    >
                      <Camera className="w-3 h-3" />
                      <span>Upload Foto</span>
                    </button>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className="px-2.5 py-1 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-medium transition-colors cursor-pointer"
                      >
                        Pakai Inisial
                      </button>
                    )}
                  </div>
                  {errors.photo && (
                    <p className="text-[11px] text-rose-500 mt-1">{errors.photo}</p>
                  )}
                </div>
              </div>

              {/* Input Nama Lengkap */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Nama Pengguna <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Siti Rahmawati"
                  className={`w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 border ${
                    errors.name
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-200 focus:ring-[#6C47FF]/20'
                  } focus:outline-none focus:ring-2 font-medium text-[#1C1635]`}
                />
                {errors.name && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.name}</p>
                )}
              </div>

              {/* Input Email */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Alamat Email Bisnis <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jajanankiyaku@gmail.com"
                  className={`w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 border ${
                    errors.email
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-slate-200 focus:ring-[#6C47FF]/20'
                  } focus:outline-none focus:ring-2 font-medium text-[#1C1635]`}
                />
                {errors.email && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.email}</p>
                )}
              </div>

              {/* Two-Column: Phone & City */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Nomor Kontak
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+62 812-9876-5432"
                    className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 font-medium text-[#1C1635]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Wilayah Operasional
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Garut"
                    className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 font-medium text-[#1C1635]"
                  />
                </div>
              </div>

              {/* Info Outlet Aktif (Khusus Mobile) */}
              <div className="flex md:hidden p-3 rounded-xl bg-slate-50 border border-slate-100 items-center justify-between text-xs">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-slate-400" />
                  <span>Outlet Aktif Saat Ini:</span>
                </span>
                <span className="font-semibold text-[#6C47FF] truncate max-w-[180px]">
                  {selectedOutlet?.name || activeOutletName}
                </span>
              </div>
            </div>
          )}

          {/* TAB 2: GANTI KATA SANDI */}
          {!isRecoveringPassword && activeTab === 'keamanan' && (
            <div className="space-y-4">
              {/* Kata Sandi Saat Ini + Lupa kata sandi? */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Kata Sandi Saat Ini
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsRecoveringPassword(true)}
                    className="text-[11px] font-semibold text-[#6C47FF] hover:text-[#5835E5] hover:underline cursor-pointer"
                  >
                    Lupa kata sandi?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showCurrentPass ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Masukkan kata sandi lama"
                    className={`w-full pl-3.5 pr-9 py-2 rounded-xl text-xs bg-slate-50 border ${
                      errors.currentPassword ? 'border-rose-400' : 'border-slate-200'
                    } focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 font-medium text-[#1C1635]`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPass(!showCurrentPass)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showCurrentPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  >
                    {showCurrentPass ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                {errors.currentPassword && (
                  <p className="text-[11px] text-rose-500 mt-1">
                    {errors.currentPassword}
                  </p>
                )}
              </div>

              {/* Kata Sandi Baru */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Kata Sandi Baru (Min. 6 Karakter)
                </label>
                <div className="relative">
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Masukkan kata sandi baru"
                    className={`w-full pl-3.5 pr-9 py-2 rounded-xl text-xs bg-slate-50 border ${
                      errors.newPassword ? 'border-rose-400' : 'border-slate-200'
                    } focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 font-medium text-[#1C1635]`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass(!showNewPass)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showNewPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  >
                    {showNewPass ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                {errors.newPassword && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.newPassword}</p>
                )}
              </div>

              {/* Konfirmasi Kata Sandi Baru */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Konfirmasi Kata Sandi Baru
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className={`w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 border ${
                    errors.confirmPassword ? 'border-rose-400' : 'border-slate-200'
                  } focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 font-medium text-[#1C1635]`}
                />
                {errors.confirmPassword && (
                  <p className="text-[11px] text-rose-500 mt-1">
                    {errors.confirmPassword}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ALUR LUPA KATA SANDI (SHARED FLOW) */}
          {isRecoveringPassword && (
            <PasswordRecoveryFlow
              initialEmail={email.trim() || profile.email}
              initialPhone={phone.trim() || profile.phone}
              backLabel="Kembali"
              doneLabel="Kembali ke Profil"
              successDescription="Kata sandi baru Anda siap digunakan."
              onBack={() => setIsRecoveringPassword(false)}
              onDone={() => {
                setIsRecoveringPassword(false);
                setActiveTab('profil');
              }}
            />
          )}

          {/* TAB 3: PREFERENSI TAMPILAN */}
          {!isRecoveringPassword && activeTab === 'preferensi' && (
            <div className="space-y-4 text-xs">
              {/* Toggle Compact Mode */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div>
                  <span className="font-bold text-[#1C1635] block">
                    Mode Tampilan Ringkas (Compact)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Mengurangi padding kartu dan baris tabel agar memuat lebih banyak baris.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCompactMode(!compactMode)}
                  className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
                    compactMode ? 'bg-[#6C47FF]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                      compactMode ? 'left-6' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              {/* Format Mata Uang */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div>
                  <span className="font-bold text-[#1C1635] block">Format Mata Uang</span>
                  <span className="text-[11px] text-slate-500">
                    Standar Rupiah Indonesia (Rp)
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold text-[11px]">
                  IDR (Rp)
                </span>
              </div>

              {/* Penyimpanan Lokal */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="font-bold text-[#1C1635] block mb-1">
                  Status Sinkronisasi Data
                </span>
                <p className="text-[11px] text-slate-500">
                  Profil tersimpan secara persisten pada browser lokal (localStorage).
                </p>
              </div>
            </div>
          )}

          </div>

          {/* Footer Actions */}
          {!isRecoveringPassword && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3.5 sm:px-6 sm:py-4 bg-slate-50/70 border-t border-slate-100 shrink-0">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(true)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-rose-200/80 bg-white text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>

              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isSubmitting || isUploading}
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-[0.98] disabled:opacity-50"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <LogoutConfirmModal
        isOpen={showLogoutConfirm}
        onCancel={() => setShowLogoutConfirm(false)}
        onConfirm={handleConfirmLogout}
      />

      <ConfirmDialog
        isOpen={isSaveConfirmOpen}
        onCancel={() => {
          if (!isSubmitting) setIsSaveConfirmOpen(false);
        }}
        onConfirm={executeSave}
        title="Simpan perubahan profil?"
        message="Perubahan informasi akun akan segera diterapkan."
        itemName={name.trim() || profile.name}
        confirmLabel="Ya, simpan"
        cancelLabel="Tidak, kembali"
        variant="primary"
        isLoading={isSubmitting}
        zIndexClass="z-[80]"
      />
    </>
  );
};
