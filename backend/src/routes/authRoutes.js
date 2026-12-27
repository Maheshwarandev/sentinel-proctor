import express from 'express';
import { login, register, getMe } from '../controllers/authController.js';
import { auth, authorizeRoles } from '../middlewares/auth.js';

const router = express.Router();

router.post('/login', login);
router.post('/register', auth, authorizeRoles('admin'), register);
router.post('/logout', (req,res)=>res.clearCookie('proctor',{path:'/api'}).sendStatus(204));
router.get('/me', auth, getMe);

export default router;
