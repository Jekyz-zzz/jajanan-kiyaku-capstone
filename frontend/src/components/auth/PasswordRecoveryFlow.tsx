import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  Phone,
  RotateCcw,
} from 'lucide-react';

export type RecoveryMethod = 'email' | 'phone';
type RecoveryStep = 'method' | 'otp' | 'reset' | 'success';

export interface PasswordRecoveryFlowProps {
  initialEmail?: string;
  initialPhone?: string;
  initialMethod?: RecoveryMethod;
  backLabel?: string;
  doneLabel?: string;
  successDescription?: string;
  onBack: () => void;
  onDone: () => void;
}

function maskEmail(rawEmail: string): string {
  const trimmed = rawEmail.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return trimmed;
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex);
  if (local.length <= 2) {
    return `${local[0]}***${domain}`;
  }
  const hiddenCount = Math.min(6, Math.max(3, local.length - 2));
  return `${local.slice(0, 2)}${'*'.repeat(hiddenCount)}${domain}`;
}

function maskPhone(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7) return trimmed;
  const prefix = digits.slice(0, 4);
  const suffix = digits.slice(-4);
  return `${hasPlus ? '+' : ''}${prefix}****${suffix}`;
}

export const PasswordRecoveryFlow: React.FC<PasswordRecoveryFlowProps> = ({
  initialEmail = '',
  initialPhone = '',
  initialMethod = 'email',
  backLabel = 'Kembali',
  doneLabel = 'Kembali',
  successDescription = 'Kata sandi baru Anda siap digunakan.',
  onBack,
  onDone,
}) => {
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [step, setStep] = useState<RecoveryStep>('method');
  const [method, setMethod] = useState<RecoveryMethod>(initialMethod);
  const [email, setEmail] = useState(initialEmail);
  const [phone, setPhone] = useState(initialPhone);
  const [methodError, setMethodError] = useState('');

  const [otpDigits, setOtpDigits] = useState<string[]>(Array(6).fill(''));
  const [otpCountdown, setOtpCountdown] = useState(60);
  const [otpFeedback, setOtpFeedback] = useState<string>('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [resetError, setResetError] = useState('');

  useEffect(() => {
    if (step !== 'otp' || otpCountdown <= 0) return;

    const timer = setInterval(() => {
      setOtpCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [step, otpCountdown]);

  const handleSubmitMethod = () => {
    if (method === 'email') {
      const trimmed = email.trim();
      if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        setMethodError('Masukkan alamat email yang valid.');
        return;
      }
    } else {
      const digitsOnly = phone.replace(/\D/g, '');
      if (digitsOnly.length < 10 || digitsOnly.length > 15) {
        setMethodError('Masukkan nomor HP yang valid (10–15 digit).');
        return;
      }
    }

    setMethodError('');
    setOtpDigits(Array(6).fill(''));
    setOtpCountdown(60);
    setOtpFeedback('');
    setStep('otp');
  };

  const handleOtpChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\s/g, '');
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      setOtpFeedback('');
      return;
    }

    if (!/^\d+$/.test(cleaned)) {
      setOtpFeedback('Kode verifikasi hanya boleh berisi angka.');
      return;
    }

    const next = [...otpDigits];
    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, 6 - index).split('');
      chars.forEach((ch, offset) => {
        next[index + offset] = ch;
      });
      setOtpDigits(next);
      const targetIndex = Math.min(5, index + chars.length);
      otpInputRefs.current[targetIndex]?.focus();
      setOtpFeedback('');
      return;
    }

    next[index] = cleaned;
    setOtpDigits(next);
    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
    setOtpFeedback('');
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      const next = [...otpDigits];
      next[index - 1] = '';
      setOtpDigits(next);
      setOtpFeedback('');
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').trim();
    if (!/^\d+$/.test(pasted)) {
      setOtpFeedback('Kode verifikasi harus berupa 6 digit angka.');
      return;
    }
    const chars = pasted.slice(0, 6).split('');
    const next = Array(6)
      .fill('')
      .map((_, i) => chars[i] || '');
    setOtpDigits(next);
    const focusIdx = Math.min(5, chars.length - 1);
    if (focusIdx >= 0) otpInputRefs.current[focusIdx]?.focus();
    setOtpFeedback('');
  };

  const handleResendOtp = () => {
    if (otpCountdown > 0) return;
    setOtpDigits(Array(6).fill(''));
    setOtpCountdown(60);
    setOtpFeedback('Layanan pengiriman kode verifikasi belum tersedia saat ini.');
    otpInputRefs.current[0]?.focus();
  };

  const handleVerifyOtp = () => {
    const joined = otpDigits.join('');
    if (joined.length < 6 || !/^\d{6}$/.test(joined)) {
      setOtpFeedback('Masukkan 6 digit kode verifikasi.');
      return;
    }

    setOtpFeedback(
      'Layanan verifikasi kode belum tersedia saat ini. Silakan hubungi pengelola akun untuk pemulihan akses.'
    );
  };

  const hasMinLength = newPassword.length >= 8;
  const hasLetterAndNumber = /[A-Za-z]/.test(newPassword) && /\d/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;

  const handleSaveNewPassword = () => {
    if (!hasMinLength || !hasLetterAndNumber) {
      setResetError(
        'Kata sandi baru minimal 8 karakter serta mengandung huruf dan angka.'
      );
      return;
    }
    if (!passwordsMatch) {
      setResetError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setResetError('');
    setStep('success');
  };

  const maskedDestination =
    method === 'email' ? maskEmail(email) : maskPhone(phone);

  if (step === 'method') {
    return (
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#1C1635]">
              Lupa Kata Sandi
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
              Pilih metode pengiriman kode verifikasi akun Anda.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-slate-400 shrink-0 pt-1">
            1 dari 3
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setMethod('email');
              setMethodError('');
            }}
            className={`px-3.5 py-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
              method === 'email'
                ? 'border-[#6C47FF] bg-[#ECEAF8]/50 text-[#3C21B7]'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100/80'
            }`}
          >
            <Mail className="w-4 h-4 shrink-0" />
            <span className="text-xs sm:text-sm font-semibold">Email</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMethod('phone');
              setMethodError('');
            }}
            className={`px-3.5 py-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
              method === 'phone'
                ? 'border-[#6C47FF] bg-[#ECEAF8]/50 text-[#3C21B7]'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100/80'
            }`}
          >
            <Phone className="w-4 h-4 shrink-0" />
            <span className="text-xs sm:text-sm font-semibold">Nomor HP</span>
          </button>
        </div>

        {method === 'email' ? (
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-2">
              Alamat Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setMethodError('');
              }}
              placeholder="nama@email.com"
              className={`w-full px-4 py-3 rounded-2xl text-xs sm:text-sm bg-slate-50 border ${
                methodError ? 'border-rose-400' : 'border-slate-200'
              } focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] font-medium text-[#1C1635]`}
            />
          </div>
        ) : (
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-2">
              Nomor HP
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setMethodError('');
              }}
              placeholder="0812xxxxxxxx"
              className={`w-full px-4 py-3 rounded-2xl text-xs sm:text-sm bg-slate-50 border ${
                methodError ? 'border-rose-400' : 'border-slate-200'
              } focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] font-medium text-[#1C1635]`}
            />
          </div>
        )}

        {methodError && (
          <p className="text-xs text-rose-500 font-medium">{methodError}</p>
        )}

        <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2.5 rounded-2xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-50 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{backLabel}</span>
          </button>
          <button
            type="button"
            onClick={handleSubmitMethod}
            className="px-5 py-2.5 rounded-2xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer"
          >
            Lanjutkan
          </button>
        </div>
      </div>
    );
  }

  if (step === 'otp') {
    return (
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#1C1635]">
              Verifikasi Kode
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
              Tujuan verifikasi:{' '}
              <strong className="text-[#1C1635]">{maskedDestination}</strong>
            </p>
          </div>
          <span className="text-[11px] font-semibold text-slate-400 shrink-0 pt-1">
            2 dari 3
          </span>
        </div>

        <div className="px-3.5 py-3 rounded-2xl bg-amber-50/80 border border-amber-200/80 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span className="leading-relaxed">
            Layanan pengiriman kode verifikasi ke{' '}
            {method === 'email' ? 'email' : 'nomor HP'} belum tersedia saat ini.
          </span>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-2.5">
            Kode Verifikasi (6 Digit)
          </label>
          <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
            {otpDigits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  otpInputRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                maxLength={6}
                aria-label={`Digit kode ${index + 1}`}
                value={digit}
                onChange={(e) => handleOtpChange(index, e.target.value)}
                onKeyDown={(e) => handleOtpKeyDown(index, e)}
                onPaste={handleOtpPaste}
                className={`h-12 text-center text-base font-bold rounded-xl bg-slate-50 border tabular-nums ${
                  otpFeedback
                    ? 'border-rose-400 text-rose-600'
                    : 'border-slate-200 text-[#1C1635]'
                } focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF]`}
              />
            ))}
          </div>

          {otpFeedback && (
            <p className="text-xs font-medium text-rose-500 mt-2.5 leading-relaxed">
              {otpFeedback}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between text-xs pt-0.5">
          {otpCountdown > 0 ? (
            <span className="text-slate-400">
              Kirim ulang kode dalam{' '}
              <strong className="tabular-nums">{otpCountdown}</strong> dtk
            </span>
          ) : (
            <button
              type="button"
              onClick={handleResendOtp}
              className="text-[#6C47FF] hover:text-[#5835E5] font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Kirim Ulang Kode</span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              setOtpFeedback('');
              setStep('method');
            }}
            className="px-4 py-2.5 rounded-2xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-50 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </button>
          <button
            type="button"
            onClick={handleVerifyOtp}
            className="px-5 py-2.5 rounded-2xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer"
          >
            Verifikasi
          </button>
        </div>
      </div>
    );
  }

  if (step === 'reset') {
    return (
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#1C1635]">
              Buat Kata Sandi Baru
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Masukkan kata sandi baru untuk akun Anda.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-slate-400 shrink-0 pt-1">
            3 dari 3
          </span>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-2">
            Kata Sandi Baru
          </label>
          <div className="relative">
            <input
              type={showNewPass ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setResetError('');
              }}
              placeholder="Minimal 8 karakter"
              className="w-full pl-4 pr-11 py-3 rounded-2xl text-xs sm:text-sm bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] font-medium text-[#1C1635]"
            />
            <button
              type="button"
              onClick={() => setShowNewPass((prev) => !prev)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label={showNewPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            >
              {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-[11px] sm:text-xs">
          <div
            className={`flex items-center gap-2 ${
              hasMinLength ? 'text-emerald-600 font-semibold' : 'text-slate-500'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Minimal 8 karakter</span>
          </div>
          <div
            className={`flex items-center gap-2 ${
              hasLetterAndNumber ? 'text-emerald-600 font-semibold' : 'text-slate-500'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Kombinasi huruf dan angka</span>
          </div>
          <div
            className={`flex items-center gap-2 ${
              passwordsMatch ? 'text-emerald-600 font-semibold' : 'text-slate-500'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Konfirmasi kata sandi cocok</span>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-2">
            Konfirmasi Kata Sandi
          </label>
          <div className="relative">
            <input
              type={showConfirmPass ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setResetError('');
              }}
              placeholder="Ulangi kata sandi baru"
              className="w-full pl-4 pr-11 py-3 rounded-2xl text-xs sm:text-sm bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] font-medium text-[#1C1635]"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPass((prev) => !prev)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label={showConfirmPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            >
              {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {resetError && <p className="text-xs text-rose-500 font-medium">{resetError}</p>}

        <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setStep('otp')}
            className="px-4 py-2.5 rounded-2xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-50 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </button>
          <button
            type="button"
            onClick={handleSaveNewPassword}
            className="px-5 py-2.5 rounded-2xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer"
          >
            Simpan Kata Sandi
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="py-4 text-center space-y-5">
      <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
        <CheckCircle2 className="w-7 h-7" />
      </div>

      <div className="space-y-1.5">
        <h3 className="text-base sm:text-lg font-bold text-[#1C1635]">
          Kata Sandi Diperbarui
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed max-w-sm mx-auto">
          {successDescription}
        </p>
      </div>

      <div className="pt-2">
        <button
          type="button"
          onClick={onDone}
          className="px-5 py-2.5 rounded-2xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer"
        >
          {doneLabel}
        </button>
      </div>
    </div>
  );
};
