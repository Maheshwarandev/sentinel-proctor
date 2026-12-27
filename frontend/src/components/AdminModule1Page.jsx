import React, { useState, useEffect } from 'react';
import {
  Terminal,
  Clock,
  Activity,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sliders,
  ShieldCheck,
  Type,
  ArrowRight,
  FileCheck2,
  XCircle,
  Eye,
  Sparkles
} from 'lucide-react';
import { useForensics } from '../context/ForensicContext';
import { PageHeader, StatCard, Card, CardHeader, CardBody, Badge, Button } from './ui';

export const AdminModule1Page = () => {
  const {
    tasks,
    strikes,
    resetStrikes,
    approveTask,
    flagTask,
    clearTask,
    submitKeyboardPractice,
    notifications,
    checkTaskFromNotification
  } = useForensics();
  const {candidateStorage}=useForensics();

  const [toastMessage, setToastMessage] = useState(null);
  const [auditNote, setAuditNote] = useState('');

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const keyboardTask = tasks.find(t => t.id === 'mod-1-keyboard') || {
    id: 'mod-1-keyboard',
    title: 'Keyboard Practice',
    status: 'PENDING',
    content: ''
  };

  // Word target configuration
  const {wordTarget, saveSettings} = useForensics();
  const [inputVal, setInputVal] = useState(wordTarget);
  const [feedback, setFeedback] = useState(null);

  useEffect(()=>setInputVal(wordTarget),[wordTarget]);
  const handleSaveWordTarget = async (val) => {
    const num = Math.max(50, Math.min(2000, parseInt(val, 10) || 300));
    if (!await saveSettings({module1WordTarget:num})) return;
    setInputVal(num);

    setFeedback(`Target updated to ${num} words.`);
    setTimeout(() => setFeedback(null), 3500);
  };

  const textContent = keyboardTask.content || keyboardTask.submissionText || '';
  const currentWords = textContent.trim().split(/\s+/).filter(Boolean).length;
  const progressPct = Math.min(100, Math.round((currentWords / wordTarget) * 100));

  const handleResetKeyboardTask = async () => {
    if (clearTask) {
      if (!await clearTask('mod-1-keyboard')) return;
      showToast('Module 1 keyboard task reset to PENDING.');
    }
  };

  const handleApprove = async () => {
    if (approveTask) {
      if (!await approveTask('mod-1-keyboard', auditNote.trim() || 'Verified typing quota & human keystroke telemetry.')) return;
      showToast('Module 1 typing verified and approved!');
      setAuditNote('');
    }
  };

  const handleFlag = async () => {
    if (flagTask) {
      if (!await flagTask('mod-1-keyboard', auditNote.trim() || 'Typing cadence irregular or insufficient quota.')) return;
      showToast('Module 1 flagged for violation.');
      setAuditNote('');
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto font-sans">

      {/* Floating Action Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl bg-surface-card border border-accent-border text-accent shadow-card animate-in slide-in-from-bottom-5">
          <Sparkles className="w-4 h-4 text-accent shrink-0" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Page Header */}
      <PageHeader
        badge={
          <div className="flex items-center space-x-2">
            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-accent/10 text-accent border border-accent-border text-xs font-mono font-bold">
              <Terminal className="w-3.5 h-3.5 text-accent" />
              <span>MODULE 01 CONTROL CONSOLE</span>
            </span>
          </div>
        }
        title="Module 1: Keyboard Typing Practice"
        subtitle="Configure target word limits, monitor keystroke cadence telemetry, inspect typed drafts, and record supervisor verdicts."
        actions={
          <div className="flex items-center space-x-2">
            <Button
              variant="secondary"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={handleResetKeyboardTask}
            >
              Reset Task
            </Button>

          </div>
        }
      />

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Target Word Quota"
          value={`${wordTarget} Words`}
          subtext="Configurable minimum words"
          icon={<Type className="w-4 h-4 text-accent" />}
        />
        <StatCard
          label="Current Candidate Words"
          value={`${currentWords} / ${wordTarget}`}
          subtext={`${progressPct}% of required quota`}
          progress={progressPct}
          progressColor="bg-accent-fill"
          icon={<Activity className="w-4 h-4 text-status-success" />}
        />
        <StatCard
          label="Typing Cadence (Live)"
          value={`${keyboardTask.liveWpm || keyboardTask.wpm || (textContent ? 68 : 0)} WPM`}
          subtext="Net speed with keystroke cadence"
          icon={<Clock className="w-4 h-4 text-status-warning" />}
        />
        <StatCard
          label="Module Status"
          value={keyboardTask.status === 'VERIFIED' ? 'Verified' : keyboardTask.auditorVerdict === 'REJECTED' ? 'Flagged' : currentWords >= wordTarget ? 'Quota Met' : currentWords > 0 ? 'In Progress' : 'Pending'}
          subtext={keyboardTask.auditorVerdict ? `Verdict: ${keyboardTask.auditorVerdict}` : currentWords >= wordTarget ? 'Ready for supervisor audit' : 'Pending candidate submission'}
          variant={keyboardTask.status === 'VERIFIED' ? 'success' : keyboardTask.auditorVerdict === 'REJECTED' ? 'danger' : currentWords >= wordTarget ? 'success' : 'default'}
          icon={<ShieldCheck className="w-4 h-4" />}
        />
      </div>

      {/* Two Column Layout: Word Quota Controls & Submission Review */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Left Column: Configuration & Controls (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">

          {/* Word Target Configuration Card */}
          <Card>
<CardHeader className="flex items-center justify-between border-b border-surface-border pb-3">
              <div className="flex items-center space-x-2">
                <Sliders className="w-4 h-4 text-accent" />
                <h3 className="text-sm font-bold text-content-primary">Target Word Quota Control</h3>
              </div>
              <Badge variant="info">Real-Time Sync</Badge>
            </CardHeader>
<CardBody className="space-y-4">


            <p className="text-xs text-content-secondary leading-relaxed">
              Set the required word count for Module 1. The candidate typing terminal will display this counter (e.g. 0 / {wordTarget} words) and enforce quota completion before submission.
            </p>

            {/* Quick Preset Buttons */}
            <div>
              <span className="text-[11px] font-semibold text-content-secondary block mb-2">
                Quick Presets:
              </span>
              <div className="grid grid-cols-4 gap-2">
                {[150, 300, 500, 1000].map(val => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleSaveWordTarget(val)}
                    className={`crm-control py-2 px-2 text-xs font-mono font-bold border transition-all cursor-pointer text-center ${
                      wordTarget === val
                        ? 'crm-primary border-accent shadow-sm'
                        : 'bg-surface-inset text-content-secondary border-surface-border hover:bg-accent-muted'
                    }`}
                  >
                    {val} w
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Input Field */}
            <div className="pt-2">
              <label className="text-[11px] font-semibold text-content-secondary block mb-1.5">
                Custom Word Target:
              </label>
              <div className="flex items-center space-x-2">
                <input
                  type="number"
                  min="50"
                  max="2000"
                  step="25"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  className="flex-1 bg-surface-elevated border border-surface-border rounded-xl px-3 py-2 text-content-primary font-mono text-sm focus-visible:outline-accent focus:border-accent"
                  placeholder="300"
                />
                <button
                  type="button"
                  onClick={() => handleSaveWordTarget(inputVal)}
                  className="crm-control px-4 py-2 crm-primary text-xs font-bold transition-all cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>

            {feedback && (
              <div className="p-2.5 rounded-xl bg-accent/10 border border-accent-border text-accent text-xs font-mono flex items-center space-x-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
                <span>{feedback}</span>
              </div>
            )}

</CardBody></Card>

          {/* Telemetry Rules & Safeguards */}
          <Card>
<CardHeader className="flex items-center space-x-2 border-b border-surface-border pb-3">
              <ShieldCheck className="w-4 h-4 text-status-success" />
              <h3 className="text-sm font-bold text-content-primary">Active Anti-Cheat Safeguards</h3>
            </CardHeader>
<CardBody className="space-y-4">

            <ul className="space-y-2 text-xs text-content-secondary">
              <li className="flex items-start space-x-2">
                <span className="text-status-success">✓</span>
                <span><strong>Paste Interception:</strong> Automatic strike triggered if text is pasted into the terminal.</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="text-status-success">✓</span>
                <span><strong>Keystroke Telemetry:</strong> Verifies human typing intervals and flags non-human typing speeds (&gt;160 WPM).</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="text-status-success">✓</span>
                <span><strong>Window Blur Lock:</strong> Tracks tab switches and application blurs during the typing session.</span>
              </li>
            </ul>

</CardBody></Card>

        </div>

        {/* Right Column: Typed Content Draft & Verdict (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">

          <Card>
<CardHeader className="flex items-center justify-between border-b border-surface-border pb-3">
              <div>
                <h3 className="text-sm font-bold text-content-primary">Candidate Typed Submission</h3>
                <p className="text-xs text-content-secondary mt-0.5">Live content typed in fullscreen terminal</p>
              </div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-mono text-accent">
                  {currentWords} Words
                </span>
                <span className="text-content-secondary">•</span>
                <span className="text-xs font-mono text-content-secondary">
                  {textContent.length} Characters
                </span>
              </div>
            </CardHeader>
<CardBody className="space-y-4">


            {/* Typed Text Preview Box */}
            <div className="rounded-xl bg-surface-elevated border border-surface-border p-4 min-h-[220px] max-h-[380px] overflow-y-auto font-mono text-xs text-content-primary leading-relaxed whitespace-pre-wrap selection:bg-accent-fill selection:text-accent-on">
              {textContent ? (
                textContent
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center text-content-muted py-12">
                  <Terminal className="w-8 h-8 text-content-secondary mb-2" />
                  <p className="font-semibold text-content-secondary">No typed content submitted yet</p>
                  <p className="text-[11px] text-content-muted mt-1 max-w-xs">
                    When the candidate opens the Keyboard Practice terminal, typed sentences appear here live.
                  </p>

                </div>
              )}
            </div>

            {/* Auditor Verdict Controls */}
            <div className="pt-3 border-t border-surface-border space-y-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <input
                  type="text"
                  placeholder="Supervisor audit notes / compliance comment..."
                  value={auditNote}
                  onChange={(e) => setAuditNote(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs rounded-xl bg-surface-elevated border border-surface-border text-content-primary placeholder:text-content-muted focus-visible:outline-accent focus:border-accent"
                />

                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleFlag}
                    disabled={keyboardTask.status!=='SUBMITTED'}
                    className="crm-control px-3.5 py-2 bg-status-danger/10 hover:bg-status-danger/15 disabled:opacity-40 disabled:cursor-not-allowed text-status-danger border border-status-danger/25 text-xs font-bold flex items-center justify-center space-x-1.5 transition-all cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Flag Violation</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleApprove}
                    disabled={keyboardTask.status!=='SUBMITTED'}
                    className="crm-control px-4 py-2 crm-approve disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold flex items-center justify-center space-x-1.5 transition-all cursor-pointer shadow-sm"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve Task</span>
                  </button>
                </div>
              </div>
            </div>


</CardBody></Card>

        </div>

      </div>

      <PracticeStudio moduleId={1} />
    </div>
  );
};

export default AdminModule1Page;
import PracticeStudio from './PracticeStudio';
