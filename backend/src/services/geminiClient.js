import {ENV} from '../config/env.js';

const model = process.env.GEMINI_MODEL?.trim() || 'gemini-flash-lite-latest';
const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/';
const errors = {
  MISSING:'Set GEMINI_API_KEY to enable Google Gemini.',
  KEY_REJECTED:'Google rejected the API key. Check its permissions or replace it.',
  MODEL:'The selected model is unavailable. Check GEMINI_MODEL.',
  LIMITED:'Gemini quota or rate limit reached. Try again later.',
  UNAVAILABLE:'Gemini is unavailable. Try again later.',
  TIMEOUT:'The Gemini request timed out.',
  INVALID:'Gemini returned incomplete or invalid content.',
  REQUEST:'Gemini could not process this request.'
};

export class GeminiError extends Error {
  constructor(code,status) {
    super(errors[code]);
    this.code=code;
    this.status=status;
  }
}

let override='';
let lastCheck=null;
let retryAfter=0;
function effectiveKey(){
  const key=override || ENV.GEMINI_API_KEY.trim();
  return /YOUR_GEMINI_API_KEY|placeholder/i.test(key)?'':key;
}
export function geminiStatus(){
  return {model,keyConfigured:Boolean(effectiveKey()),runtimeOverride:Boolean(override),
    aiEngineAvailable:lastCheck?.ok===true, lastCheck};
}
const nonempty=(text,max=1500)=>typeof text==='string' && text.trim().length>0 && text.length<=max;
const choices=(options,index)=>Array.isArray(options) && options.length===4 &&
  options.every(v=>nonempty(v,500)) && new Set(options.map(v=>v.trim().toLowerCase())).size===4 &&
  Number.isInteger(index) && index>=0 && index<4;
const string={type:'STRING'};
const strings={type:'ARRAY',items:string};
const object=properties=>({type:'OBJECT',properties,required:Object.keys(properties)});
const schemas={
  feedback:object({strength:string,revision:string,exercise:string}),
  tutor:object({answer:string,exercise:string}),
  check:object({ready:{type:'BOOLEAN'}}),
  topic:object({title:string,category:string,description:string,points:strings}),
  quiz:{type:'ARRAY',items:object({text:string,options:strings,correctAnswerIndex:{type:'INTEGER'},category:string,explanation:string})},
  scenario:object({title:string,badge:string,emoji:string,scenario:string,diagnosticQuestion:string,
    options:strings,correctIndex:{type:'INTEGER'},explanation:string,collegeLifeRule:string})
};

function parse(kind,value){
  const invalid=()=>{throw new GeminiError('INVALID');};
  if(!value)return invalid();
  if(kind==='feedback'||kind==='tutor'){
    const fields=schemas[kind].required;
    if(!fields.every(key=>nonempty(value[key],2000)))return invalid();
    return Object.fromEntries(fields.map(key=>[key,value[key].trim()]));
  }
  if(kind==='check' && value.ready===true)return value;
  if(kind==='topic' && nonempty(value.title,180) && nonempty(value.category,100) && nonempty(value.description)
    && Array.isArray(value.points) && value.points.length===10 && value.points.every(p=>nonempty(p,600))){
    const points=value.points.map(p=>p.replace(/^\d+[.)]\s*/,'').trim());
    if(points.every(p=>p.length>5) && new Set(points.map(p=>p.toLowerCase())).size===10)return {...value,points};
  }
  if(kind==='quiz' && Array.isArray(value)){
    const items=value.filter(q=>nonempty(q?.text) && q.text.trim().length>=5 && choices(q.options,q.correctAnswerIndex)
      && nonempty(q.category,100) && nonempty(q.explanation));
    if(items.length)return items;
  }
  if(kind==='scenario' && choices(value.options,value.correctIndex) &&
    ['title','badge','emoji','scenario','diagnosticQuestion','explanation','collegeLifeRule'].every(k=>nonempty(value[k])))return value;
  return invalid();
}

async function generate(kind,prompt,maxOutputTokens,key){
  if(!key)throw new GeminiError('MISSING');
  if(!/^[a-zA-Z0-9._-]{1,100}$/.test(model))throw new GeminiError('MODEL');
  try{
    const res=await fetch(endpoint+model+':generateContent',{
      method:'POST',signal:AbortSignal.timeout(kind==='check'?12000:20000),redirect:'error',
      headers:{'Content-Type':'application/json','x-goog-api-key':key},
      body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{
        responseMimeType:'application/json',responseSchema:schemas[kind],maxOutputTokens,temperature:kind==='check'?0:0.8
      }})
    });
    const payload=await res.json().catch(()=>null);
    if(!res.ok){
      const code=res.status===401 || res.status===403 || payload?.error?.details?.some?.(v=>v.reason==='API_KEY_INVALID')
        ?'KEY_REJECTED':res.status===429?'LIMITED':res.status===404?'MODEL':res.status>=500?'UNAVAILABLE':'REQUEST';
      throw new GeminiError(code,res.status);
    }
    const candidate=payload?.candidates?.[0];
    if(candidate?.finishReason && candidate.finishReason!=='STOP')throw new GeminiError('INVALID');
    const text=candidate?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('');
    if(!text)throw new GeminiError('INVALID');
    let result;
    try{result=JSON.parse(text);}catch{throw new GeminiError('INVALID');}
    return parse(kind,result);
  }catch(error){
    if(error instanceof GeminiError)throw error;
    throw new GeminiError(['AbortError','TimeoutError'].includes(error.name)?'TIMEOUT':'UNAVAILABLE');
  }
}
function record(error){
  lastCheck={ok:!error,at:new Date().toISOString(),code:error?.code||'OK',message:error?.message||'Gemini responded successfully.'};
  retryAfter=error?Date.now()+(error.code==='KEY_REJECTED'?300000:60000):0;
}

// Verify an API key before replacing a working server-session override.
export async function checkGemini(apiKey){
  const replacing=apiKey!==undefined;
  if(replacing && process.env.RBC_REVIEW==='1')throw new GeminiError('REQUEST');
  if(replacing && (typeof apiKey!=='string'||!apiKey.trim()||apiKey.length>512||/\s/.test(apiKey.trim())))
    throw new GeminiError('KEY_REJECTED');
  const key=replacing?apiKey.trim():effectiveKey();
  try{
    await generate('check','Return a JSON object with ready set to true.',1024,key);
    if(replacing)override=key;
    record(null);
    return geminiStatus();
  }catch(error){
    if(key===effectiveKey())record(error);
    throw error;
  }
}

export async function geminiJSON(kind,prompt,maxTokens=4096,{strict=false}={}){
  const key=effectiveKey();
  if(!strict && (!key||Date.now()<retryAfter))return null;
  try{
    const data=await generate(kind,prompt,maxTokens,key);
    if(key===effectiveKey())record(null);
    return {parsed:data,modelUsed:model};
  }catch(error){
    if(key===effectiveKey())record(error);
    if(strict)throw error;
    return null;
  }
}
