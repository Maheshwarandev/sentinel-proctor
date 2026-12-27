import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, GitBranch, Play } from 'lucide-react';
import { track5_days } from '../../data/devSurvivalData';
import { DayProgressStrip, TrackComplete, TrackShell } from './shared';

export default function GitFactory({ day, setDay, step, setStep, onBack, onSubmit, submitDisabled }) {
  const [error, setError] = useState('');
  const [log, setLog] = useState([]);

  const isComplete = day > track5_days.length;
  const currentDay = track5_days[Math.min(day - 1, track5_days.length - 1)];
  const steps = currentDay?.steps || [];

  const handleStep = idx => {
    const item = steps[idx];
    if (!item) return;
    if (idx === step) {
      setError('');
      setLog(prev => [...prev, { day, action: item.action, role: item.role }]);
      if (step + 1 >= steps.length) {
        setDay(d => d + 1);
        setStep(0);
      } else {
        setStep(s => s + 1);
      }
    } else if (idx > step) {
      setError('Complete previous steps in order!');
    }
  };

  return (
    <TrackShell
      trackId={5}
      day={day}
      maxDays={track5_days.length}
      dayTitle={isComplete ? 'Mastered' : currentDay?.title}
      badgeText={isComplete ? '6/6 days' : `${step}/${steps.length} steps`}
      ariaLabel="Git Factory Pipeline"
      onBack={onBack}
    >
      {isComplete ? (
        <TrackComplete
          trackId={5}
          onBack={onBack}
          onSubmit={onSubmit}
          submitDisabled={submitDisabled}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DayProgressStrip day={day} maxDays={track5_days.length} trackId={5} />
            <span className="text-xs text-content-secondary font-medium">
              {currentDay?.description}
            </span>
          </div>

          {error && (
            <div role="alert" className="bg-status-danger/10 text-status-danger border border-status-danger/25 rounded-xl px-4 py-2.5 text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Pipeline cards */}
          <div className="crm-card p-5 sm:p-6">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-surface-border">
              <span className="text-[11px] font-bold uppercase tracking-widest text-content-muted flex items-center gap-2">
                <GitBranch className="w-3.5 h-3.5 text-status-warning" />
                Day {day}: {currentDay?.title}
              </span>
              <span className="text-[11px] font-mono text-content-secondary">Click each step in order</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {steps.map((s, idx) => {
                const isDone = idx < step;
                const isCurrent = idx === step;
                return (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => handleStep(idx)}
                    className={`crm-control relative p-4 rounded-xl border flex flex-col text-left h-full transition-all cursor-pointer ${
                      isDone
                        ? 'bg-status-success/10 border-status-success/25'
                        : isCurrent
                        ? 'bg-status-warning/10 border-status-warning/35 shadow-sm hover:bg-status-warning/15'
                        : 'bg-surface-elevated border-surface-border hover:border-status-warning/25'
                    }`}
                  >
                    {idx < steps.length - 1 && (
                      <ArrowRight className={`hidden lg:block absolute -right-3 top-1/2 -translate-y-1/2 w-4 h-4 z-10 ${
                        isDone ? 'text-status-success' : 'text-surface-strong'
                      }`} />
                    )}
                    <div className="flex items-center justify-between w-full mb-3">
                      <span className={`text-[11px] font-bold uppercase tracking-wider ${
                        isDone ? 'text-status-success' : isCurrent ? 'text-status-warning' : 'text-content-muted'
                      }`}>
                        Step {s.step}
                      </span>
                      {isDone && <CheckCircle2 className="w-4 h-4 text-status-success shrink-0" />}
                      {isCurrent && <Play className="w-3.5 h-3.5 text-status-warning fill-current animate-pulse shrink-0" />}
                    </div>
                    <span className={`font-mono text-sm font-bold mb-2 break-words ${
                      isDone ? 'text-status-success' : isCurrent ? 'text-content-primary' : 'text-content-secondary'
                    }`}>
                      {s.action}
                    </span>
                    <span className="text-xs text-content-secondary mt-auto leading-relaxed">
                      {s.role}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live simulated Git output log */}
          <div className="rounded-2xl overflow-hidden border border-surface-border bg-surface-raised">
            <div className="px-4 py-2.5 bg-surface-inset border-b border-surface-border text-[11px] font-mono text-content-secondary">
              Pipeline execution log
            </div>
            <div className="p-4 font-mono text-xs space-y-1.5 min-h-[92px] max-h-[180px] overflow-y-auto">
              {!log.length ? (
                <p className="text-content-muted">Run step 1 to record output here.</p>
              ) : (
                log.slice(-6).map((entry, idx) => (
                  <p key={idx} className="text-content-secondary">
                    <span className="text-status-success font-bold">✓ D{entry.day}</span>{' '}
                    <span className="text-content-primary font-semibold">$ {entry.action}</span>{' '}
                    <span className="text-content-muted">— {entry.role}</span>
                  </p>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </TrackShell>
  );
}
