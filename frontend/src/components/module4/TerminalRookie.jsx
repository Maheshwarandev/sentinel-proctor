import React, { useEffect, useRef, useState } from 'react';
import { Check, CornerDownLeft, RotateCcw, Terminal } from 'lucide-react';
import { track2_days } from '../../data/devSurvivalData';
import { DayProgressStrip, TrackComplete, TrackShell } from './shared';

export default function TerminalRookie({ day, setDay, index, setIndex, onBack, onNext }) {
  const [history, setHistory] = useState([]);
  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState([]);
  const [histPos, setHistPos] = useState(-1);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  const isComplete = day > track2_days.length;
  const currentDay = track2_days[Math.min(day - 1, track2_days.length - 1)];
  const current = currentDay?.challenges?.[index];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  const handleSubmit = e => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || !current) return;
    setCmdHistory(prev => [trimmed, ...prev.slice(0, 29)]);
    setHistPos(-1);

    const nextLog = [...history, { type: 'input', text: `${current.prompt} ${trimmed}` }];
    if (current.validRegex.test(trimmed)) {
      nextLog.push({ type: 'success', text: current.outputSuccess });
      if (index + 1 >= currentDay.challenges.length) {
        nextLog.push({ type: 'info', text: `✓ Day ${day} complete! Loading next day...` });
        setDay(d => d + 1);
        setIndex(0);
      } else {
        setIndex(i => i + 1);
      }
    } else {
      nextLog.push({ type: 'error', text: `Command not recognized. Hint: ${current.hint}` });
    }
    setHistory(nextLog);
    setInput('');
  };

  const handleKeyDown = e => {
    if (e.key === 'ArrowUp' && cmdHistory.length) {
      e.preventDefault();
      const nextPos = Math.min(histPos + 1, cmdHistory.length - 1);
      setHistPos(nextPos);
      setInput(cmdHistory[nextPos]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextPos = Math.max(histPos - 1, -1);
      setHistPos(nextPos);
      setInput(nextPos === -1 ? '' : cmdHistory[nextPos]);
    }
  };

  return (
    <TrackShell
      trackId={2}
      day={day}
      maxDays={track2_days.length}
      dayTitle={isComplete ? 'Mastered' : currentDay?.title}
      badgeText={isComplete ? '6/6 days' : `${index + 1}/${currentDay?.challenges?.length || 4}`}
      ariaLabel="Terminal Rookie Console"
      onBack={onBack}
    >
      {isComplete ? (
        <TrackComplete trackId={2} onBack={onBack} onNext={onNext} nextLabel="Open File Architect" />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DayProgressStrip day={day} maxDays={track2_days.length} trackId={2} />
            <span className="text-xs text-content-secondary font-medium">
              Task {index + 1} of {currentDay?.challenges?.length || 4} — {current?.task}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Clickable objectives manual */}
            <aside className="lg:col-span-4 crm-card p-4 space-y-2">
              <div className="flex items-center justify-between px-1 pb-2 border-b border-surface-border">
                <span className="text-[11px] font-bold uppercase tracking-widest text-content-muted">Objectives</span>
                <span className="text-[11px] font-mono text-content-secondary">
                  {index}/{currentDay?.challenges?.length || 4} done
                </span>
              </div>
              <div className="space-y-1.5">
                {currentDay?.challenges?.map((c, i) => {
                  const done = i < index;
                  const active = i === index;
                  return (
                    <div
                      key={i}
                      className={`p-3 rounded-xl border transition-colors ${
                        active
                          ? 'bg-status-success/10 border-status-success/25 shadow-sm'
                          : done
                          ? 'bg-surface-elevated/70 border-surface-border opacity-75'
                          : 'bg-surface-elevated border-surface-border'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 mb-1">
                        <span className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0 border ${
                          done
                            ? 'bg-status-success/15 border-status-success/30 text-status-success'
                            : active
                            ? 'crm-approve border-transparent'
                            : 'bg-surface-base border-surface-border text-content-muted'
                        }`}>
                          {done ? <Check className="w-3.5 h-3.5" /> : i + 1}
                        </span>
                        <code className={`font-mono text-xs font-bold truncate ${active ? 'text-status-success' : 'text-content-primary'}`}>
                          {c.hint}
                        </code>
                      </div>
                      <p className="text-content-secondary text-xs leading-relaxed pl-8">{c.task}</p>
                      {active && (
                        <button
                          type="button"
                          onClick={() => { setInput(c.hint); inputRef.current?.focus(); }}
                          className="crm-control mt-2 ml-8 px-2.5 py-1 text-[11px] font-semibold bg-surface-raised border border-surface-border hover:bg-status-success/10 hover:text-status-success"
                        >
                          Insert hint
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* Interactive CLI Console */}
            <div className="lg:col-span-8 flex flex-col rounded-2xl overflow-hidden border border-status-success/30 shadow-card min-h-[420px] bg-surface-raised">
              <div className="flex items-center justify-between gap-2 px-4 py-3 bg-surface-inset border-b border-surface-border">
                <div className="flex items-center gap-2">
                  <div className="flex gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400/70" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400/70" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/70" />
                  </div>
                  <span className="text-[11px] text-content-secondary font-mono ml-2 flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-status-success" />
                    sentinel-terminal — bash
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => { setHistory([]); inputRef.current?.focus(); }}
                  className="crm-control px-2.5 py-1 text-[11px] font-semibold text-content-secondary hover:text-content-primary hover:bg-surface-elevated flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> Clear
                </button>
              </div>

              <div
                className="flex-1 p-4 sm:p-5 font-mono text-sm overflow-y-auto bg-surface-elevated space-y-1.5 cursor-text"
                onClick={() => inputRef.current?.focus()}
              >
                <p className="text-status-success text-xs mb-3">
                  Sentinel OS · Day {day} ({currentDay?.title}) — Type a command and press Enter. Use ↑/↓ for history.
                </p>
                {history.map((h, i) => (
                  <div
                    key={i}
                    className={`whitespace-pre-wrap break-words ${
                      h.type === 'error'
                        ? 'text-status-danger'
                        : h.type === 'success'
                        ? 'text-status-success'
                        : h.type === 'info'
                        ? 'text-accent font-bold'
                        : 'text-content-secondary'
                    }`}
                  >
                    {h.text}
                  </div>
                ))}
                <form onSubmit={handleSubmit} className="flex items-center gap-2 pt-2">
                  <span className="text-status-success shrink-0 font-semibold">{current?.prompt || 'C:\\>'}</span>
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Type command…"
                    className="min-w-0 flex-1 bg-transparent outline-none text-content-primary caret-emerald-500 placeholder:text-content-muted"
                    autoFocus
                    spellCheck={false}
                    autoComplete="off"
                  />
                  <button
                    type="submit"
                    className="crm-control crm-approve px-3 py-1.5 text-xs font-sans font-bold flex items-center gap-1 shrink-0"
                  >
                    <CornerDownLeft className="w-3.5 h-3.5" /> Run
                  </button>
                </form>
                <div ref={endRef} />
              </div>
            </div>
          </div>
        </>
      )}
    </TrackShell>
  );
}
