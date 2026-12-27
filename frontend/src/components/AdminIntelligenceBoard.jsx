import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ShieldCheck,
  Activity,
  CheckCircle2,
  Clock,
  ChevronRight,
  Inbox,
  ArrowRight,
  RotateCcw,
  Sliders,
  Sparkles,
  Zap,
  Check,
  Minus,
  Plus,
  FileCheck2,
  Copy,
  ExternalLink,
  Share2,
  Laptop,
  Flame,
  Radio,
  SlidersHorizontal,
  ChevronUp,
  Type,
  Brain,
  Target,
  AlertTriangle,
  Terminal,
  Edit3,
  Cpu,
  Camera,
  CheckCheck,
  XCircle,
  Eye,
  FileCheck,
  Archive,
  Flag,
  Layers
} from 'lucide-react';
import { useForensics } from '../context/ForensicContext';
import { PageHeader, SectionHeader, StatCard, Card, Badge } from './ui';

export const AdminIntelligenceBoard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    tasks,
    strikes,
    resetStrikes,
    setSelectedTaskId,
    isRedLockdownActive,
    triggerRedLockdown,
    archive = [],
    module2QuestionLimit = 50,
    module2UnlockedDay = 1,
    resetModule2ToDay1,
    approveTask,
    flagTask,
    clearTask,
    submitKeyboardPractice,
    submitDuolingoPractice,
    submitWritingPractice,
    submitTechHardwarePractice
  } = useForensics();
  const {syncRequest,wordTarget:module1WordTarget}=useForensics();

  const [copiedTestLink, setCopiedTestLink] = useState(false);
  const [copiedHubLink, setCopiedHubLink] = useState(false);
  const [module2ResetFeedback, setModule2ResetFeedback] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  const handleApprove = async (taskId, title) => {
    if(!await approveTask(taskId, `Verified and approved by Supervisor on Dashboard.`))return;
    showToast(`✓ ${title} approved and preserved in Daily Archive!`);
  };

  const handleFlag = async (taskId, title) => {
    if(!await flagTask(taskId, `Flagged by supervisor on Dashboard: requires redo.`))return;
    showToast(`⚠ ${title} flagged for candidate redo.`);
  };

  const handleApproveAllPending = async () => {
    const pendings = tasks.filter(t => t.status === 'SUBMITTED' && !t.auditorVerdict);
    if (pendings.length === 0) {
      showToast("No pending submissions to approve.");
      return;
    }
    for (const t of pendings) {
      if (!await approveTask(t.id, 'Batch approved by supervisor on Dashboard.')) return;
    }
    showToast(`✓ All ${pendings.length} pending candidate submissions approved & preserved in Archive!`);
  };

  useEffect(() => {
    if (location.pathname === '/admin/submissions' || window.location.hash === '#submissions-review-queue') {
      const el = document.getElementById('submissions-review-queue');
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
      }
    }
  }, [location.pathname]);

  // Module 1 word target


  // Weakness Heatmap & Session Log Querying
  const [sessionLogs, setSessionLogs] = useState([]);

  useEffect(() => {
    let isMounted = true;
    const fetchRecentLogs = async () => {
      try {
        const res = await syncRequest('/api/submissions');
        const data = await res.json();
        if (isMounted && data.success && Array.isArray(data.submissions)) {
          setSessionLogs(data.submissions);
        }
      } catch (err) {
        console.warn('[AdminIntelligenceBoard] Could not load submissions for heatmap:', err);
      }
    };

    fetchRecentLogs();
    const interval = setInterval(fetchRecentLogs, 15000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Compute category accuracy & weakness diagnostics
  const weaknessStats = useMemo(() => {
    const categoryMap = {};

    // 1. Process from recent MongoDB SessionLogs
    sessionLogs.forEach(session => {
      const questions = session.module2Assessment || session.results || [];
      if (Array.isArray(questions)) {
        questions.forEach(q => {
          const category = q.category || 'General';
          if (!categoryMap[category]) {
            categoryMap[category] = { total: 0, correct: 0, incorrect: 0 };
          }
          categoryMap[category].total += 1;
          if (q.isCorrect) {
            categoryMap[category].correct += 1;
          } else {
            categoryMap[category].incorrect += 1;
          }
        });
      }
    });

    // 2. Also incorporate current active/submitted quiz task results from ForensicContext
    const duoTask = tasks.find(t => t.id === 'mod-2-duolingo');
    if (duoTask && Array.isArray(duoTask.results) && duoTask.results.length > 0) {
      duoTask.results.forEach(q => {
        const category = q.category || 'General';
        if (!categoryMap[category]) {
          categoryMap[category] = { total: 0, correct: 0, incorrect: 0 };
        }
        categoryMap[category].total += 1;
        if (q.isCorrect) {
          categoryMap[category].correct += 1;
        } else {
          categoryMap[category].incorrect += 1;
        }
      });
    }

    const categories = Object.entries(categoryMap).map(([category, stats]) => {
      const accuracy = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
      return {
        category,
        accuracy,
        total: stats.total,
        correct: stats.correct,
        incorrect: stats.incorrect
      };
    });

    // Sort ascending by accuracy: weakest categories appear first!
    categories.sort((a, b) => a.accuracy - b.accuracy);

    return categories;
  }, [sessionLogs, tasks]);

  const candidateTestUrl = `${window.location.origin}/test`;
  const candidateHubUrl = `${window.location.origin}/candidate`;

  const handleCopyLink = (type) => {
    const url = type === 'hub' ? candidateHubUrl : candidateTestUrl;
    navigator.clipboard.writeText(url);
    if (type === 'hub') {
      setCopiedHubLink(true);
      setTimeout(() => setCopiedHubLink(false), 2400);
    } else {
      setCopiedTestLink(true);
      setTimeout(() => setCopiedTestLink(false), 2400);
    }
  };

  const completedCount = tasks.filter(t => t.status === 'SUBMITTED' || t.status === 'VERIFIED').length;
  const pendingCount = tasks.filter(t => t.status === 'SUBMITTED' && !t.auditorVerdict).length;
  const keyboardTask = tasks.find(t => t.id === 'mod-1-keyboard');
  const liveWpm = keyboardTask?.telemetry?.wpm;
  const completionPercent = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7 relative font-sans">
      {/* Top Executive Header & Overview */}
      <PageHeader
        title="Compliance & Assessment Console"
        subtitle="Assessment progress, supervisor review, and candidate link dispatcher."
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={isRedLockdownActive ? 'danger' : 'info'}
              dot
              pulse
            >
              {isRedLockdownActive ? 'CRITICAL LOCKDOWN' : 'SUPERVISOR COMMAND DESK'}
            </Badge>
            <span className="text-xs text-content-secondary font-medium">Candidate: Brother</span>
          </div>
        }
      />

      {/* ============================================================= */}
      {/* CANDIDATE ACCESS & ASSESSMENT DISPATCHER                      */}
      {/* ============================================================= */}
      <Card variant="accent" className="p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="p-2 rounded-xl bg-accent/10 text-accent border border-accent-border shadow-sm">
                <Share2 className="w-4 h-4" />
              </span>
              <h2 className="text-sm font-bold text-content-primary tracking-tight">
                Candidate Assessment Dispatcher
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-status-success/10 border border-status-success/25 text-status-success text-[11px] font-mono font-bold">
                ROOT (/) IS ADMIN PROTECTED
              </span>
            </div>
            <p className="text-xs text-content-secondary leading-relaxed">
              Share the candidate sign-in link below to your brother's device to initiate his proctored workstation.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-shrink-0">
            {/* Direct Brother Assessment Test Link */}
            <div className="flex items-center gap-1 min-w-0 p-1.5 rounded-search bg-surface-elevated border border-accent-border shadow-inner">
              <span className="text-[11px] font-mono text-accent px-1.5 min-w-0 truncate max-w-[200px] sm:max-w-[260px]">
                {candidateTestUrl}
              </span>
              <button
                type="button"
                onClick={() => handleCopyLink('test')}
                className="crm-control shrink-0 px-3.5 py-2 crm-primary font-bold text-xs flex items-center space-x-1.5 transition-all cursor-pointer shadow-sm active:scale-[0.98]"
              >
                {copiedTestLink ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedTestLink ? 'Copied!' : 'Copy Link'}</span>
              </button>
              <a
                href={candidateTestUrl}
                target="_blank"
                rel="noreferrer"
                title="Launch Candidate Assessment View in new window"
                className="crm-icon-btn p-2 text-content-secondary hover:text-content-primary hover:bg-accent-muted transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </Card>

      {/* ============================================================= */}
      {/* EXECUTIVE KPI STAT CARDS (GRID OF 4 STAT CARDS)               */}
      {/* ============================================================= */}
      <div className="dashboard-metrics grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Daily Completion */}
        <StatCard
          label="Daily Task Completion"
          value={`${completedCount} / ${tasks.length}`}
          progress={completionPercent}
          progressColor="bg-gradient-to-r from-accent-fill to-teal-400"
          subtext={completedCount === tasks.length ? "All tasks completed âœ“" : "Tasks in progress"}
          icon={<FileCheck2 className="w-4 h-4" />}
          variant="default"
        />

        {/* Metric 2: Pending Reviews (Clickable) */}
        <StatCard
          label="Needs Review"
          value={pendingCount}
          subtext={pendingCount > 0 ? "Awaiting supervisor sign-off" : "All submissions up to date"}
          icon={<Clock className="w-4 h-4" />}
          variant={pendingCount > 0 ? "warning" : "default"}
          onClick={() => {
            const el = document.getElementById('submissions-review-queue');
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            else navigate('/admin/submissions');
          }}
        />

        {/* Metric 3: Avg Typing Speed (Clickable) */}
        <StatCard
          label="Typing Cadence"
          value={liveWpm ? `${liveWpm} WPM` : "-- WPM"}
          subtext={liveWpm ? "Organic human typing cadence" : "Awaiting typing module launch"}
          icon={<Activity className="w-4 h-4" />}
          variant="default"
          onClick={() => navigate('/admin/anti-cheat')}
        />

        {/* Metric 4: Compliance Health & Strikes */}
        <StatCard
          label="Integrity Health"
          value={strikes === 0 ? "Clean Record" : `${strikes} Strikes`}
          subtext={strikes === 0 ? "Zero security breaches detected" : "Violations recorded • Click to inspect"}
          icon={<ShieldCheck className="w-4 h-4" />}
          variant={strikes > 0 ? "danger" : "success"}
          onClick={() => navigate('/admin/anti-cheat')}
        />
      </div>

      {/* ============================================================= */}
      {/* LIVE CANDIDATE SUBMISSIONS & SUPERVISOR AUDIT DESK            */}
      {/* ============================================================= */}
      <section id="submissions-review-queue" className="scroll-mt-6">
        <Card className="p-4 sm:p-6 space-y-6 relative overflow-hidden">

          {/* Desk Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-border relative z-10">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-accent/10 text-accent border border-accent-border">
                  <Inbox className="w-5 h-5" />
                </span>
                <h2 className="text-base font-bold text-content-primary tracking-tight flex items-center gap-2">
                  <span>Candidate Submissions & Audit Desk</span>
                  {pendingCount > 0 ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-status-warning/10 border border-status-warning/25 text-status-warning text-xs font-mono font-bold animate-pulse">
                      {pendingCount} AWAITING AUDIT
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-status-success/10 border border-status-success/25 text-status-success text-xs font-mono font-bold">
                      ALL CLEARED
                    </span>
                  )}
                </h2>
              </div>
              <p className="text-xs text-content-muted">
                Live stream of candidate drill completions across all 4 daily disciplines. Inspect submitted evidence, approve into archive, or manually attest completion.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {pendingCount > 0 && (
                <button
                  onClick={handleApproveAllPending}
                  className="crm-control px-3.5 py-2 bg-status-success/10 hover:bg-status-success/15 text-status-success border border-status-success/25 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                  title="Approve all submitted disciplines into Archive at once"
                >
                  <CheckCheck className="w-4 h-4" />
                  <span>Approve All ({pendingCount})</span>
                </button>
              )}
              <button
                onClick={() => navigate('/admin/archive')}
                className="crm-control px-3.5 py-2 bg-surface-elevated hover:bg-accent-muted text-content-secondary border border-surface-border hover:border-accent-border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Archive className="w-4 h-4 text-accent" />
                <span>View Full Archive</span>
              </button>
            </div>
          </div>

          {/* 4 Modules Audit Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 relative z-10">
            {/* MODULE 1: KEYBOARD PRACTICE */}
            {(() => {
              const mod1 = tasks.find(t => t.id === 'mod-1-keyboard');
              const isSubmitted = mod1?.status === 'SUBMITTED';
              const isApproved = mod1?.status === 'VERIFIED' || mod1?.auditorVerdict === 'APPROVED';
              const isFlagged = mod1?.auditorVerdict === 'REJECTED';
              const wpm = mod1?.telemetry?.wpm || 0;
              const words = mod1?.telemetry?.totalWords || (mod1?.submissionText ? mod1.submissionText.trim().split(/\s+/).length : 0);

              return (
                <div className={`crm-row p-4 rounded-2xl border ${
                  isApproved
                    ? 'bg-status-success/10 border-status-success/25'
                    : isSubmitted
                    ? 'bg-status-warning/10 border-status-warning/25 shadow-card'
                    : isFlagged
                    ? 'bg-status-danger/10 border-status-danger/25'
                    : 'bg-surface-elevated border-surface-border'
                } space-y-3.5`}>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="p-2 rounded-xl bg-accent/10 text-accent border border-accent-border">
                        <Terminal className="w-4 h-4" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-bold text-content-primary">Module 1: Keyboard Practice</h3>
                          <span className="text-[11px] text-accent font-mono">300w Target</span>
                        </div>
                        <p className="text-[11px] text-content-muted">Organic Typing Cadence Terminal</p>
                      </div>
                    </div>
                    {isApproved ? (
                      <span className="px-2 py-0.5 rounded-full bg-status-success/10 text-status-success border border-status-success/25 text-[11px] font-bold font-mono flex items-center gap-1">
                        <Check className="w-3 h-3" /> VERIFIED
                      </span>
                    ) : isSubmitted ? (
                      <span className="px-2 py-0.5 rounded-full bg-status-warning/10 text-status-warning border border-status-warning/25 text-[11px] font-bold font-mono animate-pulse">
                        AWAITING AUDIT
                      </span>
                    ) : isFlagged ? (
                      <span className="px-2 py-0.5 rounded-full bg-status-danger/10 text-status-danger border border-status-danger/25 text-[11px] font-bold font-mono">
                        FLAGGED
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-surface-inset text-content-secondary border border-surface-border text-[11px] font-bold font-mono">
                        IN PROGRESS
                      </span>
                    )}
                  </div>

                  {/* Telemetry Chips */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-surface-inset border border-surface-border">
                      <div className="text-[11px] text-content-secondary uppercase font-mono">Speed</div>
                      <div className="text-xs font-bold text-content-primary font-mono mt-0.5">{wpm > 0 ? `${wpm} WPM` : '--'}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-surface-inset border border-surface-border">
                      <div className="text-[11px] text-content-secondary uppercase font-mono">Volume</div>
                      <div className="text-xs font-bold text-content-primary font-mono mt-0.5">{words > 0 ? `${words} words` : '0 words'}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-surface-inset border border-surface-border">
                      <div className="text-[11px] text-content-secondary uppercase font-mono">Security</div>
                      <div className="text-xs font-bold text-status-success font-mono mt-0.5">
                        {mod1?.telemetry?.pasteAttempts ? `${mod1.telemetry.pasteAttempts} pastes` : 'Clean ✓'}
                      </div>
                    </div>
                  </div>

                  {/* Submission Snippet */}
                  <div className="p-2.5 rounded-xl bg-surface-elevated border border-surface-border text-[11px] text-content-secondary font-mono line-clamp-2 leading-relaxed">
                    {mod1?.submissionText ? `"${mod1.submissionText.slice(0, 140)}..."` : 'No typing submission recorded yet. Target word count is 300 words.'}
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-surface-border">
                    <div className="flex items-center gap-1.5">
                      {isSubmitted && !isApproved && (
                        <>
                          <button
                            onClick={() => handleApprove('mod-1-keyboard', 'Module 1: Keyboard')}
                            className="crm-control px-3 py-1.5 bg-status-success/10 hover:bg-status-success/15 text-status-success border border-status-success/25 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => handleFlag('mod-1-keyboard', 'Module 1: Keyboard')}
                            className="crm-control px-2.5 py-1.5 bg-status-danger/10 hover:bg-status-danger/15 text-status-danger border border-status-danger/25 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Flag Redo
                          </button>
                        </>
                      )}
                      {isApproved && (
                        <span className="text-[11px] text-status-success font-medium flex items-center gap-1">
                          <CheckCheck className="w-3.5 h-3.5" /> Archived in Daily Archive
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        onClick={() => navigate('/admin/module-1')}
                        className="crm-control px-2.5 py-1 bg-surface-elevated hover:bg-accent-muted text-content-secondary border border-surface-border text-[11px] transition-all cursor-pointer"
                      >
                        Inspect →
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* MODULE 2: ENGLISH QUEST & CODING */}
            {(() => {
              const mod2 = tasks.find(t => t.id === 'mod-2-duolingo');
              const isSubmitted = mod2?.status === 'SUBMITTED';
              const isApproved = mod2?.status === 'VERIFIED' || mod2?.auditorVerdict === 'APPROVED';
              const isFlagged = mod2?.auditorVerdict === 'REJECTED';
              const score = mod2?.percentage == null ? '—' : mod2.percentage+'%';
              const questionsCount = mod2?.totalQuestions ?? mod2?.results?.length ?? module2QuestionLimit;

              return (
                <div className={`crm-row p-4 rounded-2xl border ${
                  isApproved
                    ? 'bg-status-success/10 border-status-success/25'
                    : isSubmitted
                    ? 'bg-status-warning/10 border-status-warning/25 shadow-card'
                    : isFlagged
                    ? 'bg-status-danger/10 border-status-danger/25'
                    : 'bg-surface-elevated border-surface-border'
                } space-y-3.5`}>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="p-2 rounded-xl bg-status-warning/10 text-status-warning border border-status-warning/25">
                        <Zap className="w-4 h-4" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-bold text-content-primary">Module 2: English & Coding Quest</h3>
                          <span className="text-[11px] text-status-warning font-mono">Day {module2UnlockedDay}</span>
                        </div>
                        <p className="text-[11px] text-content-muted">Technical Grammar & Syntax Drill</p>
                      </div>
                    </div>
                    {isApproved ? (
                      <span className="px-2 py-0.5 rounded-full bg-status-success/10 text-status-success border border-status-success/25 text-[11px] font-bold font-mono flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> VERIFIED
                      </span>
                    ) : isSubmitted ? (
                      <span className="px-2 py-0.5 rounded-full bg-status-warning/10 text-status-warning border border-status-warning/25 text-[11px] font-bold font-mono animate-pulse">
                        AWAITING AUDIT
                      </span>
                    ) : isFlagged ? (
                      <span className="px-2 py-0.5 rounded-full bg-status-danger/10 text-status-danger border border-status-danger/25 text-[11px] font-bold font-mono">
                        FLAGGED
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-surface-inset text-content-secondary border border-surface-border text-[11px] font-bold font-mono">
                        IN PROGRESS
                      </span>
                    )}
                  </div>

                  {/* Telemetry Chips */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-surface-inset border border-surface-border">
                      <div className="text-[11px] text-content-secondary uppercase font-mono">Mastery</div>
                      <div className="text-xs font-bold text-content-primary font-mono mt-0.5">{score}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-surface-inset border border-surface-border">
                      <div className="text-[11px] text-content-secondary uppercase font-mono">Curriculum</div>
                      <div className="text-xs font-bold text-content-primary font-mono mt-0.5">{questionsCount} Questions</div>
                    </div>
                    <div className="p-2 rounded-xl bg-surface-inset border border-surface-border">
                      <div className="text-[11px] text-content-secondary uppercase font-mono">Integrity</div>
                      <div className="text-xs font-bold text-status-success font-mono mt-0.5">{mod2?.integrityScore == null ? '—' : mod2.integrityScore+'%'}</div>
                    </div>
                  </div>

                  {/* Submission Snippet */}
                  <div className="p-2.5 rounded-xl bg-surface-elevated border border-surface-border text-[11px] text-content-secondary font-mono line-clamp-2 leading-relaxed">
                    {mod2?.submissionText || 'Interactive English & Coding assessment: vocabulary, comprehension, and code syntax exercises.'}
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-surface-border">
                    <div className="flex items-center gap-1.5">
                      {isSubmitted && !isApproved && (
                        <>
                          <button
                            onClick={() => handleApprove('mod-2-duolingo', 'Module 2: English Quest')}
                            className="crm-control px-3 py-1.5 bg-status-success/10 hover:bg-status-success/15 text-status-success border border-status-success/25 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => handleFlag('mod-2-duolingo', 'Module 2: English Quest')}
                            className="crm-control px-2.5 py-1.5 bg-status-danger/10 hover:bg-status-danger/15 text-status-danger border border-status-danger/25 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Flag Redo
                          </button>
                        </>
                      )}
                      {isApproved && (
                        <span className="text-[11px] text-status-success font-medium flex items-center gap-1">
                          <CheckCheck className="w-3.5 h-3.5" /> Archived in Daily Archive
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        onClick={() => navigate('/admin/module-2')}
                        className="crm-control px-2.5 py-1 bg-surface-elevated hover:bg-accent-muted text-content-secondary border border-surface-border text-[11px] transition-all cursor-pointer"
                      >
                        Inspect →
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* MODULE 3: HANDWRITING PROTOCOL */}
            {(() => {
              const mod3 = tasks.find(t => t.id === 'mod-3-writing');
              const isSubmitted = mod3?.status === 'SUBMITTED';
              const isApproved = mod3?.status === 'VERIFIED' || mod3?.auditorVerdict === 'APPROVED';
              const isFlagged = mod3?.auditorVerdict === 'REJECTED';
              const photoCount = mod3?.images?.length || (isSubmitted ? 1 : 0);
              const device = mod3?.exifData?.deviceModel || (photoCount ? 'Camera unknown' : 'No photo yet');

              return (
                <div className={`crm-row p-4 rounded-2xl border ${
                  isApproved
                    ? 'bg-status-success/10 border-status-success/25'
                    : isSubmitted
                    ? 'bg-status-warning/10 border-status-warning/25 shadow-card'
                    : isFlagged
                    ? 'bg-status-danger/10 border-status-danger/25'
                    : 'bg-surface-elevated border-surface-border'
                } space-y-3.5`}>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="p-2 rounded-xl bg-status-danger/10 text-status-danger border border-status-danger/25">
                        <Edit3 className="w-4 h-4" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-bold text-content-primary">Module 3: Handwriting Protocol</h3>
                          <span className="text-[11px] text-status-danger font-mono">EXIF & Hash</span>
                        </div>
                        <p className="text-[11px] text-content-muted">Physical Pen-on-Paper Evidence</p>
                      </div>
                    </div>
                    {isApproved ? (
                      <span className="px-2 py-0.5 rounded-full bg-status-success/10 text-status-success border border-status-success/25 text-[11px] font-bold font-mono flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> VERIFIED
                      </span>
                    ) : isSubmitted ? (
                      <span className="px-2 py-0.5 rounded-full bg-status-warning/10 text-status-warning border border-status-warning/25 text-[11px] font-bold font-mono animate-pulse">
                        AWAITING AUDIT
                      </span>
                    ) : isFlagged ? (
                      <span className="px-2 py-0.5 rounded-full bg-status-danger/10 text-status-danger border border-status-danger/25 text-[11px] font-bold font-mono">
                        FLAGGED
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-surface-inset text-content-secondary border border-surface-border text-[11px] font-bold font-mono">
                        IN PROGRESS
                      </span>
                    )}
                  </div>

                  {/* Telemetry Chips */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-surface-inset border border-surface-border">
                      <div className="text-[11px] text-content-secondary uppercase font-mono">Artifacts</div>
                      <div className="text-xs font-bold text-content-primary font-mono mt-0.5">{photoCount > 0 ? `${photoCount} Sheets` : '0 Uploaded'}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-surface-inset border border-surface-border">
                      <div className="text-[11px] text-content-secondary uppercase font-mono">EXIF Meta</div>
                      <div className="text-xs font-bold text-content-primary font-mono mt-0.5 truncate">{device}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-surface-inset border border-surface-border">
                      <div className="text-[11px] text-content-secondary uppercase font-mono">Duplicate Check</div>
                      <div className="text-xs font-bold text-status-success font-mono mt-0.5">{mod3?.hash?.matchStatus || 'No result'}</div>
                    </div>
                  </div>

                  {/* Submission Snippet */}
                  <div className="p-2.5 rounded-xl bg-surface-elevated border border-surface-border text-[11px] text-content-secondary font-mono line-clamp-2 leading-relaxed">
                    {mod3?.fileName ? `File: ${mod3.fileName} (${mod3.fileSize || 'size unknown'})` : 'Awaiting candidate to photograph and upload physical handwritten notes.'}
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-surface-border">
                    <div className="flex items-center gap-1.5">
                      {isSubmitted && !isApproved && (
                        <>
                          <button
                            onClick={() => handleApprove('mod-3-writing', 'Module 3: Handwriting')}
                            className="crm-control px-3 py-1.5 bg-status-success/10 hover:bg-status-success/15 text-status-success border border-status-success/25 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => handleFlag('mod-3-writing', 'Module 3: Handwriting')}
                            className="crm-control px-2.5 py-1.5 bg-status-danger/10 hover:bg-status-danger/15 text-status-danger border border-status-danger/25 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Flag Redo
                          </button>
                        </>
                      )}
                      {isApproved && (
                        <span className="text-[11px] text-status-success font-medium flex items-center gap-1">
                          <CheckCheck className="w-3.5 h-3.5" /> Archived in Daily Archive
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        onClick={() => navigate('/admin/module-3')}
                        className="crm-control px-2.5 py-1 bg-surface-elevated hover:bg-accent-muted text-content-secondary border border-surface-border text-[11px] transition-all cursor-pointer"
                      >
                        Inspect →
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* MODULE 4: DEVELOPER OS & HARDWARE */}
            {(() => {
              const mod4 = tasks.find(t => t.id === 'mod-4-techhardware');
              const isSubmitted = mod4?.status === 'SUBMITTED';
              const isApproved = mod4?.status === 'VERIFIED' || mod4?.auditorVerdict === 'APPROVED';
              const isFlagged = mod4?.auditorVerdict === 'REJECTED';
              const tracks = mod4?.tracksCleared ?? 0;
              const mastery = mod4?.score ?? (mod4?.masteryPercent == null ? '—' : mod4.masteryPercent+'%');

              return (
                <div className={`crm-row p-4 rounded-2xl border ${
                  isApproved
                    ? 'bg-status-success/10 border-status-success/25'
                    : isSubmitted
                    ? 'bg-status-warning/10 border-status-warning/25 shadow-card'
                    : isFlagged
                    ? 'bg-status-danger/10 border-status-danger/25'
                    : 'bg-surface-elevated border-surface-border'
                } space-y-3.5`}>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="p-2 rounded-xl bg-accent/10 text-accent border border-accent-border">
                        <Cpu className="w-4 h-4" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-bold text-content-primary">Module 4: Developer OS & Hardware</h3>
                          <span className="text-[11px] text-accent font-mono">5 Tracks</span>
                        </div>
                        <p className="text-[11px] text-content-muted">Workstation Mastery & CLI Drills</p>
                      </div>
                    </div>
                    {isApproved ? (
                      <span className="px-2 py-0.5 rounded-full bg-status-success/10 text-status-success border border-status-success/25 text-[11px] font-bold font-mono flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> VERIFIED
                      </span>
                    ) : isSubmitted ? (
                      <span className="px-2 py-0.5 rounded-full bg-status-warning/10 text-status-warning border border-status-warning/25 text-[11px] font-bold font-mono animate-pulse">
                        AWAITING AUDIT
                      </span>
                    ) : isFlagged ? (
                      <span className="px-2 py-0.5 rounded-full bg-status-danger/10 text-status-danger border border-status-danger/25 text-[11px] font-bold font-mono">
                        FLAGGED
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-surface-inset text-content-secondary border border-surface-border text-[11px] font-bold font-mono">
                        IN PROGRESS
                      </span>
                    )}
                  </div>

                  {/* Telemetry Chips */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-surface-inset border border-surface-border">
                      <div className="text-[11px] text-content-secondary uppercase font-mono">Tracks Cleared</div>
                      <div className="text-xs font-bold text-content-primary font-mono mt-0.5">{tracks}/5 Disciplines</div>
                    </div>
                    <div className="p-2 rounded-xl bg-surface-inset border border-surface-border">
                      <div className="text-[11px] text-content-secondary uppercase font-mono">Mastery</div>
                      <div className="text-xs font-bold text-content-primary font-mono mt-0.5">{mastery}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-surface-inset border border-surface-border">
                      <div className="text-[11px] text-content-secondary uppercase font-mono">Survival</div>
                      <div className="text-xs font-bold text-status-success font-mono mt-0.5">Hardware & OS</div>
                    </div>
                  </div>

                  {/* Submission Snippet */}
                  <div className="p-2.5 rounded-xl bg-surface-elevated border border-surface-border text-[11px] text-content-secondary font-mono line-clamp-2 leading-relaxed">
                    {mod4?.submissionText || 'Drills: Keyboard Ninja, Terminal Rookie, File Architect, Crash Doctor, and Git Factory conveyor.'}
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-surface-border">
                    <div className="flex items-center gap-1.5">
                      {isSubmitted && !isApproved && (
                        <>
                          <button
                            onClick={() => handleApprove('mod-4-techhardware', 'Module 4: Developer OS')}
                            className="crm-control px-3 py-1.5 bg-status-success/10 hover:bg-status-success/15 text-status-success border border-status-success/25 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => handleFlag('mod-4-techhardware', 'Module 4: Developer OS')}
                            className="crm-control px-2.5 py-1.5 bg-status-danger/10 hover:bg-status-danger/15 text-status-danger border border-status-danger/25 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Flag Redo
                          </button>
                        </>
                      )}
                      {isApproved && (
                        <span className="text-[11px] text-status-success font-medium flex items-center gap-1">
                          <CheckCheck className="w-3.5 h-3.5" /> Archived in Daily Archive
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        onClick={() => navigate('/admin/module-4')}
                        className="crm-control px-2.5 py-1 bg-surface-elevated hover:bg-accent-muted text-content-secondary border border-surface-border text-[11px] transition-all cursor-pointer"
                      >
                        Inspect →
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </Card>
      </section>

      {/* ============================================================= */}
      {/* WEAKNESS HEATMAP: TECHNICAL & LINGUISTIC ACCURACY MAPPING    */}
      {/* ============================================================= */}
      <Card className="p-6 space-y-5">
        <SectionHeader
          title="Weakness Heatmap & Topic Diagnostics"
          subtitle="Aggregates candidate's correct and incorrect quiz answers grouped by technical and linguistic category tags."
          actions={
            <div className="flex items-center space-x-2 font-mono text-xs">
              <span className="text-content-muted">Total Evaluated:</span>
              <span className="px-2.5 py-1 rounded-xl bg-surface-base border border-surface-border text-accent font-bold">
                {weaknessStats.reduce((acc, c) => acc + c.total, 0)} Questions
              </span>
            </div>
          }
          className="pb-4 border-b border-surface-border"
        />

        {weaknessStats.length === 0 ? (
          <div className="py-8 text-center space-y-2 border border-dashed border-surface-border rounded-2xl bg-surface-elevated">
            <Target className="w-8 h-8 text-content-secondary mx-auto" />
            <p className="text-xs font-semibold text-content-secondary">
              No Module 2 assessment answers logged yet
            </p>
            <p className="text-[11px] text-content-muted max-w-sm mx-auto">
              After a candidate completes an assessment, their accuracy percentage by category (e.g., JS-Loops, EN-Grammar) will populate here automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {weaknessStats.map(item => {
                const isWeak = item.accuracy < 50;
                const isModerate = item.accuracy >= 50 && item.accuracy < 75;
                const badgeColor = isWeak
                  ? 'bg-status-danger/10 text-status-danger border-status-danger/25'
                  : isModerate
                    ? 'bg-status-warning/10 text-status-warning border-status-warning/25'
                    : 'bg-status-success/10 text-status-success border-status-success/25';
                const barGradient = isWeak
                  ? 'bg-gradient-to-r from-rose-600 to-red-500 shadow-sm'
                  : isModerate
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 shadow-sm'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-400 shadow-sm';
                const statusLabel = isWeak ? 'Needs Practice' : isModerate ? 'Moderate' : 'Proficient';

                return (
                  <div
                    key={item.category}
                    className="p-3.5 rounded-xl bg-surface-elevated border border-surface-border hover:border-surface-border transition-colors space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-content-primary font-mono">{item.category}</span>
                        <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold border ${badgeColor}`}>
                          {statusLabel}
                        </span>
                      </div>
                      <div className="flex items-baseline space-x-1.5 font-mono">
                        <span className="text-sm font-bold text-content-primary">{item.accuracy}%</span>
                        <span className="text-[11px] text-content-muted">
                          ({item.incorrect} missed / {item.total})
                        </span>
                      </div>
                    </div>

                    {/* Heatmap Progress Bar */}
                    <div className="w-full h-2 rounded-full bg-surface-card overflow-hidden border border-surface-border p-0.5">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ease-out ${barGradient}`}
                        style={{ width: `${Math.max(4, Math.min(100, item.accuracy))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Diagnostic Alert if Weaknesses Exist */}
            {weaknessStats.some(w => w.accuracy < 50) && (
              <div className="p-3 rounded-xl bg-status-danger/10 border border-status-danger/25 text-status-danger text-xs flex items-center space-x-2 font-mono">
                <AlertTriangle className="w-4 h-4 text-status-danger shrink-0" />
                <span>
                  Critical Weakness Detected in: <strong>{weaknessStats.filter(w => w.accuracy < 50).map(w => w.category).join(', ')}</strong>. Recommend assigning targeted exercises.
                </span>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* ============================================================= */}
      {/* 3-MODULE DEDICATED CONTROL HUBS                               */}
      {/* ============================================================= */}
      <div className="space-y-4">
        <SectionHeader
          title="Dedicated Module Controls"
          subtitle="Individual dedicated consoles to configure and supervise each module"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">

          {/* Module 1 Hub Card */}
          <Card
            onClick={() => navigate('/admin/module-1')}
            className="p-5 flex flex-col justify-between hover:border-accent-border hover:bg-surface-card transition-all cursor-pointer group"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-xl bg-accent/10 border border-accent-border flex items-center justify-center text-accent group-hover:scale-105 transition-transform">
                  <Terminal className="w-5 h-5" />
                </span>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-surface-elevated border border-surface-border text-accent">
                  MODULE 01
                </span>
              </div>
              <div>
                <h3 className="text-sm font-bold text-content-primary group-hover:text-accent transition-colors">
                  Keyboard Typing Practice
                </h3>
                <p className="text-xs text-content-secondary mt-1 leading-relaxed">
                  Configure target word quotas ({module1WordTarget} words), inspect keystroke cadence, review live typed drafts, and record verdicts.
                </p>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-surface-border flex items-center justify-between text-xs text-accent font-semibold">
              <span>Open Module 1 Console</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </Card>

          {/* Module 2 Hub Card */}
          <Card
            onClick={() => navigate('/admin/module-2')}
            className="p-5 flex flex-col justify-between hover:border-status-warning/25 hover:bg-surface-card transition-all cursor-pointer group"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-xl bg-status-warning/10 border border-status-warning/25 flex items-center justify-center text-status-warning group-hover:scale-105 transition-transform">
                  <Zap className="w-5 h-5" />
                </span>
                <div className="flex items-center space-x-1.5">
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-status-success/10 border border-status-success/25 text-status-success">
                    DAY {module2UnlockedDay || 1}
                  </span>
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-surface-elevated border border-surface-border text-status-warning">
                    MODULE 02
                  </span>
                </div>
              </div>
              <div>
                <h3 className="text-sm font-bold text-content-primary group-hover:text-status-warning transition-colors">
                  English & Coding 3-Pillar Quest
                </h3>
                <p className="text-xs text-content-secondary mt-1 leading-relaxed">
                  Supervisor Day-by-Day unlock controller, daily schedule, question pool limit ({module2QuestionLimit} Qs), and weakness heatmaps.
                </p>
                {module2ResetFeedback && (
                  <p className="text-[11px] text-status-success font-mono font-bold mt-2 animate-fade-in">
                    ✓ {module2ResetFeedback}
                  </p>
                )}
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-surface-border flex items-center justify-between">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.confirm("Reset Module 2 progress back to Day 1?")) {
                    resetModule2ToDay1();
                    setModule2ResetFeedback("Reset to Day 1!");
                    setTimeout(() => setModule2ResetFeedback(null), 3000);
                  }
                }}
                className="crm-control px-2.5 py-1 bg-status-danger/10 hover:bg-status-danger/15 text-status-danger border border-status-danger/25 text-[11px] font-bold flex items-center space-x-1 transition-all cursor-pointer shadow-sm active:scale-[0.98]"
                title="Reset Module 2 quest back to Day 1"
              >
                <RotateCcw className="w-3 h-3 text-status-danger" />
                <span>Reset to Day 1</span>
              </button>

              <div className="flex items-center text-xs text-status-warning font-semibold group-hover:text-status-warning transition-colors">
                <span>Open Console</span>
                <ArrowRight className="w-3.5 h-3.5 ml-1 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </Card>

          {/* Module 3 Hub Card */}
          <Card
            onClick={() => navigate('/admin/module-3')}
            className="p-5 flex flex-col justify-between hover:border-status-success/25 hover:bg-surface-card transition-all cursor-pointer group"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-xl bg-status-success/10 border border-status-success/25 flex items-center justify-center text-status-success group-hover:scale-105 transition-transform">
                  <Edit3 className="w-5 h-5" />
                </span>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-surface-elevated border border-surface-border text-status-success">
                  MODULE 03
                </span>
              </div>
              <div>
                <h3 className="text-sm font-bold text-content-primary group-hover:text-status-success transition-colors">
                  Handwritten Writing Practice
                </h3>
                <p className="text-xs text-content-secondary mt-1 leading-relaxed">
                  Select active daily writing topics, inspect submitted handwritten notebook photos with zoom, and record auditor compliance verdicts.
                </p>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-surface-border flex items-center justify-between text-xs text-status-success font-semibold">
              <span>Open Module 3 Console</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </Card>

          {/* Module 4 Hub Card */}
          <Card
            onClick={() => navigate('/admin/module-4')}
            className="p-5 flex flex-col justify-between hover:border-accent-border hover:bg-surface-card transition-all cursor-pointer group"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-xl bg-accent/10 border border-accent-border flex items-center justify-center text-accent group-hover:scale-105 transition-transform">
                  <Cpu className="w-5 h-5" />
                </span>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-surface-elevated border border-surface-border text-accent">
                  MODULE 04
                </span>
              </div>
              <div>
                <h3 className="text-sm font-bold text-content-primary group-hover:text-accent transition-colors">
                  Tech & Hardware Mastery
                </h3>
                <p className="text-xs text-content-secondary mt-1 leading-relaxed">
                  Keyboard shortcuts, terminal, file checks, process diagnosis, and Git.
                </p>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-surface-border flex items-center justify-between text-xs text-accent font-semibold">
              <span>Open Module 4 Console</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </Card>

        </div>
      </div>

    </div>
  );
};

export default AdminIntelligenceBoard;
