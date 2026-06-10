-- Migration 003: Add settings table
CREATE TABLE IF NOT EXISTS settings (
  `key` VARCHAR(100) PRIMARY KEY,
  value TEXT NOT NULL,
  description TEXT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT IGNORE INTO settings VALUES
('school_name', 'SchoolERP Academy', 'Official school name', NOW()),
('current_term', 'Third Term', 'Active academic term', NOW()),
('current_academic_year', '2025-2026', 'Active academic year', NOW()),
('result_class_score_max', '40', 'Maximum marks for class assessment', NOW()),
('result_exam_score_max', '60', 'Maximum marks for end-of-term exam', NOW()),
('result_pass_mark', '50', 'Minimum passing score', NOW());
