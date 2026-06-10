const express = require('express');
const db = require('../config/db');
const { allowRoles } = require('../middleware/roles');

const router = express.Router();

// Get all announcements (published only for regular users)
router.get('/', async (req, res) => {
    try {
        const [announcements] = await db.promise().query(`
            SELECT a.*, u.first_name, u.last_name
            FROM announcements a
            LEFT JOIN users u ON a.created_by = u.id
            WHERE a.status = 'published' OR a.created_by = ?
            ORDER BY a.is_pinned DESC, a.created_at DESC
            LIMIT 100
        `, [req.user?.id || 0]);

        res.json(announcements);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get all announcements (admin only)
router.get('/admin/all', allowRoles(['admin']), async (req, res) => {
    try {
        const [announcements] = await db.promise().query(`
            SELECT a.*, u.first_name, u.last_name
            FROM announcements a
            LEFT JOIN users u ON a.created_by = u.id
            ORDER BY a.is_pinned DESC, a.created_at DESC
            LIMIT 100
        `);

        res.json(announcements);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get announcement by ID
router.get('/:id', async (req, res) => {
    try {
        const [announcements] = await db.promise().query(`
            SELECT a.*, u.first_name, u.last_name
            FROM announcements a
            LEFT JOIN users u ON a.created_by = u.id
            WHERE a.id = ?
        `, [req.params.id]);

        if (announcements.length === 0) {
            return res.status(404).json({ error: 'Announcement not found' });
        }

        res.json(announcements[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Create announcement (admin only)
router.post('/', allowRoles(['admin']), async (req, res) => {
    try {
        const { title, description, content, category, priority, status, is_pinned } = req.body;

        if (!title || !description) {
            return res.status(400).json({ error: 'Title and description are required' });
        }

        const [result] = await db.promise().query(
            `INSERT INTO announcements (title, description, content, category, priority, created_by, status, is_pinned, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
            [title, description, content || '', category || 'general', priority || 'medium', req.user.id, status || 'published', is_pinned ? 1 : 0]
        );

        res.status(201).json({
            id: result.insertId,
            message: 'Announcement created successfully'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update announcement (admin only)
router.put('/:id', allowRoles(['admin']), async (req, res) => {
    try {
        const { title, description, content, category, priority, status, is_pinned } = req.body;

        const [result] = await db.promise().query(
            `UPDATE announcements 
             SET title = COALESCE(?, title),
                 description = COALESCE(?, description),
                 content = COALESCE(?, content),
                 category = COALESCE(?, category),
                 priority = COALESCE(?, priority),
                 status = COALESCE(?, status),
                 is_pinned = COALESCE(?, is_pinned)
             WHERE id = ?`,
            [title, description, content, category, priority, status, is_pinned !== undefined ? (is_pinned ? 1 : 0) : null, req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Announcement not found' });
        }

        res.json({ message: 'Announcement updated successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Toggle pin status (admin only)
router.patch('/:id/pin', allowRoles(['admin']), async (req, res) => {
    try {
        const { is_pinned } = req.body;

        const [result] = await db.promise().query(
            `UPDATE announcements SET is_pinned = ? WHERE id = ?`,
            [is_pinned ? 1 : 0, req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Announcement not found' });
        }

        res.json({ message: 'Announcement pin status updated' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete announcement (admin only)
router.delete('/:id', allowRoles(['admin']), async (req, res) => {
    try {
        const [result] = await db.promise().query('DELETE FROM announcements WHERE id = ?', [req.params.id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Announcement not found' });
        }

        res.json({ message: 'Announcement deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
