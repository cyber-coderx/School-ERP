-- Migration 007: Add sync_log and backup_log tables
CREATE TABLE IF NOT EXISTS sync_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  table_name VARCHAR(100) NOT NULL,
  last_synced_at TIMESTAMP NULL,
  records_sent INT DEFAULT 0,
  records_received INT DEFAULT 0,
  status ENUM('success','failed','partial') DEFAULT 'success',
  error_message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_table (table_name)
);

CREATE TABLE IF NOT EXISTS backup_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(255) NOT NULL,
  file_size_kb INT,
  duration_ms INT,
  cloud_uploaded BOOLEAN DEFAULT FALSE,
  status ENUM('success','failed') DEFAULT 'success',
  error_message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pdf_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  generated_by INT,
  pdf_type ENUM('report_card','invoice','receipt','class_results') NOT NULL,
  student_id INT,
  exam_id INT,
  filename VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
