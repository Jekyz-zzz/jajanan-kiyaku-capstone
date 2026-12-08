import React, { ButtonHTMLAttributes, ReactNode } from 'react';
import { LucideIcon } from 'lucide-react';

export interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  icon?: LucideIcon;
  iconPosition?: 'left' | 'right';
  variant?: 'primary' | 'secondary' | 'dark' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const PrimaryButton: React.FC<PrimaryButtonProps> = ({
  children,
  icon: Icon,
  iconPosition = 'left',
  variant = 'primary',
  size = 'md',
  isLoading = false,
  className = '',
  disabled,
  ...props
}) => {
  const sizeStyles = {
    sm: 'min-h-[36px] px-3.5 py-1.5 text-xs rounded-xl gap-1.5',
    md: 'min-h-[40px] px-4 py-2 text-xs sm:text-sm rounded-xl gap-2',
    lg: 'min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-2xl gap-2.5',
  };

  const variantStyles = {
    primary: 'bg-[#6C47FF] hover:bg-[#5835E5] active:scale-[0.98] text-white shadow-xs font-semibold',
    secondary: 'bg-[#6C47FF] hover:bg-[#5835E5] active:scale-[0.98] text-white shadow-xs font-semibold',
    dark: 'bg-[#6C47FF] hover:bg-[#5835E5] active:scale-[0.98] text-white shadow-xs font-semibold',
    outline: 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 shadow-xs font-semibold',
    ghost: 'hover:bg-slate-100 text-slate-600 hover:text-[#1C1635] font-medium',
    danger: 'bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-semibold',
  };

  return (
    <button
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center transition-all cursor-pointer whitespace-nowrap active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {isLoading ? (
        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      ) : (
        Icon && iconPosition === 'left' && <Icon className="w-4 h-4 shrink-0" />
      )}
      <span>{children}</span>
      {!isLoading && Icon && iconPosition === 'right' && <Icon className="w-4 h-4 shrink-0" />}
    </button>
  );
};
