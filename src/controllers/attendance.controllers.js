import Class from "../model/class.model.js";
import { startAttendanceSchema } from "../schemas/attendance.schema.js";
import { startSession } from "../utils/attendanceSession.js";
import mongoose from "mongoose";

export const startAttendance = async (req, res) => {
    try {
        const validationResult = startAttendanceSchema.safeParse(req.body);
        
        if (!validationResult.success) {
            return res.status(400).json({ 
                message: 'Validation failed', 
                errors: validationResult.error.errors 
            });
        }

        const { classId } = validationResult.data;
        const teacherId = req.userId;

        if (!mongoose.Types.ObjectId.isValid(classId)) {
            return res.status(400).json({ message: 'Invalid class ID format' });
        }

        const classDoc = await Class.findById(classId);
        if (!classDoc) {
            return res.status(404).json({ message: 'Class not found' });
        }

        if (classDoc.teacherId.toString() !== teacherId.toString()) {
            return res.status(403).json({ 
                message: 'Access denied. You do not own this class' 
            });
        }

        const result = startSession(teacherId, classId);
        
        if (!result.success) {
            return res.status(409).json({
                success: false,
                message: result.message,
                data: result.existingSession
            });
        }

        return res.status(200).json({
            success: true,
            data: {
                classId: result.session.classId,
                startedAt: result.session.startedAt
            }
        });
    } catch (error) {
        return res.status(500).json({ 
            message: 'Failed to start attendance session', 
            error: error.message 
        });
    }
};

