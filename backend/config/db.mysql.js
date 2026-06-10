require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'school_management',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

pool.getConnection()
    .then(connection => {
        console.log('Connected to MySQL database');
        connection.release();
    })
    .catch(err => {
        console.error('Database connection failed:', err.message);
        process.exit(1);
    });

// Provide compatibility for code that calls db.promise().query(...)
module.exports = {
    query: (...args) => pool.query(...args),
    execute: (...args) => pool.execute(...args),
    getConnection: () => pool.getConnection(),
    // Keep a promise() method returning an object with query/execute for existing usage
    promise: () => ({ query: (...args) => pool.query(...args), execute: (...args) => pool.execute(...args) })
};