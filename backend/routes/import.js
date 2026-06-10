/**
 * Import Routes (Section 9)
 * POST /api/import/students  — validate + insert student rows (JSON from client SheetJS parse)
 * POST /api/import/results   — validate + insert result rows
 * GET  /api/import/template/:type — download import template info
 * GET  /api/import/history   — list past imports from import_log
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { allowRoles } = require('../middleware/roles');
const { logAction } = require('../middleware/audit');

// GET /api/import/history
router.get('/history', allowRoles(['admin']), async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM import_log ORDER BY created_at DESC LIMIT 50');
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// POST /api/import/students
// Body: { rows: [{first_name, last_name, gender, class_name, ...}], filename: 'file.xlsx' }
router.post('/students', allowRoles(['admin']), async (req, res) => {
  const { rows = [], filename = 'import.csv' } = req.body;
  if (!rows.length) return res.status(400).json({ error: 'No rows provided' });

  const [classes] = await db.promise().query('SELECT id, name FROM classes');
  const [existingStudents] = await db.promise().query('SELECT student_id FROM students');
  const existingIds = new Set(existingStudents.map(s => s.student_id));
  const classMap = {};
  classes.forEach(c => { classMap[c.name.toLowerCase()] = c.id; classMap[c.name] = c.id; });

  const validRows = [], errors = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const line = i + 2; // +2 for header + 1-indexed
    const rowErrors = [];

    // Required field validation
    const firstName = (row.first_name || row.full_name?.split(' ')[0] || '').trim();
    const lastName = (row.last_name || row.full_name?.split(' ').slice(1).join(' ') || '').trim();
    const gender = (row.gender || '').toLowerCase();
    const className = (row.class_name || '').trim();

    if (!firstName || firstName.length < 2) rowErrors.push('first_name is required (min 2 chars)');
    if (!lastName || lastName.length < 2) rowErrors.push('last_name is required (min 2 chars)');
    if (!className) rowErrors.push('class_name is required');
    if (className && !classMap[className]) rowErrors.push(`class_name "${className}" not found`);
    if (gender && !['male','female','other','m','f'].includes(gender)) rowErrors.push('gender must be male/female/other');
    if (row.student_id && existingIds.has(row.student_id)) rowErrors.push(`student_id "${row.student_id}" already exists`);
    if (row.date_of_birth && isNaN(Date.parse(row.date_of_birth))) rowErrors.push('date_of_birth format invalid (use YYYY-MM-DD)');

    if (rowErrors.length) {
      errors.push({ line, row: `${firstName} ${lastName}`, errors: rowErrors });
    } else {
      validRows.push({ first_name: firstName, last_name: lastName,
        gender: gender.startsWith('m') ? 'male' : gender.startsWith('f') ? 'female' : 'other',
        class_id: classMap[className],
        date_of_birth: row.date_of_birth || null,
        guardian_name: row.guardian_name || null,
        guardian_phone: row.guardian_phone || null,
        address: row.address || null,
        blood_group: row.blood_group || null,
      });
    }
  }

  // Return validation report
  if (req.query.validate === 'true') {
    return res.json({ valid: validRows.length, errors: errors.length, errorDetails: errors });
  }

  // Insert valid rows
  let inserted = 0, failed = 0;
  for (const row of validRows) {
    try {
      const [existing] = await db.promise().query('SELECT COUNT(*) as c FROM students');
      const studentId = 'STU' + String(existing[0].c + inserted + 1).padStart(4, '0');
      await db.promise().query(
        'INSERT INTO students (student_id, first_name, last_name, gender, class_id, date_of_birth, guardian_name, guardian_phone, address, blood_group, status) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        [studentId, row.first_name, row.last_name, row.gender, row.class_id,
         row.date_of_birth, row.guardian_name, row.guardian_phone, row.address, row.blood_group, 'active']
      );
      inserted++;
    } catch(e) { failed++; errors.push({ line: '?', errors: [e.message] }); }
  }

  // Log import
  await db.promise().query(
    'INSERT INTO import_log (imported_by, import_type, filename, rows_total, rows_success, rows_failed, error_summary, status) VALUES (?,?,?,?,?,?,?,?)',
    [req.user.id, 'students', filename, rows.length, inserted, errors.length + failed,
     errors.length ? JSON.stringify(errors.slice(0, 20)) : null,
     failed > 0 ? 'partial' : errors.length > 0 ? 'partial' : 'success']
  );

  await logAction(req, 'BULK_IMPORT', 'students', null, `Imported ${inserted} students`, null, { inserted, failed, filename });

  res.json({ success: true, inserted, skipped: rows.length - validRows.length, failed,
    message: `${inserted} students imported · ${rows.length - validRows.length} rows had errors (skipped)`,
    errors: errors.slice(0, 20) });
});

// POST /api/import/results
// Body: { rows: [{student_id, subject_code, class_score, exam_score, exam_name, term, academic_year}], filename }
router.post('/results', allowRoles(['admin','teacher']), async (req, res) => {
  const { rows = [], filename = 'results.csv' } = req.body;
  if (!rows.length) return res.status(400).json({ error: 'No rows provided' });

  const [students] = await db.promise().query('SELECT id, student_id FROM students');
  const [subjects] = await db.promise().query('SELECT id, code FROM subjects');
  const [exams] = await db.promise().query('SELECT id, name FROM exams');
  const studentMap = {}; students.forEach(s => { studentMap[s.student_id] = s.id; });
  const subjectMap = {}; subjects.forEach(s => { subjectMap[s.code] = s.id; });
  const examMap = {}; exams.forEach(e => { examMap[e.name] = e.id; });

  const validRows = [], errors = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i], line = i + 2;
    const rowErrors = [];
    if (!row.student_id) rowErrors.push('student_id required');
    else if (!studentMap[row.student_id]) rowErrors.push(`student_id "${row.student_id}" not found`);
    if (!row.subject_code) rowErrors.push('subject_code required');
    else if (!subjectMap[row.subject_code]) rowErrors.push(`subject_code "${row.subject_code}" not found`);
    if (!row.exam_name) rowErrors.push('exam_name required');
    else if (!examMap[row.exam_name]) rowErrors.push(`exam_name "${row.exam_name}" not found`);
    const cs = parseFloat(row.class_score); const es = parseFloat(row.exam_score);
    if (isNaN(cs) || cs < 0 || cs > 40) rowErrors.push('class_score must be 0–40');
    if (isNaN(es) || es < 0 || es > 60) rowErrors.push('exam_score must be 0–60');
    if (rowErrors.length) { errors.push({ line, student_id: row.student_id, errors: rowErrors }); }
    else {
      const total = cs + es;
      const grade = total>=80?'A':total>=70?'B':total>=60?'C':total>=50?'D':total>=40?'E':'F';
      validRows.push({ student_id: studentMap[row.student_id], subject_id: subjectMap[row.subject_code],
        exam_id: examMap[row.exam_name], score: total, grade, recorded_by: req.user.id });
    }
  }

  if (req.query.validate === 'true') return res.json({ valid: validRows.length, errors: errors.length, errorDetails: errors });

  let inserted = 0, failed = 0;
  for (const row of validRows) {
    try {
      await db.promise().query(
        'INSERT INTO results (student_id, subject_id, exam_id, score, grade, recorded_by) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE score=VALUES(score), grade=VALUES(grade)',
        [row.student_id, row.subject_id, row.exam_id, row.score, row.grade, row.recorded_by]
      );
      inserted++;
    } catch(e) { failed++; }
  }

  await db.promise().query(
    'INSERT INTO import_log (imported_by, import_type, filename, rows_total, rows_success, rows_failed, status) VALUES (?,?,?,?,?,?,?)',
    [req.user.id, 'results', filename, rows.length, inserted, errors.length + failed,
     inserted === validRows.length ? 'success' : 'partial']
  );

  await logAction(req, 'BULK_IMPORT', 'results', null, `Imported ${inserted} results`, null, { inserted, failed });
  res.json({ success: true, inserted, skipped: rows.length - validRows.length, failed, errors: errors.slice(0, 20) });
});


// GET /api/import/template/:type — download import template as CSV
router.get('/template/:type', allowRoles(['admin','teacher']), async (req, res) => {
  const type = req.params.type;
  let headers, example1, example2, filename;

  if (type === 'students') {
    filename = 'student_import_template.csv';
    headers = ['first_name','last_name','gender','class_name','date_of_birth','guardian_name','guardian_relationship','guardian_phone','guardian_email','address','blood_group','medical_notes','admission_date'];
    example1 = ['Amara','Osei','female','Basic1','2010-05-20','Mrs Osei','Mother','0244100001','osei@email.com','Accra','O+','None','2025-09-01'];
    example2 = ['Kwame','Mensah','male','Basic2','2011-03-15','Mr Mensah','Father','0244100002','','Kumasi','B+','',''];
  } else if (type === 'results') {
    filename = 'results_import_template.csv';
    headers = ['student_id','full_name','subject_code','subject_name','class_score','exam_score','exam_name','term','academic_year'];
    example1 = ['STU0001','Amara Osei','MATH','Mathematics','35','55','End of Term','Third Term','2025-2026'];
    example2 = ['STU0002','Kwame Mensah','ENG','English Language','30','48','End of Term','Third Term','2025-2026'];
  } else {
    return res.status(400).json({ error: 'Unknown template type. Use: students or results' });
  }

  const csv = [headers, example1, example2].map(r => r.join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
});

module.exports = router;
