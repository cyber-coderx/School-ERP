/**
 * Record Locking API (Section 7)
 * POST   /api/locks/acquire  — acquire a lock (200 or 409)
 * DELETE /api/locks/release  — release a lock
 * GET    /api/locks/check    — check if record is locked
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');

const LOCK_DURATIONS = { students: 600, payments: 300, fee_structure: 900, default: 600 };

// POST /api/locks/acquire
router.post('/acquire', async (req, res) => {
  const { table_name, record_id } = req.body;
  if (!table_name || !record_id) return res.status(400).json({ error: 'table_name and record_id required' });
  try {
    // Check for existing lock
    const [existing] = await db.promise().query(
      'SELECT * FROM record_locks WHERE table_name=? AND record_id=? AND expires_at > ?',
      [table_name, record_id, new Date().toISOString()]
    );
    if (existing.length && existing[0].locked_by !== req.user.id) {
      return res.status(409).json({
        code: 'RECORD_LOCKED',
        error: `Record is being edited by ${existing[0].locked_by_name}`,
        lockedBy: existing[0].locked_by_name,
        lockedAt: existing[0].locked_at,
        expiresAt: existing[0].expires_at,
      });
    }
    const duration = LOCK_DURATIONS[table_name] || LOCK_DURATIONS.default;
    const expiresAt = new Date(Date.now() + duration * 1000).toISOString();
    // Upsert lock
    await db.promise().query(
      'INSERT INTO record_locks (table_name, record_id, locked_by, locked_by_name, locked_at, expires_at) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE locked_by=VALUES(locked_by), locked_by_name=VALUES(locked_by_name), locked_at=VALUES(locked_at), expires_at=VALUES(expires_at)',
      [table_name, record_id, req.user.id, req.user.username || req.user.first_name, new Date().toISOString(), expiresAt]
    );
    res.json({ success: true, expiresAt, duration });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// DELETE /api/locks/release — accepts body OR query params
router.delete('/release', async (req, res) => {
  const table_name = req.body?.table_name || req.query.table_name;
  const record_id = req.body?.record_id || req.query.record_id;
  try {
    const q = req.user.role === 'admin'
      ? 'DELETE FROM record_locks WHERE table_name=? AND record_id=?'
      : 'DELETE FROM record_locks WHERE table_name=? AND record_id=? AND locked_by=?';
    const params = req.user.role === 'admin' ? [table_name, record_id] : [table_name, record_id, req.user.id];
    await db.promise().query(q, params);
    res.json({ success: true });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// GET /api/locks/check
router.get('/check', async (req, res) => {
  const { table_name, record_id } = req.query;
  try {
    const [rows] = await db.promise().query(
      'SELECT * FROM record_locks WHERE table_name=? AND record_id=? AND expires_at > ?',
      [table_name, record_id, new Date().toISOString()]
    );
    if (!rows.length) return res.json({ locked: false });
    const lock = rows[0];
    res.json({
      locked: lock.locked_by !== req.user.id,
      lockedBy: lock.locked_by_name,
      lockedByYou: lock.locked_by === req.user.id,
      lockedAt: lock.locked_at,
      expiresAt: lock.expires_at,
    });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// Background: expire locks every 60 seconds
setInterval(async () => {
  try { await db.promise().query('DELETE FROM record_locks WHERE expires_at < ?', [new Date().toISOString()]); }
  catch(e) {}
}, 60000);

module.exports = router;
