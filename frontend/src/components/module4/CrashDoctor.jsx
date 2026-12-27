import React, { useState } from 'react';
import { Activity, AlertTriangle, Cpu, Sparkles } from 'lucide-react';
import { track4_days } from '../../data/devSurvivalData';
import { DayProgressStrip, TrackComplete, TrackShell } from './shared';

const needsIntervention = proc => proc.isHung || /^kill process/i.test(proc.recommendation);

function ScenarioPractice() {
  const [scenario, setScenario] = useState(null);
  const [choice, setChoice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  async function create() {
    setBusy(true);
    setProblem('');
    try {
      const response = await fetch('/api/tasks/module4/generate-case', { method: 'POST' });
      const result = await response.json();
      if (!response.ok || !result.case) throw new Error();
      setScenario(result.case);
      setChoice(null);
    } catch {
      setProblem('Could not load a scenario. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="crm-card p-4 sm:p-5 text-sm space-y-3 break-words">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-accent shrink-0" />
          <h3 className="font-bold text-sm text-content-primary">Troubleshooting practice</h3>
          <span className="crm-badge crm-info">Ungraded</span>
        </div>
        <button
          type="button"
          disabled={busy}
          className="crm-control crm-secondary px-3.5 py-1.5 text-xs font-semibold border border-surface-border bg-surface-elevated disabled:opacity-50"
          onClick={create}
        >
          {busy ? 'Loading…' : scenario ? 'Another scenario' : 'Start scenario'}
        </button>
      </div>
      {problem && <p role="alert" className="text-status-danger text-xs font-medium">{problem}</p>}
      {scenario && (
        <div className="space-y-3 pt-2 border-t border-surface-border">
          <p className="text-xs text-accent font-medium">{scenario.source === 'gemini-ai' ? 'Gemini' : 'Local scenario'}</p>
          <p className="font-bold text-content-primary">{scenario.title}</p>
          <p className="text-content-secondary">{scenario.scenario}</p>
          <p className="font-medium text-content-primary">{scenario.diagnosticQuestion}</p>
          <div className="grid sm:grid-cols-2 gap-2">
            {scenario.options.map((option, index) => (
              <button
                type="button"
                key={index}
                disabled={busy}
                onClick={() => setChoice(index)}
                className={`crm-control p-3 text-left text-xs sm:text-sm border transition-all ${
                  choice === index
                    ? 'crm-primary border-transparent'
                    : 'bg-surface-elevated border-surface-border hover:bg-accent-muted'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
          {choice !== null && (
            <p role="status" className={`text-xs font-semibold rounded-xl px-3.5 py-2 border ${
              scenario.correctIndex === choice
                ? 'bg-status-success/10 text-status-success border-status-success/25'
                : 'bg-status-warning/10 text-status-warning border-status-warning/25'
            }`}>
              {scenario.correctIndex === choice ? 'Correct. ' : 'Try again. '}
              {scenario.explanation}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default function CrashDoctor({ day, setDay, killed, setKilled, onBack, onNext }) {
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const isComplete = day > track4_days.length;
  const currentDay = track4_days[Math.min(day - 1, track4_days.length - 1)];
  const processes = currentDay?.processes || [];
  const totalTargets = processes.filter(needsIntervention).length;
  const remaining = Math.max(0, totalTargets - killed.length);
  const highCpuCount = processes.filter(p => !killed.includes(p.pid) && p.cpuPercent > 80).length;

  const handleKill = pid => {
    const proc = processes.find(p => p.pid === pid);
    if (!proc) return;
    if (needsIntervention(proc)) {
      const nextKilled = [...killed, pid];
      setError('');
      if (nextKilled.length >= totalTargets) {
        setFeedback(`✓ Terminated ${proc.name} — Day ${day} resolved!`);
        setDay(d => d + 1);
        setKilled([]);
      } else {
        setFeedback(`✓ Terminated ${proc.name}. ${totalTargets - nextKilled.length} remaining.`);
        setKilled(nextKilled);
      }
    } else {
      setFeedback('');
      setError(`Don't kill ${proc.name}! It's a critical system process.`);
    }
  };

  return (
    <TrackShell
      trackId={4}
      day={day}
      maxDays={track4_days.length}
      dayTitle={isComplete ? 'Mastered' : currentDay?.title}
      badgeText={isComplete ? '6/6 days' : `${remaining} left`}
      ariaLabel="Crash Doctor Process Monitor"
      onBack={onBack}
    >
      {isComplete ? (
        <TrackComplete trackId={4} onBack={onBack} onNext={onNext} nextLabel="Open Git Factory" />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DayProgressStrip day={day} maxDays={track4_days.length} trackId={4} />
            <span className="text-xs text-content-secondary font-medium">
              {currentDay?.scenario}
            </span>
          </div>

          {/* Mini system health KPI row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Processes', value: processes.length, tone: 'text-content-primary' },
              { label: 'High CPU', value: highCpuCount, tone: highCpuCount ? 'text-status-warning' : 'text-status-success' },
              { label: 'Threats Left', value: remaining, tone: remaining ? 'text-status-danger' : 'text-status-success' },
              { label: 'Terminated', value: killed.length, tone: 'text-accent' }
            ].map(stat => (
              <div key={stat.label} className="crm-card px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-content-muted">{stat.label}</p>
                <p className={`text-xl font-bold font-mono mt-0.5 ${stat.tone}`}>{stat.value}</p>
              </div>
            ))}
          </div>

          {feedback && (
            <div role="status" className="bg-status-success/10 text-status-success border border-status-success/25 rounded-xl px-4 py-2.5 text-xs font-semibold">
              {feedback}
            </div>
          )}
          {error && (
            <div role="alert" className="bg-status-danger/10 text-status-danger border border-status-danger/25 rounded-xl px-4 py-2.5 text-sm flex items-center gap-2 animate-shake">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Task Manager Table */}
          <div className="rounded-2xl overflow-hidden border border-surface-border shadow-card bg-surface-card">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-surface-inset border-b border-surface-border">
              <span className="text-xs font-mono text-content-secondary flex items-center gap-2">
                <Activity className="w-3.5 h-3.5 text-status-danger" />
                Task Manager — {processes.length} processes
              </span>
              <span className="crm-badge crm-danger font-mono">
                {remaining === 1 ? '1 threat remaining' : `${remaining} threats remaining`}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="crm-processes w-full text-left text-sm">
                <thead className="bg-surface-elevated text-content-muted text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Process</th>
                    <th className="px-4 py-3 w-20">PID</th>
                    <th className="px-4 py-3 w-28">CPU</th>
                    <th className="px-4 py-3 w-28">Memory</th>
                    <th className="px-4 py-3 w-32">Status</th>
                    <th className="px-4 py-3 w-28 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {processes.map(proc => {
                    const isKilled = killed.includes(proc.pid);
                    return (
                      <tr
                        key={proc.pid}
                        className={`crm-row border-t border-surface-border ${
                          isKilled ? 'opacity-40' : proc.isHung ? 'bg-status-danger/5' : ''
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <Cpu className={`w-4 h-4 shrink-0 ${proc.isHung ? 'text-status-danger' : 'text-content-muted'}`} />
                            <span className="font-mono text-xs font-bold text-content-primary">{proc.name}</span>
                            {proc.isHung && !isKilled && (
                              <span className="crm-badge crm-danger animate-pulse">HUNG</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-content-secondary">{proc.pid}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-12 h-1.5 rounded-full bg-surface-inset overflow-hidden">
                              <div
                                className={`h-full rounded-full ${proc.cpuPercent > 80 ? 'bg-rose-500' : proc.cpuPercent > 50 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                style={{ width: `${Math.min(proc.cpuPercent, 100)}%` }}
                              />
                            </div>
                            <span className={`text-xs font-mono font-bold ${proc.cpuPercent > 80 ? 'text-status-danger' : 'text-content-secondary'}`}>
                              {proc.cpuPercent}%
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-xs font-mono font-bold ${proc.ramMB > 2000 ? 'text-status-danger' : 'text-content-secondary'}`}>
                            {proc.ramMB} MB
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {isKilled ? (
                            <span className="crm-badge line-through">Terminated</span>
                          ) : proc.isHung ? (
                            <span className="crm-badge crm-danger">Not Responding</span>
                          ) : (
                            <span className="crm-badge crm-success">Running</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={isKilled}
                            onClick={() => handleKill(proc.pid)}
                            className="crm-control px-3 py-1.5 text-xs font-bold bg-status-danger/10 text-status-danger border border-status-danger/25 hover:bg-status-danger/15 disabled:opacity-25 cursor-pointer whitespace-nowrap"
                          >
                            End Task
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <ScenarioPractice />
        </>
      )}
    </TrackShell>
  );
}
