/**
 * Notifications Routes
 * GET    /api/notifications        — user's unread
 * GET    /api/notifications/all    — all (read + unread)
 * PATCH  /api/notifications/:id/read
 * PATCH  /api/notifications/read-all
 * DELETE /api/notifications/:id
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');

router.get('/', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM notifications WHERE user_id=? AND is_read=0 ORDER BY created_at DESC', [req.user.id]);
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.get('/all', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 50', [req.user.id]);
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.patch('/:id/read', async (req, res) => {
  try {
    await db.promise().query('UPDATE notifications SET is_read=1, read_at=? WHERE id=? AND user_id=?', [new Date().toISOString(), req.params.id, req.user.id]);
    res.json({ message: 'Marked as read' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.patch('/read-all', async (req, res) => {
  try {
    await db.promise().query('UPDATE notifications SET is_read=1, read_at=? WHERE user_id=?', [new Date().toISOString(), req.user.id]);
    res.json({ message: 'All notifications marked as read' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', async (req, res) => {
  try {
    await db.promise().query('DELETE FROM notifications WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    res.json({ message: 'Notification dismissed' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// Helper to create a notification (used by other routes)
async function createNotification(userId, type, title, message, link) {
  try {
    await db.promise().query(
      'INSERT INTO notifications (user_id, type, title, message, link, is_read) VALUES (?,?,?,?,?,?)',
      [userId, type, title, message, link||null, false]
    );
  } catch(e) {}
}

module.exports = router;
module.exports.createNotification = createNotification;
