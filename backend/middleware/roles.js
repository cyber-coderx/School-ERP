// Role-based access control middleware
function ensureRole(req, res, next, role) {
    const user = req.user || (req.session && req.session.user);
    if (!user) return res.status(401).json({ error: 'Not authenticated' });
    if (user.role !== role) return res.status(403).json({ error: 'Forbidden - insufficient role' });
    next();
}

module.exports = {
    adminOnly: (req, res, next) => ensureRole(req, res, next, 'admin'),
    teacherOnly: (req, res, next) => ensureRole(req, res, next, 'teacher'),
    financeOnly: (req, res, next) => ensureRole(req, res, next, 'finance'),
    // allow an array of roles (e.g. ['admin','finance'])
    allowRoles: (roles) => (req, res, next) => {
        const user = req.user || (req.session && req.session.user);
        if (!user) return res.status(401).json({ error: 'Not authenticated' });
        if (!Array.isArray(roles)) roles = [roles];
        if (!roles.includes(user.role)) return res.status(403).json({ error: 'Forbidden - insufficient role' });
        next();
    }
};
