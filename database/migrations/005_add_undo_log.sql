-- Migration 005: Add undo_log table
CREATE TABLE IF NOT EXISTS undo_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  action_type VARCHAR(100) NOT NULL,
  table_name VARCHAR(100) NOT NULL,
  record_id INT,
  before_state JSON,
  after_state JSON,
  is_undone BOOLEAN DEFAULT FALSE,
  undone_at TIMESTAMP NULL,
  undone_by INT,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_table (user_id, table_name),
  INDEX idx_expires (expires_at)
);
