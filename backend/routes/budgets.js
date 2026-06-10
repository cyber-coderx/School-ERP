/**
 * Budgets Routes
 * GET  /api/budgets           — list (filter by term/year)
 * GET  /api/budgets/vs-actual — budget vs actual spending
 * POST /api/budgets           — create
 * PUT  /api/budgets/:id       — update
 * DELETE /api/budgets/:id     — delete
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { allowRoles } = require('../middleware/roles');

router.get('/', allowRoles(['admin','finance']), async (req, res) => {
  try {
    const { term, academic_year } = req.query;
    let [rows] = await db.promise().query('SELECT * FROM budgets ORDER BY created_at DESC');
    if (term) rows = rows.filter(b => b.term === term);
    if (academic_year) rows = rows.filter(b => b.academic_year === academic_year);
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.get('/vs-actual', allowRoles(['admin','finance']), async (req, res) => {
  try {
    const [budgets] = await db.promise().query('SELECT * FROM budgets');
    const [expenses] = await db.promise().query('SELECT category, SUM(amount) as actual FROM expenses GROUP BY category');
    const actualMap = {};
    expenses.forEach(e => { actualMap[e.category] = Number(e.actual); });
    const comparison = budgets.map(b => ({
      ...b,
      actual: actualMap[b.category] || 0,
      variance: b.amount - (actualMap[b.category] || 0),
      utilization: b.amount ? Math.round((actualMap[b.category]||0)/b.amount*100) : 0,
    }));
    res.json(comparison);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/', allowRoles(['admin','finance']), async (req, res) => {
  const { category, amount, term, academic_year, notes } = req.body;
  if (!category || !amount || !term || !academic_year) return res.status(400).json({ error: 'category, amount, term, academic_year required' });
  try {
    const [r] = await db.promise().query('INSERT INTO budgets (category, amount, term, academic_year, notes) VALUES (?,?,?,?,?)', [category, amount, term, academic_year, notes||null]);
    res.status(201).json({ id: r.insertId, category, amount, term, academic_year, message: 'Budget created' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', allowRoles(['admin','finance']), async (req, res) => {
  const { amount, notes } = req.body;
  try {
    await db.promise().query('UPDATE budgets SET amount=?, notes=? WHERE id=?', [amount, notes||null, req.params.id]);
    res.json({ message: 'Budget updated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', allowRoles(['admin']), async (req, res) => {
  try {
    await db.promise().query('DELETE FROM budgets WHERE id=?', [req.params.id]);
    res.json({ message: 'Budget deleted' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
