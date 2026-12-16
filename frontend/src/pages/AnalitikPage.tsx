import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { ApiError, analyticsSessionApi } from '../services/api';

type IntegrationStatus =
  | { kind: 'waiting' }
  | { kind: 'connecting' }
  | { kind: 'session_ready' }
  | { kind: 'connected' }
  | { kind: 'unauthorized'; message: string }
  | { kind: 'expired'; message: string }
  | { kind: 'http_error'; statusCode: number }
  | { kind: 'failed'; message?: string };

interface ValidatedUrlResult {
  isConfigured: boolean;
  isValid: boolean;
  safeUrl: string | null;
  errorMessage: string | null;
}

export function validateAnalyticsDashboardUrl(rawUrl: string | undefined): ValidatedUrlResult {
  const trimmed = (rawUrl || '').trim() || '/analytics/';

  if (trimmed.startsWith('/analytics')) {
    return {
      isConfigured: true,
      isValid: true,
      safeUrl: trimmed,
      errorMessage: null,
    };
  }

  try {
    const parsed = new URL(trimmed);
    const isHttps = parsed.protocol === 'https:';
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');

    if (!isHttps && !isLocalHttp) {
      return {
        isConfigured: true,
        isValid: false,
        safeUrl: null,
        errorMessage:
          'URL gateway Analitik harus menggunakan path /analytics, HTTPS, atau HTTP localhost/127.0.0.1.',
      };
    }

    return {
      isConfigured: true,
      isValid: true,
      safeUrl: parsed.toString(),
      errorMessage: null,
    };
  } catch {
    return {
      isConfigured: true,
      isValid: false,
      safeUrl: null,
      errorMessage: 'Format URL gateway Analitik tidak valid.',
    };
  }
}

export const AnalitikPage: React.FC = () => {
  const rawGatewayUrl =
    (import.meta.env?.VITE_ANALYTICS_GATEWAY_URL as string | undefined) ||
    (import.meta.env?.VITE_ANALYTICS_DASHBOARD_URL as string | undefined);

  const urlValidation = useMemo(
    () => validateAnalyticsDashboardUrl(rawGatewayUrl),
    [rawGatewayUrl]
  );

  const [reloadKey, setReloadKey] = useState(0);
  const [sessionReady, setSessionReady] = useState(false);
  const [status, setStatus] = useState<IntegrationStatus>(() =>
    urlValidation.isValid ? { kind: 'connecting' } : { kind: 'failed', message: urlValidation.errorMessage ?? undefined }
  );

  useEffect(() => {
    if (!urlValidation.isValid || !urlValidation.safeUrl) {
      setSessionReady(false);
      setStatus({ kind: 'failed', message: urlValidation.errorMessage ?? undefined });
      return;
    }

    let cancelled = false;
    setSessionReady(false);
    setStatus({ kind: 'connecting' });

    analyticsSessionApi
      .createSession()
      .then(() => {
        if (cancelled) return;
        setSessionReady(true);
        setStatus({ kind: 'session_ready' });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setSessionReady(false);
        if (err instanceof ApiError) {
          if (err.status === 401) {
            setStatus({ kind: 'expired', message: 'Sesi login telah berakhir. Silakan login ulang atau muat ulang sesi.' });
            return;
          }
          if (err.status === 403) {
            setStatus({ kind: 'unauthorized', message: 'Akses Dashboard Analitik hanya tersedia untuk Admin Pusat.' });
            return;
          }
          setStatus({ kind: 'http_error', statusCode: err.status });
          return;
        }
        setStatus({ kind: 'failed', message: 'Tidak dapat menghubungi Backend Authentication Gateway.' });
      });

    return () => {
      cancelled = true;
    };
  }, [urlValidation.isValid, urlValidation.safeUrl, urlValidation.errorMessage, reloadKey]);

  const iframeSrc = useMemo(() => {
    if (!urlValidation.safeUrl || !sessionReady) return null;
    if (reloadKey === 0) return urlValidation.safeUrl;
    const sep = urlValidation.safeUrl.includes('?') ? '&' : '?';
    return `${urlValidation.safeUrl}${sep}_reload=${reloadKey}`;
  }, [urlValidation.safeUrl, sessionReady, reloadKey]);

  const handleReload = () => {
    if (!urlValidation.isValid) return;
    setReloadKey((prev) => prev + 1);
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-12 font-['Plus_Jakarta_Sans']">
      <section className="bg-white rounded-[24px] border border-[#DECDF6]/80 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#1C1635] tracking-tight">
            Analitik
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Analisis performa usaha Jajanan Kiyaku melalui Backend Authentication Gateway.
          </p>
        </div>

        {urlValidation.isValid && urlValidation.safeUrl && sessionReady && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <a
              href={urlValidation.safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-[#DECDF6] bg-white text-[#1C1635] hover:bg-[#F5F3FF] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#6C47FF]" />
              Buka di Tab Baru
            </a>
            <button
              type="button"
              onClick={handleReload}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#ECEAF8] text-[#6C47FF] hover:bg-[#DFDAF8] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${status.kind === 'connecting' ? 'animate-spin' : ''}`} />
              Muat Ulang
            </button>
          </div>
        )}
      </section>

      {urlValidation.isValid && urlValidation.safeUrl && (
        <section className="relative bg-white rounded-[24px] border border-[#DECDF6]/80 shadow-xs overflow-hidden">
          {status.kind === 'unauthorized' || status.kind === 'expired' || status.kind === 'http_error' || status.kind === 'failed' ? (
            <div className="px-5 py-16 flex flex-col items-center justify-center text-center gap-3">
              <p className="text-sm sm:text-base font-bold text-[#1C1635]">
                {status.kind === 'http_error'
                  ? `Gateway Analitik merespons HTTP ${status.statusCode}.`
                  : status.kind === 'unauthorized'
                    ? 'Akses Ditolak'
                    : status.kind === 'expired'
                      ? 'Sesi Analitik Kedaluwarsa'
                      : 'Dashboard Analitik Gagal Terhubung'}
              </p>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md">
                {'message' in status && status.message
                  ? status.message
                  : 'Pastikan layanan Backend Authentication Gateway dan Streamlit privat sedang aktif.'}
              </p>
              <button
                type="button"
                onClick={handleReload}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#6C47FF] text-white hover:bg-[#5835E5] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Muat Ulang Sesi
              </button>
            </div>
          ) : (
            <div className="relative w-full">
              {(status.kind === 'connecting' || !iframeSrc) && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#F5F3FF]/70 backdrop-blur-[1px]">
                  <RefreshCw className="w-5 h-5 text-[#6C47FF] animate-spin" />
                  <p className="text-xs font-semibold text-[#1C1635]">
                    Memverifikasi Sesi &amp; Memuat Dashboard Analitik...
                  </p>
                </div>
              )}
              {iframeSrc && (
                <iframe
                  key={reloadKey}
                  src={iframeSrc}
                  title="Analitik Jajanan Kiyaku"
                  className="w-full h-[76vh] min-h-[540px] lg:min-h-[720px] border-0 block bg-white"
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  onLoad={() => setStatus({ kind: 'connected' })}
                  onError={() => setStatus({ kind: 'failed', message: 'Gagal memuat iframe dari gateway /analytics.' })}
                />
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
