import express from 'express';
import { getStudents } from '../controllers/userAuth.js';
import { authenticateToken, requireTeacher } from '../middleware/auth.middleware.js';

const router = express.Router();

router.get('/', authenticateToken, requireTeacher, getStudents);

export default router;

