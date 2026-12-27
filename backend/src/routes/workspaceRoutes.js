import express from 'express';
import {randomUUID} from 'node:crypto';
import {v2 as cloudinary} from 'cloudinary';
import {User} from '../models/User.js';
import {openAssessment} from '../controllers/syncController.js';
import {authorizeRoles} from '../middlewares/auth.js';
import {logAction} from '../services/management.js';
import {allowed,emailAccount,emailEnabled} from '../services/security.js';
import {geminiJSON,geminiStatus} from '../services/geminiClient.js';

const router=express.Router();
const collection=name=>User.db.collection(name);
const profiles=()=>collection('workspace_profiles');
const events=()=>collection('workspace_events');
const usage=()=>collection('workspace_usage');
const cloudReady=()=>process.env.RBC_REVIEW!=='1' && !!process.env.CLOUDINARY_URL;
const text=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
const check=(v,message,status=400)=>{if(!v)throw Object.assign(new Error(message),{workspaceStatus:status})};
const route=fn=>async(req,res)=>{
  try{res.set('Cache-Control','no-store').json(await fn(req))}
  catch(e){res.status(e.workspaceStatus||503).json({message:e.workspaceStatus?e.message:'Unable to complete this request. Try again.'})}
};
const admin=authorizeRoles('admin');
const utcDay=()=>new Date().toISOString().slice(0,10);
const dailyKey=req=>({_id:req.user.id+'/'+utcDay()});
router.get('/profile',route(async req=>{
  const user=await User.findById(req.user.id).select('+mfaSecret');
  const own=await profiles().findOne({_id:req.user.id});
  const brand=await profiles().findOne({_id:'brand'});
  return {name:user.name,email:user.email,mfa:Boolean(user.mfaSecret),accent:own?.accent||'indigo',
    language:own?.language||'en',brand:brand?.name||'Sentinel Proctor',emailReady:emailEnabled(),
    cloudReady:cloudReady(),tutorReady:geminiStatus().keyConfigured,used:(await usage().findOne(dailyKey(req)))?.requests||0};
}));
router.post('/profile',route(async req=>{
  const {accent,language}=req.body;
  const name=text(req.body.name,70);
  check(name && ['en','ta'].includes(language) && ['indigo','blue','teal','violet','rose'].includes(accent),'Check your name and preferences.');
  await User.updateOne({_id:req.user.id},{$set:{name}});
  await profiles().updateOne({_id:req.user.id},{$set:{accent,language}},{upsert:true});
  if(req.user.role==='admin' && text(req.body.brand,44))await profiles().updateOne({_id:'brand'},{$set:{name:text(req.body.brand,44)}},{upsert:true});
  await logAction(req.user,'Updated workspace preferences','Profile');
  return {success:true};
}));

router.use(openAssessment);
router.get('/calendar',route(async req=>({
  events:await events().find({candidate:req.candidateId}).sort({date:1}).toArray()
})));
router.post('/calendar',route(async req=>{
  const title=text(req.body.title,120),date=text(req.body.date,10);
  check(title&&/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().startsWith(date),'Enter a title and valid date.');
  const record={_id:randomUUID(),candidate:req.candidateId,owner:req.user.id,title,date,done:false};
  await events().insertOne(record);
  await logAction(req.user,'Created task',record._id);
  return record;
}));
for(const method of ['patch','delete'])router[method]('/calendar/:id',route(async req=>{
  const filter={_id:req.params.id,candidate:req.candidateId};
  if(method==='delete'&&req.user.role!=='admin')filter.owner=req.user.id;
  const result=method==='delete'?await events().deleteOne(filter):await events().updateOne(filter,{$set:{done:req.body.done===true}});
  check(result.matchedCount||result.deletedCount,'Task unavailable or protected.',404);
  await logAction(req.user,method==='delete'?'Removed task':'Updated task',req.params.id);
  return {success:true};
}));

router.post('/tutor',route(async req=>{
  const question=text(req.body.question,600);
  check(question&&req.body.consent===true,'Confirm that the study question can be sent to Gemini.');
  check(geminiStatus().keyConfigured,'Gemini is unavailable. Use the local study plan.',503);
  check(allowed('tutor:'+req.user.id,4),'Try again in one minute.',429);
  const key=dailyKey(req);
  await usage().updateOne(key,{$setOnInsert:{requests:0}},{upsert:true});
  const claim=await usage().updateOne({...key,requests:{$lt:20}},{$inc:{requests:1}});
  check(claim.matchedCount,'Daily limit of 20 tutor requests reached.',429);
  const result=await geminiJSON('tutor','Tutor a student in writing, English, typing or computing. Provide a short explanation and a practice exercise. Do not solve graded assessments. Study question: '+question,2048);
  check(result,'Gemini is unavailable. Your local study plan still works.',503);
  return {...result.parsed,used:(await usage().findOne(key)).requests};
}));

router.post('/email',admin,route(async req=>{
  check(req.body.confirm===true && emailEnabled(),'Set up SMTP and confirm the email first.');
  check(allowed('report:'+req.user.id,3),'Please wait before sending again.',429);
  const student=await User.findById(req.candidateId).select('email');
  const lines=req.sync.tasks.map((task,i)=>'Module '+(i+1)+' · '+task.status);
  await emailAccount(student.email,'Your assessment update',lines.join('\n')+'\n\nSign in to review the details.');
  await logAction(req.user,'Sent progress email',req.candidateId);
  return {success:true};
}));

// Only a supervisor can explicitly archive a normalized page. Originals and EXIF stay local.
router.post('/backup',admin,route(async req=>{
  const hash=text(req.body.hash,64);
  check(req.body.confirm===true && cloudReady() && /^[a-f0-9]{64}$/.test(hash),'Check the Cloudinary configuration and page selection.');
  const photo=await collection('writing_photos').findOne({_id:req.candidateId+':'+hash,expiresAt:{$exists:false}});
  check(photo,'Page unavailable.',404);
  cloudinary.config({secure:true});
  const result=await new Promise((resolve,reject)=>{
    cloudinary.uploader.upload_stream({type:'authenticated',resource_type:'image',public_id:'rbc/'+req.candidateId+'/'+hash,overwrite:false},
      (err,asset)=>err?reject(err):resolve(asset)).end(photo.preview.buffer);
  });
  check(result?.public_id,'Upload did not complete.',503);
  await logAction(req.user,'Archived normalized page',req.candidateId);
  return {success:true};
}));
export default router;
