/**
 * Staff Attendance Routes
 * GET  /api/staff-attendance/date/:date     — all staff for a date
 * POST /api/staff-attendance                — record attendance
 * PUT  /api/staff-attendance/:id            — correct record
 * GET  /api/staff-attendance/staff/:staffId — history
 * GET  /api/staff-attendance/summary/:staffId — monthly summary
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { adminOnly, allowRoles } = require('../middleware/roles');

router.get('/date/:date', adminOnly, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT sa.*, s.full_name, s.staff_id, sc.name as category FROM staff_attendance sa JOIN staff s ON sa.staff_id=s.id LEFT JOIN staff_categories sc ON s.category_id=sc.id WHERE sa.date=? ORDER BY s.full_name',
      [req.params.date]
    );
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/', adminOnly, async (req, res) => {
  const { records, date } = req.body; // records: [{staff_id, status, clock_in, clock_out, notes}]
  if (!records?.length || !date) return res.status(400).json({ error: 'records and date required' });
  try {
    let saved = 0;
    for (const r of records) {
      await db.promise().query(
        'INSERT INTO staff_attendance (staff_id, date, status, clock_in, clock_out, recorded_by, notes) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE status=VALUES(status), clock_in=VALUES(clock_in), clock_out=VALUES(clock_out), recorded_by=VALUES(recorded_by), notes=VALUES(notes)',
        [r.staff_id, date, r.status||'Present', r.clock_in||null, r.clock_out||null, req.user.id, r.notes||null]
      );
      saved++;
    }
    res.status(201).json({ message: `${saved} attendance records saved`, date });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', adminOnly, async (req, res) => {
  const { status, clock_in, clock_out, notes } = req.body;
  try {
    await db.promise().query('UPDATE staff_attendance SET status=?, clock_in=?, clock_out=?, notes=? WHERE id=?', [status, clock_in||null, clock_out||null, notes||null, req.params.id]);
    res.json({ message: 'Record updated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.get('/staff/:staffId', allowRoles(['admin','finance']), async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM staff_attendance WHERE staff_id=? ORDER BY date DESC LIMIT 60', [req.params.staffId]);
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.get('/summary/:staffId', adminOnly, async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT status, COUNT(*) as count FROM staff_attendance WHERE staff_id=? GROUP BY status', [req.params.staffId]);
    const summary = { present: 0, absent: 0, late: 0, on_leave: 0, total: 0 };
    rows.forEach(r => {
      const k = r.status.toLowerCase().replace(' ', '_');
      summary[k] = r.count; summary.total += r.count;
    });
    res.json(summary);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
