const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { adminOnly } = require('../middleware/roles');

router.get('/staff/:staffId', adminOnly, async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM disciplinary_records WHERE staff_id=? ORDER BY incident_date DESC', [req.params.staffId]);
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/', adminOnly, async (req, res) => {
  const { staff_id, incident_date, incident_type, description, action_taken, suspension_days } = req.body;
  if (!staff_id || !incident_date || !incident_type || !description) return res.status(400).json({ error: 'Required fields missing' });
  try {
    const [r] = await db.promise().query(
      'INSERT INTO disciplinary_records (staff_id, incident_date, incident_type, description, action_taken, suspension_days, recorded_by) VALUES (?,?,?,?,?,?,?)',
      [staff_id, incident_date, incident_type, description, action_taken||null, suspension_days||0, req.user.id]
    );
    res.status(201).json({ id: r.insertId, message: 'Disciplinary record logged' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', adminOnly, async (req, res) => {
  const { action_taken, suspension_days, description } = req.body;
  try {
    await db.promise().query('UPDATE disciplinary_records SET action_taken=?, suspension_days=?, description=? WHERE id=?', [action_taken||null, suspension_days||0, description, req.params.id]);
    res.json({ message: 'Record updated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', adminOnly, async (req, res) => {
  try {
    await db.promise().query('DELETE FROM disciplinary_records WHERE id=?', [req.params.id]);
    res.json({ message: 'Record deleted' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
