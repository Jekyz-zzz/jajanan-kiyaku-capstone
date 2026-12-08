import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';

type IntegrationStatus =
  | { kind: 'waiting' }
  | { kind: 'connecting' }
  | { kind: 'connected'; crossOriginLimited?: boolean }
  | { kind: 'http_error'; statusCode: number }
  | { kind: 'failed' };

interface ValidatedUrlResult {
  isConfigured: boolean;
  isValid: boolean;
  safeUrl: string | null;
  errorMessage: string | null;
}

export function validateAnalyticsDashboardUrl(rawUrl: string | undefined): ValidatedUrlResult {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return {
      isConfigured: false,
      isValid: false,
      safeUrl: null,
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
          'URL dashboard Analitik harus menggunakan HTTPS atau HTTP localhost/127.0.0.1.',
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
      errorMessage: 'Format VITE_ANALYTICS_DASHBOARD_URL tidak valid.',
    };
  }
}

export const AnalitikPage: React.FC = () => {
  const rawDashboardUrl = import.meta.env?.VITE_ANALYTICS_DASHBOARD_URL as string | undefined;

  const urlValidation = useMemo(
    () => validateAnalyticsDashboardUrl(rawDashboardUrl),
    [rawDashboardUrl]
  );

  const [reloadKey, setReloadKey] = useState(0);
  const [status, setStatus] = useState<IntegrationStatus>(() => {
    if (!urlValidation.isConfigured) return { kind: 'waiting' };
    if (!urlValidation.isValid) return { kind: 'failed' };
    return { kind: 'connecting' };
  });

  useEffect(() => {
    if (!urlValidation.isConfigured) {
      setStatus({ kind: 'waiting' });
      return;
    }
    if (!urlValidation.isValid || !urlValidation.safeUrl) {
      setStatus({ kind: 'failed' });
      return;
    }

    setStatus({ kind: 'connecting' });
    const controller = new AbortController();

    fetch(urlValidation.safeUrl, {
      method: 'HEAD',
      signal: controller.signal,
    })
      .then((res) => {
        if (res.ok) {
          setStatus({ kind: 'connected' });
        } else if (res.status > 0) {
          setStatus({ kind: 'http_error', statusCode: res.status });
        } else {
          setStatus({ kind: 'failed' });
        }
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        // Cross-origin CORS blocks direct HTTP status inspection from fetch;
        // let the iframe onLoad/onError handlers determine final state honestly.
      });

    return () => controller.abort();
  }, [urlValidation.isConfigured, urlValidation.isValid, urlValidation.safeUrl, reloadKey]);

  const handleReload = () => {
    if (!urlValidation.isValid) return;
    setStatus({ kind: 'connecting' });
    setReloadKey((prev) => prev + 1);
  };

  const renderBadge = () => {
    switch (status.kind) {
      case 'connected':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Terhubung
          </span>
        );
      case 'connecting':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#ECEAF8] text-[#6C47FF] border border-[#DECDF6]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#6C47FF] animate-pulse" />
            Menghubungkan
          </span>
        );
      case 'http_error':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            HTTP {status.statusCode}
          </span>
        );
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Gagal Terhubung
          </span>
        );
      case 'waiting':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Menunggu Integrasi
          </span>
        );
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-12 font-['Plus_Jakarta_Sans']">
      {/* Header */}
      <section className="bg-white rounded-[24px] border border-[#DECDF6]/80 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-[#1C1635] tracking-tight">
              Analitik
            </h1>
            {renderBadge()}
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Analisis performa usaha Jajanan Kiyaku.
          </p>
        </div>

        {urlValidation.isValid && urlValidation.safeUrl && (
          <button
            type="button"
            onClick={handleReload}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#ECEAF8] text-[#6C47FF] hover:bg-[#DFDAF8] transition-colors cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${status.kind === 'connecting' ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
        )}
      </section>

      {/* Area Dashboard */}
      {!urlValidation.isConfigured && (
        <section className="bg-white rounded-[24px] border border-slate-200/80 px-5 py-16 sm:py-24 shadow-xs flex flex-col items-center justify-center text-center">
          <p className="text-sm sm:text-base font-bold text-[#1C1635]">
            Dashboard Analitik sedang menunggu integrasi.
          </p>
          <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-md">
            Visualisasi data akan tersedia setelah dashboard Data Science terhubung.
          </p>
        </section>
      )}

      {urlValidation.isConfigured && !urlValidation.isValid && (
        <section className="bg-white rounded-[24px] border border-rose-200 px-5 py-16 shadow-xs flex flex-col items-center justify-center text-center">
          <p className="text-sm sm:text-base font-bold text-[#1C1635]">
            Gagal Terhubung
          </p>
          <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-md">
            {urlValidation.errorMessage}
          </p>
        </section>
      )}

      {urlValidation.isValid && urlValidation.safeUrl && (
        <section className="bg-white rounded-[24px] border border-[#DECDF6]/80 shadow-xs overflow-hidden">
          {status.kind === 'http_error' || status.kind === 'failed' ? (
            <div className="px-5 py-16 flex flex-col items-center justify-center text-center gap-3">
              <p className="text-sm sm:text-base font-bold text-[#1C1635]">
                {status.kind === 'http_error'
                  ? `Endpoint Analitik merespons HTTP ${status.statusCode}.`
                  : 'Dashboard Analitik gagal terhubung.'}
              </p>
              <button
                type="button"
                onClick={handleReload}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#6C47FF] text-white hover:bg-[#5835E5] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Muat Ulang
              </button>
            </div>
          ) : (
            <iframe
              key={reloadKey}
              src={urlValidation.safeUrl}
              title="Analitik Jajanan Kiyaku"
              className="w-full h-[70vh] min-h-[480px] lg:min-h-[680px] border-0 block"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              onLoad={() =>
                setStatus((prev) =>
                  prev.kind === 'http_error' || prev.kind === 'failed'
                    ? prev
                    : { kind: 'connected' }
                )
              }
              onError={() => setStatus({ kind: 'failed' })}
            />
          )}
        </section>
      )}
    </div>
  );
};
