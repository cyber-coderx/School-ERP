const { logAction } = require('../middleware/audit');
const express = require('express');
const db = require('../config/db');
const { adminOnly, financeOnly, allowRoles } = require('../middleware/roles');

const router = express.Router();

// Stub: log notification attempt (async, never blocks response)
async function logNotification(type, recipientPhone, recipientEmail, triggerEvent, referenceId, status, errorMsg) {
  try {
    await db.promise().query(
      'INSERT INTO notification_log (type, recipient_phone, recipient_email, trigger_event, reference_id, status, error_message) VALUES (?,?,?,?,?,?,?)',
      [type, recipientPhone||null, recipientEmail||null, triggerEvent, referenceId||null, status, errorMsg||null]
    );
  } catch(e) { /* notification logging must never crash */ }
}

// Stub: send payment confirmation (async)
async function sendPaymentNotification(studentId, receiptNumber, amountPaid, balanceAfter) {
  try {
    // Get guardian contact
    const [guardians] = await db.promise().query('SELECT phone, email FROM guardians WHERE student_id=? LIMIT 1', [studentId]);
    const guardian = guardians[0];
    if (!guardian) return;
    
    // SMS stub (would use Twilio if configured)
    const smsMsg = `SchoolERP: Payment of GHS ${amountPaid} received. Receipt: ${receiptNumber}. Outstanding balance: GHS ${balanceAfter}. Thank you.`;
    await logNotification('sms', guardian.phone, null, 'payment_confirmation', studentId, 'sent', null);
    
    // Email stub (would use SendGrid/SMTP if configured)
    if (guardian.email) {
      await logNotification('email', null, guardian.email, 'payment_confirmation', studentId, 'sent', null);
    }
  } catch(e) { /* notification errors are non-fatal */ }
}


// Validate numeric values
function isValidAmount(amount) {
    const num = parseFloat(amount);
    return !isNaN(num) && num > 0 && num <= 999999999;
}

// Get fee structure
router.get('/fee-structure', allowRoles(['finance','admin']), async (req, res) => {
    try {
        const [fees] = await db.promise().query(`
            SELECT fs.*, c.name as class_name
            FROM fee_structure fs
            JOIN classes c ON fs.class_id = c.id
            ORDER BY c.name, fs.term
        `);
        res.json(fees);
    } catch (error) {
        console.error('Get fee structure error:', error.message);
        res.status(500).json({ error: 'Failed to retrieve fee structure' });
    }
});

// Set fee structure
router.post('/fee-structure', allowRoles(['finance','admin']), async (req, res) => {
    try {
        const { class_id, term, academic_year, tuition_fee, other_fees } = req.body;
        
        // Validate required fields
        if (!class_id || !term || !academic_year) {
            return res.status(400).json({ error: 'class_id, term, and academic_year are required' });
        }

        // Validate tuition_fee
        if (tuition_fee === undefined || !isValidAmount(tuition_fee)) {
            return res.status(400).json({ error: 'tuition_fee must be a valid positive number' });
        }

        // Validate other_fees
        if (other_fees !== undefined && other_fees !== null && !isValidAmount(other_fees)) {
            return res.status(400).json({ error: 'other_fees must be a valid positive number or null' });
        }

        const tuition = parseFloat(tuition_fee);
        const others = other_fees ? parseFloat(other_fees) : 0;
        const total_fee = tuition + others;

        await db.promise().query(`
            INSERT INTO fee_structure (class_id, term, academic_year, tuition_fee, other_fees, total_fee)
            VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE tuition_fee = VALUES(tuition_fee), other_fees = VALUES(other_fees), total_fee = VALUES(total_fee)
        `, [class_id, term, academic_year, tuition, others, total_fee]);

        res.status(201).json({ message: 'Fee structure updated successfully' });
    } catch (error) {
        console.error('Set fee structure error:', error.message);
        res.status(500).json({ error: 'Failed to update fee structure' });
    }
});

// Get student payments
router.get('/payments/student/:studentId', allowRoles(['finance','accountant','admin']), async (req, res) => {
    try {
        if (!Number.isInteger(parseInt(req.params.studentId))) {
            return res.status(400).json({ error: 'Invalid student ID' });
        }

        const [payments] = await db.promise().query(`
            SELECT p.*, s.first_name, s.last_name
            FROM payments p
            JOIN students s ON p.student_id = s.id
            WHERE p.student_id = ?
            ORDER BY p.payment_date DESC
        `, [req.params.studentId]);

        res.json(payments);
    } catch (error) {
        console.error('Get payments error:', error.message);
        res.status(500).json({ error: 'Failed to retrieve payments' });
    }
});

// Record payment
// POST /api/finance/payments — Record payment, auto-generate receipt (Section 13)
router.post('/payments', allowRoles(['finance','accountant','admin']), async (req, res) => {
    try {
        const { student_id, payment_items, payment_method, reference, term, academic_year, notes } = req.body;
        // Also accept legacy single `amount` field for backwards compatibility
        const amount = req.body.amount;

        if (!student_id) return res.status(400).json({ error: 'student_id is required' });
        
        // Build payment items and total
        let items = payment_items || [];
        let totalPaid = 0;
        if (items.length > 0) {
            totalPaid = items.reduce((a, i) => a + Number(i.amount || 0), 0);
        } else if (amount) {
            // Legacy: single amount becomes one item
            items = [{ fee_type: req.body.fee_type || 'Tuition Fee', amount: Number(amount) }];
            totalPaid = Number(amount);
        }
        if (!totalPaid || totalPaid <= 0) return res.status(400).json({ error: 'payment amount must be > 0' });

        // Validate student
        const [students] = await db.promise().query(
            'SELECT s.*, c.name as class_name, l.name as level_name FROM students s LEFT JOIN classes c ON s.class_id=c.id LEFT JOIN levels l ON c.level_id=l.id WHERE s.id=?', [student_id]
        );
        if (!students.length) return res.status(404).json({ error: 'Student not found' });
        const student = students[0];

        // Generate receipt number: RCP-{YEAR}-{5-digit seq}
        const year = new Date().getFullYear();
        const [seqRows] = await db.promise().query(
            "SELECT MAX(CAST(SUBSTR(receipt_number, -5) AS UNSIGNED)) as last_seq FROM payments WHERE receipt_number LIKE ?",
            [`RCP-${year}-%`]
        );
        const lastSeq = Number(seqRows[0]?.last_seq || 0);
        const receiptNumber = `RCP-${year}-${String(lastSeq + 1).padStart(5, '0')}`;

        // Get balance before payment
        const [balRows] = await db.promise().query('SELECT balance FROM student_balance WHERE student_id=?', [student_id]);
        const balanceBefore = Number(balRows[0]?.balance || 0);
        const balanceAfter = Math.max(0, balanceBefore - totalPaid);

        // Insert payment
        const [result] = await db.promise().query(
            'INSERT INTO payments (student_id, amount, payment_method, reference, fee_type, payment_items, term, academic_year, receipt_number, balance_before, balance_after, notes, recorded_by, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
            [student_id, totalPaid, payment_method||'Cash', reference||null,
             items.length===1?items[0].fee_type:'Mixed', JSON.stringify(items),
             term||null, academic_year||null, receiptNumber,
             balanceBefore, balanceAfter, notes||null, req.user.id, 'completed']
        );

        // Update student balance
        await db.promise().query(
            'INSERT INTO student_balance (student_id, total_paid, balance) VALUES (?,?,?) ON DUPLICATE KEY UPDATE total_paid=total_paid+?, balance=balance-?',
            [student_id, totalPaid, -totalPaid, totalPaid, totalPaid]
        );

        // Audit log
        await require('../middleware/audit').logAction(req, 'RECORD_PAYMENT', 'payments', result.insertId,
            `${receiptNumber} — ${student.first_name} ${student.last_name}`, null,
            { amount: totalPaid, receipt_number: receiptNumber, student_id });

        // Async: send notification to guardian (Section 10)
        setImmediate(() => sendPaymentNotification(student_id, receiptNumber, totalPaid, balanceAfter));

        // Return full receipt (spec §13)
        res.status(201).json({
            message: 'Payment recorded successfully',
            id: result.insertId,
            receipt_number: receiptNumber,
            receipt: {
                receipt_number: receiptNumber,
                payment_date: new Date().toISOString().slice(0,10),
                student: {
                    id: student.id, student_id: student.student_id,
                    full_name: student.first_name + ' ' + student.last_name,
                    class: student.class_name, level: student.level_name
                },
                term, academic_year,
                payment_items: items,
                total_paid: totalPaid,
                payment_method: payment_method||'Cash',
                reference: reference||null,
                balance_before: balanceBefore,
                balance_after: balanceAfter,
                outstanding_balance: balanceAfter,
                is_fully_paid: balanceAfter <= 0,
                recorded_by: req.user.username || req.user.first_name || 'Finance'
            }
        });
    } catch (error) {
        console.error('Record payment error:', error.message);
        res.status(500).json({ error: 'Failed to record payment' });
    }
});

// Get student balance
router.get('/balance/student/:studentId', allowRoles(['finance','accountant','admin']), async (req, res) => {
    try {
        if (!Number.isInteger(parseInt(req.params.studentId))) {
            return res.status(400).json({ error: 'Invalid student ID' });
        }

        const { term = 'First Term', academic_year } = req.query;
        const currentYear = academic_year || new Date().getFullYear() + '-' + (new Date().getFullYear() + 1);

        const [balances] = await db.promise().query(`
            SELECT sb.*, s.first_name, s.last_name,
                   fs.total_fee as expected_fee
            FROM student_balance sb
            JOIN students s ON sb.student_id = s.id
            LEFT JOIN fee_structure fs ON s.class_id = fs.class_id
            WHERE sb.student_id = ? AND fs.term = ? AND fs.academic_year = ?
        `, [req.params.studentId, term, currentYear]);

        if (balances.length === 0) {
            return res.json({ balance: 0, expected_fee: 0 });
        }

        res.json(balances[0]);
    } catch (error) {
        console.error('Get balance error:', error.message);
        res.status(500).json({ error: 'Failed to retrieve balance' });
    }
});

// Get finance dashboard data
router.get('/dashboard', allowRoles(['finance','accountant','admin']), async (req, res) => {
    try {
        // Total fees collected this month
        const [monthlyFees] = await db.promise().query(`
            SELECT COALESCE(SUM(amount), 0) as total
            FROM payments
            WHERE MONTH(payment_date) = MONTH(CURRENT_DATE())
            AND YEAR(payment_date) = YEAR(CURRENT_DATE())
        `);

        // Total outstanding fees
        const [outstanding] = await db.promise().query(`
            SELECT COALESCE(SUM(sb.balance), 0) as total
            FROM student_balance sb
            WHERE sb.balance > 0
        `);

        // Monthly income chart data (last 12 months)
        const [monthlyIncome] = await db.promise().query(`
            SELECT
                DATE_FORMAT(payment_date, '%Y-%m') as month,
                SUM(amount) as income
            FROM payments
            WHERE payment_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 12 MONTH)
            GROUP BY DATE_FORMAT(payment_date, '%Y-%m')
            ORDER BY month
        `);

        res.json({
            total_collected_month: monthlyFees[0].total || 0,
            outstanding_fees: outstanding[0].total || 0,
            monthly_income: monthlyIncome
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get all payments
router.get('/payments', allowRoles(['finance','accountant','admin']), async (req, res) => {
    try {
        const [payments] = await db.promise().query(`
            SELECT p.*, s.first_name, s.last_name, s.student_id AS student_code
            FROM payments p
            JOIN students s ON p.student_id = s.id
            ORDER BY p.payment_date DESC
        `);
        res.json(payments);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Expenses: record a school expense
router.post('/expenses', allowRoles(['finance','accountant','admin']), async (req, res) => {
    const { description, amount, category, expense_date } = req.body;
    if (!description || !amount || parseFloat(amount) <= 0) {
        return res.status(400).json({ error: 'Missing or invalid fields: description, amount' });
    }

    try {
        const [result] = await db.promise().query(`
            INSERT INTO expenses (description, amount, category, expense_date)
            VALUES (?, ?, ?, ?)
        `, [description, amount, category || 'general', expense_date || new Date()]);

        res.status(201).json({ id: result.insertId, message: 'Expense recorded' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// List expenses
router.get('/expenses', allowRoles(['finance','accountant','admin']), async (req, res) => {
    try {
        const [rows] = await db.promise().query(`SELECT * FROM expenses ORDER BY expense_date DESC`);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Reports: daily revenue
router.get('/reports/daily', allowRoles(['finance','accountant','admin']), async (req, res) => {
    try {
        const [r] = await db.promise().query(`
            SELECT DATE(payment_date) as date, SUM(amount) as total
            FROM payments
            WHERE DATE(payment_date) = DATE(CURRENT_DATE())
            GROUP BY DATE(payment_date)
        `);
        res.json(r[0] || { date: new Date(), total: 0 });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Reports: monthly revenue (grouped by day for current month)
router.get('/reports/monthly', allowRoles(['finance','accountant','admin']), async (req, res) => {
    try {
        const [r] = await db.promise().query(`
            SELECT DATE(payment_date) as date, SUM(amount) as total
            FROM payments
            WHERE MONTH(payment_date) = MONTH(CURRENT_DATE())
              AND YEAR(payment_date) = YEAR(CURRENT_DATE())
            GROUP BY DATE(payment_date)
            ORDER BY DATE(payment_date)
        `);
        res.json(r);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Reports: outstanding balances (students with balance > 0)
router.get('/reports/outstanding', allowRoles(['finance','accountant','admin']), async (req, res) => {
    try {
        const [rows] = await db.promise().query(`
            SELECT sb.student_id, s.first_name, s.last_name, sb.balance
            FROM student_balance sb
            JOIN students s ON sb.student_id = s.id
            WHERE sb.balance > 0
            ORDER BY sb.balance DESC
        `);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Reports: student payment history (alias)
router.get('/reports/student/:studentId', allowRoles(['finance','accountant','admin']), async (req, res) => {
    try {
        const [payments] = await db.promise().query(`
            SELECT p.*, s.first_name, s.last_name
            FROM payments p
            JOIN students s ON p.student_id = s.id
            WHERE p.student_id = ?
            ORDER BY p.payment_date DESC
        `, [req.params.studentId]);

        const [balance] = await db.promise().query(`SELECT balance FROM student_balance WHERE student_id = ?`, [req.params.studentId]);

        res.json({ payments, balance: (balance[0] && balance[0].balance) || 0 });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});


// ── Receipt endpoints (Section 13) ───────────────────────────────────────────
// GET /api/finance/receipts — all receipts (filterable)
router.get('/receipts', allowRoles(['finance','admin']), async (req, res) => {
  try {
    const { term, academic_year, payment_method, from, to } = req.query;
    let [rows] = await db.promise().query(
      'SELECT p.*, s.first_name, s.last_name, s.student_id FROM payments p JOIN students s ON p.student_id=s.id ORDER BY p.created_at DESC'
    );
    if (term) rows = rows.filter(r => r.term === term);
    if (academic_year) rows = rows.filter(r => r.academic_year === academic_year);
    if (payment_method) rows = rows.filter(r => r.payment_method === payment_method);
    if (from) rows = rows.filter(r => (r.payment_date||r.created_at||'') >= from);
    if (to) rows = rows.filter(r => (r.payment_date||r.created_at||'') <= to);
    // Parse payment_items JSON
    rows = rows.map(r => ({...r, payment_items: typeof r.payment_items==='string'?JSON.parse(r.payment_items||'[]'):r.payment_items||[]}));
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// GET /api/finance/receipts/student/:studentId — all receipts for a student
router.get('/receipts/student/:studentId', allowRoles(['finance','admin']), async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT p.*, s.first_name, s.last_name, s.student_id FROM payments p JOIN students s ON p.student_id=s.id WHERE p.student_id=? ORDER BY p.created_at DESC',
      [req.params.studentId]
    );
    const parsed = rows.map(r => ({...r, payment_items: typeof r.payment_items==='string'?JSON.parse(r.payment_items||'[]'):r.payment_items||[]}));
    res.json(parsed);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// GET /api/finance/receipts/:receiptNumber — single receipt by number
router.get('/receipts/:receiptNumber', allowRoles(['finance','admin']), async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT p.*, s.first_name, s.last_name, s.student_id, c.name as class_name, l.name as level_name FROM payments p JOIN students s ON p.student_id=s.id LEFT JOIN classes c ON s.class_id=c.id LEFT JOIN levels l ON c.level_id=l.id WHERE p.receipt_number=?',
      [req.params.receiptNumber]
    );
    if (!rows.length) return res.status(404).json({ error: 'Receipt not found' });
    const receipt = rows[0];
    receipt.payment_items = typeof receipt.payment_items==='string' ? JSON.parse(receipt.payment_items||'[]') : receipt.payment_items||[];
    res.json(receipt);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;