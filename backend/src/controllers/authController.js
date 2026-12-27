import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { getIsConnected } from '../config/db.js';
import { acceptOtp } from '../services/security.js';
import { logAction } from '../services/management.js';

const attempts = new Map();
export async function login(req,res){
  const {email,password}=req.body;
  const secret=process.env.JWT_SECRET;
  if(!secret || secret.length<32 || !getIsConnected()) return res.status(503).json({message:'Configure the database and session signing key.'});
  const now=Date.now();
  for(const [ip,limit] of attempts) if(limit.until<=now) attempts.delete(ip);
  const limit=attempts.get(req.ip)||{count:0,until:now+60000};
  attempts.set(req.ip,limit);
  if(++limit.count>10) return res.status(429).json({message:'Try again in one minute.'});
  try{
    const account=typeof email==='string' && await User.findOne({email:email.trim().toLowerCase()}).select('+mfaSecret');
    if(!account || account.suspended || typeof password!=='string' || Buffer.byteLength(password)>72 || !await bcrypt.compare(password,account.password))
      return res.status(401).json({message:'Check email and password.'});
    if(account.mfaSecret && !acceptOtp(account,req.body.otp))
      return res.status(401).json({mfa:true,message:'Enter a current authenticator code.'});
    attempts.delete(req.ip);
    await logAction(account,'Signed in','Workspace');
    return issueSession(req,res,account);
  }catch{res.status(503).json({message:'Login unavailable.'})}
}

export function issueSession(req,res,account) {
  const id=String(account._id || account.id);
  const token=jwt.sign({id,v:account.sessionVersion||0},process.env.JWT_SECRET,{expiresIn:'8h'});
  res.cookie('proctor',token,{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',maxAge:28800000,path:'/api'});
  return res.json({user:{id,name:account.name,email:account.email,role:account.role}});
}
export async function register(req,res){
  const {email,password,name,role}=req.body;
  if(typeof name!=='string'||!name.trim()||typeof email!=='string'||!/^\S+@\S+\.\S+$/.test(email)||
     typeof password!=='string'||password.length<12||Buffer.byteLength(password)>72||!['admin','brother'].includes(role))
    return res.status(400).json({message:'Check name, email, role and password (12 characters minimum, 72 bytes maximum).'});
  try{
    const user=await User.create({name:name.trim(),email:email.toLowerCase(),password:await bcrypt.hash(password,12),role});
    await logAction(req.user,'Created account',user.name);
    res.status(201).json({id:user.id,name:user.name,role:user.role});
  }catch{res.status(409).json({message:'Could not create account. Check for duplicate email.'})}
}
export function getMe(req,res){
  const {id,_id,name,email,role}=req.user;
  res.set('Cache-Control','no-store').json({user:{id,_id,name,email,role}});
}
