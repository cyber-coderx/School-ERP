const db = require('../config/db');
const fs = require('fs');
const path = require('path');

(async () => {
    const connection = await db.getConnection();
    try {
        console.log('Starting migration: add/update announcements table');

        // Read the SQL file and execute it
        const sqlFilePath = path.join(__dirname, '../..', 'database', 'add_announcements.sql');
        const sql = fs.readFileSync(sqlFilePath, 'utf8');
        
        // Split by semicolon and execute each statement
        const statements = sql.split(';').filter(stmt => stmt.trim());
        
        for (const statement of statements) {
            if (statement.trim()) {
                console.log(`Executing: ${statement.substring(0, 50)}...`);
                await connection.query(statement);
            }
        }

        console.log('✓ Announcements table setup completed successfully');
        process.exit(0);
    } catch (error) {
        console.error('✗ Migration failed:', error.message);
        process.exit(1);
    } finally {
        connection.release();
    }
})();
