import React, { useState } from 'react';
import { X, Upload, FileSpreadsheet, CheckCircle2, AlertCircle } from 'lucide-react';

interface ImportIngredientsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (count: number) => void;
}

export const ImportIngredientsModal: React.FC<ImportIngredientsModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  if (!isOpen) return null;

  const [isUploading, setIsUploading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSimulateUpload = () => {
    setIsUploading(true);
    setTimeout(() => {
      setIsUploading(false);
      setSuccess(true);
      setTimeout(() => {
        onSuccess(14);
        setSuccess(false);
        onClose();
      }, 1000);
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1635]/65 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-md rounded-[32px] p-6 shadow-2xl border border-slate-100 font-['Plus_Jakarta_Sans']">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#EDE7F6] flex items-center justify-center text-[#3C21B7]">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1C1635]">
                Impor Data Bahan Baku
              </h2>
              <p className="text-xs text-slate-500">
                Sinkronisasi Harga Satuan dari File CSV / Supplier
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {success ? (
          <div className="py-10 flex flex-col items-center justify-center text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3 animate-bounce">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-[#1C1635]">14 Bahan Baku Berhasil Diimpor!</h3>
            <p className="text-xs text-slate-500 mt-1">Seluruh harga pokok pada resep HPP otomatis terupdate.</p>
          </div>
        ) : (
          <div className="my-4 space-y-4 text-xs">
            {/* Drag & Drop Box */}
            <div 
              onClick={handleSimulateUpload}
              className="border-2 border-dashed border-[#CB98ED] hover:border-[#8B63DA] bg-[#FAF7FD] rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors group"
            >
              <div className="w-12 h-12 rounded-2xl bg-white shadow-xs flex items-center justify-center text-[#8B63DA] group-hover:scale-110 transition-transform mb-2">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <p className="font-bold text-[#1C1635]">Klik atau Seret File CSV ke Sini</p>
              <p className="text-[10px] text-slate-400 mt-1">Format didukung: .csv, .xlsx (Maks. 5 MB)</p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-[11px] text-slate-600 space-y-1">
              <span className="font-bold text-[#1C1635] block">Contoh Format Kolom CSV:</span>
              <p className="font-mono text-[10px] text-slate-500">Nama_Bahan, Kategori, Satuan, Harga_Satuan, Supplier</p>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSimulateUpload}
                disabled={isUploading}
                className="px-5 py-2 rounded-xl bg-[#3C21B7] hover:bg-[#2F1796] disabled:opacity-50 text-white font-semibold flex items-center gap-1.5 shadow-md shadow-[#3C21B7]/25 transition-all cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isUploading ? 'Mengimpor Data...' : 'Mulai Impor CSV'}</span>
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
