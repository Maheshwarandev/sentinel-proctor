import mongoose from 'mongoose';
import { User } from '../models/User.js';

export const learners=['brother','worker','candidate'];
export const delegates=['parent','supervisor','trainer'];
export const roles=['brother','org-admin',...delegates];

const teamSchema=new mongoose.Schema({
  name: {type:String,required:true},
  type: {type:String,enum:['Team','Batch'],required:true},
  members: {type:[String],default:[]}
},{timestamps:true});
teamSchema.index({type:1,name:1},{unique:true,collation:{locale:'en',strength:2}});
export const Team=mongoose.models.WorkspaceTeam||mongoose.model('WorkspaceTeam',teamSchema);

// Only pass descriptive metadata. Never include request bodies, tokens or assessment content.
export async function logAction(actor,action,target){
  try{
    await User.db.collection('workspace_audit').insertOne({
      at:new Date(), actorId:String(actor.id||actor._id),
      actor:actor.name, role:actor.role, action:String(action).slice(0,100),
      target:String(target).slice(0,180)
    });
  }catch{console.warn('[audit] Could not record an event.');}
}

// Re-resolve dynamic membership on every authorized read, including exam authoring.
export async function assignedLearners(id){
  const actor=await User.findById(id).select('role assignedTeams assignedLearners suspended').lean();
  if(!actor||actor.suspended||!delegates.includes(actor.role))return [];
  const ids=new Set(actor.assignedLearners||[]);
  if(actor.role!=='parent' && actor.assignedTeams?.length){
    const teams=await Team.find({_id:{$in:actor.assignedTeams}}).select('members').lean();
    for(const team of teams)for(const member of team.members)ids.add(member);
  }
  if(!ids.size)return [];
  const existing=await User.find({_id:{$in:[...ids]},role:{$in:learners},suspended:{$ne:true}}).select('_id').lean();
  return existing.map(u=>String(u._id));
}

export function invalid(message,status=400){
  throw Object.assign(new Error(message),{managementStatus:status});
}

export function validateAccounts(accounts,role,actorRole){
  if(!roles.includes(role)||!(actorRole==='admin'||(actorRole==='org-admin'&&role==='brother')))
    invalid('This role cannot be created here.',403);
  if(!Array.isArray(accounts)||!accounts.length||accounts.length>25)
    invalid('Add between 1 and 25 accounts per import.');
  const emails=new Set();
  return accounts.map((account,i)=>{
    const name=typeof account?.name==='string'?account.name.trim():'';
    const email=typeof account?.email==='string'?account.email.trim().toLowerCase():'';
    const password=account?.password;
    if(!name || name.length>100 || email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
       typeof password!=='string' || password.trim().length<12 || Buffer.byteLength(password)>72)
      invalid('Check name, email and password on row '+(i+1)+'. Passwords need 12 characters and at most 72 bytes.');
    if(emails.has(email))invalid('Duplicate email on row '+(i+1)+'.');
    emails.add(email);
    return {name,email,password,role};
  });
}

export function validIds(input){
  if(!Array.isArray(input)||input.length>1000||input.some(id=>typeof id!=='string'||!/^[a-f0-9]{24}$/.test(id)))
    invalid('Choose valid directory entries.');
  return [...new Set(input)];
}

export function summarize(tasks=[],supervisor=false){
  return tasks.map(task=>{
    const {id,moduleId,status,submittedAt,quizScore,totalQuestions,masteryPercent}=task;
    const summary={id,moduleId,status,submittedAt,quizScore,totalQuestions,masteryPercent};
    if(supervisor && status==='SUBMITTED'){
      summary.text=task.submissionText||'';
      summary.pages=(task.images||[]).map(p=>p.sha256).filter(Boolean);
      summary.wpm=task.telemetry?.wpm;
    }
    return summary;
  });
}
