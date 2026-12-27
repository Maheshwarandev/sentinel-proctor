import express from 'express';
import {authorizeRoles} from '../middlewares/auth.js';
import {openAssessment} from '../controllers/syncController.js';
import {checkGemini,geminiStatus,GeminiError} from '../services/geminiClient.js';
import {aggregateDailyCompliance,sendDailyDigest,telegramStatus,updateSchedule,verifyTelegram} from '../services/cronService.js';

const router=express.Router();
router.use(authorizeRoles('admin'),openAssessment);

function handle(action){
  return async(req,res)=>{
    try{
      const result=await action(req.candidateId,req.body||{});
      res.json({success:true,...result});
    }catch(error){
      if(error instanceof GeminiError || (error.status && typeof error.code==='string'))
        return res.status(error instanceof GeminiError?400:error.status).json({success:false,code:error.code,message:error.message});
      res.status(503).json({success:false,message:'Provider status is unavailable. Try again.'});
    }
  };
}

router.get('/',handle(async id=>({
  review:process.env.RBC_REVIEW==='1',
  simulated:process.env.RBC_REVIEW==='1' && process.env.RBC_SIMULATED_PROVIDERS==='1',
  gemini:geminiStatus(),telegram:await telegramStatus(id),digest:await aggregateDailyCompliance(id)
})));
router.post('/gemini/check',handle(async(_id,input)=>({gemini:await checkGemini(input.apiKey)})));
router.post('/telegram/check',handle(async(id,input)=>({check:await verifyTelegram(id,input)})));
router.post('/telegram/schedule',handle(async(id,input)=>({schedule:await updateSchedule(id,input)})));
router.post('/telegram/send',handle(async(id,input)=>{
  if(input.confirm!==true) return Promise.reject(Object.assign(new Error('Confirm the preview before sending.'),{status:400,code:'CONFIRM'}));
  return sendDailyDigest({id,manual:true,preview:input.preview,verification:input.verification});
}));

export default router;
