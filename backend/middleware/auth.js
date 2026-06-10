const jwt = require('jsonwebtoken');
require('dotenv').config();

// Authentication middleware - accepts either an express-session user or a Bearer JWT
const authMiddleware = (req, res, next) => {
    // Session-based auth (preferred)
    if (req.session && req.session.user) {
        req.user = req.session.user;
        return next();
    }

    // Fallback to JWT in Authorization header
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
        return res.status(401).json({ error: 'Authentication required' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key-change-in-production');
        req.user = decoded;
        next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ error: 'Token expired' });
        }
        return res.status(401).json({ error: 'Invalid token' });
    }
};

module.exports = authMiddleware;
