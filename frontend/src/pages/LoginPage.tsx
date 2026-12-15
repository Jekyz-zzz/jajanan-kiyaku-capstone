import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, User } from 'lucide-react';
import { useAuthStore } from '../hooks/useAuthStore';
import { useProfileStore } from '../hooks/useProfileStore';
import { AuthLayout } from '../components/auth/AuthLayout';

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidPhone(value: string): boolean {
  if (!/^[+\d\s()-]+$/.test(value)) return false;
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { isLoggedIn, loginWithCredentials, sessionExpiredMessage } = useAuthStore();
  const { profile } = useProfileStore();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(sessionExpiredMessage ?? '');

  if (isLoggedIn) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = identifier.trim();

    if (!trimmed || !isValidEmail(trimmed)) {
      setError('Masukkan alamat email yang valid.');
      return;
    }

    if (!password || password.length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }

    setIsSubmitting(true);
    setError('');
    try {
      await loginWithCredentials(trimmed, password);
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Email atau kata sandi tidak valid.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const trimmedIdentifier = identifier.trim();
  const inferredMethod =
    trimmedIdentifier && !trimmedIdentifier.includes('@') && isValidPhone(trimmedIdentifier)
      ? 'phone'
      : 'email';

  const handleGoToForgotPassword = () => {
    setError('');
    navigate('/forgot-password', {
      state: {
        method: inferredMethod,
        email:
          inferredMethod === 'email' && isValidEmail(trimmedIdentifier)
            ? trimmedIdentifier
            : profile.email,
        phone: inferredMethod === 'phone' ? trimmedIdentifier : profile.phone,
      },
    });
  };

  return (
    <AuthLayout>
      <div className="mb-7 space-y-1.5">
        <h1 className="text-xl sm:text-2xl font-bold text-[#1C1635] tracking-tight">
          Selamat Datang Kembali
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label
            htmlFor="login-identifier"
            className="text-xs font-semibold text-slate-700 block mb-2"
          >
            Email atau Nomor HP
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="login-identifier"
              type="text"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (error) setError('');
              }}
              placeholder="Email atau nomor HP"
              className="w-full pl-11 pr-4 py-3 rounded-2xl text-xs sm:text-sm bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] font-medium text-[#1C1635]"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-3 mb-2.5">
            <label
              htmlFor="login-password"
              className="text-xs font-semibold text-slate-700"
            >
              Kata Sandi
            </label>
            <button
              type="button"
              onClick={handleGoToForgotPassword}
              className="text-xs font-semibold text-[#6C47FF] hover:text-[#5835E5] hover:underline cursor-pointer py-0.5"
            >
              Lupa kata sandi?
            </button>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              placeholder="Masukkan kata sandi"
              className="w-full pl-11 pr-11 py-3 rounded-2xl text-xs sm:text-sm bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] font-medium text-[#1C1635]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {error && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200/80 text-rose-600 text-xs font-medium">
            {error}
          </div>
        )}

        <div className="pt-1">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 px-4 rounded-2xl bg-[#6C47FF] hover:bg-[#5835E5] disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer active:scale-[0.99]"
          >
            {isSubmitting ? 'Memproses...' : 'Masuk'}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
};
