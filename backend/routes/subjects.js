const express = require('express');
const db = require('../config/db');
const roles = require('../middleware/roles');

const router = express.Router();

// Get all subjects
router.get('/', async (req, res) => {
    try {
        const [subjects] = await db.promise().query('SELECT * FROM subjects ORDER BY name');
        res.json(subjects);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Create subject (admin only)
router.post('/', roles.adminOnly, async (req, res) => {
    const { name, code, description = '', category = 'core' } = req.body;

    if (!name || !code) {
        return res.status(400).json({ error: 'Name and code are required' });
    }

    try {
        const [result] = await db.promise().query(
            'INSERT INTO subjects (name, code, description, category) VALUES (?, ?, ?, ?)',
            [name, code, description, category]
        );

        res.status(201).json({
            id: result.insertId,
            message: 'Subject created successfully'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Assign subject to class (admin only)
router.post('/assign', roles.adminOnly, async (req, res) => {
    const { class_id, subject_id } = req.body;

    try {
        await db.promise().query(
            'INSERT INTO class_subjects (class_id, subject_id) VALUES (?, ?)',
            [class_id, subject_id]
        );

        res.status(201).json({ message: 'Subject assigned to class successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get subjects by class
router.get('/class/:classId', async (req, res) => {
    try {
        const [subjects] = await db.promise().query(`
            SELECT s.*, cs.id as assignment_id
            FROM subjects s
            JOIN class_subjects cs ON s.id = cs.subject_id
            WHERE cs.class_id = ?
            ORDER BY s.name
        `, [req.params.classId]);

        res.json(subjects);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update subject (admin only)
router.put('/:id', roles.adminOnly, async (req, res) => {
    const { name, code, description, category } = req.body;

    try {
        await db.promise().query(
            'UPDATE subjects SET name = ?, code = ?, description = ?, category = ? WHERE id = ?',
            [name, code, description || '', category || 'core', req.params.id]
        );

        res.json({ message: 'Subject updated successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete subject (admin only)
router.delete('/:id', roles.adminOnly, async (req, res) => {
    try {
        await db.promise().query('DELETE FROM subjects WHERE id = ?', [req.params.id]);
        res.json({ message: 'Subject deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;