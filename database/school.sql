-- School Management System Database Schema
-- Generated for complete school management system
-- Supports: KG → Primary (Basic 1-6) → Junior High School (JHS 1-3)

CREATE DATABASE IF NOT EXISTS school_management;
USE school_management;

-- Drop tables if they exist (for clean reinstall)
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS users, roles, levels, classes, students, teachers, staff, subjects,
                     class_subjects, teacher_subjects, attendance, attendance_records,
                     exams, results, grades, fee_structure, payments, student_balance,
                     expenses, salary_structure, salary_payments, guardians;
SET FOREIGN_KEY_CHECKS = 1;

-- Users table for authentication
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin', 'teacher', 'finance') NOT NULL DEFAULT 'admin',
    email VARCHAR(100) UNIQUE,
    phone VARCHAR(20),
    first_name VARCHAR(50),
    last_name VARCHAR(50),
    status ENUM('active', 'inactive') DEFAULT 'active',
    last_login TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_username (username),
    INDEX idx_email (email),
    INDEX idx_role (role)
);

-- Roles table (for future expansion)
CREATE TABLE roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    permissions JSON,
    description VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Levels table (KG, Primary, JHS)
CREATE TABLE levels (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    description VARCHAR(255),
    display_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_name (name)
);

-- Classes table
CREATE TABLE classes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    level_id INT NOT NULL,
    class_teacher_id INT NULL,
    capacity INT DEFAULT 30,
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (level_id) REFERENCES levels(id) ON DELETE CASCADE,
    INDEX idx_level_id (level_id),
    INDEX idx_class_teacher (class_teacher_id),
    INDEX idx_name (name)
);

-- Students table
CREATE TABLE students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(20) UNIQUE NOT NULL,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    other_names VARCHAR(50),
    date_of_birth DATE,
    gender ENUM('male', 'female', 'other') DEFAULT 'male',
    address TEXT,
    phone VARCHAR(20),
    email VARCHAR(100) UNIQUE,
    class_id INT,
    enrollment_date DATE DEFAULT CURRENT_TIMESTAMP,
    status ENUM('active', 'inactive', 'graduated', 'transferred') DEFAULT 'active',
    guardian_name VARCHAR(100),
    guardian_phone VARCHAR(20),
    guardian_email VARCHAR(100),
    guardian_relationship VARCHAR(50) DEFAULT 'parent',
    emergency_contact VARCHAR(100),
    emergency_phone VARCHAR(20),
    medical_info TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE SET NULL,
    INDEX idx_student_id (student_id),
    INDEX idx_class_id (class_id),
    INDEX idx_status (status),
    INDEX idx_email (email),
    INDEX idx_name (last_name, first_name)
);

-- Teachers table
CREATE TABLE teachers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    teacher_id VARCHAR(20) UNIQUE NOT NULL,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    other_names VARCHAR(50),
    email VARCHAR(100) UNIQUE,
    phone VARCHAR(20),
    qualification VARCHAR(255),
    specialization VARCHAR(100),
    hire_date DATE,
    status ENUM('active', 'inactive', 'retired') DEFAULT 'active',
    salary DECIMAL(10,2),
    address TEXT,
    date_of_birth DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_teacher_id (teacher_id),
    INDEX idx_email (email),
    INDEX idx_status (status),
    INDEX idx_name (last_name, first_name)
);

-- Staff table (for payroll - includes non-teaching staff)
CREATE TABLE staff (
    id INT AUTO_INCREMENT PRIMARY KEY,
    staff_id VARCHAR(20) UNIQUE NOT NULL,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    other_names VARCHAR(50),
    role VARCHAR(50) NOT NULL, -- teacher, admin, cleaner, security, etc.
    department VARCHAR(50),
    email VARCHAR(100) UNIQUE,
    phone VARCHAR(20),
    hire_date DATE,
    status ENUM('active', 'inactive', 'terminated') DEFAULT 'active',
    salary DECIMAL(10,2),
    address TEXT,
    date_of_birth DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_staff_id (staff_id),
    INDEX idx_role (role),
    INDEX idx_email (email),
    INDEX idx_status (status),
    INDEX idx_name (last_name, first_name)
);

-- Subjects table
CREATE TABLE subjects (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    code VARCHAR(10) UNIQUE NOT NULL,
    description VARCHAR(255),
    category VARCHAR(50), -- core, elective, etc.
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_code (code),
    INDEX idx_name (name)
);

-- Class subjects (many-to-many relationship)
CREATE TABLE class_subjects (
    id INT AUTO_INCREMENT PRIMARY KEY,
    class_id INT NOT NULL,
    subject_id INT NOT NULL,
    teacher_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE SET NULL,
    UNIQUE KEY unique_class_subject (class_id, subject_id),
    INDEX idx_class_id (class_id),
    INDEX idx_subject_id (subject_id),
    INDEX idx_teacher_id (teacher_id)
);

-- Teacher subjects (many-to-many - which teachers teach which subjects)
CREATE TABLE teacher_subjects (
    id INT AUTO_INCREMENT PRIMARY KEY,
    teacher_id INT NOT NULL,
    subject_id INT NOT NULL,
    class_id INT,
    is_class_teacher BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    UNIQUE KEY unique_teacher_subject_class (teacher_id, subject_id, class_id),
    INDEX idx_teacher_id (teacher_id),
    INDEX idx_subject_id (subject_id),
    INDEX idx_class_id (class_id)
);

-- Attendance table (daily attendance records per class)
CREATE TABLE attendance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    class_id INT NOT NULL,
    date DATE NOT NULL,
    term VARCHAR(50),
    academic_year VARCHAR(20),
    recorded_by INT,
    total_present INT DEFAULT 0,
    total_absent INT DEFAULT 0,
    total_late INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE KEY unique_class_date (class_id, date),
    INDEX idx_class_id (class_id),
    INDEX idx_date (date),
    INDEX idx_academic_year (academic_year)
);

-- Attendance records (individual student attendance)
CREATE TABLE attendance_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    attendance_id INT NOT NULL,
    student_id INT NOT NULL,
    status ENUM('present', 'absent', 'late', 'excused') DEFAULT 'present',
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (attendance_id) REFERENCES attendance(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    UNIQUE KEY unique_attendance_student (attendance_id, student_id),
    INDEX idx_attendance_id (attendance_id),
    INDEX idx_student_id (student_id),
    INDEX idx_status (status)
);

-- Exams table
CREATE TABLE exams (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    term VARCHAR(50) NOT NULL, -- First Term, Second Term, Third Term
    academic_year VARCHAR(20) NOT NULL,
    exam_type ENUM('mid-term', 'final', 'assignment', 'project') DEFAULT 'final',
    date DATE,
    total_marks DECIMAL(5,2) DEFAULT 100,
    passing_marks DECIMAL(5,2) DEFAULT 50,
    status ENUM('scheduled', 'ongoing', 'completed', 'cancelled') DEFAULT 'scheduled',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_term (term),
    INDEX idx_academic_year (academic_year),
    INDEX idx_date (date),
    INDEX idx_status (status)
);

-- Results table
CREATE TABLE results (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    subject_id INT NOT NULL,
    exam_id INT NOT NULL,
    score DECIMAL(5,2),
    grade VARCHAR(5),
    grade_points DECIMAL(3,2),
    remarks TEXT,
    recorded_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
    FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
    FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE KEY unique_student_exam_subject (student_id, exam_id, subject_id),
    INDEX idx_student_id (student_id),
    INDEX idx_subject_id (subject_id),
    INDEX idx_exam_id (exam_id),
    INDEX idx_grade (grade)
);

-- Grades table (grade boundaries and descriptions)
CREATE TABLE grades (
    id INT AUTO_INCREMENT PRIMARY KEY,
    grade VARCHAR(5) NOT NULL UNIQUE,
    min_score DECIMAL(5,2) NOT NULL,
    max_score DECIMAL(5,2) NOT NULL,
    grade_points DECIMAL(3,2) DEFAULT 0,
    description VARCHAR(255),
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_grade (grade),
    INDEX idx_min_score (min_score),
    INDEX idx_max_score (max_score)
);

-- Fee structure (fees per class per term)
CREATE TABLE fee_structure (
    id INT AUTO_INCREMENT PRIMARY KEY,
    class_id INT NOT NULL,
    term VARCHAR(50) NOT NULL,
    academic_year VARCHAR(20) NOT NULL,
    tuition_fee DECIMAL(10,2) DEFAULT 0,
    exam_fee DECIMAL(10,2) DEFAULT 0,
    library_fee DECIMAL(10,2) DEFAULT 0,
    sports_fee DECIMAL(10,2) DEFAULT 0,
    transport_fee DECIMAL(10,2) DEFAULT 0,
    other_fees DECIMAL(10,2) DEFAULT 0,
    total_fee DECIMAL(10,2) GENERATED ALWAYS AS (tuition_fee + exam_fee + library_fee + sports_fee + transport_fee + other_fees) STORED,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    UNIQUE KEY unique_class_term_year (class_id, term, academic_year),
    INDEX idx_class_id (class_id),
    INDEX idx_term (term),
    INDEX idx_academic_year (academic_year)
);

-- Payments table (student fee payments)
CREATE TABLE payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    payment_date DATE DEFAULT CURRENT_TIMESTAMP,
    payment_method VARCHAR(50) DEFAULT 'cash', -- cash, bank_transfer, mobile_money, etc.
    term VARCHAR(50),
    academic_year VARCHAR(20),
    receipt_number VARCHAR(50) UNIQUE NOT NULL,
    reference_number VARCHAR(100),
    received_by INT,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    FOREIGN KEY (received_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_student_id (student_id),
    INDEX idx_payment_date (payment_date),
    INDEX idx_term (term),
    INDEX idx_academic_year (academic_year),
    INDEX idx_receipt_number (receipt_number)
);

-- Student balance (running balance for each student)
CREATE TABLE student_balance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL UNIQUE,
    balance DECIMAL(10,2) DEFAULT 0,
    last_payment_date DATE,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    INDEX idx_student_id (student_id),
    INDEX idx_balance (balance)
);

-- Expenses table (school expenses tracking)
CREATE TABLE expenses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category VARCHAR(100) NOT NULL,
    subcategory VARCHAR(100),
    description TEXT,
    amount DECIMAL(10,2) NOT NULL,
    date DATE DEFAULT CURRENT_TIMESTAMP,
    payment_method VARCHAR(50) DEFAULT 'cash',
    vendor VARCHAR(100),
    receipt_number VARCHAR(50),
    recorded_by INT,
    approved_by INT,
    status ENUM('pending', 'approved', 'paid', 'cancelled') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_category (category),
    INDEX idx_date (date),
    INDEX idx_status (status),
    INDEX idx_recorded_by (recorded_by)
);

-- Salary structure (detailed salary breakdown per staff)
CREATE TABLE salary_structure (
    id INT AUTO_INCREMENT PRIMARY KEY,
    staff_id INT NOT NULL,
    basic_salary DECIMAL(10,2) DEFAULT 0,
    housing_allowance DECIMAL(10,2) DEFAULT 0,
    transport_allowance DECIMAL(10,2) DEFAULT 0,
    medical_allowance DECIMAL(10,2) DEFAULT 0,
    other_allowances DECIMAL(10,2) DEFAULT 0,
    tax_deduction DECIMAL(10,2) DEFAULT 0,
    pension_deduction DECIMAL(10,2) DEFAULT 0,
    other_deductions DECIMAL(10,2) DEFAULT 0,
    gross_salary DECIMAL(10,2) GENERATED ALWAYS AS (basic_salary + housing_allowance + transport_allowance + medical_allowance + other_allowances) STORED,
    total_deductions DECIMAL(10,2) GENERATED ALWAYS AS (tax_deduction + pension_deduction + other_deductions) STORED,
    net_salary DECIMAL(10,2) GENERATED ALWAYS AS (gross_salary - total_deductions) STORED,
    effective_date DATE DEFAULT CURRENT_TIMESTAMP,
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
    INDEX idx_staff_id (staff_id),
    INDEX idx_effective_date (effective_date),
    INDEX idx_status (status)
);

-- Salary payments (actual salary payments made)
CREATE TABLE salary_payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    staff_id INT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    payment_date DATE DEFAULT CURRENT_TIMESTAMP,
    month VARCHAR(20) NOT NULL,
    year VARCHAR(10) NOT NULL,
    payslip_number VARCHAR(50) UNIQUE NOT NULL,
    payment_method VARCHAR(50) DEFAULT 'bank_transfer',
    bank_reference VARCHAR(100),
    processed_by INT,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE,
    FOREIGN KEY (processed_by) REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE KEY unique_staff_month_year (staff_id, month, year),
    INDEX idx_staff_id (staff_id),
    INDEX idx_payment_date (payment_date),
    INDEX idx_month_year (month, year),
    INDEX idx_payslip_number (payslip_number)
);

-- Guardians table (detailed guardian information)
CREATE TABLE guardians (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    relationship VARCHAR(50) DEFAULT 'parent',
    phone VARCHAR(20),
    email VARCHAR(100),
    address TEXT,
    occupation VARCHAR(100),
    workplace VARCHAR(100),
    is_primary BOOLEAN DEFAULT FALSE,
    can_pickup BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    INDEX idx_student_id (student_id),
    INDEX idx_relationship (relationship),
    INDEX idx_email (email)
);

-- ============================================================================
-- INITIAL DATA INSERTION
-- ============================================================================

-- Insert educational levels
INSERT INTO levels (name, description, display_order) VALUES
('KG', 'Kindergarten', 1),
('Primary', 'Basic School (Primary)', 2),
('JHS', 'Junior High School', 3);

-- Insert classes for each level
INSERT INTO classes (name, level_id, capacity) VALUES
-- Kindergarten
('KG1', 1, 25), ('KG2', 1, 25),
-- Primary/Basic School
('Basic1', 2, 35), ('Basic2', 2, 35), ('Basic3', 2, 35),
('Basic4', 2, 35), ('Basic5', 2, 35), ('Basic6', 2, 35),
-- Junior High School
('JHS1', 3, 40), ('JHS2', 3, 40), ('JHS3', 3, 40);

-- Insert core subjects
INSERT INTO subjects (name, code, description, category) VALUES
('Mathematics', 'MATH', 'Mathematics and Numeracy', 'core'),
('English Language', 'ENG', 'English Language and Literature', 'core'),
('Science', 'SCI', 'Integrated Science', 'core'),
('Information & Communication Technology', 'ICT', 'Computer Studies and ICT', 'core'),
('Social Studies', 'SOC', 'Social Studies and History', 'core'),
('Creative Arts', 'ART', 'Visual Arts and Creative Expression', 'core'),
('Religious and Moral Education', 'RME', 'Religious and Moral Education', 'core'),
('Physical Education', 'PE', 'Physical Education and Sports', 'core'),
('French', 'FRE', 'French Language', 'elective'),
('Ghanaian Language', 'GHL', 'Ghanaian Language (Twi)', 'elective');

-- Insert grade boundaries (Ghanaian education system)
INSERT INTO grades (grade, min_score, max_score, grade_points, description) VALUES
('A', 80, 100, 4.0, 'Excellent - Outstanding performance'),
('B+', 75, 79, 3.5, 'Very Good - Above average'),
('B', 70, 74, 3.0, 'Good - Satisfactory performance'),
('C+', 65, 69, 2.5, 'Fairly Good - Above passing'),
('C', 60, 64, 2.0, 'Average - Minimum passing grade'),
('D', 50, 59, 1.0, 'Below Average - Conditional pass'),
('E', 40, 49, 0.5, 'Poor - Needs improvement'),
('F', 0, 39, 0.0, 'Fail - Did not meet requirements');

-- Insert default admin user (password: admin123)
-- Password hash generated using bcrypt with salt rounds 10
INSERT INTO users (username, password, role, email, first_name, last_name, phone) VALUES
('admin', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin', 'admin@school.com', 'System', 'Administrator', '+233123456789');

-- Insert sample teacher user (password: teacher123)
INSERT INTO users (username, password, role, email, first_name, last_name, phone) VALUES
('teacher', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'teacher', 'teacher@school.com', 'John', 'Doe', '+233987654321');

-- Insert sample finance user (password: finance123)
INSERT INTO users (username, password, role, email, first_name, last_name, phone) VALUES
('finance', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'finance', 'finance@school.com', 'Jane', 'Smith', '+233555666777');

-- Insert sample fee structure for 2024/2025 academic year
INSERT INTO fee_structure (class_id, term, academic_year, tuition_fee, exam_fee, library_fee, sports_fee, transport_fee) VALUES
-- KG fees
(1, 'First Term', '2024/2025', 800.00, 50.00, 20.00, 30.00, 100.00),
(1, 'Second Term', '2024/2025', 800.00, 50.00, 20.00, 30.00, 100.00),
(1, 'Third Term', '2024/2025', 800.00, 50.00, 20.00, 30.00, 100.00),
(2, 'First Term', '2024/2025', 850.00, 50.00, 20.00, 30.00, 100.00),
(2, 'Second Term', '2024/2025', 850.00, 50.00, 20.00, 30.00, 100.00),
(2, 'Third Term', '2024/2025', 850.00, 50.00, 30.00, 30.00, 100.00),

-- Primary/Basic School fees (increasing by class)
(3, 'First Term', '2024/2025', 900.00, 60.00, 25.00, 35.00, 120.00),
(3, 'Second Term', '2024/2025', 900.00, 60.00, 25.00, 35.00, 120.00),
(3, 'Third Term', '2024/2025', 900.00, 60.00, 25.00, 35.00, 120.00),
(4, 'First Term', '2024/2025', 950.00, 60.00, 25.00, 35.00, 120.00),
(4, 'Second Term', '2024/2025', 950.00, 60.00, 25.00, 35.00, 120.00),
(4, 'Third Term', '2024/2025', 950.00, 60.00, 25.00, 35.00, 120.00),
(5, 'First Term', '2024/2025', 1000.00, 60.00, 25.00, 35.00, 120.00),
(5, 'Second Term', '2024/2025', 1000.00, 60.00, 25.00, 35.00, 120.00),
(5, 'Third Term', '2024/2025', 1000.00, 60.00, 25.00, 35.00, 120.00),
(6, 'First Term', '2024/2025', 1050.00, 60.00, 25.00, 35.00, 120.00),
(6, 'Second Term', '2024/2025', 1050.00, 60.00, 25.00, 35.00, 120.00),
(6, 'Third Term', '2024/2025', 1050.00, 60.00, 25.00, 35.00, 120.00),
(7, 'First Term', '2024/2025', 1100.00, 60.00, 25.00, 35.00, 120.00),
(7, 'Second Term', '2024/2025', 1100.00, 60.00, 25.00, 35.00, 120.00),
(7, 'Third Term', '2024/2025', 1100.00, 60.00, 25.00, 35.00, 120.00),
(8, 'First Term', '2024/2025', 1150.00, 60.00, 25.00, 35.00, 120.00),
(8, 'Second Term', '2024/2025', 1150.00, 60.00, 25.00, 35.00, 120.00),
(8, 'Third Term', '2024/2025', 1150.00, 60.00, 25.00, 35.00, 120.00),

-- JHS fees
(9, 'First Term', '2024/2025', 1200.00, 70.00, 30.00, 40.00, 150.00),
(9, 'Second Term', '2024/2025', 1200.00, 70.00, 30.00, 40.00, 150.00),
(9, 'Third Term', '2024/2025', 1200.00, 70.00, 30.00, 40.00, 150.00),
(10, 'First Term', '2024/2025', 1250.00, 70.00, 30.00, 40.00, 150.00),
(10, 'Second Term', '2024/2025', 1250.00, 70.00, 30.00, 40.00, 150.00),
(10, 'Third Term', '2024/2025', 1250.00, 70.00, 30.00, 40.00, 150.00),
(11, 'First Term', '2024/2025', 1300.00, 70.00, 30.00, 40.00, 150.00),
(11, 'Second Term', '2024/2025', 1300.00, 70.00, 30.00, 40.00, 150.00),
(11, 'Third Term', '2024/2025', 1300.00, 70.00, 30.00, 40.00, 150.00);

-- Insert sample students (for testing)
INSERT INTO students (student_id, first_name, last_name, date_of_birth, gender, class_id, guardian_name, guardian_phone) VALUES
('STU0001', 'Kwame', 'Mensah', '2018-05-15', 'male', 1, 'Mrs. Mensah', '+233241234567'),
('STU0002', 'Adwoa', 'Asante', '2018-08-22', 'female', 1, 'Mr. Asante', '+233242345678'),
('STU0003', 'Kofi', 'Nkrumah', '2017-12-10', 'male', 2, 'Mrs. Nkrumah', '+233243456789'),
('STU0004', 'Akua', 'Osei', '2017-03-28', 'female', 2, 'Mr. Osei', '+233244567890'),
('STU0005', 'Yaw', 'Boateng', '2016-07-14', 'male', 3, 'Mrs. Boateng', '+233245678901');

-- Insert sample teachers
INSERT INTO teachers (teacher_id, first_name, last_name, email, phone, qualification, specialization) VALUES
('TCH0001', 'Grace', 'Johnson', 'grace.johnson@school.com', '+233501234567', 'M.Ed Mathematics', 'Mathematics'),
('TCH0002', 'Michael', 'Thompson', 'michael.thompson@school.com', '+233502345678', 'B.Ed English', 'English Language'),
('TCH0003', 'Sarah', 'Williams', 'sarah.williams@school.com', '+233503456789', 'M.Sc Science', 'Integrated Science');

-- Insert sample staff
INSERT INTO staff (staff_id, first_name, last_name, role, email, phone, department) VALUES
('STF0001', 'Robert', 'Davis', 'Administrator', 'robert.davis@school.com', '+233601234567', 'Administration'),
('STF0002', 'Mary', 'Brown', 'Accountant', 'mary.brown@school.com', '+233602345678', 'Finance'),
('STF0003', 'James', 'Wilson', 'Security Guard', 'james.wilson@school.com', '+233603456789', 'Security');

-- Assign subjects to classes (all core subjects for all classes)
INSERT INTO class_subjects (class_id, subject_id) SELECT c.id, s.id FROM classes c CROSS JOIN subjects s WHERE s.category = 'core';

-- Assign teachers to subjects
INSERT INTO teacher_subjects (teacher_id, subject_id, class_id) VALUES
(1, 1, 1), (1, 1, 2), (1, 1, 3), -- Grace teaches Math to KG1, KG2, Basic1
(2, 2, 1), (2, 2, 2), (2, 2, 3), -- Michael teaches English to KG1, KG2, Basic1
(3, 3, 1), (3, 3, 2), (3, 3, 3); -- Sarah teaches Science to KG1, KG2, Basic1

-- Insert sample salary structures
INSERT INTO salary_structure (staff_id, basic_salary, housing_allowance, transport_allowance, medical_allowance) VALUES
(1, 2500.00, 500.00, 200.00, 150.00), -- Administrator
(2, 2200.00, 400.00, 180.00, 130.00), -- Accountant
(3, 1200.00, 200.00, 100.00, 80.00);  -- Security Guard

-- Insert sample expenses
INSERT INTO expenses (category, description, amount, date, payment_method, recorded_by) VALUES
('Utilities', 'Monthly electricity bill', 850.00, '2024-04-01', 'bank_transfer', 1),
('Maintenance', 'Classroom repairs and painting', 1200.00, '2024-04-05', 'cash', 1),
('Supplies', 'Textbooks and stationery', 2500.00, '2024-04-10', 'bank_transfer', 1),
('Transportation', 'School bus fuel', 450.00, '2024-04-15', 'cash', 1);

-- ============================================================================
-- USEFUL VIEWS FOR REPORTING
-- ============================================================================

-- Student details view
CREATE VIEW student_details AS
SELECT
    s.*,
    c.name as class_name,
    l.name as level_name,
    CONCAT(s.first_name, ' ', COALESCE(s.other_names, ''), ' ', s.last_name) as full_name,
    TIMESTAMPDIFF(YEAR, s.date_of_birth, CURDATE()) as age
FROM students s
LEFT JOIN classes c ON s.class_id = c.id
LEFT JOIN levels l ON c.level_id = l.id;

-- Teacher details view
CREATE VIEW teacher_details AS
SELECT
    t.*,
    CONCAT(t.first_name, ' ', COALESCE(t.other_names, ''), ' ', t.last_name) as full_name,
    COUNT(DISTINCT ts.class_id) as classes_teaching,
    COUNT(DISTINCT ts.subject_id) as subjects_teaching
FROM teachers t
LEFT JOIN teacher_subjects ts ON t.id = ts.teacher_id
GROUP BY t.id;

-- Class summary view
CREATE VIEW class_summary AS
SELECT
    c.*,
    l.name as level_name,
    COUNT(s.id) as total_students,
    CONCAT(t.first_name, ' ', t.last_name) as class_teacher_name
FROM classes c
LEFT JOIN levels l ON c.level_id = l.id
LEFT JOIN students s ON c.id = s.class_id AND s.status = 'active'
LEFT JOIN teachers t ON c.class_teacher_id = t.id
GROUP BY c.id;

-- Financial summary view
CREATE VIEW financial_summary AS
SELECT
    'Total Expected Fees' as category,
    SUM(fs.total_fee) as amount
FROM fee_structure fs
WHERE fs.academic_year = '2024/2025'
UNION ALL
SELECT
    'Total Payments Received' as category,
    SUM(p.amount) as amount
FROM payments p
WHERE p.academic_year = '2024/2025'
UNION ALL
SELECT
    'Total Outstanding Balance' as category,
    SUM(sb.balance) as amount
FROM student_balance sb
WHERE sb.balance > 0
UNION ALL
SELECT
    'Total Expenses' as category,
    SUM(e.amount) as amount
FROM expenses e
WHERE YEAR(e.date) = YEAR(CURDATE());

-- ============================================================================
-- STORED PROCEDURES FOR COMMON OPERATIONS
-- ============================================================================

-- Procedure to calculate student grade based on score
DELIMITER //
CREATE PROCEDURE calculate_grade(IN score DECIMAL(5,2), OUT grade_result VARCHAR(5), OUT grade_points DECIMAL(3,2))
BEGIN
    SELECT g.grade, g.grade_points INTO grade_result, grade_points
    FROM grades g
    WHERE score BETWEEN g.min_score AND g.max_score
    ORDER BY g.min_score DESC
    LIMIT 1;
END //
DELIMITER ;

-- Procedure to generate receipt number
DELIMITER //
CREATE PROCEDURE generate_receipt_number(OUT receipt_num VARCHAR(50))
BEGIN
    SET receipt_num = CONCAT('RCP', DATE_FORMAT(NOW(), '%Y%m%d'), LPAD(
        (SELECT COUNT(*) + 1 FROM payments WHERE DATE(payment_date) = CURDATE()), 4, '0'
    ));
END //
DELIMITER ;

-- Procedure to generate payslip number
DELIMITER //
CREATE PROCEDURE generate_payslip_number(OUT payslip_num VARCHAR(50))
BEGIN
    SET payslip_num = CONCAT('PSL', DATE_FORMAT(NOW(), '%Y%m%d'), LPAD(
        (SELECT COUNT(*) + 1 FROM salary_payments WHERE DATE(payment_date) = CURDATE()), 4, '0'
    ));
END //
DELIMITER ;

-- Procedure to promote students to next class
DELIMITER //
CREATE PROCEDURE promote_students(IN current_class_id INT, IN next_class_id INT)
BEGIN
    UPDATE students
    SET class_id = next_class_id
    WHERE class_id = current_class_id AND status = 'active';
END //
DELIMITER ;

-- ============================================================================
-- TRIGGERS FOR AUTOMATIC UPDATES
-- ============================================================================

-- Trigger to update student balance after payment
DELIMITER //
CREATE TRIGGER update_student_balance_after_payment
AFTER INSERT ON payments
FOR EACH ROW
BEGIN
    INSERT INTO student_balance (student_id, balance, last_payment_date)
    VALUES (NEW.student_id, 0, NEW.payment_date)
    ON DUPLICATE KEY UPDATE
        balance = balance - NEW.amount,
        last_payment_date = NEW.payment_date;
END //
DELIMITER ;

-- Trigger to auto-generate student ID
DELIMITER //
CREATE TRIGGER generate_student_id_before_insert
BEFORE INSERT ON students
FOR EACH ROW
BEGIN
    IF NEW.student_id IS NULL OR NEW.student_id = '' THEN
        SET NEW.student_id = CONCAT('STU', LPAD(
            (SELECT COUNT(*) + 1 FROM students), 4, '0'
        ));
    END IF;
END //
DELIMITER ;

-- Trigger to auto-generate teacher ID
DELIMITER //
CREATE TRIGGER generate_teacher_id_before_insert
BEFORE INSERT ON teachers
FOR EACH ROW
BEGIN
    IF NEW.teacher_id IS NULL OR NEW.teacher_id = '' THEN
        SET NEW.teacher_id = CONCAT('TCH', LPAD(
            (SELECT COUNT(*) + 1 FROM teachers), 4, '0'
        ));
    END IF;
END //
DELIMITER ;

-- Trigger to auto-generate staff ID
DELIMITER //
CREATE TRIGGER generate_staff_id_before_insert
BEFORE INSERT ON staff
FOR EACH ROW
BEGIN
    IF NEW.staff_id IS NULL OR NEW.staff_id = '' THEN
        SET NEW.staff_id = CONCAT('STF', LPAD(
            (SELECT COUNT(*) + 1 FROM staff), 4, '0'
        ));
    END IF;
END //
DELIMITER ;

-- ============================================================================
-- END OF SCHEMA
 -- ============================================================================

-- Display completion message
SELECT 'School Management System database schema created successfully!' as Status;
CREATE TABLE teacher_subjects (
    id INT AUTO_INCREMENT PRIMARY KEY,
    teacher_id INT,
    subject_id INT,
    class_id INT,
    FOREIGN KEY (teacher_id) REFERENCES teachers(id),
    FOREIGN KEY (subject_id) REFERENCES subjects(id),
    FOREIGN KEY (class_id) REFERENCES classes(id)
);

-- Attendance table
CREATE TABLE attendance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    class_id INT,
    date DATE NOT NULL,
    FOREIGN KEY (class_id) REFERENCES classes(id)
);

-- Attendance records
CREATE TABLE attendance_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    attendance_id INT,
    student_id INT,
    status ENUM('present', 'absent', 'late') DEFAULT 'present',
    FOREIGN KEY (attendance_id) REFERENCES attendance(id),
    FOREIGN KEY (student_id) REFERENCES students(id)
);

-- Exams table
CREATE TABLE exams (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    term VARCHAR(50), -- First Term, Second Term, Third Term
    academic_year VARCHAR(20),
    date DATE
);

-- Results table
CREATE TABLE results (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT,
    subject_id INT,
    exam_id INT,
    score DECIMAL(5,2),
    grade VARCHAR(5),
    remarks TEXT,
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (subject_id) REFERENCES subjects(id),
    FOREIGN KEY (exam_id) REFERENCES exams(id)
);

-- Grades table (grade boundaries)
CREATE TABLE grades (
    id INT AUTO_INCREMENT PRIMARY KEY,
    grade VARCHAR(5) NOT NULL,
    min_score DECIMAL(5,2),
    max_score DECIMAL(5,2),
    description VARCHAR(255)
);

-- Fee structure
CREATE TABLE fee_structure (
    id INT AUTO_INCREMENT PRIMARY KEY,
    class_id INT,
    term VARCHAR(50),
    academic_year VARCHAR(20),
    tuition_fee DECIMAL(10,2),
    other_fees DECIMAL(10,2),
    total_fee DECIMAL(10,2),
    FOREIGN KEY (class_id) REFERENCES classes(id)
);

-- Payments table
CREATE TABLE payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT,
    amount DECIMAL(10,2),
    payment_date DATE DEFAULT CURRENT_TIMESTAMP,
    payment_method VARCHAR(50),
    term VARCHAR(50),
    academic_year VARCHAR(20),
    receipt_number VARCHAR(50) UNIQUE,
    FOREIGN KEY (student_id) REFERENCES students(id)
);

-- Student balance
CREATE TABLE student_balance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT,
    balance DECIMAL(10,2) DEFAULT 0,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id)
);

-- Expenses table
CREATE TABLE expenses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category VARCHAR(100),
    description TEXT,
    amount DECIMAL(10,2),
    date DATE DEFAULT CURRENT_TIMESTAMP,
    recorded_by INT,
    FOREIGN KEY (recorded_by) REFERENCES users(id)
);

-- Salary structure
CREATE TABLE salary_structure (
    id INT AUTO_INCREMENT PRIMARY KEY,
    staff_id INT,
    basic_salary DECIMAL(10,2),
    allowances DECIMAL(10,2),
    deductions DECIMAL(10,2),
    net_salary DECIMAL(10,2),
    effective_date DATE,
    FOREIGN KEY (staff_id) REFERENCES staff(id)
);

-- Salary payments
CREATE TABLE salary_payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    staff_id INT,
    amount DECIMAL(10,2),
    payment_date DATE DEFAULT CURRENT_TIMESTAMP,
    month VARCHAR(20),
    year VARCHAR(10),
    payslip_number VARCHAR(50) UNIQUE,
    FOREIGN KEY (staff_id) REFERENCES staff(id)
);

-- Guardians table (optional, for future expansion)
CREATE TABLE guardians (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT,
    name VARCHAR(100),
    relationship VARCHAR(50),
    phone VARCHAR(20),
    email VARCHAR(100),
    address TEXT,
    FOREIGN KEY (student_id) REFERENCES students(id)
);

-- Insert default data
INSERT INTO levels (name, description) VALUES
('KG', 'Kindergarten'),
('Primary', 'Basic School'),
('JHS', 'Junior High School');

INSERT INTO classes (name, level_id) VALUES
('KG1', 1), ('KG2', 1),
('Basic1', 2), ('Basic2', 2), ('Basic3', 2), ('Basic4', 2), ('Basic5', 2), ('Basic6', 2),
('JHS1', 3), ('JHS2', 3), ('JHS3', 3);

INSERT INTO subjects (name, code) VALUES
('Mathematics', 'MATH'),
('English Language', 'ENG'),
('Science', 'SCI'),
('Information & Communication Technology', 'ICT'),
('Social Studies', 'SOC'),
('Creative Arts', 'ART');

INSERT INTO grades (grade, min_score, max_score, description) VALUES
('A', 80, 100, 'Excellent'),
('B', 70, 79, 'Very Good'),
('C', 60, 69, 'Good'),
('D', 50, 59, 'Fair'),
('E', 40, 49, 'Poor'),
('F', 0, 39, 'Fail');

-- Default admin user (password: admin123)
INSERT INTO users (username, password, role, email) VALUES
-- ============================================================================
-- END OF SCHEMA
-- ============================================================================

-- Display completion message
SELECT 'School Management System database schema created successfully!' as Status;
-- ============================================================================
-- Additional changes: mapping users -> teachers and schedules/timetable
-- NOTE: Apply these to your live database via migration tool or run manually.

-- Add optional mapping on users to reference teacher record (nullable)
ALTER TABLE users
    ADD COLUMN teacher_id INT NULL AFTER id;

-- Create schedules / timetable table
CREATE TABLE IF NOT EXISTS schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    class_id INT NOT NULL,
    subject_id INT,
    teacher_id INT,
    day_of_week VARCHAR(10) NOT NULL, -- e.g., Monday
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    location VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL,
    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE SET NULL
);

-- Example insert (optional):
-- INSERT INTO schedules (class_id, subject_id, teacher_id, day_of_week, start_time, end_time, location)
-- VALUES (1, 1, 1, 'Monday', '08:00:00', '09:00:00', 'Room 101');
