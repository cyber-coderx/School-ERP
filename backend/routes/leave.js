const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { adminOnly, allowRoles } = require('../middleware/roles');

router.get('/', adminOnly, async (req, res) => {
  try {
    let [rows] = await db.promise().query('SELECT lr.*, s.full_name, s.staff_id FROM leave_requests lr JOIN staff s ON lr.staff_id=s.id ORDER BY lr.created_at DESC');
    if (req.query.status) rows = rows.filter(r => r.status === req.query.status);
    if (req.query.staff_id) rows = rows.filter(r => String(r.staff_id) === String(req.query.staff_id));
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.get('/staff/:staffId', allowRoles(['admin','finance']), async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM leave_requests WHERE staff_id=? ORDER BY created_at DESC', [req.params.staffId]);
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/', adminOnly, async (req, res) => {
  const { staff_id, leave_type, start_date, end_date, reason } = req.body;
  if (!staff_id || !leave_type || !start_date || !end_date) return res.status(400).json({ error: 'All fields required' });
  const d1 = new Date(start_date), d2 = new Date(end_date);
  const total_days = Math.max(1, Math.ceil((d2-d1)/(1000*60*60*24))+1);
  try {
    const [r] = await db.promise().query('INSERT INTO leave_requests (staff_id, leave_type, start_date, end_date, total_days, reason, status) VALUES (?,?,?,?,?,?,?)', [staff_id, leave_type, start_date, end_date, total_days, reason||null, 'Pending']);
    res.status(201).json({ id: r.insertId, total_days, status: 'Pending', message: 'Leave request submitted' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.patch('/:id/approve', adminOnly, async (req, res) => {
  const { notes } = req.body;
  try {
    await db.promise().query("UPDATE leave_requests SET status='Approved', reviewed_by=?, reviewed_at=?, review_notes=? WHERE id=?", [req.user.id, new Date().toISOString(), notes||null, req.params.id]);
    res.json({ message: 'Leave request approved' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.patch('/:id/reject', adminOnly, async (req, res) => {
  const { notes } = req.body;
  if (!notes) return res.status(400).json({ error: 'Rejection reason required' });
  try {
    await db.promise().query("UPDATE leave_requests SET status='Rejected', reviewed_by=?, reviewed_at=?, review_notes=? WHERE id=?", [req.user.id, new Date().toISOString(), notes, req.params.id]);
    res.json({ message: 'Leave request rejected' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', adminOnly, async (req, res) => {
  try {
    await db.promise().query("DELETE FROM leave_requests WHERE id=? AND status='Pending'", [req.params.id]);
    res.json({ message: 'Leave request deleted' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
