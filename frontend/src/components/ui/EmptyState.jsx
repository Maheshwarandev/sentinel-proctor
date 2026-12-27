import React from 'react';

export const EmptyState = ({ icon, title, description, action, className = '' }) => (
  <div className={`crm-card flex flex-col items-center justify-center py-16 px-5 text-center ${className}`}>
    {icon && (
      <div className="w-12 h-12 rounded-2xl bg-accent-muted border border-accent-border shadow-sm flex items-center justify-center text-accent mb-4">
        {icon}
      </div>
    )}
    <p className="text-sm font-medium text-content-primary mb-1">{title}</p>
    {description && <p className="text-xs text-content-muted max-w-xs leading-relaxed mb-4">{description}</p>}
    {action}
  </div>
);

export default EmptyState;
