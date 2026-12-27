import {LiveProctor} from './LiveProctor';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Zap,
  Clock,
  Activity,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sliders,
  ShieldCheck,
  Layers,
  Calendar,
  Sparkles,
  Trophy,
  RefreshCw,
  Brain,
  Target,
  Play
} from 'lucide-react';
import { useForensics } from '../context/ForensicContext';
import { PageHeader, StatCard, Card, CardHeader, CardBody, Badge, Button } from './ui';

export const AdminModule2Page = () => {
  const {
    tasks,
    module2QuestionLimit = 50,
    updateModule2QuestionLimit,
    module2UnlockedDay = 1,
    resetModule2ToDay1,
    updateModule2UnlockedDay,
    module2WindowEnabled = true,
    module2WindowStartHour = 19,
    module2WindowEndHour = 22,
    module2AdminBypass = false,
    updateModule2WindowEnabled,
    updateModule2AdminBypass,
    updateModule2WindowHours,
    getModule2TimeStatus,
    notifications,
    checkTaskFromNotification
  } = useForensics();
  const {completedDays,candidateId,zone,syncRequest,saveSettings,approveTask,rejectTask}=useForensics();

  const duoTask = tasks.find(t => t.id === 'mod-2-duolingo') || {
    id: 'mod-2-duolingo',
    title: 'English Assessment',
    status: 'PENDING',
    results: []
  };

  const unlockedDay = Math.max(1, module2UnlockedDay);



  // Question limit input
  const [customLimitInput, setCustomLimitInput] = useState(module2QuestionLimit);
  useEffect(()=>setCustomLimitInput(module2QuestionLimit),[module2QuestionLimit]);
  const [limitFeedback, setLimitFeedback] = useState(null);
  const [timeFeedback, setTimeFeedback] = useState(null);

  // 1-second live clock ticker
  const [, setTimeTick] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setTimeTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const timeStatus = typeof getModule2TimeStatus === 'function'
    ? getModule2TimeStatus()
    : { isActive: true, isBypassed: false, isEnabled: false, formattedWindow: "7:00 PM – 10:00 PM", statusLabel: "ACTIVE", countdownOpen: "00:00:00", countdownClose: "00:00:00" };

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
        console.warn('[AdminModule2Page] Could not load submissions for heatmap:', err);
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

    if (!sessionLogs.some(log=>log.module2Assessment?.length) && duoTask && Array.isArray(duoTask.results) && duoTask.results.length > 0) {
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

    categories.sort((a, b) => a.accuracy - b.accuracy);
    return categories;
  }, [sessionLogs, duoTask]);

  // Day Reset handler
  const handleResetToDay1 = () => {
    if (window.confirm("Reset Module 2 progress back to Day 1?")) {
      resetModule2ToDay1();

      setLimitFeedback("Day progress reset to Day 1 (broadcasted to candidate).");
      setTimeout(() => setLimitFeedback(null), 3500);
    }
  };

  const handleSelectActiveDay = (dayNum) => {
    const parsed = Math.max(1, Math.min(30, parseInt(dayNum, 10) || 1));
    updateModule2UnlockedDay(parsed);
    setLimitFeedback(`Active Day set to Day ${parsed} (broadcasted to candidate).`);
    setTimeout(() => setLimitFeedback(null), 3500);
  };

  const handleSaveQuestionLimit = async (limit) => {
    const success = await updateModule2QuestionLimit(limit);
    if (success) {
      setLimitFeedback(`Question limit updated to ${limit} questions.`);
      setTimeout(() => setLimitFeedback(null), 3500);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto font-sans">

      {/* Page Header */}
      <PageHeader
        badge={
          <div className="flex items-center space-x-2">
            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-status-warning/10 text-status-warning border border-status-warning/25 text-xs font-mono font-bold">
              <Zap className="w-3.5 h-3.5 text-status-warning" />
              <span>MODULE 02 CONTROL CONSOLE</span>
            </span>
          </div>
        }
        title="Module 2: 3-Pillar Daily Learning Quest"
        subtitle="Manage the 30-day sequential unlocking curriculum, set question limits, and view category weakness heatmaps."
        actions={
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handleResetToDay1}
              className="crm-control px-3.5 py-2 bg-status-danger/10 hover:bg-status-danger/15 text-status-danger border border-status-danger/25 text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer shadow-sm"
              title="Reset Module 2 progress to Day 1"
            >
              <RotateCcw className="w-3.5 h-3.5 text-status-danger" />
              <span>Reset to Day 1</span>
            </button>
          </div>
        }
      />

      <LiveProctor key={candidateId} viewer />
      {duoTask.status==='SUBMITTED' && <form className="flex flex-wrap gap-3 rounded-xl border border-surface-border p-4" onSubmit={e=>e.preventDefault()}>
        <input name="note" placeholder="Feedback on this assessment" className="min-w-0 flex-1 rounded bg-surface-inset p-2"/>
        <button className="crm-control crm-destructive px-3 py-2" type="button" onClick={e=>rejectTask(duoTask.id,e.currentTarget.form.elements.note.value)}>Return for revision</button>
        <button className="crm-control crm-primary px-3 py-2" type="button" onClick={e=>approveTask(duoTask.id,e.currentTarget.form.elements.note.value)}>Approve assessment</button>
      </form>}
      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Active Day (Supervisor Set)"
          value={`Day ${unlockedDay} / 30`}
          subtext="Standby until supervisor starts"
          icon={<Calendar className="w-4 h-4 text-status-warning" />}
        />
        <StatCard
          label="Completed Days"
          value={`${completedDays.length} / 30 Done`}
          subtext="Recorded passed sessions"
          progress={Math.round((completedDays.length / 30) * 100)}
          progressColor="bg-emerald-500"
          icon={<Trophy className="w-4 h-4 text-status-success" />}
        />
        <StatCard
          label="Question Limit per Session"
          value={`${module2QuestionLimit} Questions`}
          subtext="70% pass threshold required"
          icon={<Target className="w-4 h-4 text-accent" />}
        />
        <StatCard
          label="Latest Quiz Score"
          value={duoTask.quizScore != null ? `${duoTask.quizScore} / ${duoTask.totalQuestions || module2QuestionLimit}` : 'Awaiting Test'}
          subtext={duoTask.percentage != null ? `${duoTask.percentage}% accuracy verified` : 'No score recorded yet'}
          variant={duoTask.status === 'VERIFIED' ? 'success' : 'default'}
          icon={<ShieldCheck className="w-4 h-4" />}
        />
      </div>

      {/* Main Grid: Controls & 4-Pillars / Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Left Column: Supervisor Day Controller & Question Limit (6 cols) */}
        <div className="lg:col-span-6 space-y-6">

          {/* Supervisor Day Control Card */}
          <Card>
<CardHeader className="flex items-center justify-between border-b border-surface-border pb-3">
              <div className="flex items-center space-x-2">
                <Calendar className="w-4 h-4 text-status-warning" />
                <h3 className="text-sm font-bold text-content-primary">Supervisor Day-by-Day Controller</h3>
              </div>
              <Badge variant="warning">Manual Command</Badge>
            </CardHeader>
<CardBody className="space-y-4">


            <p className="text-xs text-content-secondary leading-relaxed">
              Control when each day starts. The candidate will remain on the commanded day until you choose to unlock the next session.
            </p>

            {/* Set Active Day Dropdown & Reset */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="flex-1 min-w-[160px]">
                <label className="text-[11px] font-semibold text-content-secondary block mb-1">
                  Select Active Day:
                </label>
                <select
                  value={unlockedDay}
                  onChange={(e) => handleSelectActiveDay(e.target.value)}
                  className="w-full bg-surface-elevated border border-surface-border rounded-xl px-3 py-2 text-content-primary font-mono text-sm focus-visible:outline-accent focus:border-amber-500 cursor-pointer"
                >
                  {Array.from({ length: 30 }, (_, i) => i + 1).map(d => (
                    <option key={d} value={d}>
                      Day {d} {d === 1 ? '(Default Start)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="shrink-0 pt-5">
                <button
                  type="button"
                  onClick={handleResetToDay1}
                  className="crm-control px-4 py-2 bg-status-danger/10 hover:bg-status-danger/15 text-status-danger border border-status-danger/25 text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-status-danger" />
                  <span>Reset to Day 1</span>
                </button>
              </div>
            </div>

            {limitFeedback && (
              <div className="p-2.5 rounded-xl bg-status-warning/10 border border-status-warning/25 text-status-warning text-xs font-mono flex items-center space-x-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-status-warning" />
                <span>{limitFeedback}</span>
              </div>
            )}

</CardBody></Card>

          {/* Question Limit Configuration Card */}
          <Card>
<CardHeader className="flex items-center justify-between border-b border-surface-border pb-3">
              <div className="flex items-center space-x-2">
                <Sliders className="w-4 h-4 text-accent" />
                <h3 className="text-sm font-bold text-content-primary">Questions per Assessment</h3>
              </div>
              <Badge variant="info">Synced with Dealer API</Badge>
            </CardHeader>
<CardBody className="space-y-4">


            <p className="text-xs text-content-secondary leading-relaxed">
              Configure how many questions Gemini AI deals for each assessment session. Default is 50, but you can set 5 or 10 for quick drills.
            </p>

            {/* Quick Limit Presets */}
            <div>
              <span className="text-[11px] font-semibold text-content-secondary block mb-2">
                Quick Presets:
              </span>
              <div className="grid grid-cols-5 gap-2">
                {[5, 10, 15, 25, 50].map(val => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleSaveQuestionLimit(val)}
                    className={`crm-control py-2 px-2 text-xs font-mono font-bold border transition-all cursor-pointer text-center ${
                      module2QuestionLimit === val
                        ? 'crm-primary border-amber-400 shadow-sm'
                        : 'bg-surface-inset text-content-secondary border-surface-border hover:bg-accent-muted'
                    }`}
                  >
                    {val} Qs
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Input */}
            <div className="pt-1">
              <label className="text-[11px] font-semibold text-content-secondary block mb-1">
                Custom Question Count:
              </label>
              <div className="flex items-center space-x-2">
                <input
                  type="number"
                  min="3"
                  max="100"
                  value={customLimitInput}
                  onChange={(e) => setCustomLimitInput(e.target.value)}
                  className="flex-1 bg-surface-elevated border border-surface-border rounded-xl px-3 py-2 text-content-primary font-mono text-sm focus-visible:outline-accent focus:border-amber-500"
                  placeholder="50"
                />
                <button
                  type="button"
                  onClick={() => handleSaveQuestionLimit(customLimitInput)}
                  className="crm-control px-4 py-2 crm-primary text-xs font-bold transition-all cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </div>

</CardBody></Card>

          {/* Open 24/7 Status Card */}
          <Card>
            <CardBody className="flex items-center justify-between gap-3 py-4">
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-status-success shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-content-primary">Always Open</h3>
                  <p className="text-xs text-content-secondary">Assessments and handwriting are available 24/7.</p>
                </div>
              </div>
              <Badge variant="success" dot>Open 24/7</Badge>
            </CardBody>
          </Card>

        </div>

        {/* Right Column: 3-Pillars & Student Weakness Heatmap (6 cols) */}
        <div className="lg:col-span-6 space-y-6">

          {/* 3 Pillars Overview Card */}
          <Card>
<CardHeader className="flex items-center justify-between border-b border-surface-border pb-3">
              <div className="flex items-center space-x-2">
                <Layers className="w-4 h-4 text-status-success" />
                <h3 className="text-sm font-bold text-content-primary">3 Essential Daily Disciplines</h3>
              </div>
              <Badge variant="success">Standardized</Badge>
            </CardHeader>
<CardBody className="space-y-4">


            <div className="space-y-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-status-success/10 border border-status-success/25 flex items-start space-x-2.5">
                <span className="text-base">💻</span>
                <div>
                  <h4 className="font-bold text-status-success">Pillar 1: Basic Coding</h4>
                  <p className="text-content-secondary text-[11px] mt-0.5">Variables, let/const, simple if-else, for loops, functions, array index, console.log.</p>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-status-review/10 border border-status-review/25 flex items-start space-x-2.5">
                <span className="text-base">📖</span>
                <div>
                  <h4 className="font-bold text-status-review">Pillar 2: English Grammar</h4>
                  <p className="text-content-secondary text-[11px] mt-0.5">Present/past/future tenses, prepositions, articles, and sentence construction.</p>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-accent/10 border border-accent-border flex items-start space-x-2.5">
                <span className="text-base">🗣️</span>
                <div>
                  <h4 className="font-bold text-accent">Pillar 3: English Fluency & Spoken Practice</h4>
                  <p className="text-content-secondary text-[11px] mt-0.5">Workplace greetings, video call dialogue, and native audio listen-and-repeat practice.</p>
                </div>
              </div>
            </div>

</CardBody></Card>

          {/* Student Category Weakness Heatmap */}
          <Card>
<CardHeader className="flex items-center justify-between border-b border-surface-border pb-3">
              <div className="flex items-center space-x-2">
                <Brain className="w-4 h-4 text-status-review" />
                <h3 className="text-sm font-bold text-content-primary">Student Category Weakness Heatmap</h3>
              </div>
              <Badge variant="neutral">Auto-Evaluated</Badge>
            </CardHeader>
<CardBody className="space-y-4">


            {weaknessStats.length === 0 ? (
              <p className="text-xs text-content-muted py-4 text-center">
                No session questions evaluated yet. Run a practice test to populate accuracy diagnostics.
              </p>
            ) : (
              <div className="space-y-3">
                {weaknessStats.map(stat => (
                  <div key={stat.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-content-secondary">{stat.category}</span>
                      <span className={`font-mono font-bold ${
                        stat.accuracy >= 75 ? 'text-status-success' : stat.accuracy >= 50 ? 'text-status-warning' : 'text-status-danger'
                      }`}>
                        {stat.accuracy}% ({stat.correct}/{stat.total})
                      </span>
                    </div>
                    <div className="w-full bg-surface-elevated rounded-full h-1.5 overflow-hidden border border-surface-border">
                      <div
                        className={`h-full rounded-full transition-all ${
                          stat.accuracy >= 75 ? 'bg-emerald-500' : stat.accuracy >= 50 ? 'bg-amber-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${stat.accuracy}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

</CardBody></Card>

        </div>

      </div>

      <PracticeStudio moduleId={2} />
    </div>
  );
};

export default AdminModule2Page;
import PracticeStudio from './PracticeStudio';
