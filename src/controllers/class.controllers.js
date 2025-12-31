import Class from "../model/class.model.js";
import User from "../model/user.model.js";
import { createClassSchema, addStudentSchema } from "../schemas/class.schema.js";
import mongoose from "mongoose";

export const createClass = async (req, res) => {
    try {
        const validationResult = createClassSchema.safeParse(req.body);
        
        if (!validationResult.success) {
            return res.status(400).json({ 
                message: 'Validation failed', 
                errors: validationResult.error.errors 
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
            message: 'Class created successfully', 
            class: newClass 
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
                message: 'Validation failed', 
                errors: validationResult.error.errors 
            });
        }

        const { studentId } = validationResult.data;
        const classId = req.params.id;
        const teacherId = req.userId;

        
        if (!mongoose.Types.ObjectId.isValid(classId)) {
            return res.status(400).json({ message: 'Invalid class ID format' });
        }

        if (!mongoose.Types.ObjectId.isValid(studentId)) {
            return res.status(400).json({ message: 'Invalid student ID format' });
        }

       
        const classDoc = await Class.findById(classId);
        if (!classDoc) {
            return res.status(404).json({ message: 'Class not found' });
        }

        
        if (classDoc.teacherId.toString() !== teacherId.toString()) {
            return res.status(403).json({ message: 'Access denied. You do not own this class' });
        }

       
        const student = await User.findById(studentId);
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        if (student.role !== 'student') {
            return res.status(400).json({ message: 'User is not a student' });
        }

        
        if (classDoc.studentIds.some(id => id.toString() === studentId)) {
            return res.status(409).json({ message: 'Student is already in this class' });
        }

        
        classDoc.studentIds.push(new mongoose.Types.ObjectId(studentId));
        await classDoc.save();

        return res.status(200).json({ 
            success: true, 
            message: 'Student added to class successfully', 
            class: classDoc 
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
            return res.status(400).json({ message: 'Invalid class ID format' });
        }

        const classDoc = await Class.findById(classId)
            .populate('studentIds', 'name email _id');

        if (!classDoc) {
            return res.status(404).json({ message: 'Class not found' });
        }

        // Check access: Teacher owns class OR Student is enrolled
        const isTeacher = userRole === 'teacher' && classDoc.teacherId.toString() === userId.toString();
        const isStudent = userRole === 'student' && classDoc.studentIds.some(
            student => student._id.toString() === userId.toString()
        );

        if (!isTeacher && !isStudent) {
            return res.status(403).json({ 
                message: 'Access denied. You must be the teacher of this class or an enrolled student' 
            });
        }

        // Format response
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