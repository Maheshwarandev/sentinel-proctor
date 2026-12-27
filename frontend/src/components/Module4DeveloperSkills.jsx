import React, { useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Trophy, Zap } from 'lucide-react';
import { useForensics } from '../context/ForensicContext';
import {
  track1_days, track2_days, track3_days,
  track4_days, track5_days
} from '../data/devSurvivalData';
import { TRACK_META } from './module4/shared';
import KeyboardNinja from './module4/KeyboardNinja';
import TerminalRookie from './module4/TerminalRookie';
import FileArchitect from './module4/FileArchitect';
import CrashDoctor from './module4/CrashDoctor';
import GitFactory from './module4/GitFactory';

const usePersisted = (key, initial) => {
  const { drillProgress, saveDrill } = useForensics();
  const [pending, setPending] = useState(null);
  const latest = useRef();
  const val = pending?.value ?? (drillProgress[key] ?? initial);
  latest.current = val;
  return [
    val,
    next => {
      const value = typeof next === 'function' ? next(latest.current) : next;
      latest.current = value;
      const update = { value };
      setPending(update);
      saveDrill({ [key]: value }).finally(() =>
        setPending(current => (current === update ? null : current))
      );
    }
  ];
};

const TRACK_DAYS = {
  1: track1_days,
  2: track2_days,
  3: track3_days,
  4: track4_days,
  5: track5_days
};

export function Module4DeveloperSkills({ onClose, onComplete }) {
  const { tasks } = useForensics();
  const alreadySubmitted = tasks.some(
    t => t.moduleId === 4 && ['SUBMITTED', 'VERIFIED'].includes(t.status)
  );

  const [t1Day, setT1Day] = usePersisted('mod4_t1Day', 1);
  const [t2Day, setT2Day] = usePersisted('mod4_t2Day', 1);
  const [t3Day, setT3Day] = usePersisted('mod4_t3Day', 1);
  const [t4Day, setT4Day] = usePersisted('mod4_t4Day', 1);
  const [t5Day, setT5Day] = usePersisted('mod4_t5Day', 1);

  const [t1Index, setT1Index] = usePersisted('mod4_t1Index', 0);
  const [t2Index, setT2Index] = usePersisted('mod4_t2Index', 0);
  const [t3Solved, setT3Solved] = usePersisted('mod4_t3Solved', []);
  const [t4Killed, setT4Killed] = usePersisted('mod4_t4Killed', []);
  const [t5Step, setT5Step] = usePersisted('mod4_t5Step', 0);

  // 0 = Hub grid of 5 standalone modules; 1..5 = mount ONLY that standalone track.
  const [activeTrack, setActiveTrack] = useState(0);

  const trackState = [
    { id: 1, day: t1Day, maxDay: track1_days.length },
    { id: 2, day: t2Day, maxDay: track2_days.length },
    { id: 3, day: t3Day, maxDay: track3_days.length },
    { id: 4, day: t4Day, maxDay: track4_days.length },
    { id: 5, day: t5Day, maxDay: track5_days.length }
  ];

  const completedTracks = trackState.filter(t => t.day > t.maxDay).map(t => t.id);
  const totalItems = trackState.reduce((sum, t) => sum + t.maxDay, 0);
  const doneItems = trackState.reduce((sum, t) => sum + Math.min(t.day - 1, t.maxDay), 0);
  const masteryPercent = Math.round((doneItems / totalItems) * 100);
  const isAllComplete = completedTracks.length === 5;

  const handleSubmit = () => {
    if (!doneItems || alreadySubmitted) return;
    onComplete?.({
      tracksCleared: completedTracks.length,
      masteryPercent,
      score: `${masteryPercent}%`,
      trackName: 'Developer & OS Survival',
      submissionText: `Candidate completed OS workstation drills across 5 disciplines (Keyboard Ninja Day ${t1Day}, Terminal Rookie Day ${t2Day}, File Architect Day ${t3Day}, Crash Doctor Day ${t4Day}, Git Factory Day ${t5Day}) with ${masteryPercent}% curriculum mastery.`
    });
  };

  if (activeTrack === 1) {
    return (
      <KeyboardNinja
        day={t1Day}
        setDay={setT1Day}
        index={t1Index}
        setIndex={setT1Index}
        onBack={() => setActiveTrack(0)}
        onNext={() => setActiveTrack(2)}
      />
    );
  }
  if (activeTrack === 2) {
    return (
      <TerminalRookie
        day={t2Day}
        setDay={setT2Day}
        index={t2Index}
        setIndex={setT2Index}
        onBack={() => setActiveTrack(0)}
        onNext={() => setActiveTrack(3)}
      />
    );
  }
  if (activeTrack === 3) {
    return (
      <FileArchitect
        day={t3Day}
        setDay={setT3Day}
        solved={t3Solved}
        setSolved={setT3Solved}
        onBack={() => setActiveTrack(0)}
        onNext={() => setActiveTrack(4)}
      />
    );
  }
  if (activeTrack === 4) {
    return (
      <CrashDoctor
        day={t4Day}
        setDay={setT4Day}
        killed={t4Killed}
        setKilled={setT4Killed}
        onBack={() => setActiveTrack(0)}
        onNext={() => setActiveTrack(5)}
      />
    );
  }
  if (activeTrack === 5) {
    return (
      <GitFactory
        day={t5Day}
        setDay={setT5Day}
        step={t5Step}
        setStep={setT5Step}
        onBack={() => setActiveTrack(0)}
        onSubmit={handleSubmit}
        submitDisabled={!doneItems || alreadySubmitted}
      />
    );
  }

  return (
    <div className="w-full min-h-screen bg-surface-base text-content-primary font-sans overflow-y-auto">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Clean Module 4 Hub Header */}
        <header className="crm-card p-5 sm:p-6 bg-gradient-to-r from-surface-raised via-surface-raised to-accent/10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-accent-muted border border-accent-border flex items-center justify-center shadow-card shrink-0">
                <Zap className="w-6 h-6 text-accent" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-page text-content-primary tracking-tight">Developer Survival</h1>
                  <span className="crm-badge crm-info font-mono">{doneItems}/{totalItems} days</span>
                </div>
                <p className="text-xs sm:text-sm text-content-secondary mt-0.5">
                  {completedTracks.length}/5 disciplines mastered · {masteryPercent}% total mastery
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="hidden sm:block w-32">
                <div className="w-full bg-surface-inset rounded-full h-2 overflow-hidden border border-surface-border">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-accent-fill to-emerald-500 transition-all duration-700"
                    style={{ width: `${masteryPercent}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                disabled={!doneItems || alreadySubmitted}
                onClick={handleSubmit}
                className="crm-control crm-primary px-4 sm:px-5 py-2.5 font-bold shadow-card text-sm flex items-center gap-2 whitespace-nowrap disabled:opacity-45"
                title="Submit your Developer OS drills for supervisor audit"
              >
                <Trophy className="w-4 h-4 shrink-0" />
                {isAllComplete ? 'COMPLETE DISCIPLINE' : 'SUBMIT WORKSTATION AUDIT'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="crm-control crm-secondary px-4 py-2.5 bg-surface-elevated border border-surface-border text-sm font-semibold whitespace-nowrap shrink-0"
              >
                Close
              </button>
            </div>
          </div>
        </header>

        {/* 5 Standalone Module Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-label="Developer Survival modules">
          {trackState.map(tab => {
            const meta = TRACK_META[tab.id];
            const Icon = meta.icon;
            const isDone = tab.day > tab.maxDay;
            const progress = Math.min(tab.day - 1, tab.maxDay);
            const pct = Math.round((progress / tab.maxDay) * 100);
            const dayData = TRACK_DAYS[tab.id][Math.min(tab.day - 1, tab.maxDay - 1)];

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTrack(tab.id)}
                className="crm-card p-5 sm:p-6 text-left flex flex-col gap-4 group cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3 w-full">
                  <div className={`w-12 h-12 rounded-xl ${meta.accentBg} border ${meta.accentBorder} flex items-center justify-center shrink-0`}>
                    <Icon className={`w-6 h-6 ${meta.accentText}`} />
                  </div>
                  <span className={`crm-badge ${isDone ? 'crm-success' : progress > 0 ? 'crm-active' : meta.badgeClass}`}>
                    {isDone ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" /> Mastered
                      </>
                    ) : (
                      `${progress}/${tab.maxDay} days`
                    )}
                  </span>
                </div>

                <div className="space-y-1 w-full">
                  <h2 className="text-base font-bold text-content-primary group-hover:text-accent transition-colors flex items-center justify-between gap-2">
                    <span>{meta.label}</span>
                    <ArrowRight className="w-4 h-4 text-content-muted group-hover:text-accent group-hover:translate-x-1 transition-all shrink-0" />
                  </h2>
                  <p className="text-xs text-content-secondary">{meta.tagline}</p>
                  {!isDone && dayData && (
                    <p className="text-[11px] font-mono text-content-muted pt-1 truncate">
                      Next: Day {tab.day} — {dayData.title}
                    </p>
                  )}
                </div>

                <div className="mt-auto pt-1 w-full">
                  <div className="flex justify-between text-[11px] text-content-secondary font-medium mb-1.5">
                    <span>Progress</span>
                    <span className="font-mono">{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-surface-inset overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${isDone ? 'bg-emerald-500' : meta.barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      </div>
    </div>
  );
}
