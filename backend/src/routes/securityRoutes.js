import express from 'express';
import {randomBytes,createHash} from 'node:crypto';
import bcrypt from 'bcryptjs';
import {Secret} from 'otpauth';
import {User} from '../models/User.js';
import {auth} from '../middlewares/auth.js';
import {issueSession} from '../controllers/authController.js';
import {acceptOtp,emailAccount,emailEnabled,allowed} from '../services/security.js';
import {logAction} from '../services/management.js';

const router=express.Router();
const handler=fn=>async(req,res)=>{
  res.set('Cache-Control','no-store');
  try{await fn(req,res)}
  catch {res.status(503).json({message:'Could not complete this account request.'})}
};
const digest=value=>createHash('sha256').update(value).digest('hex');
const recovery=()=>User.db.collection('password_recovery');
const valid=password=>typeof password==='string' && password.length>=12 && Buffer.byteLength(password)<=72;
const retry=res=>res.status(429).json({message:'Please wait before trying again.'});
const expired=res=>res.status(400).json({message:'The code is invalid or expired. Request another.'});

router.post('/forgot',handler(async(req,res)=>{
  if(!emailEnabled())return res.status(503).json({message:'Password recovery requires email on the standard server.'});
  const email=String(req.body.email||'').trim().toLowerCase().slice(0,254);
  if(!allowed('forgot:'+req.ip,5)||!allowed('email:'+digest(email),2,600000))return retry(res);
  res.json({message:'If the address is registered, check your inbox for a reset code.'});
  try {
    const user=await User.findOne({email,suspended:{$ne:true}});
    if(!user)return;
    const code=randomBytes(24).toString('hex');
    await recovery().updateOne({_id:user.id},{$set:{code:digest(code),expiresAt:new Date(Date.now()+900000),
      version:user.sessionVersion||0}},{upsert:true});
    await emailAccount(email,'Sentinel Proctor password reset','Your single-use code expires in 15 minutes.\n\n'+code+'\n\nIgnore this message if you did not request it.');
  } catch {console.warn('Password recovery email unavailable.')}
}));
router.post('/reset',handler(async(req,res)=>{
  if(!allowed('reset:'+req.ip))return retry(res);
  const {code,password}=req.body;
  if(!valid(password))return res.status(400).json({message:'Use 12 characters or more, up to 72 bytes.'});
  if(typeof code!=='string'||!/^[a-f0-9]{48}$/.test(code))return expired(res);
  const request=await recovery().findOneAndDelete({code:digest(code),expiresAt:{$gt:new Date()}},{includeResultMetadata:false});
  if(!request)return expired(res);
  const user=await User.findOneAndUpdate({_id:request._id,$expr:{$eq:[{$ifNull:['$sessionVersion',0]},request.version]}},
    {$set:{password:await bcrypt.hash(password,12)},$inc:{sessionVersion:1},$unset:{mfaPending:1}});
  if(!user)return expired(res);
  await logAction(user,'Reset password','Workspace');
  res.json({message:'Password updated. Sign in again.'});
}));
router.use(auth);
router.post('/refresh',handler(async(req,res)=>{
  if(req.get('X-Account-Id')!==req.user.id)return res.sendStatus(403);
  issueSession(req,res,req.user);
}));
router.post('/credentials',handler(async(req,res)=>{
  if(!allowed('security:'+req.user.id,8))return retry(res);
  const {action,password,otp,newPassword}=req.body;
  const account=await User.findById(req.user.id).select('+mfaSecret +mfaPending');
  if(!account||typeof password!=='string'||Buffer.byteLength(password)>72||!await bcrypt.compare(password,account.password)
     ||(account.mfaSecret&&!acceptOtp(account,otp)))
    return res.status(400).json({message:'Check the current password and authenticator code.'});
  if(action==='setup'&&!account.mfaSecret){
    const key=new Secret({size:20}).base32;
    await User.updateOne({_id:account._id},{$set:{mfaPending:key}});
    return res.json({key});
  }
  const update={$inc:{sessionVersion:1},$unset:{mfaPending:1}};
  if(action==='enable'&&!account.mfaSecret&&acceptOtp({mfaSecret:account.mfaPending},otp)){
    update.$set={mfaSecret:account.mfaPending};
  }else if(action==='disable'&&account.mfaSecret)update.$unset.mfaSecret=1;
  else if(action==='password'&&valid(newPassword))update.$set={password:await bcrypt.hash(newPassword,12)};
  else return res.status(400).json({message:'Check the code or the new password length.'});
  const changed=await User.findOneAndUpdate({_id:account._id,$expr:{$eq:[{$ifNull:['$sessionVersion',0]},req.user.sessionVersion||0]}},update,{new:true});
  if(!changed)return res.sendStatus(409);
  await logAction(changed,'Updated account security',action);
  issueSession(req,res,changed);
}));
export default router;
