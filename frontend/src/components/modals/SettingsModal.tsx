import React, { useState, useEffect, useRef } from 'react';
import { X, Settings, Printer, Smartphone } from 'lucide-react';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { ToastType } from '../common/Toast';
import { useToast } from '../../contexts/ToastContext';

const SETTINGS_STORAGE_KEY = 'kiyaku_settings_v1';

export interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShowToast?: (msg: string, type?: ToastType) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onShowToast,
}) => {
  const [autoPrint, setAutoPrint] = useState(true);
  const [soundAlert, setSoundAlert] = useState(true);
  const [initialAutoPrint, setInitialAutoPrint] = useState(true);
  const [initialSoundAlert, setInitialSoundAlert] = useState(true);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const { showToast: contextShowToast } = useToast();
  const notify = onShowToast ?? contextShowToast;

  useEffect(() => {
    if (!isOpen) return;
    setIsConfirmOpen(false);
    setIsSubmitting(false);
    submitLockRef.current = false;
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.autoPrint === 'boolean') {
          setAutoPrint(parsed.autoPrint);
          setInitialAutoPrint(parsed.autoPrint);
        }
        if (typeof parsed.soundAlert === 'boolean') {
          setSoundAlert(parsed.soundAlert);
          setInitialSoundAlert(parsed.soundAlert);
        }
      }
    } catch {
      // ignore localStorage error
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    if (submitLockRef.current) return;
    if (autoPrint === initialAutoPrint && soundAlert === initialSoundAlert) {
      notify('Tidak ada perubahan pengaturan.', 'info');
      return;
    }
    setIsConfirmOpen(true);
  };

  const executeSave = () => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify({ autoPrint, soundAlert })
      );
      setIsConfirmOpen(false);
      notify('Pengaturan berhasil disimpan.', 'success');
      onClose();
    } catch {
      setIsConfirmOpen(false);
      notify('Gagal menyimpan pengaturan ke penyimpanan lokal.', 'error');
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md bg-white rounded-[24px] sm:rounded-[28px] border border-slate-100 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden text-[#1C1635]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4" />
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#1C1635] leading-snug tracking-tight truncate">
              Pengaturan
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-[#1C1635] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toggle options */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-3 text-xs">
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
            <div className="flex items-start gap-2.5">
              <Printer className="w-4 h-4 text-slate-500 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-800 block">Cetak Nota Otomatis</span>
                <span className="text-[11px] text-slate-400">
                  Buka dialog cetak setelah transaksi selesai.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAutoPrint(!autoPrint)}
              className={`w-10 h-6 rounded-full transition-colors relative cursor-pointer ${
                autoPrint ? 'bg-[#6C47FF]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                  autoPrint ? 'left-5' : 'left-1'
                }`}
              />
            </button>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
            <div className="flex items-start gap-2.5">
              <Smartphone className="w-4 h-4 text-slate-500 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-800 block">Notifikasi Suara Pesanan</span>
                <span className="text-[11px] text-slate-400">
                  Bunyi notifikasi saat pesanan online masuk.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSoundAlert(!soundAlert)}
              className={`w-10 h-6 rounded-full transition-colors relative cursor-pointer ${
                soundAlert ? 'bg-[#6C47FF]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                  soundAlert ? 'left-5' : 'left-1'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex items-center justify-end gap-2.5 px-4 py-3.5 sm:px-6 sm:py-4 bg-slate-50/70 border-t border-slate-100 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSubmitting}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-bold cursor-pointer disabled:opacity-50 transition-colors shadow-xs"
          >
            {isSubmitting ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </div>
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onCancel={() => {
          if (!isSubmitting) setIsConfirmOpen(false);
        }}
        onConfirm={executeSave}
        title="Simpan perubahan pengaturan?"
        message="Preferensi aplikasi akan diperbarui dan diterapkan untuk sesi berikutnya."
        confirmLabel="Ya, simpan"
        cancelLabel="Tidak, kembali"
        variant="primary"
        isLoading={isSubmitting}
        zIndexClass="z-[80]"
      />
    </div>
  );
};

