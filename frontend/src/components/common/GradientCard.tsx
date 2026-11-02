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
    purple: 'bg-white text-[#1C1635] shadow-xs border border-purple-200/80',
    indigo: 'bg-white text-[#1C1635] shadow-xs border border-slate-200/80',
    lavender: 'bg-white text-[#1C1635] border border-slate-200/80 shadow-xs',
    alert: 'bg-amber-50/60 border border-amber-200/80 text-[#1C1635] shadow-xs',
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
