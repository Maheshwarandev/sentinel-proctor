import cron from 'node-cron';
import {User} from '../models/User.js';
import {ENV} from '../config/env.js';
import {readAssessment} from '../controllers/syncController.js';

const clockZone=Intl.DateTimeFormat().resolvedOptions().timeZone;
const dateKey=date=>new Intl.DateTimeFormat('sv-SE',{timeZone:clockZone}).format(date);
const timeKey=date=>new Intl.DateTimeFormat('en-GB',{timeZone:clockZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date);
const validCandidate=id=>typeof id==='string' && /^[a-f0-9]{24}$/.test(id);
const validTime=time=>typeof time==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
const candidate=async id=>validCandidate(id)?User.findOne({_id:id,role:{$in:['brother','worker','candidate']}}).select('name').lean():null;
const deliveries=()=>User.db.collection('digest_deliveries');
const preferences=()=>User.db.collection('digest_settings');
const settingsKey={_id:'telegram'};
let temporary=null;
let lastCheck=null;
let timer;

function credentials(){
  return temporary || {token:ENV.TELEGRAM_BOT_TOKEN.trim(),chatId:ENV.TELEGRAM_CHAT_ID.trim()};
}
function validCredentials({token,chatId}){
  return typeof token==='string' && /^\d+:[A-Za-z0-9_-]{15,160}$/.test(token) &&
    typeof chatId==='string' && /^(?:-?[1-9]\d{0,19}|@[A-Za-z0-9_]{4,64})$/.test(chatId);
}
function failure(code,message,status=400){
  return Object.assign(new Error(message),{code,status});
}
export function buildDigest(record,name,now=new Date()){
  const day=dateKey(now);
  const belongsHere=value=>value && Number.isFinite(Date.parse(value)) && dateKey(new Date(value))===day;
  const events=[...(record?.tasks||[]),...(record?.archive||[])];
  const labels={SUBMITTED:'Awaiting review',VERIFIED:'Approved',REDO:'Needs revision'};
  const titles=['Typing','English','Handwriting','Developer skills'];
  const lines=titles.map((title,index)=>{
    const task=events.filter(t=>t.moduleId===index+1 && labels[t.status] && belongsHere(t.submittedAt))
      .sort((a,b)=>Date.parse(b.submittedAt)-Date.parse(a.submittedAt))[0];
    const parts=[title,task?labels[task.status]:'No submission today'];
    if(task){
      if(index===0 && Number.isFinite(task.telemetry?.wpm))parts.push(task.telemetry.wpm+' WPM');
      if(index===1 && Number.isInteger(task.quizScore) && task.totalQuestions>0)
        parts.push(task.quizScore+'/'+task.totalQuestions+' ('+Math.round(task.quizScore*100/task.totalQuestions)+'%)');
      if(index===2 && task.images?.length)parts.push(task.images.length+' page(s)');
      if(index===3 && Number.isInteger(task.tracksCleared))parts.push(task.tracksCleared+'/5 tracks');
      if(index===3 && Number.isFinite(task.masteryPercent))parts.push(task.masteryPercent+'% progress');
    }
    return parts.join(' · ');
  });
  const alerts=record?.alarmHistory?.filter(a=>belongsHere(a.timestamp)).length||0;
  const safeName=String(name).replace(/[\r\n\t]/g,' ').slice(0,80);
  return {day,text:['Sentinel Proctor · '+day+' · '+clockZone,safeName,'',...lines,'','Alerts recorded today · '+alerts].join('\n')};
}

export async function aggregateDailyCompliance(id=process.env.DIGEST_CANDIDATE_ID,now=new Date()){
  const person=await candidate(id);
  if(!person)throw failure('CANDIDATE','Select a valid candidate.');
  return buildDigest(await readAssessment(id),person.name,now);
}

async function telegram(method,body,config=credentials()){
  if(!validCredentials(config))throw failure('MISSING','Configure a valid Telegram bot token and chat ID.');
  let response,data;
  try{
    response=await fetch('https://api.telegram.org/bot'+config.token+'/'+method,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
      redirect:'error',signal:AbortSignal.timeout(10000)
    });
    data=await response.json();
  }catch{
    throw failure('UNCONFIRMED','Telegram did not confirm the request. Check the chat before retrying.',503);
  }
  if(!response.ok||data?.ok!==true){
    const code=data?.error_code||response.status;
    if(code===429)throw failure('LIMITED','Telegram rate limit reached. Try again later.',429);
    if(code===401||code===404)throw failure('TOKEN','Telegram rejected the bot token.');
    if(code===400||code===403)throw failure('CHAT','Check the chat ID and grant the bot access to the chat.');
    throw failure('UNCONFIRMED','Telegram did not confirm delivery. Check the destination.',503);
  }
  return data.result;
}

async function schedule(){
  if(temporary)return temporary.schedule;
  const saved=await preferences().findOne(settingsKey);
  if(saved)return saved;
  const candidateId=process.env.DIGEST_CANDIDATE_ID||'';
  const time=process.env.DIGEST_TIME||'21:00';
  return {candidateId,time:validTime(time)?time:'21:00',enabled:validCandidate(candidateId)&&validTime(time)};
}

export async function verifyTelegram(id,input={}){
  const replacing=Boolean(input.token||input.chatId);
  if(replacing && process.env.RBC_REVIEW==='1')throw failure('REVIEW','Use the standard server to configure real credentials.');
  if(replacing && (await schedule()).enabled)throw failure('ACTIVE','Pause the current schedule before changing its destination.');
  const config=replacing?{token:input.token?.trim?.(),chatId:input.chatId?.trim?.()}:credentials();
  try{
    const bot=await telegram('getMe',{},config);
    const chat=await telegram('getChat',{chat_id:config.chatId},config);
    if(!bot?.is_bot||!chat?.id)throw failure('CHAT','Could not verify the selected Telegram chat.');
    if(replacing)temporary={...config,schedule:{candidateId:id,enabled:false,time:'21:00'}};
    lastCheck={ok:true,at:new Date().toISOString(),bot:bot.username || 'Telegram bot'};
    return lastCheck;
  }catch(error){
    if(!replacing)lastCheck={ok:false,at:new Date().toISOString(),message:error.message};
    throw error;
  }
}

export async function updateSchedule(id,{enabled,time}){
  if(!validTime(time)||typeof enabled!=='boolean')throw failure('SCHEDULE','Choose a daily time in HH:mm format.');
  if(!await candidate(id))throw failure('CANDIDATE','Select a valid candidate.');
  if(enabled && (!validCredentials(credentials())||!lastCheck?.ok))
    throw failure('UNVERIFIED','Verify the bot and destination before enabling delivery.');
  const current=await schedule();
  if(current.enabled && current.candidateId!==id && await candidate(current.candidateId))
    throw failure('OTHER_CANDIDATE','Turn off the existing schedule under its candidate first.',409);
  const next={enabled,time,candidateId:id};
  if(temporary)temporary.schedule=next;
  else await preferences().updateOne(settingsKey,{$set:next},{upsert:true});
  return next;
}

function receiptId(id,day,config){
  return [id,day,config.chatId].join('/');
}
export async function telegramStatus(id){
  const config=credentials();
  const setting=await schedule();
  const assigned=setting.candidateId===id;
  const other=setting.enabled && !assigned?await candidate(setting.candidateId):null;
  const entry=await deliveries().findOne({_id:receiptId(id,dateKey(new Date()),config)});
  return {configured:validCredentials(config),lastCheck,temporary:Boolean(temporary),
    assigned:!setting.candidateId||assigned,canSend:assigned||(!temporary&&!setting.enabled),
    destination:config.chatId?'…'+config.chatId.slice(-4):null,timeZone:clockZone,
    // Keep Pause available when a saved schedule has lost its credentials.
    time:setting.time,enabled:Boolean(assigned&&setting.enabled),
    scheduledFor:other?.name||null,
    delivery:entry?{state:entry.state,at:entry.at}:null};
}

export async function sendDailyDigest({id,now=new Date(),manual=false,preview,verification}={}){
  const setting=await schedule();
  const config=credentials();
  // Check the time and choose the recipient from the same schedule snapshot.
  if(!manual && (!setting.enabled || setting.time!==timeKey(now)))return {success:false,reason:'NOT_DUE'};
  if(!validCredentials(config))throw failure('MISSING','Configure Telegram first.');
  if(manual && !lastCheck?.ok)throw failure('UNVERIFIED','Verify the bot first.');
  if(!manual)id=setting.candidateId;
  if(setting.candidateId && setting.candidateId!==id && (setting.enabled || temporary))
    throw failure('OTHER_CANDIDATE','Choose the candidate assigned to this destination.',409);
  const {day,text}=await aggregateDailyCompliance(id,now);
  if(manual && (preview!==text || !verification || lastCheck?.at!==verification))
    throw failure('PREVIEW','The digest changed. Refresh the preview before sending.',409);
  const key={_id:receiptId(id,day,config)};
  // A unique receipt protects both the scheduled and manual paths from double delivery.
  try{
    await deliveries().updateOne({...key,state:'failed'},{$set:{state:'sending',at:now}},{upsert:true});
  }catch(error){
    if(error.code===11000)throw failure('DUPLICATE','This digest was already sent or is awaiting confirmation.',409);
    throw error;
  }
  try{
    const sent=await telegram('sendMessage',{chat_id:config.chatId,text,link_preview_options:{is_disabled:true}},config);
    if(!Number.isInteger(sent?.message_id))throw failure('UNCONFIRMED','Telegram did not confirm delivery.',503);
    await deliveries().updateOne(key,{$set:{state:'sent',at:new Date(),messageId:sent.message_id}});
    return {success:true};
  }catch(error){
    const failed=['LIMITED','TOKEN','CHAT'].includes(error.code);
    await deliveries().updateOne(key,{$set:{state:failed?'failed':'unconfirmed',at:new Date()}});
    throw error;
  }
}

export async function runScheduledDigest(now=new Date()){
  return sendDailyDigest({now});
}
export async function scheduleEnabled(){
  const current=await schedule();
  return Boolean(current.enabled && validCredentials(credentials()) && await candidate(current.candidateId));
}
export function initCronJobs(){
  timer?.stop();
  timer=cron.schedule('* * * * *',async()=>{
    try{await runScheduledDigest();}
    catch(error){if(error.code!=='DUPLICATE')console.warn('[Telegram] Daily digest unavailable.',error.status||503);}
  },{timezone:clockZone,noOverlap:true});
  return timer;
}
