/**
 * Admission Items Catalogue Routes
 * GET    /api/admission-items      — list (optionally ?level_id=N)
 * POST   /api/admission-items      — add item
 * PUT    /api/admission-items/:id  — update
 * DELETE /api/admission-items/:id  — soft delete (is_active=false)
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { adminOnly } = require('../middleware/roles');

router.get('/', async (req, res) => {
  try {
    let [rows] = await db.promise().query('SELECT ai.*, l.name as level_name FROM admission_items ai LEFT JOIN levels l ON ai.level_id=l.id ORDER BY l.id, ai.item_name');
    if (req.query.level_id) rows = rows.filter(i => String(i.level_id) === String(req.query.level_id));
    res.json(rows.filter(i => i.is_active !== false));
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/', adminOnly, async (req, res) => {
  const { level_id, item_name, price, description } = req.body;
  if (!level_id || !item_name || !price) return res.status(400).json({ error: 'level_id, item_name, price required' });
  try {
    const [r] = await db.promise().query('INSERT INTO admission_items (level_id, item_name, price, description, is_active) VALUES (?,?,?,?,?)', [level_id, item_name, price, description||null, true]);
    res.status(201).json({ id: r.insertId, level_id, item_name, price, message: 'Item added to catalogue' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', adminOnly, async (req, res) => {
  const { item_name, price, description } = req.body;
  try {
    await db.promise().query('UPDATE admission_items SET item_name=?, price=?, description=? WHERE id=?', [item_name, price, description||null, req.params.id]);
    res.json({ message: 'Item updated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', adminOnly, async (req, res) => {
  try {
    await db.promise().query('UPDATE admission_items SET is_active=false WHERE id=?', [req.params.id]);
    res.json({ message: 'Item deactivated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
