-- Migration 006: Add record_locks table
CREATE TABLE IF NOT EXISTS record_locks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  table_name VARCHAR(100) NOT NULL,
  record_id INT NOT NULL,
  locked_by INT NOT NULL,
  locked_by_name VARCHAR(150),
  locked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  UNIQUE KEY unique_lock (table_name, record_id),
  INDEX idx_expires (expires_at)
);
