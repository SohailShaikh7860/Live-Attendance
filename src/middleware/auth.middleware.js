import jwt from 'jsonwebtoken';
import User from '../model/user.model.js';

export const authenticateToken = async (req, res, next) => {
    try {
        const authHeader = req.headers['authorization'];
        
        if (!authHeader) {
            return res.status(401).json({ success: false, error: 'Unauthorized, token missing or invalid' });
        }

        const token = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : authHeader;

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.userId);

        if (!user) {
            return res.status(401).json({ success: false, error: 'Unauthorized, token missing or invalid' });
        }

        req.user = user;
        req.userId = decoded.userId;
        req.role = decoded.role;
        next();
    } catch (error) {
        if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            return res.status(401).json({ success: false, error: 'Unauthorized, token missing or invalid' });
        }
        return res.status(500).json({ success: false, error: 'Authentication failed' });
    }
};

export const requireTeacher = (req, res, next) => {
    if (req.role !== 'teacher') {
        return res.status(403).json({ success: false, error: 'Forbidden, teacher access required' });
    }
    next();
};

export const requireStudent = (req, res, next) => {
    if (req.role !== 'student') {
        return res.status(403).json({ success: false, error: 'Forbidden, student access required' });
    }
    next();
};
