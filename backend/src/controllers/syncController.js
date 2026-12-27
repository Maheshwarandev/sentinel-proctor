import {notifyChange} from '../services/liveUpdates.js';
// Real-time Cross-Device State Synchronization Hub
// Allows Candidate (Laptop 2) and Admin/Supervisor (Laptop 1) to share instant live state

const INITIAL_SYNC_TASKS = [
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
    type: 'english_quiz',
    title: 'Module 2: English assessment',
    subtitle: 'English fluency, grammar and coding',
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

import { defaults, settingsFor, changeSettings } from '../services/assessmentSettings.js';
import { randomUUID } from 'node:crypto';
import { User } from '../models/User.js';

// Sync records use the authenticated candidate's id. Supervisors must select a candidate explicitly.
const assessments = () => User.db.collection('candidate_assessments');
const candidateRoles = ['brother','worker','candidate'];
export async function listCandidates(req,res){
  try{
    const users=await User.find({role:{$in:candidateRoles}}).select('name email').sort({name:1}).lean();
    res.set('Cache-Control','no-store').json({users});
  }catch{res.status(503).json({message:'Could not load candidates.'})}
}

export async function openAssessment(req,res,next){
  res.set('Cache-Control','no-store');
  if(req.get('X-Account-Id')&&req.get('X-Account-Id')!==req.user.id)return res.sendStatus(403);
  const admin=req.user.role==='admin';
  const requested=req.get('X-Candidate-Id');
  if(!admin && requested && requested!==req.user.id)return res.sendStatus(403);
  const id=admin?requested:req.user.id;
  if(!id||!/^[a-f0-9]{24}$/.test(id))return res.status(400).json({message:'Choose a candidate.'});
  try{
    if(admin && !await User.exists({_id:id,role:{$in:candidateRoles}}))return res.sendStatus(404);
    req.candidateId=id;
    const options=req.path==='/version'?{projection:{version:1,dayCompletedAt:1}}:{};
    const doc=await assessments().findOne({_id:id},options);
    req.sync=doc||freshState();
    req.previousVersion=doc?.version;
    if(doc?.dayCompletedAt && !isSameCalendarDay(doc.dayCompletedAt,new Date())) {
      const record=req.path==='/version'?await readAssessment(id):doc;
      if(record?.dayCompletedAt && !isSameCalendarDay(record.dayCompletedAt,new Date()) &&
        record.tasks.every(t=>t.status==='VERIFIED')){
        req.sync={...record,tasks:freshState().tasks,notifications:[],strikes:0,dayCompletedAt:null};
        req.previousVersion=record.version;
        try {await saveAssessment(req);}
        catch(error){
          if(error.status!==409)throw error;
          req.sync=await readAssessment(id);
        }
        req.previousVersion=req.sync.version;
      }else if(record){req.sync=record;req.previousVersion=record.version;}
    }
    return next();
  }catch{return res.status(503).json({message:'Assessment unavailable.'})}
}

export async function saveAssessment(req){
  const state=req.sync;
  state.version=Math.max(Date.now(),(req.previousVersion||0)+1);
  const key={_id:req.candidateId};
  const conflict=()=>Object.assign(new Error('Assessment changed. Refresh and retry.'),{status:409});
  if(Buffer.byteLength(JSON.stringify(state))>15*1024*1024)
    throw Object.assign(new Error('Reduce the size of uploaded images.'),{status:413});
  try{
    if(req.previousVersion===undefined)await assessments().insertOne({...state,...key});
    else{
      const result=await assessments().replaceOne({...key,version:req.previousVersion},state);
      if(!result.matchedCount)throw conflict();
    }
    notifyChange(req.candidateId);
  }catch(err){if(err.code===11000)throw conflict();throw err}
}

export async function readAssessment(id){
  return assessments().findOne({_id:String(id)});
}

const isSameCalendarDay = (d1, d2) => {
  if (!d1 || !d2) return false;
  const a = new Date(d1);
  const b = new Date(d2);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
};

const isYesterdayCalendarDay = (d, relativeTo = new Date()) => {
  if (!d) return false;
  const a = new Date(d);
  const yesterday = new Date(relativeTo);
  yesterday.setDate(yesterday.getDate() - 1);
  return isSameCalendarDay(a, yesterday);
};

function freshState(){return {
  version: 1,
  tasks: JSON.parse(JSON.stringify(INITIAL_SYNC_TASKS)),
  notifications: [],
  strikes: 0,
  isRedLockdown: false,
  activeBreach: null,
  alarmHistory: [],
  currentStreak: 0,
  trustScore: 100,
  lastCompletedDate: null,
  ...defaults(), archive: [], completedDays: []
}}

export const getSyncState = (req,res) => {
  return res.status(200).json({
    success: true,
    version: req.sync.version,
    data: {
      ...req.sync,
      currentStreak: req.sync.currentStreak || 0,
      trustScore: req.sync.trustScore ?? 100,
      lastCompletedDate: req.sync.lastCompletedDate || null,
      ...settingsFor(req.sync),
      serverTime: Date.now(),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
    }
  });
};

// GET /api/sync/version -> fast polling endpoint for change detection
export const getSyncVersion = (req, res) => {
  return res.status(200).json({
    success: true,
    version: req.sync.version
  });
};

// POST /api/sync/task-submit -> Candidate submits any of the 3 modules
export const submitTaskSync = async (req, res) => {
  try {
    const { taskId, taskData } = req.body;
    if (!taskId) {
      return res.status(400).json({ success: false, message: 'taskId is required' });
    }

    const task = req.sync.tasks.find(t=>t.id===taskId);
    if(!task || !taskData || typeof taskData!=='object') return res.status(400).json({message:'Invalid task'});
    if(task.status==='VERIFIED')return res.status(409).json({message:'Assessment already approved'});
    if ([2,3].includes(task.moduleId)) return res.status(400).json({message:'Use the assessment or file submission form.'});
    if (task.status === 'SUBMITTED' && taskData.submittedAt === task.submittedAt) {
      return res.json({success:true,version:req.sync.version,tasks:req.sync.tasks});
    }
    if(task.status==='SUBMITTED')return res.status(409).json({message:'Awaiting supervisor review.'});
    if(task.moduleId===1) {
      const text=taskData.submissionText;
      const words=typeof text==='string' && text.trim()?text.trim().split(/\s+/).length:0;
      const minimum=settingsFor(req.sync).module1WordTarget;
      if(words<minimum)return res.status(400).json({message:'Type at least '+minimum+' words.'});
      const telemetry={};
      for(const key of ['wpm','tabSwitches','blurEvents','pasteAttempts','humanCadenceScore','durationSec','totalKeystrokes','backspaceCount']){
        const value=taskData.telemetry?.[key];
        if(Number.isFinite(value) && value>=0)telemetry[key]=value;
      }
      await commitAssessment(req,1,{submissionText:text,telemetry,words},words+' words');
    }else if(task.moduleId===4) {
      const days=[1,2,3,4,5].map(id=>Math.min(6,(req.sync.drillProgress?.['mod4_t'+id+'Day']||1)-1));
      const completed=days.reduce((n,day)=>n+day,0);
      if(!completed)return res.status(400).json({message:'Complete a day of drills before submitting.'});
      const tracksCleared=days.filter(day=>day===6).length;
      const masteryPercent=Math.round(100*completed/30);
      const submissionText=completed+'/30 days, '+tracksCleared+'/5 disciplines completed.';
      await commitAssessment(req,4,{submissionText,tracksCleared,masteryPercent,score:masteryPercent+'%',trackName:'Developer & OS Survival'},submissionText);
    }else return res.sendStatus(400);

    return res.status(200).json({
      success: true,
      version: req.sync.version,
      tasks: req.sync.tasks,
      notifications: req.sync.notifications
    });
  } catch (err) {
    console.error('[SyncEngine] Submit error:', err);
    return res.status(err.status||500).json({success:false,message:err.status?err.message:'Unable to save assessment.'});
  }
};

// POST /api/sync/task-verdict -> Admin approves or rejects a task
export const setTaskVerdictSync = async (req, res) => {
  try {
    const { taskId, verdict, auditorNotes } = req.body;
    if (!['APPROVED','REJECTED'].includes(verdict) || !req.sync.tasks.some(t=>t.id===taskId && t.status==='SUBMITTED')) {
      return res.status(400).json({ success: false, message: 'taskId and verdict are required' });
    }

    req.sync.tasks = req.sync.tasks.map(t => {
      if (t.id === taskId) {
        return {
          ...t,
          reviewedBy: req.user.id,
          auditorVerdict: verdict,
          auditorNotes: auditorNotes || t.auditorNotes || '',
          status: verdict === 'APPROVED' ? 'VERIFIED' : 'REDO'
        };
      }
      return t;
    });

    if (verdict === 'APPROVED') {
      const task = req.sync.tasks.find(t => t.id === taskId);
      const now = new Date();
      const entry = {...task, id:randomUUID(), taskId, taskTitle:task.title, moduleName:task.title,
        notes:task.auditorNotes, approvedAt:now.toISOString(), dateKey:now.toISOString().slice(0,10),
        formattedDate:now.toLocaleDateString('en-US',{dateStyle:'long'}),
        formattedTime:now.toLocaleTimeString('en-US',{timeStyle:'short'})};
      req.sync.archive = [entry,...(req.sync.archive || [])];
    }
    if (verdict === 'REJECTED') {
      req.sync.strikes = (req.sync.strikes || 0) + 1;
    }

    // Positive Reinforcement Momentum Engine (Daily Streaks & Trust Score)
    // When all tasks of the day are marked as VERIFIED and zero security strikes were logged:
    const allTasksVerified = req.sync.tasks.length > 0 && req.sync.tasks.every(t => t.status === 'VERIFIED');
    req.sync.dayCompletedAt=allTasksVerified?new Date():null;
    const zeroStrikes = (req.sync.strikes || 0) === 0;

    if (allTasksVerified && zeroStrikes && verdict === 'APPROVED') {
      const now = new Date();
      const lastDate = req.sync.lastCompletedDate;

      // Prevent redundant double-increments if approved repeatedly on the same calendar day
      if (!isSameCalendarDay(lastDate, now)) {
        if (isYesterdayCalendarDay(lastDate, now)) {
          // If lastCompletedDate was yesterday, increment currentStreak by 1 and add +5 to their Trust Score
          req.sync.currentStreak = (req.sync.currentStreak || 0) + 1;
          req.sync.trustScore = (req.sync.trustScore ?? 100) + 5;
        } else {
          // Fresh streak or recovery from missed days
          req.sync.currentStreak = 1;
          req.sync.trustScore = (req.sync.trustScore ?? 100) + 5;
        }

        // Update lastCompletedDate to today
        req.sync.lastCompletedDate = now;

        console.log(`[MomentumEngine] 🔥 All four tasks verified with 0 strikes! Streak: ${req.sync.currentStreak} Days | Trust Score: ${req.sync.trustScore}`);

      }
    }

    req.sync.version = Date.now();
    await saveAssessment(req);


    return res.status(200).json({
      success: true,
      version: req.sync.version,
      tasks: req.sync.tasks,
      currentStreak: req.sync.currentStreak || 0,
      trustScore: req.sync.trustScore ?? 100,
      lastCompletedDate: req.sync.lastCompletedDate || null
    });
  } catch (err) {
    console.error('[SyncEngine] Verdict error:', err);
    return res.status(err.status||500).json({success:false,message:err.status?err.message:'Unable to save assessment.'});
  }
};

// POST /api/sync/breach -> Anti-cheat infraction triggered
export const registerBreachSync = async (req, res) => {
  try {
    const { breachData } = req.body;
    req.sync.isRedLockdown = true;
    req.sync.activeBreach = breachData || {
      title: 'Anti-Cheat Violation Detected',
      category: 'UNSPECIFIED_BREACH',
      severity: 'CRITICAL',
      timestamp: new Date().toISOString()
    };
    req.sync.strikes = (req.sync.strikes || 0) + 1;

    if (breachData) {
      req.sync.alarmHistory = [
        {
          id: `alarm-${Date.now()}`,
          timestamp: new Date().toISOString(),
          ...breachData
        },
        ...(req.sync.alarmHistory || [])
      ].slice(0, 50);
    }

    req.sync.version = Date.now();
    await saveAssessment(req);

    console.log(`[SyncEngine] 🚨 Red Lockdown engaged by anti-cheat: ${breachData?.title || 'Infraction'}`);

    return res.status(200).json({
      success: true,
      version: req.sync.version,
      isRedLockdown: true
    });
  } catch (err) {
    return res.status(err.status||500).json({success:false,message:err.status?err.message:'Unable to save assessment.'});
  }
};

// POST /api/sync/disarm -> Admin physically disarms alarm or clears lockdown
export const disarmAlarmSync = async (req, res) => {
  try {
    req.sync.isRedLockdown = false;
    req.sync.activeBreach = null;
    req.sync.version = Date.now();
    await saveAssessment(req);

    console.log(`[SyncEngine] 🛡️ Alarm physically disarmed by Admin`);

    return res.status(200).json({
      success: true,
      version: req.sync.version,
      isRedLockdown: false
    });
  } catch (err) {
    return res.status(err.status||500).json({success:false,message:err.status?err.message:'Unable to save assessment.'});
  }
};

// POST /api/sync/reset-task -> Reset a specific task for redo
export const resetTaskSync = async (req, res) => {
  try {
    const { taskId } = req.body;
    const defaultTask = INITIAL_SYNC_TASKS.find(t => t.id === taskId);
    req.sync.dayCompletedAt=null;
    if(defaultTask?.moduleId===4)req.sync.drillProgress={};
    if(!defaultTask)return res.status(400).json({message:'Unknown task.'});

    req.sync.tasks = req.sync.tasks.map(t => {
      if (t.id === taskId) {
        return defaultTask ? JSON.parse(JSON.stringify(defaultTask)) : { ...t, status: 'PENDING', submissionText: '', auditorVerdict: null };
      }
      return t;
    });

    req.sync.version = Date.now();
    await saveAssessment(req);

    return res.status(200).json({
      success: true,
      version: req.sync.version,
      tasks: req.sync.tasks
    });
  } catch (err) {
    return res.status(err.status||500).json({success:false,message:err.status?err.message:'Unable to save assessment.'});
  }
};

// POST /api/sync/reset-all -> Reset entire workspace for fresh day
export const resetAllSync = async (req, res) => {
  try {
    const settings = settingsFor(req.sync);
    req.sync = {
      version: Date.now(),
      tasks: JSON.parse(JSON.stringify(INITIAL_SYNC_TASKS)),
      notifications: [],
      strikes: 0,
      isRedLockdown: false,
      activeBreach: null,
      alarmHistory: [],
      currentStreak: req.sync.currentStreak || 0,
      trustScore: req.sync.trustScore ?? 100,
      lastCompletedDate: req.sync.lastCompletedDate || null,
      ...settings, drillProgress:req.sync.drillProgress||{}, archive: req.sync.archive || [], completedDays: req.sync.completedDays || []
    };
    await saveAssessment(req);

    console.log(`[SyncEngine] 🔄 Global workspace reset for new session`);

    return res.status(200).json({
      success: true,
      version: req.sync.version,
      data: req.sync
    });
  } catch (err) {
    return res.status(err.status||500).json({success:false,message:err.status?err.message:'Unable to save assessment.'});
  }
};

export async function updateSettingsSync(req,res) {
  try {
    const next=changeSettings(req.sync,req.body);
    Object.assign(req.sync,next);
    if (req.body.resetDays === true) req.sync.completedDays=[];
    await saveAssessment(req);
    res.json({success:true,version:req.sync.version,...next,questionLimit:next.module2QuestionLimit});
  } catch (error) {res.status(error.status||500).json({message:error.status?error.message:'Cannot save settings.'});}
}

export async function saveProgress(req,res) {
  try {
    const patch=req.body;
    const supervisor=req.user.role==='admin';
    const state={...req.sync.drillProgress};
    for (const [key,value] of Object.entries(patch)) {
      if (!/^mod4_t[1-5](Day|Date|Index|Killed|Solved|Step)$/.test(key)) return res.sendStatus(400);
      if (value===null && supervisor) {delete state[key];continue;}
      const valid = /Solved|Killed/.test(key) ? Array.isArray(value) && value.length<=100 &&
        value.every(id=>typeof id==='string' && id.length<=80 || Number.isSafeInteger(id)) :
        /Date$/.test(key) ? typeof value==='string' && value.length<=32 :
        Number.isSafeInteger(value) && value>=(key.endsWith('Day')?1:0) && value<=100;
      if(key.endsWith('Day') && (value>7 || (!supervisor && value!==(state[key]||1)+1)))
        return res.status(400).json({message:'Invalid track day.'});
      if(!valid)return res.status(400).json({message:'Invalid drill progress.'});
      state[key]=value;
    }
    req.sync.drillProgress=state;
    await saveAssessment(req);
    res.json({success:true,version:req.sync.version});
  }catch(err){res.status(err.status||500).json({message:'Progress changed. Refresh to retry.'});}
}

export async function reviewActions(req,res) {
  const {action,id}=req.body;
  switch(action) {
    case 'resetStrikes': req.sync.strikes=0; break;
    case 'clearAlarms': req.sync.alarmHistory=[]; break;
    case 'read': req.sync.notifications.forEach(n=>{if(!id || n.id===id || n.taskId===id)n.read=true}); break;
    case 'clear': req.sync.notifications=[]; break;
    default:return res.sendStatus(400);
  }
  try {await saveAssessment(req);res.json({success:true});}
  catch(err){res.status(err.status||500).json({message:'Could not update dashboard.'});}
}

export async function removeArchive(req,res) {
  try {
    const entries=req.sync.archive || [];
    if(req.params.id) req.sync.archive=entries.filter(item=>item.id!==req.params.id);
    else req.sync.archive=[];
    await saveAssessment(req);
    res.json({success:true,archive:req.sync.archive});
  } catch (error) {res.status(error.status||500).json({message:'Could not update archive.'});}
}

export async function commitAssessment(req, moduleId, fields, snippet) {
  const task=req.sync.tasks.find(t=>t.moduleId===moduleId);
  if(!task || task.status==='VERIFIED') throw Object.assign(new Error('This task is already approved.'),{status:409});
  const submittedAt=new Date().toISOString();
  Object.assign(task,fields,{submittedBy:req.user.id,status:'SUBMITTED',auditorVerdict:null,auditorNotes:'',submittedAt});
  req.sync.notifications=[{id:randomUUID(),taskId:task.id,taskTitle:task.title,moduleName:task.title,
    type:task.type,read:false,timestamp:submittedAt,message:task.title+' submitted for review.',snippet},
    ...req.sync.notifications].slice(0,50);
  await saveAssessment(req);
  return task;
}
