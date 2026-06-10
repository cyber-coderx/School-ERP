const resolveTeacherClasses = require('../middleware/teacherScope');
const express = require('express');
const db = require('../config/db');
const { allowRoles } = require('../middleware/roles');

const router = express.Router();

// Get attendance for a class and date
router.get('/class/:classId/date/:date', allowRoles(['teacher','admin']), resolveTeacherClasses, async (req, res) => {
    try {
        const { classId, date } = req.params;
        if (req.assignedClassIds !== null && !req.assignedClassIds.includes(Number(classId))) {
          return res.status(403).json({ error: 'Access denied: not your class' });
        }
        const [attendance] = await db.promise().query(
            'SELECT * FROM attendance WHERE class_id = ? AND date = ?',
            [classId, date]
        );
        if (attendance.length === 0) return res.json({ attendance: null, records: [] });
        const [records] = await db.promise().query(`
            SELECT ar.*, s.first_name, s.last_name, s.student_id AS student_code
            FROM attendance_records ar
            JOIN students s ON ar.student_id = s.id
            WHERE ar.attendance_id = ?
            ORDER BY s.last_name, s.first_name
        `, [attendance[0].id]);
        res.json({ attendance: attendance[0], records });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// List attendance dates for a class
router.get('/class/:classId/dates', allowRoles(['teacher','admin']), resolveTeacherClasses, async (req, res) => {
    try {
        const classId = req.params.classId;
        const [rows] = await db.promise().query(
            'SELECT id, date, created_at FROM attendance WHERE class_id = ? ORDER BY date DESC',
            [classId]
        );
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// GET /summary/:classId — attendance rate per student for a class
router.get('/summary/:classId', allowRoles(['teacher','admin']), async (req, res) => {
    try {
        const classId = req.params.classId;
        const [rows] = await db.promise().query(
            `SELECT s.id, s.student_id, s.first_name, s.last_name,
                COUNT(ar.id) as total_days,
                SUM(CASE WHEN ar.status='present' THEN 1 ELSE 0 END) as present,
                SUM(CASE WHEN ar.status='absent' THEN 1 ELSE 0 END) as absent,
                SUM(CASE WHEN ar.status='late' THEN 1 ELSE 0 END) as late,
                ROUND(100.0*SUM(CASE WHEN ar.status='present' OR ar.status='late' THEN 1 ELSE 0 END)/NULLIF(COUNT(ar.id),0),1) as attendance_rate
             FROM students s
             LEFT JOIN attendance_records ar ON ar.student_id=s.id
             LEFT JOIN attendance a ON ar.attendance_id=a.id AND a.class_id=?
             WHERE s.class_id=? AND s.status='active'
             GROUP BY s.id ORDER BY s.last_name`,
            [classId, classId]
        );
        res.json(rows);
    } catch(e) { res.status(500).json({ error: e.message }); }
});

// Get attendance history for a specific student
router.get('/student/:studentId', allowRoles(['teacher','admin']), async (req, res) => {
    const { studentId } = req.params;
    try {
        const [records] = await db.promise().query(`
            SELECT ar.*, a.date, a.class_id, a.term,
                   c.name as class_name
            FROM attendance_records ar
            JOIN attendance a ON ar.attendance_id = a.id
            LEFT JOIN classes c ON a.class_id = c.id
            WHERE ar.student_id = ?
            ORDER BY a.date DESC
        `, [studentId]);
        res.json(records);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get attendance report for a class
router.get('/report/class/:classId', allowRoles(['teacher','admin']), resolveTeacherClasses, async (req, res) => {
    const { classId } = req.params;
    const { start_date, end_date } = req.query;
    try {
        const [report] = await db.promise().query(`
            SELECT
                s.student_id,
                CONCAT(s.first_name, ' ', s.last_name) as student_name,
                COUNT(CASE WHEN ar.status = 'present' THEN 1 END) as present_days,
                COUNT(CASE WHEN ar.status = 'absent' THEN 1 END) as absent_days,
                COUNT(CASE WHEN ar.status = 'late' THEN 1 END) as late_days,
                COUNT(ar.id) as total_days
            FROM students s
            LEFT JOIN attendance_records ar ON s.id = ar.student_id
            LEFT JOIN attendance a ON ar.attendance_id = a.id
            WHERE s.class_id = ? AND a.date BETWEEN ? AND ?
            GROUP BY s.id
            ORDER BY s.last_name, s.first_name
        `, [classId, start_date, end_date]);
        res.json(report);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Mark or UPDATE attendance for a class (UPSERT — safe to call multiple times for the same date)
router.post('/class/:classId', allowRoles(['teacher','admin']), resolveTeacherClasses, async (req, res) => {
    const { classId } = req.params;
    const { date, records } = req.body;

    if (req.assignedClassIds !== null && !req.assignedClassIds.includes(Number(classId))) {
        return res.status(403).json({ error: 'Access denied: not your class' });
    }

    if (!date || !Array.isArray(records) || records.length === 0) {
        return res.status(400).json({ error: 'Missing required fields: date and records array' });
    }

    try {
        await db.promise().query('START TRANSACTION');

        // Check if attendance header already exists for this class+date
        const [existing] = await db.promise().query(
            'SELECT id FROM attendance WHERE class_id = ? AND date = ?',
            [classId, date]
        );

        let attendanceId;
        if (existing.length > 0) {
            // Update path: delete old records and re-insert
            attendanceId = existing[0].id;
            await db.promise().query('DELETE FROM attendance_records WHERE attendance_id = ?', [attendanceId]);
        } else {
            // Insert path: create new attendance header
            const [result] = await db.promise().query(
                'INSERT INTO attendance (class_id, date) VALUES (?, ?)',
                [classId, date]
            );
            attendanceId = result.insertId;
        }

        for (const record of records) {
            await db.promise().query(
                'INSERT INTO attendance_records (attendance_id, student_id, status) VALUES (?, ?, ?)',
                [attendanceId, record.student_id, record.status]
            );
        }

        await db.promise().query('COMMIT');
        res.status(201).json({ message: 'Attendance saved successfully', id: attendanceId });
    } catch (error) {
        await db.promise().query('ROLLBACK');
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update single attendance record
router.put('/:attendanceId/student/:studentId', allowRoles(['teacher','admin']), async (req, res) => {
    const { attendanceId, studentId } = req.params;
    const { status } = req.body;
    try {
        await db.promise().query(
            'UPDATE attendance_records SET status = ? WHERE attendance_id = ? AND student_id = ?',
            [status, attendanceId, studentId]
        );
        res.json({ message: 'Attendance updated successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
