/**
 * Fee Discounts Routes
 * GET    /api/discounts/student/:studentId
 * POST   /api/discounts            — grant discount
 * DELETE /api/discounts/:id        — remove
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { allowRoles } = require('../middleware/roles');
const { logAction } = require('../middleware/audit');

router.get('/student/:studentId', allowRoles(['admin','finance']), async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM fee_discounts WHERE student_id = ? ORDER BY created_at DESC', [req.params.studentId]);
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/', allowRoles(['admin','finance']), async (req, res) => {
  const { student_id, discount_type, scope, fee_type, discount_percent, fixed_amount, term, academic_year, reason } = req.body;
  if (!student_id || !discount_type || !scope || !term || !academic_year)
    return res.status(400).json({ error: 'student_id, discount_type, scope, term, academic_year required' });
  try {
    const [r] = await db.promise().query(
      'INSERT INTO fee_discounts (student_id, discount_type, scope, fee_type, discount_percent, fixed_amount, term, academic_year, reason, approved_by) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [student_id, discount_type, scope, fee_type||null, discount_percent||null, fixed_amount||null, term, academic_year, reason||null, req.user.id]
    );
    await logAction(req, 'CREATE', 'fee_discounts', r.insertId, `${discount_type} for student #${student_id}`, null, req.body);
    res.status(201).json({ id: r.insertId, message: 'Discount granted' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', allowRoles(['admin']), async (req, res) => {
  try {
    await db.promise().query('DELETE FROM fee_discounts WHERE id = ?', [req.params.id]);
    res.json({ message: 'Discount removed' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
