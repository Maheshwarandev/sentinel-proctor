import React from 'react';

/**
 * Consistent card wrapper.
 * variant: 'default' | 'elevated' | 'bordered' | 'accent'
 */
export const Card = ({ children, variant = 'default', className = '', onClick, ...props }) => {
  const variants = {
    default: '',
    elevated: 'shadow-card-hover',
    bordered: 'border-surface-strong',
    accent: 'bg-gradient-to-r from-accent-muted to-surface-card',
  };

  const interactive = onClick ? 'cursor-pointer' : '';

  return (
    <div
      {...props}
      onClick={onClick}
      className={`crm-card ${variants[variant]} ${interactive} ${className}`}
    >
      {children}
    </div>
  );
};

export const CardHeader = ({ children, className = '' }) => (
  <div className={`px-5 pt-5 pb-4 border-b border-surface-border ${className}`}>
    {children}
  </div>
);

export const CardBody = ({ children, className = '' }) => (
  <div className={`px-5 py-4 ${className}`}>
    {children}
  </div>
);

export const CardFooter = ({ children, className = '' }) => (
  <div className={`px-5 py-4 border-t border-surface-border ${className}`}>
    {children}
  </div>
);

export default Card;
