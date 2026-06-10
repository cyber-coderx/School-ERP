const { logAction } = require('../middleware/audit');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const authMiddleware = require('../middleware/auth');
const roles = require('../middleware/roles');
require('dotenv').config();

const router = express.Router();

// Validate email format
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

// Login
router.post('/login', async (req, res) => {
    try {
        const { identifier, password } = req.body;
        
        // Validate input
        if (!identifier || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }
        
        // identifier = username OR email OR phone
        const [users] = await db.promise().query(
            `SELECT * FROM users 
             WHERE username = ? OR email = ? OR phone = ?`,
            [identifier, identifier, identifier]
        );

        if (users.length === 0) {
            await logAction(req, 'LOGIN_FAILED', 'auth', null, identifier, null, { reason: 'user_not_found' }).catch(()=>{});
            return res.status(401).json({ error: 'Invalid username or password' });
        }

        const user = users[0];

        const isValidPassword = await bcrypt.compare(password, user.password);

        if (!isValidPassword) {
            await logAction(req, 'LOGIN_FAILED', 'auth', null, identifier, null, { reason: 'wrong_password' }).catch(()=>{});
            return res.status(401).json({ error: 'Invalid username or password' });
        }

        // Update last login (audit)
        await db.promise().query(
            'UPDATE users SET last_login = NOW() WHERE id = ?',
            [user.id]
        );

        // Session support
        if (req.session) {
            req.session.user = {
                id: user.id,
                username: user.username,
                role: user.role,
                email: user.email
            };
        }

        // JWT token
        const token = jwt.sign(
            { id: user.id, role: user.role, teacher_id: user.teacher_id || null },
            process.env.JWT_SECRET || 'change-this-secret-in-production',
            { expiresIn: '24h' }
        );

        // Role-based dashboard hint
        let redirectTo = '/';
        if (user.role === 'admin') redirectTo = '/frontend/dashboard/admin-dashboard/admin_dashboard.html';
        if (user.role === 'teacher') redirectTo = '/frontend/dashboard/teacher-dashboard/teacher_dashboard.html';
        if (user.role === 'finance') redirectTo = '/frontend/dashboard/finance-dashboard/finance_dashboard.html';
        if (user.role === 'student') redirectTo = '/frontend/dashboard/dashboard.html';

        await logAction(req, 'LOGIN_SUCCESS', 'auth', user.id, user.username, null, { role: user.role });
        res.json({
            token,
            user: {
                id: user.id,
                username: user.username,
                role: user.role,
                email: user.email
            },
            redirectTo
        });

    } catch (error) {
        console.error('Login error:', error.message);
        res.status(500).json({ error: 'Server error. Please try again later.' });
    }
});

// Register (admin only)
router.post('/register', authMiddleware, roles.adminOnly, async (req, res) => {
    try {
        const { username, password, role, email, phone, first_name, last_name } = req.body;

        // Validate required fields
        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }

        // Validate username length
        if (username.length < 3) {
            return res.status(400).json({ error: 'Username must be at least 3 characters' });
        }

        // Validate password strength
        if (password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters' });
        }

        // Validate email if provided
        if (email && !isValidEmail(email)) {
            return res.status(400).json({ error: 'Invalid email format' });
        }

        // Check for existing username or email
        const [existing] = await db.promise().query(
            'SELECT id FROM users WHERE username = ? OR (email = ? AND email IS NOT NULL)',
            [username, email]
        );

        if (existing.length > 0) {
            return res.status(409).json({ error: 'Username or email already in use' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const [result] = await db.promise().query(
            'INSERT INTO users (username, password, role, email, phone, first_name, last_name) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [username, hashedPassword, role || 'admin', email || null, phone || null, first_name || null, last_name || null]
        );

        res.status(201).json({ 
            id: result.insertId, 
            message: 'User created successfully',
            user: {
                id: result.insertId,
                username,
                role: role || 'admin',
                email
            }
        });
    } catch (error) {
        console.error('Register error:', error.message);
        res.status(500).json({ error: 'Failed to create user. Please try again.' });
    }
});

// Get current user
router.get('/me', authMiddleware, async (req, res) => {
    try {
        const [users] = await db.promise().query(
            'SELECT id, username, role, email, first_name, last_name FROM users WHERE id = ?', 
            [req.user.id]
        );
        if (users.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json(users[0]);
    } catch (error) {
        console.error('Get user error:', error.message);
        res.status(500).json({ error: 'Failed to retrieve user information' });
    }
});

// Logout (optional - mainly for session cleanup)
router.post('/logout', authMiddleware, async (req, res) => {
    try {
        await logAction(req, 'LOGOUT', 'auth', req.user?.id, req.user?.username, null, null).catch(()=>{});
        if (req.session) {
            req.session.destroy((err) => {
                if (err) {
                    return res.status(500).json({ error: 'Failed to logout' });
                }
                res.clearCookie('connect.sid');
                res.json({ message: 'Logged out successfully' });
            });
        } else {
            res.json({ message: 'Logged out successfully' });
        }
    } catch (error) {
        console.error('Logout error:', error.message);
        res.status(500).json({ error: 'Logout failed' });
    }
});

module.exports = router;
// Audit logging is handled by the middleware layer
// Login events are not easily intercepted here without restructuring the route
// The logAction function is available for manual calls where needed
