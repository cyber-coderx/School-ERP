const resolveTeacherClasses = require('../middleware/teacherScope');
const express = require('express');
const db = require('../config/db');
const { allowRoles } = require('../middleware/roles');

const router = express.Router();

// Helper to get teacher id for the logged-in user (prefer users.teacher_id, fallback to email)
async function getTeacherIdForUser(db, userId) {
    const [rows] = await db.promise().query('SELECT teacher_id, email FROM users WHERE id = ?', [userId]);
    if (!rows || rows.length === 0) return null;
    const user = rows[0];
    if (user.teacher_id) return user.teacher_id;
    if (!user.email) return null;
    const [teachers] = await db.promise().query('SELECT id FROM teachers WHERE email = ?', [user.email]);
    if (teachers.length === 0) return null;
    return teachers[0].id;
}

// Get all exams
router.get('/exams', allowRoles(['teacher','admin']), async (req, res) => {
    try {
        const [exams] = await db.promise().query('SELECT * FROM exams ORDER BY date DESC');
        res.json(exams);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Create exam
router.post('/exams', allowRoles(['admin']), async (req, res) => {
    const { name, term, academic_year, date } = req.body;

    try {
        const [result] = await db.promise().query(
            'INSERT INTO exams (name, term, academic_year, date) VALUES (?, ?, ?, ?)',
            [name, term, academic_year, date]
        );

        res.status(201).json({
            id: result.insertId,
            message: 'Exam created successfully'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get results for an exam
router.get('/exam/:examId', allowRoles(['teacher','admin']), async (req, res) => {
    try {
        // If teacher, limit to subjects/classes they teach
        if (req.user.role === 'teacher') {
            const teacherId = await getTeacherIdForUser(db, req.user.id);
            if (!teacherId) return res.status(403).json({ error: 'Teacher record not found for user' });

            const [results] = await db.promise().query(`
                SELECT r.*, s.first_name, s.last_name, s.student_id AS student_code,
                       sub.name as subject_name, c.name as class_name
                FROM results r
                JOIN students s ON r.student_id = s.id
                JOIN subjects sub ON r.subject_id = sub.id
                JOIN classes c ON s.class_id = c.id
                WHERE r.exam_id = ?
                  AND EXISTS (
                      SELECT 1 FROM teacher_subjects ts
                      WHERE ts.teacher_id = ?
                        AND ts.subject_id = r.subject_id
                        AND ts.class_id = s.class_id
                  )
                ORDER BY c.name, s.last_name, s.first_name, sub.name
            `, [req.params.examId, teacherId]);

            return res.json(results);
        }

        const [results] = await db.promise().query(`
            SELECT r.*, s.first_name, s.last_name, s.student_id AS student_code,
                   sub.name as subject_name, c.name as class_name
            FROM results r
            JOIN students s ON r.student_id = s.id
            JOIN subjects sub ON r.subject_id = sub.id
            JOIN classes c ON s.class_id = c.id
            WHERE r.exam_id = ?
            ORDER BY c.name, s.last_name, s.first_name, sub.name
        `, [req.params.examId]);

        res.json(results);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Enter results for students
router.post('/exam/:examId', allowRoles(['teacher','admin']), resolveTeacherClasses, async (req, res) => {
    const { examId } = req.params;
    const { results } = req.body; // results: [{student_id, subject_id, score}]

    try {
        // If teacher, ensure they only submit for their assigned classes/subjects
        let teacherId = null;
        if (req.user.role === 'teacher') {
            teacherId = await getTeacherIdForUser(db, req.user.id);
            if (!teacherId) return res.status(403).json({ error: 'Teacher record not found for user' });
        }

        await db.promise().query('START TRANSACTION');

        for (const result of results) {
            // If teacher, verify permission for this student and subject
            if (teacherId) {
                // get student's class
                const [students] = await db.promise().query('SELECT class_id FROM students WHERE id = ?', [result.student_id]);
                if (students.length === 0) throw new Error('Student not found');
                const classId = students[0].class_id;

                const [allowed] = await db.promise().query(`
                    SELECT 1 FROM teacher_subjects ts
                    WHERE ts.teacher_id = ? AND ts.subject_id = ? AND ts.class_id = ?
                    LIMIT 1
                `, [teacherId, result.subject_id, classId]);

                if (allowed.length === 0) {
                    await db.promise().query('ROLLBACK');
                    return res.status(403).json({ error: 'You are not assigned to teach this subject/class' });
                }
            }

            // Calculate grade based on score
            let grade = 'F';
            if (result.score >= 80) grade = 'A';
            else if (result.score >= 70) grade = 'B';
            else if (result.score >= 60) grade = 'C';
            else if (result.score >= 50) grade = 'D';
            else if (result.score >= 40) grade = 'E';

            await db.promise().query(`
                INSERT INTO results (student_id, subject_id, exam_id, score, grade, recorded_by)
                VALUES (?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE score = VALUES(score), grade = VALUES(grade), recorded_by = VALUES(recorded_by)
            `, [result.student_id, result.subject_id, examId, result.score, grade, req.user.id]);
        }

        await db.promise().query('COMMIT');
        res.status(201).json({ message: 'Results entered successfully' });
    } catch (error) {
        await db.promise().query('ROLLBACK');
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get student results
router.get('/student/:studentId', allowRoles(['teacher','admin']), resolveTeacherClasses, async (req, res) => {
    try {
        // If teacher, ensure they teach this student's class or subject
        if (req.user.role === 'teacher') {
            const teacherId = await getTeacherIdForUser(db, req.user.id);
            if (!teacherId) return res.status(403).json({ error: 'Teacher record not found for user' });

            const [studentRows] = await db.promise().query('SELECT class_id FROM students WHERE id = ?', [req.params.studentId]);
            if (studentRows.length === 0) return res.status(404).json({ error: 'Student not found' });
            const classId = studentRows[0].class_id;

            const [allowed] = await db.promise().query('SELECT 1 FROM teacher_subjects WHERE teacher_id = ? AND class_id = ? LIMIT 1', [teacherId, classId]);
            if (allowed.length === 0) return res.status(403).json({ error: 'You are not assigned to this class' });
        }

        const [results] = await db.promise().query(`
            SELECT r.*, e.name as exam_name, e.term, e.academic_year,
                   s.name as subject_name, c.name as class_name
            FROM results r
            JOIN exams e ON r.exam_id = e.id
            JOIN subjects s ON r.subject_id = s.id
            JOIN students st ON r.student_id = st.id
            JOIN classes c ON st.class_id = c.id
            WHERE r.student_id = ?
            ORDER BY e.date DESC, s.name
        `, [req.params.studentId]);

        res.json(results);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Generate report card for student
router.get('/report-card/:studentId/:examId', allowRoles(['teacher','admin']), async (req, res) => {
    try {
        const { studentId, examId } = req.params;

        // Get student info
        const [students] = await db.promise().query(`
            SELECT s.*, c.name as class_name, l.name as level_name
            FROM students s
            JOIN classes c ON s.class_id = c.id
            JOIN levels l ON c.level_id = l.id
            WHERE s.id = ?
        `, [studentId]);

        if (students.length === 0) {
            return res.status(404).json({ error: 'Student not found' });
        }

        // Get exam info
        const [exams] = await db.promise().query('SELECT * FROM exams WHERE id = ?', [examId]);

        // Get results
        const [results] = await db.promise().query(`
            SELECT r.*, s.name as subject_name
            FROM results r
            JOIN subjects s ON r.subject_id = s.id
            WHERE r.student_id = ? AND r.exam_id = ?
            ORDER BY s.name
        `, [studentId, examId]);

        const student = students[0];
        const exam = exams[0];

        // ── Section 12: Fee section ─────────────────────────────────────────
        let feesSection = null;
        try {
            // Step 3: Fee structure for this level & term
            const [feeStructure] = await db.promise().query(
                'SELECT fee_type, amount FROM fee_structure WHERE (class_id=? OR level_id=?) AND term=? AND academic_year=?',
                [student.class_id, student.level_id, exam?.term||'', exam?.academic_year||'']
            );

            if (feeStructure.length) {
                // Step 4: Payments made by this student this term
                const [payments] = await db.promise().query(
                    "SELECT fee_type, SUM(amount) as paid FROM payments WHERE student_id=? AND term=? AND academic_year=? GROUP BY fee_type",
                    [studentId, exam.term, exam.academic_year]
                );
                const paidMap = {};
                payments.forEach(p => { paidMap[p.fee_type] = Number(p.paid); });

                // Build per-fee-type breakdown
                const currentItems = feeStructure.map(f => {
                    const paid = paidMap[f.fee_type] || 0;
                    return { fee_type: f.fee_type, amount_charged: Number(f.amount), amount_paid: paid, balance: Number(f.amount) - paid };
                });

                const total_charged = currentItems.reduce((a, i) => a + i.amount_charged, 0);
                const total_paid    = currentItems.reduce((a, i) => a + i.amount_paid, 0);
                const outstanding   = currentItems.reduce((a, i) => a + i.balance, 0);

                // Step 6: Next term fee notice
                const [notices] = await db.promise().query(
                    'SELECT * FROM next_term_fee_notice WHERE exam_id=? AND level_id=?',
                    [examId, student.level_id]
                );
                const notice = notices[0] || null;

                feesSection = {
                    current_term: {
                        items: currentItems,
                        total_charged: Math.round(total_charged * 100) / 100,
                        total_paid:    Math.round(total_paid * 100) / 100,
                        outstanding_balance: Math.round(outstanding * 100) / 100,
                    },
                    next_term: notice ? {
                        term: notice.next_term,
                        resumption_date: notice.resumption_date,
                        items: typeof notice.fee_items === 'string' ? JSON.parse(notice.fee_items) : (notice.fee_items || []),
                        next_term_total: Number(notice.total_next_term_fees),
                        outstanding_carried_forward: Math.round(outstanding * 100) / 100,
                        total_to_pay_on_resumption: Number(notice.total_next_term_fees) + outstanding,
                    } : null,
                    notice_message: notice?.notice_message || 'All fees must be paid on or before the resumption date.',
                    has_outstanding: outstanding > 0,
                };
            }
        } catch(feeErr) { /* fee section is supplementary — never block report card */ }

        const reportCard = {
            student,
            exam: exam,
            results: results,
            fees: feesSection,
            summary: {
                total_subjects: results.length,
                average_score: results.length > 0 ? (results.reduce((sum, r) => sum + parseFloat(r.score||0), 0) / results.length).toFixed(2) : 0,
                passed_subjects: results.filter(r => r.grade && r.grade !== 'F' && r.grade !== 'F9').length,
                failed_subjects: results.filter(r => !r.grade || r.grade === 'F' || r.grade === 'F9').length
            }
        };

        res.json(reportCard);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get all available terms
router.get('/terms/all', allowRoles(['admin']), async (req, res) => {
    try {
        const [terms] = await db.promise().query(`
            SELECT DISTINCT term, academic_year
            FROM exams
            ORDER BY academic_year DESC, FIELD(term, 'First Term', 'Second Term', 'Third Term')
        `);

        res.json(terms);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get all exams for a specific term
router.get('/term-exams/:term/:academicYear', allowRoles(['admin']), async (req, res) => {
    try {
        const { term, academicYear } = req.params;

        const [exams] = await db.promise().query(`
            SELECT * FROM exams
            WHERE term = ? AND academic_year = ?
            ORDER BY date DESC
        `, [term, academicYear]);

        res.json(exams);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get all students with their classes for report card generation
router.get('/students-for-cards/:term/:academicYear', allowRoles(['admin']), async (req, res) => {
    try {
        const { term, academicYear } = req.params;

        // Get all unique students who have results in this term
        const [students] = await db.promise().query(`
            SELECT DISTINCT s.id, s.student_id, s.first_name, s.last_name, 
                   c.id as class_id, c.name as class_name, l.name as level_name
            FROM students s
            JOIN classes c ON s.class_id = c.id
            JOIN levels l ON c.level_id = l.id
            WHERE EXISTS (
                SELECT 1 FROM results r
                JOIN exams e ON r.exam_id = e.id
                WHERE r.student_id = s.id
                AND e.term = ?
                AND e.academic_year = ?
            )
            ORDER BY c.name, s.last_name, s.first_name
        `, [term, academicYear]);

        res.json(students);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get report card summary for all students in a term
router.get('/report-cards-summary/:term/:academicYear/:examId', allowRoles(['admin']), async (req, res) => {
    try {
        const { term, academicYear, examId } = req.params;

        const [results] = await db.promise().query(`
            SELECT s.id, s.student_id, s.first_name, s.last_name,
                   c.name as class_name, l.name as level_name,
                   COUNT(r.id) as total_subjects,
                   SUM(CASE WHEN r.grade != 'F' THEN 1 ELSE 0 END) as passed_subjects,
                   SUM(CASE WHEN r.grade = 'F' THEN 1 ELSE 0 END) as failed_subjects,
                   ROUND(AVG(r.score), 2) as average_score,
                   MAX(CASE WHEN r.grade = 'A' THEN 'A' 
                            WHEN r.grade = 'B' THEN 'B'
                            WHEN r.grade = 'C' THEN 'C'
                            WHEN r.grade = 'D' THEN 'D'
                            WHEN r.grade = 'E' THEN 'E'
                            ELSE 'F' END) as highest_grade
            FROM students s
            JOIN classes c ON s.class_id = c.id
            JOIN levels l ON c.level_id = l.id
            JOIN results r ON s.id = r.student_id
            JOIN exams e ON r.exam_id = e.id
            WHERE e.term = ? AND e.academic_year = ? AND e.id = ?
            GROUP BY s.id, s.student_id, s.first_name, s.last_name, c.name, l.name
            ORDER BY c.name, s.last_name, s.first_name
        `, [term, academicYear, examId]);

        res.json(results);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});


// Calculate and store class positions for an exam
router.post('/calculate-positions/:examId', allowRoles(['admin','teacher']), async (req, res) => {
    const { examId } = req.params;
    try {
        // Get all results for this exam grouped by class
        const [results] = await db.promise().query(`
            SELECT r.student_id, r.score, s.class_id,
                   CONCAT(s.first_name,' ',s.last_name) as student_name
            FROM results r
            JOIN students s ON r.student_id = s.id
            WHERE r.exam_id = ?
            ORDER BY s.class_id, r.score DESC
        `, [examId]);

        if (!results.length) return res.json({ count: 0, message: 'No results found for this exam' });

        // Group by class and assign positions
        const byClass = {};
        results.forEach(r => {
            if (!byClass[r.class_id]) byClass[r.class_id] = [];
            byClass[r.class_id].push(r);
        });

        let count = 0;
        for (const [classId, rows] of Object.entries(byClass)) {
            // Sort by score descending to determine avg score per student across all subjects
            const stuScores = {};
            rows.forEach(r => {
                if (!stuScores[r.student_id]) stuScores[r.student_id] = { total: 0, count: 0 };
                stuScores[r.student_id].total += Number(r.score);
                stuScores[r.student_id].count++;
            });
            const ranked = Object.entries(stuScores)
                .map(([sid, d]) => ({ student_id: Number(sid), avg: d.total / d.count }))
                .sort((a, b) => b.avg - a.avg);
            const total = ranked.length;
            for (let i = 0; i < ranked.length; i++) {
                await db.promise().query(`
                    INSERT INTO class_positions (student_id, exam_id, class_id, position, total_students, average_score)
                    VALUES (?, ?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE position=VALUES(position), total_students=VALUES(total_students),
                    average_score=VALUES(average_score), calculated_at=CURRENT_TIMESTAMP
                `, [ranked[i].student_id, examId, classId, i + 1, total, ranked[i].avg.toFixed(2)]);
                count++;
            }
        }
        res.json({ count, message: `Positions calculated for ${count} students` });
    } catch (error) {
        console.error('Calculate positions error:', error);
        res.status(500).json({ error: error.message });
    }
});

// GET calculate-positions (for fetching existing positions)
router.get('/calculate-positions/:examId', allowRoles(['admin','teacher']), async (req, res) => {
    try {
        const [rows] = await db.promise().query(
            'SELECT * FROM class_positions WHERE exam_id = ?',
            [req.params.examId]
        );
        // Return as object keyed by student_id for easy lookup
        const map = {};
        rows.forEach(r => { map[r.student_id] = r; });
        res.json(map);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update exam
router.put('/exams/:id', allowRoles(['admin']), async (req, res) => {
    const { id } = req.params;
    const { name, term, academic_year, date } = req.body;
    try {
        const [result] = await db.promise().query(
            'UPDATE exams SET name = ?, term = ?, academic_year = ?, date = ? WHERE id = ?',
            [name, term, academic_year, date || null, id]
        );
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Exam not found' });
        res.json({ message: 'Exam updated successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete exam
router.delete('/exams/:id', allowRoles(['admin']), async (req, res) => {
    const { id } = req.params;
    try {
        await db.promise().query('DELETE FROM results WHERE exam_id = ?', [id]);
        await db.promise().query('DELETE FROM exams WHERE id = ?', [id]);
        res.json({ message: 'Exam deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
