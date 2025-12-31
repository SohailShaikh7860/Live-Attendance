import express from 'express';
import { startAttendance } from '../controllers/attendance.controllers.js';
import { authenticateToken, requireTeacher } from '../middleware/auth.middleware.js';

const router = express.Router();

router.post('/start', authenticateToken, requireTeacher, startAttendance);

export default router;

