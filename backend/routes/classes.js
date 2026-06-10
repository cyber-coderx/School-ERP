const resolveTeacherClasses = require('../middleware/teacherScope');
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

// Get all classes
router.get('/', allowRoles(['teacher','admin']), resolveTeacherClasses, async (req, res) => {
    try {
        if (req.user.role === 'teacher') {
            const teacherId = await getTeacherIdForUser(db, req.user.id);
            if (!teacherId) return res.status(403).json({ error: 'Teacher record not found for user' });

            const [classes] = await db.promise().query(`
                SELECT DISTINCT c.*, l.name as level_name,
                    (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id AND s.status = 'active') as student_count
                FROM classes c
                LEFT JOIN levels l ON c.level_id = l.id
                LEFT JOIN teacher_subjects ts ON ts.class_id = c.id
                WHERE ts.teacher_id = ? OR c.class_teacher_id = ?
                ORDER BY l.name, c.name
            `, [teacherId, teacherId]);

            return res.json(classes);
        }

        // Teacher scoping: filter to assigned classes only
        let classFilter = '';
        if (req.assignedClassIds !== null && req.assignedClassIds.length > 0) {
          classFilter = `AND c.id IN (${req.assignedClassIds.map(() => '?').join(',')})`;
        } else if (req.assignedClassIds !== null && req.assignedClassIds.length === 0) {
          return res.json([]); // Teacher with no assigned classes
        }

        const [classes] = await db.promise().query(`
            SELECT c.*, l.name as level_name,
                   COUNT(s.id) as student_count
            FROM classes c
            LEFT JOIN levels l ON c.level_id = l.id
            LEFT JOIN students s ON c.id = s.class_id AND s.status = 'active'
            GROUP BY c.id
            ORDER BY l.name, c.name
        `);

        res.json(classes);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get class by ID
router.get('/:id', allowRoles(['teacher','admin']), async (req, res) => {
    try {
        // If teacher, ensure they are assigned to this class
        if (req.user.role === 'teacher') {
            const teacherId = await getTeacherIdForUser(db, req.user.id);
            if (!teacherId) return res.status(403).json({ error: 'Teacher record not found for user' });

            const [allowed] = await db.promise().query(`
                SELECT 1 FROM teacher_subjects ts WHERE ts.teacher_id = ? AND ts.class_id = ? LIMIT 1
                UNION
                SELECT 1 FROM classes c WHERE c.id = ? AND c.class_teacher_id = ? LIMIT 1
            `, [teacherId, req.params.id, req.params.id, teacherId]);

            if (allowed.length === 0) return res.status(403).json({ error: 'You are not assigned to this class' });
        }

        const [classes] = await db.promise().query(`
            SELECT c.*, l.name as level_name, l.display_order,
                   COUNT(s.id) as student_count
            FROM classes c
            LEFT JOIN levels l ON c.level_id = l.id
            LEFT JOIN students s ON c.id = s.class_id AND s.status = 'active'
            WHERE c.id = ?
            GROUP BY c.id
        `, [req.params.id]);

        if (classes.length === 0) {
            return res.status(404).json({ error: 'Class not found' });
        }

        res.json(classes[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get students in a class
router.get('/:id/students', allowRoles(['teacher','admin']), async (req, res) => {
    try {
        // If teacher, ensure they are assigned to this class
        if (req.user.role === 'teacher') {
            const teacherId = await getTeacherIdForUser(db, req.user.id);
            if (!teacherId) return res.status(403).json({ error: 'Teacher record not found for user' });

            const [allowed] = await db.promise().query('SELECT 1 FROM teacher_subjects WHERE teacher_id = ? AND class_id = ? LIMIT 1', [teacherId, req.params.id]);
            if (allowed.length === 0) return res.status(403).json({ error: 'You are not assigned to this class' });
        }

        const [students] = await db.promise().query(`
            SELECT s.*, CONCAT(s.first_name, ' ', s.last_name) as full_name
            FROM students s
            WHERE s.class_id = ? AND s.status = 'active'
            ORDER BY s.last_name, s.first_name
        `, [req.params.id]);

        res.json(students);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get subjects for a class
router.get('/:id/subjects', allowRoles(['teacher','admin']), async (req, res) => {
    try {
        // If teacher, ensure they are assigned to this class
        if (req.user.role === 'teacher') {
            const teacherId = await getTeacherIdForUser(db, req.user.id);
            if (!teacherId) return res.status(403).json({ error: 'Teacher record not found for user' });

            const [allowed] = await db.promise().query('SELECT 1 FROM teacher_subjects WHERE teacher_id = ? AND class_id = ? LIMIT 1', [teacherId, req.params.id]);
            if (allowed.length === 0) return res.status(403).json({ error: 'You are not assigned to this class' });
        }

        const [subjects] = await db.promise().query(`
            SELECT cs.*, s.name as subject_name, s.code
            FROM class_subjects cs
            JOIN subjects s ON cs.subject_id = s.id
            WHERE cs.class_id = ?
        `, [req.params.id]);

        res.json(subjects);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});



// Admin endpoints: create, update, delete classes
// These are mounted here so admin can manage classes
const roles = require('../middleware/roles');

// Create class
router.post('/', roles.adminOnly, async (req, res) => {
    const { name, level_id, class_teacher_id, capacity } = req.body;
    if (!name || !level_id) return res.status(400).json({ error: 'Name and level_id are required' });
    try {
        const [result] = await db.promise().query('INSERT INTO classes (name, level_id, class_teacher_id, capacity) VALUES (?, ?, ?, ?)', [name, level_id, class_teacher_id || null, capacity || 30]);
        res.status(201).json({ id: result.insertId, message: 'Class created successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update class
router.put('/:id', roles.adminOnly, async (req, res) => {
    const { name, level_id, class_teacher_id, capacity } = req.body;
    try {
        const updateFields = ['name = ?', 'level_id = ?', 'class_teacher_id = ?'];
        const updateVals = [name, level_id, class_teacher_id || null];
        if (capacity !== undefined) { updateFields.push('capacity = ?'); updateVals.push(Number(capacity)); }
        updateVals.push(req.params.id);
        await db.promise().query(`UPDATE classes SET ${updateFields.join(', ')} WHERE id = ?`, updateVals);
        res.json({ message: 'Class updated successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete class
router.delete('/:id', roles.adminOnly, async (req, res) => {
    try {
        await db.promise().query('DELETE FROM classes WHERE id = ?', [req.params.id]);
        res.json({ message: 'Class deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;