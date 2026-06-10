/**
 * Academic Years Routes
 * GET    /api/academic-years       — list all
 * POST   /api/academic-years       — create
 * PATCH  /api/academic-years/:id/activate — set active
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { adminOnly } = require('../middleware/roles');

router.get('/', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM academic_years ORDER BY start_date DESC');
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/', adminOnly, async (req, res) => {
  const { name, start_date, end_date } = req.body;
  if (!name || !start_date || !end_date) return res.status(400).json({ error: 'name, start_date, end_date required' });
  try {
    const [r] = await db.promise().query('INSERT INTO academic_years (name, start_date, end_date, is_active) VALUES (?,?,?,?)', [name, start_date, end_date, false]);
    res.status(201).json({ id: r.insertId, name, start_date, end_date, is_active: false, message: 'Academic year created' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.patch('/:id/activate', adminOnly, async (req, res) => {
  try {
    await db.promise().query("UPDATE academic_years SET is_active = 0");
    await db.promise().query("UPDATE academic_years SET is_active = 1 WHERE id = ?", [req.params.id]);
    const [rows] = await db.promise().query('SELECT * FROM academic_years WHERE id = ?', [req.params.id]);
    await db.promise().query("UPDATE settings SET value = ? WHERE key = 'current_academic_year'", [rows[0]?.name]);
    res.json({ message: 'Academic year activated', academicYear: rows[0] });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
