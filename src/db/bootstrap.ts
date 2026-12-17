import { createPool } from './index.ts';

declare global {
  var _schemaBootstrapPromise: Promise<void> | undefined;
  var _schemaBootstrapVersion: string | undefined;
}

const SCHEMA_BOOTSTRAP_VERSION = '2026-12-17-login-slides-v1';

const SCHEMA_BOOTSTRAP_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS schools (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  owner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS school_members (
  id SERIAL PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  nip TEXT NOT NULL DEFAULT '',
  signature_url TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);
ALTER TABLE school_members ADD COLUMN IF NOT EXISTS avatar_url TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS school_members_school_email_idx
  ON school_members (school_id, email);

CREATE TABLE IF NOT EXISTS school_majors (
  id SERIAL PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  code TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS school_majors_school_name_idx
  ON school_majors (school_id, name);

CREATE TABLE IF NOT EXISTS classes (
  id SERIAL PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  major_id INTEGER REFERENCES school_majors(id) ON DELETE SET NULL,
  major TEXT NOT NULL DEFAULT '',
  phase TEXT NOT NULL DEFAULT 'Fase E',
  homeroom_member_id INTEGER REFERENCES school_members(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS school_settings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  school_id INTEGER REFERENCES schools(id) ON DELETE CASCADE,
  school_name TEXT NOT NULL,
  npsn TEXT NOT NULL,
  address TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  semester TEXT NOT NULL,
  class_name TEXT NOT NULL,
  phase TEXT NOT NULL,
  principal_name TEXT NOT NULL,
  principal_nip TEXT NOT NULL,
  homeroom_teacher_name TEXT NOT NULL,
  homeroom_teacher_nip TEXT NOT NULL,
  report_city TEXT NOT NULL,
  report_date TEXT NOT NULL,
  school_logo_url TEXT NOT NULL DEFAULT '',
  principal_signature_url TEXT NOT NULL DEFAULT '',
  homeroom_signature_url TEXT NOT NULL DEFAULT '',
  cover_sign_city TEXT NOT NULL DEFAULT '',
  cover_sign_date TEXT NOT NULL DEFAULT '',
  cover_signer_title TEXT NOT NULL DEFAULT 'Kepala Sekolah,',
  cover_principal_name TEXT NOT NULL DEFAULT '',
  cover_principal_nip TEXT NOT NULL DEFAULT '',
  cover_principal_signature_url TEXT NOT NULL DEFAULT '',
  cover_show_signature_image BOOLEAN NOT NULL DEFAULT TRUE,
  portal_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  login_slides_json TEXT NOT NULL DEFAULT '[]',
  updated_at TIMESTAMP DEFAULT NOW()
);
ALTER TABLE school_settings ADD COLUMN IF NOT EXISTS login_slides_json TEXT NOT NULL DEFAULT '[]';

CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  school_id INTEGER REFERENCES schools(id) ON DELETE CASCADE,
  class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
  nis TEXT NOT NULL,
  nisn TEXT NOT NULL,
  full_name TEXT NOT NULL,
  gender TEXT NOT NULL,
  birth_place TEXT NOT NULL,
  birth_date TEXT NOT NULL,
  religion TEXT NOT NULL,
  class_name TEXT NOT NULL,
  parent_name TEXT NOT NULL,
  address TEXT NOT NULL,
  sick_days INTEGER NOT NULL DEFAULT 0,
  permit_days INTEGER NOT NULL DEFAULT 0,
  absent_days INTEGER NOT NULL DEFAULT 0,
  homeroom_note TEXT NOT NULL DEFAULT '',
  promotion_status TEXT NOT NULL DEFAULT 'Naik ke Kelas Berikutnya',
  access_code TEXT NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subjects (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  school_id INTEGER REFERENCES schools(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  kktp INTEGER NOT NULL DEFAULT 75,
  teacher_name TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 1,
  tp_high_template TEXT NOT NULL DEFAULT '',
  tp_low_template TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS learning_competencies (
  id SERIAL PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  element TEXT NOT NULL DEFAULT '',
  code TEXT NOT NULL DEFAULT 'CP-1',
  phase TEXT NOT NULL DEFAULT 'Semua',
  description TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS learning_objectives (
  id SERIAL PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  competency_id INTEGER NOT NULL REFERENCES learning_competencies(id) ON DELETE CASCADE,
  code TEXT NOT NULL DEFAULT 'TP-1',
  description TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS teaching_assignments (
  id SERIAL PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  member_id INTEGER NOT NULL REFERENCES school_members(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS teaching_assignments_unique_idx
  ON teaching_assignments (member_id, subject_id, class_id);

CREATE TABLE IF NOT EXISTS grades (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  school_id INTEGER REFERENCES schools(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  formative_score INTEGER NOT NULL DEFAULT 0,
  midterm_score INTEGER NOT NULL DEFAULT 0,
  final_exam_score INTEGER NOT NULL DEFAULT 0,
  final_score INTEGER NOT NULL DEFAULT 0,
  predicate TEXT NOT NULL DEFAULT 'B',
  competency_achieved TEXT NOT NULL DEFAULT '',
  competency_needs_help TEXT NOT NULL DEFAULT '',
  tp_scores TEXT NOT NULL DEFAULT '{}',
  achieved_tp_ids TEXT NOT NULL DEFAULT '[]',
  needs_help_tp_ids TEXT NOT NULL DEFAULT '[]',
  updated_at TIMESTAMP DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS grades_student_subject_idx
  ON grades (student_id, subject_id);

CREATE TABLE IF NOT EXISTS extracurricular_activities (
  id SERIAL PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  coach_member_id INTEGER REFERENCES school_members(id) ON DELETE SET NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS extracurricular_activities_school_name_idx
  ON extracurricular_activities (school_id, name);

CREATE TABLE IF NOT EXISTS extracurriculars (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  school_id INTEGER REFERENCES schools(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  activity_id INTEGER REFERENCES extracurricular_activities(id) ON DELETE SET NULL,
  activity_name TEXT NOT NULL,
  predicate TEXT NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS semester_backups (
  id SERIAL PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  academic_year TEXT NOT NULL,
  semester TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  students_count INTEGER NOT NULL DEFAULT 0,
  subjects_count INTEGER NOT NULL DEFAULT 0,
  grades_count INTEGER NOT NULL DEFAULT 0,
  extracurriculars_count INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL,
  created_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alumni (
  id SERIAL PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  nis TEXT NOT NULL DEFAULT '',
  nisn TEXT NOT NULL DEFAULT '',
  full_name TEXT NOT NULL,
  gender TEXT NOT NULL DEFAULT 'L',
  birth_place TEXT NOT NULL DEFAULT '',
  birth_date TEXT NOT NULL DEFAULT '',
  religion TEXT NOT NULL DEFAULT 'Islam',
  last_class_name TEXT NOT NULL DEFAULT '',
  major_name TEXT NOT NULL DEFAULT '',
  graduation_year TEXT NOT NULL DEFAULT '',
  graduation_status TEXT NOT NULL DEFAULT 'Lulus',
  parent_name TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  graduated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kokurikuler_activities (
  id SERIAL PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  activity_form TEXT NOT NULL DEFAULT 'Pembelajaran Kolaboratif Lintas Disiplin Ilmu',
  name TEXT NOT NULL,
  coach_member_id INTEGER REFERENCES school_members(id) ON DELETE SET NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS kokurikuler_activities_school_name_idx
  ON kokurikuler_activities (school_id, name);

CREATE TABLE IF NOT EXISTS kokurikuler_entries (
  id SERIAL PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  activity_id INTEGER REFERENCES kokurikuler_activities(id) ON DELETE SET NULL,
  activity_form TEXT NOT NULL DEFAULT '',
  activity_name TEXT NOT NULL,
  predicate TEXT NOT NULL DEFAULT 'Baik',
  description TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMP DEFAULT NOW()
);
`;

export async function ensureDatabaseSchema(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    return;
  }
  if (
    !global._schemaBootstrapPromise ||
    global._schemaBootstrapVersion !== SCHEMA_BOOTSTRAP_VERSION
  ) {
    global._schemaBootstrapVersion = SCHEMA_BOOTSTRAP_VERSION;
    global._schemaBootstrapPromise = (async () => {
      const pool = createPool();
      await pool.query(SCHEMA_BOOTSTRAP_SQL);
    })().catch((err) => {
      global._schemaBootstrapPromise = undefined;
      global._schemaBootstrapVersion = undefined;
      throw err;
    });
  }
  return global._schemaBootstrapPromise;
}
