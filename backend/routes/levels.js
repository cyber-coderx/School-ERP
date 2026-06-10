const express = require('express');
const db = require('../config/db');
const { allowRoles } = require('../middleware/roles');

const router = express.Router();

// Get all levels
router.get('/', allowRoles(['admin', 'teacher']), async (req, res) => {
    try {
        const [levels] = await db.promise().query('SELECT * FROM levels ORDER BY display_order, name');
        res.json(levels);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get level by ID
router.get('/:id', allowRoles(['admin', 'teacher']), async (req, res) => {
    try {
        const [levels] = await db.promise().query('SELECT * FROM levels WHERE id = ?', [req.params.id]);
        if (levels.length === 0) {
            return res.status(404).json({ error: 'Level not found' });
        }
        res.json(levels[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
