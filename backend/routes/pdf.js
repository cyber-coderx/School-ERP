/**
 * PDF Generation Routes (Section 11)
 * Uses pdfkit (installed) to generate actual PDF files.
 */
const express = require('express');
const router = express.Router();
const PDFDocument = require('pdfkit');
const db = require('../config/db');
const { allowRoles } = require('../middleware/roles');
const { logAction } = require('../middleware/audit');

function setHeaders(res, filename) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
}

// Shared school header
function drawHeader(doc, title, subtitle) {
  doc.rect(0, 0, doc.page.width, 70).fill('#1E3A5F');
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(18).text('SchoolERP Academy', 40, 18);
  doc.font('Helvetica').fontSize(9).fillColor('#AAD4F5').text('Excellence in Education · Accra, Ghana', 40, 40);
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(11).text(title, 40, 18, { align: 'right', width: doc.page.width - 80 });
  if (subtitle) doc.font('Helvetica').fontSize(9).fillColor('#AAD4F5').text(subtitle, 40, 40, { align: 'right', width: doc.page.width - 80 });
  doc.fillColor('#000000');
  doc.y = 90;
}

// GET /api/pdf/report-card/:studentId/:examId
router.get('/report-card/:studentId/:examId', allowRoles(['admin','teacher']), async (req, res) => {
  const { studentId, examId } = req.params;
  try {
    const [students] = await db.promise().query(
      'SELECT s.*, c.name as class_name, l.name as level_name FROM students s LEFT JOIN classes c ON s.class_id=c.id LEFT JOIN levels l ON c.level_id=l.id WHERE s.id=?', [studentId]);
    if (!students.length) return res.status(404).json({ error: 'Student not found' });
    const student = students[0];

    const [exams] = await db.promise().query('SELECT * FROM exams WHERE id=?', [examId]);
    if (!exams.length) return res.status(404).json({ error: 'Exam not found' });
    const exam = exams[0];

    const [results] = await db.promise().query(
      'SELECT r.*, sub.name as subject_name FROM results r JOIN subjects sub ON r.subject_id=sub.id WHERE r.student_id=? AND r.exam_id=?',
      [studentId, examId]);

    const [remarks] = await db.promise().query('SELECT * FROM report_card_remarks WHERE student_id=? AND exam_id=?', [studentId, examId]);
    const [positions] = await db.promise().query('SELECT * FROM class_positions WHERE student_id=? AND exam_id=?', [studentId, examId]);
    const pos = positions[0];
    const remark = remarks[0];

    const avg = results.length ? (results.reduce((a,r) => a + Number(r.score), 0) / results.length).toFixed(1) : 0;

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    setHeaders(res, `report_card_${student.student_id}_${exam.name.replace(/\s+/g,'_')}.pdf`);
    doc.pipe(res);

    drawHeader(doc, exam.name, `${exam.term} · ${exam.academic_year}`);

    // Student info box
    doc.rect(40, doc.y, doc.page.width - 80, 60).fillAndStroke('#F4F6F9', '#DDE2E8');
    const infoY = doc.y + 10;
    doc.fillColor('#1A2332').font('Helvetica-Bold').fontSize(14).text(`${student.first_name} ${student.last_name}`, 55, infoY);
    doc.font('Helvetica').fontSize(10).fillColor('#5A6475');
    doc.text(`Student ID: ${student.student_id}`, 55, infoY + 18);
    doc.text(`Class: ${student.class_name || '—'} · Level: ${student.level_name || '—'}`, 55, infoY + 30);
    if (pos) doc.text(`Position: ${pos.position}${['st','nd','rd'][pos.position-1]||'th'} of ${pos.total_students} students`, 55, infoY + 42);
    doc.text(`Average Score: ${avg}%`, 300, infoY + 18);
    doc.fillColor('#000000');
    doc.y += 75;

    // Results table header
    doc.rect(40, doc.y, doc.page.width - 80, 22).fill('#1E3A5F');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(9);
    doc.text('Subject', 50, doc.y - 17);
    doc.text('Score', 350, doc.y - 17, { width: 60, align: 'center' });
    doc.text('Grade', 420, doc.y - 17, { width: 60, align: 'center' });
    doc.text('Remark', 490, doc.y - 17);
    doc.y += 5;

    const gradeRemarks = { A:'Excellent', B:'Very Good', C:'Good', D:'Satisfactory', E:'Average', F:'Fail' };
    results.forEach((r, i) => {
      const bg = i % 2 === 0 ? '#FFFFFF' : '#F4F6F9';
      doc.rect(40, doc.y, doc.page.width - 80, 18).fill(bg);
      const rowY = doc.y + 4;
      doc.fillColor('#1A2332').font('Helvetica').fontSize(9);
      doc.text(r.subject_name || '—', 50, rowY, { width: 280 });
      const scoreColor = Number(r.score) >= 50 ? '#27AE60' : '#E74C3C';
      doc.fillColor(scoreColor).font('Helvetica-Bold').text(String(r.score), 350, rowY, { width: 60, align: 'center' });
      doc.fillColor('#1E3A5F').text(r.grade, 420, rowY, { width: 60, align: 'center' });
      doc.fillColor('#5A6475').font('Helvetica').text(gradeRemarks[r.grade] || '—', 490, rowY);
      doc.y += 18;
    });

    // Summary bar
    doc.y += 10;
    doc.rect(40, doc.y, doc.page.width - 80, 30).fill('#1E3A5F');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(10);
    doc.text(`Average: ${avg}% · Subjects: ${results.length} · Pass: ${results.filter(r=>r.grade!=='F').length} · Fail: ${results.filter(r=>r.grade==='F').length}`, 50, doc.y - 22);
    doc.y += 15;

    // Remarks
    doc.y += 15;
    doc.rect(40, doc.y, doc.page.width - 80, 60).fillAndStroke('#FFFBEA', '#F39C12');
    doc.fillColor('#876200').font('Helvetica-Bold').fontSize(9).text("CLASS TEACHER'S REMARKS:", 50, doc.y + 8);
    doc.font('Helvetica').fillColor('#1A2332').fontSize(10).text(remark?.teacher_remark || 'No remarks entered.', 50, doc.y + 22, { width: doc.page.width - 100 });
    doc.y += 75;

    if (remark?.principal_remark) {
      doc.rect(40, doc.y, doc.page.width - 80, 40).fillAndStroke('#F4F6F9', '#DDE2E8');
      doc.fillColor('#1E3A5F').font('Helvetica-Bold').fontSize(9).text("PRINCIPAL'S REMARKS:", 50, doc.y + 8);
      doc.font('Helvetica').fillColor('#1A2332').fontSize(10).text(remark.principal_remark, 50, doc.y + 20);
      doc.y += 50;
    }

    // Signature section
    doc.y += 20;
    const sigY = doc.y;
    doc.moveTo(50, sigY + 30).lineTo(180, sigY + 30).stroke('#1A2332');
    doc.moveTo(240, sigY + 30).lineTo(370, sigY + 30).stroke('#1A2332');
    doc.moveTo(430, sigY + 30).lineTo(560, sigY + 30).stroke('#1A2332');
    doc.fillColor('#5A6475').font('Helvetica').fontSize(9);
    doc.text('Class Teacher', 50, sigY + 35);
    doc.text('Parent/Guardian', 240, sigY + 35);
    doc.text('Principal', 430, sigY + 35);

    // Footer
    doc.fontSize(8).fillColor('#9AA3AE').text(`Generated: ${new Date().toLocaleDateString('en-GB')} · SchoolERP Academy`, 40, doc.page.height - 30, { align: 'center', width: doc.page.width - 80 });

    doc.end();
    await logAction(req, 'RECEIPT_GENERATED', 'pdf', studentId, `Report card: ${student.first_name} ${student.last_name}`, null, { type: 'report_card', examId });
  } catch(e) { if (!res.headersSent) res.status(500).json({ error: e.message }); }
});

// GET /api/pdf/invoice/:studentId
router.get('/invoice/:studentId', allowRoles(['admin','finance']), async (req, res) => {
  const { studentId } = req.params;
  const { term = 'Third Term', year = '2025-2026' } = req.query;
  try {
    const [students] = await db.promise().query(
      'SELECT s.*, c.name as class_name, l.name as level_name FROM students s LEFT JOIN classes c ON s.class_id=c.id LEFT JOIN levels l ON c.level_id=l.id WHERE s.id=?', [studentId]);
    if (!students.length) return res.status(404).json({ error: 'Student not found' });
    const student = students[0];

    const [fees] = await db.promise().query('SELECT * FROM fee_structure WHERE class_id=? AND term=?', [student.class_id, term]);
    const fs = fees[0] || { tuition_fee: 800, other_fees: 150, total_fee: 950 };
    const [payments] = await db.promise().query('SELECT SUM(amount) as total FROM payments WHERE student_id=? AND term=?', [studentId, term]);
    const paid = Number(payments[0]?.total || 0);
    const balance = Number(fs.total_fee) - paid;

    const invNo = `INV-${year.replace('-','')}-${String(studentId).padStart(4,'0')}`;
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    setHeaders(res, `invoice_${student.student_id}_${term.replace(/\s+/g,'_')}.pdf`);
    doc.pipe(res);

    drawHeader(doc, `INVOICE ${invNo}`, new Date().toLocaleDateString('en-GB', {day:'2-digit',month:'long',year:'numeric'}));

    // Bill to / From
    doc.rect(40, doc.y, (doc.page.width-100)/2, 80).fillAndStroke('#F4F6F9','#DDE2E8');
    doc.rect(doc.page.width/2 + 10, doc.y, (doc.page.width-100)/2, 80).fillAndStroke('#F4F6F9','#DDE2E8');
    const billY = doc.y + 10;
    doc.fillColor('#5A6475').font('Helvetica-Bold').fontSize(9).text('BILL TO:', 55, billY);
    doc.fillColor('#1A2332').font('Helvetica').fontSize(11).text(`${student.guardian_name || student.first_name + ' ' + student.last_name}`, 55, billY + 14);
    doc.fontSize(9).fillColor('#5A6475').text(`Student: ${student.first_name} ${student.last_name}`, 55, billY + 30);
    doc.text(`ID: ${student.student_id} · Class: ${student.class_name}`, 55, billY + 44);
    const schoolX = doc.page.width/2 + 20;
    doc.font('Helvetica-Bold').fontSize(9).text('FROM:', schoolX, billY);
    doc.fillColor('#1A2332').font('Helvetica').fontSize(11).text('SchoolERP Academy', schoolX, billY + 14);
    doc.fontSize(9).fillColor('#5A6475').text('123 Education Lane', schoolX, billY + 30);
    doc.text('Accra, Ghana', schoolX, billY + 44);
    doc.y += 95;

    // Items table
    doc.rect(40, doc.y, doc.page.width-80, 22).fill('#1E3A5F');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(9);
    doc.text('Description', 50, doc.y - 17);
    doc.text('Term', 370, doc.y - 17);
    doc.text('Amount (GHS)', 460, doc.y - 17, { width: 90, align: 'right' });
    doc.y += 5;

    const items = [
      { desc: 'Tuition Fee', amount: fs.tuition_fee },
      { desc: 'Other Fees (Books, Activities, Levies)', amount: fs.other_fees },
    ];
    items.forEach((item, i) => {
      doc.rect(40, doc.y, doc.page.width-80, 22).fill(i%2===0?'#FFFFFF':'#F4F6F9');
      doc.fillColor('#1A2332').font('Helvetica').fontSize(10);
      doc.text(item.desc, 50, doc.y + 5, { width: 300 });
      doc.text(term, 370, doc.y + 5);
      doc.text(`GHS ${Number(item.amount).toLocaleString()}`, 460, doc.y + 5, { width: 90, align: 'right' });
      doc.y += 22;
    });

    doc.y += 10;
    // Totals
    [
      { label: 'Subtotal', val: `GHS ${Number(fs.total_fee).toLocaleString()}`, bold: false },
      { label: 'Amount Paid', val: `GHS ${paid.toLocaleString()}`, bold: false, color: '#27AE60' },
      { label: 'BALANCE DUE', val: `GHS ${balance.toLocaleString()}`, bold: true, color: balance > 0 ? '#E74C3C' : '#27AE60' },
    ].forEach(row => {
      doc.rect(doc.page.width - 250, doc.y, 210, 22).fillAndStroke(row.bold ? '#1E3A5F' : '#F4F6F9', '#DDE2E8');
      doc.fillColor(row.bold ? '#FFFFFF' : (row.color || '#1A2332'));
      doc.font(row.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(row.bold ? 11 : 10);
      doc.text(row.label, doc.page.width - 245, doc.y + 5, { width: 100 });
      doc.text(row.val, doc.page.width - 145, doc.y + 5, { width: 100, align: 'right' });
      doc.y += 22;
    });

    doc.y += 30;
    doc.fillColor('#9AA3AE').font('Helvetica').fontSize(8).text(`Generated: ${new Date().toLocaleDateString('en-GB')} · Invoice ${invNo} · This is a computer-generated invoice.`, 40, doc.y, { align: 'center', width: doc.page.width-80 });
    doc.end();
    await logAction(req, 'RECEIPT_GENERATED', 'pdf', studentId, `Invoice: ${student.first_name} ${student.last_name}`, null, { type: 'invoice', term });
  } catch(e) { if (!res.headersSent) res.status(500).json({ error: e.message }); }
});

// GET /api/pdf/receipt/:paymentId
router.get('/receipt/:paymentId', allowRoles(['admin','finance']), async (req, res) => {
  try {
    const [payments] = await db.promise().query(
      'SELECT p.*, s.first_name, s.last_name, s.student_id, c.name as class_name FROM payments p JOIN students s ON p.student_id=s.id LEFT JOIN classes c ON s.class_id=c.id WHERE p.id=?',
      [req.params.paymentId]);
    if (!payments.length) return res.status(404).json({ error: 'Payment not found' });
    const p = payments[0];
    const doc = new PDFDocument({ margin: 40, size: 'A5' });
    setHeaders(res, `receipt_${p.receipt_number}.pdf`);
    doc.pipe(res);

    drawHeader(doc, `RECEIPT ${p.receipt_number}`, new Date(p.payment_date || p.created_at).toLocaleDateString('en-GB'));
    doc.y += 10;
    doc.rect(40, doc.y, doc.page.width-80, 60).fillAndStroke('#F4F6F9','#DDE2E8');
    doc.fillColor('#1A2332').font('Helvetica-Bold').fontSize(13).text(`${p.first_name} ${p.last_name}`, 55, doc.y+10);
    doc.font('Helvetica').fontSize(10).fillColor('#5A6475').text(`${p.student_id} · ${p.class_name||'—'}`, 55, doc.y+28);
    doc.text(`${p.term} · ${p.academic_year}`, 55, doc.y+42);
    doc.y += 70;

    doc.rect(40, doc.y, doc.page.width-80, 50).fill('#1E3A5F');
    doc.fillColor('#AAD4F5').font('Helvetica-Bold').fontSize(11).text('AMOUNT RECEIVED', 55, doc.y+8);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(22).text(`GHS ${Number(p.amount).toLocaleString()}`, 55, doc.y+24);
    doc.y += 60;
    doc.fillColor('#5A6475').font('Helvetica').fontSize(10).text(`Payment Method: ${p.payment_method||'Cash'}`, 55, doc.y+10);
    doc.fillColor('#27AE60').font('Helvetica-Bold').fontSize(12).text('✓ PAID', doc.page.width-120, doc.y-10);
    doc.y += 30;
    doc.fillColor('#9AA3AE').fontSize(8).text('Thank you for your payment. Please retain this receipt.', 40, doc.y, { align:'center', width:doc.page.width-80 });
    doc.end();
  } catch(e) { if (!res.headersSent) res.status(500).json({ error: e.message }); }
});

// GET /api/pdf/class-results/:classId/:examId
router.get('/class-results/:classId/:examId', allowRoles(['admin','teacher']), async (req, res) => {
  const { classId, examId } = req.params;
  try {
    const [cls] = await db.promise().query('SELECT c.*, l.name as level_name FROM classes c LEFT JOIN levels l ON c.level_id=l.id WHERE c.id=?', [classId]);
    const [exam] = await db.promise().query('SELECT * FROM exams WHERE id=?', [examId]);
    const [results] = await db.promise().query(
      'SELECT r.*, s.first_name, s.last_name, s.student_id, sub.name as subject_name FROM results r JOIN students s ON r.student_id=s.id JOIN subjects sub ON r.subject_id=sub.id WHERE r.exam_id=? AND s.class_id=? ORDER BY s.last_name',
      [examId, classId]);

    const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });
    setHeaders(res, `class_results_${cls[0]?.name||classId}_${exam[0]?.name||examId}.pdf`.replace(/\s+/g,'_'));
    doc.pipe(res);
    drawHeader(doc, `${cls[0]?.name||'Class'} — ${exam[0]?.name||'Exam'} Results`, `${exam[0]?.term||''} · ${exam[0]?.academic_year||''}`);

    const subjects = [...new Set(results.map(r => r.subject_name))].sort();
    const students = [...new Set(results.map(r => r.student_id))];

    doc.rect(40, doc.y, doc.page.width-80, 22).fill('#1E3A5F');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8);
    doc.text('Student', 50, doc.y-16);
    subjects.forEach((s,i) => doc.text(s.slice(0,8), 200 + i*60, doc.y-16, {width:55,align:'center'}));
    doc.text('Avg', doc.page.width-90, doc.y-16, {width:40,align:'right'});
    doc.y += 5;

    students.forEach((sid, si) => {
      const sResults = results.filter(r => r.student_id === sid);
      const name = sResults[0] ? `${sResults[0].first_name} ${sResults[0].last_name}` : sid;
      const avg = sResults.length ? (sResults.reduce((a,r)=>a+Number(r.score),0)/sResults.length).toFixed(0) : '—';
      doc.rect(40, doc.y, doc.page.width-80, 18).fill(si%2===0?'#FFFFFF':'#F4F6F9');
      doc.fillColor('#1A2332').font('Helvetica').fontSize(8).text(name, 50, doc.y+4, {width:140});
      subjects.forEach((subj,i) => {
        const r = sResults.find(r=>r.subject_name===subj);
        const col = !r?'#9AA3AE':Number(r.score)>=50?'#27AE60':'#E74C3C';
        doc.fillColor(col).text(r?String(r.score):'—', 200+i*60, doc.y+4, {width:55,align:'center'});
      });
      doc.fillColor('#1E3A5F').font('Helvetica-Bold').text(avg+'%', doc.page.width-90, doc.y+4, {width:40,align:'right'});
      doc.y += 18;
    });
    doc.end();
  } catch(e) { if (!res.headersSent) res.status(500).json({ error: e.message }); }
});


// GET /api/pdf/preview/:type/:id — inline PDF preview (Section 11, RULE 7)
// Redirects to the actual PDF endpoint; the iframe in the preview modal loads it inline.
router.get('/preview/:type/:id', allowRoles(['admin','finance','teacher']), (req, res) => {
  const { type, id } = req.params;
  const examId = req.query.examId || '1';
  const map = {
    'report-card': `/api/pdf/report-card/${id}/${examId}`,
    'invoice':      `/api/pdf/invoice/${id}`,
    'receipt':      `/api/pdf/receipt/${id}`,
    'class-results':`/api/pdf/class-results/${id}/${examId}`,
  };
  const target = map[type];
  if (!target) return res.status(400).json({ error: `Unknown type: ${type}. Use: report-card, invoice, receipt, class-results` });
  res.redirect(302, target);
});


// GET /api/pdf/salary-slip/:paymentId — Salary slip PDF (§7.1b #9)
router.get('/salary-slip/:paymentId', allowRoles(['admin','finance']), async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT sp.*, s.full_name, s.staff_id, s.job_title, s.phone, s.bank_name, s.bank_account_number, sc.name as category FROM salary_payments sp JOIN staff s ON sp.staff_id=s.id LEFT JOIN staff_categories sc ON s.category_id=sc.id WHERE sp.id=?',
      [req.params.paymentId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Salary payment not found' });
    const sp = rows[0];

    // Get salary structure
    const [structs] = await db.promise().query('SELECT * FROM salary_structure WHERE staff_id=? ORDER BY effective_from DESC LIMIT 1', [sp.staff_id]);
    const ss = structs[0] || {};

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    setHeaders(res, `salary_slip_${sp.staff_id}_${sp.payment_month?.replace(/\s+/g,'-')}.pdf`);
    doc.pipe(res);

    drawHeader(doc, 'SALARY SLIP', sp.payment_month || new Date().toLocaleString('en-GB',{month:'long',year:'numeric'}));

    // Employee info
    doc.rect(40, doc.y, doc.page.width-80, 55).fillAndStroke('#F4F6F9', '#DDE2E8');
    const iy = doc.y + 10;
    doc.fillColor('#1A2332').font('Helvetica-Bold').fontSize(13).text(sp.full_name, 55, iy);
    doc.font('Helvetica').fontSize(10).fillColor('#5A6475');
    doc.text(`Staff ID: ${sp.staff_id}`, 55, iy+18);
    doc.text(`Designation: ${sp.job_title || '—'}`, 55, iy+30);
    doc.text(`Category: ${sp.category || '—'}`, 300, iy+18);
    doc.text(`Bank: ${sp.bank_name || '—'} · Acct: ${sp.bank_account_number || '—'}`, 300, iy+30);
    doc.y += 65;

    // Earnings & Deductions side by side
    const colW = (doc.page.width - 100) / 2;
    const startY = doc.y;

    // Earnings
    doc.rect(40, startY, colW, 20).fill('#27AE60');
    doc.fillColor('#fff').font('Helvetica-Bold').fontSize(9).text('EARNINGS', 50, startY+5, {width:colW-20,align:'center'});
    const earnings = [
      {label:'Basic Salary', value: Number(ss.basic_salary||sp.basic_salary||0)},
      {label:'Housing Allowance', value: Number(ss.housing_allowance||0)},
      {label:'Transport Allowance', value: Number(ss.transport_allowance||0)},
      {label:'Other Allowances', value: Number(ss.other_allowances||0)},
    ].filter(e=>e.value>0);
    let ey = startY+20;
    earnings.forEach((e,i)=>{
      doc.rect(40, ey, colW, 18).fill(i%2===0?'#FFFFFF':'#F4F6F9');
      doc.fillColor('#1A2332').font('Helvetica').fontSize(9).text(e.label, 50, ey+4, {width:colW-60});
      doc.text(`GHS ${e.value.toLocaleString()}`, 50, ey+4, {width:colW-20,align:'right'});
      ey+=18;
    });
    const totalEarnings = earnings.reduce((a,e)=>a+e.value,0);
    doc.rect(40, ey, colW, 20).fill('#1E3A5F');
    doc.fillColor('#fff').font('Helvetica-Bold').fontSize(9).text('GROSS EARNINGS', 50, ey+5, {width:colW-20});
    doc.text(`GHS ${totalEarnings.toLocaleString()}`, 50, ey+5, {width:colW-20,align:'right'});
    ey+=20;

    // Deductions
    doc.rect(50+colW, startY, colW, 20).fill('#E74C3C');
    doc.fillColor('#fff').font('Helvetica-Bold').fontSize(9).text('DEDUCTIONS', 60+colW, startY+5, {width:colW-20,align:'center'});
    const deductions = [
      {label:'Income Tax', value: Number(ss.income_tax||0)},
      {label:'Social Security (SSNIT)', value: Number(ss.social_security||0)},
      {label:'Other Deductions', value: Number(ss.other_deductions||0)},
    ].filter(d=>d.value>0);
    let dy = startY+20;
    deductions.forEach((d,i)=>{
      doc.rect(50+colW, dy, colW, 18).fill(i%2===0?'#FFFFFF':'#F4F6F9');
      doc.fillColor('#1A2332').font('Helvetica').fontSize(9).text(d.label, 60+colW, dy+4, {width:colW-60});
      doc.text(`GHS ${d.value.toLocaleString()}`, 60+colW, dy+4, {width:colW-20,align:'right'});
      dy+=18;
    });
    const totalDeductions = deductions.reduce((a,d)=>a+d.value,0);
    doc.rect(50+colW, dy, colW, 20).fill('#1E3A5F');
    doc.fillColor('#fff').font('Helvetica-Bold').fontSize(9).text('TOTAL DEDUCTIONS', 60+colW, dy+5, {width:colW-20});
    doc.text(`GHS ${totalDeductions.toLocaleString()}`, 60+colW, dy+5, {width:colW-20,align:'right'});

    doc.y = Math.max(ey, dy) + 15;

    // Net pay highlight
    const net = Number(sp.net_amount_paid || ss.net_salary || (totalEarnings - totalDeductions));
    doc.rect(40, doc.y, doc.page.width-80, 35).fill('#1E3A5F');
    doc.fillColor('#fff').font('Helvetica-Bold').fontSize(16).text('NET PAY', 55, doc.y-28);
    doc.fillColor('#E8A83C').font('Helvetica-Bold').fontSize(20).text(`GHS ${net.toLocaleString()}`, 55, doc.y-32, {align:'right',width:doc.page.width-110});
    doc.y += 20;

    doc.font('Helvetica').fontSize(9).fillColor('#5A6475');
    doc.text(`Payment Method: ${sp.payment_method||'Bank Transfer'} · Reference: ${sp.reference||'—'}`, 40, doc.y+5);
    doc.text(`Payment Date: ${sp.payment_date ? new Date(sp.payment_date).toLocaleDateString('en-GB',{dateStyle:'long'}) : '—'}`, 40, doc.y+18);
    doc.y += 40;

    // Signatures
    [['Employee Signature','_____________',''],['Authorised By','_____________',''],['Finance Officer','_____________','']].forEach(([l,line,date],i)=>{
      const sx = 40 + i * ((doc.page.width-80)/3);
      doc.moveTo(sx+5, doc.y+25).lineTo(sx+115, doc.y+25).stroke('#1A2332');
      doc.fillColor('#5A6475').font('Helvetica').fontSize(9).text(l, sx+5, doc.y+30);
    });

    doc.fontSize(8).fillColor('#9AA3AE').text('This is a computer-generated salary slip.', 40, doc.page.height-30, {align:'center',width:doc.page.width-80});
    doc.end();
  } catch(e) { if(!res.headersSent) res.status(500).json({ error: e.message }); }
});

module.exports = router;
