import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

export interface ToastProps {
  message: string | null;
  onClose?: () => void;
  type?: ToastType;
}

export interface ToastContainerProps {
  items: ToastItem[];
  onDismiss: (id: string) => void;
}

const TOAST_STYLES: Record<
  ToastType,
  {
    container: string;
    iconWrap: string;
    icon: React.ReactNode;
  }
> = {
  success: {
    container: 'bg-white/95 backdrop-blur-md text-[#1C1635] border-emerald-200',
    iconWrap: 'bg-emerald-50 text-emerald-600 border border-emerald-200/70',
    icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
  },
  error: {
    container: 'bg-white/95 backdrop-blur-md text-[#1C1635] border-rose-200',
    iconWrap: 'bg-rose-50 text-rose-600 border border-rose-200/70',
    icon: <AlertCircle className="w-3.5 h-3.5 shrink-0" />,
  },
  warning: {
    container: 'bg-white/95 backdrop-blur-md text-[#1C1635] border-amber-200',
    iconWrap: 'bg-amber-50 text-amber-600 border border-amber-200/70',
    icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
  },
  info: {
    container: 'bg-white/95 backdrop-blur-md text-[#1C1635] border-[#6C47FF]/25',
    iconWrap: 'bg-[#ECEAF8] text-[#6C47FF] border border-[#6C47FF]/20',
    icon: <Info className="w-3.5 h-3.5 shrink-0" />,
  },
};

export const ToastContainer: React.FC<ToastContainerProps> = ({ items, onDismiss }) => {
  return (
    <div
      aria-live="polite"
      className="fixed top-4 sm:top-5 left-1/2 -translate-x-1/2 z-[95] flex flex-col items-center gap-2 pointer-events-none px-3 w-full max-w-[calc(100vw-1.5rem)] sm:max-w-md font-['Plus_Jakarta_Sans']"
    >
      <AnimatePresence initial={false}>
        {items.map((item) => {
          const style = TOAST_STYLES[item.type] || TOAST_STYLES.success;
          return (
            <motion.div
              key={item.id}
              layout
              role={item.type === 'error' ? 'alert' : 'status'}
              initial={{ opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className={`pointer-events-auto inline-flex w-fit max-w-full items-center gap-2.5 px-3 py-2 rounded-2xl shadow-lg shadow-[#1C1635]/10 text-xs border ${style.container}`}
            >
              <div
                className={`w-6 h-6 rounded-xl flex items-center justify-center shrink-0 ${style.iconWrap}`}
              >
                {style.icon}
              </div>

              <span className="font-semibold leading-snug text-[#1C1635] line-clamp-2 break-words">
                {item.message}
              </span>

              <button
                type="button"
                onClick={() => onDismiss(item.id)}
                aria-label="Tutup notifikasi"
                className="w-6 h-6 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-[#1C1635] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};

export const Toast: React.FC<ToastProps> = ({
  message,
  onClose,
  type = 'success',
}) => {
  const items: ToastItem[] = message
    ? [{ id: 'single-toast', message, type }]
    : [];

  return (
    <ToastContainer
      items={items}
      onDismiss={() => {
        if (onClose) onClose();
      }}
    />
  );
};
