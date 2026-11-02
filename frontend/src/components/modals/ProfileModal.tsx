import React from 'react';
import { X, User, Mail, Phone, MapPin, Store, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { OutletOption } from '../../data/mockData';

export interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedOutlet: OutletOption;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  selectedOutlet,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']">
      <div className="relative w-full max-w-md bg-white/95 backdrop-blur-md rounded-[28px] border border-white/80 shadow-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-[#6C47FF]" />
            <h2 className="text-base sm:text-lg font-bold text-[#1C1635]">Profil Saya</h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Profile Card Info */}
        <div className="flex flex-col items-center text-center pb-4 border-b border-slate-100 mb-4">
          <div className="w-16 h-16 rounded-full bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center text-xl font-bold border-2 border-white shadow-md mb-2.5">
            SR
          </div>
          <h3 className="text-base font-bold text-[#1C1635]">Siti Rahmawati</h3>
          <p className="text-xs text-slate-500">Pemilik & Pengelola Utama Jajanan Kiyaku</p>
          <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Akun Terverifikasi</span>
          </div>
        </div>

        {/* Contact & Business Info */}
        <div className="space-y-3 text-xs mb-5">
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500 flex items-center gap-2">
              <Mail className="w-4 h-4 text-slate-400" />
              <span>Email Bisnis</span>
            </span>
            <span className="font-semibold text-slate-800">siti.rahmawati@jajanankiyaku.id</span>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500 flex items-center gap-2">
              <Phone className="w-4 h-4 text-slate-400" />
              <span>Nomor Kontak</span>
            </span>
            <span className="font-semibold text-slate-800">+62 812-9876-5432</span>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500 flex items-center gap-2">
              <Store className="w-4 h-4 text-slate-400" />
              <span>Gerai Aktif Saat Ini</span>
            </span>
            <span className="font-semibold text-[#6C47FF] truncate max-w-[180px]">
              {selectedOutlet.name}
            </span>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-500 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-400" />
              <span>Wilayah Operasional</span>
            </span>
            <span className="font-semibold text-slate-800">Jabodetabek</span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end">
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};

