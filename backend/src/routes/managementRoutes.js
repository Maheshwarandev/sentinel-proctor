import express from 'express';
import bcrypt from 'bcryptjs';
import {User} from '../models/User.js';
import {authorizeRoles} from '../middlewares/auth.js';
import {readAssessment,setTaskVerdictSync} from '../controllers/syncController.js';
import {
  Team,learners,delegates,assignedLearners,logAction,invalid,validIds,validateAccounts,summarize
} from '../services/management.js';

const router=express.Router();
const managers=authorizeRoles('admin','org-admin');
const admin=authorizeRoles('admin');
const studentFilter={role:{$in:learners}};
router.use((req,res,next)=>{
  res.set('Cache-Control','private, no-store');
  if(req.get('X-Account-Id') && req.get('X-Account-Id')!==req.user.id)return res.sendStatus(403);
  next();
});
function handle(action){
  return async(req,res)=>{
    try{
      const data=await action(req,res);
      if(!res.headersSent)res.json(data);
    }catch(e){
      if(res.headersSent)return;
      if(e.managementStatus)return res.status(e.managementStatus).json({message:e.message});
      if(e.code===11000)return res.status(409).json({message:'This email or group name already exists.'});
      return res.status(503).json({message:'Directory unavailable. Refresh and try again.'});
    }
  };
}

router.get('/directory',managers,handle(async req=>{
  const [users,teams]=await Promise.all([
    User.find(req.user.role==='admin'?{}:studentFilter)
      .select('name email role suspended assignedLearners assignedTeams createdAt').sort({name:1}).lean(),
    Team.find().sort({name:1}).lean()
  ]);
  return {users,teams};
}));

router.post('/users',managers,handle(async req=>{
  const rows=validateAccounts(req.body.accounts,req.body.role,req.user.role);
  const used=await User.exists({email:{$in:rows.map(row=>row.email)}});
  if(used)invalid('One or more email addresses already exist. No accounts imported.',409);
  const created=[];
  // Sequential hashes keep large imports from starting dozens of parallel hash jobs.
  for(const row of rows){
    try{
      const user=await User.create({...row,password:await bcrypt.hash(row.password,12)});
      created.push(user.id);
      await logAction(req.user,'Created '+row.role+' account',user.name);
    }catch{
      invalid('Import stopped on row '+(created.length+1)+'. '+created.length+' accounts created. Refresh before retrying.',409);
    }
  }
  return {created};
}));

router.patch('/users/:id/status',managers,handle(async req=>{
  const id=validIds([req.params.id])[0];
  const {suspended}=req.body;
  if(typeof suspended!=='boolean')invalid('Choose an account status.');
  const allowed=req.user.role==='admin'?[...learners,...delegates,'org-admin']:learners;
  const user=await User.findOneAndUpdate({_id:id,role:{$in:allowed}},
    {$set:{suspended},$inc:{sessionVersion:1}}).select('name');
  if(!user)invalid('This account cannot be changed.',403);
  await logAction(req.user,suspended?'Suspended account':'Restored account',user.name);
  return {success:true};
}));

async function studentIds(input){
  const ids=validIds(input);
  if(await User.countDocuments({...studentFilter,_id:{$in:ids}})!==ids.length)
    invalid('Some students no longer exist. Refresh and try again.');
  return ids;
}

router.put('/users/:id/access',admin,handle(async req=>{
  const id=validIds([req.params.id])[0];
  const assignedLearners=await studentIds(req.body.learners);
  const assignedTeams=validIds(req.body.teams);
  const role=req.body.role;
  if(!delegates.includes(role) || (role==='parent' && assignedTeams.length))invalid('Parents need individual student assignments.');
  if(await Team.countDocuments({_id:{$in:assignedTeams}})!==assignedTeams.length)invalid('Refresh the team list.');
  const user=await User.findOneAndUpdate({_id:id,role:{$in:delegates}},
    {$set:{assignedLearners,assignedTeams,role},$inc:{sessionVersion:1}}).select('name');
  if(!user)invalid('Choose a trainer, supervisor or parent.');
  await logAction(req.user,'Updated '+role+' access',user.name+' · '+assignedLearners.length+' students, '+assignedTeams.length+' groups');
  return {success:true};
}));

async function saveTeam(req){
  const {type,members}=req.body;
  const name=typeof req.body.name==='string'?req.body.name.trim():'';
  if(!name||name.length>80||!['Team','Batch'].includes(type))invalid('Enter a group name of up to 80 characters.');
  const fields={type,name,members:await studentIds(members)};
  const team=req.params.id?
    await Team.findByIdAndUpdate(validIds([req.params.id])[0],{$set:fields},{new:true}):
    await Team.create(fields);
  if(!team)invalid('Group no longer available.',404);
  await logAction(req.user,req.params.id?'Updated '+type:'Created '+type,name+' · '+team.members.length+' students');
  return {id:team.id};
}
router.post('/teams',managers,handle(saveTeam));
router.put('/teams/:id',managers,handle(saveTeam));
router.delete('/teams/:id',managers,handle(async req=>{
  const id=validIds([req.params.id])[0];
  const team=await Team.findByIdAndDelete(id);
  if(!team)invalid('Group no longer available.',404);
  await User.updateMany({assignedTeams:id},{$pull:{assignedTeams:id}});
  await logAction(req.user,'Removed '+team.type,team.name);
  return {success:true};
}));

router.get('/audit',admin,handle(async()=>{
  const events=await User.db.collection('workspace_audit').find({}).sort({_id:-1}).limit(200).toArray();
  return {events};
}));

router.get('/progress',authorizeRoles(...delegates),handle(async req=>{
  const ids=await assignedLearners(req.user.id);
  const supervisor=req.user.role==='supervisor';
  const projection={'tasks.id':1,'tasks.moduleId':1,'tasks.status':1,'tasks.submittedAt':1,
    'tasks.quizScore':1,'tasks.totalQuestions':1,'tasks.masteryPercent':1};
  if(supervisor)Object.assign(projection,{'tasks.submissionText':1,'tasks.images.sha256':1,'tasks.telemetry.wpm':1});
  const [students,records]=await Promise.all([
    User.find({_id:{$in:ids},...studentFilter}).select('name').sort({name:1}).lean(),
    User.db.collection('candidate_assessments').find({_id:{$in:ids}},{projection}).toArray()
  ]);
  const byId=new Map(records.map(r=>[r._id,r.tasks]));
  return {students:students.map(s=>({...s,tasks:summarize(byId.get(String(s._id)),supervisor)}))};
}));

async function assignedRecord(req){
  const id=req.params.id;
  if(!(await assignedLearners(req.user.id)).includes(id))invalid('Student not assigned.',403);
  const record=await readAssessment(id);
  if(!record)invalid('No assessment yet.',404);
  return record;
}
router.get('/progress/:id/photo/:digest',authorizeRoles('supervisor'),handle(async(req,res)=>{
  const record=await assignedRecord(req);
  const {id,digest}=req.params;
  if(!/^[a-f0-9]{64}$/.test(digest)||!record.tasks.some(t=>t.status==='SUBMITTED'&&t.images?.some(p=>p.sha256===digest)))
    invalid('Page unavailable.',404);
  const photo=await User.db.collection('writing_photos').findOne({_id:id+':'+digest,expiresAt:{$exists:false}});
  if(!photo)invalid('Page unavailable.',404);
  res.set('X-Content-Type-Options','nosniff').type('image/jpeg').send(photo.preview.buffer);
}));
router.post('/progress/:id/review',authorizeRoles('supervisor'),handle(async(req,res)=>{
  const {taskId,submittedAt,verdict,auditorNotes}=req.body;
  if(typeof auditorNotes!=='string'||auditorNotes.length>2000)invalid('Keep notes within 2000 characters.');
  req.sync=await assignedRecord(req);
  if(!req.sync.tasks.some(t=>t.id===taskId&&t.submittedAt===submittedAt&&t.status==='SUBMITTED'))
    invalid('The submission changed. Refresh before reviewing.',409);
  req.candidateId=req.params.id;
  req.previousVersion=req.sync.version;
  // Reuse the existing atomic verdict and archive workflow.
  await setTaskVerdictSync(req,res);
  if(res.statusCode===200)await logAction(req.user,'Review '+verdict,req.params.id+' · '+taskId);
}));

export default router;
