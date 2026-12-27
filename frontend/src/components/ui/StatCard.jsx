import React from 'react';
import { ArrowRight } from 'lucide-react';

/**
 * KPI stat card for dashboards.
 */
export const StatCard = ({
  label,
  value,
  subtext,
  icon,
  variant = 'default', // 'default' | 'success' | 'warning' | 'danger'
  onClick,
  progress,   // 0-100
  progressColor = 'bg-accent-fill',
  className = ''
}) => {
  const iconStyles = {
    default: 'crm-info',
    success: 'crm-success',
    warning: 'crm-review',
    danger: 'crm-danger',
  };

  return (
    <div
      onClick={onClick}
      className={`crm-card p-5 ${onClick ? 'cursor-pointer group' : ''} ${className}`}
    >
      <div className="flex items-start justify-between mb-4">
        <span className="text-xs font-medium text-content-secondary tracking-wide">{label}</span>
        {icon && (
          <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconStyles[variant]} ${onClick ? 'group-hover:scale-105 transition-transform' : ''}`}>
            {icon}
          </span>
        )}
      </div>

      <div className="text-2xl font-semibold text-content-primary tracking-tight mb-1 tabular-nums">
        {value}
      </div>

      {progress !== undefined && (
        <div className="mt-2 mb-1">
          <div className="flex justify-between text-[11px] text-content-secondary mb-1">
            <span>Progress</span>
            <span className="font-mono text-accent">{progress}%</span>
          </div>
          <div className="w-full bg-surface-inset rounded-full h-1.5 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${progressColor}`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {subtext && (
        <div className="flex items-center justify-between mt-1">
          <p className="text-xs text-content-secondary">{subtext}</p>
          {onClick && <ArrowRight className="w-3.5 h-3.5 text-content-muted group-hover:text-content-secondary group-hover:translate-x-0.5 transition-all" />}
        </div>
      )}
    </div>
  );
};

export default StatCard;
