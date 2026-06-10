/**
 * Export Routes — CSV exports (Section 13 build list)
 * GET /api/export/students         — full student list CSV
 * GET /api/export/payments         — payment records CSV (filterable)
 * GET /api/export/attendance/:classId — attendance report CSV
 * GET /api/export/results/:examId  — all results for exam CSV
 * GET /api/export/staff            — staff list CSV
 * GET /api/export/outstanding-fees — outstanding fee report CSV
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { adminOnly, allowRoles } = require('../middleware/roles');

function toCSV(rows, headers) {
  const escape = v => {
    const s = String(v === null || v === undefined ? '' : v);
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.map(h=>h.label||h).join(',')];
  rows.forEach(row => {
    lines.push(headers.map(h => escape(row[h.key||h])).join(','));
  });
  return lines.join('\n');
}

function sendCSV(res, filename, csv) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
}

// GET /api/export/students
router.get('/students', adminOnly, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT s.student_id, s.first_name, s.last_name, s.gender, s.date_of_birth, c.name as class, l.name as level, s.phone, s.email, s.guardian_name, s.guardian_phone, s.status, s.admission_date FROM students s LEFT JOIN classes c ON s.class_id=c.id LEFT JOIN levels l ON c.level_id=l.id WHERE s.status=? ORDER BY c.name, s.last_name',
      ['active']
    );
    const csv = toCSV(rows, [
      {key:'student_id',label:'Student ID'},{key:'first_name',label:'First Name'},{key:'last_name',label:'Last Name'},
      {key:'gender',label:'Gender'},{key:'date_of_birth',label:'Date of Birth'},{key:'class',label:'Class'},
      {key:'level',label:'Level'},{key:'phone',label:'Phone'},{key:'email',label:'Email'},
      {key:'guardian_name',label:'Guardian'},{key:'guardian_phone',label:'Guardian Phone'},
      {key:'status',label:'Status'},{key:'admission_date',label:'Admission Date'}
    ]);
    sendCSV(res, `students_${new Date().toISOString().slice(0,10)}.csv`, csv);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// GET /api/export/payments
router.get('/payments', allowRoles(['admin','finance']), async (req, res) => {
  try {
    const { term, academic_year } = req.query;
    let [rows] = await db.promise().query(
      'SELECT p.receipt_number, s.student_id, s.first_name, s.last_name, p.amount, p.payment_method, p.fee_type, p.term, p.academic_year, p.payment_date, p.balance_before, p.balance_after FROM payments p JOIN students s ON p.student_id=s.id ORDER BY p.created_at DESC'
    );
    if (term) rows = rows.filter(r => r.term === term);
    if (academic_year) rows = rows.filter(r => r.academic_year === academic_year);
    const csv = toCSV(rows, [
      {key:'receipt_number',label:'Receipt No'},{key:'student_id',label:'Student ID'},
      {key:'first_name',label:'First Name'},{key:'last_name',label:'Last Name'},
      {key:'amount',label:'Amount'},{key:'payment_method',label:'Method'},
      {key:'fee_type',label:'Fee Type'},{key:'term',label:'Term'},
      {key:'academic_year',label:'Academic Year'},{key:'payment_date',label:'Date'},
      {key:'balance_before',label:'Balance Before'},{key:'balance_after',label:'Balance After'}
    ]);
    sendCSV(res, `payments_${term||'all'}_${new Date().toISOString().slice(0,10)}.csv`, csv);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// GET /api/export/attendance/:classId
router.get('/attendance/:classId', allowRoles(['admin','teacher']), async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT s.student_id, s.first_name, s.last_name, a.date, ar.status, ar.remark FROM attendance_records ar JOIN students s ON ar.student_id=s.id JOIN attendance a ON ar.attendance_id=a.id WHERE a.class_id=? ORDER BY a.date DESC, s.last_name',
      [req.params.classId]
    );
    const csv = toCSV(rows, [
      {key:'student_id',label:'Student ID'},{key:'first_name',label:'First Name'},{key:'last_name',label:'Last Name'},
      {key:'date',label:'Date'},{key:'status',label:'Status'},{key:'remark',label:'Remark'}
    ]);
    sendCSV(res, `attendance_class${req.params.classId}_${new Date().toISOString().slice(0,10)}.csv`, csv);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// GET /api/export/results/:examId
router.get('/results/:examId', adminOnly, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT s.student_id, s.first_name, s.last_name, c.name as class_name, sub.name as subject, r.score, r.grade FROM results r JOIN students s ON r.student_id=s.id JOIN subjects sub ON r.subject_id=sub.id LEFT JOIN classes c ON s.class_id=c.id WHERE r.exam_id=? ORDER BY c.name, s.last_name, sub.name',
      [req.params.examId]
    );
    const csv = toCSV(rows, [
      {key:'student_id',label:'Student ID'},{key:'first_name',label:'First Name'},{key:'last_name',label:'Last Name'},
      {key:'class_name',label:'Class'},{key:'subject',label:'Subject'},{key:'score',label:'Score'},{key:'grade',label:'Grade'}
    ]);
    sendCSV(res, `results_exam${req.params.examId}_${new Date().toISOString().slice(0,10)}.csv`, csv);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// GET /api/export/staff
router.get('/staff', adminOnly, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT st.staff_id, st.full_name, sc.name as category, st.job_title, st.contract_type, st.phone, st.email, st.date_joined, st.is_active FROM staff st LEFT JOIN staff_categories sc ON st.category_id=sc.id ORDER BY sc.name, st.full_name'
    );
    const csv = toCSV(rows, [
      {key:'staff_id',label:'Staff ID'},{key:'full_name',label:'Name'},{key:'category',label:'Category'},
      {key:'job_title',label:'Job Title'},{key:'contract_type',label:'Contract'},{key:'phone',label:'Phone'},
      {key:'email',label:'Email'},{key:'date_joined',label:'Date Joined'},{key:'is_active',label:'Active'}
    ]);
    sendCSV(res, `staff_${new Date().toISOString().slice(0,10)}.csv`, csv);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// GET /api/export/outstanding-fees
router.get('/outstanding-fees', allowRoles(['admin','finance']), async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT s.student_id, s.first_name, s.last_name, c.name as class, l.name as level, sb.balance as outstanding_balance, sb.total_paid FROM student_balance sb JOIN students s ON sb.student_id=s.id LEFT JOIN classes c ON s.class_id=c.id LEFT JOIN levels l ON c.level_id=l.id WHERE sb.balance > 0 ORDER BY sb.balance DESC'
    );
    const csv = toCSV(rows, [
      {key:'student_id',label:'Student ID'},{key:'first_name',label:'First Name'},{key:'last_name',label:'Last Name'},
      {key:'class',label:'Class'},{key:'level',label:'Level'},
      {key:'outstanding_balance',label:'Outstanding Balance'},{key:'total_paid',label:'Total Paid'}
    ]);
    sendCSV(res, `outstanding_fees_${new Date().toISOString().slice(0,10)}.csv`, csv);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
