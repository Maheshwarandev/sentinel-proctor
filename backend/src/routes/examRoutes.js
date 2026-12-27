import express from 'express';
import { randomUUID } from 'node:crypto';
import { User } from '../models/User.js';
import { authorizeRoles } from '../middlewares/auth.js';
import { assignedLearners, logAction } from '../services/management.js';
import { ExamError, validateQuestion, validateExam, gradeExam, presentExam } from '../services/exams.js';

const router = express.Router();
const staff = authorizeRoles('admin', 'trainer');
const learnerRoles = ['brother', 'worker', 'candidate'];
const questions = () => User.db.collection('assessment_questions');
const exams = () => User.db.collection('assigned_exams');
const missing = () => new ExamError('Record not found.', 404);

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (req.get('X-Account-Id') && req.get('X-Account-Id') !== req.user.id)
    return res.status(403).json({message: 'Account changed. Refresh to continue.'});
  next();
});

function route(work) {
  return async (req, res) => {
    try {
      const result = await work(req, req.body || {});
      res.json({success:true, ...result});
    } catch (error) {
      if (error instanceof ExamError)
        return res.status(error.status).json({success:false, message:error.message});
      res.status(503).json({success:false, message:'Exam data is temporarily unavailable. Refresh to retry.'});
    }
  };
}

// Each author has a private question bank. Publishing takes a complete, immutable copy.
router.get('/bank', staff, route(async req => {
  const rows = await questions().find({authorId:req.user.id}).sort({updatedAt:-1}).toArray();
  return {questions: rows.map(({_id, authorId, ...question}) => ({id:_id, ...question}))};
}));

router.post('/bank', staff, route(async (req, body) => {
  const question = validateQuestion(body);
  const id = randomUUID();
  await questions().insertOne({...question, _id:id, authorId:req.user.id, updatedAt:new Date()});
  await logAction(req.user, 'Question created', question.category);
  return {id};
}));

router.put('/bank/:id', staff, route(async (req, body) => {
  const question = validateQuestion(body);
  const updated = await questions().updateOne({_id:req.params.id, authorId:req.user.id},
    {$set:{...question, updatedAt:new Date()}});
  if (!updated.matchedCount) throw missing();
  await logAction(req.user, 'Question edited', question.category);
}));

router.delete('/bank/:id', staff, route(async req => {
  const removed = await questions().deleteOne({_id:req.params.id, authorId:req.user.id});
  if (!removed.deletedCount) throw missing();
  await logAction(req.user, 'Question removed', req.params.id);
}));

router.use(authorizeRoles('admin', 'trainer', ...learnerRoles));
router.use(async (req, res, next) => {
  const requested = req.get('X-Candidate-Id');
  const learner = learnerRoles.includes(req.user.role);
  const candidateId = learner ? req.user.id : requested;
  if (learner && requested && requested !== candidateId) return res.sendStatus(403);
  if (!candidateId || !/^[a-f0-9]{24}$/.test(candidateId))
    return res.status(400).json({message:'Choose a candidate.'});
  try {
    if (req.user.role === 'trainer' && !(await assignedLearners(req.user.id)).includes(candidateId))
      return res.sendStatus(403);
    if (!learner && !await User.exists({_id:candidateId, role:{$in:learnerRoles}})) return res.sendStatus(404);
    req.examScope = {candidateId};
    if (req.user.role === 'trainer') req.examScope.authorId = req.user.id;
    req.isExamStaff = !learner;
    next();
  } catch {
    res.status(503).json({message:'Could not load the candidate.'});
  }
});

router.get('/', route(async req => {
  const rows = await exams().find(req.examScope, {projection:{questions:0, answers:0}})
    .sort({createdAt:-1}).toArray();
  return {exams:rows.map(row => presentExam(row))};
}));

router.post('/', staff, route(async (req, body) => {
  const {questionIds, ...schedule} = validateExam(body);
  const rows = await questions().find({authorId:req.user.id, _id:{$in:questionIds}}).toArray();
  if (rows.length !== questionIds.length)
    throw new ExamError('A question changed. Refresh your question bank and try again.', 409);
  const byId = new Map(rows.map(row => [row._id, row]));
  const exam = {
    ...schedule, _id:randomUUID(), candidateId:req.examScope.candidateId, authorId:req.user.id,
    createdAt:new Date(), count:rows.length,
    questions:questionIds.map(id => validateQuestion(byId.get(id)))
  };
  await exams().insertOne(exam);
  await logAction(req.user, 'Exam assigned', exam.title);
  return {exam:presentExam(exam)};
}));

router.get('/:id', route(async req => {
  const exam = await exams().findOne({...req.examScope, _id:req.params.id});
  if (!exam) throw missing();
  return {exam:presentExam(exam, {staff:req.isExamStaff, detail:true})};
}));

router.post('/:id/cancel', staff, route(async req => {
  const now = new Date();
  const changed = await exams().updateOne(
    {...req.examScope, _id:req.params.id, result:null, cancelledAt:null, closesAt:{$gt:now}},
    {$set:{cancelledAt:now, cancelledBy:req.user.id}});
  if (!changed.modifiedCount) throw new ExamError('This assignment can no longer be cancelled.', 409);
  await logAction(req.user, 'Exam cancelled', req.params.id);
}));

router.post('/:id/submit', authorizeRoles(...learnerRoles), route(async (req, body) => {
  const key = {...req.examScope, _id:req.params.id};
  const exam = await exams().findOne(key);
  if (!exam) throw missing();
  const now = new Date();
  const result = gradeExam(exam, body.answers, now);
  // Duplicate tabs, retries, and cancellations race on one atomic update.
  const saved = await exams().updateOne(
    {...key, result:null, cancelledAt:null, opensAt:{$lte:now}, closesAt:{$gt:now}},
    {$set:{answers:body.answers, result}});
  if (!saved.modifiedCount) throw new ExamError('This assignment changed. Refresh to see its status.', 409);
  await logAction(req.user, 'Exam submitted', exam.title);
  return {result};
}));

export default router;
