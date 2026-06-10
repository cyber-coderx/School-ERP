const db = require('../config/db');

(async () => {
    try {
        console.log('Starting migration: add users.teacher_id and schedules table');

        // 1) Add users.teacher_id column if missing
        const [colRows] = await db.promise().query("SHOW COLUMNS FROM users LIKE 'teacher_id'");
        if (!colRows || colRows.length === 0) {
            console.log('Adding users.teacher_id column...');
            await db.promise().query('ALTER TABLE users ADD COLUMN teacher_id INT NULL AFTER id');
            console.log('Added users.teacher_id');

            // Populate teacher_id by matching emails (best-effort)
            console.log('Populating users.teacher_id by matching users.email -> teachers.email...');
            await db.promise().query(`
                UPDATE users u
                JOIN teachers t ON u.email = t.email
                SET u.teacher_id = t.id
                WHERE u.teacher_id IS NULL
            `);
            console.log('Populated users.teacher_id for matching emails');
        } else {
            console.log('users.teacher_id column already exists — skipping');
        }

        // 2) Create schedules table if it doesn't exist
        const [tables] = await db.promise().query("SHOW TABLES LIKE 'schedules'");
        if (!tables || tables.length === 0) {
            console.log('Creating schedules table...');
            await db.promise().query(`
                CREATE TABLE IF NOT EXISTS schedules (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    class_id INT NOT NULL,
                    subject_id INT,
                    teacher_id INT,
                    day_of_week VARCHAR(10) NOT NULL,
                    start_time TIME NOT NULL,
                    end_time TIME NOT NULL,
                    location VARCHAR(100),
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
                    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL,
                    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE SET NULL
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
            `);
            console.log('Created schedules table');
        } else {
            console.log('schedules table already exists — skipping');
        }

        console.log('Migration completed successfully');
        process.exit(0);
    } catch (err) {
        console.error('Migration failed:', err);
        process.exit(1);
    }
})();
