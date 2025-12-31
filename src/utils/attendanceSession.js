
const activeSessions = new Map();

export const startSession = (teacherId, classId) => {
    const teacherIdStr = teacherId.toString();
    
    if (activeSessions.has(teacherIdStr)) {
        const existingSession = activeSessions.get(teacherIdStr);
        return {
            success: false,
            message: 'You already have an active attendance session',
            existingSession
        };
    }

    const session = {
        classId,
        startedAt: new Date()
    };

    activeSessions.set(teacherIdStr, session);
    return {
        success: true,
        session
    };
};

export const stopSession = (teacherId) => {
    const teacherIdStr = teacherId.toString();
    if (activeSessions.has(teacherIdStr)) {
        activeSessions.delete(teacherIdStr);
        return { success: true };
    }
    return { success: false, message: 'No active session found' };
};

export const getSession = (teacherId) => {
    return activeSessions.get(teacherId.toString()) || null;
};

export const hasActiveSession = (teacherId) => {
    return activeSessions.has(teacherId);
};

export const getActiveSessionByClassId = (classId) => {
    for (const [teacherId, session] of activeSessions.entries()) {
        if (session.classId.toString() === classId.toString()) {
            return { teacherId, session };
        }
    }
    return null;
};
