import {LiveProctor} from './LiveProctor';
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  CheckCircle2,
  Volume2,
  VolumeX,
  Minimize2,
  Maximize2,
  Clock
} from 'lucide-react';
import { useForensics } from '../context/ForensicContext';

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' }
  ]
};

// Duolingo's iconic mascot Duo the Green Owl
const DuoOwl = ({ className = "w-24 h-24", mood = "happy" }) => (
  <div className={`relative inline-block select-none ${className}`}>
    <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-card" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Party Hat for celebration */}
      {mood === 'party' && (
        <g>
          <path d="M52 14L60 -4L68 14Z" fill="#FFC800" stroke="#E5A500" strokeWidth="2" />
          <circle cx="60" cy="-4" r="3" fill="#FF4B4B" />
          <path d="M54 8L66 8" stroke="#FFFFFF" strokeWidth="2" />
        </g>
      )}
      {/* Body */}
      <ellipse cx="60" cy="66" rx="42" ry="38" fill="#58CC02" />
      {/* Wing left */}
      <ellipse cx="22" cy="70" rx="9" ry="16" fill="#46A302" transform="rotate(15 22 70)" />
      {/* Wing right */}
      <ellipse cx="98" cy="70" rx="9" ry="16" fill="#46A302" transform="rotate(-15 98 70)" />
      {/* Head feather tufts */}
      <path d="M30 38C22 28 20 20 25 18C30 16 38 28 42 35" fill="#58CC02" />
      <path d="M90 38C98 28 100 20 95 18C90 16 82 28 78 35" fill="#58CC02" />
      {/* Tummy highlight */}
      <ellipse cx="60" cy="74" rx="26" ry="24" fill="#89E219" />
      {/* White eye rings */}
      <circle cx="45" cy="50" r="16.5" fill="#FFFFFF" />
      <circle cx="75" cy="50" r="16.5" fill="#FFFFFF" />
      {/* Dark pupils */}
      <circle cx="47" cy="50" r="8.5" fill="#4B4B4B" />
      <circle cx="73" cy="50" r="8.5" fill="#4B4B4B" />
      {/* Eye reflections */}
      <circle cx="49" cy="47" r="3" fill="#FFFFFF" />
      <circle cx="75" cy="47" r="3" fill="#FFFFFF" />
      {/* Orange beak */}
      <path d="M54 55C54 55 60 67 66 55Z" fill="#FF9600" />
      {/* Cheeks blush */}
      <ellipse cx="32" cy="62" rx="4" ry="2.5" fill="#89E219" />
      <ellipse cx="88" cy="62" rx="4" ry="2.5" fill="#89E219" />
      {/* Feet */}
      <ellipse cx="48" cy="103" rx="7" ry="4" fill="#FF9600" />
      <ellipse cx="72" cy="103" rx="7" ry="4" fill="#FF9600" />
    </svg>
  </div>
);

export const EnglishQuizModal = ({ isOpen = true, onClose, activeSession = null }) => {
  const navigate = useNavigate();
  const { fetchServerSyncState,settingsReady,zone, triggerRedLockdown, module2QuestionLimit = 50, getModule2TimeStatus } = useForensics();
  const {currentStreak}=useForensics();

  const timeStatus = typeof getModule2TimeStatus === 'function' ? getModule2TimeStatus() : { isActive: true, countdownOpen: '00:00:00' };
  const isTimeLocked = !activeSession?.practiceMode && !timeStatus.isActive;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sessionId, setSessionId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Per-question answering state
  const [selectedOption, setSelectedOption] = useState(null);
  const [hasChecked, setHasChecked] = useState(false);
  const [isAnswerCorrect, setIsAnswerCorrect] = useState(null);
  const [currentExplanation, setCurrentExplanation] = useState('');
  const [revealedCorrectIndex, setRevealedCorrectIndex] = useState(null);

  // Time & telemetry tracking
  const [checking,setChecking]=useState(false); // [{ questionId, selectedOptionIndex, timeSpentSec }]
  const [questionStartTime, setQuestionStartTime] = useState(Date.now());
  const [questionSeconds, setQuestionSeconds] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [telemetryWarning, setTelemetryWarning] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Completion state
  const [isCompleted, setIsCompleted] = useState(false);
  const [grading, setGrading] = useState(false);
  const [finalGrade, setFinalGrade] = useState(null);

  const questionTimerRef = useRef(null);

  // Synthesize Duolingo-style audio chimes
  const playSound = (isSuccess) => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.connect(gain);
      gain.connect(ctx.destination);

      if (isSuccess) {
        // Bright major chime C6 -> E6 -> G6
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1046.5, t); // C6
        osc.frequency.setValueAtTime(1318.5, t + 0.08); // E6
        osc.frequency.setValueAtTime(1567.98, t + 0.16); // G6
        gain.gain.setValueAtTime(0.18, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.start(t);
        osc.stop(t + 0.45);
      } else {
        // Low gentle buzz
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, t);
        osc.frequency.setValueAtTime(196, t + 0.12);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.start(t);
        osc.stop(t + 0.35);
      }
    } catch (e) {}
  };

  // Text-to-speech speaker button for Duolingo audio prompts
  const speakQuestion = (text) => {
    if (!text || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.92;
      window.speechSynthesis.speak(utterance);
    } catch (e) {}
  };

  const initQuizSession = async () => {
    setLoading(true);
    setError(null);
    setSelectedOption(null);
    setHasChecked(false);
    setChecking(false);
    setCurrentIndex(0);
    setIsCompleted(false);
    setFinalGrade(null);
    setTotalSeconds(0);
    setTabSwitches(0);


    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);

      const res = await fetch(`/api/quiz/session?practice=${!!activeSession?.practiceMode}&day=${activeSession?.day||""}`, {
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      const data = await res.json();
      if (!data.success || !data.questions?.length) {
        throw new Error(data.message || 'Could not load quiz questions.');
      }

      setSessionId(data.sessionId);
      setQuestions(data.questions);
      setQuestionStartTime(Date.now());
      setQuestionSeconds(0);
      setLoading(false);
    } catch (err) {
      console.warn('Quiz init backend fetch notice:', err.message);
      setError(err.message || 'Unable to load questions. Please try again.');
      setLoading(false);
    }
  };

  // -------------------------------------------------------------
  useEffect(()=>{
    if (!isOpen || !settingsReady || isTimeLocked || isCompleted) return;
    const timer=setTimeout(initQuizSession,0);
    return ()=>clearTimeout(timer);
  },[isOpen,settingsReady,isTimeLocked,activeSession?.day,activeSession?.practiceMode]);

  // 2. Active Question Stopwatch
  useEffect(() => {
    if (loading || isCompleted) return;

    questionTimerRef.current = setInterval(() => {
      setQuestionSeconds(s => s + 1);
      setTotalSeconds(s => s + 1);
    }, 1000);

    return () => clearInterval(questionTimerRef.current);
  }, [loading, isCompleted]);

  // 3. Tab switch & focus loss anti-cheat telemetry
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && !isCompleted && !loading) {
        setTabSwitches(p => {
          const next = p + 1;

          setTelemetryWarning(`FOCUS LOSS DETECTED: You navigated away from the English Assessment window! (${next} warning${next > 1 ? 's' : ''})`);
          setTimeout(() => setTelemetryWarning(null), 4000);

          // ONLY escalate to emergency lockdown if he repeatedly breaks rules (3+ tab switches during exam)
          if (next >= 3) {
            triggerRedLockdown('PERSISTENT FOCUS EVASION: Subject repeatedly navigated away (3+ times) from active English Assessment engine!', {
              module: 'Module 2: English Assessment',
              type: 'WINDOW_BLUR',
              tabSwitches: next
            });
          }
          return next;
        });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isCompleted, loading, triggerRedLockdown]);

  // 4. Keyboard shortcuts (1, 2, 3, 4, Enter)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (loading || isCompleted || checking || grading || error) return;

      if (!hasChecked) {
        if (['1', 'a', 'A'].includes(e.key)) setSelectedOption(0);
        if (['2', 'b', 'B'].includes(e.key)) setSelectedOption(1);
        if (['3', 'c', 'C'].includes(e.key)) setSelectedOption(2);
        if (['4', 'd', 'D'].includes(e.key)) setSelectedOption(3);

        if (e.key === 'Enter' && selectedOption !== null) {
          handleCheckAnswer();
        }
      } else {
        if (e.key === 'Enter' || e.key === ' ') {
          handleNextQuestion();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [loading, isCompleted, hasChecked, selectedOption, checking, grading, error, currentIndex]);

  // Check Answer click
  const handleCheckAnswer = async () => {
    if (checking || selectedOption === null || hasChecked) return;
    setChecking(true);

    const timeSpentSec = Math.max(0.2, (Date.now() - questionStartTime) / 1000);
    const currentQ = questions[currentIndex];

    // Record this answer
    const currentAnswerRecord = {
      questionId: currentQ?.id,
      selectedOptionIndex: selectedOption,
      timeSpentSec: +timeSpentSec.toFixed(2)
    };

    try{
      const response=await fetch('/api/quiz/answer',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({sessionId,...currentAnswerRecord})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.message||'Could not record your answer.');
      setQuestions(previous=>previous.map(q=>q.id===currentQ.id?{...q,...data}:q));
      setHasChecked(true);
      const correct=selectedOption===data.correctAnswerIndex;
      setIsAnswerCorrect(correct);
      setCurrentExplanation(data.explanation);
      setRevealedCorrectIndex(data.correctAnswerIndex);
      playSound(correct);
    }catch(err){setError(err.message||'Check your connection and try again.')}
    finally{setChecking(false)}
  };

  // Advance to next question or trigger final grading
  const handleNextQuestion = async () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex(prev => prev + 1);
      setSelectedOption(null);
      setHasChecked(false);
      setIsAnswerCorrect(null);
      setCurrentExplanation('');
      setRevealedCorrectIndex(null);
      setQuestionStartTime(Date.now());
      setQuestionSeconds(0);
    } else {
      // Quiz finished! Send to backend Grader
      await submitForGrading();
    }
  };

  // Submit all answers to Node.js Grader
  const submitForGrading = async () => {
    setGrading(true);
    try {
      const res = await fetch('/api/quiz/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          telemetry: {
            tabSwitches,
            totalDurationSec: totalSeconds
          }
        })
      });

      const data = await res.json();
      if (!data.success || !data.grade) {
        throw new Error(data.message || 'Failed to grade assessment.');
      }

      setFinalGrade(data.grade);
      setIsCompleted(true);
      playSound(data.grade.passed);
      if(!data.grade.practice) await fetchServerSyncState(true);
    } catch (err) {
      setError(err.message||'Grading failed. Start a new assessment.');
    } finally {
      setGrading(false);
    }
  };

  // Immediate multi-device network submission helper
  const handleCommitAssessment = () => {

    if (onClose) {
      onClose();
    } else {
      navigate('/candidate');
    }
  };

  if (!isOpen) return null;

  if (settingsReady && isTimeLocked && !isCompleted) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-base text-content-primary font-sans">
        <div className="bg-surface-elevated border border-status-warning/25 rounded-2xl max-w-md w-full p-6 shadow-card space-y-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-status-warning/10 border border-status-warning/25 text-status-warning flex items-center justify-center mx-auto">
            <Clock className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-content-primary">Daily Session Locked</h2>
            <p className="text-xs text-status-warning font-mono font-bold">
              Access Window: {timeStatus.formattedWindow} ({zone})
            </p>
          </div>
          <div className="p-4 rounded-xl bg-surface-card/80 border border-surface-border space-y-1">
            <div className="text-[11px] uppercase font-semibold text-content-secondary">Until the next window</div>
            <div className="text-3xl font-bold font-mono text-status-warning">{timeStatus.countdownOpen}</div>
            <p className="text-xs text-content-secondary pt-1 leading-relaxed">
              Please return during the scheduled assessment window.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose || (() => navigate('/test'))}
            className="crm-control w-full py-2.5 px-4 crm-primary font-bold text-xs transition-all cursor-pointer shadow-card"
          >
            Back to Candidate Workstation
          </button>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const progressPercent = questions.length > 0 ? Math.round(((currentIndex + (hasChecked ? 1 : 0)) / questions.length) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-surface-card flex flex-col font-sans select-none overflow-x-hidden overflow-y-auto min-h-screen">



      {!isCompleted && !loading && !error && <p className="mx-auto max-w-5xl text-xs text-content-secondary px-4 pt-2">
        Camera sharing is optional. Selecting Share camera lets your supervisor see live video or snapshots during this quiz. Audio is off. Stop sharing at any time. Sharing times are logged.
      </p>}
      {telemetryWarning && <div role="alert" className="mx-4 rounded-lg bg-[var(--warning-soft)] p-3 text-status-warning text-sm">{telemetryWarning}</div>}
      {/* Duolingo Top Header */}
      <div className="max-w-5xl mx-auto w-full px-4 sm:px-8 pt-5 pb-3 flex items-center justify-between gap-4 shrink-0">
        {/* Close button */}
        <button
          type="button"
          onClick={onClose || (() => navigate('/candidate'))}
          className="crm-control p-1.5 text-content-secondary hover:text-content-primary hover:bg-accent-muted transition-colors cursor-pointer"
          title="Exit Practice"
        >
          <X className="w-6 h-6 stroke-[2.5]" />
        </button>

        {/* Chunky Duolingo Green Progress Bar & Session Label */}
        <div className="flex-1 min-w-0 max-w-2xl flex flex-col justify-center">
          {activeSession && (
            <div className="flex items-center justify-between text-[11px] font-bold font-mono text-content-secondary mb-1 px-1">
              <span className="truncate text-content-primary">
                DAY {activeSession.day}: {activeSession.title}
              </span>
              <span className="text-status-success shrink-0 ml-2">
                {progressPercent}%
              </span>
            </div>
          )}
          <div className="h-4 bg-surface-inset rounded-full overflow-hidden relative">
            <div
              className="h-full bg-emerald-700 rounded-full transition-all duration-500 ease-out relative"
              style={{ width: `${Math.max(4, progressPercent)}%` }}
            >
              {/* Reflective glossy top line */}
              <div className="absolute top-0.5 left-2 right-2 h-1 bg-surface-card/35 rounded-full" />
            </div>
          </div>
        </div>

        {/* Duolingo Badges */}
        <div className="flex items-center space-x-3 sm:space-x-4">
          <span className="hidden sm:inline text-sm font-bold">🔥 {currentStreak}</span>
          {!isCompleted && !loading && !error && <LiveProctor question={currentIndex+1} total={questions.length}/>}
          <button
            type="button"
            onClick={() => setSoundEnabled(p => !p)}
            className="crm-control p-1.5 text-content-secondary hover:text-content-primary transition-colors cursor-pointer"
            title={soundEnabled ? "Mute audio" : "Enable audio"}
          >
            {soundEnabled ? <Volume2 className="w-5 h-5 text-accent" /> : <VolumeX className="w-5 h-5 text-content-secondary" />}
          </button>
        </div>
      </div>

      {/* Main Body */}
      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 space-y-4 my-auto">

          <h3 className="text-2xl font-bold text-content-primary">Loading your English lesson...</h3>
          <p className="text-sm font-bold text-content-secondary">Get ready to practice!</p>
        </div>
      ) : error ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 space-y-4 my-auto text-center">

          <h3 className="text-xl font-bold text-status-danger">Could not load lesson</h3>
          <p className="text-sm text-content-secondary max-w-sm">{error}</p>
          <button
            type="button"
            onClick={initQuizSession}
            className="crm-control py-3 px-8 bg-emerald-700 hover:bg-emerald-800 border-b border-status-success/30 text-accent-on font-bold text-base uppercase tracking-wider cursor-pointer"
          >
            TRY AGAIN
          </button>
        </div>
      ) : isCompleted ? (
        /* Lesson Finished Screen (Authentic Duolingo Victory) */
        <div className="max-w-lg mx-auto w-full py-12 px-6 flex flex-col items-center text-center space-y-6 animate-in zoom-in-95 my-auto">


          <div className="space-y-1">
            <h2 className="text-3xl sm:text-4xl font-bold text-status-warning tracking-tight">
              Lesson Complete!
            </h2>
            <p className="text-sm font-bold text-content-secondary">
              {finalGrade?.practice?'Practice only · No points awarded':finalGrade?.passed?'Assessment passed':'Below the pass mark. Review your answers.'} {finalGrade?.score} / {finalGrade?.totalQuestions}
            </p>
          </div>

          {/* 3D Duolingo Stat Cards */}
          <div className="grid grid-cols-3 gap-3 w-full">
            <div className="bg-accent-fill rounded-2xl border border-b border-accent-border p-3.5 text-accent-on text-center shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider block opacity-90">TOTAL XP</span>
              <span className="text-2xl font-bold block mt-0.5">+{finalGrade?.xpEarned ?? 0}</span>
            </div>
            <div className="bg-accent-fill rounded-2xl border border-b border-accent-border p-3.5 text-accent-on text-center shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider block opacity-90">ACCURACY</span>
              <span className="text-2xl font-bold block mt-0.5">{finalGrade?.percentage ?? 0}%</span>
            </div>
            <div className="bg-accent-fill rounded-2xl border border-b border-accent-border p-3.5 text-accent-on text-center shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider block opacity-90">STREAK</span>
              <span className="text-2xl font-bold block mt-0.5 flex items-center justify-center space-x-1">
                <span>{currentStreak}</span>
                <span className="text-base">🔥</span>
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCommitAssessment}
            className="crm-control w-full py-4 px-8 bg-emerald-700 hover:bg-emerald-800 border-b border-status-success/30 text-accent-on font-bold text-lg uppercase tracking-wider transition-all shadow-card cursor-pointer mt-4"
          >
            CONTINUE
          </button>
        </div>
      ) : !currentQuestion ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 space-y-4 my-auto text-center">

          <h3 className="text-xl font-bold text-content-primary">Ready for English Practice?</h3>
          <p className="text-sm text-content-secondary">Press start to begin your lesson.</p>
          <button
            type="button"
            onClick={initQuizSession}
            className="crm-control py-3 px-8 bg-emerald-700 hover:bg-emerald-800 border-b border-status-success/30 text-accent-on font-bold text-base uppercase tracking-wider cursor-pointer"
          >
            START LESSON
          </button>
        </div>
      ) : (
        /* Active Duolingo Question Interface */
        <div className="flex-1 max-w-2xl mx-auto w-full px-4 pt-4 pb-36 flex flex-col justify-center my-auto">

          {/* Pillar Category Badge Header */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center space-x-2">
              {currentQuestion.category === 'Fluency' || currentQuestion.isFluency ? (
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-accent/10 text-accent border border-accent-border text-xs font-bold uppercase tracking-wider font-mono">
                  <span>🗣️ ENGLISH FLUENCY & SPOKEN PRACTICE</span>
                </span>
              ) : currentQuestion.category === 'Coding' || currentQuestion.codeSnippet ? (
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-status-success/10 text-status-success border border-status-success/25 text-xs font-bold uppercase tracking-wider font-mono">
                  <span>💻 BASIC PROGRAMMING LOGIC</span>
                </span>
              ) : (
                <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-status-review/10 text-status-review border border-status-review/25 text-xs font-bold uppercase tracking-wider font-mono">
                  <span>📖 ENGLISH GRAMMAR MECHANICS</span>
                </span>
              )}
            </div>

            <span className="text-xs font-bold text-content-secondary uppercase tracking-wider font-mono">
              Question {currentIndex + 1} of {questions.length}
            </span>
          </div>

          <h1 className="text-page text-content-primary tracking-tight mb-4">
            {currentQuestion.category === 'Fluency' || currentQuestion.isFluency
              ? "Listen and choose the most natural workplace response:"
              : "Select the correct answer"}
          </h1>

          {/* VISUAL IMAGE CARD (IF IMAGE PRESENT) */}
          {currentQuestion.imageUrl && (
            <div className="mb-5 rounded-2xl overflow-hidden border border-surface-border bg-surface-card shadow-card p-2 flex flex-col items-center">
              <img
                src={currentQuestion.imageUrl}
                alt="Visual Reference"
                className="w-full max-h-56 sm:max-h-64 object-contain rounded-xl"
              />
              <div className="text-[11px] font-mono text-content-secondary py-1.5 flex items-center space-x-1.5">
                <span>🔍 Visual Reference — Inspect Above</span>
              </div>
            </div>
          )}

          {/* CODE SNIPPET (IF CODING QUESTION WITH CODE) */}
          {currentQuestion.codeSnippet && (
            <div className="mb-4 rounded-xl bg-surface-elevated border border-surface-border p-3.5 font-mono text-xs text-status-success overflow-x-auto shadow-inner">
              <pre className="whitespace-pre-wrap leading-relaxed">{currentQuestion.codeSnippet}</pre>
            </div>
          )}

          {/* Duo the Owl Prompt with Speech Bubble */}
          <div className="flex items-start space-x-4 mb-6">


            <div className="relative bg-surface-card border border-surface-border rounded-2xl p-4 sm:p-5 shadow-sm text-left flex items-center space-x-3.5 flex-1">
              {/* Triangle pointer to Duo */}
              <div className="absolute -left-2.5 top-6 w-3 h-3 bg-surface-card border-l-2 border-b-2 border-surface-border rotate-45 transform" />

              <button
                type="button"
                onClick={() => speakQuestion(currentQuestion.text)}
                className="crm-control w-11 h-11 bg-accent-fill hover:bg-accent-hover border-b border-accent-border text-accent-on flex items-center justify-center shrink-0 shadow-sm cursor-pointer transition-all "
                title="Listen audio"
              >
                <Volume2 className="w-5 h-5 fill-white" />
              </button>

              <div className="space-y-0.5">
                <span className="text-base sm:text-lg font-bold text-content-primary leading-snug block">
                  {currentQuestion.text}
                </span>
                {(currentQuestion.category === 'Fluency' || currentQuestion.isFluency) && (
                  <span className="text-[11px] font-bold text-accent block pt-1">
                    🔊 Click the blue speaker icon to listen to natural pronunciation!
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 3D Duolingo Option Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {currentQuestion.options.map((option, idx) => {
              const isSelected = selectedOption === idx;
              const isCorrectOption = typeof currentQuestion.correctAnswerIndex === 'number' && currentQuestion.correctAnswerIndex === idx;

              let cardStyle = "border-surface-border bg-surface-card text-content-primary hover:bg-accent-muted";
              let chipStyle = "border-surface-border text-content-secondary bg-surface-card";
              let statusIcon = null;

              if (isSelected && !hasChecked) {
                cardStyle = "border-accent-border  bg-accent-muted text-accent";
                chipStyle = "border-accent-border text-accent-on bg-accent-fill";
              } else if (hasChecked) {
                if (isAnswerCorrect) {
                  // Candidate answered CORRECTLY
                  if (isSelected) {
                    cardStyle = "border-status-success/30  bg-[var(--success-soft)] text-status-success";
                    chipStyle = "border-status-success/30 text-accent-on bg-emerald-700";
                    statusIcon = <CheckCircle2 className="w-6 h-6 text-status-success shrink-0" />;
                  } else {
                    cardStyle = "border-surface-border bg-surface-card text-content-secondary opacity-40";
                    chipStyle = "border-surface-border text-content-secondary bg-surface-elevated";
                  }
                } else {
                  // Candidate answered WRONGLY -> Put RED on selected, and show GREEN on correct
                  if (isSelected) {
                    cardStyle = "border-status-danger/30  bg-[var(--danger-soft)] text-status-danger";
                    chipStyle = "border-status-danger/30 text-accent-on bg-rose-700";
                    statusIcon = <X className="w-6 h-6 text-status-danger stroke-[3] shrink-0" />;
                  } else if (isCorrectOption) {
                    cardStyle = "border-status-success/30  bg-[var(--success-soft)] text-status-success ring-2 ring-status-success/40";
                    chipStyle = "border-status-success/30 text-accent-on bg-emerald-700";
                    statusIcon = <CheckCircle2 className="w-6 h-6 text-status-success shrink-0" />;
                  } else {
                    cardStyle = "border-surface-border bg-surface-card text-content-secondary opacity-40";
                    chipStyle = "border-surface-border text-content-secondary bg-surface-elevated";
                  }
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={checking||hasChecked}
                  onClick={() => setSelectedOption(idx)}
                  className={`crm-control w-full p-4 sm:p-5 border border-b font-bold text-base sm:text-lg flex items-center justify-between transition-all cursor-pointer select-none active:border-b-2  ${cardStyle}`}
                >
                  <div className="flex items-center space-x-3.5">
                    <span className={`w-8 h-8 rounded-xl border font-bold text-sm flex items-center justify-center transition-all ${chipStyle}`}>
                      {idx + 1}
                    </span>
                    <span className="text-left leading-snug">{option}</span>
                  </div>
                  {statusIcon}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Signature Duolingo Bottom Tray */}
      {currentQuestion && !isCompleted && !loading && (
        <div className={`fixed bottom-0 inset-x-0 border-t-2 py-5 px-4 sm:px-8 z-30 transition-all duration-200 ${
          !hasChecked
            ? 'bg-surface-card border-surface-border'
            : isAnswerCorrect
            ? 'bg-[var(--success-soft)] border-status-success/30'
            : 'bg-[var(--danger-soft)] border-status-danger/30'
        }`}>
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            {!hasChecked ? (
              <>
                <div className="hidden sm:flex items-center space-x-2 text-sm font-bold text-content-secondary">
                  <span>Shortcut: Press [1] to [4], then [Enter]</span>
                </div>

                <div className="w-full sm:w-auto flex justify-end">
                  <button
                    type="button"
                    disabled={checking||selectedOption === null}
                    onClick={handleCheckAnswer}
                    className={`crm-control w-full sm:w-44 py-3.5 px-8 font-bold text-base uppercase tracking-wider transition-all border-b ${
                      selectedOption !== null
                        ? 'bg-emerald-700 hover:bg-emerald-800 border-status-success/30 text-accent-on cursor-pointer   shadow-sm'
                        : 'bg-surface-inset border-accent-border text-content-secondary cursor-not-allowed'
                    }`}
                  >
                    CHECK
                  </button>
                </div>
              </>
            ) : isAnswerCorrect ? (
              // -------------------------------------------------------------
              // CORRECT ANSWER (GREEN FEEDBACK)
              // -------------------------------------------------------------
              <>
                <div className="flex items-center space-x-4 w-full sm:w-auto">
                  <div className="w-14 h-14 rounded-full bg-surface-card flex items-center justify-center text-status-success shadow-sm shrink-0">
                    <CheckCircle2 className="w-9 h-9 fill-emerald-700 text-accent-on" />
                  </div>
                  <div>
                    <h3 className="text-xl sm:text-2xl font-bold text-status-success">
                      Nicely done!
                    </h3>
                    <p className="text-xs sm:text-sm font-bold text-status-success">
                      {currentExplanation || 'Answer recorded'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={grading}
                  onClick={handleNextQuestion}
                  className="crm-control w-full sm:w-44 py-3.5 px-8 bg-emerald-700 hover:bg-emerald-800 border-b border-status-success/30 text-accent-on font-bold text-base uppercase tracking-wider transition-all shadow-sm cursor-pointer shrink-0"
                >
                  {currentIndex + 1 === questions.length ? (grading ? 'GRADING...' : 'FINISH') : 'CONTINUE'}
                </button>
              </>
            ) : (
              // -------------------------------------------------------------
              // WRONG ANSWER (RED FEEDBACK) - Still advances to next question!
              // -------------------------------------------------------------
              <>
                <div className="flex items-center space-x-4 w-full sm:w-auto">
                  <div className="w-14 h-14 rounded-full bg-surface-card flex items-center justify-center text-status-danger shadow-sm shrink-0">
                    <div className="w-9 h-9 rounded-full bg-rose-700 flex items-center justify-center">
                      <X className="w-6 h-6 text-accent-on stroke-[3]" />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xl sm:text-2xl font-bold text-status-danger">
                      Incorrect
                    </h3>
                    <p className="text-xs sm:text-sm font-bold text-status-danger">
                      Correct answer: <span className="underline">{currentQuestion.options[currentQuestion.correctAnswerIndex ?? 0]}</span>
                    </p>
                    {currentExplanation && (
                      <p className="text-[11px] font-semibold text-status-danger mt-0.5 line-clamp-1">
                        {currentExplanation}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={grading}
                  onClick={handleNextQuestion}
                  className="crm-control w-full sm:w-44 py-3.5 px-8 bg-rose-700 hover:bg-rose-800 border-b border-status-danger/30 text-accent-on font-bold text-base uppercase tracking-wider transition-all shadow-sm cursor-pointer shrink-0"
                >
                  {currentIndex + 1 === questions.length ? (grading ? 'GRADING...' : 'FINISH') : 'CONTINUE'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

    </div>
  );
};

export default EnglishQuizModal;
