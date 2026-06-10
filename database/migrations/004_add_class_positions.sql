-- Migration 004: Add class positions + report card remarks
CREATE TABLE IF NOT EXISTS class_positions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  exam_id INT NOT NULL,
  class_id INT NOT NULL,
  position INT NOT NULL,
  total_students INT NOT NULL,
  average_score DECIMAL(5,2) NOT NULL,
  calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_pos (student_id, exam_id)
);

CREATE TABLE IF NOT EXISTS report_card_remarks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  exam_id INT NOT NULL,
  teacher_remark TEXT,
  principal_remark TEXT,
  updated_by INT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_remark (student_id, exam_id)
);

CREATE TABLE IF NOT EXISTS import_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  imported_by INT NOT NULL,
  import_type ENUM('students','results') NOT NULL,
  filename VARCHAR(255),
  rows_total INT DEFAULT 0,
  rows_success INT DEFAULT 0,
  rows_failed INT DEFAULT 0,
  error_summary JSON,
  status ENUM('success','partial','failed') DEFAULT 'success',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
