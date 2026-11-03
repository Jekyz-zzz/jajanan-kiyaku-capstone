import React, { ReactNode } from 'react';

interface PageContainerProps {
  children: ReactNode;
}

export const PageContainer: React.FC<PageContainerProps> = ({ children }) => {
  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#EAE4F5] via-[#F8F7FC] to-[#DDD3F0] text-[#1C1635] font-['Plus_Jakarta_Sans'] flex flex-col items-center selection:bg-[#6C47FF]/15 selection:text-[#1C1635] overflow-x-hidden">
      {/* Responsive Open Canvas without outer frame, comfortable responsive padding */}
      <div className="w-full max-w-[1400px] px-3 sm:px-6 lg:px-8 py-2.5 sm:py-4 lg:py-5 flex flex-col gap-3.5 sm:gap-5 flex-1 pb-24 md:pb-6">
        {children}

        {/* Minimal Subtle Footer */}
        <footer
          aria-label="Footer Informasi Jajanan Kiyaku"
          className="w-full mt-auto pt-6 pb-2 text-[11px] sm:text-xs text-slate-500/80 font-medium"
        >
          <div className="w-full grid grid-cols-1 md:grid-cols-3 items-center gap-2.5 sm:gap-3">
            {/* Left Col: Spacer on desktop to ensure exact mathematical center for copyright */}
            <div className="hidden md:block" aria-hidden="true" />

            {/* Center Col: Copyright text centered */}
            <div className="text-center text-slate-500">
              Jajanan Kiyaku © 2026
            </div>

            {/* Right Col: Supported by + ASAH and Dicoding image logos */}
            <div className="flex items-center justify-center md:justify-end gap-3 text-slate-500">
              <span className="text-[11px] sm:text-xs shrink-0">Supported by:</span>
              <div className="flex items-center gap-3 shrink-0">

                <img
                  src="/logo-asah.png"
                  alt="Logo ASAH"
                  className="h-7 sm:h-7 w-auto object-contain opacity-90 hover:opacity-100 transition-opacity"
                  title="ASAH 2026"
                />
                <img
                  src="/logo-dicoding.png"
                  alt="Logo Dicoding"
                  className="h-6 sm:h-7 w-auto object-contain opacity-90 hover:opacity-100 transition-opacity"
                  title="Dicoding Indonesia"
                />

              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};
