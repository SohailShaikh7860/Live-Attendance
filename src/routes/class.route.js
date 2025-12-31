import express from 'express';
import { createClass, addStudent, getClass, getMyAttendance, markAttendance } from '../controllers/class.controllers.js';
import { authenticateToken, requireTeacher, requireStudent } from '../middleware/auth.middleware.js';

const router = express.Router();

router.post('/', authenticateToken, requireTeacher, createClass);
router.post('/:id/add-student', authenticateToken, requireTeacher, addStudent);
router.post('/:id/mark-attendance', authenticateToken, requireTeacher, markAttendance);
router.get('/:id/my-attendance', authenticateToken, requireStudent, getMyAttendance);
router.get('/:id', authenticateToken, getClass);

export default router;

