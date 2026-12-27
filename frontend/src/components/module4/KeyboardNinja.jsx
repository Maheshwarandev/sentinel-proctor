import React, { useEffect, useState } from 'react';
import { Activity, Check, ChevronRight } from 'lucide-react';
import { track1_days } from '../../data/devSurvivalData';
import { DayProgressStrip, TrackComplete, TrackShell } from './shared';

const drillKeys = [...new Set(track1_days.flatMap(day => day.shortcuts.map(step => step.targetKey.toLowerCase())))].sort();

function formatCombo(key, mods) {
  const parts = [];
  if (mods.ctrl) parts.push('Ctrl');
  if (mods.alt) parts.push('Alt');
  if (mods.shift) parts.push('Shift');
  if (key) parts.push(key.length === 1 ? key.toUpperCase() : key);
  return parts.join(' + ');
}

export default function KeyboardNinja({ day, setDay, index, setIndex, onBack, onNext }) {
  const [modifiers, setModifiers] = useState({});
  const [shortcutError, setShortcutError] = useState('');
  const [lastFeedback, setLastFeedback] = useState(null);
  const [lastCombo, setLastCombo] = useState('');
  const isComplete = day > track1_days.length;
  const currentDay = track1_days[Math.min(day - 1, track1_days.length - 1)];
  const current = currentDay?.shortcuts?.[index];

  const checkShortcut = (key, mods) => {
    if (!current || isComplete) return;
    const combo = formatCombo(key, mods);
    setLastCombo(combo);
    if (key !== current.targetKey.toLowerCase() || ['ctrl', 'alt', 'shift'].some(m => Boolean(current[m + 'Key']) !== Boolean(mods[m]))) {
      setLastFeedback(null);
      setShortcutError(`Pressed ${combo || 'key'} — try ${current.hint}.`);
      return;
    }
    const next = currentDay.shortcuts[index + 1];
    if (index + 1 >= currentDay.shortcuts.length) {
      setLastFeedback(`✓ ${current.title} completed — Day ${day} finished!`);
      setDay(d => d + 1);
      setIndex(0);
    } else {
      setLastFeedback(`✓ ${current.title} completed — now try ${next.title}!`);
      setIndex(i => i + 1);
    }
    setShortcutError('');
    setModifiers({});
  };

  // Silent capture-phase shield so browser/OS shortcuts do not hijack practice drills.
  useEffect(() => {
    if (isComplete) return undefined;
    const blockedPlainKeys = new Set([
      'tab', 'backspace', 'delete', 'home', 'end', 'pageup', 'pagedown',
      'arrowup', 'arrowdown', 'arrowleft', 'arrowright',
      'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10', 'f11', 'f12'
    ]);
    const handleKeyDown = e => {
      const key = e.key.toLowerCase();
      const hasMod = e.ctrlKey || e.metaKey || e.altKey;
      if (hasMod || blockedPlainKeys.has(key) || drillKeys.includes(key)) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (['control', 'shift', 'alt', 'meta'].includes(key) || e.repeat) return;
      checkShortcut(key, { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey, alt: e.altKey });
    };
    const blockEvent = e => { e.preventDefault(); e.stopPropagation(); };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    document.addEventListener('copy', blockEvent, { capture: true });
    document.addEventListener('cut', blockEvent, { capture: true });
    document.addEventListener('paste', blockEvent, { capture: true });
    document.addEventListener('contextmenu', blockEvent, { capture: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      document.removeEventListener('copy', blockEvent, { capture: true });
      document.removeEventListener('cut', blockEvent, { capture: true });
      document.removeEventListener('paste', blockEvent, { capture: true });
      document.removeEventListener('contextmenu', blockEvent, { capture: true });
    };
  }, [day, index, isComplete]);

  return (
    <TrackShell
      trackId={1}
      day={day}
      maxDays={track1_days.length}
      dayTitle={isComplete ? 'Mastered' : currentDay?.title}
      badgeText={isComplete ? '6/6 days' : `${index + 1}/${currentDay?.shortcuts?.length || 5}`}
      ariaLabel="Keyboard Ninja Terminal"
      onBack={onBack}
    >
      {isComplete ? (
        <TrackComplete trackId={1} onBack={onBack} onNext={onNext} nextLabel="Open Terminal Rookie" />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DayProgressStrip day={day} maxDays={track1_days.length} trackId={1} />
            <span className="text-xs text-content-secondary font-medium">
              Day {day}: {currentDay?.title}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <aside className="lg:col-span-4 crm-card p-4 space-y-2">
              <div className="flex items-center justify-between px-1 pb-2 border-b border-surface-border">
                <span className="text-[11px] font-bold uppercase tracking-widest text-content-muted">Commands</span>
                <span className="text-[11px] font-mono text-content-secondary">
                  {index}/{currentDay?.shortcuts?.length || 5} done
                </span>
              </div>
              <div className="space-y-1.5">
                {currentDay?.shortcuts?.map((sc, idx) => {
                  const isCleared = index > idx;
                  const isCurrent = index === idx;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        setIndex(idx);
                        setShortcutError('');
                        setLastFeedback(null);
                        setLastCombo('');
                        setModifiers({});
                      }}
                      className={`crm-control w-full p-3 rounded-xl flex items-center gap-3 text-left border transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-accent-muted border-accent-border shadow-sm'
                          : isCleared
                          ? 'bg-status-success/10 border-status-success/25 hover:bg-status-success/15'
                          : 'bg-surface-elevated border-surface-border hover:bg-accent-muted hover:border-accent-border'
                      }`}
                    >
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold border ${
                        isCleared
                          ? 'bg-status-success/15 border-status-success/30 text-status-success'
                          : isCurrent
                          ? 'crm-primary border-transparent'
                          : 'bg-surface-base border-surface-border text-content-secondary'
                      }`}>
                        {isCleared ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm font-semibold truncate ${isCleared ? 'text-status-success' : 'text-content-primary'}`}>
                          {sc.title}
                        </span>
                        {isCurrent && (
                          <span className="block text-[11px] font-mono text-accent mt-0.5">{sc.hint}</span>
                        )}
                      </span>
                      {isCurrent && <ChevronRight className="w-4 h-4 text-accent shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </aside>

            <div className="lg:col-span-8 space-y-4">
              <div className="crm-card p-5 sm:p-8 flex flex-col items-center text-center">
                <span className="crm-badge crm-active mb-3 font-mono">
                  <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                  Command {index + 1} of {currentDay?.shortcuts?.length || 5}
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-content-primary mb-2">
                  {current?.title}
                </h2>
                <p className="text-sm sm:text-base text-content-secondary max-w-lg mb-5">
                  {current?.scenario}
                </p>
                <p className="text-accent mb-6 text-sm font-semibold bg-accent-muted px-4 py-1.5 rounded-full border border-accent-border font-mono">
                  {current?.hint}
                </p>

                <div className="flex flex-wrap justify-center items-center gap-3 mb-5">
                  {current?.ctrlKey && (
                    <kbd className="px-5 py-3 rounded-xl text-lg font-mono font-bold border-b-4 bg-surface-elevated border-surface-strong text-content-primary">Ctrl</kbd>
                  )}
                  {current?.shiftKey && (
                    <kbd className="px-5 py-3 rounded-xl text-lg font-mono font-bold border-b-4 bg-surface-elevated border-surface-strong text-content-primary">Shift</kbd>
                  )}
                  {current?.altKey && (
                    <kbd className="px-5 py-3 rounded-xl text-lg font-mono font-bold border-b-4 bg-surface-elevated border-surface-strong text-content-primary">Alt</kbd>
                  )}
                  {(current?.ctrlKey || current?.shiftKey || current?.altKey) && (
                    <span className="text-content-muted text-2xl mx-1">+</span>
                  )}
                  <kbd className="px-6 py-3 rounded-xl text-2xl font-mono font-bold border-b-4 uppercase bg-surface-elevated border-surface-strong text-content-primary">
                    {current?.targetKey?.toUpperCase()}
                  </kbd>
                </div>

                {lastFeedback && (
                  <p role="status" className="text-status-success bg-status-success/10 border border-status-success/25 rounded-xl px-4 py-2 text-xs font-semibold mb-3">
                    {lastFeedback}
                  </p>
                )}
                {shortcutError && (
                  <p role="alert" className="text-status-danger bg-status-danger/10 border border-status-danger/25 rounded-xl px-4 py-2 text-xs font-semibold mb-3">
                    {shortcutError}
                  </p>
                )}
                {lastCombo && !shortcutError && !lastFeedback && (
                  <p className="text-[11px] font-mono text-content-muted mb-2">Last input: {lastCombo}</p>
                )}

                <p className="text-content-secondary text-xs mt-1">
                  Press the shortcut on your keyboard, or tap modifiers + key below.
                </p>

                <div className="flex flex-wrap gap-2 justify-center mt-4">
                  {['ctrl', 'alt', 'shift'].map(m => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={Boolean(modifiers[m])}
                      className={modifiers[m]
                        ? 'crm-control px-4 py-2 text-xs font-bold crm-primary'
                        : 'crm-control crm-secondary px-4 py-2 text-xs font-bold bg-surface-inset border border-surface-border text-content-primary'}
                      onClick={() => { setModifiers(prev => ({ ...prev, [m]: !prev[m] })); setShortcutError(''); }}
                    >
                      {m.toUpperCase()}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-1.5 justify-center mt-3 max-w-xl">
                  {drillKeys.map(k => (
                    <button
                      key={k}
                      type="button"
                      className="crm-control min-w-10 border border-surface-border bg-surface-elevated px-2.5 py-2 text-xs font-mono font-semibold hover:bg-accent-muted hover:text-accent"
                      onClick={() => checkShortcut(k, modifiers)}
                    >
                      {k.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-surface-raised border border-surface-border p-4 sm:p-5 flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-lg bg-accent-muted border border-accent-border flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4 text-accent" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-accent text-[11px] uppercase tracking-wider mb-1">Behind The Scenes</h4>
                  <p className="text-content-secondary text-sm leading-relaxed">{current?.explanation}</p>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </TrackShell>
  );
}
