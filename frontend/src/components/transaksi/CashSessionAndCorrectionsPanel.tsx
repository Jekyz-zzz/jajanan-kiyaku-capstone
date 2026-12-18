import React, { useCallback, useEffect, useState } from 'react';
import { Check, Clock, Lock, RefreshCw, ShieldAlert, Unlock, X } from 'lucide-react';
import { cashSessionsApi, correctionsApi } from '../../services/api';
import { useAuthStore } from '../../hooks/useAuthStore';
import { useToast } from '../../contexts/ToastContext';

interface CashSessionAndCorrectionsPanelProps {
  outletId?: string;
  onSessionChanged?: () => void;
}

export const CashSessionAndCorrectionsPanel: React.FC<CashSessionAndCorrectionsPanelProps> = ({
  outletId,
  onSessionChanged,
}) => {
  const { user, isAdminPusat, outlets } = useAuthStore();
  const { showToast } = useToast();

  const effectiveOutletId = outletId && outletId !== 'all' ? outletId : outlets[0]?.id || '1';

  const [currentSession, setCurrentSession] = useState<any | null>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(false);
  const [openingCash, setOpeningCash] = useState('100000');
  const [openingQris, setOpeningQris] = useState('0');
  const [actualCash, setActualCash] = useState('');
  const [actualQris, setActualQris] = useState('');
  const [showOpenForm, setShowOpenForm] = useState(false);
  const [showCloseForm, setShowCloseForm] = useState(false);
  const [lastClosedSummary, setLastClosedSummary] = useState<any | null>(null);

  const [pendingCorrections, setPendingCorrections] = useState<any[]>([]);
  const [isProcessingCorr, setIsProcessingCorr] = useState<string | null>(null);

  const loadSessionAndCorrections = useCallback(async () => {
    if (!user) return;
    setIsLoadingSession(true);
    try {
      const sess = await cashSessionsApi.current(effectiveOutletId);
      setCurrentSession(sess);
    } catch {
      setCurrentSession(null);
    } finally {
      setIsLoadingSession(false);
    }

    try {
      const corrRes = await correctionsApi.list({ status: 'PENDING', limit: 10 });
      setPendingCorrections(corrRes.items || []);
    } catch {
      setPendingCorrections([]);
    }
  }, [user, effectiveOutletId]);

  useEffect(() => {
    void loadSessionAndCorrections();
  }, [loadSessionAndCorrections]);

  const handleOpenSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await cashSessionsApi.open({
        outletId: effectiveOutletId,
        openingCash: Number(openingCash || 0).toFixed(2),
        openingQris: Number(openingQris || 0).toFixed(2),
      });
      showToast('Sesi kas berhasil dibuka.', 'success');
      setShowOpenForm(false);
      await loadSessionAndCorrections();
      onSessionChanged?.();
    } catch (err: any) {
      showToast(err?.message || 'Gagal membuka sesi kas.', 'error');
    }
  };

  const handleCloseSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSession?.id) return;
    try {
      const closeResult = await cashSessionsApi.close(String(currentSession.id), {
        actualCash: Number(actualCash || 0).toFixed(2),
        actualQris: Number(actualQris || 0).toFixed(2),
      });
      setLastClosedSummary({
        sessionId: String(currentSession.id),
        ...(closeResult?.reconciliation ?? {}),
        unpaidDraftsCount: closeResult?.warnings?.unpaidDraftsCount ?? 0,
      });
      showToast('Sesi kas berhasil ditutup.', 'success');
      setShowCloseForm(false);
      await loadSessionAndCorrections();
      onSessionChanged?.();
    } catch (err: any) {
      showToast(err?.message || 'Gagal menutup sesi kas.', 'error');
    }
  };

  const handleApproveCorrection = async (id: string) => {
    setIsProcessingCorr(id);
    try {
      await correctionsApi.approve(id, { reviewNotes: 'Disetujui melalui dashboard' });
      showToast('Koreksi disetujui (reversal & replacement dieksekusi).', 'success');
      await loadSessionAndCorrections();
      onSessionChanged?.();
    } catch (err: any) {
      showToast(err?.message || 'Gagal menyetujui koreksi.', 'error');
    } finally {
      setIsProcessingCorr(null);
    }
  };

  const handleRejectCorrection = async (id: string) => {
    setIsProcessingCorr(id);
    try {
      await correctionsApi.reject(id, { reviewNotes: 'Ditolak oleh Admin Pusat' });
      showToast('Permintaan koreksi ditolak.', 'info');
      await loadSessionAndCorrections();
    } catch (err: any) {
      showToast(err?.message || 'Gagal menolak koreksi.', 'error');
    } finally {
      setIsProcessingCorr(null);
    }
  };

  return (
    <div className="space-y-3">
      {/* Cash Session Status Bar */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center ${
              currentSession ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
            }`}
          >
            {currentSession ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
          </div>
          <div>
            <p className="text-xs font-bold text-[#1C1635]">
              {isLoadingSession
                ? 'Memeriksa sesi kas...'
                : currentSession
                ? `Sesi Kas Terbuka (#${currentSession.id})`
                : 'Sesi Kas Belum Dibuka'}
            </p>
            <p className="text-[11px] text-slate-500">
              {currentSession
                ? `Kas Awal: Rp ${Number(currentSession.openingCashExact ?? 0).toLocaleString('id-ID')} • QRIS Awal: Rp ${Number(currentSession.openingQrisExact ?? 0).toLocaleString('id-ID')}`
                : 'Buka sesi kas terlebih dahulu sebelum mencatat transaksi penjualan.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSessionAndCorrections()}
            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            title="Refresh sesi kas"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          {!currentSession ? (
            <button
              type="button"
              onClick={() => setShowOpenForm((prev) => !prev)}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              Buka Sesi Kas
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowCloseForm((prev) => !prev)}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold cursor-pointer"
            >
              Tutup Sesi Kas
            </button>
          )}
        </div>
      </div>

      {showOpenForm && !currentSession && (
        <form
          onSubmit={handleOpenSession}
          className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-3.5 flex flex-wrap items-end gap-3"
        >
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Kas Awal (Rp)</label>
            <input
              type="number"
              min="0"
              value={openingCash}
              onChange={(e) => setOpeningCash(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs w-36"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">QRIS Awal (Rp)</label>
            <input
              type="number"
              min="0"
              value={openingQris}
              onChange={(e) => setOpeningQris(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs w-36"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
          >
            Konfirmasi Buka
          </button>
        </form>
      )}

      {showCloseForm && currentSession && (
        <form
          onSubmit={handleCloseSession}
          className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-end gap-3"
        >
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Kas Aktual (Rp)</label>
            <input
              type="number"
              min="0"
              required
              value={actualCash}
              onChange={(e) => setActualCash(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs w-36"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">QRIS Aktual (Rp)</label>
            <input
              type="number"
              min="0"
              required
              value={actualQris}
              onChange={(e) => setActualQris(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs w-36"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-xl bg-slate-800 text-white text-xs font-semibold cursor-pointer"
          >
            Konfirmasi Tutup
          </button>
        </form>
      )}

      {lastClosedSummary && (() => {
        const fmt = (v: unknown) => `Rp ${Math.abs(Number(v ?? 0)).toLocaleString('id-ID')}`;
        const fmtSigned = (v: unknown) => {
          const n = Number(v ?? 0);
          if (n === 0) return 'Rp0';
          return `${n > 0 ? '+' : '-'}${fmt(n)}`;
        };
        const rows = [
          {
            label: 'Tunai',
            opening: lastClosedSummary.openingCashExact,
            system: lastClosedSummary.systemCashExact,
            actual: lastClosedSummary.actualCashExact,
            diff: lastClosedSummary.cashDiscrepancyExact,
          },
          {
            label: 'QRIS',
            opening: lastClosedSummary.openingQrisExact,
            system: lastClosedSummary.systemQrisExact,
            actual: lastClosedSummary.actualQrisExact,
            diff: lastClosedSummary.qrisDiscrepancyExact,
          },
        ];
        return (
          <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#1C1635]">
                Ringkasan Tutup Kas (Sesi #{lastClosedSummary.sessionId})
              </p>
              <button
                type="button"
                onClick={() => setLastClosedSummary(null)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                title="Tutup ringkasan"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {rows.map((r) => {
                const isZero = Number(r.diff ?? 0) === 0;
                return (
                  <div
                    key={r.label}
                    className={`rounded-xl border px-3 py-2 text-[11px] space-y-0.5 ${
                      isZero ? 'border-emerald-200 bg-emerald-50/60' : 'border-red-200 bg-red-50/60'
                    }`}
                  >
                    <p className="font-semibold text-slate-700">{r.label}</p>
                    <div className="flex justify-between text-slate-600">
                      <span>{r.label === 'Tunai' ? 'Kas Awal' : 'QRIS Awal'}</span>
                      <span>{fmt(r.opening)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Ekspektasi {r.label} (sistem)</span>
                      <span>{fmt(r.system)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>{r.label === 'Tunai' ? 'Kas Aktual' : 'QRIS Aktual'}</span>
                      <span>{fmt(r.actual)}</span>
                    </div>
                    <div
                      className={`flex justify-between font-bold pt-0.5 border-t ${
                        isZero ? 'text-emerald-700 border-emerald-200' : 'text-red-600 border-red-200'
                      }`}
                    >
                      <span>Selisih {r.label}</span>
                      <span>{fmtSigned(r.diff)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            {Number(lastClosedSummary.unpaidDraftsCount) > 0 && (
              <p className="text-[11px] text-amber-700">
                Perhatian: {lastClosedSummary.unpaidDraftsCount} draft/open bill belum dibayar pada sesi ini.
              </p>
            )}
          </div>
        );
      })()}

      {/* Pending Correction Requests (visible when any pending exist) */}
      {pendingCorrections.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
            <ShieldAlert className="w-4 h-4" />
            <span>{pendingCorrections.length} Pengajuan Koreksi Transaksi Menunggu Persetujuan</span>
          </div>
          <div className="space-y-1.5">
            {pendingCorrections.map((reqItem) => (
              <div
                key={reqItem.id}
                className="bg-white rounded-xl border border-amber-100 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-[#1C1635]">
                    {reqItem.originalTransactionNumber || `#${reqItem.originalTransactionId}`}
                  </span>{' '}
                  <span className="text-slate-500">({reqItem.outletName || reqItem.outletCode})</span>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Alasan: {reqItem.reason} • Diajukan oleh {reqItem.requestedByName || reqItem.requestedBy}
                  </p>
                </div>
                {isAdminPusat ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isProcessingCorr === reqItem.id}
                      onClick={() => void handleApproveCorrection(reqItem.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer disabled:opacity-60"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Setujui
                    </button>
                    <button
                      type="button"
                      disabled={isProcessingCorr === reqItem.id}
                      onClick={() => void handleRejectCorrection(reqItem.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer disabled:opacity-60"
                    >
                      <X className="w-3.5 h-3.5" />
                      Tolak
                    </button>
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                    <Clock className="w-3.5 h-3.5" />
                    Menunggu Admin Pusat
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
