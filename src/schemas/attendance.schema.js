import { z } from "zod";

export const markAttendanceSchema = z.object({
    studentId: z.string(),
    status: z.enum(["present", "absent"])
});

export const startAttendanceSchema = z.object({
    classId: z.string()
});

