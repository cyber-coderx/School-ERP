const { body, param, query, validationResult } = require('express-validator');

// Middleware to handle validation errors
const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ 
            error: 'Validation error',
            details: errors.array().map(err => ({ field: err.param, message: err.msg }))
        });
    }
    next();
};

// Common validators
const validators = {
    // Email validation
    email: body('email')
        .optional()
        .isEmail()
        .withMessage('Invalid email format')
        .normalizeEmail(),

    // Password validation
    password: body('password')
        .notEmpty()
        .withMessage('Password is required')
        .isLength({ min: 6 })
        .withMessage('Password must be at least 6 characters'),

    // Username validation
    username: body('username')
        .notEmpty()
        .withMessage('Username is required')
        .isLength({ min: 3 })
        .withMessage('Username must be at least 3 characters'),

    // Name validation
    firstName: body('first_name')
        .optional()
        .isLength({ min: 2 })
        .withMessage('First name must be at least 2 characters'),

    lastName: body('last_name')
        .optional()
        .isLength({ min: 2 })
        .withMessage('Last name must be at least 2 characters'),

    // Phone validation
    phone: body('phone')
        .optional()
        .isMobilePhone()
        .withMessage('Invalid phone number'),

    // Amount validation
    amount: body('amount')
        .notEmpty()
        .withMessage('Amount is required')
        .isFloat({ min: 0.01, max: 999999999 })
        .withMessage('Amount must be a valid positive number'),

    // ID validation
    studentId: param('id')
        .isInt()
        .withMessage('Student ID must be a valid number'),

    teacherId: param('id')
        .isInt()
        .withMessage('Teacher ID must be a valid number'),

    classId: param('id')
        .isInt()
        .withMessage('Class ID must be a valid number'),

    // Date validation
    date: body('date')
        .optional()
        .isISO8601()
        .withMessage('Invalid date format'),

    // Gender validation
    gender: body('gender')
        .optional()
        .isIn(['male', 'female', 'other'])
        .withMessage('Gender must be male, female, or other'),

    // Role validation
    role: body('role')
        .optional()
        .isIn(['admin', 'teacher', 'finance', 'student', 'accountant'])
        .withMessage('Invalid role'),

    // Status validation
    status: body('status')
        .optional()
        .isIn(['active', 'inactive', 'graduated', 'transferred'])
        .withMessage('Invalid status')
};

module.exports = {
    handleValidationErrors,
    validators,
    // Export express-validator functions for custom validations
    body,
    param,
    query,
    validationResult
};
