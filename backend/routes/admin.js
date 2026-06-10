const express = require('express');
const db = require('../config/db');
const roles = require('../middleware/roles');

const router = express.Router();

// Admin dashboard stats
router.get('/stats', roles.adminOnly, async (req, res) => {
    try {
        const [[{ total_students }]] = await db.promise().query('SELECT COUNT(*) as total_students FROM students WHERE status = "active"');
        const [[{ total_male_students }]] = await db.promise().query('SELECT COUNT(*) as total_male_students FROM students WHERE status = "active" AND gender = "male"');
        const [[{ total_female_students }]] = await db.promise().query('SELECT COUNT(*) as total_female_students FROM students WHERE status = "active" AND gender = "female"');
        const [[{ total_teachers }]] = await db.promise().query('SELECT COUNT(*) as total_teachers FROM teachers WHERE status = "active"');
        const [[{ total_classes }]] = await db.promise().query('SELECT COUNT(*) as total_classes FROM classes WHERE status = "active"');

        const [financeTotals] = await db.promise().query(`
            SELECT
                IFNULL(SUM(p.amount),0) as fees_collected,
                IFNULL(SUM(sb.balance),0) as pending_fees
            FROM payments p
            LEFT JOIN student_balance sb ON 1=1
            WHERE p.status = 'completed'
        `);

        // Get monthly revenue for the year
        const [monthlyRevenue] = await db.promise().query(`
            SELECT 
                DATE_FORMAT(p.created_at, '%b') as month,
                IFNULL(SUM(p.amount), 0) as revenue
            FROM payments p
            WHERE p.status = 'completed'
            AND YEAR(p.created_at) = YEAR(NOW())
            GROUP BY DATE_FORMAT(p.created_at, '%Y-%m')
            ORDER BY MONTH(p.created_at) ASC
        `);

        // Convert monthly revenue to object
        const monthlyRevenueObj = {};
        monthlyRevenue.forEach(row => {
            monthlyRevenueObj[row.month] = row.revenue;
        });

        res.json({
            total_students: total_students || 0,
            total_male_students: total_male_students || 0,
            total_female_students: total_female_students || 0,
            total_teachers: total_teachers || 0,
            total_classes: total_classes || 0,
            fees_collected: financeTotals[0]?.fees_collected || 0,
            pending_fees: financeTotals[0]?.pending_fees || 0,
            monthly_revenue: monthlyRevenueObj
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
