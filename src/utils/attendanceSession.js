// In-memory store for active attendance sessions
// Format: { teacherId: { classId, startedAt } }

const activeSessions = new Map();

export const startSession = (teacherId, classId) => {
    // Check if teacher already has an active session
    if (activeSessions.has(teacherId)) {
        const existingSession = activeSessions.get(teacherId);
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

    activeSessions.set(teacherId, session);
    return {
        success: true,
        session
    };
};

export const stopSession = (teacherId) => {
    if (activeSessions.has(teacherId)) {
        activeSessions.delete(teacherId);
        return { success: true };
    }
    return { success: false, message: 'No active session found' };
};

export const getSession = (teacherId) => {
    return activeSessions.get(teacherId) || null;
};

export const hasActiveSession = (teacherId) => {
    return activeSessions.has(teacherId);
};

