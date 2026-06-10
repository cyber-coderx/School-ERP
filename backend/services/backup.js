/**
 * Backup Service (Section 4)
 * Since this system uses in-memory DB, backups are JSON exports of all data.
 * For MySQL production: replace with mysqldump via child_process.
 */
const fs = require('fs');
const path = require('path');
const db = require('../config/db');

const BACKUP_DIR = path.join(__dirname, '../../backups');
const MAX_BACKUPS = parseInt(process.env.BACKUP_RETENTION_DAYS || '30');

function ensureBackupDir() {
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

async function runBackup(triggeredBy = 'system') {
  ensureBackupDir();
  const started = Date.now();
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `backup_${ts}.json`;
  const filepath = path.join(BACKUP_DIR, filename);

  try {
    // Export all tables
    const tables = ['students','teachers','classes','subjects','levels','users',
                    'attendance','attendance_records','results','exams',
                    'payments','fee_structure','expenses','staff','salary_structure',
                    'salary_payments','announcements','assignments','schedules',
                    'teacher_subjects','class_subjects','student_balance',
                    'audit_log','settings','class_positions','report_card_remarks','import_log'];
    const data = { meta: { version: '2.4', created: new Date().toISOString(), triggeredBy }, tables: {} };
    for (const tbl of tables) {
      try {
        const [rows] = await db.promise().query(`SELECT * FROM ${tbl}`);
        data.tables[tbl] = rows;
      } catch(e) { data.tables[tbl] = []; }
    }

    const json = JSON.stringify(data, null, 2);
    fs.writeFileSync(filepath, json);
    const sizeKb = Math.round(Buffer.byteLength(json) / 1024);
    const duration = Date.now() - started;

    // Log to backup_log
    await db.promise().query(
      'INSERT INTO backup_log (filename, file_size_kb, duration_ms, status) VALUES (?,?,?,?)',
      [filename, sizeKb, duration, 'success']
    );

    // Prune old backups (keep last MAX_BACKUPS)
    const files = fs.readdirSync(BACKUP_DIR).filter(f => f.startsWith('backup_') && f.endsWith('.json')).sort();
    while (files.length > MAX_BACKUPS) {
      const old = files.shift();
      try { fs.unlinkSync(path.join(BACKUP_DIR, old)); } catch(e) {}
    }

    return { success: true, filename, sizeKb, duration };
  } catch(e) {
    await db.promise().query('INSERT INTO backup_log (filename, status, error_message) VALUES (?,?,?)',
      [filename, 'failed', e.message]).catch(() => {});
    throw e;
  }
}

async function listBackups() {
  ensureBackupDir();
  const files = fs.readdirSync(BACKUP_DIR).filter(f => f.startsWith('backup_') && f.endsWith('.json')).sort().reverse();
  return files.map(f => {
    const stat = fs.statSync(path.join(BACKUP_DIR, f));
    return { filename: f, sizeKb: Math.round(stat.size / 1024), createdAt: stat.mtime.toISOString() };
  });
}

function getBackupPath(filename) {
  const p = path.join(BACKUP_DIR, path.basename(filename));
  if (!fs.existsSync(p)) return null;
  return p;
}

// Auto-backup if enabled
if (process.env.BACKUP_ENABLED === 'true') {
  const interval = parseInt(process.env.BACKUP_INTERVAL_HOURS || '24') * 3600 * 1000;
  setTimeout(() => {
    runBackup('auto').catch(e => console.error('Auto-backup failed:', e.message));
    setInterval(() => runBackup('auto').catch(e => console.error('Auto-backup failed:', e.message)), interval);
  }, 60000); // first backup 1 min after start
}

module.exports = { runBackup, listBackups, getBackupPath };
