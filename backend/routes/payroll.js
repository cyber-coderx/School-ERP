const express = require('express');
const db = require('../config/db');

const router = express.Router();
const roles = require('../middleware/roles');

// Get all staff
router.get('/staff', async (req, res) => {
    try {
        const [staff] = await db.promise().query(`
            SELECT s.*, ss.basic_salary, ss.allowances, ss.deductions, ss.net_salary
            FROM staff s
            LEFT JOIN salary_structure ss ON s.id = ss.staff_id
            ORDER BY s.first_name, s.last_name
        `);
        // Normalise shape for the UI (works for seeded and UI-created records alike)
        staff.forEach(s => {
            if (!s.full_name) s.full_name = [s.first_name, s.last_name].filter(Boolean).join(' ') || '—';
            if (!s.category_name) s.category_name = s.category || s.department || null;
            if (!s.job_title) s.job_title = s.role || null;
            if (!s.date_joined) s.date_joined = s.hire_date || null;
            if (s.basic_salary == null) s.basic_salary = s.salary || 0;
        });
        res.json(staff);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Create staff member
router.post('/staff', async (req, res) => {
    let { first_name, last_name, role, email, phone,
          full_name, category_id, job_title, contract_type,
          date_joined, bank_name, bank_account_number } = req.body;

    // Accept the staff-page payload: split full_name when first/last absent
    if (!first_name && full_name) {
        const parts = String(full_name).trim().split(/\s+/);
        first_name = parts.shift() || '';
        last_name = parts.join(' ') || '';
    }
    if (!role && job_title) role = job_title;

    try {
        // Generate staff ID
        const [count] = await db.promise().query('SELECT COUNT(*) as count FROM staff');
        const staffId = `STF${String(count[0].count + 1).padStart(4, '0')}`;

        const [result] = await db.promise().query(`
            INSERT INTO staff (staff_id, first_name, last_name, full_name, role, email, phone,
                               category_id, job_title, contract_type, date_joined, bank_name, bank_account_number)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [staffId, first_name || null, last_name || null,
            full_name || [first_name, last_name].filter(Boolean).join(' ') || null,
            role || null, email || null, phone || null,
            category_id || null, job_title || null, contract_type || null,
            date_joined || null, bank_name || null, bank_account_number || null]);

        const newStaffId = result.insertId;

        // Auto-create salary structure if basic_salary provided
        const basicSal = parseFloat(req.body.basic_salary) || 0;
        const allowances = parseFloat(req.body.allowances) || 0;
        const deductions = parseFloat(req.body.deductions) || 0;
        const netSal = basicSal + allowances - deductions;
        if (basicSal > 0) {
            await db.promise().query(
                `INSERT INTO salary_structure (staff_id, basic_salary, allowances, deductions, net_salary, effective_date)
                 VALUES (?, ?, ?, ?, ?, CURRENT_DATE())
                 ON DUPLICATE KEY UPDATE basic_salary=VALUES(basic_salary), allowances=VALUES(allowances),
                 deductions=VALUES(deductions), net_salary=VALUES(net_salary), effective_date=CURRENT_DATE()`,
                [newStaffId, basicSal, allowances, deductions, netSal]
            );
        }

        res.status(201).json({
            id: newStaffId,
            staff_id: staffId,
            message: 'Staff member created and payroll record initialised'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update staff member (admin or finance only)
router.put('/staff/:id', roles.allowRoles(['admin','finance']), async (req, res) => {
    const { first_name, last_name, role, email, phone } = req.body;
    const { id } = req.params;
    try {
        const [result] = await db.promise().query(`
            UPDATE staff SET first_name = ?, last_name = ?, role = ?, email = ?, phone = ?
            WHERE id = ?
        `, [first_name, last_name, role, email, phone, id]);

        if (result.affectedRows === 0) return res.status(404).json({ error: 'Staff member not found' });

        res.json({ message: 'Staff member updated successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete staff member (admin or finance only)
router.delete('/staff/:id', roles.allowRoles(['admin','finance']), async (req, res) => {
    const { id } = req.params;
    try {
        const [result] = await db.promise().query(`DELETE FROM staff WHERE id = ?`, [id]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Staff member not found' });
        res.json({ message: 'Staff member deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Set salary structure
router.get('/salary-structure/:staffId', roles.allowRoles(['admin','finance']), async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM salary_structure WHERE staff_id=? ORDER BY effective_from DESC LIMIT 1', [req.params.staffId]);
    res.json(rows[0] || null);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/salary-structure/:staffId', roles.allowRoles(['admin','finance']), async (req, res) => {
    const { staffId } = req.params;
    const { basic_salary, allowances, deductions } = req.body;
    const net_salary = parseFloat(basic_salary) + parseFloat(allowances) - parseFloat(deductions);

    try {
        await db.promise().query(`
            INSERT INTO salary_structure (staff_id, basic_salary, allowances, deductions, net_salary, effective_date)
            VALUES (?, ?, ?, ?, ?, CURRENT_DATE())
            ON DUPLICATE KEY UPDATE
                basic_salary = VALUES(basic_salary),
                allowances = VALUES(allowances),
                deductions = VALUES(deductions),
                net_salary = VALUES(net_salary),
                effective_date = CURRENT_DATE()
        `, [staffId, basic_salary, allowances, deductions, net_salary]);

        res.json({ message: 'Salary structure updated successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Process monthly salary payment
router.post('/pay-salary/:staffId', roles.allowRoles(['admin','finance']), async (req, res) => {
    const { staffId } = req.params;
    const { month, year } = req.body;

    try {
        // Get current salary structure (latest by id — portable across MySQL and in-memory DB)
        const [salary] = await db.promise().query(`
            SELECT * FROM salary_structure
            WHERE staff_id = ?
            ORDER BY id DESC LIMIT 1
        `, [staffId]);

        if (salary.length === 0) {
            return res.status(404).json({ error: 'No salary structure found for this staff member' });
        }

        // Check if already paid
        const [existing] = await db.promise().query(`
            SELECT * FROM salary_payments
            WHERE staff_id = ? AND month = ? AND year = ?
        `, [staffId, month, year]);

        if (existing.length > 0) {
            return res.status(400).json({ error: 'Salary already paid for this month' });
        }

        // Generate payslip number
        const [count] = await db.promise().query('SELECT COUNT(*) as count FROM salary_payments');
        const payslipNumber = `PSL${String(count[0].count + 1).padStart(6, '0')}`;

        const [result] = await db.promise().query(`
            INSERT INTO salary_payments (staff_id, amount, month, year, payslip_number)
            VALUES (?, ?, ?, ?, ?)
        `, [staffId, salary[0].net_salary, month, year, payslipNumber]);

        res.status(201).json({
            id: result.insertId,
            payslip_number: payslipNumber,
            message: 'Salary payment processed successfully'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get salary payments
router.get('/payments', async (req, res) => {
    try {
        const [payments] = await db.promise().query(`
            SELECT sp.*, s.first_name, s.last_name, s.staff_id
            FROM salary_payments sp
            JOIN staff s ON sp.staff_id = s.id
            ORDER BY sp.payment_date DESC
        `);
        res.json(payments);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get staff salary history
router.get('/history/:staffId', async (req, res) => {
    try {
        const [history] = await db.promise().query(`
            SELECT sp.*,
                   COALESCE(ss.basic_salary, 0) AS basic_salary,
                   COALESCE(ss.allowances, 0) AS allowances,
                   COALESCE(ss.deductions, 0) AS deductions
            FROM salary_payments sp
            LEFT JOIN (
                SELECT staff_id, basic_salary, allowances, deductions
                FROM salary_structure
                WHERE id IN (
                    SELECT MAX(id) FROM salary_structure GROUP BY staff_id
                )
            ) ss ON sp.staff_id = ss.staff_id
            WHERE sp.staff_id = ?
            ORDER BY sp.year DESC, sp.month DESC
        `, [req.params.staffId]);

        res.json(history);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;