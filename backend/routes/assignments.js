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

// Ensure assignments table exists
async function ensureTable() {
    await db.promise().query(`
        CREATE TABLE IF NOT EXISTS assignments (
            id INT AUTO_INCREMENT PRIMARY KEY,
            class_id INT NOT NULL,
            teacher_id INT NOT NULL,
            title VARCHAR(255) NOT NULL,
            description TEXT,
            due_date DATE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
}

// Get assignments for a class
router.get('/class/:classId', allowRoles(['teacher','admin']), async (req, res) => {
    try {
        const classId = req.params.classId;
        // If teacher, ensure allowed
        if (req.user.role === 'teacher') {
            const teacherId = await getTeacherIdForUser(db, req.user.id);
            if (!teacherId) return res.status(404).json({ error: 'Teacher record not found for user' });

            const [allowed] = await db.promise().query('SELECT 1 FROM teacher_subjects WHERE teacher_id = ? AND class_id = ? LIMIT 1', [teacherId, classId]);
            if (allowed.length === 0) return res.status(403).json({ error: 'You are not assigned to this class' });
        }

        await ensureTable();
        const [rows] = await db.promise().query('SELECT a.*, t.first_name, t.last_name FROM assignments a LEFT JOIN teachers t ON a.teacher_id = t.id WHERE a.class_id = ? ORDER BY a.created_at DESC', [classId]);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get assignments for current teacher (or all for admin)
router.get('/me', allowRoles(['teacher','admin']), async (req, res) => {
    try {
        if (req.user.role === 'teacher') {
            const teacherId = await getTeacherIdForUser(db, req.user.id);
            if (!teacherId) return res.status(404).json({ error: 'Teacher record not found for user' });

            const [rows] = await db.promise().query('SELECT a.*, c.name as class_name FROM assignments a JOIN classes c ON a.class_id = c.id WHERE a.teacher_id = ? ORDER BY a.created_at DESC', [teacherId]);
            return res.json(rows);
        }

        // Admin/others: return all assignments
        const [rows] = await db.promise().query('SELECT a.*, c.name as class_name, t.first_name, t.last_name FROM assignments a LEFT JOIN classes c ON a.class_id = c.id LEFT JOIN teachers t ON a.teacher_id = t.id ORDER BY a.created_at DESC');
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update assignment
router.put('/:id', allowRoles(['teacher','admin']), async (req, res) => {
    const id = req.params.id;
    const { title, description, due_date } = req.body;
    try {
        // If teacher, ensure they own it
        if (req.user.role === 'teacher') {
            const teacherId = await getTeacherIdForUser(db, req.user.id);
            if (!teacherId) return res.status(404).json({ error: 'Teacher record not found for user' });
            const [rows] = await db.promise().query('SELECT teacher_id FROM assignments WHERE id = ?', [id]);
            if (rows.length === 0) return res.status(404).json({ error: 'Assignment not found' });
            if (rows[0].teacher_id != teacherId) return res.status(403).json({ error: 'You are not allowed to edit this assignment' });
        }

        await db.promise().query('UPDATE assignments SET title = ?, description = ?, due_date = ? WHERE id = ?', [title, description || '', due_date || null, id]);
        res.json({ message: 'Assignment updated' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Create assignment for a class
router.post('/class/:classId', allowRoles(['teacher','admin']), async (req, res) => {
    const classId = req.params.classId;
    const { title, description, due_date } = req.body;

    if (!title) return res.status(400).json({ error: 'Title is required' });

    try {
        const teacherId = req.user.role === 'teacher' ? await getTeacherIdForUser(db, req.user.id) : null;
        if (req.user.role === 'teacher' && !teacherId) return res.status(404).json({ error: 'Teacher record not found for user' });

        // If teacher, ensure allowed for this class
        if (teacherId) {
            const [allowed] = await db.promise().query('SELECT 1 FROM teacher_subjects WHERE teacher_id = ? AND class_id = ? LIMIT 1', [teacherId, classId]);
            if (allowed.length === 0) return res.status(403).json({ error: 'You are not assigned to this class' });
        }

        await ensureTable();
        const [result] = await db.promise().query('INSERT INTO assignments (class_id, teacher_id, title, description, due_date) VALUES (?, ?, ?, ?, ?)', [classId, teacherId || null, title, description || '', due_date || null]);
        res.status(201).json({ id: result.insertId, message: 'Assignment created' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete assignment
router.delete('/:id', allowRoles(['teacher','admin']), async (req, res) => {
    try {
        const id = req.params.id;
        // Optionally verify teacher can delete (if teacher role)
        if (req.user.role === 'teacher') {
            const teacherId = await getTeacherIdForUser(db, req.user.id);
            if (!teacherId) return res.status(404).json({ error: 'Teacher record not found for user' });
            const [rows] = await db.promise().query('SELECT teacher_id FROM assignments WHERE id = ?', [id]);
            if (rows.length === 0) return res.status(404).json({ error: 'Assignment not found' });
            if (rows[0].teacher_id != teacherId) return res.status(403).json({ error: 'You did not create this assignment' });
        }

        await db.promise().query('DELETE FROM assignments WHERE id = ?', [id]);
        res.json({ message: 'Assignment deleted' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
