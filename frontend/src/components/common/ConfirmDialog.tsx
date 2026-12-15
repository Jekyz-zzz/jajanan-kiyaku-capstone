import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, Loader2, Power } from 'lucide-react';

export type ConfirmDialogVariant = 'primary' | 'warning' | 'danger';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message?: string;
  itemName?: string;
  minimal?: boolean;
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

const UNIFIED_CONFIRM_BTN = 'bg-[#6C47FF] hover:bg-[#5835E5] text-white';
const UNIFIED_CIRCLE_BG = 'bg-[#F5F2FF] text-[#6C47FF] border border-[#6C47FF]/15';

const VARIANT_CONFIG: Record<
  ConfirmDialogVariant,
  {
    circleBg: string;
    icon: React.ReactNode;
    confirmBtn: string;
  }
> = {
  primary: {
    circleBg: UNIFIED_CIRCLE_BG,
    icon: <Check className="w-6 h-6 stroke-[2.5]" />,
    confirmBtn: UNIFIED_CONFIRM_BTN,
  },
  warning: {
    circleBg: UNIFIED_CIRCLE_BG,
    icon: <Power className="w-6 h-6 stroke-[2.25]" />,
    confirmBtn: UNIFIED_CONFIRM_BTN,
  },
  danger: {
    circleBg: UNIFIED_CIRCLE_BG,
    icon: <AlertTriangle className="w-6 h-6 stroke-[2.25]" />,
    confirmBtn: UNIFIED_CONFIRM_BTN,
  },
};

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  message,
  itemName,
  minimal = false,
  variant = 'primary',
  confirmLabel = 'Ya, lanjutkan',
  cancelLabel = 'Batal',
  hideConfirmButton = false,
  isLoading = false,
  secondaryAction,
  zIndexClass = 'z-[110]',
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

  const dialogNode = (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-4 bg-[#1C1635]/45 backdrop-blur-[2px] animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']`}
      onClick={(e) => {
        e.stopPropagation();
        if (!isLoading) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-white w-full max-w-[380px] rounded-[26px] px-6 py-7 shadow-2xl shadow-[#1C1635]/12 border border-[#EAECEF] flex flex-col items-center text-center text-[#1C1635]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Centered Circular Icon */}
        <div
          className={`w-14 h-14 rounded-full flex items-center justify-center mb-5 ${cfg.circleBg}`}
          aria-hidden="true"
        >
          {cfg.icon}
        </div>

        {/* Centered Title */}
        <h3 className="text-[17px] sm:text-lg font-bold text-[#1C1635] leading-snug">
          {title}
        </h3>

        {/* Optional Short Description */}
        {!minimal && message && (
          <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed mt-2 line-clamp-2 max-w-[310px]">
            {message}
          </p>
        )}

        {/* Optional Soft-Purple Target Context Box */}
        {!minimal && itemName && (
          <div className="w-full mt-4 px-4 py-2.5 rounded-2xl bg-[#F5F2FF] border border-[#6C47FF]/12 text-xs font-semibold text-[#1C1635] break-words">
            {itemName}
          </div>
        )}

        {/* Stacked Full-Width Pill Actions (matches reference) */}
        <div className="w-full flex flex-col items-center gap-2 mt-6">
          {!hideConfirmButton && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onConfirm}
              className={`w-full min-h-[44px] px-5 py-2.5 rounded-full text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C47FF]/35 ${cfg.confirmBtn}`}
            >
              {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isLoading ? 'Memproses...' : confirmLabel}</span>
            </button>
          )}

          <button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            className="w-full min-h-[38px] px-4 py-2 rounded-full text-xs sm:text-sm font-medium text-[#64748B] hover:text-[#1C1635] hover:bg-[#F5F2FF]/70 disabled:opacity-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C47FF]/25"
          >
            {cancelLabel}
          </button>

          {secondaryAction && (
            <button
              type="button"
              disabled={isLoading}
              onClick={secondaryAction.onClick}
              className="text-xs font-semibold text-[#6C47FF] hover:text-[#5835E5] underline underline-offset-2 disabled:opacity-50 transition-colors cursor-pointer pt-0.5"
            >
              {secondaryAction.label}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(dialogNode, document.body);
  }
  return dialogNode;
};
