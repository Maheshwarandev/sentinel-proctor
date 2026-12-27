import React from 'react';

/**
 * Unified button component.
 * variant: 'primary' | 'secondary' | 'danger' | 'ghost' | 'success'
 * size: 'sm' | 'md' | 'lg'
 */
export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  disabled = false,
  className = '',
  ...props
}) => {
  const base = 'crm-control inline-flex items-center justify-center gap-2 font-semibold select-none';
  const variants = {
    primary:   'crm-primary shadow-sm',
    secondary: 'crm-secondary bg-surface-card text-content-primary border border-surface-strong shadow-sm',
    danger:    'crm-destructive shadow-sm',
    ghost:     'crm-secondary text-content-secondary',
    success:   'crm-approve shadow-sm',
  };

  const sizes = {
    sm: 'text-xs px-3 py-1.5 h-7',
    md: 'text-sm px-4 py-2 h-9',
    lg: 'text-sm px-5 py-2.5 h-10',
  };

  const isDisabled = disabled || loading;

  return (
    <button
      {...props}
      disabled={isDisabled}
      className={`${base} ${variants[variant]} ${sizes[size]} ${isDisabled ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
    >
      {loading ? (
        <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      ) : icon ? (
        <span className="shrink-0 w-4 h-4 flex items-center justify-center">{icon}</span>
      ) : null}
      {children}
      {iconRight && !loading && (
        <span className="shrink-0 w-4 h-4 flex items-center justify-center">{iconRight}</span>
      )}
    </button>
  );
};

export default Button;
