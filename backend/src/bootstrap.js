import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {connectDB,getIsConnected} from './config/db.js';
import {User} from './models/User.js';

const {SUPERVISOR_EMAIL:email,SUPERVISOR_PASSWORD:password}=process.env;
if(!/^\S+@\S+\.\S+$/.test(email||'') || !password || password.length<12 || Buffer.byteLength(password)>72)
  throw new Error('Set SUPERVISOR_EMAIL and SUPERVISOR_PASSWORD (12 characters minimum, 72 bytes maximum).');
await connectDB();
try{
  if(!getIsConnected())throw new Error('MongoDB unavailable');
  if(await User.exists({role:'admin'}))throw new Error('A supervisor already exists');
  await User.create({name:'Supervisor',role:'admin',email:email.toLowerCase(),password:await bcrypt.hash(password,12)});
}finally{await mongoose.disconnect()}
