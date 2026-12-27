import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileCode, Shield, ShieldAlert } from 'lucide-react';
import { track3_days } from '../../data/devSurvivalData';
import { DayProgressStrip, TrackComplete, TrackShell } from './shared';

const fileActions = [...new Set(track3_days.flatMap(day => day.files.map(file => file.actionNeeded.toLowerCase())))].sort();

export default function FileArchitect({ day, setDay, solved, setSolved, onBack, onNext }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const isComplete = day > track3_days.length;
  const currentDay = track3_days[Math.min(day - 1, track3_days.length - 1)];

  // Auto-select the next unsolved file so learners never have to hunt.
  useEffect(() => {
    if (isComplete || !currentDay) return;
    if (!selectedFile || solved.includes(selectedFile.id) || !currentDay.files.some(f => f.id === selectedFile.id)) {
      const next = currentDay.files.find(f => !solved.includes(f.id)) || null;
      setSelectedFile(next);
    }
  }, [day, solved, isComplete]);

  const handleAction = action => {
    if (!selectedFile) return;
    if (selectedFile.actionNeeded.toLowerCase() === action.toLowerCase()) {
      const nextSolved = [...solved, selectedFile.id];
      setError('');
      if (nextSolved.length >= currentDay.files.length) {
        setFeedback(`✓ ${selectedFile.fileName} triaged — Day ${day} complete!`);
        setDay(d => d + 1);
        setSolved([]);
        setSelectedFile(null);
      } else {
        setFeedback(`✓ ${selectedFile.fileName} correctly handled.`);
        setSolved(nextSolved);
      }
    } else {
      setFeedback('');
      setError(`Incorrect action for ${selectedFile.fileName}. Read the file details carefully.`);
    }
  };

  return (
    <TrackShell
      trackId={3}
      day={day}
      maxDays={track3_days.length}
      dayTitle={isComplete ? 'Mastered' : currentDay?.title}
      badgeText={isComplete ? '6/6 days' : `${solved.length}/${currentDay?.files?.length || 0} files`}
      ariaLabel="File Architect Workbench"
      onBack={onBack}
    >
      {isComplete ? (
        <TrackComplete trackId={3} onBack={onBack} onNext={onNext} nextLabel="Open Crash Doctor" />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DayProgressStrip day={day} maxDays={track3_days.length} trackId={3} />
            <span className="text-xs text-content-secondary font-medium">
              {solved.length}/{currentDay?.files?.length || 0} files inspected
            </span>
          </div>

          {feedback && (
            <div role="status" className="bg-status-success/10 text-status-success border border-status-success/25 rounded-xl px-4 py-2.5 text-xs font-semibold">
              {feedback}
            </div>
          )}
          {error && (
            <div role="alert" className="bg-status-danger/10 text-status-danger border border-status-danger/25 rounded-xl px-4 py-2.5 text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <aside className="lg:col-span-5 crm-card p-4 space-y-2">
              <div className="flex items-center justify-between px-1 pb-2 border-b border-surface-border">
                <span className="text-[11px] font-bold uppercase tracking-widest text-content-muted flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" /> Incoming Files
                </span>
                <span className="text-[11px] font-mono text-content-secondary">Day {day}</span>
              </div>
              <div className="space-y-1.5">
                {currentDay?.files?.map(file => {
                  const isSolved = solved.includes(file.id);
                  const isSelected = selectedFile?.id === file.id;
                  return (
                    <button
                      key={file.id}
                      type="button"
                      disabled={isSolved}
                      onClick={() => { setSelectedFile(file); setError(''); }}
                      className={`crm-control w-full p-3.5 rounded-xl border flex items-center gap-3 text-left transition-all ${
                        isSolved
                          ? 'bg-status-success/10 border-status-success/25 opacity-70 cursor-default'
                          : isSelected
                          ? 'bg-status-review/10 border-status-review/30 shadow-sm cursor-pointer'
                          : 'bg-surface-elevated border-surface-border hover:border-status-review/25 hover:bg-status-review/5 cursor-pointer'
                      }`}
                    >
                      <FileCode className={`w-5 h-5 shrink-0 ${isSolved ? 'text-status-success' : isSelected ? 'text-status-review' : 'text-content-secondary'}`} />
                      <div className="flex-1 min-w-0">
                        <p className="font-mono text-sm font-semibold text-content-primary truncate">{file.fileName}</p>
                        <p className="text-[11px] text-content-secondary mt-0.5 truncate">{file.fileType}</p>
                      </div>
                      {isSolved && <CheckCircle2 className="w-4 h-4 text-status-success shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </aside>

            <section className="lg:col-span-7 crm-card p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-surface-border">
                <h2 className="text-xs font-bold uppercase tracking-widest text-content-muted flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-status-review" /> Security Inspector
                </h2>
                {selectedFile && (
                  <span className="crm-badge crm-review font-mono">{selectedFile.fileType}</span>
                )}
              </div>

              {selectedFile ? (
                <div className="space-y-5">
                  <div className="p-4 sm:p-5 rounded-xl bg-surface-elevated border border-surface-border space-y-2">
                    <p className="font-mono text-base sm:text-lg font-bold text-status-review break-words">
                      {selectedFile.fileName}
                    </p>
                    <p className="text-sm text-content-secondary leading-relaxed">
                      {selectedFile.explanation}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-content-muted mb-2.5">
                      Choose triage action
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {fileActions.map(action => (
                        <button
                          key={action}
                          type="button"
                          onClick={() => handleAction(action)}
                          className={`crm-control p-3 text-xs sm:text-sm text-left font-semibold border transition-all cursor-pointer ${
                            action.includes('delete') || action.includes('malware') || action.includes('quarantine')
                              ? 'bg-status-danger/10 hover:bg-status-danger/15 text-status-danger border-status-danger/25'
                              : action.includes('verify') || action.includes('disable') || action.includes('extract')
                              ? 'bg-status-warning/10 hover:bg-status-warning/15 text-status-warning border-status-warning/25'
                              : 'bg-surface-elevated hover:bg-accent-muted text-content-primary border-surface-border'
                          }`}
                        >
                          {action.charAt(0).toUpperCase() + action.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-14 text-content-secondary">
                  <FileCode className="w-10 h-10 mb-3 opacity-35" />
                  <p className="text-sm">Select a file to inspect</p>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </TrackShell>
  );
}
