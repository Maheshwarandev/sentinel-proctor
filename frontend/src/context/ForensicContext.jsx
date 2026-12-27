import {io} from 'socket.io-client';
import React, { createContext, useContext, useState, useEffect, useRef } from 'react';

const ForensicContext = createContext(null);

const INITIAL_TASKS = [
  {
    id: 'mod-1-keyboard',
    moduleId: 1,
    type: 'keyboard',
    title: 'Module 1: Keyboard Practice',
    subtitle: 'Secure Text-Entry Terminal UI',
    status: 'PENDING',
    submissionText: '',
    telemetry: null,
    submittedAt: null,
    auditorVerdict: null,
    auditorNotes: '',
    strikesCount: 0
  },
  {
    id: 'mod-2-duolingo',
    moduleId: 2,
    type: 'image_ocr',
    title: 'Module 2: English Practice (Duolingo)',
    subtitle: 'UI Screenshot OCR Verification (Optical Character Recognition Active)',
    status: 'PENDING',
    image: null,
    fileName: '',
    fileSize: '',
    hash: null,
    ocrData: null,
    proctorSnapshots: [],
    submittedAt: null,
    auditorVerdict: null,
    auditorNotes: '',
    strikesCount: 0
  },
  {
    id: 'mod-3-writing',
    moduleId: 3,
    type: 'image_exif',
    title: 'Module 3: Writing Practice',
    subtitle: 'Handwritten Notes (EXIF Extraction & Cryptographic Duplicate Hashing)',
    status: 'PENDING',
    image: null,
    fileName: '',
    fileSize: '',
    hash: null,
    exifData: null,
    submittedAt: null,
    auditorVerdict: null,
    auditorNotes: '',
    strikesCount: 0
  },
  {
    id: 'mod-4-techhardware',
    moduleId: 4,
    type: 'tech_hardware',
    title: 'Module 4: Tech & Hardware Mastery',
    subtitle: 'Hardware Parts, Architecture & Tech Abbreviations Drill',
    status: 'PENDING',
    score: null,
    totalQuestions: null,
    percentage: null,
    results: [],
    submittedAt: null,
    auditorVerdict: null,
    auditorNotes: '',
    strikesCount: 0
  }
];

const INITIAL_NOTIFICATIONS = [];

// Futuristic audio chime (disabled)
const playCyberChime = () => {};

// Categorize anti-cheat infractions and generate plain-English explanations
export const analyzeBreachReason = (reason = '', details = {}) => {
  const lower = (reason + ' ' + (details?.type || '') + ' ' + (details?.module || '')).toLowerCase();
  
  if (lower.includes('clipboard') || lower.includes('paste')) {
    return {
      category: 'CLIPBOARD_INJECTION',
      categoryLabel: 'Clipboard Injection Attempt',
      title: 'Unauthorized Clipboard Paste Intercepted',
      module: details?.module || 'Module 1: Keyboard Practice',
      severity: 'CRITICAL',
      ruleBroken: 'Rule #1: Strict Organic Keystroke Cadence Enforcement',
      explanation: 'The student attempted to paste copied text into the practice canvas (via Ctrl+V, Command+V, or middle-click). The anti-cheat sentinel prohibits external text injection to guarantee 100% genuine typing practice and authentic muscle memory development.',
      actionTaken: 'Clipboard contents blocked immediately. Emergency Red Lockdown and acoustic siren alarm engaged.'
    };
  }
  
  if (lower.includes('tab switch') || lower.includes('window blur') || lower.includes('navigated away') || lower.includes('focus loss')) {
    const isQuiz = lower.includes('english') || lower.includes('assessment') || (details?.module && details.module.toLowerCase().includes('english'));
    return {
      category: 'WINDOW_BLUR_TAB_SWITCH',
      categoryLabel: 'Focus Loss / Tab Switch',
      title: isQuiz ? 'Assessment Tab Switch / Window Blur' : 'Practice Canvas Focus Lost (Tab Switch)',
      module: details?.module || (isQuiz ? 'Module 2: English Assessment' : 'Module 1: Keyboard Practice'),
      severity: 'CRITICAL',
      ruleBroken: 'Rule #2: Continuous On-Screen Window & Focus Integrity',
      explanation: isQuiz 
        ? 'The student switched tabs, minimized the browser window, or opened a secondary window during the active English Assessment. Uninterrupted focus is required to prevent online lookup of questions, Google searches, or translation aids.'
        : 'The student minimized or navigated away from the active writing terminal. The security perimeter demands undivided attention during the timed practice session.',
      actionTaken: 'Focus loss strike recorded in audit telemetry. Emergency Red Lockdown broadcasted across supervisor terminals.'
    };
  }
  
  if (lower.includes('context menu') || lower.includes('right-click')) {
    return {
      category: 'PROHIBITED_SHORTCUT',
      categoryLabel: 'Context Menu Inspection',
      title: 'Prohibited Right-Click Context Menu Attempt',
      module: details?.module || 'Module 1: Keyboard Practice',
      severity: 'CRITICAL',
      ruleBroken: 'Rule #3: Inspection & DOM Modification Prevention',
      explanation: 'The student right-clicked to access the browser context menu inside the secured workspace. Context menus are locked to prevent inspect-element tampering, browser dev tools access, and right-click paste bypasses.',
      actionTaken: 'Context menu invocation blocked. Incident logged with immediate supervisor siren alert.'
    };
  }
  
  if (lower.includes('binary') || lower.includes('drag') || lower.includes('drop')) {
    return {
      category: 'DRAG_DROP_INJECTION',
      categoryLabel: 'Drag & Drop Bypass',
      title: 'External Drag & Drop Text/File Injection',
      module: details?.module || 'Module 1: Keyboard Practice',
      severity: 'CRITICAL',
      ruleBroken: 'Rule #4: Direct Input Stream Perimeter Defense',
      explanation: 'An attempt was made to drag and drop external text, documents, or files directly into the input canvas to bypass manual typing requirements.',
      actionTaken: 'Dropped contents neutralized. Emergency Red Lockdown triggered.'
    };
  }
  
  if (lower.includes('simulation') || lower.includes('manual') || lower.includes('test')) {
    return {
      category: 'ADMIN_SIMULATION',
      categoryLabel: 'Supervisor Security Drill',
      title: 'Admin Security Drill & Siren Test',
      module: details?.module || 'Admin Surveillance Deck',
      severity: 'TEST_DRILL',
      ruleBroken: 'N/A — Authorized Supervisor Operational Verification Drill',
      explanation: 'An authorized administrator triggered a synthetic Red Lockdown drill from the management console to test siren synthesizers, cross-tab BroadcastChannel synchronization, and disarm protocols.',
      actionTaken: 'Simulated breach broadcast to all active sessions; sirens and red lockdown UI verified operational.'
    };
  }

  return {
    category: 'SECURITY_ANOMALY',
    categoryLabel: 'Security Anomaly',
    title: 'Anti-Cheat Sentinel Perimeter Breach',
    module: details?.module || 'System Perimeter',
    severity: 'HIGH',
    ruleBroken: 'General Integrity & Surveillance Security Policy',
    explanation: reason || 'An unauthorized event breached the real-time anti-cheat surveillance perimeter.',
    actionTaken: 'Security alarm activated; strike logged and sent to supervisor audit queue.'
  };
};

// Realistic Tsunami / Civil Defense Warning Siren Synthesizer
// Simulates the classic 10:12 dual-port rotor horn wail with motor wind-up and continuous undulating pitch curves
const startSirenAudio = () => {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return () => {};
    const ctx = new AudioContextClass();

    const ensureResumed = () => {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    };
    ensureResumed();
    window.addEventListener('pointerdown', ensureResumed, { once: true });
    window.addEventListener('keydown', ensureResumed, { once: true });

    // Master Gain
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.20, ctx.currentTime);

    // Biquad Filter to mimic acoustic horn resonance and outdoor distance
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1500, ctx.currentTime);
    filter.Q.setValueAtTime(2.2, ctx.currentTime);

    masterGain.connect(filter);
    filter.connect(ctx.destination);

    // Dual-tone rotors (10:12 port ratio - standard mechanical tsunami & air raid siren)
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();

    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';

    const gain1 = ctx.createGain();
    const gain2 = ctx.createGain();
    gain1.gain.setValueAtTime(0.5, ctx.currentTime);
    gain2.gain.setValueAtTime(0.4, ctx.currentTime);

    osc1.connect(gain1);
    osc2.connect(gain2);
    gain1.connect(masterGain);
    gain2.connect(masterGain);

    // Initial wind-up from low rumble
    const now = ctx.currentTime;
    osc1.frequency.setValueAtTime(220, now);
    osc2.frequency.setValueAtTime(264, now);

    // Ramp up to initial peak over 2.4s
    osc1.frequency.exponentialRampToValueAtTime(620, now + 2.4);
    osc2.frequency.exponentialRampToValueAtTime(744, now + 2.4);

    osc1.start(now);
    osc2.start(now);

    let interval = null;

    // Continuous Undulating Tsunami Wail (3.6s cycle: 1.8s down, 1.8s up)
    const sweepSiren = () => {
      try {
        if (ctx.state === 'closed') return;
        const t = ctx.currentTime;

        // Downward sweep: pitch drops to ~420Hz (10-port) and ~504Hz (12-port)
        osc1.frequency.cancelScheduledValues(t);
        osc2.frequency.cancelScheduledValues(t);
        osc1.frequency.setValueAtTime(osc1.frequency.value || 620, t);
        osc2.frequency.setValueAtTime(osc2.frequency.value || 744, t);

        // Fall over 1.8s
        osc1.frequency.exponentialRampToValueAtTime(420, t + 1.8);
        osc2.frequency.exponentialRampToValueAtTime(504, t + 1.8);

        // Gain dips slightly as air rotor slows down
        masterGain.gain.cancelScheduledValues(t);
        masterGain.gain.setValueAtTime(masterGain.gain.value || 0.20, t);
        masterGain.gain.linearRampToValueAtTime(0.13, t + 1.8);

        // Rise over next 1.8s (back to ~680Hz / ~816Hz)
        osc1.frequency.exponentialRampToValueAtTime(680, t + 3.6);
        osc2.frequency.exponentialRampToValueAtTime(816, t + 3.6);
        masterGain.gain.linearRampToValueAtTime(0.20, t + 3.6);
      } catch (e) {}
    };

    // Start undulating cycle after initial wind-up
    const initialTimer = setTimeout(() => {
      sweepSiren();
      interval = setInterval(sweepSiren, 3600);
    }, 2400);

    return () => {
      window.removeEventListener('pointerdown', ensureResumed);
      window.removeEventListener('keydown', ensureResumed);
      clearTimeout(initialTimer);
      if (interval) clearInterval(interval);
      try {
        const stopTime = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(stopTime);
        masterGain.gain.setValueAtTime(masterGain.gain.value, stopTime);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, stopTime + 0.6);
        osc1.frequency.exponentialRampToValueAtTime(140, stopTime + 0.6);
        osc2.frequency.exponentialRampToValueAtTime(168, stopTime + 0.6);
        setTimeout(() => {
          try {
            osc1.stop();
            osc2.stop();
            ctx.close();
          } catch (e) {}
        }, 650);
      } catch (e) {
        try { ctx.close(); } catch (err) {}
      }
    };
  } catch (e) {
    return () => {};
  }
};

export const ForensicProvider = ({ children, account, candidateId, signOut }) => {
  const scope='assessment:'+account.id+':'+candidateId+':';
  const [syncError,setSyncError]=useState('');
  const [candidateStorage]=useState(()=>{
    // Keep assessment contents in this session. Separate candidate settings on shared devices.
    const memory=new Map();
    const transient=key=>key.startsWith('forensic_')&&!key.includes('theme');
    return {
      getItem(key){
        if(transient(key))return memory.get(key)??null;
        try{return window.localStorage.getItem(scope+key)}catch{return null}
      },
      setItem(key,value){
        if(transient(key)){memory.set(key,String(value));return}
        try{window.localStorage.setItem(scope+key,String(value))}catch{}
      },
      removeItem(key){
        memory.delete(key);
        try{window.localStorage.removeItem(scope+key)}catch{}
      }
    };
  });
  async function syncRequest(url,options={}){
    try{
      const response=await fetch(url,{...options,headers:{...options.headers,'X-Candidate-Id':candidateId,'X-Account-Id':account.id}});
      if(!response.ok){
        const body=await response.clone().json().catch(()=>({}));
        setSyncError(body.message||'Assessment sync failed. Refresh the page to check your account.');
        if(options.method==='POST')fetchServerSyncState(true);
        throw new Error(body.message || 'Assessment update failed');
      }
      if(options.method==='POST')setSyncError('');
      return response;
    }catch(error){
      setSyncError(previous=>previous||'Connection lost. Check your submission and retry.');
      throw error;
    }
  }
  const [settingsReady,setSettingsReady]=useState(false);
  const [zone,setZone]=useState();
  const [completedDays,setCompletedDays]=useState([]);
  const [drillProgress,setDrillProgress]=useState({});
  const [module4Override,setModule4Override]=useState(true);
  const [wordTarget,setWordTarget]=useState(300);
  const updates=useRef(Promise.resolve());
  function sendUpdate(path,body,method='POST') {
    const send=async()=>{
      await syncRequest('/api/sync/'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      await fetchServerSyncState(true);
      return true;
    };
    updates.current=updates.current.then(send).catch(()=>false);
    return updates.current;
  }
  const saveSettings=patch=>sendUpdate('settings',patch);
  const saveDrill=patch=>sendUpdate('drills',patch);
  const isAdminAuthenticated=account.role==='admin';
  const [role,setRole]=useState(isAdminAuthenticated?'admin':'subject');

  const [tasks, setTasks] = useState(() => {
    const isCleaned = candidateStorage.getItem('forensic_clean_empty_state_v4');
    if (!isCleaned) {
      candidateStorage.removeItem('forensic_tasks_state');
      candidateStorage.removeItem('forensic_notifications_state');
      candidateStorage.removeItem('forensic_strikes_count');
      candidateStorage.removeItem('forensic_red_lockdown');
      candidateStorage.removeItem('forensic_active_breach');
      candidateStorage.setItem('forensic_clean_empty_state_v4', 'true');
      return INITIAL_TASKS;
    }
    try {
      const saved = candidateStorage.getItem('forensic_tasks_state');
      if (!saved) return INITIAL_TASKS;
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length >= 3 && parsed[0]?.id) {
        if (!parsed.some(t => t.id === 'mod-4-techhardware')) {
          const mod4 = INITIAL_TASKS.find(t => t.id === 'mod-4-techhardware');
          return [...parsed, mod4];
        }
        return parsed;
      }
      return INITIAL_TASKS;
    } catch (e) {
      return INITIAL_TASKS;
    }
  });

  const [notifications, setNotifications] = useState(() => {
    try {
      const isCleaned = candidateStorage.getItem('forensic_clean_empty_state_v4');
      if (!isCleaned) {
        return INITIAL_NOTIFICATIONS;
      }
      const saved = candidateStorage.getItem('forensic_notifications_state');
      if (!saved) return INITIAL_NOTIFICATIONS;
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : INITIAL_NOTIFICATIONS;
    } catch (e) {
      return INITIAL_NOTIFICATIONS;
    }
  });

  const [activePopupNotification, setActivePopupNotification] = useState(null);
  const [adminActiveTab, setAdminActiveTab] = useState('finished');
  const [selectedTaskId, setSelectedTaskId] = useState('mod-1-keyboard');
  const [strikes, setStrikes] = useState(() => {
    const saved = candidateStorage.getItem('forensic_strikes_count');
    return saved ? parseInt(saved, 10) : 0;
  });

  // DAILY SUBMISSION ARCHIVE STATE
  const [archive, setArchive] = useState(() => {
    try {
      const saved = candidateStorage.getItem('forensic_archive_state');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  // -------------------------------------------------------------
  // DAILY CADENCE: 1 DAY = 3 MODULES -> UNLOCKS TOMORROW
  // -------------------------------------------------------------
  const getTodayDateKey = () => new Date().toISOString().split('T')[0];

  const [lastCompletedDateKey, setLastCompletedDateKey] = useState(() => {
    return candidateStorage.getItem('forensic_last_completed_date') || null;
  });

  const isAllTasksCompleted = tasks.length > 0 && tasks.every(t => t.status === 'SUBMITTED' || t.status === 'VERIFIED');

  // Only the server opens a new day after supervisor approval.
  const unlockNewDayTasks=()=>fetchServerSyncState(true);

  // When all 3 tasks become completed, record today as completed
  useEffect(() => {
    if (isAllTasksCompleted) {
      const today = getTodayDateKey();
      setLastCompletedDateKey(today);
      candidateStorage.setItem('forensic_last_completed_date', today);
    }
  }, [isAllTasksCompleted]);

  // KEYBOARD PRACTICE SET TARGET TIME (MINUTES)
  const [keyboardTargetMinutes, setKeyboardTargetMinutes] = useState(() => {
    const saved = candidateStorage.getItem('forensic_target_keyboard_mins');
    return saved ? parseInt(saved, 10) : 10;
  });

  const updateKeyboardTargetMinutes = (mins) => {
    const parsed = Math.max(1, parseInt(mins, 10) || 10);
    saveSettings({keyboardTargetMinutes:parsed});
    setKeyboardTargetMinutes(parsed);
    candidateStorage.setItem('forensic_target_keyboard_mins', parsed.toString());
    if (broadcastChannelRef.current) {
      broadcastChannelRef.current.postMessage({
        type: 'TARGET_TIME_UPDATED',
        targetMinutes: parsed
      });
    }
  };

  // MODULE 2: ENGLISH ASSESSMENT QUESTION LIMIT
  const [module2QuestionLimit, setModule2QuestionLimit] = useState(() => {
    const saved = candidateStorage.getItem('forensic_module2_question_limit');
    return saved ? parseInt(saved, 10) : 50;
  });

  const updateModule2QuestionLimit = async (limit) => {
    const parsed = Math.max(3, Math.min(100, parseInt(limit, 10) || 50));
    setModule2QuestionLimit(parsed);
    candidateStorage.setItem('forensic_module2_question_limit', parsed.toString());

    // 1. Broadcast locally across browser tabs
    if (broadcastChannelRef.current) {
      try {
        broadcastChannelRef.current.postMessage({
          type: 'MODULE2_LIMIT_UPDATED',
          module2QuestionLimit: parsed
        });
      } catch (e) {}
    }

    return saveSettings({module2QuestionLimit:parsed});
  };

  // MODULE 2: SUPERVISOR DAY PROGRESS CONTROLLER
  const [module2UnlockedDay, setModule2UnlockedDay] = useState(() => {
    const saved = candidateStorage.getItem('module2_unlocked_day');
    return saved ? Math.max(1, parseInt(saved, 10)) : 1;
  });

  const resetModule2ToDay1 = () => {
    saveSettings({module2UnlockedDay:1,resetDays:true});
    setModule2UnlockedDay(1);
    candidateStorage.setItem('module2_unlocked_day', '1');
    candidateStorage.setItem('module2_completed_days', '[]');
    if (broadcastChannelRef.current) {
      try {
        broadcastChannelRef.current.postMessage({
          type: 'MODULE2_DAY_UPDATED',
          unlockedDay: 1,
          completedDays: []
        });
      } catch (e) {}
    }
  };

  const updateModule2UnlockedDay = (day) => {
    const parsed = Math.max(1, Math.min(30, parseInt(day, 10) || 1));
    saveSettings({module2UnlockedDay:parsed});
    setModule2UnlockedDay(parsed);
    candidateStorage.setItem('module2_unlocked_day', parsed.toString());
    if (broadcastChannelRef.current) {
      try {
        broadcastChannelRef.current.postMessage({
          type: 'MODULE2_DAY_UPDATED',
          unlockedDay: parsed
        });
      } catch (e) {}
    }
  };

  // Time-window locks disabled across the project — assessments stay open 24/7.
  const [module2WindowEnabled, setModule2WindowEnabled] = useState(false);
  const [module2WindowStartHour, setModule2WindowStartHour] = useState(() => {
    const saved = candidateStorage.getItem('module2_window_start_hour');
    return saved ? parseInt(saved, 10) : 19; // 7 PM (19:00)
  });
  const [module2WindowEndHour, setModule2WindowEndHour] = useState(() => {
    const saved = candidateStorage.getItem('module2_window_end_hour');
    return saved ? parseInt(saved, 10) : 22; // 10 PM (22:00)
  });
  const [module2AdminBypass, setModule2AdminBypass] = useState(() => {
    return candidateStorage.getItem('module2_admin_bypass') === 'true'; // default false
  });

  const updateModule2WindowEnabled = (enabled) => {
    saveSettings({module2WindowEnabled:enabled});
    setModule2WindowEnabled(enabled);
    candidateStorage.setItem('module2_window_enabled', enabled ? 'true' : 'false');
    if (broadcastChannelRef.current) {
      try {
        broadcastChannelRef.current.postMessage({
          type: 'MODULE2_WINDOW_CONFIG',
          enabled,
          startHour: module2WindowStartHour,
          endHour: module2WindowEndHour,
          bypass: module2AdminBypass
        });
      } catch (e) {}
    }
  };

  const updateModule2AdminBypass = (bypass) => {
    saveSettings({module2AdminBypass:bypass});
    setModule2AdminBypass(bypass);
    candidateStorage.setItem('module2_admin_bypass', bypass ? 'true' : 'false');
    if (broadcastChannelRef.current) {
      try {
        broadcastChannelRef.current.postMessage({
          type: 'MODULE2_WINDOW_CONFIG',
          enabled: module2WindowEnabled,
          startHour: module2WindowStartHour,
          endHour: module2WindowEndHour,
          bypass
        });
      } catch (e) {}
    }
  };

  const updateModule2WindowHours = (startHour, endHour) => {
    const s = Math.max(0, Math.min(23, Number(startHour)));
    const e = Math.max(0, Math.min(23, Number(endHour)));
    saveSettings({module2WindowStartHour:s,module2WindowEndHour:e});
    setModule2WindowStartHour(s);
    setModule2WindowEndHour(e);
    candidateStorage.setItem('module2_window_start_hour', s.toString());
    candidateStorage.setItem('module2_window_end_hour', e.toString());
    if (broadcastChannelRef.current) {
      try {
        broadcastChannelRef.current.postMessage({
          type: 'MODULE2_WINDOW_CONFIG',
          enabled: module2WindowEnabled,
          startHour: s,
          endHour: e,
          bypass: module2AdminBypass
        });
      } catch (e) {}
    }
  };

  const getModule2TimeStatus = (now = new Date()) => {
    const formatHour12 = (h24) => {
      const period = h24 >= 12 ? 'PM' : 'AM';
      const h = h24 % 12 === 0 ? 12 : h24 % 12;
      return `${h}:00 ${period}`;
    };

    const formatSecondsToHms = (sec) => {
      if (sec <= 0) return '00:00:00';
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = sec % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    const formattedWindow = `${formatHour12(module2WindowStartHour)} – ${formatHour12(module2WindowEndHour)}`;

    return {
      isActive: true,
      isBypassed: true,
      isEnabled: false,
      startHour: module2WindowStartHour,
      endHour: module2WindowEndHour,
      formattedWindow: 'Open 24/7',
      statusLabel: 'ACTIVE',
      countdownText: 'Open 24/7',
      secondsUntilOpen: 0,
      secondsUntilClose: 0,
      countdownOpen: '00:00:00',
      countdownClose: '00:00:00'
    };

    const [curHour,curMin,curSec] = new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(now).split(':').map(Number);

    const curSecondsOfDay = curHour * 3600 + curMin * 60 + curSec;

    const startSeconds = module2WindowStartHour * 3600;
    const endSeconds = module2WindowEndHour * 3600;

    const isActive = true;
    const secondsUntilOpen = 0;
    const secondsUntilClose = 0;
    return {
      isActive,
      isBypassed: false,
      isEnabled: true,
      startHour: module2WindowStartHour,
      endHour: module2WindowEndHour,
      formattedWindow,
      statusLabel: isActive ? 'ACTIVE' : curSecondsOfDay < startSeconds ? 'UPCOMING' : 'CLOSED',
      secondsUntilOpen,
      secondsUntilClose,
      countdownOpen: formatSecondsToHms(secondsUntilOpen),
      countdownClose: formatSecondsToHms(secondsUntilClose)
    };
  };

  // RED LOCKDOWN ALARM THEME STATE (Strict persistence - requires supervisor disarm)
  const [isRedLockdownActive, setIsRedLockdownActive] = useState(() => {
    return candidateStorage.getItem('forensic_red_lockdown') === 'true';
  });

  const [activeBreach, setActiveBreach] = useState(() => {
    try {
      const saved = candidateStorage.getItem('forensic_active_breach');
      return saved ? JSON.parse(saved) : null;
    } catch (err) {
      return null;
    }
  });

  // ALARM BREACH INCIDENT HISTORY
  const [alarmHistory, setAlarmHistory] = useState(() => {
    try {
      const saved = candidateStorage.getItem('forensic_alarm_history');
      return saved ? JSON.parse(saved) : [];
    } catch (err) {
      console.error('Error loading forensic_alarm_history:', err);
      return [];
    }
  });

  // POSITIVE REINFORCEMENT MOMENTUM ENGINE (Daily Streaks & Trust Score)
  const [currentStreak, setCurrentStreak] = useState(() => {
    const saved = candidateStorage.getItem('forensic_current_streak');
    return saved ? parseInt(saved, 10) : 0;
  });

  const [trustScore, setTrustScore] = useState(() => {
    const saved = candidateStorage.getItem('forensic_trust_score');
    return saved ? parseInt(saved, 10) : 100;
  });

  const [isSirenMuted, setIsSirenMuted] = useState(false);

  const broadcastChannelRef = useRef(null);
  const sirenCleanupRef = useRef(null);
  const lastSyncedVersionRef = useRef(0);

  // Sync streaks & trust score to local storage
  useEffect(() => {
    candidateStorage.setItem('forensic_current_streak', currentStreak.toString());
  }, [currentStreak]);

  useEffect(() => {
    candidateStorage.setItem('forensic_trust_score', trustScore.toString());
  }, [trustScore]);

  // Sync to local storage
  useEffect(() => {
    candidateStorage.setItem('forensic_role', role);
  }, [role]);

  useEffect(() => {
    candidateStorage.setItem('forensic_tasks_state', JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    candidateStorage.setItem('forensic_notifications_state', JSON.stringify(notifications));
  }, [notifications]);

  useEffect(() => {
    candidateStorage.setItem('forensic_strikes_count', strikes.toString());
  }, [strikes]);

  useEffect(() => {
    candidateStorage.setItem('forensic_archive_state', JSON.stringify(archive));
  }, [archive]);

  // Sync Red Lockdown flag to document.body
  useEffect(() => {
    if (isRedLockdownActive) {
      document.body.classList.add('lockdown-active');
    } else {
      document.body.classList.remove('lockdown-active');
    }
  }, [isRedLockdownActive]);

  // Manage Siren Sound when Red Lockdown is active
  useEffect(() => {
    if (isRedLockdownActive && !isSirenMuted) {
      sirenCleanupRef.current = startSirenAudio();
    } else {
      if (sirenCleanupRef.current) {
        sirenCleanupRef.current();
        sirenCleanupRef.current = null;
      }
    }

    return () => {
      if (sirenCleanupRef.current) {
        sirenCleanupRef.current();
        sirenCleanupRef.current = null;
      }
    };
  }, [isRedLockdownActive, isSirenMuted]);

  // Set up BroadcastChannel for real-time multi-tab synchronization
  useEffect(() => {
    try {
      broadcastChannelRef.current = new BroadcastChannel(scope+'sync');
      broadcastChannelRef.current.onmessage = (event) => {
        const data = event.data;
        if (data?.type === 'TASK_SUBMITTED') {
          if (data.updatedTasks) {
            setTasks(data.updatedTasks);
          }
          if (data.notification) {
            setNotifications(prev => [data.notification, ...prev]);
          }
        } else if (data?.type === 'TASK_VERDICT_UPDATED') {
          if (data.updatedTasks) {
            setTasks(data.updatedTasks);
          }
        } else if (data?.type === 'SECURITY_LOCKDOWN_TRIGGERED') {
          setIsRedLockdownActive(true);
          setActiveBreach(data.breach);
          setStrikes(s => s + 1);
          if (data.breach) {
            setAlarmHistory(prev => {
              if (prev.some(x => x.id === data.breach.id)) return prev;
              const updated = [data.breach, ...prev].slice(0, 50);
              try {
                candidateStorage.setItem('forensic_alarm_history', JSON.stringify(updated));
              } catch (e) {}
              return updated;
            });
          }
          if (data.notification) {
            setNotifications(prev => [data.notification, ...prev]);
          }
        } else if (data?.type === 'SECURITY_LOCKDOWN_DISARMED') {
          setIsRedLockdownActive(false);
          setActiveBreach(null);
          const disarmedTime = data.disarmedAt || new Date().toISOString();
          setAlarmHistory(prev => {
            const updated = prev.map(item => {
              if (item.status === 'ACTIVE') {
                const durationSeconds = Math.max(1, Math.round((new Date(disarmedTime).getTime() - new Date(item.timestamp).getTime()) / 1000));
                return {
                  ...item,
                  status: 'DISARMED',
                  disarmedAt: disarmedTime,
                  activeDurationSec: durationSeconds
                };
              }
              return item;
            });
            try {
              candidateStorage.setItem('forensic_alarm_history', JSON.stringify(updated));
            } catch (e) {}
            return updated;
          });
        } else if (data?.type === 'ALARM_HISTORY_CLEARED') {
          setAlarmHistory([]);
          try {
            candidateStorage.removeItem('forensic_alarm_history');
          } catch (e) {}
        } else if (data?.type === 'TARGET_TIME_UPDATED') {
          if (data.targetMinutes) {
            setKeyboardTargetMinutes(data.targetMinutes);
          }
        } else if (data?.type === 'MODULE2_LIMIT_UPDATED') {
          if (data.module2QuestionLimit) {
            setModule2QuestionLimit(data.module2QuestionLimit);
            try {
              candidateStorage.setItem('forensic_module2_question_limit', data.module2QuestionLimit.toString());
            } catch (e) {}
          }
        } else if (data?.type === 'STREAK_UPDATED') {
          if (typeof data.currentStreak === 'number') {
            setCurrentStreak(data.currentStreak);
          }
          if (typeof data.trustScore === 'number') {
            setTrustScore(data.trustScore);
          }
        } else if (data?.type === 'STRIKES_RESET') {
          setStrikes(0);
          setTasks(prev => prev.map(t => ({ ...t, strikesCount: 0 })));
        } else if (data?.type === 'TASK_CLEARED') {
          if (data.updatedTasks) {
            setTasks(data.updatedTasks);
          }
        } else if (data?.type === 'ARCHIVE_UPDATED') {
          if (data.archive) {
            setArchive(data.archive);
          }
        } else if (data?.type === 'MODULE2_DAY_UPDATED') {
          if (typeof data.unlockedDay === 'number') {
            setModule2UnlockedDay(data.unlockedDay);
          }
        } else if (data?.type === 'MODULE2_WINDOW_CONFIG') {
          if (typeof data.enabled === 'boolean') setModule2WindowEnabled(data.enabled);
          if (typeof data.startHour === 'number') setModule2WindowStartHour(data.startHour);
          if (typeof data.endHour === 'number') setModule2WindowEndHour(data.endHour);
          if (typeof data.bypass === 'boolean') setModule2AdminBypass(data.bypass);
        } else if (data?.type === 'NEW_DAY_UNLOCKED') {
          if (data.tasks) {
            setTasks(data.tasks);
          }
          setLastCompletedDateKey(null);
        }
      };
    } catch (e) {
      console.warn('BroadcastChannel not supported:', e);
    }

    const handleStorageChange = (event) => {
      if(!event.key?.startsWith(scope))return;
      const e={key:event.key.slice(scope.length),newValue:event.newValue};
      if (e.key === 'module2_unlocked_day') {
        const val = e.newValue ? parseInt(e.newValue, 10) : 1;
        setModule2UnlockedDay(val);
      }
      if (e.key === 'module2_window_enabled') {
        setModule2WindowEnabled(e.newValue !== 'false');
      }
      if (e.key === 'module2_window_start_hour') {
        setModule2WindowStartHour(e.newValue ? parseInt(e.newValue, 10) : 19);
      }
      if (e.key === 'module2_window_end_hour') {
        setModule2WindowEndHour(e.newValue ? parseInt(e.newValue, 10) : 22);
      }
      if (e.key === 'module2_admin_bypass') {
        setModule2AdminBypass(e.newValue === 'true');
      }
      if (e.key === 'forensic_red_lockdown') {
        setIsRedLockdownActive(e.newValue === 'true');
      }
      if (e.key === 'forensic_active_breach') {
        try {
          setActiveBreach(e.newValue ? JSON.parse(e.newValue) : null);
        } catch (err) {}
      }
      if (e.key === 'forensic_alarm_history') {
        try {
          setAlarmHistory(e.newValue ? JSON.parse(e.newValue) : []);
        } catch (err) {}
      }
      if (e.key === 'forensic_strikes_count') {
        const val = e.newValue ? parseInt(e.newValue, 10) : 0;
        setStrikes(val);
      }
      if (e.key === 'forensic_archive_state') {
        try {
          setArchive(e.newValue ? JSON.parse(e.newValue) : []);
        } catch (err) {}
      }
      if (e.key === 'forensic_module2_question_limit') {
        const val = e.newValue ? parseInt(e.newValue, 10) : 50;
        setModule2QuestionLimit(val);
      }
      if (e.key === 'forensic_current_streak') {
        const val = e.newValue ? parseInt(e.newValue, 10) : 0;
        setCurrentStreak(val);
      }
      if (e.key === 'forensic_trust_score') {
        const val = e.newValue ? parseInt(e.newValue, 10) : 100;
        setTrustScore(val);
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.close();
      }
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // REAL-TIME MULTI-DEVICE NETWORK SYNCHRONIZATION ENGINE
  // Connects Candidate (Laptop 2) and Admin / CCTV Supervisor (Laptop 1) via Backend API
  const fetchServerSyncState = async (force = false) => {
    try {
      const res = await syncRequest('/api/sync/state');
      if (!res.ok) return;
      const json = await res.json();
      if (!json?.success || !json?.data) return;

      const serverData = json.data;
      if (json.version < lastSyncedVersionRef.current) return;
      if (force || json.version > lastSyncedVersionRef.current) {
        setSettingsReady(true);
        setModule2WindowEnabled(serverData.module2WindowEnabled);
        setModule2WindowStartHour(serverData.module2WindowStartHour);
        setModule2WindowEndHour(serverData.module2WindowEndHour);
        setModule2AdminBypass(serverData.module2AdminBypass);
        setModule2UnlockedDay(serverData.module2UnlockedDay);
        setKeyboardTargetMinutes(serverData.keyboardTargetMinutes);
        setWordTarget(serverData.module1WordTarget);
        setZone(serverData.timeZone);
        setArchive(serverData.archive || []);
        setCompletedDays(serverData.completedDays || []);
        setModule4Override(serverData.module4Override);
        setDrillProgress(serverData.drillProgress || {});
        candidateStorage.setItem('module2_completed_days',JSON.stringify(serverData.completedDays||[]));
        candidateStorage.setItem('module1_word_target',String(serverData.module1WordTarget));
        lastSyncedVersionRef.current = json.version;

        if (Array.isArray(serverData.tasks) && serverData.tasks.length > 0) {
          setTasks(prevTasks => {
            const serverTaskMap = new Map(serverData.tasks.map(t => [t.id, t]));
            const merged = (prevTasks || []).map(localTask => {
              const serverTask = serverTaskMap.get(localTask.id);
              if (!serverTask) return localTask;
              return serverTask;
            });
            serverData.tasks.forEach(st => {
              if (!merged.some(m => m.id === st.id)) {
                merged.push(st);
              }
            });
            try {
              candidateStorage.setItem('forensic_tasks_state', JSON.stringify(merged));
            } catch (e) {}
            return merged;
          });
        }

        if (Array.isArray(serverData.notifications)) {
          setNotifications(prev => {
            const existingIds = new Set(prev.map(n => n.id));
            const brandNew = serverData.notifications.filter(n => !existingIds.has(n.id));
            try {
              candidateStorage.setItem('forensic_notifications_state', JSON.stringify(serverData.notifications));
            } catch (e) {}
            return serverData.notifications;
          });
        }

        if (typeof serverData.strikes === 'number') {
          setStrikes(serverData.strikes);
          try {
            candidateStorage.setItem('forensic_strikes_count', serverData.strikes.toString());
          } catch (e) {}
        }

        if (typeof serverData.module2QuestionLimit === 'number' && serverData.module2QuestionLimit > 0) {
          setModule2QuestionLimit(serverData.module2QuestionLimit);
          try {
            candidateStorage.setItem('forensic_module2_question_limit', serverData.module2QuestionLimit.toString());
          } catch (e) {}
        }

        if (typeof serverData.currentStreak === 'number') {
          setCurrentStreak(serverData.currentStreak);
          try {
            candidateStorage.setItem('forensic_current_streak', serverData.currentStreak.toString());
          } catch (e) {}
        }

        if (typeof serverData.trustScore === 'number') {
          setTrustScore(serverData.trustScore);
          try {
            candidateStorage.setItem('forensic_trust_score', serverData.trustScore.toString());
          } catch (e) {}
        }

        if (serverData.isRedLockdown !== undefined) {
          setIsRedLockdownActive(serverData.isRedLockdown);
          setActiveBreach(serverData.activeBreach || null);
          if (serverData.isRedLockdown) {
            candidateStorage.setItem('forensic_red_lockdown', 'true');
            if (serverData.activeBreach) {
              candidateStorage.setItem('forensic_active_breach', JSON.stringify(serverData.activeBreach));
            }
          } else {
            candidateStorage.removeItem('forensic_red_lockdown');
            candidateStorage.removeItem('forensic_active_breach');
          }
        }
      }
    } catch (err) {
      // Network error / offline mode
    }
  };

  // Explicit sync method to guarantee all submitted work reaches the server
  const syncAllTasksToServer = async () => {
    try {
      let count = 0;
      const tasksToSync = tasks.filter(t => t.status === 'SUBMITTED' && ![2,3].includes(t.moduleId) && !t.submittedBy);
      for (const t of tasksToSync) {
        const notif = {
          id: `notif-sync-${t.id}-${Date.now()}`,
          taskId: t.id,
          taskTitle: t.title,
          moduleName: t.id === 'mod-1-keyboard' ? 'Module 1' : t.id === 'mod-2-duolingo' ? 'Module 2' : t.id === 'mod-4-techhardware' ? 'Module 4' : 'Module 3',
          type: t.type,
          message: `Subject submitted ${t.title}. Artifact ready for audit.`,
          timestamp: t.submittedAt || new Date().toISOString(),
          read: false,
          snippet: t.submissionText ? `Words: ${t.submissionText.trim().split(/\s+/).length}` : 'Task Submitted'
        };
        const res = await syncRequest('/api/sync/task-submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            taskId: t.id,
            taskData: t,
            notification: notif
          })
        });
        if (res.ok) {
          const resJson = await res.json();
          if (resJson?.version) lastSyncedVersionRef.current = resJson.version;
          count++;
        }
      }
      await fetchServerSyncState(true);
      return { success: true, count };
    } catch (err) {
      console.error('[syncAllTasksToServer] Error:', err);
      return { success: false, error: err.message };
    }
  };

  useEffect(() => {
    // A server reset must survive reloads. Explicit retries are available from the subject panel.
    fetchServerSyncState(true);

    const socket=io({path:'/api/events',transports:['websocket'],auth:{candidateId,accountId:account.id}});
    socket.on('connect',()=>fetchServerSyncState());
    socket.on('changed',kind=>{
      if(kind==='state')fetchServerSyncState();
      else window.dispatchEvent(new CustomEvent('workspace-change',{detail:kind}));
    });
    // Keep a periodic consistency check, with faster polling when WebSocket is unavailable.
    let ticks=0;
    const syncInterval = setInterval(async () => {
      try {
        if(socket.connected && ++ticks%20!==0)return;
        const vRes = await syncRequest('/api/sync/version');
        if (vRes.ok) {
          const vData = await vRes.json();
          if (vData?.version > lastSyncedVersionRef.current) {
            fetchServerSyncState();
          }
        }
      } catch (e) {}
    }, 1500);

    return () => {socket.disconnect();clearInterval(syncInterval);};
  }, []);

  const logoutAdmin = signOut;

  const switchRole = (newRole) => {
    if (newRole === 'admin' && !isAdminAuthenticated) {
      setRole('subject');
      return;
    }
    setRole(newRole);
  };

  // TRIGGER THE FULL RED THEME EMERGENCY LOCKDOWN
  const triggerRedLockdown = (reason, details = {}) => {
    const analysis = analyzeBreachReason(reason, details);
    const incidentId = `breach-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const nowIso = new Date().toISOString();

    const breach = {
      id: incidentId,
      reason: reason || 'Anti-cheat violation detected in Subject session!',
      timestamp: nowIso,
      status: 'ACTIVE',
      category: analysis.category,
      categoryLabel: analysis.categoryLabel,
      title: analysis.title,
      module: analysis.module,
      severity: analysis.severity,
      ruleBroken: analysis.ruleBroken,
      explanation: analysis.explanation,
      actionTaken: analysis.actionTaken,
      details
    };

    setIsRedLockdownActive(true);
    setActiveBreach(breach);
    setStrikes(s => s + 1);

    setAlarmHistory(prev => {
      const updated = [breach, ...prev.filter(b => b.id !== breach.id)].slice(0, 50);
      try {
        candidateStorage.setItem('forensic_alarm_history', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    candidateStorage.setItem('forensic_red_lockdown', 'true');
    candidateStorage.setItem('forensic_active_breach', JSON.stringify(breach));

    const notif = {
      id: `notif-${Date.now()}`,
      taskId: 'mod-1-keyboard',
      taskTitle: '🚨 CRITICAL SECURITY BREACH: ANTI-CHEAT ALARM',
      moduleName: 'Anti-Cheat Sentinel',
      type: 'breach',
      message: `${analysis.title}: ${breach.reason}`,
      timestamp: breach.timestamp,
      read: false,
      snippet: analysis.explanation
    };
    setNotifications(prev => [notif, ...prev]);

    if (broadcastChannelRef.current) {
      broadcastChannelRef.current.postMessage({
        type: 'SECURITY_LOCKDOWN_TRIGGERED',
        breach,
        notification: notif
      });
    }

    // MULTI-DEVICE NETWORK SYNC: Push breach & lockdown to backend
    syncRequest('/api/sync/breach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        breachData: breach,
        strikes: strikes + 1
      })
    }).then(r => r.json()).then(res => {
      if (res?.version) lastSyncedVersionRef.current = res.version;
    }).catch(() => {});
  };

  // MANUALLY / PHYSICALLY DISARM THE RED LOCKDOWN
  const disarmRedLockdown = () => {
    setIsRedLockdownActive(false);
    setActiveBreach(null);

    candidateStorage.removeItem('forensic_red_lockdown');
    candidateStorage.removeItem('forensic_active_breach');

    const disarmedTime = new Date().toISOString();

    setAlarmHistory(prev => {
      const updated = prev.map(item => {
        if (item.status === 'ACTIVE') {
          const durationSeconds = Math.max(1, Math.round((new Date(disarmedTime).getTime() - new Date(item.timestamp).getTime()) / 1000));
          return {
            ...item,
            status: 'DISARMED',
            disarmedAt: disarmedTime,
            activeDurationSec: durationSeconds
          };
        }
        return item;
      });
      try {
        candidateStorage.setItem('forensic_alarm_history', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    if (sirenCleanupRef.current) {
      sirenCleanupRef.current();
      sirenCleanupRef.current = null;
    }

    if (broadcastChannelRef.current) {
      broadcastChannelRef.current.postMessage({
        type: 'SECURITY_LOCKDOWN_DISARMED',
        disarmedAt: disarmedTime
      });
    }

    // MULTI-DEVICE NETWORK SYNC: Disarm alarm on backend
    syncRequest('/api/sync/disarm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }).then(r => r.json()).then(res => {
      if (res?.version) lastSyncedVersionRef.current = res.version;
    }).catch(() => {});
  };

  const clearAlarmHistory = () => {
    if(isAdminAuthenticated)sendUpdate('review',{action:'clearAlarms'});
    setAlarmHistory([]);
    try {
      candidateStorage.removeItem('forensic_alarm_history');
    } catch (e) {}
    if (broadcastChannelRef.current) {
      broadcastChannelRef.current.postMessage({
        type: 'ALARM_HISTORY_CLEARED'
      });
    }
  };

  const toggleSirenMute = () => {
    setIsSirenMuted(prev => !prev);
  };

  // Internal helper to record notification and broadcast
  const submitKeyboardPractice = (submissionText,telemetry) =>
    sendUpdate('task-submit',{taskId:'mod-1-keyboard',taskData:{submissionText,telemetry}});

  const submitWritingPractice = async (files,topic) => {
    const data = new FormData();
    files.forEach(file=>data.append('photos',file));
    data.append('topic',topic?.title || '');
    data.append('category',topic?.category || '');
    const response=await syncRequest('/api/sync/writing',{method:'POST',body:data});
    const result=await response.json();
    await fetchServerSyncState(true);
    return result.task;
  };

  const submitTechHardwarePractice = () =>
    sendUpdate('task-submit',{taskId:'mod-4-techhardware',taskData:{}});

  const clearTask = taskId => {
    if(!isAdminAuthenticated)return false;
    return sendUpdate('reset-task',{taskId});
  };
  const resetActiveTaskForTomorrow = clearTask;
  const deleteArchivedItem = id=>sendUpdate('archive/'+id,{},'DELETE');
  const clearArchive = ()=>sendUpdate('archive',{},'DELETE');
  const approveTask = (taskId,auditorNotes='')=>sendUpdate('task-verdict',{taskId,verdict:'APPROVED',auditorNotes});
  const rejectTask = (taskId,auditorNotes='')=>sendUpdate('task-verdict',{taskId,verdict:'REJECTED',auditorNotes});
  const markNotificationAsRead = (id) => {
    if(isAdminAuthenticated)sendUpdate('review',{action:'read',id});
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const markAllNotificationsAsRead = () => {
    if(isAdminAuthenticated)sendUpdate('review',{action:'read'});
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const clearNotifications = () => {
    if(isAdminAuthenticated)sendUpdate('review',{action:'clear'});
    setNotifications([]);
    candidateStorage.removeItem('forensic_notifications_state');
  };

  const dismissPopupNotification = () => {
    setActivePopupNotification(null);
  };

  const checkTaskFromNotification = (taskId) => {
    setSelectedTaskId(taskId);
    setAdminActiveTab('finished');
    setActivePopupNotification(null);
    setNotifications(prev => prev.map(n => n.taskId === taskId ? { ...n, read: true } : n));
  };

  const resetStrikes = () => {
    if(isAdminAuthenticated)sendUpdate('review',{action:'resetStrikes'});
    setStrikes(0);
    candidateStorage.setItem('forensic_strikes_count', '0');
    setTasks(prev => prev.map(t => ({ ...t, strikesCount: 0 })));
    if (broadcastChannelRef.current) {
      broadcastChannelRef.current.postMessage({
        type: 'STRIKES_RESET'
      });
    }
  };

  const resetAllData = () => {
    setTasks(INITIAL_TASKS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setStrikes(0);
    setIsRedLockdownActive(false);
    setActiveBreach(null);
    setAlarmHistory([]);
    candidateStorage.removeItem('forensic_tasks_state');
    candidateStorage.removeItem('forensic_notifications_state');
    candidateStorage.removeItem('forensic_red_lockdown');
    candidateStorage.removeItem('forensic_active_breach');
    candidateStorage.removeItem('forensic_strikes_count');
    candidateStorage.removeItem('forensic_alarm_history');

    // MULTI-DEVICE NETWORK SYNC: Reset all state on server
    syncRequest('/api/sync/reset-all', { method: 'POST' })
      .then(r => r.json())
      .then(res => {
        if (res?.version) lastSyncedVersionRef.current = res.version;
      })
      .catch(() => {});
  };

  const selectedTask = tasks.find(t => t.id === selectedTaskId) || tasks[0];

  return (
    <ForensicContext.Provider value={{
      candidateStorage,
      role,
      switchRole,
      isAdminAuthenticated,
      account,
      logoutAdmin,
      tasks,
      selectedTaskId,
      setSelectedTaskId,
      selectedTask,
      adminActiveTab,
      setAdminActiveTab,
      notifications,
      activePopupNotification,
      dismissPopupNotification,
      checkTaskFromNotification,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      clearNotifications,
      submitKeyboardPractice,
      flagTask:rejectTask,
      submitWritingPractice,
      submitTechHardwarePractice,
      clearTask,
      approveTask,
      rejectTask,
      strikes,
      resetStrikes,
      isRedLockdownActive,
      activeBreach,
      alarmHistory,
      clearAlarmHistory,
      triggerRedLockdown,
      disarmRedLockdown,
      isSirenMuted,
      toggleSirenMute,
      keyboardTargetMinutes,
      updateKeyboardTargetMinutes,
      module2QuestionLimit,
      updateModule2QuestionLimit,
      module2UnlockedDay,
      resetModule2ToDay1,
      updateModule2UnlockedDay,
      module2WindowEnabled,
      module2WindowStartHour,
      module2WindowEndHour,
      module2AdminBypass,
      updateModule2WindowEnabled,
      updateModule2AdminBypass,
      updateModule2WindowHours,
      getModule2TimeStatus,
      archive,
      candidateId, syncRequest, saveSettings, wordTarget, settingsReady, completedDays, zone, saveDrill, drillProgress, module4Override,
      deleteArchivedItem,
      clearArchive,
      resetActiveTaskForTomorrow,
      resetAllData,
      isAllTasksCompleted,
      lastCompletedDateKey,
      unlockNewDayTasks,
      getTodayDateKey,
      currentStreak,
      trustScore,
      syncAllTasksToServer,
      fetchServerSyncState
    }}>
      {syncError&&<div role="alert" className="fixed z-[150] top-2 left-2 right-2 p-3 rounded bg-amber-100 text-amber-950">
        {syncError} <button className="underline" onClick={()=>setSyncError('')}>Dismiss</button>
      </div>}
      {children}
    </ForensicContext.Provider>
  );
};

export const useForensics = () => {
  const context = useContext(ForensicContext);
  if (!context) {
    throw new Error('useForensics must be used within a ForensicProvider');
  }
  return context;
};

export { INITIAL_TASKS };
