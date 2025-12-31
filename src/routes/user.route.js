import express from 'express';
import { createUser, getUser, loginUser } from '../controllers/userAuth.js';
import { authenticateToken } from '../middleware/auth.middleware.js';
const router = express.Router();

router.post('/signup', createUser);
router.post('/login', loginUser);
router.get('/me', authenticateToken, getUser);

export default router;