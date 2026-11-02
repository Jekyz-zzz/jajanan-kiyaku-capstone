import React, { useState } from 'react';
import { X, Settings, Bell, Printer, Smartphone, DollarSign, CheckCircle2 } from 'lucide-react';

export interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShowToast?: (msg: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onShowToast,
}) => {
  const [autoPrint, setAutoPrint] = useState(true);
  const [soundAlert, setSoundAlert] = useState(true);
  const [stockAlert, setStockAlert] = useState(true);

  if (!isOpen) return null;

  const handleSave = () => {
    if (onShowToast) onShowToast('Pengaturan sistem berhasil disimpan.');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']">
      <div className="relative w-full max-w-md bg-white/95 backdrop-blur-md rounded-[28px] border border-white/80 shadow-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#6C47FF]" />
            <h2 className="text-base sm:text-lg font-bold text-[#1C1635]">Pengaturan</h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toggle options */}
        <div className="space-y-3 text-xs mb-6">
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
            <div className="flex items-start gap-2.5">
              <Printer className="w-4 h-4 text-slate-500 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-800 block">Cetak Nota Otomatis</span>
                <span className="text-[11px] text-slate-400">
                  Tampilkan dialog cetak nota setelah transaksi lunas.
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
              <Bell className="w-4 h-4 text-slate-500 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-800 block">Peringatan Stok Minimum</span>
                <span className="text-[11px] text-slate-400">
                  Munculkan notifikasi saat bahan baku mendekati batas.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setStockAlert(!stockAlert)}
              className={`w-10 h-6 rounded-full transition-colors relative cursor-pointer ${
                stockAlert ? 'bg-[#6C47FF]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                  stockAlert ? 'left-5' : 'left-1'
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
                  Bunyikan nada singkat saat ada pesanan online masuk.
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
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            Batal
          </button>
          <button
            onClick={handleSave}
            className="px-5 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-semibold cursor-pointer"
          >
            Simpan Pengaturan
          </button>
        </div>
      </div>
    </div>
  );
};

