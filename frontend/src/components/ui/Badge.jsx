import React from 'react';
export const Badge = ({
  children,
  variant = 'neutral',
  dot = false,
  pulse = false,
  className = ''
}) => {
  const variants = {
    info: 'crm-info', new: 'crm-info',
    review: 'crm-review', pending: 'crm-review',
    success: 'crm-success', approved: 'crm-success',
    active: 'crm-active', warning: 'crm-active',
    danger: 'crm-danger', neutral: '',
  };

  return (
    <span className={`crm-badge ${variants[variant] || ''} ${className}`}>
      {dot && <span className={`w-1.5 h-1.5 rounded-full bg-current shrink-0 ${pulse ? 'animate-pulse' : ''}`} />}
      {children}
    </span>
  );
};

/**
 * Task/submission status badge — maps known status strings
 */
export const StatusBadge = ({ status, className = '' }) => {
  const map = {
    'VERIFIED':    { variant: 'success', label: '✓ Verified',     dot: true },
    'APPROVED':    { variant: 'success', label: '✓ Approved',     dot: true },
    'SUBMITTED':   { variant: 'review',    label: 'Processing',     dot: true, pulse: true },
    'PROCESSING':  { variant: 'info',    label: 'Processing',     dot: true, pulse: true },
    'PENDING':     { variant: 'pending', label: 'Not Started',    dot: true },
    'IN_PROGRESS': { variant: 'warning', label: 'In Progress',    dot: true, pulse: true },
    'FLAGGED':     { variant: 'danger',  label: '⚠ Flagged',      dot: false },
    'REJECTED':    { variant: 'danger',  label: '✕ Rejected',     dot: false },
    'RETRY':       { variant: 'warning', label: '↺ Retry Required', dot: false },
  };
  const cfg = map[status] || { variant: 'neutral', label: status || 'Unknown', dot: false };
  return <Badge variant={cfg.variant} dot={cfg.dot} pulse={cfg.pulse} className={className}>{cfg.label}</Badge>;
};

export default Badge;
