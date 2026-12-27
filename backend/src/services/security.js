import { TOTP, Secret } from 'otpauth';
import nodemailer from 'nodemailer';

export function acceptOtp(account, token) {
  if (!account.mfaSecret || typeof token !== 'string' || !/^\d{6}$/.test(token)) return false;
  const totp = new TOTP({secret: Secret.fromBase32(account.mfaSecret)});
  return totp.validate({token,window:1}) !== null;
}

export function emailEnabled(){
  return process.env.RBC_REVIEW!=='1' && !!process.env.SMTP_URL && !!process.env.SMTP_FROM;
}

export async function emailAccount(address,subject,text) {
  if (!emailEnabled()) throw new Error('Email is disabled');
  const transport=nodemailer.createTransport(process.env.SMTP_URL);
  return transport.sendMail({from:process.env.SMTP_FROM,to:address,subject,text,
    disableFileAccess:true,disableUrlAccess:true});
}

// Limit sensitive requests on this single API instance.
const limits=new Map();
export function allowed(bucket,max=6,period=60000) {
  const now=Date.now();
  for(const [key,record] of limits) if(record.until<=now)limits.delete(key);
  if(!limits.has(bucket))limits.set(bucket,{count:0,until:now+period});
  return ++limits.get(bucket).count<=max;
}
