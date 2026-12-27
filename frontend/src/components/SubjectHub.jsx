import React, { useState, useEffect, useRef } from 'react';
import { Card } from './ui/Card';
import PracticeStudio from './PracticeStudio';
import {
  Terminal,
  CheckCircle2,
  AlertOctagon,
  Clock,
  Activity,
  Sparkles,
  Send,
  Camera,
  RotateCcw,
  BookOpen,
  X,
  Maximize2,
  Minimize2,
  Cpu,
  FileCheck,
  Edit3,
  Zap,
  Plus,
  Lock,
  RefreshCw
} from 'lucide-react';
import { useForensics, INITIAL_TASKS } from '../context/ForensicContext';
import { EnglishQuizModal } from './EnglishQuizModal';
import { Module2RoadmapLanding } from './Module2RoadmapLanding';
import { Module4DeveloperSkills } from './Module4DeveloperSkills';
import { WRITING_TOPICS } from '../data/writingTopics';

export const SubjectHub = ({startDrills=false}) => {
  const {
    tasks,
    submitKeyboardPractice,
    submitDuolingoPractice,
    submitWritingPractice,
    submitTechHardwarePractice,
    clearTask,
    triggerRedLockdown,
    isAllTasksCompleted,
    unlockNewDayTasks,
    module2QuestionLimit = 50,
    currentStreak = 0,
    trustScore = 100,
    getModule2TimeStatus,
    syncAllTasksToServer
  } = useForensics();
  const {candidateStorage,candidateId,wordTarget,zone,settingsReady}=useForensics();

  const [isSyncingAll, setIsSyncingAll] = useState(false);

  const module2TimeStatus = typeof getModule2TimeStatus === 'function' ? getModule2TimeStatus() : null;
  const isModule3TimeUnlocked = module2TimeStatus ? module2TimeStatus.isActive : true;

  const [timeUntilTomorrow, setTimeUntilTomorrow] = useState({ hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
      const diffMs = Math.max(0, tomorrow.getTime() - now.getTime());
      const hours = Math.floor(diffMs / (1000 * 60 * 60));
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);
      setTimeUntilTomorrow({ hours, minutes, seconds });
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, []);

  const isLightWritingCanvas = false;

  const [isPageClosed, setIsPageClosed] = useState(false);

  const handleCloseWindow = () => {
    setIsPageClosed(true);
    try {
      window.open('', '_self', '');
      window.close();
    } catch (e) {}
    try {
      window.close();
    } catch (e) {}
    setTimeout(() => {
      try {
        if (!window.closed) {
          window.location.href = 'about:blank';
        }
      } catch (e) {}
    }, 200);
  };

  const keyboardTask = (Array.isArray(tasks) && tasks.find(t => t?.id === 'mod-1-keyboard')) || INITIAL_TASKS[0];
  const duolingoTask = (Array.isArray(tasks) && tasks.find(t => t?.id === 'mod-2-duolingo')) || INITIAL_TASKS[1];
  const writingTask = (Array.isArray(tasks) && tasks.find(t => t?.id === 'mod-3-writing')) || INITIAL_TASKS[2];
  const techHardwareTask = (Array.isArray(tasks) && tasks.find(t => t?.id === 'mod-4-techhardware')) || INITIAL_TASKS[3];

  // Windows 11 English Assessment Engine Modal State
  const [isRoadmapOpen, setIsRoadmapOpen] = useState(false);
  const [isEnglishQuizOpen, setIsEnglishQuizOpen] = useState(false);
  const [activeSession, setActiveSession] = useState(null);

  // Module 4 Developer Skills Modal State
  const [isDeveloperSkillsOpen, setIsDeveloperSkillsOpen] = useState(startDrills);

  // -------------------------------------------------------------
  // MODULE 1: FULLSCREEN BLACK WRITING CANVAS STATE
  // -------------------------------------------------------------
  const [isWritingAreaOpen, setIsWritingAreaOpen] = useState(false);
  const isWritingAreaOpenRef = useRef(false);
  const [inputText, setInputText] = useState(keyboardTask?.submissionText || '');
  const [typingSeconds, setTypingSeconds] = useState(0);
  const [fullSessionSeconds, setFullSessionSeconds] = useState(0);
  const fullTimerRef = useRef(null);
  const [isTypingActive, setIsTypingActive] = useState(false);
  const isTypingActiveRef = useRef(false);
  const [pasteBlockedAlert, setPasteBlockedAlert] = useState(null);
  const [tabSwitchesCount, setTabSwitchesCount] = useState(0);
  const [blurCount, setBlurCount] = useState(0);
  const [pasteAttempts, setPasteAttempts] = useState(0);
  const [keystrokesCount, setKeystrokesCount] = useState(keyboardTask?.telemetry?.totalKeystrokes || 0);
  const [hubNotification, setHubNotification] = useState(null);

  // Security bypass flag for onPaste interception during programmatic state restoration
  const [isPasteInterceptionEnabled, setIsPasteInterceptionEnabled] = useState(true);
  const isPasteInterceptionEnabledRef = useRef(true);

  // Auto-save & draft restoration tracking refs
  const lastSavedTextRef = useRef(keyboardTask?.submissionText || '');
  const inputTextRef = useRef(inputText);

  // Synchronize inputTextRef to avoid stale closures in auto-save timers
  useEffect(() => {
    inputTextRef.current = inputText;
  }, [inputText]);

  // MODULE 1 DRAFT RESTORATION & CRITICAL SECURITY BYPASS (ON MOUNT)
  useEffect(() => {
    try {
      const savedDraft = sessionStorage.getItem(`mod1_draft_${candidateId}`);
      if (savedDraft) {
        // CRITICAL SECURITY BYPASS: Temporarily disable onPaste interception flag
        // so state restoration does not trigger a false-positive security strike
        isPasteInterceptionEnabledRef.current = false;
        setIsPasteInterceptionEnabled(false);

        setInputText(savedDraft);
        inputTextRef.current = savedDraft;
        lastSavedTextRef.current = savedDraft;

        // Re-enable anti-paste listener immediately after the draft is loaded
        const reEnableTimer = setTimeout(() => {
          isPasteInterceptionEnabledRef.current = true;
          setIsPasteInterceptionEnabled(true);
        }, 50);

        return () => clearTimeout(reEnableTimer);
      }
    } catch (err) {
      console.warn('[SubjectHub] Failed to restore mod1_draft from sessionStorage:', err);
    }
  }, []);

  // MODULE 1 AUTO-SAVE: Saves text buffer to sessionStorage every 5s if changed
  useEffect(() => {
    const autoSaveInterval = setInterval(() => {
      const currentText = inputTextRef.current;
      if (currentText !== lastSavedTextRef.current) {
        try {
          sessionStorage.setItem(`mod1_draft_${candidateId}`, currentText);
          lastSavedTextRef.current = currentText;
        } catch (err) {
          console.warn('[SubjectHub] Auto-save to sessionStorage failed:', err);
        }
      }
    }, 5000);

    return () => clearInterval(autoSaveInterval);
  }, []);

  const showHubToast = (msg, type = 'success') => {
    setHubNotification({ msg, type });
    setTimeout(() => setHubNotification(null), 3200);
  };

  const handleManualSync = async () => {
    if (isSyncingAll) return;
    setIsSyncingAll(true);
    try {
      if (typeof syncAllTasksToServer === 'function') {
        const result = await syncAllTasksToServer();
        if (result?.success) {
          showHubToast(`Network Sync Complete: ${result.count} submission(s) active on Supervisor Dashboard!`);
        } else {
          showHubToast('Sync completed with server.');
        }
      }
    } catch (e) {
      showHubToast('Sync error: Please check your network connection.', 'error');
    } finally {
      setIsSyncingAll(false);
    }
  };

  const typingTimerRef = useRef(null);
  const idleTimeoutRef = useRef(null);

  // Keep isWritingAreaOpenRef synchronized
  useEffect(() => {
    isWritingAreaOpenRef.current = isWritingAreaOpen;
  }, [isWritingAreaOpen]);

  // ACTIVE WRITING TIMER: ticks ONLY when writing area is actively open
  useEffect(() => {
    if (!isWritingAreaOpen) {
      if (typingTimerRef.current) clearInterval(typingTimerRef.current);
      return;
    }

    typingTimerRef.current = setInterval(() => {
      if (isWritingAreaOpenRef.current && isTypingActiveRef.current) {
        setTypingSeconds(prev => prev + 1);
      }
    }, 1000);

    return () => {
      if (typingTimerRef.current) clearInterval(typingTimerRef.current);
    };
  }, [isWritingAreaOpen]);

  // FULL TIME TIMER: ticks continuously whenever the writing terminal is open
  useEffect(() => {
    if (!isWritingAreaOpen) {
      if (fullTimerRef.current) clearInterval(fullTimerRef.current);
      return;
    }

    fullTimerRef.current = setInterval(() => {
      if (isWritingAreaOpenRef.current) {
        setFullSessionSeconds(prev => prev + 1);
      }
    }, 1000);

    return () => {
      if (fullTimerRef.current) clearInterval(fullTimerRef.current);
    };
  }, [isWritingAreaOpen]);

  // Clean up idle grace timeout on component unmount
  useEffect(() => {
    return () => {
      if (idleTimeoutRef.current) clearTimeout(idleTimeoutRef.current);
    };
  }, []);

  // Format time into MM:SS
  const formatTimer = (s) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // Window visibility & blur telemetry
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        setTabSwitchesCount(p => {
          const next = p + 1;
          flashPasteAlert(`TELEMETRY STRIKE: Tab switch detected away from keyboard terminal! (${next} warning${next > 1 ? 's' : ''})`);
          // ONLY trigger full red alarm if he repeatedly breaks the rule (3 or more switches while actively writing)
          if (isWritingAreaOpenRef.current && next >= 3) {
            triggerRedLockdown('PERSISTENT TAB SWITCHING: Subject repeatedly navigated away (3+ times) during active writing practice!', {
              module: 'Module 1: Keyboard Practice',
              type: 'TAB_SWITCH',
              count: next
            });
          }
          return next;
        });
      }
    };
    const onBlur = () => {
      setBlurCount(b => b + 1);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
    };
  }, [triggerRedLockdown]);

  const flashPasteAlert = (msg) => {
    setPasteBlockedAlert(msg);
    setTimeout(() => setPasteBlockedAlert(null), 3800);
  };

  // Prevent Paste, Drop, and Right-Click Context Menu
  const handlePaste = (e) => {
    if (!isPasteInterceptionEnabledRef.current || !isPasteInterceptionEnabled) {
      return;
    }
    e.preventDefault();
    setPasteAttempts(p => p + 1);
    flashPasteAlert('CRITICAL SECURITY INTERCEPTION: External clipboard paste blocked by Sentinel Engine!');
    triggerRedLockdown('CLIPBOARD PASTE DETECTED: External text injection attempted in Module 1 writing canvas.', {
      module: 'Module 1: Keyboard Practice',
      type: 'CLIPBOARD_PASTE'
    });
  };

  const handleDrop = (e) => {
    e.preventDefault();
    flashPasteAlert('CRITICAL SECURITY INTERCEPTION: Drag & Drop binary injection prohibited!');
    triggerRedLockdown('BINARY INJECTION ATTEMPT: Drag-and-drop text/file bypass detected in Module 1.', {
      module: 'Module 1: Keyboard Practice',
      type: 'DRAG_DROP'
    });
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    flashPasteAlert('CONTEXT MENU RESTRICTED: Inspection & external shortcuts disabled.');
  };

  const markTypingActive = () => {
    setIsTypingActive(true);
    isTypingActiveRef.current = true;

    clearTimeout(idleTimeoutRef.current);
    idleTimeoutRef.current = setTimeout(() => {
      setIsTypingActive(false);
      isTypingActiveRef.current = false;
    }, 3500); // 3.5 second grace period for typing pauses between sentences
  };

  const handleTextChange = (e) => {
    setInputText(e.target.value);
    setKeystrokesCount(k => k + 1);
    markTypingActive();
  };

  const backspaces = useRef(0);
  const handleKeyDown = (e) => {
    if(e.key==='Backspace') backspaces.current++;
    markTypingActive();
  };

  // Calculate live Words, Chars & WPM
  const words = inputText.trim() ? inputText.trim().split(/\s+/).length : 0;
  const chars = inputText.length;
  const minutes = Math.max(0.1, typingSeconds / 60);
  const liveWpm = Math.round(words / minutes);

  const [savingPractice,setSavingPractice]=useState(false);
  const handleFinishClick = async () => {
    if (savingPractice || !settingsReady) return;
    if (words < wordTarget) return showHubToast('Type at least '+wordTarget+' words before submitting.');
    if (!inputText.trim()) {
      flashPasteAlert('Cannot submit empty attestation. Please type manually before finishing.');
      return;
    }

    const humanScore = Math.max(60, 100 - (tabSwitchesCount * 15) - (pasteAttempts * 20));

    setSavingPractice(true);
    const saved = await submitKeyboardPractice(inputText, {
      wpm: liveWpm,
      tabSwitches: tabSwitchesCount,
      blurEvents: blurCount,
      pasteAttempts: pasteAttempts,
      humanCadenceScore: humanScore,
      durationSec: typingSeconds,
      totalKeystrokes: keystrokesCount,
      backspaceCount: backspaces.current
    });
    setSavingPractice(false);
    if (!saved) return showHubToast('Submission failed. Your draft is still available.');
    setInputText('');
    inputTextRef.current='';

    try {
      sessionStorage.removeItem(`mod1_draft_${candidateId}`);
    } catch (err) {
      console.warn('[SubjectHub] Failed to remove mod1_draft from sessionStorage:', err);
    }
    lastSavedTextRef.current = '';

    setIsWritingAreaOpen(false);
    showHubToast('Module 1: Keyboard practice submitted successfully!');
  };

  // -------------------------------------------------------------
  // MODULE 3: WRITING PRACTICE (DYNAMIC GEMINI AI GENERATION)
  // -------------------------------------------------------------
  const [dailyWritingTopic, setDailyWritingTopic] = useState(() => WRITING_TOPICS[0]);
  const [isWritingTopicModalOpen, setIsWritingTopicModalOpen] = useState(false);


  useEffect(() => {
    let isMounted = true;
    const fetchDailyWritingTopic = async () => {
      try {
        const res = await fetch('/api/tasks/daily-writing-topic');
        const data = await res.json();
        if (isMounted && data.success && data.topic) {
          setDailyWritingTopic(data.topic);
        }
      } catch (err) {
        console.warn('[SubjectHub] Daily writing topic fetch failed, using fallback:', err);
      }
    };

    fetchDailyWritingTopic();
    const refresh=()=>{if(!document.hidden)fetchDailyWritingTopic();};
    const timer=setInterval(refresh,30000);
    window.addEventListener('focus',refresh);
    return ()=>{isMounted=false;clearInterval(timer);window.removeEventListener('focus',refresh);};
  },[isWritingTopicModalOpen]);

  const currentWritingTopic = dailyWritingTopic;

  // -------------------------------------------------------------
  // MODULE 3: WRITING PRACTICE (MULTIPLE PHOTO SLOTS - UP TO 5 PAGES)
  // -------------------------------------------------------------
  const [writingSlots, setWritingSlots] = useState([]);
  const [writingScanning, setWritingScanning] = useState(false);
  const [activeSlotZoom, setActiveSlotZoom] = useState(null);
  const canWrite = !['VERIFIED','SUBMITTED'].includes(writingTask?.status);
  const prevWritingStatusRef = useRef(writingTask?.status);

  useEffect(() => {
    const prev = prevWritingStatusRef.current;
    const next = writingTask?.status;
    prevWritingStatusRef.current = next;
    if (!canWrite) {
      setWritingSlots(writingTask?.images || []);
      setActiveSlotZoom(null);
    } else if (['VERIFIED','SUBMITTED'].includes(prev) && !['VERIFIED','SUBMITTED'].includes(next)) {
      setWritingSlots([]);
      setActiveSlotZoom(null);
    }
  }, [writingTask?.status, writingTask?.submittedAt, canWrite]);

  const handleWritingUpload = async e => {
    const files = Array.from(e.target.files);
    e.target.value = '';
    if (!files.length || !canWrite) return;
    if (writingSlots.length + files.length > 5) return showHubToast('Upload up to five pages.');
    if (files.some(file => !['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 5242880))
      return showHubToast('Choose JPEG, PNG or WebP images up to 5 MB each.');
    setWritingScanning(true);
    try {
      const pages = await Promise.all(files.map(file => new Promise((resolve,reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({file, fileName:file.name, id:crypto.randomUUID(),
          fileSize:(file.size / 1024).toFixed(1)+' KB', dataUrl:reader.result});
        reader.onerror = reject;
        reader.readAsDataURL(file);
      })));
      setWritingSlots(previous => previous.concat(pages).map((p,i)=>({...p,pageNumber:i+1})));
    } catch { showHubToast('Could not read the file. Please choose it again.'); }
    finally { setWritingScanning(false); }
  };

  const handleRemoveSlot = (id,e) => {
    e.stopPropagation();
    setWritingSlots(prev=>prev.filter(p=>p.id!==id).map((p,i)=>({...p,pageNumber:i+1})));
  };
  const handleSubmitWriting = async () => {
    if (!canWrite || !writingSlots.length || writingScanning) return;
    setWritingScanning(true);
    try {
      const saved = await submitWritingPractice(writingSlots.map(p=>p.file),currentWritingTopic);
      setWritingSlots(saved.images);
      showHubToast(saved.images.length + ' page(s) saved for review.');
    } catch (error) { showHubToast(error.message); }
    finally { setWritingScanning(false); }
  };

  // TASK RESET & CLEAR HANDLERS (MODULES 1, 2, 3)
  // -------------------------------------------------------------
  useEffect(() => {
    if (keyboardTask?.status === 'PENDING' && !keyboardTask?.submissionText) {
      try {
        if (sessionStorage.getItem(`mod1_draft_${candidateId}`)) {
          return;
        }
      } catch (e) {}
      setInputText('');
      setTypingSeconds(0);
      setFullSessionSeconds(0);
      setIsTypingActive(false);
      isTypingActiveRef.current = false;
      setKeystrokesCount(0);
      setTabSwitchesCount(0);
      setBlurCount(0);
      setPasteAttempts(0);
    }
  }, [keyboardTask?.status, keyboardTask?.submissionText]);



  const handleClearKeyboard = (e) => {
    if (e) e.stopPropagation();
    try {
      sessionStorage.removeItem(`mod1_draft_${candidateId}`);
    } catch (e) {}
    lastSavedTextRef.current = '';
    setInputText('');
    setTypingSeconds(0);
    setFullSessionSeconds(0);
    setIsTypingActive(false);
    isTypingActiveRef.current = false;
    setKeystrokesCount(0);
    setTabSwitchesCount(0);
    setBlurCount(0);
    setPasteAttempts(0);
    backspaces.current=0;
    showHubToast('Module 1: Typing practice cleared.');
  };

  const handleClearWriting = (e) => {
    if (e) e.stopPropagation();
    setWritingSlots([]);

    showHubToast('Module 3: Handwritten notes cleared.');
  };

  // Helper for Status Badge - Modern Pill Design
  const renderStatusBadge = (status) => {
    switch (status) {
      case 'VERIFIED':
        return (
          <span className="crm-badge whitespace-nowrap crm-success">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            Verified
          </span>
        );
      case 'REDO':
        return (
          <span className="crm-badge whitespace-nowrap crm-danger">
            <AlertOctagon className="w-3 h-3 shrink-0" />
            Strike Issued
          </span>
        );
      case 'SUBMITTED':
        return (
          <span className="crm-badge whitespace-nowrap crm-review">
            <span className="w-1.5 h-1.5 rounded-full bg-accent-fill animate-pulse shrink-0" />
            Under Review
          </span>
        );
      default:
        return (
          <span className="crm-badge whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-content-subtle shrink-0" />
            Not Started
          </span>
        );
    }
  };

  if (isPageClosed) {
    return (
      <div className="min-h-screen bg-surface-base flex items-center justify-center p-6 text-center select-none font-sans">
        <div className="max-w-md w-full bg-surface-card border border-status-danger/25 rounded-2xl p-8 shadow-card space-y-5">
          <div className="w-16 h-16 mx-auto rounded-full bg-status-danger/10 border border-status-danger/25 flex items-center justify-center">
            <X className="w-8 h-8 text-status-danger stroke-[2.5]" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-content-primary tracking-wide">Workstation Session Closed</h2>
            <p className="text-xs text-content-secondary mt-2 leading-relaxed">
              Assessment session has been terminated. You can safely close this browser tab or window.
            </p>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
            <button
              type="button"
              onClick={() => {
                try {
                  window.open('', '_self', '');
                  window.close();
                } catch (e) {}
              }}
              className="crm-control px-4 py-2.5 crm-destructive text-xs font-bold transition-all shadow cursor-pointer active:scale-[0.98]"
            >
              Close Tab Now
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = 'about:blank';
              }}
              className="crm-control px-4 py-2.5 bg-surface-inset hover:bg-accent-muted text-content-secondary border border-surface-border text-xs font-bold transition-all cursor-pointer active:scale-[0.98]"
            >
              Leave Page
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen flex flex-col justify-start px-2.5 py-2 sm:px-4 sm:py-3 lg:px-6 lg:py-3.5 bg-surface-base relative select-none overflow-x-hidden overflow-y-auto">

      {/* Subject Welcome Dossier Command Bar */}
      <div className="rounded-xl sm:rounded-2xl border border-surface-border bg-surface-card shadow-card px-3.5 py-2 sm:px-4 sm:py-2.5 relative overflow-hidden backdrop-blur-2xl shrink-0 z-10 mb-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 relative z-10">
          <div className="space-y-0.5">
            <div className="flex items-center space-x-2 flex-wrap gap-y-1">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent-border text-[11px] font-semibold tracking-wide">
                <span className="w-1.5 h-1.5 rounded-full bg-accent-fill animate-pulse" />
                CANDIDATE WORKSTATION
              </span>
              <span className="text-[11px] text-content-secondary font-mono">ID: CANDIDATE-01</span>

              {currentStreak > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-status-warning/10 via-status-warning/10 to-status-danger/10 border border-status-warning/25 text-status-warning text-[11px] font-bold tracking-wide shadow-card animate-pulse">
                  <span className="text-xs">🔥</span>
                  <span>{currentStreak} Day Streak</span>
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 pt-0.5">
              <h1 className="text-page text-content-primary tracking-tight">
                Daily Practice Disciplines
              </h1>
              <div className="text-[11px] sm:text-xs font-semibold text-content-secondary flex items-center gap-1">
                <span>Today's Progress:</span>
                <span className="text-accent font-mono font-bold">{tasks.filter(t => t.status === 'VERIFIED').length}/{tasks.length}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 sm:space-x-2 text-xs shrink-0">
            {currentStreak > 0 && (
              <div className="px-2.5 py-1 rounded-lg sm:rounded-xl bg-gradient-to-br from-status-warning/10 to-status-warning/10 border border-status-warning/25 text-center min-w-[65px] sm:min-w-[75px] shadow-card">
                <div className="text-[11px] uppercase tracking-wider text-status-warning font-semibold flex items-center justify-center gap-1">
                  <span>🔥</span> Streak
                </div>
                <div className="text-xs sm:text-sm font-bold text-status-warning font-mono">
                  {currentStreak} {currentStreak === 1 ? 'Day' : 'Days'}
                </div>
              </div>
            )}
            <div className="px-2.5 py-1 rounded-lg sm:rounded-xl bg-surface-elevated border border-surface-border text-center min-w-[60px] sm:min-w-[70px]">
              <div className="text-[11px] uppercase tracking-wider text-content-secondary font-medium">Quota</div>
              <div className={`text-xs sm:text-sm font-bold font-mono ${isAllTasksCompleted ? 'text-status-success' : 'text-accent'}`}>
                {isAllTasksCompleted ? `${tasks.length} / ${tasks.length} ✓` : `${tasks.filter(t => t.status !== 'PENDING').length} / ${tasks.length}`}
              </div>
            </div>
            <div className="px-2.5 py-1 rounded-lg sm:rounded-xl bg-surface-elevated border border-surface-border text-center min-w-[65px] sm:min-w-[75px]">
              <div className="text-[11px] uppercase tracking-wider text-content-secondary font-medium">State</div>
              <div className={`text-xs sm:text-sm font-bold flex items-center justify-center space-x-1 ${isAllTasksCompleted ? 'text-status-success' : 'text-status-warning'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isAllTasksCompleted ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
                <span>{isAllTasksCompleted ? 'DONE' : 'ACTIVE'}</span>
              </div>
            </div>

            {/* Direct Sync Submissions Button */}
            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncingAll}
              title="Ensure all completed tasks are transmitted to the Supervisor Dashboard"
              className="crm-control px-2.5 sm:px-3 py-1 sm:rounded-xl bg-accent/10 hover:bg-accent-fill active:scale-[0.98] border border-accent-border hover:border-accent text-accent text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingAll ? 'animate-spin text-accent' : ''}`} />
              <span className="hidden sm:inline">{isSyncingAll ? 'Syncing...' : 'Sync Work'}</span>
            </button>

            {/* Top Close Button for Brother */}
            <button
              type="button"
              onClick={handleCloseWindow}
              title="Close and exit workstation"
              className="crm-control px-2.5 sm:px-3 py-1 sm:rounded-xl bg-status-danger/10 hover:bg-status-danger/15 active:scale-[0.98] border border-status-danger/25 hover:border-rose-400 text-status-danger hover:text-content-primary text-xs font-bold flex items-center space-x-1 transition-all cursor-pointer ml-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          </div>
        </div>
      </div>

      {/* DAILY CADENCE COMPLETION COMPACT BANNER */}
      {isAllTasksCompleted && (
        <div className="rounded-xl border border-status-success/25 bg-status-success/10 px-4 py-2 shrink-0 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center space-x-2 text-xs font-mono text-status-success">
            <CheckCircle2 className="w-4 h-4 text-status-success shrink-0" />
            <span className="font-bold">ALL {tasks.length} DISCIPLINES COMPLETED FOR TODAY! ({tasks.length}/{tasks.length} DONE)</span>
            <span className="text-content-secondary hidden lg:inline">• Today's session locked & archived</span>
          </div>

          <div className="flex items-center space-x-2.5 shrink-0 font-mono text-xs">
            <div className="flex items-center space-x-1 px-2.5 py-0.5 rounded-lg bg-surface-elevated border border-status-success/25 text-[11px]">
              <Clock className="w-3 h-3 text-status-success mr-0.5" />
              <span className="text-content-secondary">UNLOCKS IN:</span>
              <span className="text-xs font-bold text-status-success tracking-wider">
                {String(timeUntilTomorrow.hours).padStart(2, '0')}:
                {String(timeUntilTomorrow.minutes).padStart(2, '0')}:
                {String(timeUntilTomorrow.seconds).padStart(2, '0')}
              </span>
            </div>


          </div>
        </div>
      )}

      {/* Grid of Four Locked-Down Task Modules */}
      <div className="w-full grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3 my-1 sm:my-1.5">

        {/* ------------------------------------------------------------- */}
        {/* MODULE 1: KEYBOARD PRACTICE (TOUCH TO ENTER BLACK WRITING AREA)*/}
        {/* ------------------------------------------------------------- */}
        <div
          onClick={() => setIsWritingAreaOpen(true)}
          className="crm-card flex flex-col justify-between hover:border-accent-border bg-surface-card p-3 sm:p-3.5 lg:p-4 shadow-sm relative overflow-hidden cursor-pointer group transition-all duration-300 min-h-[300px]"
        >
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-accent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

          {/* Header & Status */}
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-surface-border pb-2 sm:pb-2.5 relative z-10">
            <div className="flex items-center space-x-2.5">
              <div className="relative">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-accent/10 border border-accent-border flex items-center justify-center text-accent group-hover:scale-105 transition-transform shadow-inner shrink-0">
                  <Terminal className="w-4 h-4" />
                </div>
                <span className="absolute -top-1.5 -left-1.5 text-[11px] font-bold text-accent font-mono bg-surface-card border border-accent-border px-1 rounded">01</span>
              </div>
              <div>
                <h2 className="font-bold text-xs sm:text-sm text-content-primary tracking-tight group-hover:text-accent transition-colors">
                  Keyboard Practice
                </h2>
                <p className="text-[11px] text-content-secondary mt-0.5">
                  Full-screen typing terminal
                </p>
              </div>
            </div>
            {renderStatusBadge(keyboardTask?.status || 'PENDING')}
          </div>

          {/* Telemetry Summary Banner */}
          <div className="rounded-xl border border-surface-border bg-surface-elevated p-2 sm:p-2.5 space-y-1.5 text-xs shadow-inner my-1 sm:my-1.5 relative z-10">
            <div className="flex items-center justify-between border-b border-surface-border pb-1">
              <div className="flex items-center space-x-1.5 text-accent font-semibold tracking-wide text-[11px]">
                <Activity className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-pulse" />
                <span>TELEMETRY METRICS</span>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-wide ${
                isTypingActive
                  ? 'bg-status-success/10 text-status-success border border-status-success/25'
                  : typingSeconds > 0
                  ? 'bg-status-warning/10 text-status-warning border border-status-warning/25'
                  : 'bg-surface-inset text-content-secondary'
              }`}>
                {isTypingActive ? '● TYPING ACTIVE' : typingSeconds > 0 ? '❚❚ PAUSED' : 'READY TO WRITE'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-center">
              <div className="bg-surface-elevated p-1.5 sm:p-2 rounded-lg border border-surface-border">
                <span className="text-content-secondary text-[11px] font-medium uppercase tracking-wider block">Words</span>
                <span className={`font-bold font-mono text-xs sm:text-sm mt-0.5 block ${
                  (() => { const t = wordTarget; return words >= t ? 'text-status-success' : 'text-content-primary'; })()
                }`}>{words}</span>
                <span className="text-[11px] text-content-secondary font-mono">/ {wordTarget}</span>
              </div>
              <div className="bg-surface-elevated p-1.5 sm:p-2 rounded-lg border border-surface-border">
                <span className="text-content-secondary text-[11px] font-medium uppercase tracking-wider block">Active Writing</span>
                <span className="text-accent font-bold font-mono text-xs sm:text-sm mt-0.5 block">{formatTimer(typingSeconds)}</span>
              </div>
              <div className="bg-surface-elevated p-1.5 sm:p-2 rounded-lg border border-surface-border">
                <span className="text-content-secondary text-[11px] font-medium uppercase tracking-wider block">Live WPM</span>
                <span className="text-status-success font-bold font-mono text-xs sm:text-sm mt-0.5 block">{liveWpm}</span>
              </div>
            </div>
          </div>

          {/* Text Preview Snippet */}
          <div className="flex-1 min-h-[38px] sm:min-h-[44px] p-2 sm:p-2.5 rounded-xl bg-surface-elevated border border-surface-border text-xs text-content-secondary leading-relaxed flex flex-col justify-center text-center my-1 relative overflow-hidden group-hover:border-accent-border transition-colors z-10">
            {inputText ? (
              <p className="line-clamp-2 text-content-primary text-left w-full select-none italic font-mono text-[11px]">
                "{inputText}"
              </p>
            ) : (
              <div className="flex items-center justify-center space-x-1.5 text-content-secondary text-[11px]">
                <span className="font-mono text-accent">&gt;_</span>
                <span>Terminal buffer empty. Touch card to enter typing terminal...</span>
              </div>
            )}
          </div>

          {/* Action Row */}
          <div className="pt-1.5 sm:pt-2 flex items-center gap-2 relative z-10">
            {inputText.trim() && ['PENDING','REDO'].includes(keyboardTask.status) ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleFinishClick();
                }}
                className="crm-control flex-1 py-2 sm:py-2.5 px-3 sm:px-4 crm-primary font-bold text-xs flex items-center justify-center space-x-1.5 shadow-card transition-all cursor-pointer active:scale-[0.98]"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>SUBMIT PRACTICE ({words} words)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsWritingAreaOpen(true);
                }}
                className="crm-control flex-1 py-2 sm:py-2.5 px-3 sm:px-4 crm-primary font-bold text-xs flex items-center justify-center space-x-1.5 shadow-card transition-all cursor-pointer active:scale-[0.98]"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>OPEN FULLSCREEN WRITING</span>
              </button>
            )}

            {(inputText || typingSeconds > 0) && keyboardTask.status === 'PENDING' && (
              <button
                type="button"
                onClick={handleClearKeyboard}
                title="Clear typed text and timer"
                className="crm-control py-2 sm:py-2.5 px-2.5 sm:px-3 border border-status-danger/25 bg-status-danger/10 hover:bg-status-danger/15 text-status-danger font-semibold text-xs flex items-center justify-center space-x-1 transition-all shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3 text-status-danger" />
                <span>CLEAR</span>
              </button>
            )}
          </div>
        </div>

        {/* ============================================================= */}
        {/* FULLSCREEN WRITING AREA MODAL (PAPER & DARK CANVASES + TIMER) */}
        {/* ============================================================= */}
        {isWritingAreaOpen && (
          <div data-theme={isLightWritingCanvas ? 'light' : 'dark'} className={`fixed inset-0 z-50 flex flex-col p-4 sm:p-8 font-mono animate-in fade-in duration-200 select-none ${
            isLightWritingCanvas
              ? 'bg-[#faf9f5] text-content-primary'
              : 'bg-black text-content-primary'
          }`}>
            {/* Minimalist Top Control Bar */}
            <div className={`flex flex-wrap gap-2 items-center justify-between pb-3 border-b text-xs ${
              isLightWritingCanvas ? 'border-surface-border' : 'border-zinc-900'
            }`}>
              <div className="flex items-center space-x-4">
                <span className={`font-bold flex items-center space-x-2 ${
                  isLightWritingCanvas ? 'text-content-primary' : 'text-content-primary'
                }`}>
                  <Terminal className={`w-4 h-4 ${isLightWritingCanvas ? 'text-accent' : 'text-accent'}`} />
                  <span>TYPING PRACTICE</span>
                </span>

                {/* Visual Status Indicator Pill */}
                <div className={`flex items-center space-x-2 px-2.5 py-1 rounded-full border text-[11px] font-bold transition-all ${
                  isTypingActive
                    ? 'bg-status-success/10 text-status-success border-status-success/25 shadow-card'
                    : typingSeconds > 0
                    ? 'bg-status-warning/10 text-status-warning border-status-warning/25'
                    : isLightWritingCanvas
                    ? 'bg-surface-card text-content-secondary border-surface-border'
                    : 'bg-zinc-900 text-content-secondary border-zinc-800'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${
                    isTypingActive ? 'bg-emerald-400 animate-ping' : typingSeconds > 0 ? 'bg-amber-400' : isLightWritingCanvas ? 'bg-slate-400' : 'bg-zinc-600'
                  }`} />
                  <span>
                    {isTypingActive
                      ? '● RECORDING ACTIVE WRITING TIME'
                      : typingSeconds > 0
                      ? '❚❚ PAUSED • START TYPING TO RESUME TIMER'
                      : 'READY • TIMER STARTS WHEN YOU TYPE'}
                  </span>
                </div>

                {/* Free Writing Indicator Pill */}
                <div className={`hidden md:flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-bold font-mono ${
                  isLightWritingCanvas ? 'bg-accent-fill text-accent border border-accent' : 'bg-accent/10 text-accent border border-accent-border'
                }`}>
                  <span>♾️ FREE WRITING (NO TIME LIMIT)</span>
                </div>
              </div>

              {/* Center Stopwatch & Full Time */}
              <div className="flex items-center space-x-2 sm:space-x-3">
                <div className={`flex items-center space-x-2 px-3 sm:px-4 py-1.5 rounded-full border font-mono font-bold shadow-card transition-all ${
                  isTypingActive
                    ? 'bg-status-success/10 border-status-success/25 text-status-success ring-2 ring-emerald-500/20'
                    : isLightWritingCanvas
                    ? 'bg-surface-card border-surface-border text-content-primary shadow-sm'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-300'
                }`}>
                  <Clock className={`w-4 h-4 ${isTypingActive ? 'text-status-success animate-pulse' : 'text-content-secondary'}`} />
                  <span className="text-sm tracking-wider">{formatTimer(typingSeconds)}</span>
                  <span className="text-[11px] opacity-70">ACTIVE</span>
                </div>

                <div className={`hidden lg:flex items-center space-x-2 px-3 py-1.5 rounded-full border font-mono font-bold text-xs ${
                  isLightWritingCanvas
                    ? 'bg-surface-card border-surface-border text-content-secondary'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-300'
                }`} title="Total session duration on this page">
                  <span className="text-[11px] text-content-secondary font-semibold tracking-wider">FULL TIME:</span>
                  <span className="text-accent font-mono tracking-wider">{formatTimer(fullSessionSeconds)}</span>
                </div>
              </div>

              {/* Right: Action Buttons */}
              <div className="flex items-center space-x-3">

                {(inputText || typingSeconds > 0) && (
                  <button
                    type="button"
                    onClick={handleClearKeyboard}
                    title="Clear writing buffer"
                    className="crm-control py-1.5 px-3 border border-status-danger/25 bg-status-danger/10 hover:bg-status-danger/15 text-status-danger text-xs font-bold flex items-center space-x-1.5 transition-all shadow-sm"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-status-danger" />
                    <span>CLEAR</span>
                  </button>
                )}

                <button
                  type="button"
                  title={words < wordTarget ? 'Minimum '+wordTarget+' words' : 'Submit practice'} disabled={savingPractice || !settingsReady || ['SUBMITTED','VERIFIED'].includes(keyboardTask.status)} onClick={handleFinishClick}
                  className="crm-control py-1.5 px-4 crm-approve text-xs font-bold flex items-center space-x-1.5 shadow-card transition-all cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>FINISH</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsWritingAreaOpen(false)}
                  className={`crm-control p-1.5 border transition-colors ${
                    isLightWritingCanvas
                      ? 'border-surface-border text-content-secondary hover:text-content-primary hover:bg-surface-card'
                      : 'border-zinc-800 text-zinc-400 hover:text-content-primary hover:bg-zinc-900'
                  }`}
                  title="Minimize writing area (esc)"
                >
                  <Minimize2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* In-App Paste Warning Alert Strip */}
            {pasteBlockedAlert && (
              <div className="my-2 p-2 rounded-lg bg-status-danger/10 border border-status-danger/25 text-status-danger text-xs font-mono text-center animate-bounce shadow-card flex items-center justify-center space-x-2">
                <AlertOctagon className="w-4 h-4 text-status-danger shrink-0" />
                <span>{pasteBlockedAlert}</span>
              </div>
            )}

            {/* Distraction-Free Writing Canvas */}
            <div className="flex-1 min-h-0 flex flex-col pt-4">
              <textarea
                autoFocus
                value={inputText}
                onChange={handleTextChange}
                onKeyDown={handleKeyDown}
                onPaste={isPasteInterceptionEnabled ? handlePaste : undefined}
                onDrop={handleDrop}
                onContextMenu={handleContextMenu}
                spellCheck="false"
                placeholder="Start typing manually here. Timer starts automatically when you type and pauses when idle. Clipboard pasting, dragging & dropping text, and context menu inspection are strictly locked down..."
                className={`w-full flex-1 min-h-0 font-mono text-base sm:text-xl leading-relaxed focus-visible:outline-accent resize-none border-none p-2 sm:p-6 ${
                  isLightWritingCanvas
                    ? 'bg-[#faf9f5] text-content-primary placeholder:text-content-secondary selection:bg-accent-fill selection:text-accent-on'
                    : 'bg-black text-content-primary placeholder:text-content-secondary selection:bg-accent-fill selection:text-accent-on canvas-dark'
                }`}
              />

              {/* Bottom Sticky Status Bar */}
              <div className={`mt-2 pt-3 border-t flex flex-wrap gap-2 items-center justify-between shrink-0 ${
                isLightWritingCanvas ? 'border-surface-border bg-[#faf9f5]' : 'border-zinc-900 bg-black'
              }`}>
                <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs font-mono">
                  {(() => {
                    const target = wordTarget;
                    const isTargetReached = words >= target;
                    return (
                      <span className={isLightWritingCanvas ? 'text-content-secondary' : 'text-zinc-400'}>
                        <strong className={
                          isLightWritingCanvas
                            ? 'text-content-primary'
                            : isTargetReached
                            ? 'text-status-success'
                            : 'text-content-primary'
                        }>
                          ({words}/{target})
                        </strong> words {isTargetReached && <span className="text-status-success ml-0.5">✓</span>}
                      </span>
                    );
                  })()}
                  <span className={isLightWritingCanvas ? 'text-content-secondary' : 'text-zinc-400'}>
                    <strong className={isLightWritingCanvas ? 'text-content-primary' : 'text-content-primary'}>{chars}</strong> chars
                  </span>
                  <span className={isLightWritingCanvas ? 'text-content-secondary' : 'text-zinc-400'}>
                    <strong className={isLightWritingCanvas ? 'text-content-primary' : 'text-content-primary'}>{liveWpm}</strong> WPM
                  </span>
                  <span className="px-2 py-0.5 rounded bg-accent/10 text-accent border border-accent-border font-bold text-[11px]" title="Active typing duration">
                    ⏱️ Active: {formatTimer(typingSeconds)}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-accent/10 text-accent border border-accent-border font-bold text-[11px]" title="Full session duration">
                    ⌛ Full Time: {formatTimer(fullSessionSeconds)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* MODULE 2: ENGLISH ASSESSMENT (WINDOWS 11 FLUENT APP)          */}
        {/* ------------------------------------------------------------- */}
        <div
          onClick={() => setIsRoadmapOpen(true)}
          className="crm-card flex flex-col justify-between hover:border-accent-border bg-surface-card p-3 sm:p-3.5 lg:p-4 shadow-sm relative overflow-hidden group cursor-pointer transition-all duration-300 min-h-[300px]"
        >
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-accent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

          {/* Header & Status */}
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-surface-border pb-2 sm:pb-2.5 relative z-10">
            <div className="flex items-center space-x-2.5">
              <div className="relative">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-accent/10 border border-accent-border flex items-center justify-center text-accent group-hover:scale-105 transition-transform shadow-inner shrink-0">
                  <Zap className="w-4 h-4" />
                </div>
                <span className="absolute -top-1.5 -left-1.5 text-[11px] font-bold text-accent font-mono bg-surface-card border border-accent-border px-1 rounded">02</span>
              </div>
              <div>
                <h2 className="font-bold text-xs sm:text-sm text-content-primary tracking-tight group-hover:text-accent transition-colors">
                  English Assessment
                </h2>
                <p className="text-[11px] text-content-secondary mt-0.5">
                  Graded quiz and optional camera
                </p>
              </div>
            </div>
            {renderStatusBadge(duolingoTask?.status || 'PENDING')}
          </div>

          {/* Assessment Engine Features Notice */}
          <div className="rounded-xl border border-accent-border bg-accent/10 p-2 sm:p-2.5 text-xs space-y-1 my-1 sm:my-1.5 relative z-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-1.5 text-accent font-semibold text-[11px]">
                <Cpu className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-accent" />
                <span>DAY-BY-DAY LEARNING QUEST</span>
              </div>
              {module2TimeStatus?.isActive ? (
                <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-full bg-status-success/10 text-status-success">
                  <Clock className="w-2.5 h-2.5 text-status-success" />
                  <span>{module2TimeStatus.isEnabled && !module2TimeStatus.isBypassed ? module2TimeStatus.formattedWindow : "Open all day"}</span>
                </span>
              ) : (
                <span className="text-[11px] px-1.5 sm:px-2 py-0.5 rounded-full font-bold bg-status-warning/10 text-status-warning border border-status-warning/25 flex items-center space-x-1">
                  <Clock className="w-2.5 h-2.5 text-status-warning" />
                  <span>{module2TimeStatus.formattedWindow}</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-content-secondary leading-tight">
              30 daily sessions • {module2QuestionLimit} questions • {zone}
            </p>
          </div>

          {/* Interactive Assessment State Card */}
          <div className="flex-1 min-h-[40px] sm:min-h-[46px] flex flex-col justify-center my-1 relative z-10">
            {duolingoTask?.status !== 'PENDING' ? (
              <div className="p-2 sm:p-2.5 rounded-xl border border-status-success/25 bg-status-success/10 text-center space-y-1">
                <div className="w-7 h-7 rounded-lg bg-status-success/10 border border-status-success/25 text-status-success flex items-center justify-center mx-auto shadow-inner">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-content-primary">
                    {duolingoTask?.quizScore !== undefined
                      ? `Score: ${duolingoTask.quizScore}/${duolingoTask.totalQuestions || module2QuestionLimit} (${duolingoTask.percentage}%)`
                      : 'Assessment Completed'}
                  </h3>
                  <p className="text-[11px] text-status-warning font-bold">
                    {duolingoTask?.xpEarned ?? '0 XP'}
                  </p>
                  <span className="text-[11px] text-status-success font-mono block mt-0.5">
                    Assessment recorded
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-2 sm:p-2.5 rounded-xl border border-surface-border group-hover:border-accent-border bg-surface-elevated group-hover:bg-accent/15 text-center space-y-1 transition-all">
                <div className="w-7 h-7 rounded-lg bg-accent/10 border border-accent-border text-accent flex items-center justify-center mx-auto group-hover:scale-110 transition-transform shadow-inner">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-[11px] sm:text-xs font-bold text-content-primary tracking-wide">
                    TOUCH TO VIEW DAILY SESSIONS
                  </div>
                  <p className="text-[11px] text-content-secondary">
                    Day-by-day sequential unlocking • {module2QuestionLimit} questions
                  </p>
                </div>
                <div className="flex items-center justify-center space-x-1.5 pt-0.5">
                  <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-surface-inset text-accent text-[11px] font-semibold border border-surface-border">
                    ⚡ 30 XP on pass
                  </span>
                  <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-surface-inset text-content-secondary text-[11px] font-semibold border border-surface-border">
                    ⏱️ Speed Telemetry
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Action Row */}
          <div className="pt-1.5 sm:pt-2 flex items-center gap-2 relative z-10">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsRoadmapOpen(true);
              }}
              className="crm-control flex-1 py-2 sm:py-2.5 px-3 sm:px-4 crm-primary font-bold text-xs flex items-center justify-center space-x-1.5 shadow-card transition-all active:scale-[0.98]"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{duolingoTask?.status !== 'PENDING' ? 'OPEN DAILY QUEST (REVIEW)' : 'OPEN DAILY QUEST (DAY-BY-DAY) →'}</span>
            </button>

          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* MODULE 3: WRITING PRACTICE (EXIF METADATA & CRYPTO HASH)      */}
        {/* ------------------------------------------------------------- */}
        {/* ------------------------------------------------------------- */}
        {/* MODULE 3: WRITING PRACTICE (EXIF METADATA & CRYPTO HASH)      */}
        {/* ------------------------------------------------------------- */}
        <div className="crm-card flex flex-col justify-between hover:border-status-success/25 bg-surface-card p-3 sm:p-3.5 lg:p-4 shadow-sm relative overflow-hidden transition-all duration-300 min-h-[300px] group">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-status-success/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

          {/* Header & Status */}
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-surface-border pb-2 sm:pb-2.5 relative z-10">
            <div className="flex items-center space-x-2.5">
              <div className="relative">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-status-success/10 border border-status-success/25 flex items-center justify-center text-status-success shadow-inner shrink-0 group-hover:scale-105 transition-transform">
                  <FileCheck className="w-4 h-4" />
                </div>
                <span className="absolute -top-1.5 -left-1.5 text-[11px] font-bold text-status-success font-mono bg-surface-card border border-status-success/25 px-1 rounded">03</span>
              </div>
              <div>
                <h2 className="font-bold text-xs sm:text-sm text-content-primary tracking-tight group-hover:text-status-success transition-colors">
                  Writing Practice
                </h2>
                <p className="text-[11px] text-content-secondary mt-0.5">
                  Handwritten notes — photo upload
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-1.5 sm:space-x-2">
              {isModule3TimeUnlocked ? (
                <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-full bg-status-success/10 text-status-success">
                  <Clock className="w-2.5 h-2.5 text-status-success" />
                  <span>{module2TimeStatus.isEnabled && !module2TimeStatus.isBypassed ? module2TimeStatus.formattedWindow : "Open all day"}</span>
                </span>
              ) : (
                <span className="text-[11px] px-1.5 sm:px-2 py-0.5 rounded-full font-bold bg-status-warning/10 text-status-warning border border-status-warning/25 flex items-center space-x-1">
                  <Clock className="w-2.5 h-2.5 text-status-warning" />
                  <span>{module2TimeStatus.formattedWindow}</span>
                </span>
              )}
              {renderStatusBadge(writingTask?.status || 'PENDING')}
            </div>
          </div>

          {/* Assigned 10-Point Handwriting Directive Box */}
          <div className="rounded-xl border border-status-success/25 bg-status-success/10 p-2 sm:p-2.5 text-xs space-y-1 my-1 sm:my-1.5 relative z-10">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center space-x-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-status-success/10 text-status-success text-[11px] font-semibold uppercase tracking-wider">
                <Sparkles className="w-2.5 h-2.5 text-status-success" />
                <span>TODAY'S TOPIC • 10 POINTS</span>
              </span>
              <span className="text-[11px] text-status-success font-medium truncate max-w-[130px]">
                {currentWritingTopic.category}
              </span>
            </div>

            <div>
              <h3 className="text-content-primary font-bold text-xs tracking-tight leading-snug line-clamp-1">
                "{currentWritingTopic.title}"
              </h3>
              <p className="text-[11px] text-content-secondary leading-tight line-clamp-1 mt-0.5">
                {currentWritingTopic.description}
              </p>
            </div>

            {/* View 10 Points Sheet Button */}
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => {
                  if (isModule3TimeUnlocked || !canWrite) {
                    setIsWritingTopicModalOpen(true);
                  }
                }}
                disabled={!isModule3TimeUnlocked && canWrite}
                className={`crm-control w-full py-1 sm:py-1.5 px-2.5 font-semibold text-[11px] sm:text-xs flex items-center justify-center space-x-1.5 transition-all shadow-sm ${
                  !isModule3TimeUnlocked && canWrite
                    ? 'bg-surface-inset text-content-secondary border border-surface-border cursor-not-allowed'
                    : 'bg-status-success/10 hover:bg-status-success/15 text-status-success border border-status-success/25 cursor-pointer active:scale-[0.98]'
                }`}
              >
                {!isModule3TimeUnlocked && canWrite ? (
                  <>
                    <Lock className="w-3 h-3 text-status-warning" />
                    <span>LOCKED • {module2TimeStatus.formattedWindow}</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="w-3 h-3 text-status-success" />
                    <span>VIEW ALL 10 POINTS TO WRITE</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Locked State Container when outside 7 PM - 10 PM */}
          {!isModule3TimeUnlocked && canWrite ? (
            <>
              <div className="flex-1 min-h-[100px] sm:min-h-[120px] flex flex-col justify-center my-1 p-2.5 sm:p-3 rounded-xl border border-status-warning/25 bg-status-warning/10 text-center space-y-1.5 relative z-10">
                <div className="w-7 h-7 rounded-lg bg-status-warning/10 border border-status-warning/25 text-status-warning flex items-center justify-center mx-auto shadow-inner">
                  <Lock className="w-3.5 h-3.5 text-status-warning" />
                </div>
                <div className="space-y-0.5">
                  <h3 className="text-xs font-bold text-content-primary tracking-wide">
                    WRITING LOCKED
                  </h3>
                  <p className="text-[11px] text-content-secondary leading-tight">
                    {module2TimeStatus.formattedWindow} · {zone}
                  </p>
                </div>
                <div className="inline-flex items-center justify-center space-x-1 px-2.5 py-0.5 rounded-full bg-surface-card border border-status-warning/25 text-status-warning font-mono text-[11px] font-semibold mx-auto">
                  <Clock className="w-2.5 h-2.5 text-status-warning" />
                  <span>Opens in: {module2TimeStatus?.countdownOpen || '00:00:00'}</span>
                </div>
              </div>

              {/* Action Row Locked */}
              <div className="pt-1.5 sm:pt-2 flex items-center gap-2 relative z-10">
                <button
                  type="button"
                  disabled
                  className="crm-control flex-1 py-2 sm:py-2.5 px-3 sm:px-4 bg-surface-inset text-content-secondary font-bold text-xs flex items-center justify-center space-x-1.5 cursor-not-allowed border border-surface-border"
                >
                  <Lock className="w-3 h-3" />
                  <span>LOCKED ({module2TimeStatus.formattedWindow})</span>
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Multiple Photo Slots Container (Up to 5 Pages) */}
              <div className="flex-1 min-h-[44px] flex flex-col justify-center my-1 space-y-1 relative z-10">
                {/* Slot Header Counter */}
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold text-content-secondary flex items-center space-x-1">
                    <Camera className="w-3 h-3 text-status-success" />
                    <span>Photo Slots (1 to 5 Pages)</span>
                  </span>
                  <span className={`text-[11px] font-medium px-1.5 sm:px-2 py-0.5 rounded-full border ${
                    writingSlots.length > 0
                      ? 'bg-status-success/10 text-status-success border-status-success/25'
                      : 'bg-surface-inset text-content-secondary border-surface-border'
                  }`}>
                    📸 {writingSlots.length} / 5 Filled
                  </span>
                </div>

                {/* Slots Grid / Active Dropzone */}
                {writingScanning && (
                  <div className="rounded-xl border border-status-success/25 bg-surface-elevated p-3 z-20 flex flex-col items-center justify-center space-y-1 text-center">
                    <Activity className="w-4 h-4 text-status-success animate-spin" />
                    <span className="text-[11px] font-mono text-status-success tracking-wider font-semibold">
                      Processing pages…
                    </span>
                  </div>
                )}

                {!writingScanning && writingSlots.length > 0 ? (
                  <div className="space-y-1">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-[110px] sm:max-h-[130px] overflow-y-auto p-1.5 bg-surface-elevated rounded-xl border border-surface-border">
                      {writingSlots.map((slot) => (
                        <div
                          key={slot.id}
                          className="relative rounded-xl border border-status-success/25 bg-surface-card overflow-hidden group/slot shadow-card flex flex-col justify-between"
                        >
                          <div className="absolute top-1 inset-x-1 flex items-center justify-between z-10">
                            <span className="px-1.5 py-0.5 rounded-md bg-status-success/10 border border-status-success/25 text-status-success font-mono font-bold text-[11px]">
                              PAGE {slot.pageNumber}
                            </span>
                            <button
                              type="button"
                              hidden={!canWrite} onClick={(e) => handleRemoveSlot(slot.id, e)}
                              title={`Remove Page ${slot.pageNumber}`}
                              className="w-4 h-4 rounded-full bg-status-danger/10 border border-status-danger/25 text-status-danger hover:text-content-primary hover:bg-status-danger/15 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </div>

                          <div
                            onClick={() => setActiveSlotZoom(slot)}
                            className="relative w-full h-14 bg-black cursor-pointer overflow-hidden group/img"
                            title="Click to view full page photo"
                          >
                            <img src={slot.dataUrl} alt={`Handwritten Page ${slot.pageNumber}`} className="w-full h-full object-cover group-hover/img:scale-105 transition-transform" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 flex items-center justify-center transition-opacity">
                              <Maximize2 className="w-3.5 h-3.5 text-content-primary" />
                            </div>
                          </div>

                          <div className="p-1 bg-surface-elevated border-t border-surface-border text-[11px] text-content-secondary truncate">
                            <span className="text-status-success font-bold">{slot.fileName || `Page ${slot.pageNumber}`}</span> ({slot.fileSize})
                          </div>
                        </div>
                      ))}

                      {canWrite && writingSlots.length < 5 && (
                        <div className="relative rounded-xl border-2 border-dashed border-status-success/25 hover:border-emerald-400 bg-surface-elevated p-1.5 flex flex-col items-center justify-center text-center transition-colors cursor-pointer group min-h-[56px]">
                          <Plus className="w-3.5 h-3.5 text-status-success mb-0.5 group-hover:scale-110 transition-transform" />
                          <span className="text-[11px] font-semibold text-status-success">
                            + Add Slot
                          </span>
                          <span className="text-[11px] text-content-secondary">
                            (Page {writingSlots.length + 1})
                          </span>
                          <input
                            type="file"
                            multiple accept="image/jpeg,image/png,image/webp"
                            onChange={handleWritingUpload}
                            className="absolute inset-0 opacity-0 cursor-pointer"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ) : !writingScanning && (
                  <div className="relative rounded-xl border-2 border-dashed border-surface-border hover:border-status-success/25 bg-surface-elevated hover:bg-status-success/15 p-2 sm:p-2.5 text-center transition-all group overflow-hidden flex flex-col items-center justify-center min-h-[58px] sm:min-h-[66px] cursor-pointer">
                    <div className="w-7 h-7 rounded-lg bg-status-success/10 border border-status-success/25 flex items-center justify-center text-status-success mb-1 group-hover:scale-105 transition-transform shadow-inner">
                      <Camera className="w-3.5 h-3.5" />
                    </div>
                    <div className="text-[11px] sm:text-xs font-bold text-content-primary">
                      UPLOAD PHOTOS OF HANDWRITTEN PAPER
                    </div>
                    <p className="text-[11px] text-content-secondary mt-0.5">
                      Supports multiple pages (up to 5 photo slots) • Tap or select photos
                    </p>
                    <input
                      type="file"
                      multiple accept="image/jpeg,image/png,image/webp"
                      onChange={handleWritingUpload}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  </div>
                )}

                {/* Audit Status Footer */}
                <div className="flex items-center justify-between pt-0.5 px-0.5">
                  <span className="text-[11px] text-content-secondary">Physical pen & paper</span>
                  <span className="text-[11px] text-content-secondary font-mono">EXIF & Multi-Page Audit</span>
                </div>
              </div>

              {/* Submit & Clear Action Row */}
              <div className="pt-1.5 sm:pt-2 flex items-center gap-2 relative z-10">
                <button
                  type="button"
                  disabled={!canWrite || !writingSlots.length || writingScanning} onClick={handleSubmitWriting}
                  className="crm-control flex-1 py-2 sm:py-2.5 px-3 sm:px-4 crm-primary font-bold text-xs flex items-center justify-center space-x-1.5 shadow-card transition-all cursor-pointer active:scale-[0.98]"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{canWrite ? "Submit handwritten pages" : "Submitted"} {writingSlots.length > 0 ? `(${writingSlots.length} PAGES)` : ''}</span>
                </button>
                {canWrite && !writingScanning && writingSlots.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearWriting}
                    title="Clear Handwritten Notes"
                    className="crm-control py-2 sm:py-2.5 px-2.5 sm:px-3 border border-status-danger/25 bg-status-danger/10 hover:bg-status-danger/15 text-status-danger font-semibold text-xs flex items-center justify-center space-x-1 transition-all shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3 text-status-danger" />
                    <span>CLEAR</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* ------------------------------------------------------------- */}
        {/* MODULE 4: DEVELOPER & OS SURVIVAL                             */}
        {/* ------------------------------------------------------------- */}
        <div
          onClick={() => setIsDeveloperSkillsOpen(true)}
          className="crm-card flex flex-col justify-between hover:border-accent-border bg-surface-card p-3 sm:p-3.5 lg:p-4 shadow-sm relative overflow-hidden cursor-pointer group transition-all duration-300 h-full"
        >
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-accent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

          {/* Header & Status */}
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-surface-border pb-2 sm:pb-2.5 relative z-10">
            <div className="flex items-center space-x-2.5 sm:space-x-3">
              <div className="relative">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-accent/10 border border-accent-border flex items-center justify-center text-accent group-hover:scale-105 transition-transform shadow-inner shrink-0">
                  <Terminal className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                </div>
                <span className="absolute -top-1.5 -left-1.5 text-[11px] font-bold text-accent font-mono bg-surface-card border border-accent-border px-1 rounded">04</span>
              </div>
              <div>
                <h2 className="font-bold text-xs sm:text-sm text-content-primary tracking-tight group-hover:text-accent transition-colors">
                  Developer & OS Survival
                </h2>
                <p className="text-[11px] text-content-secondary mt-0.5">
                  Interactive developer skill station
                </p>
              </div>
            </div>
            {renderStatusBadge(techHardwareTask?.status || 'PENDING')}
          </div>

          {/* Clean Summary of Progress */}
          <div className="flex-1 my-1 sm:my-1.5 flex flex-col justify-center">
            {techHardwareTask?.status === 'SUBMITTED' || techHardwareTask?.status === 'VERIFIED' ? (
              <div className="p-2.5 sm:p-3 rounded-xl border border-status-success/25 bg-status-success/10 space-y-1.5 relative z-10">
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-status-success/10 border border-status-success/25 text-status-success text-[11px] font-semibold">
                    <CheckCircle2 className="w-3 h-3 text-status-success shrink-0" />
                    <span>{techHardwareTask.status==='VERIFIED' ? 'Approved' : 'Awaiting review'}</span>
                  </div>
                  <span className="text-[11px] text-status-success font-mono font-medium uppercase">DEV SURVIVAL</span>
                </div>

                <div className="flex items-center space-x-1.5">
                  <Terminal className="w-3.5 h-3.5 text-status-success shrink-0" />
                  <span className="text-xs font-bold font-mono text-content-primary">{techHardwareTask.tracksCleared ?? 0} / 5 tracks mastered</span>
                </div>

                <div className="pt-1 border-t border-status-success/25 flex items-center justify-between text-[11px] text-content-secondary font-mono">
                  <span>Developer Survival Engine</span>
                  <span className="text-status-success font-semibold">{techHardwareTask.score ?? "—"}</span>
                </div>
              </div>
            ) : (
              <div className="p-2.5 sm:p-3 rounded-xl border border-surface-border group-hover:border-accent-border bg-surface-elevated group-hover:bg-accent/15 text-center space-y-1.5 transition-all relative z-10">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-accent/10 border border-accent-border text-accent flex items-center justify-center mx-auto group-hover:scale-110 transition-transform shadow-inner">
                  <Terminal className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-content-primary tracking-wide group-hover:text-accent transition-colors">
                    Master 5 Core OS Disciplines
                  </div>
                  <p className="text-[11px] text-content-secondary leading-relaxed px-1">
                    Keyboard shortcuts, CLI fundamentals, file architecture, Task Manager triage & Git factory game.
                  </p>
                </div>
                <div className="flex items-center justify-center gap-1 pt-0.5">
                  <span className="px-2 py-0.5 rounded-full bg-surface-inset text-accent text-[11px] font-semibold border border-surface-border">
                    💻 5 Interactive Tracks
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Action Row */}
          <div className="pt-1.5 sm:pt-2 flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2 relative z-10">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsDeveloperSkillsOpen(true);
              }}
              className="crm-control flex-1 w-full py-2 sm:py-2.5 px-3 sm:px-4 crm-primary font-bold text-xs flex items-center justify-center space-x-1.5 shadow-card transition-all cursor-pointer group-hover:scale-[1.01] active:scale-[0.98]"
            >
              <Terminal className="w-3.5 h-3.5 fill-slate-950" />
              <span>{techHardwareTask?.status === 'SUBMITTED' || techHardwareTask?.status === 'VERIFIED' ? 'Review Developer Skills' : 'Launch OS Workstation'}</span>
            </button>

          </div>
        </div>

        {/* Fullscreen Zoom Modal for Multi-Slot Photo Inspection */}
        {activeSlotZoom && (
          <div
            onClick={() => setActiveSlotZoom(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-in fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-4xl w-full max-h-[90vh] bg-surface-card border border-status-success/25 rounded-2xl overflow-hidden flex flex-col shadow-card"
            >
              <div className="p-3 bg-surface-elevated border-b border-surface-border flex items-center justify-between">
                <div className="flex items-center space-x-2 text-xs font-mono text-status-success">
                  <span className="px-2 py-0.5 rounded bg-status-success/10 font-bold border border-status-success/25">
                    PAGE {activeSlotZoom.pageNumber}
                  </span>
                  <span className="text-content-primary font-bold">{activeSlotZoom.fileName}</span>
                  <span className="text-content-secondary">({activeSlotZoom.fileSize})</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSlotZoom(null)}
                  className="crm-control p-1.5 text-content-secondary hover:text-content-primary hover:bg-accent-muted transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 bg-black overflow-auto p-2 flex items-center justify-center">
                <img src={activeSlotZoom.dataUrl} alt={`Zoom Page ${activeSlotZoom.pageNumber}`} className="max-w-full max-h-[75vh] object-contain rounded" />
              </div>
            </div>
          </div>
        )}

      </div>

      <PracticeStudio />
      {/* Floating In-App Toast Notification (Zero Browser Alerts) */}
      {hubNotification && (
        <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl border text-xs font-mono font-semibold shadow-card flex items-center space-x-2.5 animate-in fade-in slide-in-from-bottom-2 ${
          hubNotification.type === 'error'
            ? 'bg-status-danger/10 border-rose-500 text-status-danger shadow-card'
            : 'bg-surface-card border-accent-border text-accent shadow-card'
        }`}>
          {hubNotification.type === 'error' ? (
            <AlertOctagon className="w-4 h-4 text-status-danger shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
          )}
          <span>{hubNotification.msg}</span>
        </div>
      )}


      {/* 10-Point Handwriting Assignment Sheet Modal */}
      {isWritingTopicModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-surface-elevated backdrop-blur-xl animate-in fade-in select-none">
          <div className="w-full max-w-3xl rounded-2xl border border-status-success/25 bg-surface-card shadow-card overflow-hidden flex flex-col max-h-[90vh]">

            {/* Header */}
            <div className="px-6 py-4 border-b border-surface-border bg-surface-elevated flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-status-success/10 border border-status-success/25 flex items-center justify-center text-status-success">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-content-primary font-bold text-sm sm:text-base tracking-tight">
                    Handwritten Practice: 10-Point Paper Copy Assignment
                  </h3>
                  <p className="text-[11px] text-content-secondary font-mono">
                    Module 3 Discipline • Physical Pen & Paper Required
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsWritingTopicModalOpen(false)}
                className="crm-control w-8 h-8 bg-surface-inset hover:bg-accent-muted text-content-secondary hover:text-accent flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content Body: Lined Notebook Paper Aesthetic */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1 font-sans">

              {/* Topic Hero Card */}
              <div className="rounded-xl border border-status-success/25 bg-status-success/10 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-status-success/10 border border-status-success/25 text-status-success text-[11px] font-mono font-bold uppercase tracking-wider">
                    {currentWritingTopic.category}
                  </span>
                  <span className="text-[11px] text-status-success font-mono font-semibold">
                    1 TOPIC FOR TODAY • CERTIFIED CURRICULUM
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-content-primary tracking-tight">
                  "{currentWritingTopic.title}"
                </h2>
                <p className="text-xs text-content-secondary leading-relaxed">
                  {currentWritingTopic.description}
                </p>
              </div>

              {/* Instructions Bar */}
              <div className="p-3.5 rounded-xl bg-status-warning/10 border border-status-warning/25 text-status-warning text-xs space-y-1">
                <div className="font-bold flex items-center space-x-1.5">
                  <Edit3 className="w-4 h-4 text-status-warning shrink-0" />
                  <span>Physical Handwriting Instructions:</span>
                </div>
                <ol className="list-decimal list-inside text-[11px] text-content-secondary space-y-0.5 font-mono pt-1">
                  <li>Take a clean physical sheet of paper or notebook and a pen.</li>
                  <li>Write the Topic Title clearly at the top of your paper.</li>
                  <li>Write down all 10 points below neatly in your own handwriting.</li>
                  <li>Take an uncompressed photo of the finished paper and upload it below.</li>
                </ol>
              </div>

              {/* The 10 Points List */}
              <div className="space-y-2.5 pt-1">
                <h4 className="text-xs font-mono font-bold text-status-success uppercase tracking-wider">
                  The 10 Points to Write on Paper:
                </h4>

                <div className="space-y-2">
                  {currentWritingTopic.points?.map((point, idx) => (
                    <div
                      key={idx}
                      className="p-3 sm:p-3.5 rounded-xl bg-surface-elevated border border-surface-border flex items-start space-x-3 transition-colors hover:border-status-success/25"
                    >
                      <span className="w-7 h-7 rounded-lg bg-status-success/10 border border-status-success/25 text-status-success font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <p className="text-xs sm:text-sm text-content-primary leading-relaxed pt-0.5">
                        {point}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

            </div>

            {/* Modal Footer (Daily Topic Automatically Generated for Today) */}
            <div className="px-6 py-4 border-t border-surface-border bg-surface-elevated flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center space-x-2 text-xs font-mono text-content-secondary">
                <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse"></span>
                <span>{currentWritingTopic.source === 'gemini-ai' ? '✨ Daily Topic • Synthesized by Google Gemini AI' : '✨ Daily Topic • 10 Points Assigned'}</span>
              </div>

              <div className="flex items-center space-x-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setIsWritingTopicModalOpen(false)}
                  className="crm-control w-full sm:w-auto py-2.5 px-4 border border-surface-border bg-surface-inset hover:bg-accent-muted text-content-secondary text-xs font-mono font-semibold transition-all cursor-pointer"
                >
                  Close Sheet
                </button>

                <button
                  type="button"
                  onClick={() => setIsWritingTopicModalOpen(false)}
                  className="crm-control w-full sm:w-auto py-2.5 px-5 crm-primary text-xs font-mono font-bold flex items-center justify-center space-x-2 shadow-card transition-all cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 text-accent-on" />
                  <span>I Finished Writing → Upload Photo</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Module 2 Daily Learning Quest Roadmap Landing */}
      {isRoadmapOpen && (
        <Module2RoadmapLanding
          onBack={() => setIsRoadmapOpen(false)}
          onStartSession={(session) => {
            setActiveSession(duolingoTask?.status==='VERIFIED' ? {...session,practiceMode:true} : session);
            setIsRoadmapOpen(false);
            setIsEnglishQuizOpen(true);
          }}
          duolingoTask={duolingoTask}
          questionLimit={module2QuestionLimit}
        />
      )}

      {/* Windows 11 English Assessment Engine Modal */}
      {isEnglishQuizOpen && (
        <EnglishQuizModal
          isOpen={isEnglishQuizOpen}
          activeSession={activeSession}
          onClose={() => {
            setIsEnglishQuizOpen(false);
            setIsRoadmapOpen(true);
          }}
        />
      )}

      {/* Module 4 Developer & OS Survival Modal */}
      {isDeveloperSkillsOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-surface-base animate-in fade-in zoom-in-95 select-none">
          <div className="w-full min-h-screen relative flex flex-col">
            <button
              onClick={() => setIsDeveloperSkillsOpen(false)}
              className="fixed top-4 right-4 w-10 h-10 rounded-full bg-surface-inset hover:bg-status-danger/15 text-content-primary flex items-center justify-center border border-surface-border shadow-card z-50 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <Module4DeveloperSkills
              onClose={() => setIsDeveloperSkillsOpen(false)}
              onComplete={async (data) => {
                if (!await submitTechHardwarePractice(data)) return;
                showHubToast('Module 4: Developer OS Skills submitted successfully!');
                setIsDeveloperSkillsOpen(false);
              }}
            />
          </div>
        </div>
      )}

    </div>
  );
};

export default SubjectHub;
