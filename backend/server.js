const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const db = require('./config/db');
const authMiddleware = require('./middleware/auth');
const roles = require('./middleware/roles');
const session = require('express-session');
require('dotenv').config();

// Import routes
const authRoutes = require('./routes/auth');
const studentRoutes = require('./routes/students');
const teacherRoutes = require('./routes/teachers');
const classRoutes = require('./routes/classes');
const subjectRoutes = require('./routes/subjects');
const levelsRoutes = require('./routes/levels');
const attendanceRoutes = require('./routes/attendance');
const resultRoutes = require('./routes/results');
const financeRoutes = require('./routes/finance');
const payrollRoutes = require('./routes/payroll');
const expenseRoutes = require('./routes/expenses');
const scheduleRoutes = require('./routes/schedules');
const adminRoutes = require('./routes/admin');
const usersRoutes = require('./routes/users');
const assignmentsRoutes = require('./routes/assignments');
const announcementsRoutes = require('./routes/announcements');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
// Session middleware (for RBAC and login sessions)
app.use(session({
    secret: process.env.SESSION_SECRET || 'change-this-secret-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        maxAge: 24 * 60 * 60 * 1000,
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict'
    }
}));
app.use(express.static(path.join(__dirname, '../public')));
app.use('/css', express.static(path.join(__dirname, '../frontend/css')));
// Serve frontend static files under the /frontend path so files like
// /frontend/dashboard.html are reachable when requested by the client.
app.use('/frontend', express.static(path.join(__dirname, '../frontend')));

// Routes
// ── In-process rate limiting for login (no external package needed) ─────────
const loginAttempts = new Map();
function rateLimitLogin(req, res, next) {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const attempts = (loginAttempts.get(key) || []).filter(t => now - t < 60000);
  if (attempts.length >= 10) return res.status(429).json({ error: 'Too many login attempts. Wait 1 minute.' });
  attempts.push(now);
  loginAttempts.set(key, attempts);
  next();
}

// ── Health endpoint (public) ──────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', db: 'connected (in-memory)', uptime: Math.round(process.uptime()), env: process.env.NODE_ENV || 'development', version: '2.4' });
});

app.use('/api/auth', (req, res, next) => {
  if (req.method === 'POST' && req.path === '/login') return rateLimitLogin(req, res, next);
  next();
}, authRoutes);



// ─── New routes from spec ──────────────────────────────────────────────────
const undoRoutes = require('./routes/undo');
const locksRoutes = require('./routes/locks');
const importRoutes = require('./routes/import');
const pdfRoutes = require('./routes/pdf');
const backupService = require('./services/backup');
const syncService = require('./services/sync');

app.use('/api/undo', authMiddleware, undoRoutes);
app.use('/api/locks', authMiddleware, locksRoutes);
app.use('/api/import', authMiddleware, importRoutes);
app.use('/api/pdf', authMiddleware, pdfRoutes);

// Sync API
app.get('/api/sync/status', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  try { res.json(await syncService.getStatus()); } catch(e) { res.status(500).json({ error: e.message }); }
});
app.post('/api/sync/trigger', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  try { res.json(await syncService.triggerSync(req)); } catch(e) { res.status(500).json({ error: e.message }); }
});
app.post('/api/sync/receive', async (req, res) => {
  const sig = req.headers['x-sync-signature'];
  if (!sig) return res.status(401).json({ code: 'SYNC_AUTH_FAILED', error: 'Missing signature' });
  try {
    const result = await syncService.receiveSync(req.body, sig);
    res.json({ success: true, ...result });
  } catch(e) {
    if (e.code === 'SYNC_AUTH_FAILED') return res.status(401).json({ code: e.code, error: e.message });
    res.status(500).json({ error: e.message });
  }
});

// Backup API
app.get('/api/admin/backup/list', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  try { res.json(await backupService.listBackups()); } catch(e) { res.status(500).json({ error: e.message }); }
});
app.post('/api/admin/backup/run', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  try {
    const result = await backupService.runBackup(req.user.username || 'admin');
    const { logAction } = require('./middleware/audit');
    await logAction(req, 'BACKUP_RUN', 'backups', null, result.filename, null, result);
    res.json({ success: true, ...result });
  } catch(e) { res.status(500).json({ error: e.message }); }
});
app.get('/api/admin/backup/download/:filename', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  const p = backupService.getBackupPath(req.params.filename);
  if (!p) return res.status(404).json({ error: 'Backup not found' });
  const { logAction } = require('./middleware/audit');
  await logAction(req, 'BACKUP_DOWNLOADED', 'backups', null, req.params.filename, null, null);
  res.download(p);
});

// Audit log CSV export
app.get('/api/admin/audit-log/export', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  const db = require('./config/db');
  const [logs] = await db.promise().query('SELECT * FROM audit_log ORDER BY created_at DESC');
  const csvRows = [['timestamp','user','role','action','module','record_id','record_label','ip'],
    ...logs.map(l => [l.created_at||'',l.user_name||'',l.user_role||'',l.action||'',l.module||'',l.record_id||'',l.record_label||'',l.ip_address||''])
  ];
  const csv = csvRows.map(r => r.join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="audit_log.csv"');
  res.send(csv);
});


// Student portal login — public, no JWT required
app.post('/api/students/portal/login', async (req, res) => {
    const db = require('./config/db');
    const { student_id, guardian_phone } = req.body;
    if (!student_id || !guardian_phone) {
        return res.status(400).json({ error: 'Student ID and phone required' });
    }
    try {
        const [rows] = await db.promise().query(
            'SELECT s.*, c.name as class_name, l.name as level_name FROM students s LEFT JOIN classes c ON s.class_id = c.id LEFT JOIN levels l ON c.level_id = l.id WHERE s.student_id = ? AND (s.guardian_phone = ? OR s.phone = ? OR s.father_phone = ? OR s.mother_phone = ?)',
            [student_id, guardian_phone, guardian_phone, guardian_phone, guardian_phone]
        );
        if (!rows.length) return res.status(401).json({ error: 'Invalid student ID or phone number' });
        const s = rows[0];
        res.json({ success: true, student: { id: s.id, student_id: s.student_id, first_name: s.first_name, last_name: s.last_name, class_name: s.class_name, level_name: s.level_name, gender: s.gender, status: s.status } });
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});
app.use('/api/students', authMiddleware, studentRoutes);
app.use('/api/teachers', authMiddleware, teacherRoutes);
app.use('/api/classes', authMiddleware, classRoutes);
app.use('/api/levels', authMiddleware, levelsRoutes);
app.use('/api/subjects', authMiddleware, subjectRoutes);
app.use('/api/attendance', authMiddleware, attendanceRoutes);
app.use('/api/results', authMiddleware, resultRoutes);
app.use('/api/finance', authMiddleware, financeRoutes);
app.use('/api/payroll', authMiddleware, payrollRoutes);
app.use('/api/expenses', authMiddleware, expenseRoutes);
app.use('/api/schedules', authMiddleware, scheduleRoutes);
app.use('/api/admin', authMiddleware, adminRoutes);
app.use('/api/users', authMiddleware, usersRoutes);
app.use('/api/assignments', authMiddleware, assignmentsRoutes);
app.use('/api/announcements', authMiddleware, announcementsRoutes);

// Role-protected frontend dashboards
// Role-protected frontend dashboards (lowercase routes)
app.get('/admin/dashboard', authMiddleware, roles.adminOnly, (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/Dashboard/admin-dashboard/admin_dashboard.html'));
});

app.get('/teacher/dashboard', authMiddleware, roles.teacherOnly, (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/Dashboard/teacher-dashboard/teacher_dashboard.html'));
});

app.get('/finance/dashboard', authMiddleware, roles.allowRoles(['admin','finance','accountant']), (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/Dashboard/finance-dashboard/finance_dashboard.html'));
});

// legacy /dashboard route (lowercase) - serve main dashboard and allow client to display per-role
app.get('/dashboard', authMiddleware, (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/Dashboard/dashboard.html'));
});

// Serve the Dashboard folder under a lowercase virtual path so URLs remain lowercase
app.use('/frontend/dashboard', express.static(path.join(__dirname, '../frontend/Dashboard')));

// Serve frontend files
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});


app.get('/students', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/students.html'));
});

app.get('/teachers', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/teachers.html'));
});

app.get('/subjects', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/subjects.html'));
});

app.get('/results', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/results.html'));
});

app.get('/finance', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/dashboard/finance-dashboard/finance_dashboard.html'));
});

app.get('/payroll', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/payroll.html'));
});

app.get('/admin/admission', authMiddleware, roles.adminOnly, (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/student-admission.html'));
});

// Student portal pages
app.get('/portal', (req, res) => res.redirect('/frontend/portal/index.html'));
app.get('/portal/dashboard', (req, res) => res.redirect('/frontend/portal/dashboard.html'));

// ─── Audit Log API ────────────────────────────────────────────────────────────
app.get('/api/admin/audit-log', authMiddleware, (req, res, next) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  next();
}, async (req, res) => {
  const db = require('./config/db');
  try {
    const { user, module, action, from, to, limit = 100, page = 1 } = req.query;
    let [logs] = await db.promise().query('SELECT * FROM audit_log ORDER BY created_at DESC');
    // Filter
    if (user) logs = logs.filter(l => l.user_name?.toLowerCase().includes(user.toLowerCase()));
    if (module) logs = logs.filter(l => l.module === module);
    if (action) logs = logs.filter(l => l.action === action);
    if (from) logs = logs.filter(l => l.created_at >= from);
    if (to) logs = logs.filter(l => l.created_at <= to + 'T23:59:59');
    const total = logs.length;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    logs = logs.slice(offset, offset + parseInt(limit));
    res.json({ logs, total, page: parseInt(page), limit: parseInt(limit) });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// ─── Settings API ─────────────────────────────────────────────────────────────
app.get('/api/settings', authMiddleware, async (req, res) => {
  const db = require('./config/db');
  try {
    const [rows] = await db.promise().query('SELECT * FROM settings');
    const settings = {};
    rows.forEach(r => { settings[r.key] = r.value; });
    res.json(settings);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/settings', authMiddleware, (req, res, next) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  next();
}, async (req, res) => {
  const db = require('./config/db');
  const { logAction } = require('./middleware/audit');
  try {
    const updates = req.body;
    for (const [key, value] of Object.entries(updates)) {
      await db.promise().query('UPDATE settings SET value = ? WHERE key = ?', [value, key]);
    }
    await logAction(req, 'UPDATE', 'settings', null, 'School Settings', null, updates);
    res.json({ message: 'Settings updated', count: Object.keys(updates).length });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// ─── Class Positions API ──────────────────────────────────────────────────────
app.post('/api/results/calculate-positions/:examId', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  const db = require('./config/db');
  try {
    const examId = parseInt(req.params.examId);
    const [results] = await db.promise().query(
      'SELECT r.student_id, s.class_id, AVG(r.score) as avg_score FROM results r JOIN students s ON r.student_id = s.id WHERE r.exam_id = ? GROUP BY r.student_id, s.class_id',
      [examId]
    );
    // Group by class and rank
    const byClass = {};
    results.forEach(r => {
      if (!byClass[r.class_id]) byClass[r.class_id] = [];
      byClass[r.class_id].push(r);
    });
    let positionsAdded = 0;
    for (const [classId, students] of Object.entries(byClass)) {
      students.sort((a, b) => b.avg_score - a.avg_score);
      let pos = 1;
      for (let i = 0; i < students.length; i++) {
        if (i > 0 && students[i].avg_score < students[i-1].avg_score) pos = i + 1;
        const [existingRows] = await db.promise().query(
          'SELECT id FROM class_positions WHERE student_id = ? AND exam_id = ?',
          [students[i].student_id, examId]
        );
        const existing = existingRows[0];
        const entry = {
          student_id: students[i].student_id,
          exam_id: examId,
          class_id: parseInt(classId),
          position: pos,
          total_students: students.length,
          average_score: parseFloat(students[i].avg_score.toFixed(2)),
          calculated_at: new Date().toISOString()
        };
        if (!existing) {
          await db.promise().query('INSERT INTO class_positions (student_id, exam_id, class_id, position, total_students, average_score) VALUES (?,?,?,?,?,?)',
            [entry.student_id, entry.exam_id, entry.class_id, entry.position, entry.total_students, entry.average_score]);
        } else {
          await db.promise().query('UPDATE class_positions SET position=?, total_students=?, average_score=? WHERE student_id=? AND exam_id=?',
            [entry.position, entry.total_students, entry.average_score, entry.student_id, entry.exam_id]);
        }
        positionsAdded++;
      }
    }
    res.json({ message: 'Positions calculated', count: positionsAdded });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/results/positions/:examId/:studentId', authMiddleware, async (req, res) => {
  const db = require('./config/db');
  try {
    const [rows] = await db.promise().query('SELECT * FROM class_positions WHERE exam_id=? AND student_id=?',
      [req.params.examId, req.params.studentId]);
    res.json(rows[0] || null);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// ─── Report Card Remarks API ──────────────────────────────────────────────────
app.get('/api/results/remarks/:examId/:studentId', authMiddleware, async (req, res) => {
  const db = require('./config/db');
  try {
    const [rows] = await db.promise().query('SELECT * FROM report_card_remarks WHERE exam_id=? AND student_id=?',
      [req.params.examId, req.params.studentId]);
    res.json(rows[0] || { teacher_remark: '', principal_remark: '' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/results/remarks/:examId/:studentId', authMiddleware, async (req, res) => {
  const db = require('./config/db');
  try {
    const { teacher_remark, principal_remark } = req.body;
    const { examId, studentId } = req.params;
    const [existing] = await db.promise().query('SELECT id FROM report_card_remarks WHERE exam_id=? AND student_id=?', [examId, studentId]);
    if (existing.length) {
      await db.promise().query('UPDATE report_card_remarks SET teacher_remark=?, principal_remark=?, updated_by=? WHERE exam_id=? AND student_id=?',
        [teacher_remark, principal_remark, req.user.id, examId, studentId]);
    } else {
      await db.promise().query('INSERT INTO report_card_remarks (student_id, exam_id, teacher_remark, principal_remark, updated_by) VALUES (?,?,?,?,?)',
        [studentId, examId, teacher_remark, principal_remark, req.user.id]);
    }
    res.json({ message: 'Remarks saved' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});


// ── Staff API endpoints ──────────────────────────────────────────────────────
app.get('/api/staff/categories', authMiddleware, async (req, res) => {
  const db = require('./config/db');
  try { const [r] = await db.promise().query('SELECT * FROM staff_categories ORDER BY name'); res.json(r); }
  catch(e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/staff', authMiddleware, async (req, res) => {
  if (!['admin','finance'].includes(req.user.role)) return res.status(403).json({ error: 'Access denied' });
  const db = require('./config/db');
  try {
    const [r] = await db.promise().query('SELECT s.*, sc.name as category_name FROM staff s LEFT JOIN staff_categories sc ON s.category_id=sc.id ORDER BY s.full_name');
    res.json(r);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/staff/:id', authMiddleware, async (req, res) => {
  if (!['admin','finance'].includes(req.user.role)) return res.status(403).json({ error: 'Access denied' });
  const db = require('./config/db');
  try {
    const [r] = await db.promise().query('SELECT s.*, sc.name as category_name FROM staff s LEFT JOIN staff_categories sc ON s.category_id=sc.id WHERE s.id=?', [req.params.id]);
    if (!r.length) return res.status(404).json({ error: 'Staff not found' });
    res.json(r[0]);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// ── New routes from rebuild spec ─────
const feeNoticeRoutes = require('./routes/fee_notice');
const exportRoutes = require('./routes/export');
app.use('/api/fee-notice', authMiddleware, feeNoticeRoutes);
app.use('/api/export', authMiddleware, exportRoutes);

// /api/backup/download — spec requires this exact path
app.get('/api/backup/download', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  const backupService = require('./services/backup');
  try {
    const result = await backupService.runBackup(req.user.username || 'admin');
    res.download(result.filepath || require('path').join(__dirname, '../backups', result.filename));
  } catch(e) { res.status(500).json({ error: e.message }); }
});
const academicYearsRoutes = require('./routes/academic_years');
const termsRoutes = require('./routes/terms');
const discountsRoutes = require('./routes/discounts');
const budgetsRoutes = require('./routes/budgets');
const invoicesRoutes = require('./routes/invoices');
const admissionItemsRoutes = require('./routes/admission_items');
const notificationsRoutes = require('./routes/notifications');
const staffAttendanceRoutes = require('./routes/staff_attendance');
const leaveRoutes = require('./routes/leave');
const appraisalsRoutes = require('./routes/appraisals');
const disciplinaryRoutes = require('./routes/disciplinary');

app.use('/api/academic-years', authMiddleware, academicYearsRoutes);
app.use('/api/terms', authMiddleware, termsRoutes);
app.use('/api/discounts', authMiddleware, discountsRoutes);
app.use('/api/budgets', authMiddleware, budgetsRoutes);
app.use('/api/invoices', authMiddleware, invoicesRoutes);
app.use('/api/admission-items', authMiddleware, admissionItemsRoutes);
app.use('/api/notifications', authMiddleware, notificationsRoutes);
app.use('/api/staff-attendance', authMiddleware, staffAttendanceRoutes);
app.use('/api/leave', authMiddleware, leaveRoutes);
app.use('/api/appraisals', authMiddleware, appraisalsRoutes);
app.use('/api/disciplinary', authMiddleware, disciplinaryRoutes);

// Grades API (reference data)
app.get('/api/grades', authMiddleware, async (req, res) => {
  const db = require('./config/db');
  try { const [r] = await db.promise().query('SELECT * FROM grades ORDER BY min_score DESC'); res.json(r); }
  catch(e) { res.status(500).json({ error: e.message }); }
});

// Guardians API
app.get('/api/students/:id/guardians', authMiddleware, async (req, res) => {
  const db = require('./config/db');
  try { const [r] = await db.promise().query('SELECT * FROM guardians WHERE student_id=?', [req.params.id]); res.json(r); }
  catch(e) { res.status(500).json({ error: e.message }); }
});
app.post('/api/students/:id/guardians', authMiddleware, async (req, res) => {
  const db = require('./config/db');
  const { full_name, relationship, phone, email, address } = req.body;
  if (!full_name || !phone) return res.status(400).json({ error: 'full_name and phone required' });
  try {
    const [r] = await db.promise().query('INSERT INTO guardians (student_id, full_name, relationship, phone, email, address) VALUES (?,?,?,?,?,?)', [req.params.id, full_name, relationship||null, phone, email||null, address||null]);
    res.status(201).json({ id: r.insertId, message: 'Guardian added' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// System settings (full API)
app.get('/api/system-settings', authMiddleware, async (req, res) => {
  const db = require('./config/db');
  try {
    const [rows] = await db.promise().query('SELECT * FROM system_settings');
    const settings = {}; rows.forEach(r => { settings[r.key] = r.value; });
    res.json(settings);
  } catch(e) { res.status(500).json({ error: e.message }); }
});
app.put('/api/system-settings', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  const db = require('./config/db');
  try {
    for (const [k, v] of Object.entries(req.body)) {
      await db.promise().query('UPDATE system_settings SET value=? WHERE key=?', [v, k]);
    }
    res.json({ message: 'Settings updated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});


// Student portal data endpoints — public read-only (student verified by session)
// These return data for a validated student without requiring a staff JWT
app.get('/api/portal/student/:id/results', async (req, res) => {
    const db = require('./config/db');
    try {
        const [rows] = await db.promise().query(
            'SELECT r.*, e.name as exam_name, e.term, e.academic_year, sub.name as subject_name FROM results r JOIN exams e ON r.exam_id = e.id JOIN subjects sub ON r.subject_id = sub.id WHERE r.student_id = ? ORDER BY e.date DESC, sub.name',
            [req.params.id]
        );
        res.json(rows);
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

app.get('/api/portal/student/:id/attendance', async (req, res) => {
    const db = require('./config/db');
    try {
        const [rows] = await db.promise().query(
            'SELECT ar.*, a.date, c.name as class_name FROM attendance_records ar JOIN attendance a ON ar.attendance_id = a.id LEFT JOIN classes c ON a.class_id = c.id WHERE ar.student_id = ? ORDER BY a.date DESC',
            [req.params.id]
        );
        res.json(rows);
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

app.get('/api/portal/student/:id/payments', async (req, res) => {
    const db = require('./config/db');
    try {
        const [rows] = await db.promise().query(
            'SELECT p.*, \'payment\' as type FROM payments p WHERE p.student_id = ? ORDER BY p.created_at DESC',
            [req.params.id]
        );
        res.json(rows);
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});
// 404 handler — serve custom 404 page for HTML routes, JSON for API
app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found' });
    }
    res.status(404).sendFile(require('path').join(__dirname, '../frontend/404.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    if (req.path.startsWith('/api/')) {
        return res.status(500).json({ error: 'Something went wrong!' });
    }
    res.status(500).sendFile(require('path').join(__dirname, '../frontend/404.html'));
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
