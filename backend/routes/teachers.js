const express = require('express');
const db = require('../config/db');
const roles = require('../middleware/roles');
const { allowRoles } = require('../middleware/roles');

const router = express.Router();

// Helper to get teacher id for the logged-in user (prefer users.teacher_id, fallback to email)
async function getTeacherIdForUser(db, userId) {
    try {
        const [rows] = await db.promise().query('SELECT teacher_id, email FROM users WHERE id = ?', [userId]);
        if (!rows || rows.length === 0) return null;
        const user = rows[0];
        if (user.teacher_id) return user.teacher_id;
        if (!user.email) return null;
        const [teachers] = await db.promise().query('SELECT id FROM teachers WHERE email = ?', [user.email]);
        if (teachers.length === 0) return null;
        return teachers[0].id;
    } catch (error) {
        console.error('Get teacher ID error:', error.message);
        return null;
    }
}

// Validate email format
function isValidEmail(email) {
    if (!email) return true;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

// Validate phone format
function isValidPhone(phone) {
    if (!phone) return true;
    return /^\d{10,}$/.test(phone.replace(/\D/g, ''));
}

// Get current teacher (by logged-in user)
router.get('/me', allowRoles(['teacher','admin']), async (req, res) => {
    try {
        const teacherId = await getTeacherIdForUser(db, req.user.id);
        if (!teacherId) return res.status(404).json({ error: 'Teacher record not found for user' });

        const [teachers] = await db.promise().query(`
            SELECT t.*, 
                GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ', ') as subjects,
                GROUP_CONCAT(DISTINCT c.name ORDER BY c.name SEPARATOR ', ') as class_names
            FROM teachers t
            LEFT JOIN teacher_subjects ts ON t.id = ts.teacher_id
            LEFT JOIN subjects s ON ts.subject_id = s.id
            LEFT JOIN classes c ON ts.class_id = c.id
            WHERE t.id = ?
            GROUP BY t.id
        `, [teacherId]);

        if (teachers.length === 0) {
            return res.status(404).json({ error: 'Teacher not found' });
        }

        const teacher = teachers[0];
        teacher.subjectList = teacher.subjects ? teacher.subjects.split(', ') : [];
        teacher.classList = teacher.class_names ? [...new Set(teacher.class_names.split(', '))] : [];
        teacher.classes = teacher.classList;
        res.json(teacher);
    } catch (error) {
        console.error('Get current teacher error:', error.message);
        res.status(500).json({ error: 'Failed to retrieve teacher information' });
    }
});

// Get current teacher's subjects
router.get('/me/subjects', allowRoles(['teacher','admin']), async (req, res) => {
    try {
        const teacherId = await getTeacherIdForUser(db, req.user.id);
        if (!teacherId) return res.status(404).json({ error: 'Teacher record not found for user' });

        const [subjects] = await db.promise().query(`
            SELECT ts.*, s.name as subject_name, c.name as class_name
            FROM teacher_subjects ts
            JOIN subjects s ON ts.subject_id = s.id
            JOIN classes c ON ts.class_id = c.id
            WHERE ts.teacher_id = ?
        `, [teacherId]);

        res.json(subjects);
    } catch (error) {
        console.error('Get teacher subjects error:', error.message);
        res.status(500).json({ error: 'Failed to retrieve subjects' });
    }
});

// Get all teachers
router.get('/', async (req, res) => {
    try {
        const [teachers] = await db.promise().query(`
            SELECT t.*, GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ', ') as subjects
            FROM teachers t
            LEFT JOIN teacher_subjects ts ON t.id = ts.teacher_id
            LEFT JOIN subjects s ON ts.subject_id = s.id
            GROUP BY t.id
            ORDER BY t.created_at DESC
        `);
        res.json(teachers);
    } catch (error) {
        console.error('Get teachers error:', error.message);
        res.status(500).json({ error: 'Failed to retrieve teachers' });
    }
});

// Get teacher by ID
router.get('/:id', async (req, res) => {
    try {
        if (!Number.isInteger(parseInt(req.params.id))) {
            return res.status(400).json({ error: 'Invalid teacher ID' });
        }

        const [teachers] = await db.promise().query(`
            SELECT t.*, 
                GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ', ') as subjects,
                GROUP_CONCAT(DISTINCT c.name ORDER BY c.name SEPARATOR ', ') as class_names
            FROM teachers t
            LEFT JOIN teacher_subjects ts ON t.id = ts.teacher_id
            LEFT JOIN subjects s ON ts.subject_id = s.id
            LEFT JOIN classes c ON ts.class_id = c.id
            WHERE t.id = ?
            GROUP BY t.id
        `, [req.params.id]);

        if (teachers.length === 0) {
            return res.status(404).json({ error: 'Teacher not found' });
        }

        res.json(teachers[0]);
    } catch (error) {
        console.error('Get teacher error:', error.message);
        res.status(500).json({ error: 'Failed to retrieve teacher' });
    }
});

// Create teacher (admin only)
router.post('/', roles.adminOnly, async (req, res) => {
    try {
        const { first_name, last_name, email, phone, qualification, specialization, hire_date } = req.body;

        // Validate required fields
        if (!first_name || !last_name) {
            return res.status(400).json({ error: 'First name and last name are required' });
        }

        // Validate names
        if (first_name.length < 2 || last_name.length < 2) {
            return res.status(400).json({ error: 'Names must be at least 2 characters' });
        }

        // Validate email format
        if (email && !isValidEmail(email)) {
            return res.status(400).json({ error: 'Invalid email format' });
        }

        // Validate phone format
        if (phone && !isValidPhone(phone)) {
            return res.status(400).json({ error: 'Invalid phone format' });
        }

        // Check for duplicate email
        if (email) {
            const [existing] = await db.promise().query(
                'SELECT id FROM teachers WHERE email = ?',
                [email]
            );
            if (existing.length > 0) {
                return res.status(409).json({ error: 'Email already in use' });
            }
        }

        // Generate teacher ID
        const [count] = await db.promise().query('SELECT COUNT(*) as count FROM teachers');
        const teacherId = `TCH${String(count[0].count + 1).padStart(4, '0')}`;

        const [result] = await db.promise().query(`
            INSERT INTO teachers (
                teacher_id, first_name, last_name, email, phone, 
                qualification, specialization, hire_date
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            teacherId, first_name, last_name, 
            email || null, phone || null,
            qualification || null, specialization || null, 
            hire_date || null
        ]);

        res.status(201).json({
            id: result.insertId,
            teacher_id: teacherId,
            message: 'Teacher created successfully'
        });
    } catch (error) {
        console.error('Create teacher error:', error.message);
        res.status(500).json({ error: 'Failed to create teacher' });
    }
});

// Update teacher (admin only)
router.put('/:id', roles.adminOnly, async (req, res) => {
    try {
        if (!Number.isInteger(parseInt(req.params.id))) {
            return res.status(400).json({ error: 'Invalid teacher ID' });
        }

        const { first_name, last_name, email, phone, qualification, specialization, status } = req.body;

        // Validate names if provided
        if (first_name !== undefined && first_name.length < 2) {
            return res.status(400).json({ error: 'First name must be at least 2 characters' });
        }
        if (last_name !== undefined && last_name.length < 2) {
            return res.status(400).json({ error: 'Last name must be at least 2 characters' });
        }

        // Validate email format
        if (email && !isValidEmail(email)) {
            return res.status(400).json({ error: 'Invalid email format' });
        }

        // Validate phone format
        if (phone && !isValidPhone(phone)) {
            return res.status(400).json({ error: 'Invalid phone format' });
        }

        // Validate status
        if (status && !['active', 'inactive', 'retired'].includes(status)) {
            return res.status(400).json({ error: 'Invalid status value' });
        }

        const updateFields = [];
        const updateValues = [];

        if (first_name !== undefined) {
            updateFields.push('first_name = ?');
            updateValues.push(first_name);
        }
        if (last_name !== undefined) {
            updateFields.push('last_name = ?');
            updateValues.push(last_name);
        }
        if (email !== undefined) {
            updateFields.push('email = ?');
            updateValues.push(email);
        }
        if (phone !== undefined) {
            updateFields.push('phone = ?');
            updateValues.push(phone);
        }
        if (qualification !== undefined) {
            updateFields.push('qualification = ?');
            updateValues.push(qualification);
        }
        if (specialization !== undefined) {
            updateFields.push('specialization = ?');
            updateValues.push(specialization);
        }
        if (status !== undefined) {
            updateFields.push('status = ?');
            updateValues.push(status);
        }

        if (updateFields.length === 0) {
            return res.status(400).json({ error: 'No fields to update' });
        }

        updateValues.push(req.params.id);

        await db.promise().query(
            `UPDATE teachers SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );

        res.json({ message: 'Teacher updated successfully' });
    } catch (error) {
        console.error('Update teacher error:', error.message);
        res.status(500).json({ error: 'Failed to update teacher' });
    }
});

// Delete teacher (admin only)
router.delete('/:id', roles.adminOnly, async (req, res) => {
    try {
        if (!Number.isInteger(parseInt(req.params.id))) {
            return res.status(400).json({ error: 'Invalid teacher ID' });
        }

        // Clean up related records first
        await db.promise().query('DELETE FROM teacher_subjects WHERE teacher_id = ?', [req.params.id]);
        const [result] = await db.promise().query('DELETE FROM teachers WHERE id = ?', [req.params.id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Teacher not found' });
        }

        res.json({ message: 'Teacher deleted successfully' });
    } catch (error) {
        console.error('Delete teacher error:', error.message);
        res.status(500).json({ error: 'Failed to delete teacher' });
    }
});

// Assign subjects to teacher (admin only)
router.post('/:id/subjects', roles.adminOnly, async (req, res) => {
    try {
        if (!Number.isInteger(parseInt(req.params.id))) {
            return res.status(400).json({ error: 'Invalid teacher ID' });
        }

        const { subject_id, class_id } = req.body;

        // Validate required fields
        if (!subject_id || !class_id) {
            return res.status(400).json({ error: 'subject_id and class_id are required' });
        }

        // Validate numeric IDs
        if (!Number.isInteger(parseInt(subject_id)) || !Number.isInteger(parseInt(class_id))) {
            return res.status(400).json({ error: 'Invalid subject or class ID' });
        }

        const [result] = await db.promise().query(`
            INSERT INTO teacher_subjects (teacher_id, subject_id, class_id)
            VALUES (?, ?, ?)
        `, [req.params.id, subject_id, class_id]);

        res.status(201).json({ 
            id: result.insertId,
            message: 'Subject assigned successfully' 
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'This subject is already assigned to this teacher for this class' });
        }
        console.error('Assign subject error:', error.message);
        res.status(500).json({ error: 'Failed to assign subject' });
    }
});

// Remove subject from teacher (admin only)
router.delete('/:teacherId/subjects/:subjectId', roles.adminOnly, async (req, res) => {
    try {
        if (!Number.isInteger(parseInt(req.params.teacherId)) || !Number.isInteger(parseInt(req.params.subjectId))) {
            return res.status(400).json({ error: 'Invalid teacher or subject ID' });
        }

        const [result] = await db.promise().query(
            'DELETE FROM teacher_subjects WHERE teacher_id = ? AND subject_id = ?',
            [req.params.teacherId, req.params.subjectId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Subject assignment not found' });
        }

        res.json({ message: 'Subject removed successfully' });
    } catch (error) {
        console.error('Remove subject error:', error.message);
        res.status(500).json({ error: 'Failed to remove subject' });
    }
});


// GET /:id/classes — classes this teacher is assigned to
router.get('/:id/classes', async (req, res) => {
    try {
        // Classes via subject assignments
        const [viaSubjects] = await db.promise().query(
            'SELECT DISTINCT c.*, l.name as level_name FROM teacher_subjects ts JOIN classes c ON ts.class_id=c.id LEFT JOIN levels l ON c.level_id=l.id WHERE ts.teacher_id=?',
            [req.params.id]
        );
        // Classes where teacher is the class teacher
        const [direct] = await db.promise().query(
            'SELECT c.*, l.name as level_name FROM classes c LEFT JOIN levels l ON c.level_id=l.id WHERE c.class_teacher_id=?',
            [req.params.id]
        );
        const seen = new Set();
        const rows = [];
        [...direct, ...viaSubjects].forEach(r => {
            if (!seen.has(r.id)) { seen.add(r.id); rows.push(r); }
        });
        // Add student counts
        const [counts] = await db.promise().query(
            "SELECT class_id, COUNT(*) as cnt FROM students WHERE status='active' GROUP BY class_id"
        );
        const countMap = {};
        counts.forEach(r => { countMap[r.class_id] = r.cnt; });
        rows.forEach(r => { r.student_count = countMap[r.id] || 0; });
        res.json(rows);
    } catch(e) { res.status(500).json({ error: e.message }); }
});

// Get teacher's subjects
router.get('/:id/subjects', async (req, res) => {
    try {
        const [subjects] = await db.promise().query(`
            SELECT ts.*, s.name as subject_name, c.name as class_name
            FROM teacher_subjects ts
            JOIN subjects s ON ts.subject_id = s.id
            JOIN classes c ON ts.class_id = c.id
            WHERE ts.teacher_id = ?
        `, [req.params.id]);

        res.json(subjects);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;