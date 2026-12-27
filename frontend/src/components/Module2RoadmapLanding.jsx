import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Lock,
  Unlock,
  CheckCircle2,
  Zap,
  Trophy,
  ChevronRight,
  Play,
  RotateCcw,
  Compass,
  Star,
  RefreshCw,
  Sliders,
  Calendar,
  Layers,
  Clock,
  AlertTriangle,
  ShieldCheck,
  X
} from 'lucide-react';
import { useForensics } from '../context/ForensicContext';

// The 3 Daily Core Disciplines (Pillars)
const CODING_PILLARS = [
  "Variables & Data Storage (let, const)",
  "Conditionals & Decisions (if, else)",
  "Loops & Repetitive Code (for, while)",
  "Functions & Reusable Logic",
  "Arrays & Data Lists ([0, 1, 2])",
  "String Manipulation & Quotes",
  "Boolean Flags & Comparison (true/false)",
  "Array Methods (.push, .length)",
  "Debugging & Console Messages (console.log)",
  "Simple Object Properties ({ key: val })"
];

const GRAMMAR_PILLARS = [
  "Present Simple & Daily Routines",
  "Past Simple & Yesterday's Tasks",
  "Future Intentions (will & going to)",
  "Present Continuous (am/is/are + ing)",
  "Prepositions of Place (in, on, at)",
  "Helping Verbs & Questions (do, does, did)",
  "Modal Verbs of Ability (can, could, should)",
  "Subject-Verb Agreement (is vs are)",
  "Articles & References (a, an, the)",
  "Sentence Conjunctions (and, but, because)"
];

const FLUENCY_PILLARS = [
  "Workplace Greetings & Introductions",
  "Asking for Help & Technical Support",
  "Confirming Deadlines & Task Schedules",
  "Explaining How Your Code Works",
  "Active Listening & Polite Agreement",
  "Professional Video Meeting Communication",
  "Reporting Completed Bug Fixes",
  "Handling Technical Clarification",
  "Writing Polite Email Closings",
  "Expressing Clear Professional Opinions"
];

// Generate 30 structured 3-Pillar Daily Sessions
export const MODULE_2_SESSIONS = Array.from({ length: 30 }, (_, idx) => {
  const day = idx + 1;
  const coding = CODING_PILLARS[(day - 1) % CODING_PILLARS.length];
  const grammar = GRAMMAR_PILLARS[(day - 1) % GRAMMAR_PILLARS.length];
  const fluency = FLUENCY_PILLARS[(day - 1) % FLUENCY_PILLARS.length];

  return {
    day,
    title: `Day ${day}: 3-Pillar Daily Practice`,
    category: "Daily Core",
    coding,
    grammar,
    fluency,
    focus: `Daily 3-Pillar Routine: Basic Coding (${coding}) • English Grammar (${grammar}) • Spoken Fluency (${fluency}).`,
    difficulty: day <= 10 ? "Beginner" : day <= 20 ? "Intermediate" : "Advanced",
    xp: 30 + day * 2
  };
});

export const Module2RoadmapLanding = ({
  onBack,
  onStartSession,
  duolingoTask,
  questionLimit = 50
}) => {
  const {
    module2UnlockedDay = 1,
    getModule2TimeStatus,
    module2WindowEnabled = true,
    module2AdminBypass = false,
    updateModule2AdminBypass
  } = useForensics();
  const {completedDays}=useForensics();
  const unlockedDay = Math.max(1, module2UnlockedDay);



  // Practice mode: allow opening any lesson freely for review
  const [practiceMode, setPracticeMode] = useState(false);
  const [filterMode, setFilterMode] = useState('ALL'); // 'ALL' | 'UNLOCKED'
  const [showLockedModal, setShowLockedModal] = useState(false);
  const [selectedLockedSession, setSelectedLockedSession] = useState(null);

  // 1-second live clock ticker for real-time countdown to 7:00 PM / 10:00 PM
  const [, setTimeTick] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setTimeTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const timeStatus = typeof getModule2TimeStatus === 'function'
    ? getModule2TimeStatus()
    : { isActive: true, isBypassed: false, isEnabled: false, formattedWindow: "7:00 PM – 10:00 PM", statusLabel: "ACTIVE", countdownOpen: "00:00:00", countdownClose: "00:00:00" };

  const isWindowActive = timeStatus.isActive || practiceMode;



  const handleLaunchSession = (session) => {
    const isCompleted = isSessionCompleted(session.day);
    // If completed or practice mode is on, candidate can always review
    if (isCompleted || practiceMode) {
      onStartSession?.({...session,practiceMode:true});
      return;
    }

    // Check if the current time window is active (7:00 PM – 10:00 PM)
    if (!isWindowActive) {
      setSelectedLockedSession(session);
      setShowLockedModal(true);
      return;
    }

    onStartSession?.(session);
  };

  const isSessionUnlocked = (day) => {
    if (practiceMode) return true;
    return day <= unlockedDay;
  };

  const isSessionCompleted = (day) => {
    return completedDays.includes(day);
  };

  const filteredSessions = MODULE_2_SESSIONS.filter(session => {
    if (filterMode === 'UNLOCKED') {
      return isSessionUnlocked(session.day);
    }
    return true;
  });

  const totalCompleted = completedDays.length;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-surface-base text-content-primary font-sans select-none">

      {/* Top Fixed Command Header */}
      <header className="sticky top-0 z-40 bg-surface-card backdrop-blur-xl border-b border-surface-border px-4 sm:px-8 py-3.5 shadow-card">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">

          {/* Back button */}
          <button
            type="button"
            onClick={onBack}
            className="crm-control flex items-center space-x-2 px-3.5 py-2 bg-surface-elevated hover:bg-accent-muted text-content-secondary hover:text-accent border border-surface-border transition-all cursor-pointer text-xs font-bold shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-accent" />
            <span className="hidden sm:inline">Back to Workstation</span>
            <span className="sm:hidden">Back</span>
          </button>

          {/* Center Brand / Module identity */}
          <div className="flex order-last lg:order-none w-full lg:w-auto items-center gap-2">
            <span className="p-1.5 rounded-lg bg-accent/10 border border-accent-border text-accent">
              <Zap className="w-4 h-4" />
            </span>
            <div>
              <div className="text-xs sm:text-sm font-semibold text-content-primary tracking-tight flex items-center gap-2">
                <span>Module 2: Daily 3-Pillar Learning Quest</span>
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-status-success/10 text-status-success font-mono text-[11px] font-bold border border-status-success/25">
                  ACTIVE: DAY {unlockedDay}
                </span>
              </div>
            </div>
          </div>

          {/* Candidate Quest Stats */}
          <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
            <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-accent/10 border border-accent-border text-accent text-xs font-bold font-mono">
              <Trophy className="w-3.5 h-3.5 text-accent" />
              <span>{totalCompleted}/30 COMPLETED</span>
            </div>
          </div>

        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-8 py-6 space-y-6 relative z-10">

        {/* ============================================================= */}
        {/* CANDIDATE QUEST BANNER: 3-PILLAR STRUCTURE & TODAY'S MISSION  */}
        {/* ============================================================= */}
        <div className="crm-card p-4 sm:p-5 shadow-card backdrop-blur-md">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">

            {/* Daily Pillars Explanation */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-accent/10 text-accent border border-accent-border text-[11px] font-mono font-bold">
                  <Layers className="w-3 h-3 text-accent" />
                  <span>DAILY 3-DISCIPLINE STRUCTURE</span>
                </span>

                {/* 7 PM - 10 PM Schedule Window Status Indicator */}
                {timeStatus.isActive ? (
                  <span className="inline-flex items-center space-x-1.5 px-3 py-0.5 rounded-full bg-status-success/10 text-status-success border border-status-success/25 text-[11px] font-mono font-bold animate-pulse">
                    <Clock className="w-3 h-3 text-status-success" />
                    <span>{timeStatus.isEnabled && !timeStatus.isBypassed ? timeStatus.formattedWindow+' · Closes in '+timeStatus.countdownClose : 'Open all day'}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1.5 px-3 py-0.5 rounded-full bg-status-warning/10 text-status-warning border border-status-warning/25 text-[11px] font-mono font-bold">
                    <Clock className="w-3 h-3 text-status-warning" />
                    <span>{timeStatus.formattedWindow} • OPENS IN {timeStatus.countdownOpen}</span>
                  </span>
                )}
              </div>

              <p className="text-xs text-content-secondary">
                Every daily lesson evaluates 3 foundational areas: Basic Coding, English Grammar, and Spoken Fluency.
              </p>

              {/* 3 Pillars Pills */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-status-success/10 border border-status-success/25 text-status-success text-xs font-semibold">
                  <span>💻</span>
                  <span>Basic Coding</span>
                </span>
                <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg crm-review border border-status-review/25 text-xs font-semibold">
                  <span>📖</span>
                  <span>English Grammar</span>
                </span>
                <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-accent/10 border border-accent-border text-accent text-xs font-semibold">
                  <span>🗣️</span>
                  <span>Spoken Fluency</span>
                </span>
              </div>
            </div>

            {/* Candidate Today Launch CTA */}
            <div className="flex items-center gap-3 shrink-0 bg-surface-elevated p-3 rounded-xl border border-accent-border">
              <div>
                <p className="text-[11px] text-content-secondary font-semibold uppercase tracking-wider">Today's Assigned Session</p>
                <p className="text-xs font-bold text-content-primary">Day {unlockedDay} Curriculum</p>
              </div>
              {isWindowActive ? (
                <button
                  type="button"
                  onClick={() => handleLaunchSession(MODULE_2_SESSIONS.find(s => s.day === unlockedDay) || MODULE_2_SESSIONS[0])}
                  className="crm-control px-4 py-2 crm-primary text-xs font-bold flex items-center space-x-1.5 cursor-pointer shadow-card transition-all hover:scale-105 active:scale-[0.98]"
                >
                  <Play className="w-3.5 h-3.5 fill-slate-950" />
                  <span>Start Day {unlockedDay} Quest</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleLaunchSession(MODULE_2_SESSIONS.find(s => s.day === unlockedDay) || MODULE_2_SESSIONS[0])}
                  className="crm-control px-4 py-2 bg-status-warning/10 hover:bg-status-warning/15 text-status-warning border border-status-warning/25 text-xs font-bold flex items-center space-x-1.5 cursor-pointer transition-all shadow-card active:scale-[0.98]"
                  title="Session is outside scheduled hours"
                >
                  <Lock className="w-3.5 h-3.5 text-status-warning" />
                  <span>Locked ({timeStatus.countdownOpen})</span>
                </button>
              )}
            </div>

          </div>
        </div>

        {/* ============================================================= */}
        {/* ROADMAP TOOLBAR: FILTERS & FRIENDLY PRACTICE MODE TOGGLE     */}
        {/* ============================================================= */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-surface-border pb-4">
          <div className="flex items-center space-x-2">
            <Compass className="w-4 h-4 text-accent" />
            <h2 className="text-base font-bold text-content-primary tracking-tight">
              Sequential 30-Day Path (3-Pillar Everyday)
            </h2>
            <span className="text-xs text-content-secondary font-mono">
              ({filteredSessions.length} visible)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Filter Pills */}
            <div className="flex items-center bg-surface-elevated p-1 rounded-xl border border-surface-border text-xs">
              <button
                type="button"
                onClick={() => setFilterMode('ALL')}
                className={`crm-control px-3 py-1.5 font-bold transition-all cursor-pointer ${
                  filterMode === 'ALL'
                    ? 'bg-surface-inset text-content-primary shadow-sm'
                    : 'text-content-secondary hover:text-content-primary'
                }`}
              >
                All 30 Days
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('UNLOCKED')}
                className={`crm-control px-3 py-1.5 font-bold transition-all cursor-pointer ${
                  filterMode === 'UNLOCKED'
                    ? 'bg-accent/10 text-accent border border-accent-border'
                    : 'text-content-secondary hover:text-content-primary'
                }`}
              >
                Unlocked Only ({unlockedDay})
              </button>
            </div>

            {/* User-Friendly Practice Mode Override Switch */}
            <button
              type="button"
              onClick={() => setPracticeMode(!practiceMode)}
              className={`crm-control px-3 py-1.5 border text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer ${
                practiceMode
                  ? 'bg-status-success/10 border-status-success/25 text-status-success shadow-card'
                  : 'bg-surface-elevated border-surface-border text-content-secondary hover:text-content-primary'
              }`}
              title="Practice any day freely without waiting"
            >
              {practiceMode ? <Unlock className="w-3.5 h-3.5 text-status-success" /> : <Lock className="w-3.5 h-3.5 text-content-secondary" />}
              <span>{practiceMode ? 'Practice Mode: All Unlocked ✓' : 'Practice Any Day'}</span>
            </button>
          </div>
        </div>

        {/* ============================================================= */}
        {/* SEQUENTIAL DAY-BY-DAY ROADMAP GRID (1 TO 30)                 */}
        {/* ============================================================= */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSessions.map((session) => {
            const unlocked = isSessionUnlocked(session.day);
            const completed = isSessionCompleted(session.day);
            const isCurrentToday = session.day === unlockedDay && !completed;

            return (
              <div
                key={session.day}
                className={`group rounded-2xl border p-5 flex flex-col justify-between transition-all duration-200 relative overflow-hidden ${
                  isCurrentToday
                    ? 'bg-gradient-to-b from-accent/10 via-surface-card to-surface-card border-accent-border shadow-card ring-1 ring-accent'
                    : completed
                    ? 'bg-surface-card border-status-success/25 hover:border-status-success/25'
                    : unlocked
                    ? 'bg-surface-card border-surface-border hover:border-accent-border'
                    : 'bg-surface-elevated border-surface-border opacity-60'
                }`}
              >
                {/* Top status & day counter */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center space-x-2">
                      <span className={`w-8 h-8 rounded-xl font-mono font-bold text-xs flex items-center justify-center border shadow-sm ${
                        isCurrentToday
                          ? 'crm-primary border-accent'
                          : completed
                          ? 'bg-status-success/10 text-status-success border-status-success/25'
                          : unlocked
                          ? 'bg-surface-inset text-content-primary border-surface-border'
                          : 'bg-surface-card text-content-secondary border-surface-border'
                      }`}>
                        {String(session.day).padStart(2, '0')}
                      </span>
                      <span className="text-[11px] font-mono text-content-secondary">
                        {session.difficulty}
                      </span>
                    </div>

                    {/* Status Pill */}
                    {completed ? (
                      <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-status-success/10 border border-status-success/25 text-status-success text-[11px] font-bold font-mono">
                        <CheckCircle2 className="w-3 h-3 text-status-success" />
                        <span>COMPLETED</span>
                      </span>
                    ) : isCurrentToday ? (
                      <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-accent/10 border border-accent-border text-accent text-[11px] font-bold font-mono animate-pulse">
                        <Star className="w-3 h-3 text-accent fill-accent" />
                        <span>READY TODAY</span>
                      </span>
                    ) : unlocked ? (
                      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-surface-elevated border border-surface-border text-content-secondary text-[11px] font-bold font-mono">
                        <Unlock className="w-3 h-3 text-accent" />
                        <span>UNLOCKED</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-surface-card text-content-secondary text-[11px] font-mono border border-surface-border">
                        <Lock className="w-3 h-3 text-content-secondary" />
                        <span>LOCKED</span>
                      </span>
                    )}
                  </div>

                  {/* Title */}
                  <h3 className={`text-base font-bold tracking-tight mb-2 transition-colors ${
                    isCurrentToday
                      ? 'text-content-primary group-hover:text-accent'
                      : completed
                      ? 'text-content-primary group-hover:text-status-success'
                      : unlocked
                      ? 'text-content-primary group-hover:text-accent'
                      : 'text-content-secondary'
                  }`}>
                    {session.title}
                  </h3>

                  {/* 3 Pillars Breakdown per Day Card */}
                  <div className="space-y-1.5 my-3 text-[11px]">
                    <div className="flex items-center space-x-1.5 bg-status-success/10 px-2 py-1 rounded-lg border border-status-success/25 text-status-success">
                      <span>💻</span>
                      <span className="font-bold text-content-secondary">Coding:</span>
                      <span className="truncate">{session.coding}</span>
                    </div>

                    <div className="flex items-center space-x-1.5 crm-review px-2 py-1 rounded-lg border border-status-review/25">
                      <span>📖</span>
                      <span className="font-bold text-content-secondary">Grammar:</span>
                      <span className="truncate">{session.grammar}</span>
                    </div>

                    <div className="flex items-center space-x-1.5 bg-accent/10 px-2 py-1 rounded-lg border border-accent-border text-accent">
                      <span>🗣️</span>
                      <span className="font-bold text-content-secondary">Fluency:</span>
                      <span className="truncate">{session.fluency}</span>
                    </div>
                  </div>

                </div>

                {/* Footer Action */}
                <div className="pt-3 mt-2 border-t border-surface-border flex items-center justify-between gap-3">
                  <span className="text-[11px] font-mono text-content-secondary">
                    +{session.xp} XP
                  </span>

                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => handleLaunchSession(session)}
                      className={`crm-control px-4 py-2 text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer ${
                        isCurrentToday && !completed && !isWindowActive
                          ? 'bg-status-warning/10 hover:bg-status-warning/15 text-status-warning border border-status-warning/25 shadow-sm'
                          : isCurrentToday
                          ? 'crm-primary shadow-card active:scale-[0.98]'
                          : completed
                          ? 'bg-surface-elevated hover:bg-accent-muted text-status-success border border-status-success/25'
                          : 'bg-surface-elevated hover:bg-accent-muted text-content-primary border border-surface-border'
                      }`}
                    >
                      {completed ? (
                        <RotateCcw className="w-3 h-3" />
                      ) : isCurrentToday && !isWindowActive ? (
                        <Lock className="w-3 h-3 text-status-warning" />
                      ) : (
                        <Play className="w-3 h-3 fill-current" />
                      )}
                      <span>
                        {completed
                          ? 'Review'
                          : isCurrentToday && !isWindowActive
                          ? timeStatus.formattedWindow
                          : isCurrentToday
                          ? 'Start Lesson'
                          : 'Practice'}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <span className="text-[11px] font-mono text-content-secondary flex items-center space-x-1">
                      <Lock className="w-3 h-3" />
                      <span>Unlocks Day {session.day}</span>
                    </span>
                  )}
                </div>

              </div>
            );
          })}
        </div>

      </main>

      {/* 7:00 PM – 10:00 PM SCHEDULE WINDOW LOCK MODAL */}
      {showLockedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
          <div className="bg-surface-card border border-status-warning/25 rounded-2xl max-w-md w-full p-6 shadow-card space-y-4 relative">
            <button
              onClick={() => setShowLockedModal(false)}
              className="crm-control absolute top-4 right-4 p-1 text-content-secondary hover:text-content-primary hover:bg-accent-muted cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-status-warning/10 border border-status-warning/25 text-status-warning flex items-center justify-center mx-auto">
              <Clock className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-lg font-bold text-content-primary">Daily session locked</h3>
              <p className="text-xs text-status-warning font-mono font-semibold">
                {timeStatus.formattedWindow}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-elevated border border-surface-border text-center space-y-1">
              <div className="text-[11px] uppercase tracking-wider text-content-secondary font-semibold">
                Next session opens in
              </div>
              <div className="text-2xl font-bold font-mono text-status-warning">
                {timeStatus.countdownOpen}
              </div>
              <p className="text-[11px] text-content-secondary leading-relaxed pt-1">
                Please return during the next window to complete Day {selectedLockedSession?.day || unlockedDay}!
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => setShowLockedModal(false)}
                className="crm-control w-full py-2.5 px-4 crm-primary font-bold text-xs transition-all shadow-card active:scale-[0.98] cursor-pointer"
              >
                Return to roadmap
              </button>

              <button
                type="button"
                onClick={() => {
                  setPracticeMode(true);
                  setShowLockedModal(false);
                  if (selectedLockedSession) {
                    onStartSession?.({...selectedLockedSession,practiceMode:true});
                  }
                }}
                className="crm-control w-full py-2 px-4 bg-surface-elevated hover:bg-accent-muted text-content-secondary hover:text-accent border border-surface-border text-xs font-semibold transition-all cursor-pointer"
              >
                Preview in Practice Mode (All Unlocked)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Module2RoadmapLanding;
