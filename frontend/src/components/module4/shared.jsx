import React from 'react';
import { createPortal } from 'react-dom';
import {
  Keyboard, Terminal, FileCode, Activity, GitBranch,
  ChevronLeft, ChevronRight, CheckCircle2, Trophy, Star
} from 'lucide-react';

export const TRACK_META = {
  1: {
    id: 1,
    icon: Keyboard,
    label: 'Keyboard Ninja',
    tagline: 'Keyboard shortcuts & speed drills',
    accentText: 'text-accent',
    accentBg: 'bg-accent-muted',
    accentBorder: 'border-accent-border',
    barColor: 'bg-accent-fill',
    badgeClass: 'crm-info'
  },
  2: {
    id: 2,
    icon: Terminal,
    label: 'Terminal Rookie',
    tagline: 'Essential shell & CLI commands',
    accentText: 'text-status-success',
    accentBg: 'bg-status-success/10',
    accentBorder: 'border-status-success/25',
    barColor: 'bg-emerald-500',
    badgeClass: 'crm-success'
  },
  3: {
    id: 3,
    icon: FileCode,
    label: 'File Architect',
    tagline: 'File inspection & security triage',
    accentText: 'text-status-review',
    accentBg: 'bg-status-review/10',
    accentBorder: 'border-status-review/25',
    barColor: 'bg-violet-500',
    badgeClass: 'crm-review'
  },
  4: {
    id: 4,
    icon: Activity,
    label: 'Crash Doctor',
    tagline: 'Process diagnosis & cleanup',
    accentText: 'text-status-danger',
    accentBg: 'bg-status-danger/10',
    accentBorder: 'border-status-danger/25',
    barColor: 'bg-rose-500',
    badgeClass: 'crm-danger'
  },
  5: {
    id: 5,
    icon: GitBranch,
    label: 'Git Factory',
    tagline: 'Version control & Git workflow',
    accentText: 'text-status-warning',
    accentBg: 'bg-status-warning/10',
    accentBorder: 'border-status-warning/25',
    barColor: 'bg-amber-500',
    badgeClass: 'crm-warning'
  }
};

/**
 * Full-screen standalone portal shell shared by all 5 Module 4 tracks.
 * No sidebar, no sibling module tabs, no parent backdrop-blur trap.
 */
export function TrackShell({
  trackId,
  day,
  maxDays,
  dayTitle,
  badgeText,
  onBack,
  headerActions,
  containerRef,
  ariaLabel,
  children
}) {
  const meta = TRACK_META[trackId];
  const Icon = meta.icon;

  return createPortal(
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel || meta.label}
      className="fixed inset-0 z-[60] flex flex-col bg-surface-base text-content-primary overflow-y-auto animate-in fade-in duration-200 font-sans"
    >
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 bg-surface-raised/95 backdrop-blur-sm border-b border-surface-border">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="crm-control crm-secondary px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 border border-surface-border bg-surface-elevated shrink-0 whitespace-nowrap"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> All modules
          </button>
          <div className={`w-8 h-8 rounded-lg ${meta.accentBg} border ${meta.accentBorder} flex items-center justify-center shrink-0`}>
            <Icon className={`w-4 h-4 ${meta.accentText}`} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-xs tracking-wider uppercase truncate">{meta.label}</span>
              {dayTitle && (
                <span className="hidden md:inline text-xs text-content-muted truncate">
                  · Day {Math.min(day, maxDays)} — {dayTitle}
                </span>
              )}
            </div>
            <p className="text-[11px] text-content-secondary leading-tight">Module 4 · Developer Survival</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {headerActions}
          {badgeText && (
            <span className={`crm-badge ${meta.badgeClass} whitespace-nowrap font-mono`}>
              {badgeText}
            </span>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-8 flex flex-col gap-5">
        {children}
      </main>
    </div>,
    document.body
  );
}

/**
 * Compact 6-day curriculum progress strip inside each standalone track.
 */
export function DayProgressStrip({ day, maxDays, trackId }) {
  const meta = TRACK_META[trackId];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {Array.from({ length: maxDays }, (_, idx) => {
        const d = idx + 1;
        const done = day > d;
        const current = day === d;
        return (
          <div
            key={d}
            className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold border flex items-center gap-1 transition-colors ${
              done
                ? 'bg-status-success/10 border-status-success/25 text-status-success'
                : current
                ? `${meta.accentBg} ${meta.accentBorder} ${meta.accentText}`
                : 'bg-surface-elevated border-surface-border text-content-muted'
            }`}
          >
            {done && <CheckCircle2 className="w-3 h-3 shrink-0" />}
            D{d}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Celebration screen displayed inside TrackShell after mastering all 6 days.
 */
export function TrackComplete({ trackId, onBack, onNext, nextLabel, onSubmit, submitDisabled }) {
  const meta = TRACK_META[trackId];
  return (
    <div className="flex-1 flex flex-col items-center justify-center py-14 px-4 text-center">
      <div className={`w-20 h-20 rounded-2xl ${meta.accentBg} border ${meta.accentBorder} flex items-center justify-center mb-6 shadow-card`}>
        <Trophy className={`w-10 h-10 ${meta.accentText}`} />
      </div>
      <span className="crm-badge crm-success mb-3">6 / 6 Days Complete</span>
      <h2 className="text-2xl sm:text-3xl font-bold text-content-primary mb-2 tracking-tight">
        {meta.label} Mastered
      </h2>
      <p className="text-content-secondary text-sm max-w-md mb-4">
        Every drill in this discipline is recorded and ready for supervisor review.
      </p>
      <div className="flex items-center gap-1.5 mb-7">
        {[1, 2, 3].map(i => (
          <Star key={i} className={`w-5 h-5 ${meta.accentText} fill-current`} />
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="crm-control crm-secondary px-5 py-2.5 text-sm font-semibold border border-surface-border bg-surface-raised"
        >
          Back to All modules
        </button>
        {nextLabel && onNext && (
          <button
            type="button"
            onClick={onNext}
            className="crm-control crm-primary px-6 py-2.5 text-sm font-bold shadow-card flex items-center gap-2"
          >
            {nextLabel} <ChevronRight className="w-4 h-4" />
          </button>
        )}
        {onSubmit && (
          <button
            type="button"
            disabled={submitDisabled}
            onClick={onSubmit}
            className="crm-control crm-primary px-6 py-2.5 text-sm font-bold shadow-card flex items-center gap-2 disabled:opacity-45"
          >
            <Trophy className="w-4 h-4" /> Submit workstation audit
          </button>
        )}
      </div>
    </div>
  );
}
