/**
 * Invoices Routes (fee invoices + admission invoices)
 * GET    /api/invoices                          — all (filterable)
 * GET    /api/invoices/:invoiceNumber           — single
 * GET    /api/invoices/student/:studentId       — student invoices
 * POST   /api/invoices/fee                      — standard fee invoice
 * POST   /api/invoices/admission                — admission items invoice
 * PATCH  /api/invoices/:id/void                 — void with reason
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { allowRoles } = require('../middleware/roles');
const { logAction } = require('../middleware/audit');

function genInvoiceNumber(existing) {
  const year = new Date().getFullYear();
  const nums = existing.map(i => parseInt((i.invoice_number||'').split('-').pop())||0);
  const next = (nums.length ? Math.max(...nums) : 0) + 1;
  return `INV-${year}-${String(next).padStart(5,'0')}`;
}

router.get('/', allowRoles(['admin','finance']), async (req, res) => {
  try {
    let [rows] = await db.promise().query(
      'SELECT i.*, s.first_name, s.last_name, s.student_id FROM invoices i LEFT JOIN students s ON i.student_id=s.id ORDER BY i.created_at DESC'
    );
    const { term, academic_year, type } = req.query;
    if (term) rows = rows.filter(i => i.term === term);
    if (academic_year) rows = rows.filter(i => i.academic_year === academic_year);
    if (type) rows = rows.filter(i => i.invoice_type === type);
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.get('/student/:studentId', allowRoles(['admin','finance']), async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM invoices WHERE student_id = ? ORDER BY created_at DESC', [req.params.studentId]);
    res.json(rows);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.get('/:invoiceNumber', allowRoles(['admin','finance']), async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT i.*, s.first_name, s.last_name, s.student_id, c.name as class_name FROM invoices i LEFT JOIN students s ON i.student_id=s.id LEFT JOIN classes c ON s.class_id=c.id WHERE i.invoice_number=?',
      [req.params.invoiceNumber]
    );
    if (!rows.length) return res.status(404).json({ error: 'Invoice not found' });
    res.json(rows[0]);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/fee', allowRoles(['admin','finance']), async (req, res) => {
  const { student_id, term, academic_year, items, notes } = req.body;
  if (!student_id || !term || !academic_year || !items?.length) return res.status(400).json({ error: 'student_id, term, academic_year, items required' });
  try {
    const [existing] = await db.promise().query('SELECT invoice_number FROM invoices');
    const invoice_number = genInvoiceNumber(existing);
    const total_amount = items.reduce((a,i) => a + Number(i.amount), 0);
    const [r] = await db.promise().query(
      'INSERT INTO invoices (invoice_number, student_id, invoice_type, items, total_amount, term, academic_year, notes, created_by, status) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [invoice_number, student_id, 'fee', JSON.stringify(items), total_amount, term, academic_year, notes||null, req.user.id, 'active']
    );
    await logAction(req, 'CREATE', 'invoices', r.insertId, invoice_number, null, { student_id, total_amount });
    res.status(201).json({ id: r.insertId, invoice_number, total_amount, message: 'Fee invoice generated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/admission', allowRoles(['admin','finance']), async (req, res) => {
  const { student_id, items, notes } = req.body;
  if (!student_id || !items?.length) return res.status(400).json({ error: 'student_id and items required' });
  try {
    const [existing] = await db.promise().query('SELECT invoice_number FROM invoices');
    const invoice_number = genInvoiceNumber(existing);
    const total_amount = items.reduce((a,i) => a + Number(i.amount), 0);
    const [r] = await db.promise().query(
      'INSERT INTO invoices (invoice_number, student_id, invoice_type, items, total_amount, notes, created_by, status) VALUES (?,?,?,?,?,?,?,?)',
      [invoice_number, student_id, 'admission', JSON.stringify(items), total_amount, notes||null, req.user.id, 'active']
    );
    res.status(201).json({ id: r.insertId, invoice_number, total_amount, message: 'Admission invoice generated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.patch('/:id/void', allowRoles(['admin']), async (req, res) => {
  const { reason } = req.body;
  if (!reason) return res.status(400).json({ error: 'Void reason required' });
  try {
    await db.promise().query("UPDATE invoices SET status='voided', void_reason=?, voided_at=? WHERE id=?", [reason, new Date().toISOString(), req.params.id]);
    await logAction(req, 'VOID', 'invoices', req.params.id, `Voided: ${reason}`, null, { reason });
    res.json({ message: 'Invoice voided' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
