import React, { ReactNode } from 'react';
import { LucideIcon, ArrowUpRight, ArrowDownRight } from 'lucide-react';

export interface MetricCardProps {
  title: string;
  badgeText?: string;
  icon: LucideIcon;
  iconBgColor?: string;
  iconColor?: string;
  value: string;
  subValue?: string;
  trend?: {
    value: string;
    isPositive: boolean;
  };
  timeText?: string;
  variant?: 'white' | 'lavender' | 'indigo' | 'purple';
  children?: ReactNode; // For bottom inset chart / progress bar
  onClick?: () => void;
  className?: string;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  badgeText,
  icon: Icon,
  iconBgColor = 'bg-slate-100',
  iconColor = 'text-slate-700',
  value,
  subValue,
  trend,
  timeText = '56 detik lalu',
  variant = 'white',
  children,
  onClick,
  className = '',
}) => {
  // Variant styles
  const variantStyles = {
    white: 'bg-white text-[#1C1635] border border-white/60 shadow-xs hover:shadow-md',
    lavender: 'bg-gradient-to-b from-[#F3ECFC] to-[#E7DCF8] text-[#1C1635] border border-[#DECDF6] shadow-xs hover:shadow-md',
    indigo: 'bg-[#1C1635] text-white border border-white/10 shadow-lg shadow-[#1C1635]/20 hover:shadow-xl',
    purple: 'bg-gradient-to-br from-[#8B63DA] via-[#7B53CD] to-[#5930BD] text-white shadow-lg shadow-[#8B63DA]/25 hover:shadow-xl',
  };

  const isDark = variant === 'indigo' || variant === 'purple';

  return (
    <div
      onClick={onClick}
      className={`rounded-[26px] p-5 transition-all flex flex-col justify-between group cursor-pointer ${variantStyles[variant]} ${className}`}
    >
      <div>
        {/* Header: Icon + Title */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center ${iconBgColor} ${iconColor}`}>
              <Icon className="w-3.5 h-3.5" />
            </div>
            <span className={`text-xs font-semibold ${isDark ? 'text-white/90' : 'text-slate-700'}`}>
              {title}
            </span>
          </div>
          {badgeText && (
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isDark ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600'}`}>
              {badgeText}
            </span>
          )}
        </div>

        {/* Main Metric Value */}
        <div className="flex items-baseline gap-2">
          <span className={`text-2xl lg:text-[26px] font-bold tracking-tight tabular-nums font-['Plus_Jakarta_Sans'] ${isDark ? 'text-white' : 'text-[#1C1635]'}`}>
            {value}
          </span>
          {subValue && (
            <span className={`text-xs ${isDark ? 'text-white/70' : 'text-slate-400'}`}>
              {subValue}
            </span>
          )}
        </div>

        {/* Sub-stat with trend and timestamp */}
        <div className={`flex items-center gap-2 text-[11px] mt-1 mb-4 ${isDark ? 'text-white/80' : 'text-slate-500'}`}>
          {trend && (
            <span
              className={`font-semibold flex items-center gap-0.5 ${
                isDark
                  ? 'text-white'
                  : trend.isPositive
                  ? 'text-emerald-600'
                  : 'text-rose-500'
              }`}
            >
              {trend.isPositive ? (
                <ArrowUpRight className="w-3 h-3" />
              ) : (
                <ArrowDownRight className="w-3 h-3" />
              )}
              {trend.value}
            </span>
          )}
          {trend && <span className={isDark ? 'text-white/40' : 'text-slate-300'}>·</span>}
          <span className={`w-1.5 h-1.5 rounded-full ${isDark ? 'bg-white/80' : 'bg-[#8B63DA]'}`} />
          <span className={isDark ? 'text-white/70' : 'text-slate-400'}>{timeText}</span>
        </div>
      </div>

      {/* Optional bottom inset element (chart, progress bar, sparkline) */}
      {children && (
        <div className="w-full mt-auto">
          {children}
        </div>
      )}
    </div>
  );
};
