/**
 * Undo/Redo API (Section 5)
 * GET  /api/undo/available — list undoable actions for current user
 * POST /api/undo/:id       — execute undo (restore before_state)
 * POST /api/undo/:id/redo  — execute redo (restore after_state)
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');

// GET /api/undo/available
router.get('/available', async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT * FROM undo_log WHERE user_id=? AND is_undone=0 AND expires_at > ? ORDER BY created_at DESC LIMIT 20',
      [req.user.id, new Date().toISOString()]
    );
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// POST /api/undo/:id — undo an action
router.post('/:id', async (req, res) => {
  try {
    const [entries] = await db.promise().query('SELECT * FROM undo_log WHERE id=?', [req.params.id]);
    const entry = entries[0];
    if (!entry) return res.status(404).json({ error: 'Undo entry not found' });
    if (entry.user_id !== req.user.id && req.user.role !== 'admin')
      return res.status(403).json({ error: 'Cannot undo another user\'s action' });
    if (entry.is_undone) return res.status(409).json({ error: 'Action already undone' });
    if (new Date(entry.expires_at) < new Date()) return res.status(410).json({ code: 'UNDO_EXPIRED', error: 'Undo window has expired for this action' });
    if (!entry.before_state) return res.status(422).json({ error: 'No before-state available to restore' });

    const before = JSON.parse(entry.before_state);
    const tbl = entry.table_name;
    const id = entry.record_id;

    if (entry.action_type.startsWith('DELETE_')) {
      // Restore deleted record
      const cols = Object.keys(before);
      const vals = Object.values(before);
      await db.promise().query(
        `INSERT INTO ${tbl} (${cols.join(',')}) VALUES (${cols.map(()=>'?').join(',')})`,
        vals
      );
    } else if (entry.action_type.startsWith('UPDATE_') || entry.action_type.startsWith('EDIT_')) {
      // Restore previous values
      const setCols = Object.keys(before).filter(k=>k!=='id').map(k=>`${k}=?`).join(',');
      const setVals = Object.keys(before).filter(k=>k!=='id').map(k=>before[k]);
      await db.promise().query(`UPDATE ${tbl} SET ${setCols} WHERE id=?`, [...setVals, id]);
    } else if (entry.action_type.startsWith('CREATE_')) {
      // Delete the created record
      await db.promise().query(`DELETE FROM ${tbl} WHERE id=?`, [id]);
    }

    // Mark as undone
    await db.promise().query('UPDATE undo_log SET is_undone=1, undone_at=?, undone_by=? WHERE id=?',
      [new Date().toISOString(), req.user.id, entry.id]);
    res.json({ success: true, message: `Action undone: ${entry.action_type}` });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// POST /api/undo/:id/redo — redo an undone action
router.post('/:id/redo', async (req, res) => {
  try {
    const [entries] = await db.promise().query('SELECT * FROM undo_log WHERE id=?', [req.params.id]);
    const entry = entries[0];
    if (!entry) return res.status(404).json({ error: 'Undo entry not found' });
    if (entry.user_id !== req.user.id && req.user.role !== 'admin')
      return res.status(403).json({ error: 'Cannot redo another user\'s action' });
    if (!entry.is_undone) return res.status(409).json({ error: 'Action has not been undone' });
    if (!entry.after_state) return res.status(422).json({ error: 'No after-state available to re-apply' });

    const after = JSON.parse(entry.after_state);
    const tbl = entry.table_name;
    const id = entry.record_id;
    const setCols = Object.keys(after).filter(k=>k!=='id').map(k=>`${k}=?`).join(',');
    const setVals = Object.keys(after).filter(k=>k!=='id').map(k=>after[k]);
    await db.promise().query(`UPDATE ${tbl} SET ${setCols} WHERE id=?`, [...setVals, id]);
    await db.promise().query('UPDATE undo_log SET is_undone=0, undone_at=NULL, undone_by=NULL WHERE id=?', [entry.id]);
    res.json({ success: true, message: `Action redone: ${entry.action_type}` });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
