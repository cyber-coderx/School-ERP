const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { adminOnly } = require('../middleware/roles');

router.get('/staff/:staffId', adminOnly, async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM appraisals WHERE staff_id=? ORDER BY created_at DESC', [req.params.staffId]);
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/', adminOnly, async (req, res) => {
  const { staff_id, appraisal_period, punctuality_score, teamwork_score, job_knowledge_score, output_quality_score, comments } = req.body;
  if (!staff_id || !appraisal_period) return res.status(400).json({ error: 'staff_id and appraisal_period required' });
  const scores = [punctuality_score, teamwork_score, job_knowledge_score, output_quality_score].filter(s => s !== undefined);
  const overall_score = scores.length ? (scores.reduce((a,s) => a + Number(s), 0) / scores.length).toFixed(2) : null;
  const ratingMap = [[8,'Excellent'],[6,'Good'],[4,'Satisfactory'],[2,'Needs Improvement'],[0,'Poor']];
  const rating = overall_score ? (ratingMap.find(([min]) => overall_score >= min) || ratingMap[4])[1] : null;
  try {
    const [r] = await db.promise().query(
      'INSERT INTO appraisals (staff_id, appraisal_period, punctuality_score, teamwork_score, job_knowledge_score, output_quality_score, overall_score, rating, comments, appraised_by) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [staff_id, appraisal_period, punctuality_score||null, teamwork_score||null, job_knowledge_score||null, output_quality_score||null, overall_score, rating, comments||null, req.user.id]
    );
    res.status(201).json({ id: r.insertId, overall_score, rating, message: 'Appraisal recorded' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', adminOnly, async (req, res) => {
  const { comments, punctuality_score, teamwork_score, job_knowledge_score, output_quality_score } = req.body;
  try {
    await db.promise().query('UPDATE appraisals SET punctuality_score=?, teamwork_score=?, job_knowledge_score=?, output_quality_score=?, comments=? WHERE id=?',
      [punctuality_score||null, teamwork_score||null, job_knowledge_score||null, output_quality_score||null, comments||null, req.params.id]);
    res.json({ message: 'Appraisal updated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', adminOnly, async (req, res) => {
  try {
    await db.promise().query('DELETE FROM appraisals WHERE id=?', [req.params.id]);
    res.json({ message: 'Appraisal deleted' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
