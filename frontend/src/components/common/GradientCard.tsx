import React, { ReactNode } from 'react';

export interface GradientCardProps {
  children: ReactNode;
  gradient?: 'purple' | 'indigo' | 'lavender' | 'alert';
  className?: string;
  onClick?: () => void;
}

export const GradientCard: React.FC<GradientCardProps> = ({
  children,
  gradient = 'purple',
  className = '',
  onClick,
}) => {
  const gradientStyles = {
    purple: 'bg-gradient-to-br from-[#8B63DA] via-[#7B53CD] to-[#3C21B7] text-white shadow-lg shadow-[#8B63DA]/25 border border-white/20',
    indigo: 'bg-[#1C1635] text-white shadow-lg shadow-[#1C1635]/20 border border-white/10',
    lavender: 'bg-gradient-to-b from-[#EFE5FD] via-[#E8DCFA] to-[#DFCEF7] text-[#1C1635] border border-[#D5C2F3] shadow-xs',
    alert: 'bg-gradient-to-r from-amber-50 via-rose-50 to-purple-50 border border-amber-200/80 text-[#1C1635] shadow-xs',
  };

  return (
    <div
      onClick={onClick}
      className={`rounded-[26px] p-5 sm:p-6 transition-all relative overflow-hidden ${gradientStyles[gradient]} ${className}`}
    >
      {children}
    </div>
  );
};
