import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const schools = pgTable('schools', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  ownerUserId: integer('owner_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const schoolMembers = pgTable(
  'school_members',
  {
    id: serial('id').primaryKey(),
    schoolId: integer('school_id')
      .references(() => schools.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    email: text('email').notNull(),
    name: text('name').notNull(),
    nip: text('nip').default('').notNull(),
    signatureUrl: text('signature_url').default('').notNull(),
    avatarUrl: text('avatar_url').default('').notNull(),
    isAdmin: boolean('is_admin').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('school_members_school_email_idx').on(table.schoolId, table.email),
  ]
);

export const schoolMajors = pgTable(
  'school_majors',
  {
    id: serial('id').primaryKey(),
    schoolId: integer('school_id')
      .references(() => schools.id, { onDelete: 'cascade' })
      .notNull(),
    code: text('code').default('').notNull(),
    name: text('name').notNull(),
    sortOrder: integer('sort_order').default(1).notNull(),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('school_majors_school_name_idx').on(table.schoolId, table.name),
  ]
);

export const classes = pgTable('classes', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  majorId: integer('major_id').references(() => schoolMajors.id, {
    onDelete: 'set null',
  }),
  major: text('major').default('').notNull(),
  phase: text('phase').default('Fase E').notNull(),
  homeroomMemberId: integer('homeroom_member_id').references(() => schoolMembers.id, {
    onDelete: 'set null',
  }),
  sortOrder: integer('sort_order').default(1).notNull(),
});

export const schoolSettings = pgTable('school_settings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  schoolId: integer('school_id').references(() => schools.id, { onDelete: 'cascade' }),
  schoolName: text('school_name').notNull(),
  npsn: text('npsn').notNull(),
  address: text('address').notNull(),
  academicYear: text('academic_year').notNull(),
  semester: text('semester').notNull(),
  className: text('class_name').notNull(),
  phase: text('phase').notNull(),
  principalName: text('principal_name').notNull(),
  principalNip: text('principal_nip').notNull(),
  homeroomTeacherName: text('homeroom_teacher_name').notNull(),
  homeroomTeacherNip: text('homeroom_teacher_nip').notNull(),
  reportCity: text('report_city').notNull(),
  reportDate: text('report_date').notNull(),
    schoolLogoUrl: text('school_logo_url').default('').notNull(),
    principalSignatureUrl: text('principal_signature_url').default('').notNull(),
    homeroomSignatureUrl: text('homeroom_signature_url').default('').notNull(),
    coverSignCity: text('cover_sign_city').default('').notNull(),
    coverSignDate: text('cover_sign_date').default('').notNull(),
    coverSignerTitle: text('cover_signer_title').default('Kepala Sekolah,').notNull(),
    coverPrincipalName: text('cover_principal_name').default('').notNull(),
    coverPrincipalNip: text('cover_principal_nip').default('').notNull(),
    coverPrincipalSignatureUrl: text('cover_principal_signature_url').default('').notNull(),
    coverShowSignatureImage: boolean('cover_show_signature_image').default(true).notNull(),
    portalEnabled: boolean('portal_enabled').default(true).notNull(),
    loginSlidesJson: text('login_slides_json').default('[]').notNull(),
    updatedAt: timestamp('updated_at').defaultNow(),
  });

export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  schoolId: integer('school_id').references(() => schools.id, { onDelete: 'cascade' }),
  classId: integer('class_id').references(() => classes.id, { onDelete: 'set null' }),
  nis: text('nis').notNull(),
  nisn: text('nisn').notNull(),
  fullName: text('full_name').notNull(),
  gender: text('gender').notNull(),
  birthPlace: text('birth_place').notNull(),
  birthDate: text('birth_date').notNull(),
  religion: text('religion').notNull(),
  className: text('class_name').notNull(),
  parentName: text('parent_name').notNull(),
  address: text('address').notNull(),
  sickDays: integer('sick_days').default(0).notNull(),
  permitDays: integer('permit_days').default(0).notNull(),
  absentDays: integer('absent_days').default(0).notNull(),
  homeroomNote: text('homeroom_note').default('').notNull(),
  promotionStatus: text('promotion_status').default('Naik ke Kelas Berikutnya').notNull(),
  accessCode: text('access_code').notNull(),
  isPublished: boolean('is_published').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const alumni = pgTable('alumni', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id, { onDelete: 'cascade' })
    .notNull(),
  nis: text('nis').default('').notNull(),
  nisn: text('nisn').default('').notNull(),
  fullName: text('full_name').notNull(),
  gender: text('gender').default('L').notNull(),
  birthPlace: text('birth_place').default('').notNull(),
  birthDate: text('birth_date').default('').notNull(),
  religion: text('religion').default('Islam').notNull(),
  lastClassName: text('last_class_name').default('').notNull(),
  majorName: text('major_name').default('').notNull(),
  graduationYear: text('graduation_year').default('').notNull(),
  graduationStatus: text('graduation_status').default('Lulus').notNull(),
  parentName: text('parent_name').default('').notNull(),
  address: text('address').default('').notNull(),
  phone: text('phone').default('').notNull(),
  notes: text('notes').default('').notNull(),
  graduatedAt: timestamp('graduated_at').defaultNow(),
});

export const subjects = pgTable('subjects', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  schoolId: integer('school_id').references(() => schools.id, { onDelete: 'cascade' }),
  code: text('code').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  kktp: integer('kktp').default(75).notNull(),
  teacherName: text('teacher_name').default('').notNull(),
  sortOrder: integer('sort_order').default(1).notNull(),
  tpHighTemplate: text('tp_high_template').default('').notNull(),
  tpLowTemplate: text('tp_low_template').default('').notNull(),
});

export const learningCompetencies = pgTable('learning_competencies', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id, { onDelete: 'cascade' })
    .notNull(),
  subjectId: integer('subject_id')
    .references(() => subjects.id, { onDelete: 'cascade' })
    .notNull(),
  element: text('element').default('').notNull(),
  code: text('code').default('CP-1').notNull(),
  phase: text('phase').default('Semua').notNull(),
  description: text('description').notNull(),
  sortOrder: integer('sort_order').default(1).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const learningObjectives = pgTable('learning_objectives', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id, { onDelete: 'cascade' })
    .notNull(),
  subjectId: integer('subject_id')
    .references(() => subjects.id, { onDelete: 'cascade' })
    .notNull(),
  competencyId: integer('competency_id')
    .references(() => learningCompetencies.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').default('TP-1').notNull(),
  description: text('description').notNull(),
  sortOrder: integer('sort_order').default(1).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const teachingAssignments = pgTable(
  'teaching_assignments',
  {
    id: serial('id').primaryKey(),
    schoolId: integer('school_id')
      .references(() => schools.id, { onDelete: 'cascade' })
      .notNull(),
    memberId: integer('member_id')
      .references(() => schoolMembers.id, { onDelete: 'cascade' })
      .notNull(),
    subjectId: integer('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    classId: integer('class_id')
      .references(() => classes.id, { onDelete: 'cascade' })
      .notNull(),
  },
  (table) => [
    uniqueIndex('teaching_assignments_unique_idx').on(
      table.memberId,
      table.subjectId,
      table.classId
    ),
  ]
);

export const grades = pgTable(
  'grades',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    schoolId: integer('school_id').references(() => schools.id, { onDelete: 'cascade' }),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    subjectId: integer('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    formativeScore: integer('formative_score').default(0).notNull(),
    midtermScore: integer('midterm_score').default(0).notNull(),
    finalExamScore: integer('final_exam_score').default(0).notNull(),
    finalScore: integer('final_score').default(0).notNull(),
    predicate: text('predicate').default('B').notNull(),
    competencyAchieved: text('competency_achieved').default('').notNull(),
    competencyNeedsHelp: text('competency_needs_help').default('').notNull(),
    tpScores: text('tp_scores').default('{}').notNull(),
    achievedTpIds: text('achieved_tp_ids').default('[]').notNull(),
    needsHelpTpIds: text('needs_help_tp_ids').default('[]').notNull(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('grades_student_subject_idx').on(table.studentId, table.subjectId),
  ]
);

export const extracurricularActivities = pgTable(
  'extracurricular_activities',
  {
    id: serial('id').primaryKey(),
    schoolId: integer('school_id')
      .references(() => schools.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    coachMemberId: integer('coach_member_id').references(() => schoolMembers.id, {
      onDelete: 'set null',
    }),
    description: text('description').default('').notNull(),
    sortOrder: integer('sort_order').default(1).notNull(),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('extracurricular_activities_school_name_idx').on(
      table.schoolId,
      table.name
    ),
  ]
);

export const extracurriculars = pgTable('extracurriculars', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  schoolId: integer('school_id').references(() => schools.id, { onDelete: 'cascade' }),
  studentId: integer('student_id')
    .references(() => students.id, { onDelete: 'cascade' })
    .notNull(),
  activityId: integer('activity_id').references(() => extracurricularActivities.id, {
    onDelete: 'set null',
  }),
  activityName: text('activity_name').notNull(),
  predicate: text('predicate').notNull(),
  description: text('description').notNull(),
});

export const kokurikulerActivities = pgTable(
  'kokurikuler_activities',
  {
    id: serial('id').primaryKey(),
    schoolId: integer('school_id')
      .references(() => schools.id, { onDelete: 'cascade' })
      .notNull(),
    activityForm: text('activity_form')
      .default('Pembelajaran Kolaboratif Lintas Disiplin Ilmu')
      .notNull(),
    name: text('name').notNull(),
    coachMemberId: integer('coach_member_id').references(() => schoolMembers.id, {
      onDelete: 'set null',
    }),
    description: text('description').default('').notNull(),
    sortOrder: integer('sort_order').default(1).notNull(),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('kokurikuler_activities_school_name_idx').on(
      table.schoolId,
      table.name
    ),
  ]
);

export const kokurikulerEntries = pgTable('kokurikuler_entries', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id, { onDelete: 'cascade' })
    .notNull(),
  studentId: integer('student_id')
    .references(() => students.id, { onDelete: 'cascade' })
    .notNull(),
  activityId: integer('activity_id').references(() => kokurikulerActivities.id, {
    onDelete: 'set null',
  }),
  activityForm: text('activity_form').default('').notNull(),
  activityName: text('activity_name').notNull(),
  predicate: text('predicate').default('Baik').notNull(),
  description: text('description').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const semesterBackups = pgTable('semester_backups', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id')
    .references(() => schools.id, { onDelete: 'cascade' })
    .notNull(),
  academicYear: text('academic_year').notNull(),
  semester: text('semester').notNull(),
  label: text('label').default('').notNull(),
  studentsCount: integer('students_count').default(0).notNull(),
  subjectsCount: integer('subjects_count').default(0).notNull(),
  gradesCount: integer('grades_count').default(0).notNull(),
  extracurricularsCount: integer('extracurriculars_count').default(0).notNull(),
  payloadJson: text('payload_json').notNull(),
  createdByEmail: text('created_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  schoolSettings: one(schoolSettings),
  memberships: many(schoolMembers),
}));

export const schoolsRelations = relations(schools, ({ many }) => ({
  members: many(schoolMembers),
  majors: many(schoolMajors),
  classes: many(classes),
  students: many(students),
  alumni: many(alumni),
  subjects: many(subjects),
  extracurricularActivities: many(extracurricularActivities),
  kokurikulerActivities: many(kokurikulerActivities),
  kokurikulerEntries: many(kokurikulerEntries),
  semesterBackups: many(semesterBackups),
}));

export const schoolMajorsRelations = relations(schoolMajors, ({ one, many }) => ({
  school: one(schools, {
    fields: [schoolMajors.schoolId],
    references: [schools.id],
  }),
  classes: many(classes),
}));

export const schoolMembersRelations = relations(schoolMembers, ({ one, many }) => ({
  school: one(schools, {
    fields: [schoolMembers.schoolId],
    references: [schools.id],
  }),
  user: one(users, {
    fields: [schoolMembers.userId],
    references: [users.id],
  }),
  homeroomClasses: many(classes),
  teachingAssignments: many(teachingAssignments),
  coachedActivities: many(extracurricularActivities),
}));

export const classesRelations = relations(classes, ({ one, many }) => ({
  school: one(schools, {
    fields: [classes.schoolId],
    references: [schools.id],
  }),
  majorObj: one(schoolMajors, {
    fields: [classes.majorId],
    references: [schoolMajors.id],
  }),
  homeroomMember: one(schoolMembers, {
    fields: [classes.homeroomMemberId],
    references: [schoolMembers.id],
  }),
  students: many(students),
  teachingAssignments: many(teachingAssignments),
}));

export const teachingAssignmentsRelations = relations(teachingAssignments, ({ one }) => ({
  school: one(schools, {
    fields: [teachingAssignments.schoolId],
    references: [schools.id],
  }),
  member: one(schoolMembers, {
    fields: [teachingAssignments.memberId],
    references: [schoolMembers.id],
  }),
  subject: one(subjects, {
    fields: [teachingAssignments.subjectId],
    references: [subjects.id],
  }),
  classObj: one(classes, {
    fields: [teachingAssignments.classId],
    references: [classes.id],
  }),
}));

export const schoolSettingsRelations = relations(schoolSettings, ({ one }) => ({
  user: one(users, {
    fields: [schoolSettings.userId],
    references: [users.id],
  }),
  school: one(schools, {
    fields: [schoolSettings.schoolId],
    references: [schools.id],
  }),
}));

export const studentsRelations = relations(students, ({ one, many }) => ({
  school: one(schools, {
    fields: [students.schoolId],
    references: [schools.id],
  }),
  classObj: one(classes, {
    fields: [students.classId],
    references: [classes.id],
  }),
  grades: many(grades),
  extracurriculars: many(extracurriculars),
}));

export const subjectsRelations = relations(subjects, ({ one, many }) => ({
  school: one(schools, {
    fields: [subjects.schoolId],
    references: [schools.id],
  }),
  grades: many(grades),
  teachingAssignments: many(teachingAssignments),
  learningCompetencies: many(learningCompetencies),
  learningObjectives: many(learningObjectives),
}));

export const learningCompetenciesRelations = relations(learningCompetencies, ({ one, many }) => ({
  school: one(schools, {
    fields: [learningCompetencies.schoolId],
    references: [schools.id],
  }),
  subject: one(subjects, {
    fields: [learningCompetencies.subjectId],
    references: [subjects.id],
  }),
  objectives: many(learningObjectives),
}));

export const learningObjectivesRelations = relations(learningObjectives, ({ one }) => ({
  school: one(schools, {
    fields: [learningObjectives.schoolId],
    references: [schools.id],
  }),
  subject: one(subjects, {
    fields: [learningObjectives.subjectId],
    references: [subjects.id],
  }),
  competency: one(learningCompetencies, {
    fields: [learningObjectives.competencyId],
    references: [learningCompetencies.id],
  }),
}));

export const gradesRelations = relations(grades, ({ one }) => ({
  student: one(students, {
    fields: [grades.studentId],
    references: [students.id],
  }),
  subject: one(subjects, {
    fields: [grades.subjectId],
    references: [subjects.id],
  }),
}));

export const extracurricularActivitiesRelations = relations(
  extracurricularActivities,
  ({ one, many }) => ({
    school: one(schools, {
      fields: [extracurricularActivities.schoolId],
      references: [schools.id],
    }),
    coachMember: one(schoolMembers, {
      fields: [extracurricularActivities.coachMemberId],
      references: [schoolMembers.id],
    }),
    entries: many(extracurriculars),
  })
);

export const extracurricularsRelations = relations(extracurriculars, ({ one }) => ({
  student: one(students, {
    fields: [extracurriculars.studentId],
    references: [students.id],
  }),
  activity: one(extracurricularActivities, {
    fields: [extracurriculars.activityId],
    references: [extracurricularActivities.id],
  }),
}));

export const semesterBackupsRelations = relations(semesterBackups, ({ one }) => ({
  school: one(schools, {
    fields: [semesterBackups.schoolId],
    references: [schools.id],
  }),
}));

export const kokurikulerActivitiesRelations = relations(
  kokurikulerActivities,
  ({ one, many }) => ({
    school: one(schools, {
      fields: [kokurikulerActivities.schoolId],
      references: [schools.id],
    }),
    coachMember: one(schoolMembers, {
      fields: [kokurikulerActivities.coachMemberId],
      references: [schoolMembers.id],
    }),
    entries: many(kokurikulerEntries),
  })
);

export const kokurikulerEntriesRelations = relations(kokurikulerEntries, ({ one }) => ({
  school: one(schools, {
    fields: [kokurikulerEntries.schoolId],
    references: [schools.id],
  }),
  student: one(students, {
    fields: [kokurikulerEntries.studentId],
    references: [students.id],
  }),
  activity: one(kokurikulerActivities, {
    fields: [kokurikulerEntries.activityId],
    references: [kokurikulerActivities.id],
  }),
}));
