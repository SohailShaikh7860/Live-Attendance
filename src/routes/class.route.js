import express from 'express';
import { createClass, addStudent, getClass } from '../controllers/class.controllers.js';
import { authenticateToken, requireTeacher } from '../middleware/auth.middleware.js';

const router = express.Router();

router.post('/', authenticateToken, requireTeacher, createClass);
router.post('/:id/add-student', authenticateToken, requireTeacher, addStudent);
router.get('/:id', authenticateToken, getClass);

export default router;

