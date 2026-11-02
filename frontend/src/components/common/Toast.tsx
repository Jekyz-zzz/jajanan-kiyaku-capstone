import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastProps {
  message: string | null;
  onClose?: () => void;
  type?: 'success' | 'warning' | 'info';
}

export const Toast: React.FC<ToastProps> = ({
  message,
  onClose,
  type = 'success',
}) => {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          transition={{ duration: 0.2 }}
          className="fixed bottom-24 left-6 z-50 bg-white text-[#1C1635] px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs max-w-md border border-slate-200/80 font-['Plus_Jakarta_Sans']"
        >
          {type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
          {type === 'warning' && <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />}
          {type === 'info' && <Info className="w-4 h-4 text-[#6C47FF] shrink-0" />}

          <span className="flex-1 font-semibold">{message}</span>

          {onClose && (
            <button
              onClick={onClose}
              className="w-5 h-5 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 transition-colors cursor-pointer ml-1"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
