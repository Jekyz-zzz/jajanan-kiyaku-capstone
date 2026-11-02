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
          className="fixed bottom-24 left-6 z-50 bg-[#1C1635] text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs max-w-md border border-white/10"
        >
          {type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {type === 'warning' && <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />}
          {type === 'info' && <Info className="w-4 h-4 text-[#CB98ED] shrink-0" />}

          <span className="flex-1 font-medium">{message}</span>

          {onClose && (
            <button
              onClick={onClose}
              className="w-5 h-5 rounded-full hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer ml-1"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
