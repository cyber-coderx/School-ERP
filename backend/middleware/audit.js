/**
 * Audit Log Middleware
 * RULE 6: Every destructive action writes to audit_log. No exceptions.
 */
const db = require('../config/db');

async function logAction(req, action, module, recordId = null, recordLabel = null, before = null, after = null) {
  try {
    const user = req.user || {};
    const entry = {
      id: (db.promise ? Date.now() : Date.now()),
      user_id: user.id || null,
      user_name: user.username || user.first_name || 'System',
      user_role: user.role || 'system',
      action,
      module,
      record_id: recordId,
      record_label: recordLabel,
      before_state: before ? JSON.stringify(before) : null,
      after_state: after ? JSON.stringify(after) : null,
      ip_address: req.ip || req.connection?.remoteAddress || '127.0.0.1',
      user_agent: req.headers?.['user-agent']?.slice(0, 200) || null,
      status: 'success',
      created_at: new Date().toISOString(),
    };
    // Insert into in-memory audit_log table
    await db.promise().query(
      'INSERT INTO audit_log (user_id, user_name, user_role, action, module, record_id, record_label, before_state, after_state, ip_address, user_agent, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
      [entry.user_id, entry.user_name, entry.user_role, entry.action, entry.module,
       entry.record_id, entry.record_label, entry.before_state, entry.after_state,
       entry.ip_address, entry.user_agent, entry.status, entry.created_at]
    );
  } catch(e) {
    // Audit logging must never break the main request
    console.error('Audit log error:', e.message);
  }
}

/**
 * Middleware factory: wraps a route to auto-log the action
 * Usage: router.delete('/:id', auditMiddleware('DELETE', 'students'), handler)
 */
function auditMiddleware(action, module) {
  return async (req, res, next) => {
    const originalJson = res.json.bind(res);
    res.json = async function(data) {
      if (res.statusCode < 400) {
        const recordId = req.params?.id ? parseInt(req.params.id) : null;
        await logAction(req, action, module, recordId, null, null, null);
      }
      return originalJson(data);
    };
    next();
  };
}

module.exports = { logAction, auditMiddleware };
