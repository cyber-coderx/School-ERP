/**
 * Undoable Middleware (Section 5)
 * Wraps a route to auto-snapshot before/after state and write to undo_log.
 * Usage: router.delete('/:id', undoable('DELETE_STUDENT','students','24h'), handler)
 */
const db = require('../config/db');

const WINDOW_MAP = { '1h': 3600, '2h': 7200, '4h': 14400, '24h': 86400, 'same_day': 0 };

function windowSeconds(w) {
  if (w === 'same_day') {
    const now = new Date();
    const midnight = new Date(now); midnight.setHours(23,59,59,999);
    return Math.floor((midnight - now) / 1000);
  }
  return WINDOW_MAP[w] || 3600;
}

function undoable(actionType, tableName, window = '1h') {
  return async (req, res, next) => {
    req._undoConfig = { actionType, tableName, window };
    const origJson = res.json.bind(res);
    res.json = async function(data) {
      if (res.statusCode < 400 && req.user) {
        try {
          const recordId = data?.id || req.params?.id;
          const expiresAt = new Date(Date.now() + windowSeconds(window) * 1000).toISOString();
          await db.promise().query(
            'INSERT INTO undo_log (user_id, action_type, table_name, record_id, before_state, after_state, expires_at) VALUES (?,?,?,?,?,?,?)',
            [req.user.id, actionType, tableName, recordId,
             req._beforeState ? JSON.stringify(req._beforeState) : null,
             req._afterState ? JSON.stringify(req._afterState) : null,
             expiresAt]
          );
        } catch(e) { /* never break the main request */ }
      }
      return origJson(data);
    };
    next();
  };
}

// Snapshot current record before modification
async function snapshotBefore(req, tableName, id) {
  try {
    const [rows] = await db.promise().query(`SELECT * FROM ${tableName} WHERE id = ?`, [id]);
    req._beforeState = rows[0] || null;
  } catch(e) {}
}

module.exports = { undoable, snapshotBefore };
