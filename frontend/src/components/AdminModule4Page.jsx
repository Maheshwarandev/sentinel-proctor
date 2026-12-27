import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Terminal,
  Activity,
  Folder,
  GitBranch,
  Check,
  XCircle,
  RotateCcw,
  Keyboard,
  Cpu,
  Clock,
  ShieldCheck,
  FileCode,
  Lock,
  Unlock,
  ChevronRight,
  AlertTriangle,
  Sparkles,
  Trophy,
  Sliders,
  Send,
  Zap
} from 'lucide-react';
import { useForensics } from '../context/ForensicContext';
import { PageHeader, StatCard, Card, CardHeader, CardBody, Badge, Button } from './ui';
import {
  track1_days,
  track2_days,
  track3_days,
  track4_days,
  track5_days
} from '../data/devSurvivalData';

const TRACK_CONFIG = [
  {
    id: 1,
    name: 'Keyboard Ninja',
    icon: Keyboard,
    color: 'cyan',
    accentText: 'text-accent',
    accentBg: 'bg-accent/10',
    accentBorder: 'border-accent-border',
    days: track1_days,
    type: 'shortcuts',
    itemLabel: 'Shortcuts'
  },
  {
    id: 2,
    name: 'Terminal Rookie',
    icon: Terminal,
    color: 'emerald',
    accentText: 'text-status-success',
    accentBg: 'bg-status-success/10',
    accentBorder: 'border-status-success/25',
    days: track2_days,
    type: 'challenges',
    itemLabel: 'CLI Commands'
  },
  {
    id: 3,
    name: 'File Architect',
    icon: FileCode,
    color: 'violet',
    accentText: 'text-status-review',
    accentBg: 'bg-status-review/10',
    accentBorder: 'border-status-review/25',
    days: track3_days,
    type: 'files',
    itemLabel: 'File Forensics'
  },
  {
    id: 4,
    name: 'Crash Doctor',
    icon: Activity,
    color: 'rose',
    accentText: 'text-status-danger',
    accentBg: 'bg-status-danger/10',
    accentBorder: 'border-status-danger/25',
    days: track4_days,
    type: 'processes',
    itemLabel: 'Process Targets'
  },
  {
    id: 5,
    name: 'Git Factory',
    icon: GitBranch,
    color: 'amber',
    accentText: 'text-status-warning',
    accentBg: 'bg-status-warning/10',
    accentBorder: 'border-status-warning/25',
    days: track5_days,
    type: 'steps',
    itemLabel: 'Conveyor Steps'
  }
];

export const AdminModule4Page = () => {
  const {
    tasks,
    approveTask,
    rejectTask,
    clearTask,
    submitTechHardwarePractice,
    notifications,
    checkTaskFromNotification
  } = useForensics();
  const {candidateStorage}=useForensics();

  const [selectedTrackId, setSelectedTrackId] = useState(1);
  const [feedbackNote, setFeedbackNote] = useState('');
  const [actionMessage, setActionMessage] = useState(null);

  const {drillProgress,saveDrill} = useForensics();
  const trackProgress = Object.fromEntries([1,2,3,4,5].map(id=>[id,drillProgress['mod4_t'+id+'Day']||1]));
  const techTask = tasks?.find(t => t.id === 'mod-4-techhardware') || {
    id: 'mod-4-techhardware',
    title: 'Module 4: Developer & OS Survival',
    status: 'PENDING',
    tracksCleared: 0
  };

  // Derive completed tracks: a track is completed if tDay > 6 or if techTask.tracksCleared >= trackId
  const isTrackMastered = (trackId) => {
    return trackProgress[trackId] > 6;
  };

  const completedTrackCount = [1, 2, 3, 4, 5].filter(id => isTrackMastered(id)).length;

  // Total days cleared across curriculum (each track has 6 days)
  const totalDaysCleared = [1, 2, 3, 4, 5].reduce((acc, id) => {
    if (isTrackMastered(id)) return acc + 6;
    return acc + Math.max(0, Math.min(6, (trackProgress[id] || 1) - 1));
  }, 0);

  const isSubmitted = techTask.status === 'SUBMITTED' || techTask.status === 'VERIFIED';
  const isVerified = techTask.status === 'VERIFIED';

  const showToast = (msg) => {
    setActionMessage(msg);
    setTimeout(() => setActionMessage(null), 4000);
  };

  const handleApprove = async () => {
    if (approveTask) {
      if (!await approveTask(
        'mod-4-techhardware',
        feedbackNote.trim() || 'Supervisor verified candidate developer OS and terminal skills.'
      )) return;
      showToast('Module 4 successfully verified and certified!');
      setFeedbackNote('');
    }
  };

  const handleReject = async () => {
    if (rejectTask) {
      if (!await rejectTask(
        'mod-4-techhardware',
        feedbackNote.trim() || 'Candidate needs to repeat Developer OS Survival disciplines.'
      )) return;
      showToast('Module 4 rejected. Candidate notified to retake disciplines.');
      setFeedbackNote('');
    }
  };

  const handleResetForCandidate = async () => {
    if(await clearTask('mod-4-techhardware')) showToast('Candidate progress reset.');
  };
  const handleCompleteSpecificTrack = async id => {
    if(await saveDrill({['mod4_t'+id+'Day']:7})) showToast('Track '+id+' marked complete by supervisor.');
  };
  const handleResetSpecificTrack = async id => {
    const patch=Object.fromEntries(['Day','Date','Index','Solved','Killed','Step'].map(k=>['mod4_t'+id+k,k==='Day'?1:null]));
    if(await saveDrill(patch)) showToast('Track '+id+' reset.');
  };

  const selectedTrack = TRACK_CONFIG.find(t => t.id === selectedTrackId) || TRACK_CONFIG[0];
  const selectedTrackCurrentDay = trackProgress[selectedTrack.id] || 1;
  const isSelectedTrackDone = isTrackMastered(selectedTrack.id);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto font-sans">

      {/* FEEDBACK TOAST */}
      {actionMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl bg-surface-card border border-accent-border text-accent shadow-card animate-in slide-in-from-bottom-5">
          <Sparkles className="w-4 h-4 text-accent shrink-0" />
          <span className="text-sm font-medium">{actionMessage}</span>
        </div>
      )}

      {/* HEADER SECTION */}
      <PageHeader
        badge={
          <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-accent/10 text-accent border border-accent-border text-xs font-mono font-bold">
            <Cpu className="w-3.5 h-3.5 text-accent" />
            <span>MODULE 04 SUPERVISOR CONTROL</span>
          </span>
        }
        title="Module 4: Developer & OS Survival"
        subtitle="Forensic operational verification across Terminal CLI, File Architecture, Process Management, Keyboard Shortcuts, and Git Workflows."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="secondary"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={handleResetForCandidate}
            >
              Force Reset Track
            </Button>
          </div>
        }
      />

      {/* KPI METRICS OVERVIEW (4 Balanced Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Disciplines Mastered"
          value={`${completedTrackCount} / 5`}
          subtext={`${completedTrackCount === 5 ? 'All 5 disciplines cleared' : `${5 - completedTrackCount} disciplines remaining`}`}
          icon={<Trophy className="w-4 h-4 text-accent" />}
          progress={completedTrackCount * 20}
          progressColor="bg-accent-fill"
          variant={completedTrackCount === 5 ? 'success' : 'default'}
        />
        <StatCard
          label="Curriculum Progress"
          value={`${totalDaysCleared} / 30 Days`}
          subtext={`${Math.round((totalDaysCleared / 30) * 100)}% of total syllabus`}
          icon={<Terminal className="w-4 h-4 text-status-success" />}
          progress={Math.round((totalDaysCleared / 30) * 100)}
          progressColor="bg-emerald-500"
        />
        <StatCard
          label="Candidate Submission"
          value={isVerified ? 'Verified' : isSubmitted ? 'Pending Review' : 'In Training'}
          subtext={isVerified ? 'Competency certified' : isSubmitted ? 'Ready for supervisor sign-off' : 'Active in workstation'}
          icon={<Activity className="w-4 h-4 text-status-warning" />}
          variant={isVerified ? 'success' : isSubmitted ? 'warning' : 'default'}
        />
        <StatCard
          label="Availability"
          value="Open 24/7"
          subtext="Time locks removed"
          icon={<Clock className="w-4 h-4 text-status-review" />}
          variant="success"
        />
      </div>

      {/* SUPERVISOR VERIFICATION & AUDIT ACTIONS */}
      <Card className="bg-surface-card border-surface-border">
        <CardBody className="p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-xl">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-accent" />
                <h3 className="text-base font-bold text-content-primary">
                  Supervisor Audit Verdict
                </h3>
                <Badge variant={isVerified ? 'success' : isSubmitted ? 'warning' : 'neutral'}>
                  {isVerified ? 'CERTIFIED' : isSubmitted ? 'AWAITING VERDICT' : 'INCOMPLETE'}
                </Badge>
              </div>
              <p className="text-xs text-content-secondary leading-relaxed">
                {isVerified
                  ? 'Candidate developer operational skills have been formally certified by the supervisor.'
                  : isSubmitted
                  ? 'Candidate submitted Module 4 practical disciplines. Inspect curriculum logs below before recording a final audit decision.'
                  : 'Candidate has not submitted Module 4 yet.'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="text"
                placeholder="Audit comments / feedback note..."
                value={feedbackNote}
                onChange={(e) => setFeedbackNote(e.target.value)}
                className="px-3.5 py-2 text-xs rounded-xl bg-surface-base border border-surface-border text-content-primary placeholder:text-content-secondary focus-visible:outline-accent focus:border-accent-border min-w-[240px]"
              />
              <div className="flex items-center gap-2">
                <Button
                  variant="danger"
                  disabled={!isSubmitted || isVerified}
                  onClick={handleReject}
                  icon={<XCircle className="w-4 h-4" />}
                >
                  Reject
                </Button>
                <Button
                  variant="success"
                  disabled={!isSubmitted || isVerified}
                  onClick={handleApprove}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  Approve
                </Button>

              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* 5 DISCIPLINE CARDS BREAKDOWN */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-content-secondary uppercase tracking-wider">
            OS Disciplines Verified
          </h3>
          <span className="text-xs text-content-secondary">
            Click any discipline to view its day-by-day forensic syllabus
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {TRACK_CONFIG.map((t) => {
            const Icon = t.icon;
            const currentDay = trackProgress[t.id] || 1;
            const isMastered = isTrackMastered(t.id);
            const isSelected = selectedTrackId === t.id;
            const clearedDays = isMastered ? 6 : Math.max(0, Math.min(6, currentDay - 1));
            const pct = Math.round((clearedDays / 6) * 100);

            return (
              <div
                key={t.id}
                onClick={() => setSelectedTrackId(t.id)}
                className={`crm-card p-4 cursor-pointer text-left relative overflow-hidden group ${
                  isSelected
                    ? `${t.accentBg} ${t.accentBorder} shadow-card ring-1 ring-accent`
                    : 'bg-surface-card border-surface-border hover:border-surface-border/80 hover:bg-surface-card'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
                    isMastered
                      ? 'bg-status-success/10 border-status-success/25 text-status-success'
                      : `${t.accentBg} ${t.accentBorder} ${t.accentText}`
                  }`}>
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <Badge variant={isMastered ? 'success' : clearedDays > 0 ? 'warning' : 'neutral'}>
                    {isMastered ? 'Mastered' : clearedDays > 0 ? `Day ${currentDay}/6` : 'Pending'}
                  </Badge>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-mono text-content-secondary block">
                    TRACK 0{t.id}
                  </span>
                  <h4 className="text-sm font-bold text-content-primary truncate">
                    {t.name}
                  </h4>
                  <p className="text-xs text-content-secondary">
                    {isMastered ? 'All 6 Days Cleared' : `${clearedDays} of 6 Days Cleared`}
                  </p>
                </div>

                {/* Progress bar */}
                <div className="mt-3.5 w-full bg-surface-base h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      isMastered ? 'bg-emerald-400' : 'bg-accent-fill'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SELECTED DISCIPLINE FORENSIC SYLLABUS INSPECTOR */}
      <Card className="bg-surface-card border-surface-border overflow-hidden">
        <CardHeader className="p-5 border-b border-surface-border flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center border ${selectedTrack.accentBg} ${selectedTrack.accentBorder} ${selectedTrack.accentText}`}>
              <selectedTrack.icon className="w-4.5 h-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-content-primary">
                  Track 0{selectedTrack.id}: {selectedTrack.name} Syllabus
                </h3>
                <Badge variant={isSelectedTrackDone ? 'success' : 'neutral'}>
                  {isSelectedTrackDone ? 'Mastered' : `Day ${selectedTrackCurrentDay} of 6`}
                </Badge>
              </div>
              <p className="text-xs text-content-secondary mt-0.5">
                {selectedTrack.days?.length || 6} Days of Progressive Drills ({selectedTrack.itemLabel})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={() => handleResetSpecificTrack(selectedTrack.id)}
            >
              Reset Track
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Check className="w-3.5 h-3.5" />}
              onClick={() => handleCompleteSpecificTrack(selectedTrack.id)}
            >
              Master Track
            </Button>
          </div>
        </CardHeader>

        <CardBody className="p-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {selectedTrack.days.map((d) => {
              const itemsList = d.shortcuts || d.challenges || d.files || d.processes || d.steps || [];
              const isDayCleared = isSelectedTrackDone || selectedTrackCurrentDay > d.day;
              const isDayCurrent = !isSelectedTrackDone && selectedTrackCurrentDay === d.day;
              const isDayLocked = !isSelectedTrackDone && selectedTrackCurrentDay < d.day;

              return (
                <div
                  key={d.day}
                  className={`crm-row p-4 rounded-xl border ${
                    isDayCleared
                      ? 'bg-status-success/10 border-status-success/25'
                      : isDayCurrent
                      ? 'bg-accent/10 border-accent-border shadow-sm'
                      : 'bg-surface-base/60 border-surface-border'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-mono font-bold tracking-wider uppercase text-content-secondary">
                      Day {d.day}
                    </span>
                    <Badge variant={isDayCleared ? 'success' : isDayCurrent ? 'warning' : 'neutral'}>
                      {isDayCleared ? 'Cleared' : isDayCurrent ? 'In Progress' : 'Locked'}
                    </Badge>
                  </div>

                  <h5 className="text-sm font-semibold text-content-primary mb-1">
                    {d.title}
                  </h5>

                  <p className="text-xs text-content-secondary line-clamp-2 mb-3">
                    {d.scenario || d.description || `${itemsList.length} drill targets configured.`}
                  </p>

                  <div className="pt-2 border-t border-surface-border/40 flex items-center justify-between text-[11px] text-content-secondary">
                    <span>{itemsList.length} {selectedTrack.itemLabel}</span>
                    {isDayCleared && <CheckCircle2 className="w-3.5 h-3.5 text-status-success" />}
                  </div>
                </div>
              );
            })}
          </div>
        </CardBody>
      </Card>
      <PracticeStudio moduleId={4} />
    </div>
  );
};

export default AdminModule4Page;
import PracticeStudio from './PracticeStudio';
