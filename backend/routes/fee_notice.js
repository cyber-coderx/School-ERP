/**
 * Fee Notice Routes (Section 12 — Report Card Fee Section)
 * GET    /api/fee-notice/exam/:examId/level/:levelId — get next term notice for an exam+level
 * POST   /api/fee-notice                             — create or update
 * DELETE /api/fee-notice/:id                         — delete
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { allowRoles } = require('../middleware/roles');
const { logAction } = require('../middleware/audit');

router.get('/exam/:examId/level/:levelId', allowRoles(['admin','finance']), async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT * FROM next_term_fee_notice WHERE exam_id=? AND level_id=?',
      [req.params.examId, req.params.levelId]
    );
    res.json(rows[0] || null);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/', allowRoles(['admin','finance']), async (req, res) => {
  const { exam_id, level_id, academic_year, next_term, resumption_date, fee_items, notice_message } = req.body;
  if (!exam_id || !level_id || !academic_year || !next_term || !fee_items?.length)
    return res.status(400).json({ error: 'exam_id, level_id, academic_year, next_term, fee_items required' });

  const total_next_term_fees = fee_items.reduce((a, i) => a + Number(i.amount), 0);

  try {
    // Check if exists
    const [existing] = await db.promise().query('SELECT id FROM next_term_fee_notice WHERE exam_id=? AND level_id=?', [exam_id, level_id]);

    if (existing.length) {
      await db.promise().query(
        'UPDATE next_term_fee_notice SET next_term=?, resumption_date=?, fee_items=?, total_next_term_fees=?, notice_message=?, academic_year=? WHERE id=?',
        [next_term, resumption_date||null, JSON.stringify(fee_items), total_next_term_fees, notice_message||null, academic_year, existing[0].id]
      );
      res.json({ id: existing[0].id, message: 'Fee notice updated', total_next_term_fees });
    } else {
      const [r] = await db.promise().query(
        'INSERT INTO next_term_fee_notice (exam_id, level_id, academic_year, next_term, resumption_date, fee_items, total_next_term_fees, notice_message, created_by) VALUES (?,?,?,?,?,?,?,?,?)',
        [exam_id, level_id, academic_year, next_term, resumption_date||null, JSON.stringify(fee_items), total_next_term_fees, notice_message||null, req.user.id]
      );
      await logAction(req, 'CREATE', 'fee_notice', r.insertId, `Fee notice for exam ${exam_id}, level ${level_id}`, null, req.body);
      res.status(201).json({ id: r.insertId, message: 'Fee notice created', total_next_term_fees });
    }
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', allowRoles(['admin']), async (req, res) => {
  try {
    await db.promise().query('DELETE FROM next_term_fee_notice WHERE id=?', [req.params.id]);
    res.json({ message: 'Fee notice deleted' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
