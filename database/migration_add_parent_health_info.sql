-- Migration: Add detailed parent and health information to students table
-- Date: May 3, 2026

-- Add father's information columns
ALTER TABLE students ADD COLUMN father_name VARCHAR(100);
ALTER TABLE students ADD COLUMN father_phone VARCHAR(20);
ALTER TABLE students ADD COLUMN father_email VARCHAR(100);
ALTER TABLE students ADD COLUMN father_occupation VARCHAR(100);
ALTER TABLE students ADD COLUMN father_address TEXT;

-- Add mother's information columns
ALTER TABLE students ADD COLUMN mother_name VARCHAR(100);
ALTER TABLE students ADD COLUMN mother_phone VARCHAR(20);
ALTER TABLE students ADD COLUMN mother_email VARCHAR(100);
ALTER TABLE students ADD COLUMN mother_occupation VARCHAR(100);
ALTER TABLE students ADD COLUMN mother_address TEXT;

-- Add emergency contact details (expanded)
ALTER TABLE students ADD COLUMN emergency_contact_name VARCHAR(100);
ALTER TABLE students ADD COLUMN emergency_contact_relationship VARCHAR(50);
ALTER TABLE students ADD COLUMN emergency_contact_address TEXT;

-- Add health information (structured)
ALTER TABLE students ADD COLUMN blood_group VARCHAR(5);
ALTER TABLE students ADD COLUMN allergies TEXT;
ALTER TABLE students ADD COLUMN chronic_conditions TEXT;
ALTER TABLE students ADD COLUMN medications TEXT;
ALTER TABLE students ADD COLUMN health_insurance_provider VARCHAR(100);
ALTER TABLE students ADD COLUMN health_insurance_number VARCHAR(50);

-- Create indexes for frequently searched fields
CREATE INDEX idx_father_phone ON students(father_phone);
CREATE INDEX idx_mother_phone ON students(mother_phone);
CREATE INDEX idx_blood_group ON students(blood_group);

-- Note: emergency_phone and medical_info fields already exist and can be used with new fields
