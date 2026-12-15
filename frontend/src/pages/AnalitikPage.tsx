import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';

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
  const iframeSrc = useMemo(() => {
    if (!urlValidation.safeUrl) return null;
    if (reloadKey === 0) return urlValidation.safeUrl;
    const url = new URL(urlValidation.safeUrl);
    url.searchParams.set('_reload', String(reloadKey));
    return url.toString();
  }, [urlValidation.safeUrl, reloadKey]);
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

  return (
    <div className="space-y-4 sm:space-y-5 pb-12 font-['Plus_Jakarta_Sans']">
      {/* Header */}
      <section className="bg-white rounded-[24px] border border-[#DECDF6]/80 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#1C1635] tracking-tight">
            Analitik
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Analisis performa usaha Jajanan Kiyaku.
          </p>
        </div>

        {urlValidation.isValid && urlValidation.safeUrl && (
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

      {/* Area Dashboard */}
      {!urlValidation.isConfigured && (
        <section className="bg-white rounded-[24px] border border-[#DECDF6]/80 px-5 py-16 sm:py-24 shadow-xs flex flex-col items-center justify-center text-center">
          <p className="text-sm sm:text-base font-bold text-[#1C1635]">
            Dashboard Analitik belum dikonfigurasi.
          </p>
          <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-md">
            Atur URL dashboard Analitik pada konfigurasi aplikasi untuk menampilkan visualisasi.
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
        <section className="relative bg-white rounded-[24px] border border-[#DECDF6]/80 shadow-xs overflow-hidden">
          {status.kind === 'http_error' || status.kind === 'failed' ? (
            <div className="px-5 py-16 flex flex-col items-center justify-center text-center gap-3">
              <p className="text-sm sm:text-base font-bold text-[#1C1635]">
                {status.kind === 'http_error'
                  ? `Endpoint Analitik merespons HTTP ${status.statusCode}.`
                  : 'Dashboard Analitik gagal terhubung.'}
              </p>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md">
                Pastikan layanan dashboard Analitik sedang aktif dan URL pada konfigurasi sudah sesuai.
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
            <div className="relative w-full">
              {status.kind === 'connecting' && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#F5F3FF]/70 backdrop-blur-[1px]">
                  <RefreshCw className="w-5 h-5 text-[#6C47FF] animate-spin" />
                  <p className="text-xs font-semibold text-[#1C1635]">
                    Memuat Dashboard Analitik...
                  </p>
                </div>
              )}
              <iframe
                key={reloadKey}
                src={iframeSrc ?? urlValidation.safeUrl}
                title="Analitik Jajanan Kiyaku"
                className="w-full h-[76vh] min-h-[540px] lg:min-h-[720px] border-0 block bg-white"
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
            </div>
          )}
        </section>
      )}
    </div>
  );
};
