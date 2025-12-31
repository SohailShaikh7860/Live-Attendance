import { WebSocketServer } from 'ws';
import jwt from 'jsonwebtoken';
import User from '../model/user.model.js';
import Class from '../model/class.model.js';
import Attendance from '../model/attendance.model.js';
import { getSession, stopSession } from '../utils/attendanceSession.js';
import mongoose from 'mongoose';

let wss = null;

export const initializeWebSocket = (server) => {
    wss = new WebSocketServer({ 
        server,
        path: '/ws'
    });

    wss.on('connection', async (ws, req) => {
        try {
            const url = new URL(req.url, `http://${req.headers.host}`);
            const token = url.searchParams.get('token');

            if (!token) {
                ws.send(JSON.stringify({ 
                    event: 'ERROR', 
                    data: { message: 'Unauthorized or invalid token' }
                }));
                ws.close();
                return;
            }

            let decoded;
            try {
                decoded = jwt.verify(token, process.env.JWT_SECRET);
            } catch (error) {
                ws.send(JSON.stringify({ 
                    event: 'ERROR', 
                    data: { message: 'Unauthorized or invalid token' }
                }));
                ws.close();
                return;
            }

            const user = await User.findById(decoded.userId);
            if (!user) {
                ws.send(JSON.stringify({ 
                    event: 'ERROR', 
                    data: { message: 'Unauthorized or invalid token' }
                }));
                ws.close();
                return;
            }

            ws.user = {
                userId: decoded.userId,
                role: decoded.role
            };

            console.log(`WebSocket connected: User ${ws.user.userId} (${ws.user.role})`);

            
            ws.send(JSON.stringify({
                event: 'CONNECTED',
                data: {
                    message: 'WebSocket connection established',
                    user: {
                        userId: ws.user.userId,
                        role: ws.user.role
                    }
                }
            }));

            ws.on('message', async (message) => {
                try {
                    const data = JSON.parse(message.toString());
                    await handleMessage(ws, data);
                } catch (error) {
                    ws.send(JSON.stringify({
                        event: 'ERROR',
                        data: { message: 'Invalid message format' }
                    }));
                }
            });

            ws.on('close', () => {
                console.log(`WebSocket disconnected: User ${ws.user?.userId}`);
            });

            ws.on('error', (error) => {
                console.error('WebSocket error:', error);
            });

        } catch (error) {
            console.error('WebSocket connection error:', error);
            ws.send(JSON.stringify({ 
                event: 'ERROR', 
                data: { message: 'Connection failed' }
            }));
            ws.close();
        }
    });

    console.log('WebSocket server initialized on /ws');
    return wss;
};

const handleMessage = async (ws, data) => {
    if (!data.event || !data.data) {
        ws.send(JSON.stringify({
            event: 'ERROR',
            data: { message: 'Invalid message format. Expected: { event: string, data: object }' }
        }));
        return;
    }

    console.log(`Received event "${data.event}" from user ${ws.user.userId}`);

    switch (data.event) {
        case 'ATTENDANCE_MARKED':
            await handleAttendanceMarked(ws, data.data);
            break;
        case 'TODAY_SUMMARY':
            await handleTodaySummary(ws, data.data);
            break;
        case 'MY_ATTENDANCE':
            await handleMyAttendance(ws, data.data);
            break;
        case 'DONE':
            await handleDone(ws, data.data);
            break;
        default:
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'Unknown event' }
            }));
    }
};

const handleAttendanceMarked = async (ws, data) => {
    try {
        if (ws.user.role !== 'teacher') {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'Forbidden, teacher event only' }
            }));
            return;
        }

        const { studentId, status } = data;

        if (!studentId || !status) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'studentId and status are required' }
            }));
            return;
        }

        if (!['present', 'absent'].includes(status)) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'status must be "present" or "absent"' }
            }));
            return;
        }

        const session = getSession(ws.user.userId.toString());
        if (!session) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'No active attendance session' }
            }));
            return;
        }

        const classId = session.classId;

        if (!mongoose.Types.ObjectId.isValid(classId) || !mongoose.Types.ObjectId.isValid(studentId)) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'Invalid classId or studentId format' }
            }));
            return;
        }

        const classDoc = await Class.findById(classId);
        if (!classDoc) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'Class not found' }
            }));
            return;
        }

        if (classDoc.teacherId.toString() !== ws.user.userId.toString()) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'You do not own this class' }
            }));
            return;
        }

        const student = await User.findById(studentId);
        if (!student) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'Student not found' }
            }));
            return;
        }

        if (student.role !== 'student') {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'User is not a student' }
            }));
            return;
        }

        const isEnrolled = classDoc.studentIds.some(
            id => id.toString() === studentId.toString()
        );

        if (!isEnrolled) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'Student is not enrolled in this class' }
            }));
            return;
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

        broadcast({
            event: 'ATTENDANCE_MARKED',
            data: {
                studentId: studentId,
                status: status,
                classId: classId,
                timestamp: new Date().toISOString()
            }
        });

        console.log(`Attendance marked: Student ${studentId} - ${status} in class ${classId}`);

    } catch (error) {
        console.error('Error handling ATTENDANCE_MARKED:', error);
        ws.send(JSON.stringify({
            event: 'ERROR',
            data: { message: 'Failed to mark attendance', error: error.message }
        }));
    }
};


export const broadcast = (message, excludeWs = null) => {
    if (!wss) return;

    const messageStr = typeof message === 'string' ? message : JSON.stringify(message);

    wss.clients.forEach((client) => {
        if (excludeWs && client === excludeWs) {
            return;
        }

        if (client.readyState === 1) {
            client.send(messageStr);
        }
    });
};


const handleTodaySummary = async (ws, data) => {
    try {
        if (ws.user.role !== 'teacher') {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'Forbidden, teacher event only' }
            }));
            return;
        }

        const session = getSession(ws.user.userId.toString());
        if (!session) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'No active attendance session' }
            }));
            return;
        }

        const classId = session.classId;

        if (!mongoose.Types.ObjectId.isValid(classId)) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'Invalid classId format' }
            }));
            return;
        }

        const classDoc = await Class.findById(classId);
        if (!classDoc) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'Class not found' }
            }));
            return;
        }

        if (classDoc.teacherId.toString() !== ws.user.userId.toString()) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'You do not own this class' }
            }));
            return;
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

        const attendanceRecords = await Attendance.find({
            classId: classId,
            date: {
                $gte: today,
                $lt: tomorrow
            }
        });

        const presentCount = attendanceRecords.filter(record => record.status === 'present').length;
        const absentCount = attendanceRecords.filter(record => record.status === 'absent').length;
        const totalCount = presentCount + absentCount;

        const summary = {
            present: presentCount,
            absent: absentCount,
            total: totalCount
        };

        broadcast({
            event: 'TODAY_SUMMARY',
            data: summary
        });

        console.log(`Today's summary broadcasted for class ${classId}`);

    } catch (error) {
        console.error('Error handling TODAY_SUMMARY:', error);
        ws.send(JSON.stringify({
            event: 'ERROR',
            data: { message: 'Failed to get today\'s summary', error: error.message }
        }));
    }
};

const handleMyAttendance = async (ws, data) => {
    try {
        if (ws.user.role !== 'student') {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'Forbidden, student event only' }
            }));
            return;
        }

        let { classId } = data;

        
        if (!classId) {
           
            const studentClasses = await Class.find({
                studentIds: ws.user.userId
            });
            
            let foundClassId = null;
            for (const classDoc of studentClasses) {
                
                const session = getSession(classDoc.teacherId.toString());
                if (session && session.classId.toString() === classDoc._id.toString()) {
                    foundClassId = classDoc._id;
                    break;
                }
            }
            
            if (!foundClassId) {
                ws.send(JSON.stringify({
                    event: 'ERROR',
                    data: { message: 'No active attendance session' }
                }));
                return;
            }
            
            classId = foundClassId;
        }

        if (!mongoose.Types.ObjectId.isValid(classId)) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'Invalid classId format' }
            }));
            return;
        }

        const classDoc = await Class.findById(classId);
        if (!classDoc) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'Class not found' }
            }));
            return;
        }

        const isEnrolled = classDoc.studentIds.some(
            id => id.toString() === ws.user.userId.toString()
        );

        if (!isEnrolled) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'You are not enrolled in this class' }
            }));
            return;
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

        const attendance = await Attendance.findOne({
            classId: classId,
            studentId: ws.user.userId,
            date: {
                $gte: today,
                $lt: tomorrow
            }
        });

        const response = {
            status: attendance ? attendance.status : 'not yet updated'
        };

        ws.send(JSON.stringify({
            event: 'MY_ATTENDANCE',
            data: response
        }));

        console.log(`Attendance status sent to student ${ws.user.userId} for class ${classId}`);

    } catch (error) {
        console.error('Error handling MY_ATTENDANCE:', error);
        ws.send(JSON.stringify({
            event: 'ERROR',
            data: { message: 'Failed to get attendance status', error: error.message }
        }));
    }
};

const handleDone = async (ws, data) => {
    try {
        if (ws.user.role !== 'teacher') {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'Forbidden, teacher event only' }
            }));
            return;
        }

        const session = getSession(ws.user.userId.toString());
        if (!session) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'No active attendance session' }
            }));
            return;
        }

        const classId = session.classId;

        if (!mongoose.Types.ObjectId.isValid(classId)) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'Invalid classId format' }
            }));
            return;
        }

        const classDoc = await Class.findById(classId);
        if (!classDoc) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'Class not found' }
            }));
            return;
        }

        if (classDoc.teacherId.toString() !== ws.user.userId.toString()) {
            ws.send(JSON.stringify({
                event: 'ERROR',
                data: { message: 'You do not own this class' }
            }));
            return;
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

        
        const existingRecords = await Attendance.find({
            classId: classId,
            date: {
                $gte: today,
                $lt: tomorrow
            }
        });

        const markedStudentIds = existingRecords.map(record => record.studentId.toString());
        const unmarkedStudents = classDoc.studentIds.filter(
            studentId => !markedStudentIds.includes(studentId.toString())
        );

        
        const absentRecords = unmarkedStudents.map(studentId => ({
            classId: classId,
            studentId: studentId,
            status: 'absent',
            date: today
        }));

        if (absentRecords.length > 0) {
            await Attendance.insertMany(absentRecords);
        }

        
        stopSession(ws.user.userId.toString());

        
        const allAttendanceRecords = await Attendance.find({
            classId: classId,
            date: {
                $gte: today,
                $lt: tomorrow
            }
        });

        const presentCount = allAttendanceRecords.filter(r => r.status === 'present').length;
        const absentCount = allAttendanceRecords.filter(r => r.status === 'absent').length;
        const totalCount = classDoc.studentIds.length;

        broadcast({
            event: 'DONE',
            data: {
                message: 'Attendance persisted',
                present: presentCount,
                absent: absentCount,
                total: totalCount
            }
        });

        console.log(`Attendance session ended for class ${classId}. Marked ${absentRecords.length} students as absent.`);

    } catch (error) {
        console.error('Error handling DONE:', error);
        ws.send(JSON.stringify({
            event: 'ERROR',
            data: { message: 'Failed to end attendance session', error: error.message }
        }));
    }
};

export const getConnectedClients = () => {
    if (!wss) return [];
    return Array.from(wss.clients).map(client => ({
        userId: client.user?.userId,
        role: client.user?.role
    }));
};

