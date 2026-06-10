/**
 * Terms Routes
 * GET   /api/terms          — list all (optionally ?academic_year_id=N)
 * POST  /api/terms          — create
 * PATCH /api/terms/:id/activate — set active
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { adminOnly } = require('../middleware/roles');

router.get('/', async (req, res) => {
  try {
    const { academic_year_id } = req.query;
    let rows;
    if (academic_year_id) {
      [rows] = await db.promise().query('SELECT t.*, ay.name as year_name FROM terms t LEFT JOIN academic_years ay ON t.academic_year_id=ay.id WHERE t.academic_year_id=? ORDER BY t.start_date', [academic_year_id]);
    } else {
      [rows] = await db.promise().query('SELECT t.*, ay.name as year_name FROM terms t LEFT JOIN academic_years ay ON t.academic_year_id=ay.id ORDER BY ay.start_date DESC, t.start_date');
    }
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/', adminOnly, async (req, res) => {
  const { academic_year_id, name, start_date, end_date } = req.body;
  if (!academic_year_id || !name || !start_date || !end_date) return res.status(400).json({ error: 'All fields required' });
  try {
    const [r] = await db.promise().query('INSERT INTO terms (academic_year_id, name, start_date, end_date, is_active) VALUES (?,?,?,?,?)', [academic_year_id, name, start_date, end_date, false]);
    res.status(201).json({ id: r.insertId, name, start_date, end_date, is_active: false, message: 'Term created' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.patch('/:id/activate', adminOnly, async (req, res) => {
  try {
    await db.promise().query("UPDATE terms SET is_active = 0");
    await db.promise().query("UPDATE terms SET is_active = 1 WHERE id = ?", [req.params.id]);
    const [rows] = await db.promise().query('SELECT * FROM terms WHERE id = ?', [req.params.id]);
    await db.promise().query("UPDATE settings SET value = ? WHERE key = 'current_term'", [rows[0]?.name]);
    res.json({ message: 'Term activated', term: rows[0] });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
