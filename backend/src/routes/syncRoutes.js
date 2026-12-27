import express from 'express';
import multer from 'multer';
import {readPhoto,submitWriting} from '../controllers/writingController.js';
import {
  listCandidates, openAssessment, removeArchive, saveProgress, reviewActions,
  getSyncState,
  getSyncVersion,
  submitTaskSync,
  setTaskVerdictSync,
  registerBreachSync,
  disarmAlarmSync,
  resetTaskSync,
  resetAllSync,
  updateSettingsSync
} from '../controllers/syncController.js';

import {authorizeRoles} from '../middlewares/auth.js';
const admin=authorizeRoles('admin');
const router = express.Router();

router.get('/candidates',admin,listCandidates);
router.get('/photo/:owner/:digest',readPhoto);
router.use(openAssessment);
const upload=multer({storage:multer.memoryStorage(),limits:{files:5,fileSize:5*1024*1024,fields:4,fieldSize:1024}});
router.post('/writing',authorizeRoles('brother','worker','candidate'),upload.array('photos',5),submitWriting);
router.delete('/archive/:id?',admin,removeArchive);
router.post('/drills',saveProgress);
router.post('/review',admin,reviewActions);
router.get('/state', getSyncState);
router.get('/version', getSyncVersion);
router.post('/task-submit',authorizeRoles('brother','candidate','worker'),submitTaskSync);
router.post('/task-verdict', admin, setTaskVerdictSync);
router.post('/breach', registerBreachSync);
router.post('/disarm', admin, disarmAlarmSync);
router.post('/reset-task', admin, resetTaskSync);
router.post('/reset-all', admin, resetAllSync);
router.post('/settings', admin, updateSettingsSync);

export default router;
