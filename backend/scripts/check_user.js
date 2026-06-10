const db = require('../config/db');

const username = process.argv[2];
if (!username) {
    console.error('Usage: node check_user.js <username>');
    process.exit(1);
}

(async () => {
    try {
        const [rows] = await db.promise().query('SELECT id, username, role, email, password FROM users WHERE username = ?', [username]);
        if (!rows || rows.length === 0) {
            console.log(`No user found with username: ${username}`);
            process.exit(0);
        }
        console.log(JSON.stringify(rows[0], null, 2));
        process.exit(0);
    } catch (err) {
        console.error('Query failed:', err);
        process.exit(1);
    }
})();
