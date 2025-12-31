import jwt from 'jsonwebtoken';
import User from '../model/user.model.js';

export const authenticateToken = async (req, res, next) => {
    try {
        const authHeader = req.headers['authorization'];
        
        if (!authHeader) {
            return res.status(401).json({ message: 'Access token is required' });
        }

        const token = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : authHeader;

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.userId);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        req.user = user;
        req.userId = decoded.userId;
        req.role = decoded.role;
        next();
    } catch (error) {
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({ message: 'Invalid token' });
        }
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Token expired' });
        }
        return res.status(500).json({ message: 'Authentication failed', error: error.message });
    }
};

export const requireTeacher = (req, res, next) => {
    if (req.role !== 'teacher') {
        return res.status(403).json({ message: 'Access denied. Teacher role required' });
    }
    next();
};

export const requireStudent = (req, res, next) => {
    if (req.role !== 'student') {
        return res.status(403).json({ message: 'Access denied. Student role required' });
    }
    next();
};
