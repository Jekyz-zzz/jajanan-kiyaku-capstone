import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Power, X } from 'lucide-react';

export type ConfirmDialogVariant = 'primary' | 'warning' | 'danger';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  itemName?: string;
  variant?: ConfirmDialogVariant;
  confirmLabel?: string;
  cancelLabel?: string;
  hideConfirmButton?: boolean;
  isLoading?: boolean;
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  zIndexClass?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

const VARIANT_CONFIG: Record<
  ConfirmDialogVariant,
  {
    iconBg: string;
    icon: React.ReactNode;
    confirmBtn: string;
  }
> = {
  primary: {
    iconBg: 'bg-[#ECEAF8] text-[#6C47FF] border-[#6C47FF]/20',
    icon: <CheckCircle2 className="w-5 h-5" />,
    confirmBtn: 'bg-[#6C47FF] hover:bg-[#5835E5] text-white',
  },
  warning: {
    iconBg: 'bg-amber-50 text-amber-600 border-amber-200',
    icon: <Power className="w-5 h-5" />,
    confirmBtn: 'bg-amber-600 hover:bg-amber-700 text-white',
  },
  danger: {
    iconBg: 'bg-rose-50 text-rose-600 border-rose-200',
    icon: <AlertTriangle className="w-5 h-5" />,
    confirmBtn: 'bg-rose-600 hover:bg-rose-700 text-white',
  },
};

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  message,
  itemName,
  variant = 'primary',
  confirmLabel = 'Ya, lanjutkan',
  cancelLabel = 'Batal',
  hideConfirmButton = false,
  isLoading = false,
  secondaryAction,
  zIndexClass = 'z-[80]',
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onCancel]);

  if (!isOpen) return null;

  const cfg = VARIANT_CONFIG[variant];

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-3 sm:p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']`}
      onClick={(e) => {
        e.stopPropagation();
        if (!isLoading) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-white w-full max-w-md rounded-[24px] p-5 sm:p-6 shadow-2xl border border-slate-100 flex flex-col gap-4 text-[#1C1635] max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${cfg.iconBg}`}
          >
            {cfg.icon}
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="text-base font-bold text-[#1C1635] leading-snug">{title}</h3>
            {itemName && (
              <p className="text-xs font-bold text-[#1C1635] mt-1 break-words">
                &ldquo;{itemName}&rdquo;
              </p>
            )}
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">{message}</p>
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            aria-label="Tutup dialog konfirmasi"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 disabled:opacity-50 flex items-center justify-center text-slate-500 hover:text-[#1C1635] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap sm:items-center sm:justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            className="w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>

          {secondaryAction && (
            <button
              type="button"
              disabled={isLoading}
              onClick={secondaryAction.onClick}
              className="w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 disabled:opacity-50 text-xs font-semibold transition-colors cursor-pointer"
            >
              {secondaryAction.label}
            </button>
          )}

          {!hideConfirmButton && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onConfirm}
              className={`w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${cfg.confirmBtn}`}
            >
              {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isLoading ? 'Memproses...' : confirmLabel}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
