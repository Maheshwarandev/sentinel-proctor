import express from 'express';
import {assignWritingTopic} from '../services/dailyWritingTopicService.js';
import { 
  getTasks, 
  getTaskById, 
  createTask, 
  getDailyWritingTopic, 
  generateNewWritingTopic, 
  getGeminiTopicConfig, 
  updateGeminiKey,
  getCollegeCases,
  generateCollegeCase
} from '../controllers/taskController.js';

import {authorizeRoles} from '../middlewares/auth.js';
const admin=authorizeRoles('admin');
const router = express.Router();

router.get('/daily-writing-topic', getDailyWritingTopic);
router.post('/daily-writing-topic/generate', admin, generateNewWritingTopic);
router.post('/daily-writing-topic/select',admin,async(req,res)=>{
  try{
    const topic=await assignWritingTopic(req.body);
    if(!topic)return res.status(400).json({message:'Choose a complete ten-point writing assignment.'});
    res.json({success:true,topic});
  }catch{res.status(503).json({message:'Unable to save the assignment.'});}
});
router.get('/daily-writing-topic/status', admin, getGeminiTopicConfig);
router.post('/gemini-key', admin, updateGeminiKey);
router.get('/module4/cases', getCollegeCases);
router.post('/module4/generate-case', generateCollegeCase);
router.get('/', getTasks);
router.get('/:id', getTaskById);
router.post('/', admin, createTask);

export default router;
