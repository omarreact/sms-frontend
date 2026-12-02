-- =============================================================================
-- PINCODE Bangladesh Academic ERP — Multi-Tenant PostgreSQL Schema
-- Aligned 1:1 with frontend domain models, UGC/NCTB grading scales,
-- OBE CO1-CO4/PO1-PO12 attainment, double-entry student ledger,
-- Exam Admit Card gatekeeper, and role-based access control (RBAC).
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =============================================================================
-- 1. MULTI-TENANT ROOT & INSTITUTION CONFIGURATION
-- =============================================================================

CREATE TABLE tenants (
  id                text PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{2,64}$'),
  name              text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 160),
  short_code        text NOT NULL CHECK (char_length(short_code) BETWEEN 2 AND 20),
  regulatory_body   text NOT NULL DEFAULT '' CHECK (char_length(regulatory_body) <= 160),
  mode              text NOT NULL CHECK (mode IN ('University', 'College')),
  grading_scale     text NOT NULL CHECK (grading_scale IN ('UGC_4_0', 'NCTB_5_0')),
  max_gpa           numeric(3,2) NOT NULL CHECK (
    (grading_scale = 'UGC_4_0' AND max_gpa = 4.00) OR
    (grading_scale = 'NCTB_5_0' AND max_gpa = 5.00)
  ),
  active_term       text NOT NULL CHECK (char_length(active_term) BETWEEN 2 AND 80),
  academic_system   text NOT NULL DEFAULT '' CHECK (char_length(academic_system) <= 120),
  obe_enabled       boolean NOT NULL DEFAULT false,
  obe_threshold     numeric(5,2) NOT NULL DEFAULT 60.00 CHECK (obe_threshold >= 40 AND obe_threshold <= 90),
  departments       text[] NOT NULL CHECK (cardinality(departments) BETWEEN 1 AND 30),
  campus_address    text NOT NULL DEFAULT '' CHECK (char_length(campus_address) <= 240),
  currency          char(3) NOT NULL DEFAULT 'BDT' CHECK (currency = 'BDT'),
  timezone          text NOT NULL DEFAULT 'Asia/Dhaka',
  status            text NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'suspended', 'terminated')),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (short_code)
);

CREATE TABLE tenant_fee_structures (
  tenant_id           text PRIMARY KEY REFERENCES tenants(id) ON DELETE RESTRICT,
  admission_fee       numeric(12,2) NOT NULL CHECK (admission_fee >= 0),
  per_credit_tuition  numeric(12,2) NOT NULL CHECK (per_credit_tuition >= 0),
  lab_fee             numeric(12,2) NOT NULL CHECK (lab_fee >= 0),
  library_fee         numeric(12,2) NOT NULL CHECK (library_fee >= 0),
  exam_fee            numeric(12,2) NOT NULL CHECK (exam_fee >= 0),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

-- =============================================================================
-- 2. RBAC PERMISSION CATALOG & TENANT-SCOPED USERS (WITH PII SEPARATION)
-- =============================================================================

CREATE TABLE rbac_roles (
  role_code   text PRIMARY KEY CHECK (role_code IN ('admin', 'teacher', 'student', 'accounts', 'iqac')),
  label       text NOT NULL,
  description text NOT NULL
);

INSERT INTO rbac_roles (role_code, label, description) VALUES
  ('admin', 'Institution Admin', 'Full tenant administration, admissions, waivers, catalog, and user management'),
  ('teacher', 'Teacher / Faculty', 'Course attendance submission, marks entry, grade posting, and CO-PO mapping'),
  ('student', 'Student', 'Self course registration, transcript view, admit card gatekeeper, and online fee payment'),
  ('accounts', 'Accounts & Finance', 'Fee structure setup, DEBIT invoices, scholarship/waiver credits, and challan reconciliation'),
  ('iqac', 'IQAC / OBE Coordinator', 'OBE threshold configuration, assessment-to-CO mapping, and PO1-PO12 attainment analytics');

CREATE TABLE rbac_permissions (
  permission_code text PRIMARY KEY,
  resource        text NOT NULL,
  action          text NOT NULL
);

INSERT INTO rbac_permissions (permission_code, resource, action) VALUES
  ('tenant.manage', 'tenants', 'manage'),
  ('users.read', 'users', 'read'),
  ('users.write', 'users', 'write'),
  ('courses.read', 'courses', 'read'),
  ('courses.write', 'courses', 'write'),
  ('enrollments.read', 'enrollments', 'read'),
  ('enrollments.self_register', 'enrollments', 'self_register'),
  ('marks.write', 'enrollments', 'marks_write'),
  ('attendance.read', 'attendance', 'read'),
  ('attendance.write', 'attendance', 'write'),
  ('attendance_waivers.grant', 'attendance_waivers', 'grant'),
  ('grades.read', 'grades', 'read'),
  ('grades.write', 'grades', 'write'),
  ('obe.read', 'obe_mappings', 'read'),
  ('obe.write', 'obe_mappings', 'write'),
  ('obe.threshold.write', 'tenants', 'obe_threshold_write'),
  ('fees.structure.write', 'tenant_fee_structures', 'write'),
  ('invoices.read', 'invoices', 'read'),
  ('invoices.write', 'invoices', 'write'),
  ('transactions.read', 'payment_transactions', 'read'),
  ('transactions.create', 'payment_transactions', 'create'),
  ('transactions.reconcile', 'payment_transactions', 'reconcile'),
  ('admissions.read', 'admissions', 'read'),
  ('admissions.write', 'admissions', 'write'),
  ('admissions.approve_enroll', 'admissions', 'approve_enroll'),
  ('audit_logs.read', 'audit_logs', 'read');

CREATE TABLE rbac_role_permissions (
  role_code       text NOT NULL REFERENCES rbac_roles(role_code) ON DELETE CASCADE,
  permission_code text NOT NULL REFERENCES rbac_permissions(permission_code) ON DELETE CASCADE,
  PRIMARY KEY (role_code, permission_code)
);

INSERT INTO rbac_role_permissions (role_code, permission_code) VALUES
  -- admin
  ('admin', 'tenant.manage'), ('admin', 'users.read'), ('admin', 'users.write'),
  ('admin', 'courses.read'), ('admin', 'courses.write'), ('admin', 'enrollments.read'),
  ('admin', 'marks.write'), ('admin', 'attendance.read'), ('admin', 'attendance.write'),
  ('admin', 'attendance_waivers.grant'), ('admin', 'grades.read'), ('admin', 'grades.write'),
  ('admin', 'obe.read'), ('admin', 'obe.write'), ('admin', 'obe.threshold.write'),
  ('admin', 'fees.structure.write'), ('admin', 'invoices.read'), ('admin', 'invoices.write'),
  ('admin', 'transactions.read'), ('admin', 'transactions.create'), ('admin', 'transactions.reconcile'),
  ('admin', 'admissions.read'), ('admin', 'admissions.write'), ('admin', 'admissions.approve_enroll'),
  ('admin', 'audit_logs.read'),
  -- teacher
  ('teacher', 'courses.read'), ('teacher', 'enrollments.read'), ('teacher', 'marks.write'),
  ('teacher', 'attendance.read'), ('teacher', 'attendance.write'), ('teacher', 'grades.read'),
  ('teacher', 'grades.write'), ('teacher', 'obe.read'), ('teacher', 'obe.write'),
  -- student
  ('student', 'courses.read'), ('student', 'enrollments.read'), ('student', 'enrollments.self_register'),
  ('student', 'attendance.read'), ('student', 'grades.read'), ('student', 'obe.read'),
  ('student', 'invoices.read'), ('student', 'transactions.read'), ('student', 'transactions.create'),
  -- accounts
  ('accounts', 'users.read'), ('accounts', 'enrollments.read'), ('accounts', 'fees.structure.write'),
  ('accounts', 'invoices.read'), ('accounts', 'invoices.write'), ('accounts', 'transactions.read'),
  ('accounts', 'transactions.create'), ('accounts', 'transactions.reconcile'), ('accounts', 'audit_logs.read'),
  -- iqac
  ('iqac', 'courses.read'), ('iqac', 'enrollments.read'), ('iqac', 'grades.read'),
  ('iqac', 'obe.read'), ('iqac', 'obe.write'), ('iqac', 'obe.threshold.write');

-- Auth identities remain separate from tenant memberships
CREATE TABLE auth_identities (
  id              text PRIMARY KEY CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  subject         text NOT NULL UNIQUE,
  email_verified  boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id                  text NOT NULL CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  tenant_id           text NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  auth_uid            text NOT NULL REFERENCES auth_identities(id) ON DELETE RESTRICT,
  role                text NOT NULL REFERENCES rbac_roles(role_code),
  name                text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  id_number           text NOT NULL CHECK (char_length(id_number) BETWEEN 2 AND 64),
  department          text NOT NULL DEFAULT 'General' CHECK (char_length(department) <= 80),
  designation         text CHECK (designation IS NULL OR char_length(designation) <= 100),
  batch               text CHECK (batch IS NULL OR char_length(batch) <= 60),
  semester_level      text CHECK (semester_level IS NULL OR char_length(semester_level) <= 60),
  status              text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Probation', 'Suspended')),
  scholarship_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (scholarship_percent >= 0 AND scholarship_percent <= 100),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, id_number),
  UNIQUE (tenant_id, auth_uid)
);

CREATE INDEX idx_users_tenant_role ON users (tenant_id, role);
CREATE INDEX idx_users_tenant_dept ON users (tenant_id, department);
CREATE INDEX idx_users_auth_uid ON users (auth_uid);

-- Isolated PII Contact Table (mirrors /tenants/{tenantId}/users/{userId}/private/contact)
CREATE TABLE user_private_contacts (
  tenant_id   text NOT NULL,
  user_id     text NOT NULL,
  email       text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 160),
  phone       text CHECK (phone IS NULL OR char_length(phone) <= 32),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id),
  FOREIGN KEY (tenant_id, user_id) REFERENCES users(tenant_id, id) ON DELETE CASCADE
);

-- =============================================================================
-- 3. GRADING SCALE REFERENCE (UGC 4.00 & NCTB 5.00)
-- =============================================================================

CREATE TABLE grading_scale_bands (
  grading_scale text NOT NULL CHECK (grading_scale IN ('UGC_4_0', 'NCTB_5_0')),
  min_marks     smallint NOT NULL CHECK (min_marks BETWEEN 0 AND 100),
  max_marks     smallint NOT NULL CHECK (max_marks BETWEEN 0 AND 100 AND max_marks >= min_marks),
  letter_grade  text NOT NULL CHECK (letter_grade IN ('A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'D', 'F')),
  grade_point   numeric(3,2) NOT NULL CHECK (grade_point >= 0.00 AND grade_point <= 5.00),
  remark        text NOT NULL,
  PRIMARY KEY (grading_scale, min_marks, max_marks)
);

INSERT INTO grading_scale_bands (grading_scale, min_marks, max_marks, letter_grade, grade_point, remark) VALUES
  -- UGC Uniform Grading System (4.00)
  ('UGC_4_0', 80, 100, 'A+', 4.00, 'Outstanding'),
  ('UGC_4_0', 75,  79, 'A',  3.75, 'Excellent'),
  ('UGC_4_0', 70,  74, 'A-', 3.50, 'Quite Good'),
  ('UGC_4_0', 65,  69, 'B+', 3.25, 'Good'),
  ('UGC_4_0', 60,  64, 'B',  3.00, 'Satisfactory'),
  ('UGC_4_0', 55,  59, 'B-', 2.75, 'Below Satisfactory'),
  ('UGC_4_0', 50,  54, 'C+', 2.50, 'Average'),
  ('UGC_4_0', 45,  49, 'C',  2.25, 'Below Average'),
  ('UGC_4_0', 40,  44, 'D',  2.00, 'Pass'),
  ('UGC_4_0',  0,  39, 'F',  0.00, 'Fail'),
  -- NCTB College Grading System (5.00)
  ('NCTB_5_0', 80, 100, 'A+', 5.00, 'Outstanding'),
  ('NCTB_5_0', 70,  79, 'A',  4.00, 'Excellent'),
  ('NCTB_5_0', 60,  69, 'A-', 3.50, 'Very Good'),
  ('NCTB_5_0', 50,  59, 'B',  3.00, 'Good'),
  ('NCTB_5_0', 40,  49, 'C',  2.00, 'Average'),
  ('NCTB_5_0', 33,  39, 'D',  1.00, 'Pass'),
  ('NCTB_5_0',  0,  32, 'F',  0.00, 'Fail');

-- =============================================================================
-- 4. COURSES, ENROLLMENTS, MARKS & OFFICIAL GRADE RECORDS
-- =============================================================================

CREATE TABLE courses (
  id            text NOT NULL CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  tenant_id     text NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  course_code   text NOT NULL CHECK (char_length(course_code) BETWEEN 2 AND 32),
  course_name   text NOT NULL CHECK (char_length(course_name) BETWEEN 2 AND 160),
  department    text NOT NULL CHECK (char_length(department) BETWEEN 1 AND 80),
  credits       numeric(4,2) NOT NULL CHECK (credits >= 0.50 AND credits <= 12.00),
  prerequisite  text NOT NULL DEFAULT 'None' CHECK (char_length(prerequisite) <= 64),
  semester      text NOT NULL CHECK (char_length(semester) BETWEEN 2 AND 80),
  section       text NOT NULL DEFAULT 'A' CHECK (char_length(section) BETWEEN 1 AND 16),
  faculty_id    text,
  faculty_name  text NOT NULL DEFAULT '' CHECK (char_length(faculty_name) <= 120),
  schedule      text NOT NULL DEFAULT '' CHECK (char_length(schedule) <= 120),
  room          text NOT NULL DEFAULT '' CHECK (char_length(room) <= 60),
  capacity      integer NOT NULL DEFAULT 45 CHECK (capacity BETWEEN 1 AND 500),
  is_core       boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, course_code, semester, section),
  FOREIGN KEY (tenant_id, faculty_id) REFERENCES users(tenant_id, id) ON DELETE RESTRICT
);

CREATE INDEX idx_courses_tenant_dept ON courses (tenant_id, department);
CREATE INDEX idx_courses_tenant_faculty ON courses (tenant_id, faculty_id);

CREATE TABLE enrollments (
  id                text NOT NULL CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  tenant_id         text NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  student_id        text NOT NULL,
  course_id         text NOT NULL,
  semester          text NOT NULL CHECK (char_length(semester) BETWEEN 2 AND 80),
  quiz_marks        numeric(5,2) NOT NULL DEFAULT 0 CHECK (quiz_marks >= 0 AND quiz_marks <= 10),
  assignment_marks  numeric(5,2) NOT NULL DEFAULT 0 CHECK (assignment_marks >= 0 AND assignment_marks <= 10),
  midterm_marks     numeric(5,2) NOT NULL DEFAULT 0 CHECK (midterm_marks >= 0 AND midterm_marks <= 30),
  final_marks       numeric(5,2) NOT NULL DEFAULT 0 CHECK (final_marks >= 0 AND final_marks <= 50),
  total_marks       numeric(5,2) GENERATED ALWAYS AS (quiz_marks + assignment_marks + midterm_marks + final_marks) STORED,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, student_id, course_id, semester),
  FOREIGN KEY (tenant_id, student_id) REFERENCES users(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, course_id) REFERENCES courses(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_enrollments_tenant_student ON enrollments (tenant_id, student_id);
CREATE INDEX idx_enrollments_tenant_course ON enrollments (tenant_id, course_id);

-- Official immutable historical/term grade records (used for CGPA & retake resolution)
CREATE TABLE grade_records (
  id              text NOT NULL CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  tenant_id       text NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  student_id      text NOT NULL,
  semester        text NOT NULL CHECK (char_length(semester) BETWEEN 2 AND 80),
  semester_order  smallint NOT NULL CHECK (semester_order BETWEEN 1 AND 50),
  course_code     text NOT NULL CHECK (char_length(course_code) BETWEEN 2 AND 32),
  course_name     text NOT NULL CHECK (char_length(course_name) BETWEEN 2 AND 160),
  credits         numeric(4,2) NOT NULL CHECK (credits >= 0.50 AND credits <= 12.00),
  total_marks     smallint NOT NULL CHECK (total_marks BETWEEN 0 AND 100),
  letter_grade    text NOT NULL CHECK (letter_grade IN ('A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'D', 'F')),
  grade_point     numeric(3,2) NOT NULL CHECK (grade_point >= 0.00 AND grade_point <= 5.00),
  is_failed       boolean GENERATED ALWAYS AS (letter_grade = 'F') STORED,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, student_id, semester_order, course_code),
  FOREIGN KEY (tenant_id, student_id) REFERENCES users(tenant_id, id) ON DELETE RESTRICT
);

CREATE INDEX idx_grades_tenant_student ON grade_records (tenant_id, student_id, semester_order);

-- =============================================================================
-- 5. ATTENDANCE SESSIONS, RECORDS & MEDICAL/OFFICIAL WAIVERS (75% GATEKEEPER)
-- =============================================================================

CREATE TABLE attendance_sessions (
  id                  text NOT NULL CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  tenant_id           text NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  course_id           text NOT NULL,
  session_date        date NOT NULL,
  updated_by_user_id  text NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, course_id, session_date),
  FOREIGN KEY (tenant_id, course_id) REFERENCES courses(tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, updated_by_user_id) REFERENCES users(tenant_id, id) ON DELETE RESTRICT
);

CREATE INDEX idx_att_sessions_tenant_course_date ON attendance_sessions (tenant_id, course_id, session_date);

CREATE TABLE attendance_records (
  tenant_id           text NOT NULL,
  session_id          text NOT NULL,
  student_id          text NOT NULL,
  status              text NOT NULL CHECK (status IN ('Present', 'Absent', 'Late')),
  attendance_weight   numeric(3,2) GENERATED ALWAYS AS (
    CASE status
      WHEN 'Present' THEN 1.00
      WHEN 'Late' THEN 0.50
      ELSE 0.00
    END
  ) STORED,
  PRIMARY KEY (tenant_id, session_id, student_id),
  FOREIGN KEY (tenant_id, session_id) REFERENCES attendance_sessions(tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, student_id) REFERENCES users(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_att_records_tenant_student ON attendance_records (tenant_id, student_id);

CREATE TABLE attendance_waivers (
  id                  text NOT NULL CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  tenant_id           text NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  student_id          text NOT NULL,
  course_id           text NOT NULL,
  reason              text NOT NULL CHECK (char_length(reason) BETWEEN 2 AND 240),
  granted_at          date NOT NULL DEFAULT CURRENT_DATE,
  granted_by_user_id  text NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, student_id, course_id),
  FOREIGN KEY (tenant_id, student_id) REFERENCES users(tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, course_id) REFERENCES courses(tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, granted_by_user_id) REFERENCES users(tenant_id, id) ON DELETE RESTRICT
);

-- =============================================================================
-- 6. OBE / IQAC COURSE OUTCOMES (CO1-CO4) & PROGRAM OUTCOMES (PO1-PO12)
-- =============================================================================

CREATE TABLE obe_course_mappings (
  tenant_id       text NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  course_id       text NOT NULL,
  quiz_co         text NOT NULL DEFAULT 'CO1' CHECK (quiz_co IN ('CO1', 'CO2', 'CO3', 'CO4')),
  assignment_co   text NOT NULL DEFAULT 'CO2' CHECK (assignment_co IN ('CO1', 'CO2', 'CO3', 'CO4')),
  midterm_co      text NOT NULL DEFAULT 'CO3' CHECK (midterm_co IN ('CO1', 'CO2', 'CO3', 'CO4')),
  final_co        text NOT NULL DEFAULT 'CO4' CHECK (final_co IN ('CO1', 'CO2', 'CO3', 'CO4')),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, course_id),
  FOREIGN KEY (tenant_id, course_id) REFERENCES courses(tenant_id, id) ON DELETE CASCADE
);

CREATE TABLE obe_co_po_weights (
  tenant_id   text NOT NULL,
  course_id   text NOT NULL,
  co_code     text NOT NULL CHECK (co_code IN ('CO1', 'CO2', 'CO3', 'CO4')),
  po_code     text NOT NULL CHECK (po_code IN ('PO1','PO2','PO3','PO4','PO5','PO6','PO7','PO8','PO9','PO10','PO11','PO12')),
  weight      smallint NOT NULL CHECK (weight BETWEEN 0 AND 3),
  PRIMARY KEY (tenant_id, course_id, co_code, po_code),
  FOREIGN KEY (tenant_id, course_id) REFERENCES obe_course_mappings(tenant_id, course_id) ON DELETE CASCADE
);

-- =============================================================================
-- 7. DOUBLE-ENTRY STUDENT FINANCIAL LEDGER & PAYMENT GATEWAY WEBHOOKS
--    Running Balance (BDT) = SUM(DEBIT) - SUM(CREDIT)
-- =============================================================================

-- Append-only ledger assessments (DEBIT) and institutional adjustments/waivers (CREDIT)
CREATE TABLE invoices (
  id              text NOT NULL CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  tenant_id       text NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  student_id      text NOT NULL,
  entry_date      date NOT NULL DEFAULT CURRENT_DATE,
  entry_type      text NOT NULL CHECK (entry_type IN ('DEBIT', 'CREDIT')),
  category        text NOT NULL CHECK (category IN (
    'Tuition & Semester Fee',
    'Course Add Tuition',
    'Admission & Tuition Fee',
    'Annual & Tuition Fee',
    'Scholarship',
    'Waiver'
  )),
  description     text NOT NULL CHECK (char_length(description) BETWEEN 2 AND 240),
  amount          numeric(12,2) NOT NULL CHECK (amount > 0 AND amount <= 5000000),
  channel         text NOT NULL DEFAULT 'Invoice' CHECK (channel IN ('Invoice', 'Institutional Waiver', 'Add/Drop Adjustment')),
  reference_id    text NOT NULL CHECK (char_length(reference_id) BETWEEN 2 AND 80),
  reconciled      boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, reference_id),
  FOREIGN KEY (tenant_id, student_id) REFERENCES users(tenant_id, id) ON DELETE RESTRICT,
  -- DEBITs are assessments; CREDITs in invoices are strictly institutional scholarships/waivers/adjustments
  CHECK (
    (entry_type = 'DEBIT' AND category IN ('Tuition & Semester Fee', 'Course Add Tuition', 'Admission & Tuition Fee', 'Annual & Tuition Fee')) OR
    (entry_type = 'CREDIT' AND category IN ('Scholarship', 'Waiver'))
  )
);

CREATE INDEX idx_invoices_tenant_student_date ON invoices (tenant_id, student_id, entry_date);

-- Payment settlement credits via Bangladesh mobile wallets, SSLCommerz, or Bank Challan
CREATE TABLE payment_transactions (
  id                      text NOT NULL CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  tenant_id               text NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  student_id              text NOT NULL,
  entry_date              date NOT NULL DEFAULT CURRENT_DATE,
  entry_type              text NOT NULL DEFAULT 'CREDIT' CHECK (entry_type = 'CREDIT'),
  category                text NOT NULL DEFAULT 'Payment' CHECK (category = 'Payment'),
  description             text NOT NULL CHECK (char_length(description) BETWEEN 2 AND 240),
  amount                  numeric(12,2) NOT NULL CHECK (amount > 0 AND amount <= 5000000),
  channel                 text NOT NULL CHECK (channel IN ('bKash', 'Nagad', 'Rocket', 'SSLCommerz', 'Bank Challan')),
  wallet_number           text CHECK (wallet_number IS NULL OR wallet_number ~ '^01[3-9][0-9]{8}$'),
  reference_id            text NOT NULL CHECK (char_length(reference_id) BETWEEN 4 AND 80),
  provider_txn_id         text,
  reconciled              boolean NOT NULL DEFAULT true,
  reconciled_at           timestamptz,
  reconciled_by_user_id   text,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, reference_id),
  UNIQUE (tenant_id, channel, provider_txn_id),
  FOREIGN KEY (tenant_id, student_id) REFERENCES users(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, reconciled_by_user_id) REFERENCES users(tenant_id, id) ON DELETE RESTRICT,
  CHECK (
    (channel IN ('bKash', 'Nagad', 'Rocket') AND wallet_number IS NOT NULL) OR
    channel IN ('SSLCommerz', 'Bank Challan')
  )
);

CREATE INDEX idx_transactions_tenant_student_date ON payment_transactions (tenant_id, student_id, entry_date);
CREATE INDEX idx_transactions_unreconciled ON payment_transactions (tenant_id, reconciled) WHERE reconciled = false;

-- Idempotent log of inbound bKash / Nagad / SSLCommerz gateway webhooks
CREATE TABLE payment_webhook_events (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider            text NOT NULL CHECK (provider IN ('bKash', 'Nagad', 'SSLCommerz')),
  provider_event_id   text NOT NULL,
  tenant_id           text NOT NULL,
  transaction_id      text,
  signature_verified  boolean NOT NULL DEFAULT false,
  status              text NOT NULL CHECK (status IN ('received', 'processed', 'ignored', 'rejected')),
  raw_payload         jsonb NOT NULL,
  received_at         timestamptz NOT NULL DEFAULT now(),
  processed_at        timestamptz,
  UNIQUE (provider, provider_event_id),
  FOREIGN KEY (tenant_id, transaction_id) REFERENCES payment_transactions(tenant_id, id) ON DELETE RESTRICT
);

CREATE INDEX idx_webhooks_tenant_provider ON payment_webhook_events (tenant_id, provider, received_at DESC);

-- Unified Double-Entry Student Ledger View with Running Balance
CREATE VIEW student_ledger_entries AS
SELECT
  l.tenant_id,
  l.id,
  l.student_id,
  l.entry_date,
  l.entry_type,
  l.category,
  l.description,
  l.amount,
  l.channel,
  l.wallet_number,
  l.reference_id,
  l.reconciled,
  l.created_at,
  SUM(
    CASE WHEN l.entry_type = 'DEBIT' THEN l.amount ELSE -l.amount END
  ) OVER (
    PARTITION BY l.tenant_id, l.student_id
    ORDER BY l.entry_date ASC, l.created_at ASC, l.id ASC
  ) AS running_balance
FROM (
  SELECT
    tenant_id, id, student_id, entry_date, entry_type, category,
    description, amount, channel, NULL::text AS wallet_number,
    reference_id, reconciled, created_at
  FROM invoices
  UNION ALL
  SELECT
    tenant_id, id, student_id, entry_date, entry_type, category,
    description, amount, channel, wallet_number,
    reference_id, reconciled, created_at
  FROM payment_transactions
) l;

-- =============================================================================
-- 8. ADMISSION APPROVAL PIPELINE & IMMUTABLE AUDIT LOGS
-- =============================================================================

CREATE TABLE admissions (
  id                  text NOT NULL CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  tenant_id           text NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  applicant_name      text NOT NULL CHECK (char_length(applicant_name) BETWEEN 2 AND 120),
  email               text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 160),
  phone               text NOT NULL CHECK (char_length(phone) BETWEEN 3 AND 32),
  department          text NOT NULL CHECK (char_length(department) BETWEEN 1 AND 80),
  ssc_gpa             numeric(3,2) NOT NULL CHECK (ssc_gpa >= 0 AND ssc_gpa <= 5.00),
  hsc_gpa             numeric(3,2) CHECK (hsc_gpa IS NULL OR (hsc_gpa >= 0 AND hsc_gpa <= 5.00)),
  test_score          numeric(5,2) CHECK (test_score IS NULL OR (test_score >= 0 AND test_score <= 100)),
  stage               text NOT NULL DEFAULT 'Applicant Submitted' CHECK (stage IN (
    'Applicant Submitted',
    'Document Verified',
    'Admission Test Scored',
    'Approved & Enrolled'
  )),
  applied_at          date NOT NULL DEFAULT CURRENT_DATE,
  documents_verified  boolean NOT NULL DEFAULT false,
  enrolled_student_id text CHECK (enrolled_student_id IS NULL OR char_length(enrolled_student_id) <= 64),
  enrolled_user_id    text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, enrolled_user_id) REFERENCES users(tenant_id, id) ON DELETE RESTRICT,
  CHECK (
    (stage = 'Approved & Enrolled' AND documents_verified = true AND enrolled_student_id IS NOT NULL) OR
    (stage <> 'Approved & Enrolled')
  )
);

CREATE INDEX idx_admissions_tenant_stage ON admissions (tenant_id, stage);

CREATE TABLE audit_logs (
  id            text NOT NULL CHECK (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  tenant_id     text NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  timestamp     timestamptz NOT NULL DEFAULT now(),
  actor         text NOT NULL CHECK (char_length(actor) BETWEEN 2 AND 160),
  actor_user_id text,
  action        text NOT NULL CHECK (char_length(action) BETWEEN 2 AND 80),
  detail        text NOT NULL CHECK (char_length(detail) BETWEEN 2 AND 400),
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, actor_user_id) REFERENCES users(tenant_id, id) ON DELETE RESTRICT
);

CREATE INDEX idx_audit_logs_tenant_time ON audit_logs (tenant_id, created_at DESC);

-- =============================================================================
-- 9. APPEND-ONLY & TERMINAL-STATE INVARIANT TRIGGERS
-- =============================================================================

CREATE OR REPLACE FUNCTION prevent_immutable_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only; % operations are prohibited.', TG_TABLE_NAME, TG_OP;
END;
$$;

CREATE TRIGGER trg_invoices_immutable
  BEFORE UPDATE OR DELETE ON invoices
  FOR EACH ROW EXECUTE FUNCTION prevent_immutable_mutation();

CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_immutable_mutation();

CREATE TRIGGER trg_grade_records_immutable
  BEFORE DELETE ON grade_records
  FOR EACH ROW EXECUTE FUNCTION prevent_immutable_mutation();

CREATE OR REPLACE FUNCTION lock_enrolled_admission()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.stage = 'Approved & Enrolled' THEN
    RAISE EXCEPTION 'Terminal admission record % is locked after enrollment.', OLD.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_admissions_terminal_lock
  BEFORE UPDATE ON admissions
  FOR EACH ROW EXECUTE FUNCTION lock_enrolled_admission();
