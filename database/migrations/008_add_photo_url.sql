-- Migration 008: Add photo_url column to students table
ALTER TABLE students ADD COLUMN IF NOT EXISTS photo_url MEDIUMTEXT DEFAULT NULL;
