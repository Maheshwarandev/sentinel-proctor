import jwt from 'jsonwebtoken';
import {User} from '../models/User.js';

export async function auth(req,res,next){
  try{
    const cookie=req.headers.cookie?.split(/;\s*/).find(v=>v.startsWith('proctor='));
    const token=cookie?.slice(8)||req.get('Authorization')?.replace(/^Bearer /,'');
    if(!token||!(process.env.JWT_SECRET?.length>=32))throw new Error();
    const claims=jwt.verify(token,process.env.JWT_SECRET,{algorithms:['HS256']});
    const user=await User.findById(claims.id).select('name role email sessionVersion suspended').lean();
    if(!user||user.suspended||(claims.v||0)!==(user.sessionVersion||0))throw new Error();
    req.sessionExp=claims.exp;
    req.sessionIat=claims.iat;
    // Keep scoped accounts out of the legacy, student-only assessment and sync APIs.
    if(!['admin','brother','worker','candidate'].includes(user.role)){
      const route=req.originalUrl.split('?')[0];
      const shared=/^\/api\/(?:auth\/me|security|workspace\/profile|management)(?:\/|$)/.test(route);
      const trainer=user.role==='trainer' && /^\/api\/exams(?:\/|$)/.test(route);
      if(!shared&&!trainer)return res.status(403).json({message:'This page requires additional access.'});
    }
    req.user={...user,id:String(user._id)};
    return next();
  }catch{return res.status(401).json({message:'Sign in to continue.'})}
}

export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden. Role '${req.user?.role || 'unknown'}' not authorized for this operation.`
      });
    }
    next();
  };
};
