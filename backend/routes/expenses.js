const express = require('express');
const db = require('../config/db');

const router = express.Router();

// Get all expenses
router.get('/', async (req, res) => {
    try {
        const [expenses] = await db.promise().query(`
            SELECT e.*, u.username as recorded_by_name
            FROM expenses e
            LEFT JOIN users u ON e.recorded_by = u.id
            ORDER BY e.date DESC
        `);
        res.json(expenses);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Create expense
router.post('/', async (req, res) => {
    const { category, description, amount, recorded_by } = req.body;

    try {
        const [result] = await db.promise().query(`
            INSERT INTO expenses (category, description, amount, recorded_by)
            VALUES (?, ?, ?, ?)
        `, [category, description, amount, recorded_by]);

        res.status(201).json({
            id: result.insertId,
            message: 'Expense recorded successfully'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get expense categories summary
router.get('/summary', async (req, res) => {
    try {
        const [summary] = await db.promise().query(`
            SELECT category, SUM(amount) as total_amount, COUNT(*) as count
            FROM expenses
            WHERE MONTH(date) = MONTH(CURRENT_DATE())
            AND YEAR(date) = YEAR(CURRENT_DATE())
            GROUP BY category
            ORDER BY total_amount DESC
        `);

        res.json(summary);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get monthly expenses
router.get('/monthly', async (req, res) => {
    try {
        const [monthly] = await db.promise().query(`
            SELECT
                DATE_FORMAT(date, '%Y-%m') as month,
                SUM(amount) as total_expenses
            FROM expenses
            WHERE date >= DATE_SUB(CURRENT_DATE(), INTERVAL 12 MONTH)
            GROUP BY DATE_FORMAT(date, '%Y-%m')
            ORDER BY month
        `);

        res.json(monthly);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;