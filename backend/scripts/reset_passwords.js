const db = require('../config/db');

(async () => {
    try {
        const hash = '$2a$10$Y.ZdCZ2qoEMyWBKbC0SM6OxgC2N.9FtXYVFjXpNNDdkq3cuRPSoQW'; // admin123
        await db.promise().query("UPDATE users SET password=? WHERE username IN (?,?,?)", [hash, 'admin', 'teacher', 'finance']);
        console.log('Passwords updated for admin, teacher, finance (now: admin123)');
        process.exit(0);
    } catch (err) {
        console.error('Failed to update passwords:', err);
        process.exit(1);
    }
})();
