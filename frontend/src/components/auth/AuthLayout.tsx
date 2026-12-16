import React, { ReactNode } from 'react';

export interface AuthLayoutProps {
  children: ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ children }) => {
  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-gradient-to-br from-[#EAE4F5] via-[#F8F7FC] to-[#DDD3F0] flex items-center justify-center px-4 py-8 sm:p-8 font-['Plus_Jakarta_Sans'] text-[#1C1635]">
      <div className="w-full max-w-[440px] bg-white/95 backdrop-blur-md rounded-[28px] border border-white shadow-xl p-6 sm:p-9">
        <div className="flex items-center gap-3 mb-7">
          <img
            src="/logo-kiyaku.png"
            alt="Jajanan Kiyaku"
            className="w-11 h-11 rounded-2xl object-cover shadow-xs border border-purple-100 shrink-0"
          />
          <span className="text-base sm:text-lg font-bold tracking-tight text-[#1C1635]">
            Jajanan Kiyaku
          </span>
        </div>
        {children}
      </div>
    </div>
  );
};
