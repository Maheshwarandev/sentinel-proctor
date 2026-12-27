import {randomUUID} from 'node:crypto';
import { Question } from '../models/Question.js';
import { SessionLog } from '../models/SessionLog.js';
import { getIsConnected } from '../config/db.js';
import {geminiStatus} from '../services/geminiClient.js';
import { getOrGenerateBatch, prepareGeminiBatch } from '../services/aiQuestionService.js';

// In-memory active quiz sessions map: sessionId -> { questionMap, startedAt }
const activeQuizSessions = new Map();

import { settingsFor, windowOpen } from '../services/assessmentSettings.js';
import { commitAssessment, updateSettingsSync } from './syncController.js';

export function getQuizSettings(req,res) {
  const settings=settingsFor(req.sync);
  const questionLimit=settings.module2QuestionLimit;
  res.json({success:true, ...settings,questionLimit,passPercentage:70,passMark:Math.ceil(questionLimit*0.7),
    active:true, timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone});
}

export function updateQuizSettings(req,res) {
  req.body={module2QuestionLimit:req.body.questionLimit};
  return updateSettingsSync(req,res);
}

export async function startQuizSession(req,res) {
  const practice=req.query.practice==='true';
  if(!practice && req.sync.tasks.find(t=>t.moduleId===2)?.status==='VERIFIED')
    return res.status(409).json({message:'Your assessment has already been approved. You can still practise.'});
  const {module2QuestionLimit, module2UnlockedDay}=settingsFor(req.sync);
  const day=Number(req.query.day || module2UnlockedDay);
  if(!Number.isInteger(day)||day<1||day>30||(!practice&&day>module2UnlockedDay))
    return res.status(403).json({message:'This day has not been unlocked yet.'});
  try {
    const batch=await getOrGenerateBatch(module2QuestionLimit);
    return dealAssessment(req,res,{...batch,day,practice});
  } catch {
    return res.status(503).json({success:false,message:'Could not load questions. Please retry.'});
  }
}

export function dealAssessment(req,res,{questions,source,day=1,practice=false}){
  try {
    const unique = new Map();
    for(const q of questions){
      const text=q.text?.trim().toLowerCase();
      if(!text||unique.has(text)||!Array.isArray(q.options)||!Number.isInteger(q.correctAnswerIndex)||
         q.correctAnswerIndex<0||q.correctAnswerIndex>=q.options.length)continue;
      unique.set(text,{text:q.text,options:q.options,category:q.category,difficulty:q.difficulty,
        id:randomUUID(),correctAnswerIndex:q.correctAnswerIndex,explanation:q.explanation,
        imageUrl:q.imageUrl,codeSnippet:q.codeSnippet,isFluency:q.isFluency});
    }
    const selected=[...unique.values()];
    if(!selected.length)return res.status(503).json({message:'No questions available.'});
    const sessionId = randomUUID();

    // Store in active sessions map for server-side evaluation
    const sessionQuestionMap = new Map();
    selected.forEach(q => {
      const qId = q.id || q._id?.toString();
      sessionQuestionMap.set(qId, {
        id: qId,
        text: q.text,
        options: q.options,
        correctAnswerIndex: q.correctAnswerIndex,
        category: q.category,
        difficulty: q.difficulty,
        explanation: q.explanation
      });
    });

    activeQuizSessions.set(sessionId, {
      owner:req.user.id, day, practice,
      answers:new Map(),
      questionMap: sessionQuestionMap,
      startedAt: Date.now(),
      source
    });

    // Auto-cleanup stale sessions after 1 hour
    setTimeout(() => {
      activeQuizSessions.delete(sessionId);
    }, 60 * 60 * 1000).unref();

    const clientQuestions = selected.map(q => ({
      id: q.id || q._id?.toString(),
      text: q.text,
      options: q.options,
      category: q.category,
      difficulty: q.difficulty,
      imageUrl: q.imageUrl || null,
      codeSnippet: q.codeSnippet || null,
      isFluency: Boolean(q.isFluency)
    }));

    return res.status(200).json({
      success: true,
      sessionId,
      totalQuestions: clientQuestions.length,
      engine: 'English practice assessment',
      source,
      questions: clientQuestions,
      dealTime: new Date().toISOString()
    });
  } catch (error) {
    console.error('[Quiz Dealer Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to deal randomized assessment questions.'
    });
  }
};

/**
 * POST /api/quiz/grade
 * THE GRADER: Compares client's chosen option indices against server-side true answer keys.
 * Evaluates response speed telemetry (flags answers under 0.8s as guesswork or automated scripts).
 */
export function checkQuizAnswer(req,res){
  const {sessionId, questionId, selectedOptionIndex, timeSpentSec}=req.body;
  const session=activeQuizSessions.get(sessionId);
  if(!session||session.owner!==req.user.id)return res.status(403).json({message:'Quiz unavailable. Start a new session.'});
  const question=session.questionMap.get(questionId);
  if(!question||!Number.isInteger(selectedOptionIndex)||selectedOptionIndex<0||selectedOptionIndex>=question.options.length)
    return res.status(400).json({message:'Choose one of the listed answers.'});
  const previous=session.answers.get(questionId);
  if(previous&&previous.selectedOptionIndex!==selectedOptionIndex)
    return res.status(409).json({message:'Answer already recorded.'});
  if(!previous)session.answers.set(questionId,{questionId,selectedOptionIndex,
    timeSpentSec:Number.isFinite(timeSpentSec)&&timeSpentSec>=0?timeSpentSec:0});
  res.json({correctAnswerIndex:question.correctAnswerIndex,explanation:question.explanation||''});
}

export const gradeQuizSession = async (req, res) => {
  try {
    const { sessionId, telemetry = {} } = req.body;

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: 'Missing sessionId for quiz grading.'
      });
    }

    const session=activeQuizSessions.get(sessionId);
    if(!session||session.owner!==req.user.id)return res.status(403).json({message:'Quiz session expired. Start again.'});
    if(session.answers.size!==session.questionMap.size)return res.status(409).json({message:'Answer all questions before grading.'});
    const answers=[...session.answers.values()];
    const questionResolver=id=>session.questionMap.get(id);

    let correctCount = 0;
    const gradedResults = [];
    const flags = [];
    let rapidResponsesCount = 0;

    answers.forEach((ans, index) => {
      const targetQuestion = questionResolver(ans.questionId);
      const isCorrect = targetQuestion && targetQuestion.correctAnswerIndex === ans.selectedOptionIndex;
      
      if (isCorrect) {
        correctCount += 1;
      }

      // Time-to-Answer Telemetry Check:
      // Answering an advanced English grammar question in under 0.8s is statistically impossible for organic human comprehension
      const isSuspiciousSpeed = typeof ans.timeSpentSec === 'number' && ans.timeSpentSec < 0.8;
      if (isSuspiciousSpeed) {
        rapidResponsesCount += 1;
        flags.push(`Question #${index + 1}: Rapid response anomaly (${ans.timeSpentSec.toFixed(2)}s). Possible automated script or blind guesswork.`);
      }

      gradedResults.push({
        questionId: ans.questionId,
        questionText: targetQuestion ? targetQuestion.text : `Question ${index + 1}`,
        options: targetQuestion ? targetQuestion.options : [],
        userSelectedIndex: ans.selectedOptionIndex,
        userSelectedText: targetQuestion ? targetQuestion.options[ans.selectedOptionIndex] : '--',
        correctAnswerIndex: targetQuestion ? targetQuestion.correctAnswerIndex : 0,
        correctAnswerText: targetQuestion ? targetQuestion.options[targetQuestion.correctAnswerIndex] : '--',
        isCorrect: !!isCorrect,
        explanation: targetQuestion ? targetQuestion.explanation : '',
        category: targetQuestion ? targetQuestion.category : 'General',
        timeSpentSec: ans.timeSpentSec || 0,
        suspiciousSpeed: isSuspiciousSpeed
      });
    });

    const totalQuestions = session.questionMap.size;
    const passMark = Math.max(1, Math.ceil(totalQuestions * 0.7)); // 70% passing threshold (e.g. 4/5, 7/10, 14/20, 35/50)
    const percentage = Math.round((correctCount / totalQuestions) * 100);
    const passed = correctCount >= passMark;
    const xpEarned = passed && !session.practice ? 30 : 0;

    // Tab switches audit
    const tabSwitches = Number.isSafeInteger(telemetry?.tabSwitches)?Math.max(0,telemetry.tabSwitches):0;
    if (tabSwitches > 0) {
      flags.push(`Subject lost window focus / switched browser tabs ${tabSwitches} times during the assessment.`);
    }

    // Calculate integrity score (100 base, penalized for speed anomalies and tab switches)
    let integrityScore = 100 - (rapidResponsesCount * 15) - (tabSwitches * 20);
    integrityScore = Math.max(0, Math.min(100, integrityScore));

    const totalDurationSec = Math.max(0,(Date.now()-session.startedAt)/1000);
    const avgTimePerQuestionSec = totalQuestions > 0 ? +(totalDurationSec / totalQuestions).toFixed(1) : 0;

    const grade = {
      score:correctCount,totalQuestions,passMark,percentage,passed,xpEarned,practice:session.practice,
      verdict:passed ? 'PASSED' : 'RETRY', lessonTitle:'English and coding · Day '+session.day,
      totalDurationSec:Math.round(totalDurationSec),avgTimePerQuestionSec,integrityScore,
      violations:flags,results:gradedResults,gradedAt:new Date().toISOString(),aiEngine:session.source || 'Practice bank'
    };
    if (session.saving) return res.status(409).json({message:'Grade is being saved.'});
    session.saving=true;
    if (req.sync && !session.practice) {
      try {
        if(passed) req.sync.completedDays=[...new Set([...(req.sync.completedDays||[]),session.day])];
        await commitAssessment(req,2,{
          ...grade, day:session.day, type:'english_quiz', quizScore:correctCount, xpEarned:'+'+xpEarned+' XP',
          streakDetected:String(req.sync.currentStreak || 0)+' days',hash:null,ocrData:null,
          cameraDevice:null, proctorSnapshots:[], attemptId:sessionId
        },'Score: '+correctCount+'/'+totalQuestions+' ('+percentage+'%)');
      } catch(error) {
        session.saving=false;
        return res.status(error.status||503).json({message:error.status?error.message:'Could not save this attempt. Retry grading.'});
      }
    }
    activeQuizSessions.delete(sessionId);

    // Persist assessment log to MongoDB SessionLog for weak-point tracking and weakness heatmap
    if (getIsConnected() && !session.practice) {
      try {
        await SessionLog.create({
          taskId: 'mod-2-duolingo',
          taskTitle: 'Module 2: English Assessment (AI Engine)',
          userId: req.user?.id || 'candidate_brother',
          userName: req.user?.name || 'Brother',
          userEmail: req.user?.email || 'brother@compliance.local',
          submissionText: `AI Quiz Graded: ${correctCount}/${totalQuestions} (${percentage}%)`,
          textHash: `quiz_${sessionId}_${Date.now()}`,
          module2Assessment: gradedResults.map(r => ({
            questionId: r.questionId || '',
            questionText: r.questionText || '',
            category: r.category || 'General',
            userAnswer: r.userSelectedText || '',
            userSelectedIndex: r.userSelectedIndex,
            correctAnswer: r.correctAnswerText || '',
            isCorrect: !!r.isCorrect,
            explanation: r.explanation || '',
            timeSpentSec: r.timeSpentSec || 0
          })),
          integrityScore,
          violations: flags,
          verdict: flags.length ? 'SUSPICIOUS' : 'VERIFIED',
          auditorNotes: `Scored ${correctCount}/${totalQuestions} (${percentage}%). Passed: ${passed}.`
        });
      } catch (logErr) {
        console.warn('[QuizController] Failed to auto-log SessionLog for quiz:', logErr.message);
      }
    }

    return res.status(200).json({
      success: true,
      grade
    });

  } catch (error) {
    console.error('[Quiz Grader Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to grade assessment session.'
    });
  }
};

/**
 * POST /api/quiz/generate
 * On-demand AI Question Generator (for admin or background batches)
 */
export const generateMoreQuestions = async (req, res) => {
  try {
    const count=req.body?.count??6;
    if(!Number.isInteger(count)||count<1||count>20)return res.status(400).json({message:'Choose 1 to 20 new questions.'});
    const generatedCount=await prepareGeminiBatch(count);
    return res.json({success:true,generatedCount,source:'gemini-ai'});
  }catch(error){
    return res.status(503).json({success:false,code:error.code,message:error.code?error.message:'Could not prepare questions.'});
  }
};

/**
 * GET /api/quiz/stats
 * Returns current Question Bank statistics
 */
export const getQuestionBankStats = async (req, res) => {
  try {
    let totalQuestions = 0;
    let inDb = false;

    if (getIsConnected()) {
      try {
        const count = await Question.countDocuments({ source: 'gemini-ai' });
        totalQuestions = count;
        inDb = count > 0;
      } catch (e) {}
    }

    return res.status(200).json({
      success: true,
      totalQuestions,
      inDb,
      aiEngineAvailable:geminiStatus().aiEngineAvailable,
      aiProvider: 'Google Gemini AI'
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// -------------------------------------------------------------
// REAL-TIME WEBCAM PROCTORING VIDEO STREAM RELAY (SSE + BUFFER)
// -------------------------------------------------------------
const liveRooms=new Map();
setInterval(()=>{
  const now=Date.now();
  for (const [key,room] of liveRooms) {
    if(room.frame && now-room.frame.receivedAt>8500)room.frame=null;
    if(room.rtc.offer && now-(room.rtc.heartbeat||room.rtc.updatedAt)>18000)room.rtc={};
    if(!room.listeners.size && now-room.updated>90000)liveRooms.delete(key);
  }
},5000).unref();

export function liveRoom(req,res,next){
  if(req.headers?.['x-account-id'] && req.headers['x-account-id']!==req.user.id) return res.status(403).json({message:'Account changed.'});
  const admin=req.user.role==='admin';
  const id=admin?(req.get('X-Candidate-Id')||req.query.candidate):req.user.id;
  if(typeof id!=='string'||!/^[a-f0-9]{24}$/.test(id))return res.status(400).json({message:'Choose a candidate.'});
  const now=Date.now();
  for(const [key,room] of liveRooms)if(!room.listeners.size&&now-room.updated>90000)liveRooms.delete(key);
  if(!liveRooms.has(id))liveRooms.set(id,{frame:null,listeners:new Set(),rtc:{offer:null,answer:null,candidateCandidates:[],adminCandidates:[],updatedAt:0}});
  req.live=liveRooms.get(id);
  if(req.live.rtc.heartbeat && now-req.live.rtc.heartbeat>20000) {
    req.live.rtc={offer:null,answer:null,candidateCandidates:[],adminCandidates:[],updatedAt:now};
    req.live.frame=null;
  }
  req.live.updated=now;
  res.set('Cache-Control','no-store');
  next();
}

/**
 * POST /api/quiz/live-frame
 * Candidate publishes current webcam frame (1-2 FPS)
 */
export const publishLiveFrame = (req, res) => {
  try {
    const { frame, questionIndex, totalQuestions, timestamp, deviceName, candidateName } = req.body;
    if (typeof frame!=='string'||!frame.startsWith('data:image/jpeg;base64,')||frame.length>200000) {
      return res.status(400).json({ success: false, message: 'Frame data required' });
    }

    if(req.body.callId && req.body.callId!==req.live.rtc.callId)return res.sendStatus(409);
    req.live.frame = {
      frame,
      questionIndex: questionIndex || 1,
      totalQuestions: totalQuestions || 50,
      timestamp: timestamp || Date.now(),
      deviceName: deviceName || 'Integrated Webcam',
      candidateName: req.user.name,
      receivedAt: Date.now()
    };

    // Broadcast frame immediately to all active SSE subscribers (Admin screens)
    const payload = `data: ${JSON.stringify({ type: 'FRAME', data: req.live.frame })}\n\n`;
    req.live.listeners.forEach(client => {
      try {
        client.write(payload);
        if (typeof client.flush === 'function') {
          client.flush();
        }
      } catch (e) {
        req.live.listeners.delete(client);
      }
    });

    return res.status(200).json({ success: true, subscribers: req.live.listeners.size });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/quiz/live-stream-end
 * Candidate completes or exits Module 2
 */
export const endLiveStream = (req, res) => {
  if(req.body?.callId && req.body.callId!==req.live.rtc.callId)return res.sendStatus(204);
  req.live.frame = null;
  req.live.rtc = {
    offer: null,
    answer: null,
    candidateCandidates: [],
    adminCandidates: [],
    updatedAt: Date.now()
  };
  const payload = `data: ${JSON.stringify({ type: 'OFFLINE', timestamp: Date.now() })}\n\n`;
  const rtcResetPayload = `data: ${JSON.stringify({ type: 'WEBRTC_RESET', timestamp: Date.now() })}\n\n`;
  req.live.listeners.forEach(client => {
    try {
      client.write(payload);
      client.write(rtcResetPayload);
      if (typeof client.flush === 'function') {
        client.flush();
      }
    } catch (e) {
      req.live.listeners.delete(client);
    }
  });
  return res.status(200).json({ success: true, message: 'Live stream terminated' });
};

/**
 * GET /api/quiz/live-stream
 * Server-Sent Events (SSE) live feed for Admin CCTV monitor with zero-buffering headers
 */
export const streamLiveVideo = (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Disables reverse-proxy / tunnel buffering
  res.flushHeaders?.();

  req.live.listeners.add(res);

  // Send initial frame or offline status immediately on connection
  if (req.live.frame && (Date.now() - req.live.frame.receivedAt < 8500)) {
    res.write(`data: ${JSON.stringify({ type: 'FRAME', data: req.live.frame })}\n\n`);
  } else {
    res.write(`data: ${JSON.stringify({ type: 'OFFLINE', timestamp: Date.now() })}\n\n`);
  }

  // Periodic heartbeat every 15s to keep connection alive
  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch (e) {
      clearInterval(heartbeat);
      req.live.listeners.delete(res);
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(heartbeat);
    req.live.listeners.delete(res);
  });
};

/**
 * GET /api/quiz/live-frame
 * Polling fallback returning latest frame
 */
export const getLatestLiveFrame = (req, res) => {
  const isStale = !req.live.frame || (Date.now() - req.live.frame.receivedAt > 8500);
  if (isStale) {
    return res.status(200).json({
      success: true,
      active: false,
      message: 'Candidate camera offline or not currently taking Module 2.'
    });
  }
  return res.status(200).json({
    success: true,
    active: true,
    data: req.live.frame
  });
};

/**
 * POST /api/quiz/live-message
 * Supervisor broadcasts a live stream alert / superchat to candidate screen
 */
export const sendLiveStreamMessage = (req, res) => {
  try {
    const { text, sender = 'Supervisor', style = 'streamer' } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ success: false, message: 'Message text required' });
    }

    const messagePayload = {
      id: `alert_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      text: text.trim(),
      sender,
      style,
      timestamp: Date.now()
    };

    // Fan out to all SSE subscribers (both candidate and admin tabs)
    const payload = `data: ${JSON.stringify({ type: 'LIVE_MESSAGE', data: messagePayload })}\n\n`;
    req.live.listeners.forEach(client => {
      try {
        client.write(payload);
      } catch (e) {
        req.live.listeners.delete(client);
      }
    });

    return res.status(200).json({ 
      success: true, 
      subscribers: req.live.listeners.size,
      alert: messagePayload 
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ============================================================================
// WEBRTC ULTRA-LOW LATENCY HD VIDEO CALL SIGNALING ENGINE (30 FPS)
// ============================================================================


/**
 * POST /api/quiz/webrtc/offer
 * Candidate initiates 30 FPS P2P video call with SDP Offer
 */
export const setWebRtcOffer = (req, res) => {
  try {
    const { offer } = req.body;
    if (!offer || offer.type!=='offer' || typeof offer.sdp!=='string' || offer.sdp.length>64000) {
      return res.status(400).json({ success: false, message: 'Missing WebRTC offer' });
    }
    req.live.frame=null;
    req.live.rtc = {
      offer,
      callId:req.body.callId || randomUUID(),
      heartbeat:Date.now(),
      answer: null,
      candidateCandidates: [],
      adminCandidates: [],
      updatedAt: Date.now()
    };

    // Fan out offer to all SSE subscribers immediately
    const payload = `data: ${JSON.stringify({ type: 'WEBRTC_OFFER', offer })}\n\n`;
    req.live.listeners.forEach(client => {
      try {
        client.write(payload);
        if (typeof client.flush === 'function') client.flush();
      } catch (e) {
        req.live.listeners.delete(client);
      }
    });

    return res.status(200).json({ success: true, message: 'WebRTC offer registered' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/quiz/webrtc/answer
 * Supervisor Admin responds with SDP Answer
 */
export const setWebRtcAnswer = (req, res) => {
  try {
    const { answer } = req.body;
    if (!req.live.rtc.offer || req.body.callId!==req.live.rtc.callId) return res.sendStatus(409);
    if (!answer || answer.type!=='answer' || typeof answer.sdp!=='string' || answer.sdp.length>64000) {
      return res.status(400).json({ success: false, message: 'Missing WebRTC answer' });
    }
    req.live.rtc.answer = answer;
    req.live.rtc.updatedAt = Date.now();

    // Fan out answer to all SSE subscribers
    const payload = `data: ${JSON.stringify({ type: 'WEBRTC_ANSWER', answer })}\n\n`;
    req.live.listeners.forEach(client => {
      try {
        client.write(payload);
        if (typeof client.flush === 'function') client.flush();
      } catch (e) {
        req.live.listeners.delete(client);
      }
    });

    return res.status(200).json({ success: true, message: 'WebRTC answer registered' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/quiz/webrtc/ice
 * Either peer exchanges ICE Candidate for NAT/firewall traversal
 */
export const addWebRtcIce = (req, res) => {
  try {
    const {candidate}=req.body;
    const sender=req.user.role==='admin'?'admin':'candidate';
    if (!candidate || !req.live.rtc.offer || req.live.rtc.candidateCandidates.length+req.live.rtc.adminCandidates.length>=128) {
      return res.status(400).json({ success: false, message: 'Missing ICE candidate' });
    }
    if (sender === 'candidate') {
      req.live.rtc.candidateCandidates.push(candidate);
    } else {
      req.live.rtc.adminCandidates.push(candidate);
    }
    req.live.rtc.updatedAt = Date.now();

    // Fan out candidate to all SSE subscribers
    const payload = `data: ${JSON.stringify({ type: 'WEBRTC_ICE', candidate, sender })}\n\n`;
    req.live.listeners.forEach(client => {
      try {
        client.write(payload);
        if (typeof client.flush === 'function') client.flush();
      } catch (e) {
        req.live.listeners.delete(client);
      }
    });

    return res.status(200).json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * GET /api/quiz/webrtc/status
 * Inspect active WebRTC negotiation session and candidates
 */
export const getWebRtcStatus = (req, res) => {
  if(req.user.role!=='admin' && req.query.callId===req.live.rtc.callId)req.live.rtc.heartbeat=Date.now();
  return res.status(200).json({
    callId:req.live.rtc.callId,
    success: true,
    hasOffer: !!req.live.rtc.offer,
    offer: req.live.rtc.offer,
    hasAnswer: !!req.live.rtc.answer,
    answer: req.live.rtc.answer,
    candidateCandidates: req.live.rtc.candidateCandidates,
    adminCandidates: req.live.rtc.adminCandidates,
    updatedAt: req.live.rtc.updatedAt
  });
};

/**
 * POST /api/quiz/webrtc/reset
 * Terminate active WebRTC video call session
 */
export const resetWebRtcSession = (req, res) => {
  if(req.body?.callId && req.body.callId!==req.live.rtc.callId)return res.sendStatus(204);
  req.live.frame = null;
  req.live.rtc = {
    offer: null,
    answer: null,
    candidateCandidates: [],
    adminCandidates: [],
    updatedAt: Date.now()
  };
  const payload = `data: ${JSON.stringify({ type: 'WEBRTC_RESET', timestamp: Date.now() })}\n\n`;
  req.live.listeners.forEach(client => {
    try {
      client.write(payload);
      if (typeof client.flush === 'function') client.flush();
    } catch (e) {
      req.live.listeners.delete(client);
    }
  });
  return res.status(200).json({ success: true, message: 'WebRTC session reset' });
};

/**
 * POST /api/quiz/webrtc/request
 * Supervisor requests candidate to initiate a fresh WebRTC offer
 */
export const requestWebRtcOffer = (req, res) => {
  try {
    const payload = `data: ${JSON.stringify({ type: 'WEBRTC_REQUEST_OFFER', timestamp: Date.now() })}\n\n`;
    req.live.listeners.forEach(client => {
      try {
        client.write(payload);
        if (typeof client.flush === 'function') client.flush();
      } catch (e) {
        req.live.listeners.delete(client);
      }
    });
    return res.status(200).json({ success: true, message: 'WebRTC offer requested from candidate' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
