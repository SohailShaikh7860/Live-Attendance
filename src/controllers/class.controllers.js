import Class from "../model/class.model.js";
import User from "../model/user.model.js";
import Attendance from "../model/attendance.model.js";
import { createClassSchema, addStudentSchema } from "../schemas/class.schema.js";
import { markAttendanceSchema } from "../schemas/attendance.schema.js";
import mongoose from "mongoose";

export const createClass = async (req, res) => {
    try {
        const validationResult = createClassSchema.safeParse(req.body);
        
        if (!validationResult.success) {
            return res.status(400).json({ 
                success: false,
                error: 'Invalid request schema'
            });
        }

        const { className } = validationResult.data;
        
        const teacherId = req.userId;

        
        const newClass = await Class.create({
            className,
            teacherId,
            studentIds: [] 
        });

        return res.status(201).json({ 
            success: true, 
            data: {
                _id: newClass._id,
                className: newClass.className,
                teacherId: newClass.teacherId,
                studentIds: newClass.studentIds
            }
        });
    } catch (error) {
        return res.status(500).json({ 
            message: 'Failed to create class', 
            error: error.message 
        });
    }
};

export const addStudent = async (req, res) => {
    try {
        const validationResult = addStudentSchema.safeParse(req.body);
        
        if (!validationResult.success) {
            return res.status(400).json({ 
                success: false,
                error: 'Invalid request schema'
            });
        }

        const { studentId } = validationResult.data;
        const classId = req.params.id;
        const teacherId = req.userId;

        
        if (!mongoose.Types.ObjectId.isValid(classId)) {
            return res.status(400).json({ success: false, error: 'Invalid request schema' });
        }

        if (!mongoose.Types.ObjectId.isValid(studentId)) {
            return res.status(400).json({ success: false, error: 'Invalid request schema' });
        }

       
        const classDoc = await Class.findById(classId);
        if (!classDoc) {
            return res.status(404).json({ success: false, error: 'Class not found' });
        }

        
        if (classDoc.teacherId.toString() !== teacherId.toString()) {
            return res.status(403).json({ success: false, error: 'Forbidden, not class teacher' });
        }

       
        const student = await User.findById(studentId);
        if (!student) {
            return res.status(404).json({ success: false, error: 'Student not found' });
        }

        if (student.role !== 'student') {
            return res.status(400).json({ success: false, error: 'Invalid request schema' });
        }

        
        if (!classDoc.studentIds.some(id => id.toString() === studentId)) {
            classDoc.studentIds.push(new mongoose.Types.ObjectId(studentId));
            await classDoc.save();
        }

        return res.status(200).json({ 
            success: true, 
            data: {
                _id: classDoc._id,
                className: classDoc.className,
                teacherId: classDoc.teacherId,
                studentIds: classDoc.studentIds
            }
        });
    } catch (error) {
        return res.status(500).json({ 
            message: 'Failed to add student', 
            error: error.message 
        });
    }
};

export const getClass = async (req, res) => {
    try {
        const classId = req.params.id;
        const userId = req.userId;
        const userRole = req.role;

        if (!mongoose.Types.ObjectId.isValid(classId)) {
            return res.status(400).json({ success: false, error: 'Invalid request schema' });
        }

        const classDoc = await Class.findById(classId)
            .populate('studentIds', 'name email _id');

        if (!classDoc) {
            return res.status(404).json({ success: false, error: 'Class not found' });
        }

        
        const isTeacher = userRole === 'teacher' && classDoc.teacherId.toString() === userId.toString();
        const isStudent = userRole === 'student' && classDoc.studentIds.some(
            student => student._id.toString() === userId.toString()
        );

        if (!isTeacher && !isStudent) {
            return res.status(403).json({ 
                success: false,
                error: 'Forbidden, not class teacher'
            });
        }


        const response = {
            success: true,
            data: {
                _id: classDoc._id,
                className: classDoc.className,
                teacherId: classDoc.teacherId,
                students: classDoc.studentIds.map(student => ({
                    _id: student._id,
                    name: student.name,
                    email: student.email
                }))
            }
        };

        return res.status(200).json(response);
    } catch (error) {
        return res.status(500).json({ 
            message: 'Failed to get class', 
            error: error.message 
        });
    }
};

export const getMyAttendance = async (req, res) => {
    try {
        const classId = req.params.id;
        const studentId = req.userId;

        if (!mongoose.Types.ObjectId.isValid(classId)) {
            return res.status(400).json({ success: false, error: 'Invalid request schema' });
        }

        const classDoc = await Class.findById(classId);
        if (!classDoc) {
            return res.status(404).json({ success: false, error: 'Class not found' });
        }

        const isEnrolled = classDoc.studentIds.some(
            id => id.toString() === studentId.toString()
        );

        if (!isEnrolled) {
            return res.status(403).json({ 
                success: false,
                error: 'Forbidden, not enrolled in class'
            });
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

        const attendance = await Attendance.findOne({
            classId: classId,
            studentId: studentId,
            date: {
                $gte: today,
                $lt: tomorrow
            }
        })
        .sort({ date: -1 })
        .limit(1);

        return res.status(200).json({
            success: true,
            data: {
                classId: classId,
                status: attendance ? attendance.status : null
            }
        });
    } catch (error) {
        return res.status(500).json({ 
            message: 'Failed to get attendance', 
            error: error.message 
        });
    }
};

export const markAttendance = async (req, res) => {
    try {
        const validationResult = markAttendanceSchema.safeParse(req.body);
        
        if (!validationResult.success) {
            return res.status(400).json({ 
                success: false,
                error: 'Invalid request schema'
            });
        }

        const { studentId, status } = validationResult.data;
        const classId = req.params.id;
        const teacherId = req.userId;

        if (!mongoose.Types.ObjectId.isValid(classId)) {
            return res.status(400).json({ success: false, error: 'Invalid request schema' });
        }

        if (!mongoose.Types.ObjectId.isValid(studentId)) {
            return res.status(400).json({ success: false, error: 'Invalid request schema' });
        }

        const classDoc = await Class.findById(classId);
        if (!classDoc) {
            return res.status(404).json({ success: false, error: 'Class not found' });
        }

        if (classDoc.teacherId.toString() !== teacherId.toString()) {
            return res.status(403).json({ 
                success: false,
                error: 'Forbidden, not class teacher'
            });
        }

        const student = await User.findById(studentId);
        if (!student) {
            return res.status(404).json({ success: false, error: 'Student not found' });
        }

        if (student.role !== 'student') {
            return res.status(400).json({ success: false, error: 'Invalid request schema' });
        }

        const isEnrolled = classDoc.studentIds.some(
            id => id.toString() === studentId.toString()
        );

        if (!isEnrolled) {
            return res.status(400).json({ 
                success: false,
                error: 'Invalid request schema'
            });
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const attendance = await Attendance.findOneAndUpdate(
            {
                classId: classId,
                studentId: studentId,
                date: {
                    $gte: today,
                    $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000)
                }
            },
            {
                classId: classId,
                studentId: studentId,
                status: status,
                date: today
            },
            {
                upsert: true,
                new: true
            }
        );

        return res.status(200).json({
            success: true,
            message: 'Attendance marked successfully',
            data: {
                classId: attendance.classId,
                studentId: attendance.studentId,
                status: attendance.status,
                date: attendance.date
            }
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ 
                message: 'Attendance already marked for today' 
            });
        }
        return res.status(500).json({ 
            message: 'Failed to mark attendance', 
            error: error.message 
        });
    }
};