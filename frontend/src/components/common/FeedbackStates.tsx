import React from 'react';
import { Loader2, PackageOpen, AlertTriangle, RefreshCw } from 'lucide-react';
import { PrimaryButton } from './PrimaryButton';

export interface LoadingStateProps {
  message?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  message = 'Memuat data Jajanan Kiyaku...',
}) => {
  return (
    <div className="w-full py-16 flex flex-col items-center justify-center text-center">
      <div className="w-12 h-12 rounded-2xl bg-[#EDE7F6] text-[#3C21B7] flex items-center justify-center mb-3 shadow-xs">
        <Loader2 className="w-6 h-6 animate-spin text-[#8B63DA]" />
      </div>
      <p className="text-xs font-semibold text-[#1C1635]">{message}</p>
      <span className="text-[11px] text-slate-400 mt-1">Mengambil kalkulasi terkini...</span>
    </div>
  );
};

export interface EmptyStateProps {
  title?: string;
  description?: string;
  actionText?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = 'Tidak ada data ditemukan',
  description = 'Coba ubah kata kunci pencarian atau filter yang dipilih.',
  actionText,
  onAction,
}) => {
  return (
    <div className="w-full py-12 px-4 rounded-[24px] bg-white/50 border border-dashed border-slate-200 flex flex-col items-center justify-center text-center">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
        <PackageOpen className="w-6 h-6" />
      </div>
      <h4 className="text-sm font-bold text-[#1C1635]">{title}</h4>
      <p className="text-xs text-slate-500 mt-1 max-w-sm">{description}</p>
      {actionText && onAction && (
        <PrimaryButton
          variant="secondary"
          size="sm"
          className="mt-4"
          onClick={onAction}
        >
          {actionText}
        </PrimaryButton>
      )}
    </div>
  );
};

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Gagal memuat data',
  message = 'Terjadi kendala saat menyinkronkan data dengan sistem. Silakan coba lagi.',
  onRetry,
}) => {
  return (
    <div className="w-full py-12 px-4 rounded-[24px] bg-rose-50/60 border border-rose-200/80 flex flex-col items-center justify-center text-center">
      <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mb-3">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h4 className="text-sm font-bold text-rose-950">{title}</h4>
      <p className="text-xs text-rose-700 mt-1 max-w-sm">{message}</p>
      {onRetry && (
        <PrimaryButton
          variant="outline"
          size="sm"
          icon={RefreshCw}
          className="mt-4 bg-white"
          onClick={onRetry}
        >
          Coba Lagi
        </PrimaryButton>
      )}
    </div>
  );
};
