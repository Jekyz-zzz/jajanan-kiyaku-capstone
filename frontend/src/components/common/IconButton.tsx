import React, { ButtonHTMLAttributes } from 'react';
import { LucideIcon } from 'lucide-react';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  label?: string;
  variant?: 'default' | 'filled' | 'active' | 'subtle';
  size?: 'sm' | 'md' | 'lg';
  iconClassName?: string;
}

export const IconButton: React.FC<IconButtonProps> = ({
  icon: Icon,
  label,
  variant = 'default',
  size = 'md',
  className = '',
  iconClassName = '',
  ...props
}) => {
  const sizeStyles = {
    sm: 'w-7 h-7 rounded-lg',
    md: 'w-8 h-8 rounded-xl',
    lg: 'w-9 h-9 rounded-2xl',
  };

  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-4 h-4',
  };

  const variantStyles = {
    default: 'bg-slate-50 hover:bg-[#EDE7F6] text-slate-600 hover:text-[#3C21B7] shadow-xs',
    filled: 'bg-white/70 hover:bg-white text-slate-700 border border-slate-200/50 shadow-xs',
    active: 'bg-[#EDE7F6] text-[#3C21B7] shadow-xs ring-1 ring-[#8B63DA]/30',
    subtle: 'text-slate-400 hover:text-slate-700 hover:bg-slate-100',
  };

  return (
    <button
      aria-label={label}
      title={label}
      className={`flex items-center justify-center transition-all cursor-pointer active:scale-95 ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      {...props}
    >
      <Icon className={`${iconSizes[size]} ${iconClassName}`} />
    </button>
  );
};
