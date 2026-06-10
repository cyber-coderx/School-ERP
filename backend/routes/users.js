const express = require('express');
const db = require('../config/db');
const roles = require('../middleware/roles');

const router = express.Router();

// List users (admin only)
router.get('/', roles.adminOnly, async (req, res) => {
    try {
        const [users] = await db.promise().query('SELECT id, username, email, role FROM users ORDER BY id DESC');
        res.json(users);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get user
router.get('/:id', roles.adminOnly, async (req, res) => {
    try {
        const [users] = await db.promise().query('SELECT id, username, email, role FROM users WHERE id = ?', [req.params.id]);
        if (users.length === 0) return res.status(404).json({ error: 'User not found' });
        res.json(users[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete user
router.delete('/:id', roles.adminOnly, async (req, res) => {
    try {
        await db.promise().query('DELETE FROM users WHERE id = ?', [req.params.id]);
        res.json({ message: 'User deleted' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});


// PUT /api/users/:id — update user (username, role, name) + optional password change
router.put('/:id', roles.adminOnly, async (req, res) => {
    try {
        const { username, role, first_name, last_name, email, newPassword } = req.body;
        const updates = [];
        const vals = [];
        if (username) { updates.push('username=?'); vals.push(username); }
        if (role) { updates.push('role=?'); vals.push(role); }
        if (first_name) { updates.push('first_name=?'); vals.push(first_name); }
        if (last_name) { updates.push('last_name=?'); vals.push(last_name); }
        if (email !== undefined) { updates.push('email=?'); vals.push(email); }
        if (newPassword) {
            const bcrypt = require('bcryptjs');
            const hashed = await bcrypt.hash(newPassword, 10);
            updates.push('password=?'); vals.push(hashed);
        }
        if (!updates.length) return res.status(400).json({ error: 'No fields to update' });
        vals.push(req.params.id);
        await db.promise().query(`UPDATE users SET ${updates.join(',')} WHERE id=?`, vals);
        res.json({ message: 'User updated successfully' });
    } catch(e) {
        if (e.message && e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Username already taken' });
        res.status(500).json({ error: e.message });
    }
});

// POST /api/users — create user (alternative to /api/auth/register)
router.post('/', roles.adminOnly, async (req, res) => {
    try {
        const { username, password, role, first_name, last_name, email } = req.body;
        if (!username || !password || !role) return res.status(400).json({ error: 'username, password and role are required' });
        const bcrypt = require('bcryptjs');
        const hashed = await bcrypt.hash(password, 10);
        const [result] = await db.promise().query(
            'INSERT INTO users (username, password, role, first_name, last_name, email) VALUES (?,?,?,?,?,?)',
            [username, hashed, role, first_name||username, last_name||'', email||'']
        );
        res.status(201).json({ id: result.insertId, username, role, message: 'User created' });
    } catch(e) {
        if (e.message && e.message.includes('UNIQUE')) return res.status(409).json({ error: 'Username already taken' });
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;
