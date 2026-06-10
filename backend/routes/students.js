const { logAction } = require('../middleware/audit');
const express = require('express');
const db = require('../config/db');
const roles = require('../middleware/roles');

const router = express.Router();

// Validate email format
function isValidEmail(email) {
    if (!email) return true;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

// Validate phone format (basic)
function isValidPhone(phone) {
    if (!phone) return true;
    return /^\d{10,}$/.test(phone.replace(/\D/g, ''));
}

// Get all students
router.get('/', async (req, res) => {
    try {
        const [students] = await db.promise().query(`
            SELECT s.*, c.name as class_name, l.name as level_name
            FROM students s
            LEFT JOIN classes c ON s.class_id = c.id
            LEFT JOIN levels l ON c.level_id = l.id
            ORDER BY s.created_at DESC
        `);
        res.json(students);
    } catch (error) {
        console.error('Get students error:', error.message);
        res.status(500).json({ error: 'Failed to retrieve students' });
    }
});

// Get student by ID
// Student/parent portal login — validates student_id + guardian_phone
router.post('/portal/login', async (req, res) => {
    const { student_id, guardian_phone } = req.body;
    if (!student_id || !guardian_phone) {
        return res.status(400).json({ error: 'Student ID and guardian phone are required' });
    }
    try {
        const [rows] = await db.promise().query(
            `SELECT s.*, c.name as class_name, l.name as level_name
             FROM students s
             LEFT JOIN classes c ON s.class_id = c.id
             LEFT JOIN levels l ON c.level_id = l.id
             WHERE s.student_id = ? AND (s.guardian_phone = ? OR s.phone = ? OR s.father_phone = ? OR s.mother_phone = ?)`,
            [student_id, guardian_phone, guardian_phone, guardian_phone, guardian_phone]
        );
        if (!rows.length) {
            return res.status(401).json({ error: 'Invalid student ID or phone number' });
        }
        const student = rows[0];
        // Return student data (no JWT needed for simple portal)
        res.json({
            success: true,
            student: {
                id: student.id,
                student_id: student.student_id,
                first_name: student.first_name,
                last_name: student.last_name,
                class_name: student.class_name,
                level_name: student.level_name,
                gender: student.gender,
                status: student.status,
            }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});


router.get('/:id', async (req, res) => {
    try {
        if (!Number.isInteger(parseInt(req.params.id))) {
            return res.status(400).json({ error: 'Invalid student ID' });
        }

        const [students] = await db.promise().query(`
            SELECT s.*, c.name as class_name, l.name as level_name
            FROM students s
            LEFT JOIN classes c ON s.class_id = c.id
            LEFT JOIN levels l ON c.level_id = l.id
            WHERE s.id = ?
        `, [req.params.id]);

        if (students.length === 0) {
            return res.status(404).json({ error: 'Student not found' });
        }

        res.json(students[0]);
    } catch (error) {
        console.error('Get student error:', error.message);
        res.status(500).json({ error: 'Failed to retrieve student' });
    }
});

// Create student (admin only)
router.post('/', roles.adminOnly, async (req, res) => {
    try {
        const {
            // Personal info
            first_name, last_name, other_names, date_of_birth, gender, address, phone, email, class_id,
            nationality, place_of_birth, home_town, religion, language_spoken, disability_notes,
            admission_date, enrollment_date, status,
            // Father's info
            father_name, father_phone, father_email, father_occupation, father_address,
            // Mother's info
            mother_name, mother_phone, mother_email, mother_occupation, mother_address,
            // Guardian info
            guardian_name, guardian_phone, guardian_email, guardian_relationship, guardian_address,
            // Emergency contact (accept both naming conventions)
            emergency_contact_name, emergency_contact, emergency_contact_relationship, 
            emergency_contact_address, emergency_phone,
            // Health info
            blood_group, allergies, chronic_conditions, medications, 
            health_insurance_provider, health_insurance_number, medical_info,
            // Previous school
            previous_school_name, previous_class, reason_for_leaving,
            // Photo
            photo_url
        } = req.body;

        // Validate required student info
        if (!first_name || !last_name) {
            return res.status(400).json({ error: 'First name and last name are required' });
        }

        // Validate names
        if (first_name.length < 2 || last_name.length < 2) {
            return res.status(400).json({ error: 'Names must be at least 2 characters' });
        }

        // Validate email format
        if (email && !isValidEmail(email)) {
            return res.status(400).json({ error: 'Invalid email format' });
        }

        // Validate phone format
        if (phone && !isValidPhone(phone)) {
            return res.status(400).json({ error: 'Invalid student phone format' });
        }

        // Validate gender
        if (gender && !['male', 'female', 'other'].includes(gender)) {
            return res.status(400).json({ error: 'Invalid gender value' });
        }

        // Validate father's info
        if (father_phone && !isValidPhone(father_phone)) {
            return res.status(400).json({ error: 'Invalid father phone format' });
        }
        if (father_email && !isValidEmail(father_email)) {
            return res.status(400).json({ error: 'Invalid father email format' });
        }

        // Validate mother's info
        if (mother_phone && !isValidPhone(mother_phone)) {
            return res.status(400).json({ error: 'Invalid mother phone format' });
        }
        if (mother_email && !isValidEmail(mother_email)) {
            return res.status(400).json({ error: 'Invalid mother email format' });
        }

        // Validate emergency contact phone
        if (emergency_phone && !isValidPhone(emergency_phone)) {
            return res.status(400).json({ error: 'Invalid emergency contact phone format' });
        }

        // Validate blood group
        if (blood_group && !['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].includes(blood_group)) {
            return res.status(400).json({ error: 'Invalid blood group' });
        }

        // Check for duplicate email
        if (email) {
            const [existing] = await db.promise().query(
                'SELECT id FROM students WHERE email = ? AND id != ?',
                [email, 0]
            );
            if (existing.length > 0) {
                return res.status(409).json({ error: 'Email already in use' });
            }
        }

        // Generate student ID
        const [count] = await db.promise().query('SELECT COUNT(*) as count FROM students');
        const studentId = `STU${String(count[0].count + 1).padStart(4, '0')}`;

        const emergencyContactVal = emergency_contact || emergency_contact_name || null;
        const [result] = await db.promise().query(`
            INSERT INTO students (
                student_id, first_name, last_name, other_names, date_of_birth, gender, address,
                phone, email, class_id, status,
                nationality, place_of_birth, home_town, religion, language_spoken, disability_notes,
                admission_date, enrollment_date,
                father_name, father_phone, father_email, father_occupation, father_address,
                mother_name, mother_phone, mother_email, mother_occupation, mother_address,
                guardian_name, guardian_phone, guardian_email, guardian_relationship, guardian_address,
                emergency_contact, emergency_phone,
                blood_group, allergies, chronic_conditions, medications, 
                health_insurance_provider, health_insurance_number, medical_info,
                previous_school_name, previous_class, reason_for_leaving, photo_url
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
        `, [
            studentId, first_name, last_name, other_names||null, date_of_birth||null, gender||'male', address||null,
            phone||null, email||null, class_id||null, status||'active',
            nationality||null, place_of_birth||null, home_town||null, religion||null, language_spoken||null, disability_notes||null,
            admission_date||null, enrollment_date||null,
            father_name||null, father_phone||null, father_email||null, father_occupation||null, father_address||null,
            mother_name||null, mother_phone||null, mother_email||null, mother_occupation||null, mother_address||null,
            guardian_name||null, guardian_phone||null, guardian_email||null, guardian_relationship||'parent', guardian_address||null,
            emergencyContactVal, emergency_phone||null,
            blood_group||null, allergies||null, chronic_conditions||null, medications||null,
            health_insurance_provider||null, health_insurance_number||null, medical_info||null,
            previous_school_name||null, previous_class||null, reason_for_leaving||null, photo_url||null
        ]);

        res.status(201).json({
            id: result.insertId,
            student_id: studentId,
            message: 'Student admitted successfully with all parent and health information'
        });
    } catch (error) {
        console.error('Create student error:', error.message);
        res.status(500).json({ error: 'Failed to create student' });
    }
});

// Update student (admin only)
router.put('/:id', roles.adminOnly, async (req, res) => {
    try {
        if (!Number.isInteger(parseInt(req.params.id))) {
            return res.status(400).json({ error: 'Invalid student ID' });
        }

        const {
            // Student info
            first_name, last_name, date_of_birth, gender, address, phone, email, class_id, status,
            // Father's info
            father_name, father_phone, father_email, father_occupation, father_address,
            // Mother's info
            mother_name, mother_phone, mother_email, mother_occupation, mother_address,
            // Guardian info
            guardian_name, guardian_phone, guardian_email, guardian_relationship,
            // Emergency contact
            emergency_contact_name, emergency_contact_relationship, emergency_contact_address, emergency_phone,
            // Health info
            blood_group, allergies, chronic_conditions, medications, 
            health_insurance_provider, health_insurance_number, medical_info
        } = req.body;

        // Validate names if provided
        if (first_name !== undefined && first_name.length < 2) {
            return res.status(400).json({ error: 'First name must be at least 2 characters' });
        }
        if (last_name !== undefined && last_name.length < 2) {
            return res.status(400).json({ error: 'Last name must be at least 2 characters' });
        }

        // Validate email format
        if (email && !isValidEmail(email)) {
            return res.status(400).json({ error: 'Invalid email format' });
        }

        // Validate phone format
        if (phone && !isValidPhone(phone)) {
            return res.status(400).json({ error: 'Invalid student phone format' });
        }

        // Validate father's info
        if (father_phone && !isValidPhone(father_phone)) {
            return res.status(400).json({ error: 'Invalid father phone format' });
        }
        if (father_email && !isValidEmail(father_email)) {
            return res.status(400).json({ error: 'Invalid father email format' });
        }

        // Validate mother's info
        if (mother_phone && !isValidPhone(mother_phone)) {
            return res.status(400).json({ error: 'Invalid mother phone format' });
        }
        if (mother_email && !isValidEmail(mother_email)) {
            return res.status(400).json({ error: 'Invalid mother email format' });
        }

        // Validate emergency contact phone
        if (emergency_phone && !isValidPhone(emergency_phone)) {
            return res.status(400).json({ error: 'Invalid emergency contact phone format' });
        }

        // Validate blood group
        if (blood_group && !['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].includes(blood_group)) {
            return res.status(400).json({ error: 'Invalid blood group' });
        }

        // Validate status
        if (status && !['active', 'inactive', 'graduated', 'transferred'].includes(status)) {
            return res.status(400).json({ error: 'Invalid status value' });
        }

        const updateFields = [];
        const updateValues = [];

        // Add student info fields
        if (first_name !== undefined) { updateFields.push('first_name = ?'); updateValues.push(first_name); }
        if (last_name !== undefined) { updateFields.push('last_name = ?'); updateValues.push(last_name); }
        if (date_of_birth !== undefined) { updateFields.push('date_of_birth = ?'); updateValues.push(date_of_birth); }
        if (gender !== undefined) { updateFields.push('gender = ?'); updateValues.push(gender); }
        if (address !== undefined) { updateFields.push('address = ?'); updateValues.push(address); }
        if (phone !== undefined) { updateFields.push('phone = ?'); updateValues.push(phone); }
        if (email !== undefined) { updateFields.push('email = ?'); updateValues.push(email); }
        if (class_id !== undefined) { updateFields.push('class_id = ?'); updateValues.push(class_id); }
        if (status !== undefined) { updateFields.push('status = ?'); updateValues.push(status); }

        // Add father's info fields
        if (father_name !== undefined) { updateFields.push('father_name = ?'); updateValues.push(father_name); }
        if (father_phone !== undefined) { updateFields.push('father_phone = ?'); updateValues.push(father_phone); }
        if (father_email !== undefined) { updateFields.push('father_email = ?'); updateValues.push(father_email); }
        if (father_occupation !== undefined) { updateFields.push('father_occupation = ?'); updateValues.push(father_occupation); }
        if (father_address !== undefined) { updateFields.push('father_address = ?'); updateValues.push(father_address); }

        // Add mother's info fields
        if (mother_name !== undefined) { updateFields.push('mother_name = ?'); updateValues.push(mother_name); }
        if (mother_phone !== undefined) { updateFields.push('mother_phone = ?'); updateValues.push(mother_phone); }
        if (mother_email !== undefined) { updateFields.push('mother_email = ?'); updateValues.push(mother_email); }
        if (mother_occupation !== undefined) { updateFields.push('mother_occupation = ?'); updateValues.push(mother_occupation); }
        if (mother_address !== undefined) { updateFields.push('mother_address = ?'); updateValues.push(mother_address); }

        // Add guardian info fields
        if (guardian_name !== undefined) { updateFields.push('guardian_name = ?'); updateValues.push(guardian_name); }
        if (guardian_phone !== undefined) { updateFields.push('guardian_phone = ?'); updateValues.push(guardian_phone); }
        if (guardian_email !== undefined) { updateFields.push('guardian_email = ?'); updateValues.push(guardian_email); }
        if (guardian_relationship !== undefined) { updateFields.push('guardian_relationship = ?'); updateValues.push(guardian_relationship); }

        // Add emergency contact fields
        if (emergency_contact_name !== undefined) { updateFields.push('emergency_contact_name = ?'); updateValues.push(emergency_contact_name); }
        if (emergency_contact_relationship !== undefined) { updateFields.push('emergency_contact_relationship = ?'); updateValues.push(emergency_contact_relationship); }
        if (emergency_contact_address !== undefined) { updateFields.push('emergency_contact_address = ?'); updateValues.push(emergency_contact_address); }
        if (emergency_phone !== undefined) { updateFields.push('emergency_phone = ?'); updateValues.push(emergency_phone); }

        // Add health info fields
        if (blood_group !== undefined) { updateFields.push('blood_group = ?'); updateValues.push(blood_group); }
        if (allergies !== undefined) { updateFields.push('allergies = ?'); updateValues.push(allergies); }
        if (chronic_conditions !== undefined) { updateFields.push('chronic_conditions = ?'); updateValues.push(chronic_conditions); }
        // New fields from spec
        const newFields = ['other_names','nationality','place_of_birth','home_town','religion',
          'language_spoken','disability_notes','admission_date','enrollment_date',
          'guardian_address','previous_school_name','previous_class','reason_for_leaving'];
        newFields.forEach(f => { if (req.body[f] !== undefined) { updateFields.push(`${f} = ?`); updateValues.push(req.body[f]||null); }});
        // emergency_contact mapping
        const ec = req.body.emergency_contact || req.body.emergency_contact_name;
        if (ec !== undefined) { updateFields.push('emergency_contact = ?'); updateValues.push(ec||null); }
        if (medications !== undefined) { updateFields.push('medications = ?'); updateValues.push(medications); }
        if (health_insurance_provider !== undefined) { updateFields.push('health_insurance_provider = ?'); updateValues.push(health_insurance_provider); }
        if (health_insurance_number !== undefined) { updateFields.push('health_insurance_number = ?'); updateValues.push(health_insurance_number); }
        if (medical_info !== undefined) { updateFields.push('medical_info = ?'); updateValues.push(medical_info); }

        if (updateFields.length === 0) {
            return res.status(400).json({ error: 'No fields to update' });
        }

        updateValues.push(req.params.id);

        await db.promise().query(
            `UPDATE students SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );

        res.json({ message: 'Student updated successfully' });
    } catch (error) {
        console.error('Update student error:', error.message);
        res.status(500).json({ error: 'Failed to update student' });
    }
});

// Delete student (admin only)
router.delete('/:id', roles.adminOnly, async (req, res) => {
    try {
        if (!Number.isInteger(parseInt(req.params.id))) {
            return res.status(400).json({ error: 'Invalid student ID' });
        }

        // Fetch before deleting for audit
        const [preRows] = await db.promise().query('SELECT first_name, last_name, student_id FROM students WHERE id = ?', [req.params.id]);
        const [result] = await db.promise().query('DELETE FROM students WHERE id = ?', [req.params.id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Student not found' });
        }

        if (preRows.length) {
            const pre = preRows[0];
            await logAction(req, 'DELETE', 'students', req.params.id, pre.first_name + ' ' + pre.last_name, pre, null);
        }
        res.json({ message: 'Student deleted successfully' });
    } catch (error) {
        console.error('Delete student error:', error.message);
        res.status(500).json({ error: 'Failed to delete student' });
    }
});

// Promote student to next class (admin only)
router.post('/:id/promote', roles.adminOnly, async (req, res) => {
    try {
        if (!Number.isInteger(parseInt(req.params.id))) {
            return res.status(400).json({ error: 'Invalid student ID' });
        }

        const [students] = await db.promise().query(`
            SELECT s.*, c.name as current_class, l.name as level_name
            FROM students s
            JOIN classes c ON s.class_id = c.id
            JOIN levels l ON c.level_id = l.id
            WHERE s.id = ?
        `, [req.params.id]);

        if (students.length === 0) {
            return res.status(404).json({ error: 'Student not found' });
        }

        const student = students[0];
        const currentClass = student.current_class;

        // Determine next class
        let nextClass;
        if (currentClass === 'KG1') nextClass = 'KG2';
        else if (currentClass === 'KG2') nextClass = 'Basic1';
        else if (currentClass.startsWith('Basic') && currentClass !== 'Basic6') {
            const num = parseInt(currentClass.replace('Basic', ''));
            nextClass = `Basic${num + 1}`;
        } else if (currentClass === 'Basic6') nextClass = 'JHS1';
        else if (currentClass.startsWith('JHS') && currentClass !== 'JHS3') {
            const num = parseInt(currentClass.replace('JHS', ''));
            nextClass = `JHS${num + 1}`;
        } else {
            return res.status(400).json({ error: 'Student cannot be promoted further' });
        }

        const [classes] = await db.promise().query('SELECT id FROM classes WHERE name = ?', [nextClass]);

        if (classes.length === 0) {
            return res.status(404).json({ error: 'Next class not found' });
        }

        await db.promise().query('UPDATE students SET class_id = ? WHERE id = ?', [classes[0].id, req.params.id]);

        res.json({ message: `Student promoted to ${nextClass}` });
    } catch (error) {
        console.error('Promote student error:', error.message);
        res.status(500).json({ error: 'Failed to promote student' });
    }
});

// Get all students' fees data (for dashboard)
// Rewritten with simple queries + JS aggregation for portability (MySQL + in-memory DB)
router.get('/fees/list/all', async (req, res) => {
    try {
        const [students] = await db.promise().query(
            "SELECT s.id, s.first_name, s.last_name, s.student_id, s.class_id, c.name as class_name FROM students s LEFT JOIN classes c ON s.class_id = c.id WHERE s.status = 'active'"
        );
        const [feeStructures] = await db.promise().query('SELECT * FROM fee_structure');
        const [payments] = await db.promise().query("SELECT student_id, amount, status, created_at, payment_date FROM payments");

        const result = students.map(s => {
            const fs = feeStructures.find(f => Number(f.class_id) === Number(s.class_id)) || { total_fee: 0 };
            const totalFee = Number(fs.total_fee) || 0;
            const myPays = payments.filter(p => Number(p.student_id) === Number(s.id) && (p.status === 'completed' || !p.status));
            const paid = myPays.reduce((a, p) => a + Number(p.amount || 0), 0);
            const owed = Math.max(0, totalFee - paid);
            const pct = totalFee === 0 ? 100 : Math.round((paid / totalFee) * 100);
            let status;
            if (totalFee > 0 && owed <= 0) status = 'paid';
            else if (paid === 0) status = totalFee === 0 ? 'paid' : 'unpaid';
            else if (paid < totalFee / 2) status = 'overdue';
            else status = 'partial';
            const lastPay = myPays.map(p => p.payment_date || p.created_at).filter(Boolean).sort().pop() || null;
            return {
                id: s.id, first_name: s.first_name, last_name: s.last_name,
                student_id: s.student_id, class_name: s.class_name,
                total_fee: totalFee, amount_paid: paid, amount_owed: owed,
                pct_paid: pct, status, last_payment: lastPay
            };
        });
        res.json(result);
    } catch (error) {
        console.error('Get all fees error:', error.message);
        res.status(500).json({ error: 'Failed to retrieve fees data' });
    }
});

// Get student fees structure and payment status
router.get('/:studentId/fees', async (req, res) => {
    try {
        const { studentId } = req.params;
        
        // Get student info
        const [students] = await db.promise().query('SELECT * FROM students WHERE id = ?', [studentId]);
        if (students.length === 0) {
            return res.status(404).json({ error: 'Student not found' });
        }

        const student = students[0];

        // Get fee structure for student's class and current term
        const [feeStructure] = await db.promise().query(`
            SELECT * FROM fee_structure 
            WHERE class_id = ? 
            ORDER BY academic_year DESC, term DESC 
            LIMIT 1
        `, [student.class_id]);

        // Get total payments made
        const [payments] = await db.promise().query(`
            SELECT SUM(amount) as total_paid FROM payments 
            WHERE student_id = ? AND status = 'completed'
        `, [studentId]);

        // Get student balance
        const [balance] = await db.promise().query(`
            SELECT * FROM student_balance WHERE student_id = ?
        `, [studentId]);

        const response = {
            student: {
                id: student.id,
                name: `${student.first_name} ${student.last_name}`,
                student_id: student.student_id,
                class_id: student.class_id
            },
            fees: feeStructure.length > 0 ? feeStructure[0] : null,
            payment: {
                total_paid: payments[0]?.total_paid || 0,
                total_due: balance.length > 0 ? balance[0].total_due : 0,
                balance: balance.length > 0 ? balance[0].balance : 0
            }
        };

        res.json(response);
    } catch (error) {
        console.error('Get student fees error:', error.message);
        res.status(500).json({ error: 'Failed to get student fees' });
    }
});

module.exports = router;