-- Migration 009: Add capacity column to classes table
ALTER TABLE classes ADD COLUMN IF NOT EXISTS capacity INT DEFAULT 30;
