import React, { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ShieldAlert } from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';

export type ActivationHttpStatus = 400 | 401 | 403 | 404 | 410 | 500;

interface ActivationErrorContent {
  badge: string;
  title: string;
  description: string;
}

export const ACTIVATION_HTTP_ERRORS: Record<ActivationHttpStatus, ActivationErrorContent> = {
  400: {
    badge: 'HTTP 400 — Bad Request',
    title: 'Permintaan Tidak Valid',
    description: 'Tautan aktivasi tidak valid atau tidak lengkap.',
  },
  401: {
    badge: 'HTTP 401 — Unauthorized',
    title: 'Sesi Tidak Terotorisasi',
    description: 'Token aktivasi tidak memiliki otorisasi yang sah.',
  },
  403: {
    badge: 'HTTP 403 — Forbidden',
    title: 'Akses Ditolak',
    description: 'Anda tidak memiliki izin untuk mengaktifkan akun ini.',
  },
  404: {
    badge: 'HTTP 404 — Not Found',
    title: 'Tautan Tidak Ditemukan',
    description: 'Data aktivasi akun tidak ditemukan.',
  },
  410: {
    badge: 'HTTP 410 — Gone',
    title: 'Tautan Kedaluwarsa',
    description: 'Tautan aktivasi sudah kedaluwarsa atau telah digunakan.',
  },
  500: {
    badge: 'HTTP 500 — Internal Server Error',
    title: 'Gangguan Server',
    description: 'Terjadi kesalahan pada server saat memverifikasi aktivasi akun.',
  },
};

export type ActivationViewState =
  | { kind: 'http_error'; statusCode: ActivationHttpStatus }
  | { kind: 'backend_unavailable'; token: string };

export const ActivateAccountPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') || '').trim();

  // Struktur state siap menerima respons HTTP backend (400/401/403/404/410/500) saat API tersedia.
  const viewState: ActivationViewState = useMemo(() => {
    if (!token) {
      return { kind: 'http_error', statusCode: 400 };
    }
    return { kind: 'backend_unavailable', token };
  }, [token]);

  const errorInfo =
    viewState.kind === 'http_error' ? ACTIVATION_HTTP_ERRORS[viewState.statusCode] : null;

  return (
    <AuthLayout>
      <div className="space-y-5">
        {errorInfo ? (
          <div className="p-4 sm:p-5 rounded-2xl bg-rose-50/70 border border-rose-200/80 space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold tracking-wide">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorInfo.badge}</span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-[#1C1635] tracking-tight">
              {errorInfo.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {errorInfo.description}
            </p>
          </div>
        ) : (
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ECEAF8] text-[#6C47FF] text-[11px] font-bold tracking-wide">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>Verifikasi Backend Diperlukan</span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-[#1C1635] tracking-tight">
              Aktivasi Akun Belum Dapat Diproses
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Layanan verifikasi token aktivasi backend belum tersedia. Token belum dapat
              diverifikasi maupun digunakan untuk mengaktifkan akun.
            </p>
          </div>
        )}

        <div className="pt-1">
          <Link
            to="/login"
            className="w-full py-3 px-4 rounded-2xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs sm:text-sm font-bold shadow-sm transition-all flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Login</span>
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
};
