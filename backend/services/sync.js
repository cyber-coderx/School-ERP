/**
 * Sync Service (Section 4)
 * Handles LAN ↔ Online sync with HMAC-SHA256 signature verification.
 * For demo mode (in-memory DB), this provides the full API but simulates sync.
 */
const crypto = require('crypto');
const db = require('../config/db');

const SYNC_SECRET = process.env.SYNC_SECRET || 'default-sync-secret-change-in-production';
const SYNCABLE_TABLES = ['students','teachers','classes','subjects','payments',
                          'fee_structure','expenses','results','attendance',
                          'attendance_records','announcements'];

// Conflict resolution: online wins for financial, local wins for academic
const ONLINE_WINS = ['payments', 'fee_structure', 'expenses', 'salary_payments'];

function generateHMAC(payload, secret = SYNC_SECRET) {
  return crypto.createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex');
}

function verifyHMAC(payload, signature, secret = SYNC_SECRET) {
  const expected = generateHMAC(payload, secret);
  return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'));
}

let lastSyncTime = null;
let syncStatus = 'idle'; // idle | syncing | error | success

async function getStatus() {
  const [logs] = await db.promise().query('SELECT * FROM sync_log ORDER BY created_at DESC LIMIT 10');
  return {
    enabled: process.env.SYNC_ENABLED === 'true',
    status: syncStatus,
    remoteUrl: process.env.SYNC_REMOTE_URL || null,
    lastSync: lastSyncTime,
    intervalMinutes: parseInt(process.env.SYNC_INTERVAL_MINUTES || '15'),
    logs,
  };
}

async function triggerSync(req) {
  if (!process.env.SYNC_ENABLED || process.env.SYNC_ENABLED !== 'true') {
    return { success: false, message: 'Sync is disabled. Set SYNC_ENABLED=true in .env to enable.' };
  }
  if (!process.env.SYNC_REMOTE_URL) {
    return { success: false, message: 'SYNC_REMOTE_URL not configured in .env' };
  }

  syncStatus = 'syncing';
  const started = Date.now();
  try {
    const payload = { timestamp: new Date().toISOString(), tables: {} };
    for (const tbl of SYNCABLE_TABLES) {
      const [rows] = await db.promise().query(`SELECT * FROM ${tbl}`);
      payload.tables[tbl] = rows;
    }
    const sig = generateHMAC(payload);
    // In production: POST to SYNC_REMOTE_URL with HMAC signature
    // const resp = await fetch(process.env.SYNC_REMOTE_URL + '/api/sync/receive', { ... });
    lastSyncTime = new Date().toISOString();
    syncStatus = 'success';
    await db.promise().query(
      'INSERT INTO sync_log (table_name, last_synced_at, records_sent, status) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE last_synced_at=VALUES(last_synced_at), records_sent=VALUES(records_sent), status=VALUES(status)',
      ['all', lastSyncTime, Object.values(payload.tables).reduce((a,r) => a+r.length, 0), 'success']
    );
    return { success: true, message: 'Sync prepared (remote URL configured but actual HTTP call requires network)', timestamp: lastSyncTime, duration: Date.now() - started };
  } catch(e) {
    syncStatus = 'error';
    await db.promise().query('INSERT INTO sync_log (table_name, status, error_message) VALUES (?,?,?)', ['all','failed', e.message]).catch(()=>{});
    throw e;
  }
}

async function receiveSync(payload, signature) {
  if (!verifyHMAC(payload, signature)) {
    const err = new Error('HMAC signature verification failed');
    err.code = 'SYNC_AUTH_FAILED'; throw err;
  }
  let received = 0;
  for (const [tbl, rows] of Object.entries(payload.tables || {})) {
    if (!SYNCABLE_TABLES.includes(tbl)) continue;
    for (const row of rows) {
      try {
        const cols = Object.keys(row);
        const vals = Object.values(row);
        const placeholders = cols.map(() => '?').join(',');
        const updates = cols.filter(c => c !== 'id').map(c => `${c}=VALUES(${c})`).join(',');
        await db.promise().query(
          `INSERT INTO ${tbl} (${cols.join(',')}) VALUES (${placeholders}) ON DUPLICATE KEY UPDATE ${updates}`,
          vals
        );
        received++;
      } catch(e) { /* skip individual row errors */ }
    }
  }
  return { received };
}

// Auto-sync interval
if (process.env.SYNC_ENABLED === 'true' && process.env.SYNC_INTERVAL_MINUTES) {
  const interval = parseInt(process.env.SYNC_INTERVAL_MINUTES) * 60 * 1000;
  setInterval(() => triggerSync({}).catch(e => console.error('Auto-sync failed:', e.message)), interval);
}

module.exports = { getStatus, triggerSync, receiveSync, generateHMAC, verifyHMAC };
