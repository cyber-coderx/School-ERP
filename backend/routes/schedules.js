const express = require('express');
const db = require('../config/db');
const { allowRoles } = require('../middleware/roles');

const router = express.Router();

// Helper to get teacher id for the logged-in user (prefer users.teacher_id, fallback to email)
async function getTeacherIdForUser(db, userId) {
    const [rows] = await db.promise().query('SELECT teacher_id, email FROM users WHERE id = ?', [userId]);
    if (!rows || rows.length === 0) return null;
    const user = rows[0];
    if (user.teacher_id) return user.teacher_id;
    if (!user.email) return null;
    const [teachers] = await db.promise().query('SELECT id FROM teachers WHERE email = ?', [user.email]);
    if (teachers.length === 0) return null;
    return teachers[0].id;
}

// Get schedules for the current user (teacher -> only their classes)
router.get('/me', allowRoles(['teacher','admin']), async (req, res) => {
    try {
        if (req.user.role === 'teacher') {
            const teacherId = await getTeacherIdForUser(db, req.user.id);
            if (!teacherId) return res.status(404).json({ error: 'Teacher record not found for user' });

            const [schedules] = await db.promise().query(`
                SELECT sc.*, c.name as class_name, subj.name as subject_name, t.first_name as teacher_first, t.last_name as teacher_last
                FROM schedules sc
                JOIN classes c ON sc.class_id = c.id
                LEFT JOIN subjects subj ON sc.subject_id = subj.id
                LEFT JOIN teachers t ON sc.teacher_id = t.id
                WHERE sc.teacher_id = ? OR sc.class_id IN (
                    SELECT DISTINCT class_id FROM teacher_subjects WHERE teacher_id = ?
                )
                ORDER BY FIELD(sc.day_of_week, 'Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'), sc.start_time
            `, [teacherId, teacherId]);

            return res.json(schedules);
        }

        // Admin/other roles: return all schedules
        const [schedules] = await db.promise().query(`
            SELECT sc.*, c.name as class_name, subj.name as subject_name, t.first_name as teacher_first, t.last_name as teacher_last
            FROM schedules sc
            JOIN classes c ON sc.class_id = c.id
            LEFT JOIN subjects subj ON sc.subject_id = subj.id
            LEFT JOIN teachers t ON sc.teacher_id = t.id
            ORDER BY FIELD(sc.day_of_week, 'Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'), sc.start_time
        `);

        res.json(schedules);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get schedule for a specific class
router.get('/class/:id', allowRoles(['teacher','admin']), async (req, res) => {
    try {
        const classId = req.params.id;
        // If teacher, ensure they are allowed to view this class
        if (req.user.role === 'teacher') {
            const teacherId = await getTeacherIdForUser(db, req.user.id);
            if (!teacherId) return res.status(404).json({ error: 'Teacher record not found for user' });

            const [allowed] = await db.promise().query('SELECT 1 FROM teacher_subjects WHERE teacher_id = ? AND class_id = ? LIMIT 1', [teacherId, classId]);
            if (allowed.length === 0) return res.status(403).json({ error: 'You are not assigned to this class' });
        }

        const [schedules] = await db.promise().query(`
            SELECT sc.*, subj.name as subject_name, t.first_name as teacher_first, t.last_name as teacher_last
            FROM schedules sc
            LEFT JOIN subjects subj ON sc.subject_id = subj.id
            LEFT JOIN teachers t ON sc.teacher_id = t.id
            WHERE sc.class_id = ?
            ORDER BY FIELD(sc.day_of_week, 'Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'), sc.start_time
        `, [classId]);

        res.json(schedules);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
