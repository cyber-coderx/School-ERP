/**
 * Database Migration Runner
 * Runs pending migrations from database/migrations/ in order.
 * For this in-memory build, migrations are informational only —
 * all schema changes are managed in backend/config/db.js.
 *
 * For production MySQL: connect and run SQL files in order.
 */

const fs = require('fs');
const path = require('path');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const APPLIED_FILE = path.join(__dirname, '.applied_migrations.json');

function getApplied() {
  try { return JSON.parse(fs.readFileSync(APPLIED_FILE, 'utf-8')); }
  catch(e) { return []; }
}

function saveApplied(applied) {
  fs.writeFileSync(APPLIED_FILE, JSON.stringify(applied, null, 2));
}

async function migrate() {
  console.log('SchoolERP Migration Runner');
  console.log('==========================');

  // Check if MySQL is configured
  const useMySQL = process.env.DB_HOST && process.env.DB_HOST !== 'localhost_disabled';

  if (!useMySQL) {
    console.log('[INFO] Using in-memory database — no SQL migrations needed.');
    console.log('[INFO] All schema is managed in backend/config/db.js');
    console.log('[OK] Migration check complete.');
    return;
  }

  // MySQL mode
  const mysql = require('mysql2/promise');
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST, port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME, multipleStatements: true,
  });

  // Create migrations tracking table
  await conn.query(`CREATE TABLE IF NOT EXISTS _migrations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    filename VARCHAR(255) NOT NULL UNIQUE,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  const [applied] = await conn.query('SELECT filename FROM _migrations');
  const appliedSet = new Set(applied.map(r => r.filename));

  // Find and run pending migrations
  const files = fs.readdirSync(MIGRATIONS_DIR)
    .filter(f => f.endsWith('.sql'))
    .sort();

  let count = 0;
  for (const file of files) {
    if (appliedSet.has(file)) continue;
    console.log(`[APPLYING] ${file}`);
    try {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf-8');
      await conn.beginTransaction();
      await conn.query(sql);
      await conn.query('INSERT INTO _migrations (filename) VALUES (?)', [file]);
      await conn.commit();
      console.log(`[OK] ${file}`);
      count++;
    } catch(e) {
      await conn.rollback();
      console.error(`[ERROR] ${file}: ${e.message}`);
      process.exit(1);
    }
  }

  await conn.end();
  if (count === 0) console.log('[OK] Database is up to date. No pending migrations.');
  else console.log(`[OK] Applied ${count} migration(s).`);
}

migrate().catch(e => { console.error('[FATAL]', e.message); process.exit(1); });
