var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/server-app.ts
import "dotenv/config";
import express from "express";

// src/lib/firebase-admin.ts
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
var GOOGLE_CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
function resolveFirebaseProjectId() {
  if (process.env.FIREBASE_PROJECT_ID) {
    return process.env.FIREBASE_PROJECT_ID;
  }
  try {
    const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, "utf8"));
      if (parsed?.projectId) {
        return parsed.projectId;
      }
    }
  } catch {
  }
  return "molten-unity-n4cnq";
}
function decodeBase64UrlJson(segment) {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const raw = Buffer.from(padded, "base64").toString("utf8");
  return JSON.parse(raw);
}
function base64UrlToBuffer(segment) {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  return Buffer.from(padded, "base64");
}
async function fetchGooglePublicCerts(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && global._firebaseCertCache && global._firebaseCertCache.expiresAt > now) {
    return global._firebaseCertCache.certs;
  }
  const res = await fetch(GOOGLE_CERTS_URL, {
    signal: AbortSignal.timeout(8e3)
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public keys (HTTP ${res.status})`);
  }
  const certs = await res.json();
  const cacheControl = res.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  global._firebaseCertCache = {
    certs,
    expiresAt: now + Math.max(60, maxAgeSeconds) * 1e3
  };
  return certs;
}
async function verifyFirebaseIdToken(idToken) {
  const parts = idToken.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed Firebase ID token.");
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson(headerB64);
  const payload = decodeBase64UrlJson(payloadB64);
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    throw new Error("Invalid Firebase ID token header.");
  }
  let certs = await fetchGooglePublicCerts(false);
  let pem = certs[header.kid];
  if (!pem) {
    certs = await fetchGooglePublicCerts(true);
    pem = certs[header.kid];
  }
  if (!pem) {
    throw new Error("Unknown Firebase signing key ID.");
  }
  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = base64UrlToBuffer(signatureB64);
  const isValidSignature = verifier.verify(pem, signature);
  if (!isValidSignature) {
    throw new Error("Invalid Firebase ID token signature.");
  }
  const projectId = resolveFirebaseProjectId();
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  const nowSeconds = Math.floor(Date.now() / 1e3);
  const exp = typeof payload.exp === "number" ? payload.exp : 0;
  const iat = typeof payload.iat === "number" ? payload.iat : 0;
  const authTime = typeof payload.auth_time === "number" ? payload.auth_time : 0;
  const aud = typeof payload.aud === "string" ? payload.aud : "";
  const iss = typeof payload.iss === "string" ? payload.iss : "";
  const sub = typeof payload.sub === "string" ? payload.sub : "";
  if (exp <= nowSeconds) {
    throw new Error("Firebase ID token has expired.");
  }
  if (iat > nowSeconds + 300) {
    throw new Error("Firebase ID token issued in the future.");
  }
  if (authTime > nowSeconds + 300) {
    throw new Error("Firebase ID token auth_time in the future.");
  }
  if (aud !== projectId) {
    throw new Error("Firebase ID token audience mismatch.");
  }
  if (iss !== expectedIssuer) {
    throw new Error("Firebase ID token issuer mismatch.");
  }
  if (!sub || sub.length > 128) {
    throw new Error("Firebase ID token subject invalid.");
  }
  return {
    ...payload,
    uid: sub,
    sub,
    email: typeof payload.email === "string" ? payload.email : void 0,
    name: typeof payload.name === "string" ? payload.name : void 0,
    aud,
    iss,
    iat,
    exp,
    auth_time: authTime
  };
}
var adminAuth = {
  verifyIdToken: verifyFirebaseIdToken
};

// src/db/repository.ts
import { and, asc, desc, eq, inArray, ne, or } from "drizzle-orm";

// src/db/index.ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  alumni: () => alumni,
  classes: () => classes,
  classesRelations: () => classesRelations,
  extracurricularActivities: () => extracurricularActivities,
  extracurricularActivitiesRelations: () => extracurricularActivitiesRelations,
  extracurriculars: () => extracurriculars,
  extracurricularsRelations: () => extracurricularsRelations,
  grades: () => grades,
  gradesRelations: () => gradesRelations,
  kokurikulerActivities: () => kokurikulerActivities,
  kokurikulerActivitiesRelations: () => kokurikulerActivitiesRelations,
  kokurikulerEntries: () => kokurikulerEntries,
  kokurikulerEntriesRelations: () => kokurikulerEntriesRelations,
  learningCompetencies: () => learningCompetencies,
  learningCompetenciesRelations: () => learningCompetenciesRelations,
  learningObjectives: () => learningObjectives,
  learningObjectivesRelations: () => learningObjectivesRelations,
  schoolMajors: () => schoolMajors,
  schoolMajorsRelations: () => schoolMajorsRelations,
  schoolMembers: () => schoolMembers,
  schoolMembersRelations: () => schoolMembersRelations,
  schoolSettings: () => schoolSettings,
  schoolSettingsRelations: () => schoolSettingsRelations,
  schools: () => schools,
  schoolsRelations: () => schoolsRelations,
  semesterBackups: () => semesterBackups,
  semesterBackupsRelations: () => semesterBackupsRelations,
  students: () => students,
  studentsRelations: () => studentsRelations,
  subjects: () => subjects,
  subjectsRelations: () => subjectsRelations,
  teachingAssignments: () => teachingAssignments,
  teachingAssignmentsRelations: () => teachingAssignmentsRelations,
  users: () => users,
  usersRelations: () => usersRelations
});
import { relations } from "drizzle-orm";
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex
} from "drizzle-orm/pg-core";
var users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  email: text("email").notNull(),
  name: text("name").default("").notNull(),
  createdAt: timestamp("created_at").defaultNow()
});
var schools = pgTable("schools", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  ownerUserId: integer("owner_user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at").defaultNow()
});
var schoolMembers = pgTable(
  "school_members",
  {
    id: serial("id").primaryKey(),
    schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }).notNull(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    email: text("email").notNull(),
    name: text("name").notNull(),
    nip: text("nip").default("").notNull(),
    signatureUrl: text("signature_url").default("").notNull(),
    avatarUrl: text("avatar_url").default("").notNull(),
    isAdmin: boolean("is_admin").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow()
  },
  (table) => [
    uniqueIndex("school_members_school_email_idx").on(table.schoolId, table.email)
  ]
);
var schoolMajors = pgTable(
  "school_majors",
  {
    id: serial("id").primaryKey(),
    schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }).notNull(),
    code: text("code").default("").notNull(),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").default(1).notNull(),
    createdAt: timestamp("created_at").defaultNow()
  },
  (table) => [
    uniqueIndex("school_majors_school_name_idx").on(table.schoolId, table.name)
  ]
);
var classes = pgTable("classes", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  majorId: integer("major_id").references(() => schoolMajors.id, {
    onDelete: "set null"
  }),
  major: text("major").default("").notNull(),
  phase: text("phase").default("Fase E").notNull(),
  homeroomMemberId: integer("homeroom_member_id").references(() => schoolMembers.id, {
    onDelete: "set null"
  }),
  sortOrder: integer("sort_order").default(1).notNull()
});
var schoolSettings = pgTable("school_settings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull().unique(),
  schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }),
  schoolName: text("school_name").notNull(),
  npsn: text("npsn").notNull(),
  address: text("address").notNull(),
  academicYear: text("academic_year").notNull(),
  semester: text("semester").notNull(),
  className: text("class_name").notNull(),
  phase: text("phase").notNull(),
  principalName: text("principal_name").notNull(),
  principalNip: text("principal_nip").notNull(),
  homeroomTeacherName: text("homeroom_teacher_name").notNull(),
  homeroomTeacherNip: text("homeroom_teacher_nip").notNull(),
  reportCity: text("report_city").notNull(),
  reportDate: text("report_date").notNull(),
  schoolLogoUrl: text("school_logo_url").default("").notNull(),
  principalSignatureUrl: text("principal_signature_url").default("").notNull(),
  homeroomSignatureUrl: text("homeroom_signature_url").default("").notNull(),
  coverSignCity: text("cover_sign_city").default("").notNull(),
  coverSignDate: text("cover_sign_date").default("").notNull(),
  coverSignerTitle: text("cover_signer_title").default("Kepala Sekolah,").notNull(),
  coverPrincipalName: text("cover_principal_name").default("").notNull(),
  coverPrincipalNip: text("cover_principal_nip").default("").notNull(),
  coverPrincipalSignatureUrl: text("cover_principal_signature_url").default("").notNull(),
  coverShowSignatureImage: boolean("cover_show_signature_image").default(true).notNull(),
  portalEnabled: boolean("portal_enabled").default(true).notNull(),
  loginSlidesJson: text("login_slides_json").default("[]").notNull(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var students = pgTable("students", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }),
  classId: integer("class_id").references(() => classes.id, { onDelete: "set null" }),
  nis: text("nis").notNull(),
  nisn: text("nisn").notNull(),
  fullName: text("full_name").notNull(),
  gender: text("gender").notNull(),
  birthPlace: text("birth_place").notNull(),
  birthDate: text("birth_date").notNull(),
  religion: text("religion").notNull(),
  className: text("class_name").notNull(),
  parentName: text("parent_name").notNull(),
  address: text("address").notNull(),
  sickDays: integer("sick_days").default(0).notNull(),
  permitDays: integer("permit_days").default(0).notNull(),
  absentDays: integer("absent_days").default(0).notNull(),
  homeroomNote: text("homeroom_note").default("").notNull(),
  promotionStatus: text("promotion_status").default("Naik ke Kelas Berikutnya").notNull(),
  accessCode: text("access_code").notNull(),
  isPublished: boolean("is_published").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow()
});
var alumni = pgTable("alumni", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }).notNull(),
  nis: text("nis").default("").notNull(),
  nisn: text("nisn").default("").notNull(),
  fullName: text("full_name").notNull(),
  gender: text("gender").default("L").notNull(),
  birthPlace: text("birth_place").default("").notNull(),
  birthDate: text("birth_date").default("").notNull(),
  religion: text("religion").default("Islam").notNull(),
  lastClassName: text("last_class_name").default("").notNull(),
  majorName: text("major_name").default("").notNull(),
  graduationYear: text("graduation_year").default("").notNull(),
  graduationStatus: text("graduation_status").default("Lulus").notNull(),
  parentName: text("parent_name").default("").notNull(),
  address: text("address").default("").notNull(),
  phone: text("phone").default("").notNull(),
  notes: text("notes").default("").notNull(),
  graduatedAt: timestamp("graduated_at").defaultNow()
});
var subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  kktp: integer("kktp").default(75).notNull(),
  teacherName: text("teacher_name").default("").notNull(),
  sortOrder: integer("sort_order").default(1).notNull(),
  tpHighTemplate: text("tp_high_template").default("").notNull(),
  tpLowTemplate: text("tp_low_template").default("").notNull()
});
var learningCompetencies = pgTable("learning_competencies", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }).notNull(),
  subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "cascade" }).notNull(),
  element: text("element").default("").notNull(),
  code: text("code").default("CP-1").notNull(),
  phase: text("phase").default("Semua").notNull(),
  description: text("description").notNull(),
  sortOrder: integer("sort_order").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow()
});
var learningObjectives = pgTable("learning_objectives", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }).notNull(),
  subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "cascade" }).notNull(),
  competencyId: integer("competency_id").references(() => learningCompetencies.id, { onDelete: "cascade" }).notNull(),
  code: text("code").default("TP-1").notNull(),
  description: text("description").notNull(),
  sortOrder: integer("sort_order").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow()
});
var teachingAssignments = pgTable(
  "teaching_assignments",
  {
    id: serial("id").primaryKey(),
    schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }).notNull(),
    memberId: integer("member_id").references(() => schoolMembers.id, { onDelete: "cascade" }).notNull(),
    subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "cascade" }).notNull(),
    classId: integer("class_id").references(() => classes.id, { onDelete: "cascade" }).notNull()
  },
  (table) => [
    uniqueIndex("teaching_assignments_unique_idx").on(
      table.memberId,
      table.subjectId,
      table.classId
    )
  ]
);
var grades = pgTable(
  "grades",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
    schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }),
    studentId: integer("student_id").references(() => students.id, { onDelete: "cascade" }).notNull(),
    subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "cascade" }).notNull(),
    formativeScore: integer("formative_score").default(0).notNull(),
    midtermScore: integer("midterm_score").default(0).notNull(),
    finalExamScore: integer("final_exam_score").default(0).notNull(),
    finalScore: integer("final_score").default(0).notNull(),
    predicate: text("predicate").default("B").notNull(),
    competencyAchieved: text("competency_achieved").default("").notNull(),
    competencyNeedsHelp: text("competency_needs_help").default("").notNull(),
    tpScores: text("tp_scores").default("{}").notNull(),
    achievedTpIds: text("achieved_tp_ids").default("[]").notNull(),
    needsHelpTpIds: text("needs_help_tp_ids").default("[]").notNull(),
    updatedAt: timestamp("updated_at").defaultNow()
  },
  (table) => [
    uniqueIndex("grades_student_subject_idx").on(table.studentId, table.subjectId)
  ]
);
var extracurricularActivities = pgTable(
  "extracurricular_activities",
  {
    id: serial("id").primaryKey(),
    schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }).notNull(),
    name: text("name").notNull(),
    coachMemberId: integer("coach_member_id").references(() => schoolMembers.id, {
      onDelete: "set null"
    }),
    description: text("description").default("").notNull(),
    sortOrder: integer("sort_order").default(1).notNull(),
    createdAt: timestamp("created_at").defaultNow()
  },
  (table) => [
    uniqueIndex("extracurricular_activities_school_name_idx").on(
      table.schoolId,
      table.name
    )
  ]
);
var extracurriculars = pgTable("extracurriculars", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }),
  studentId: integer("student_id").references(() => students.id, { onDelete: "cascade" }).notNull(),
  activityId: integer("activity_id").references(() => extracurricularActivities.id, {
    onDelete: "set null"
  }),
  activityName: text("activity_name").notNull(),
  predicate: text("predicate").notNull(),
  description: text("description").notNull()
});
var kokurikulerActivities = pgTable(
  "kokurikuler_activities",
  {
    id: serial("id").primaryKey(),
    schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }).notNull(),
    activityForm: text("activity_form").default("Pembelajaran Kolaboratif Lintas Disiplin Ilmu").notNull(),
    name: text("name").notNull(),
    coachMemberId: integer("coach_member_id").references(() => schoolMembers.id, {
      onDelete: "set null"
    }),
    description: text("description").default("").notNull(),
    sortOrder: integer("sort_order").default(1).notNull(),
    createdAt: timestamp("created_at").defaultNow()
  },
  (table) => [
    uniqueIndex("kokurikuler_activities_school_name_idx").on(
      table.schoolId,
      table.name
    )
  ]
);
var kokurikulerEntries = pgTable("kokurikuler_entries", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }).notNull(),
  studentId: integer("student_id").references(() => students.id, { onDelete: "cascade" }).notNull(),
  activityId: integer("activity_id").references(() => kokurikulerActivities.id, {
    onDelete: "set null"
  }),
  activityForm: text("activity_form").default("").notNull(),
  activityName: text("activity_name").notNull(),
  predicate: text("predicate").default("Baik").notNull(),
  description: text("description").default("").notNull(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var semesterBackups = pgTable("semester_backups", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id").references(() => schools.id, { onDelete: "cascade" }).notNull(),
  academicYear: text("academic_year").notNull(),
  semester: text("semester").notNull(),
  label: text("label").default("").notNull(),
  studentsCount: integer("students_count").default(0).notNull(),
  subjectsCount: integer("subjects_count").default(0).notNull(),
  gradesCount: integer("grades_count").default(0).notNull(),
  extracurricularsCount: integer("extracurriculars_count").default(0).notNull(),
  payloadJson: text("payload_json").notNull(),
  createdByEmail: text("created_by_email").default("").notNull(),
  createdAt: timestamp("created_at").defaultNow()
});
var usersRelations = relations(users, ({ one, many }) => ({
  schoolSettings: one(schoolSettings),
  memberships: many(schoolMembers)
}));
var schoolsRelations = relations(schools, ({ many }) => ({
  members: many(schoolMembers),
  majors: many(schoolMajors),
  classes: many(classes),
  students: many(students),
  alumni: many(alumni),
  subjects: many(subjects),
  extracurricularActivities: many(extracurricularActivities),
  kokurikulerActivities: many(kokurikulerActivities),
  kokurikulerEntries: many(kokurikulerEntries),
  semesterBackups: many(semesterBackups)
}));
var schoolMajorsRelations = relations(schoolMajors, ({ one, many }) => ({
  school: one(schools, {
    fields: [schoolMajors.schoolId],
    references: [schools.id]
  }),
  classes: many(classes)
}));
var schoolMembersRelations = relations(schoolMembers, ({ one, many }) => ({
  school: one(schools, {
    fields: [schoolMembers.schoolId],
    references: [schools.id]
  }),
  user: one(users, {
    fields: [schoolMembers.userId],
    references: [users.id]
  }),
  homeroomClasses: many(classes),
  teachingAssignments: many(teachingAssignments),
  coachedActivities: many(extracurricularActivities)
}));
var classesRelations = relations(classes, ({ one, many }) => ({
  school: one(schools, {
    fields: [classes.schoolId],
    references: [schools.id]
  }),
  majorObj: one(schoolMajors, {
    fields: [classes.majorId],
    references: [schoolMajors.id]
  }),
  homeroomMember: one(schoolMembers, {
    fields: [classes.homeroomMemberId],
    references: [schoolMembers.id]
  }),
  students: many(students),
  teachingAssignments: many(teachingAssignments)
}));
var teachingAssignmentsRelations = relations(teachingAssignments, ({ one }) => ({
  school: one(schools, {
    fields: [teachingAssignments.schoolId],
    references: [schools.id]
  }),
  member: one(schoolMembers, {
    fields: [teachingAssignments.memberId],
    references: [schoolMembers.id]
  }),
  subject: one(subjects, {
    fields: [teachingAssignments.subjectId],
    references: [subjects.id]
  }),
  classObj: one(classes, {
    fields: [teachingAssignments.classId],
    references: [classes.id]
  })
}));
var schoolSettingsRelations = relations(schoolSettings, ({ one }) => ({
  user: one(users, {
    fields: [schoolSettings.userId],
    references: [users.id]
  }),
  school: one(schools, {
    fields: [schoolSettings.schoolId],
    references: [schools.id]
  })
}));
var studentsRelations = relations(students, ({ one, many }) => ({
  school: one(schools, {
    fields: [students.schoolId],
    references: [schools.id]
  }),
  classObj: one(classes, {
    fields: [students.classId],
    references: [classes.id]
  }),
  grades: many(grades),
  extracurriculars: many(extracurriculars)
}));
var subjectsRelations = relations(subjects, ({ one, many }) => ({
  school: one(schools, {
    fields: [subjects.schoolId],
    references: [schools.id]
  }),
  grades: many(grades),
  teachingAssignments: many(teachingAssignments),
  learningCompetencies: many(learningCompetencies),
  learningObjectives: many(learningObjectives)
}));
var learningCompetenciesRelations = relations(learningCompetencies, ({ one, many }) => ({
  school: one(schools, {
    fields: [learningCompetencies.schoolId],
    references: [schools.id]
  }),
  subject: one(subjects, {
    fields: [learningCompetencies.subjectId],
    references: [subjects.id]
  }),
  objectives: many(learningObjectives)
}));
var learningObjectivesRelations = relations(learningObjectives, ({ one }) => ({
  school: one(schools, {
    fields: [learningObjectives.schoolId],
    references: [schools.id]
  }),
  subject: one(subjects, {
    fields: [learningObjectives.subjectId],
    references: [subjects.id]
  }),
  competency: one(learningCompetencies, {
    fields: [learningObjectives.competencyId],
    references: [learningCompetencies.id]
  })
}));
var gradesRelations = relations(grades, ({ one }) => ({
  student: one(students, {
    fields: [grades.studentId],
    references: [students.id]
  }),
  subject: one(subjects, {
    fields: [grades.subjectId],
    references: [subjects.id]
  })
}));
var extracurricularActivitiesRelations = relations(
  extracurricularActivities,
  ({ one, many }) => ({
    school: one(schools, {
      fields: [extracurricularActivities.schoolId],
      references: [schools.id]
    }),
    coachMember: one(schoolMembers, {
      fields: [extracurricularActivities.coachMemberId],
      references: [schoolMembers.id]
    }),
    entries: many(extracurriculars)
  })
);
var extracurricularsRelations = relations(extracurriculars, ({ one }) => ({
  student: one(students, {
    fields: [extracurriculars.studentId],
    references: [students.id]
  }),
  activity: one(extracurricularActivities, {
    fields: [extracurriculars.activityId],
    references: [extracurricularActivities.id]
  })
}));
var semesterBackupsRelations = relations(semesterBackups, ({ one }) => ({
  school: one(schools, {
    fields: [semesterBackups.schoolId],
    references: [schools.id]
  })
}));
var kokurikulerActivitiesRelations = relations(
  kokurikulerActivities,
  ({ one, many }) => ({
    school: one(schools, {
      fields: [kokurikulerActivities.schoolId],
      references: [schools.id]
    }),
    coachMember: one(schoolMembers, {
      fields: [kokurikulerActivities.coachMemberId],
      references: [schoolMembers.id]
    }),
    entries: many(kokurikulerEntries)
  })
);
var kokurikulerEntriesRelations = relations(kokurikulerEntries, ({ one }) => ({
  school: one(schools, {
    fields: [kokurikulerEntries.schoolId],
    references: [schools.id]
  }),
  student: one(students, {
    fields: [kokurikulerEntries.studentId],
    references: [students.id]
  }),
  activity: one(kokurikulerActivities, {
    fields: [kokurikulerEntries.activityId],
    references: [kokurikulerActivities.id]
  })
}));

// src/db/index.ts
function createPoolFromDatabaseUrl(rawUrl) {
  const isLocal = rawUrl.includes("localhost") || rawUrl.includes("127.0.0.1");
  let cleanUrl = rawUrl;
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.delete("sslmode");
    cleanUrl = parsed.toString();
  } catch {
    cleanUrl = rawUrl;
  }
  return new Pool({
    connectionString: cleanUrl,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 10,
    connectionTimeoutMillis: 15e3
  });
}
var createPool = () => {
  if (!global._postgresPool) {
    const databaseUrl = process.env.DATABASE_URL;
    global._postgresPool = databaseUrl ? createPoolFromDatabaseUrl(databaseUrl) : new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      connectionTimeoutMillis: 15e3
    });
    global._postgresPool.on("error", (err) => {
      console.error("Unexpected error on idle SQL pool client:", err);
    });
  }
  return global._postgresPool;
};
var pool = createPool();
var db = drizzle(pool, { schema: schema_exports });

// src/db/repository.ts
var DEFAULT_KOKURIKULER_ACTIVITIES = [
  {
    activityForm: "Pembelajaran Kolaboratif Lintas Disiplin Ilmu",
    name: "Proyek Kokurikuler Lintas Mata Pelajaran",
    description: "Mengintegrasikan pemahaman lintas mata pelajaran melalui proyek kolaboratif kontekstual dan bermakna.",
    sortOrder: 1
  },
  {
    activityForm: "Gerakan 7 Kebiasaan Anak Indonesia Hebat (7KAIH)",
    name: "Pembiasaan 7 Kebiasaan Anak Indonesia Hebat",
    description: "Membiasakan bangun pagi, beribadah, berolahraga, makan sehat & bergizi, gemar belajar, bermasyarakat, dan tidur cepat.",
    sortOrder: 2
  },
  {
    activityForm: "Cara Lainnya (Proyek / Budaya Sekolah)",
    name: "Penguatan Budaya Sekolah & Profil Lulusan",
    description: "Kegiatan kokurikuler terstruktur berbasis budaya positif sekolah, literasi, numerasi, dan penguatan karakter.",
    sortOrder: 3
  }
];
function normalizeSubjectCategoryValue(category) {
  const trimmed = String(category ?? "").trim();
  if (!trimmed) return "Kelompok A (Umum)";
  const lower = trimmed.toLowerCase();
  if (lower === "kelompok b (pilihan)" || lower === "kelompok b pilihan" || lower === "kelompok b (kejuruan)" || lower === "kelompok b (konsentrasi keahlian)" || lower === "kelompok b konsentrasi keahlian") {
    return "Kelompok B (Konsentrasi Keahlian)";
  }
  return trimmed;
}
function sanitizeImageUrl(raw) {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Link gambar harus menggunakan protokol http:// atau https://.");
    }
    return trimmed;
  } catch {
    throw new Error("Format link gambar tidak valid. Salin link Google Drive yang diawali https://.");
  }
}
function sanitizeAvatarUrl(raw) {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    if (trimmed.length > 45e4) {
      throw new Error("Ukuran foto terlalu besar. Gunakan gambar maksimal ~300 KB.");
    }
    return trimmed;
  }
  return sanitizeImageUrl(trimmed);
}
function sanitizeLoginSlidesJson(raw) {
  if (raw === void 0 || raw === null) return "[]";
  let parsed = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return "[]";
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error("Format daftar slideshow login tidak valid.");
    }
  }
  if (!Array.isArray(parsed)) {
    throw new Error("Format daftar slideshow login harus berupa daftar slide.");
  }
  const cleaned = [];
  for (let i = 0; i < parsed.length && cleaned.length < 8; i++) {
    const row = parsed[i];
    if (!row || typeof row !== "object") continue;
    const item = row;
    const title = typeof item.title === "string" ? item.title.trim().slice(0, 120) : "";
    const description = typeof item.description === "string" ? item.description.trim().slice(0, 300) : "";
    const imageUrl = typeof item.imageUrl === "string" ? sanitizeImageUrl(item.imageUrl) : "";
    if (!title && !description && !imageUrl) continue;
    cleaned.push({
      id: typeof item.id === "string" && item.id.trim() ? item.id.trim().slice(0, 40) : `slide-${i + 1}`,
      title: title || `Slide ${cleaned.length + 1}`,
      description,
      imageUrl
    });
  }
  return JSON.stringify(cleaned);
}
function computePredicate(score, _kktp = 75) {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 75) return "C";
  return "D";
}
function generateCompetencyText(studentName, score, _kktp, subjectName, highTpl, lowTpl) {
  const firstName = studentName.trim().split(" ")[0] || studentName;
  const high = highTpl.trim() || `memahami konsep inti dan menerapkan materi ${subjectName} dengan baik`;
  const low = lowTpl.trim() || `menyelesaikan soal pemecahan masalah kompleks pada mata pelajaran ${subjectName}`;
  if (score < 75) {
    return {
      achieved: `Mulai menunjukkan pemahaman dasar pada ${subjectName}, namun capaian belum tuntas (< 75).`,
      needsHelp: `Perlu bimbingan dan pendampingan intensif dalam ${low}.`
    };
  }
  if (score <= 79) {
    return {
      achieved: `Menunjukkan penguasaan yang cukup dalam ${high}.`,
      needsHelp: `Perlu penguatan dan latihan mandiri lebih lanjut dalam ${low}.`
    };
  }
  if (score <= 89) {
    return {
      achieved: `Menunjukkan penguasaan yang baik dalam ${high}.`,
      needsHelp: `${firstName} perlu pengayaan pada materi lanjutan ${subjectName} untuk mencapai predikat sangat baik.`
    };
  }
  return {
    achieved: `Menunjukkan penguasaan yang sangat baik dalam ${high}.`,
    needsHelp: `${firstName} perlu mempertahankan prestasi dan melanjutkan pengayaan pada ${subjectName}.`
  };
}
async function migrateLegacyWorkspaceIfNeeded(user) {
  const legacySettingsRows = await db.select().from(schoolSettings).where(eq(schoolSettings.userId, user.id)).limit(1);
  if (legacySettingsRows.length === 0) return null;
  const legacySettings = legacySettingsRows[0];
  return await db.transaction(async (tx) => {
    const [createdSchool] = await tx.insert(schools).values({
      name: legacySettings.schoolName || "Sekolah Nusantara",
      ownerUserId: user.id
    }).returning();
    const [ownerMember] = await tx.insert(schoolMembers).values({
      schoolId: createdSchool.id,
      userId: user.id,
      email: user.email.trim().toLowerCase(),
      name: user.name || legacySettings.homeroomTeacherName || "Admin Sekolah",
      nip: legacySettings.homeroomTeacherNip || "",
      isAdmin: true
    }).returning();
    const existingStudents = await tx.select().from(students).where(eq(students.userId, user.id));
    const classOrder = ["X", "XI", "XII"];
    const distinctLegacyClassNames = [
      ...new Set(existingStudents.map((s) => s.className.trim()).filter(Boolean))
    ];
    const classDefs = [];
    if (distinctLegacyClassNames.length > 0) {
      distinctLegacyClassNames.forEach((cname, i) => {
        const phase = cname.startsWith("X") && !cname.startsWith("XI") ? "Fase E" : "Fase F";
        classDefs.push({ name: cname, phase, sortOrder: i + 1 });
      });
    }
    for (const stdName of classOrder) {
      const hasSimilar = classDefs.some(
        (c) => c.name === stdName || c.name.startsWith(`${stdName}-`)
      );
      if (!hasSimilar) {
        classDefs.push({
          name: stdName,
          phase: stdName === "X" ? "Fase E" : "Fase F",
          sortOrder: classDefs.length + 1
        });
      }
    }
    const insertedClasses = await tx.insert(classes).values(
      classDefs.map((c) => ({
        schoolId: createdSchool.id,
        name: c.name,
        phase: c.phase,
        homeroomMemberId: ownerMember.id,
        sortOrder: c.sortOrder
      }))
    ).returning();
    const classMap = /* @__PURE__ */ new Map();
    insertedClasses.forEach((c) => classMap.set(c.name, c.id));
    await tx.update(schoolSettings).set({ schoolId: createdSchool.id }).where(eq(schoolSettings.id, legacySettings.id));
    for (const st of existingStudents) {
      const targetClassId = classMap.get(st.className.trim()) ?? insertedClasses[0]?.id ?? null;
      await tx.update(students).set({ schoolId: createdSchool.id, classId: targetClassId }).where(eq(students.id, st.id));
    }
    await tx.update(subjects).set({ schoolId: createdSchool.id }).where(eq(subjects.userId, user.id));
    await tx.update(grades).set({ schoolId: createdSchool.id }).where(eq(grades.userId, user.id));
    await tx.update(extracurriculars).set({ schoolId: createdSchool.id }).where(eq(extracurriculars.userId, user.id));
    const existingSubjects = await tx.select({ id: subjects.id }).from(subjects).where(eq(subjects.userId, user.id));
    const assignmentRows = [];
    for (const sub of existingSubjects) {
      for (const cls of insertedClasses) {
        assignmentRows.push({
          schoolId: createdSchool.id,
          memberId: ownerMember.id,
          subjectId: sub.id,
          classId: cls.id
        });
      }
    }
    if (assignmentRows.length > 0) {
      await tx.insert(teachingAssignments).values(assignmentRows);
    }
    return { schoolId: createdSchool.id, member: ownerMember };
  });
}
async function seedFreshSchoolWorkspace(user) {
  return await db.transaction(async (tx) => {
    const [createdSchool] = await tx.insert(schools).values({
      name: "SMK Negeri 1 Nusantara",
      ownerUserId: user.id
    }).returning();
    const [ownerMember] = await tx.insert(schoolMembers).values({
      schoolId: createdSchool.id,
      userId: user.id,
      email: user.email.trim().toLowerCase(),
      name: user.name || "Admin / Wali Kelas",
      nip: "19860921 201101 2 014",
      isAdmin: true
    }).returning();
    await tx.insert(schoolSettings).values({
      userId: user.id,
      schoolId: createdSchool.id,
      schoolName: "SMK Negeri 1 Nusantara",
      npsn: "20104512",
      address: "Jl. Pendidikan Raya No. 48, Kebayoran Baru, Jakarta Selatan",
      academicYear: "2026/2027",
      semester: "Ganjil",
      className: "X",
      phase: "Fase E",
      principalName: "Drs. H. Ahmad Fauzi, M.Pd.",
      principalNip: "19680412 199403 1 007",
      homeroomTeacherName: user.name || "Siti Aminah, S.Pd.",
      homeroomTeacherNip: "19860921 201101 2 014",
      reportCity: "Jakarta",
      reportDate: "18 Desember 2026",
      portalEnabled: true
    });
    const [defaultMajor] = await tx.insert(schoolMajors).values({
      schoolId: createdSchool.id,
      code: "TKJ",
      name: "Teknik Komputer dan Jaringan",
      sortOrder: 1
    }).returning();
    const insertedClasses = await tx.insert(classes).values([
      { schoolId: createdSchool.id, name: "X", majorId: defaultMajor.id, major: defaultMajor.name, phase: "Fase E", homeroomMemberId: ownerMember.id, sortOrder: 1 },
      { schoolId: createdSchool.id, name: "XI", majorId: defaultMajor.id, major: defaultMajor.name, phase: "Fase F", homeroomMemberId: ownerMember.id, sortOrder: 2 },
      { schoolId: createdSchool.id, name: "XII", majorId: defaultMajor.id, major: defaultMajor.name, phase: "Fase F", homeroomMemberId: ownerMember.id, sortOrder: 3 }
    ]).returning();
    const classByName = new Map(insertedClasses.map((c) => [c.name, c]));
    const subjectSeeds = [
      {
        code: "PABP",
        name: "Pendidikan Agama dan Budi Pekerti",
        category: "Kelompok A (Umum)",
        kktp: 75,
        teacherName: "H. Muhammad Ridwan, S.Ag.",
        sortOrder: 1,
        tpHighTemplate: "menerapkan nilai akhlak mulia dan toleransi dalam kehidupan sehari-hari",
        tpLowTemplate: "menganalisis keterkaitan dalil dengan studi kasus etika modern"
      },
      {
        code: "PPKN",
        name: "Pendidikan Pancasila",
        category: "Kelompok A (Umum)",
        kktp: 75,
        teacherName: "Rina Kusuma, S.Pd.",
        sortOrder: 2,
        tpHighTemplate: "menganalisis hak dan kewajiban warga negara serta nilai Pancasila",
        tpLowTemplate: "mengevaluasi studi kasus penegakan hukum dan demokrasi"
      },
      {
        code: "BIND",
        name: "Bahasa Indonesia",
        category: "Kelompok A (Umum)",
        kktp: 75,
        teacherName: "Dra. Endang Lestari",
        sortOrder: 3,
        tpHighTemplate: "mengidentifikasi struktur teks laporan dan menyusun teks eksposisi secara logis",
        tpLowTemplate: "menyunting kaidah kebahasaan dan kohesi paragraf argumentatif"
      },
      {
        code: "MTK",
        name: "Matematika",
        category: "Kelompok A (Umum)",
        kktp: 75,
        teacherName: "Budi Santoso, M.Pd.",
        sortOrder: 4,
        tpHighTemplate: "menyelesaikan operasi aljabar, fungsi, dan pemodelan matematis",
        tpLowTemplate: "memodelkan masalah kontekstual ke dalam bentuk persamaan"
      },
      {
        code: "BING",
        name: "Bahasa Inggris",
        category: "Kelompok A (Umum)",
        kktp: 75,
        teacherName: "Nadia Putri, S.Pd.",
        sortOrder: 5,
        tpHighTemplate: "memahami teks deskriptif dan berkomunikasi secara lisan dengan runtut",
        tpLowTemplate: "menggunakan variasi tata bahasa dalam penulisan esai"
      },
      {
        code: "INF",
        name: "Informatika",
        category: "Kelompok B (Konsentrasi Keahlian)",
        kktp: 78,
        teacherName: "Rizky Pratama, S.Kom.",
        sortOrder: 6,
        tpHighTemplate: "merancang algoritma berpikir komputasional dan analisis data terstruktur",
        tpLowTemplate: "melakukan debugging logika percabangan dan perulangan program"
      }
    ];
    const insertedSubjects = await tx.insert(subjects).values(subjectSeeds.map((s) => ({ ...s, userId: user.id, schoolId: createdSchool.id }))).returning();
    const assignmentRows = [];
    for (const sub of insertedSubjects) {
      for (const cls of insertedClasses) {
        assignmentRows.push({
          schoolId: createdSchool.id,
          memberId: ownerMember.id,
          subjectId: sub.id,
          classId: cls.id
        });
      }
    }
    await tx.insert(teachingAssignments).values(assignmentRows);
    for (const sub of insertedSubjects) {
      const [cp1, cp2] = await tx.insert(learningCompetencies).values([
        {
          schoolId: createdSchool.id,
          subjectId: sub.id,
          element: "Pemahaman Konsep & Dasar Keahlian",
          code: "CP-1",
          phase: "Fase E",
          description: `Peserta didik mampu memahami konsep inti dan ${sub.tpHighTemplate || `menguasai dasar-dasar ${sub.name}`}.`,
          sortOrder: 1
        },
        {
          schoolId: createdSchool.id,
          subjectId: sub.id,
          element: "Analisis & Penerapan Praktik",
          code: "CP-2",
          phase: "Fase F",
          description: `Peserta didik mampu menganalisis dan ${sub.tpLowTemplate || `memecahkan persoalan lanjutan ${sub.name}`}.`,
          sortOrder: 2
        }
      ]).returning();
      await tx.insert(learningObjectives).values([
        {
          schoolId: createdSchool.id,
          subjectId: sub.id,
          competencyId: cp1.id,
          code: "TP-1.1",
          description: sub.tpHighTemplate || `memahami konsep utama pada mata pelajaran ${sub.name}`,
          sortOrder: 1
        },
        {
          schoolId: createdSchool.id,
          subjectId: sub.id,
          competencyId: cp1.id,
          code: "TP-1.2",
          description: `menerapkan pemahaman konsep ${sub.name} dalam latihan terstruktur`,
          sortOrder: 2
        },
        {
          schoolId: createdSchool.id,
          subjectId: sub.id,
          competencyId: cp2.id,
          code: "TP-2.1",
          description: sub.tpLowTemplate || `menganalisis studi kasus kompleks pada ${sub.name}`,
          sortOrder: 1
        }
      ]);
    }
    const studentSeeds = [
      { nis: "260101", nisn: "0094128801", fullName: "Aditya Pratama Wijaya", gender: "L", className: "X", birthPlace: "Jakarta", birthDate: "2010-03-14", religion: "Islam", parentName: "Hendra Wijaya", address: "Jl. Melati No. 12", accessCode: "ADIT26", isPublished: true },
      { nis: "260102", nisn: "0094128802", fullName: "Alya Rahmawati Putri", gender: "P", className: "X", birthPlace: "Bandung", birthDate: "2010-07-22", religion: "Islam", parentName: "Bambang Suryadi", address: "Jl. Kemang No. 7", accessCode: "ALYA26", isPublished: true },
      { nis: "250201", nisn: "0084128803", fullName: "Bagas Kurniawan", gender: "L", className: "XI", birthPlace: "Surabaya", birthDate: "2009-01-09", religion: "Islam", parentName: "Slamet Riyadi", address: "Jl. Fatmawati No. 31", accessCode: "BAGS26", isPublished: false },
      { nis: "250202", nisn: "0084128804", fullName: "Clarissa Natalia Tanoto", gender: "P", className: "XI", birthPlace: "Jakarta", birthDate: "2009-12-03", religion: "Kristen", parentName: "Andreas Tanoto", address: "Jl. Dharmawangsa No. 9", accessCode: "CLAR26", isPublished: true },
      { nis: "240301", nisn: "0074128805", fullName: "Dimas Arya Saputra", gender: "L", className: "XII", birthPlace: "Semarang", birthDate: "2008-05-18", religion: "Islam", parentName: "Yudi Saputra", address: "Jl. Radio Dalam No. 19", accessCode: "DIMS26", isPublished: false },
      { nis: "240302", nisn: "0074128806", fullName: "Fathimah Az-Zahra", gender: "P", className: "XII", birthPlace: "Yogyakarta", birthDate: "2008-09-27", religion: "Islam", parentName: "Ahmad Zaki", address: "Jl. Cipete Raya No. 45", accessCode: "FATH26", isPublished: true }
    ];
    const insertedStudents = await tx.insert(students).values(
      studentSeeds.map((st) => ({
        ...st,
        userId: user.id,
        schoolId: createdSchool.id,
        classId: classByName.get(st.className)?.id ?? insertedClasses[0].id,
        sickDays: 1,
        permitDays: 0,
        absentDays: 0,
        homeroomNote: "Menunjukkan sikap belajar yang baik dan aktif berpartisipasi selama pembelajaran.",
        promotionStatus: st.className === "XII" ? "Lulus" : "Naik ke Kelas Berikutnya"
      }))
    ).returning();
    const gradeRows = [];
    insertedStudents.forEach((student, sIdx) => {
      insertedSubjects.forEach((subject, subIdx) => {
        const finalScore = Math.min(97, 80 + (sIdx * 3 + subIdx * 2) % 15);
        const predicate = computePredicate(finalScore, subject.kktp);
        const { achieved, needsHelp } = generateCompetencyText(
          student.fullName,
          finalScore,
          subject.kktp,
          subject.name,
          subject.tpHighTemplate,
          subject.tpLowTemplate
        );
        gradeRows.push({
          userId: user.id,
          schoolId: createdSchool.id,
          studentId: student.id,
          subjectId: subject.id,
          formativeScore: Math.min(100, finalScore + 1),
          midtermScore: Math.max(60, finalScore - 2),
          finalExamScore: finalScore,
          finalScore,
          predicate,
          competencyAchieved: achieved,
          competencyNeedsHelp: needsHelp
        });
      });
    });
    await tx.insert(grades).values(gradeRows);
    const insertedActivities = await tx.insert(extracurricularActivities).values([
      {
        schoolId: createdSchool.id,
        name: "Pendidikan Kepramukaan",
        coachMemberId: ownerMember.id,
        description: "Pembentukan karakter, kedisiplinan, dan kepemimpinan siswa.",
        sortOrder: 1
      },
      {
        schoolId: createdSchool.id,
        name: "Paskibra",
        coachMemberId: null,
        description: "Latihan baris-berbaris, kedisiplinan, dan tata upacara bendera.",
        sortOrder: 2
      },
      {
        schoolId: createdSchool.id,
        name: "Palang Merah Remaja (PMR)",
        coachMemberId: null,
        description: "Pelatihan pertolongan pertama, kepedulian sosial, dan UKS.",
        sortOrder: 3
      }
    ]).returning();
    const pramukaId = insertedActivities[0]?.id ?? null;
    await tx.insert(extracurriculars).values(
      insertedStudents.map((st) => ({
        userId: user.id,
        schoolId: createdSchool.id,
        studentId: st.id,
        activityId: pramukaId,
        activityName: "Pendidikan Kepramukaan",
        predicate: "Sangat Baik",
        description: "Aktif mengikuti latihan rutin dan kegiatan kepramukaan sekolah."
      }))
    );
    const insertedKokurikulerActivities = await tx.insert(kokurikulerActivities).values(
      DEFAULT_KOKURIKULER_ACTIVITIES.map((k) => ({
        schoolId: createdSchool.id,
        activityForm: k.activityForm,
        name: k.name,
        coachMemberId: k.sortOrder === 1 ? ownerMember.id : null,
        description: k.description,
        sortOrder: k.sortOrder
      }))
    ).returning();
    if (insertedKokurikulerActivities.length > 0) {
      const kokuSeedEntries = [];
      for (const st of insertedStudents) {
        for (const kAct of insertedKokurikulerActivities) {
          kokuSeedEntries.push({
            schoolId: createdSchool.id,
            studentId: st.id,
            activityId: kAct.id,
            activityForm: kAct.activityForm,
            activityName: kAct.name,
            predicate: "Baik",
            description: `Berpartisipasi aktif dalam kegiatan ${kAct.name} (${kAct.activityForm}).`
          });
        }
      }
      if (kokuSeedEntries.length > 0) {
        await tx.insert(kokurikulerEntries).values(kokuSeedEntries);
      }
    }
    return { schoolId: createdSchool.id, member: ownerMember };
  });
}
async function getOrCreateUserContext(uid, email, name) {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const result = await db.insert(users).values({ uid, email: cleanEmail, name }).onConflictDoUpdate({
      target: users.uid,
      set: { email: cleanEmail, name }
    }).returning();
    const user = result[0];
    let memberRows = await db.select().from(schoolMembers).where(eq(schoolMembers.userId, user.id)).limit(1);
    if (memberRows.length === 0 && cleanEmail) {
      const invitedRows = await db.select().from(schoolMembers).where(eq(schoolMembers.email, cleanEmail)).limit(1);
      if (invitedRows.length > 0) {
        const [bound] = await db.update(schoolMembers).set({ userId: user.id }).where(eq(schoolMembers.id, invitedRows[0].id)).returning();
        memberRows = [bound];
      }
    }
    let schoolId;
    let member;
    if (memberRows.length > 0) {
      member = memberRows[0];
      schoolId = member.schoolId;
    } else {
      const migrated = await migrateLegacyWorkspaceIfNeeded(user);
      if (migrated) {
        schoolId = migrated.schoolId;
        member = migrated.member;
      } else {
        const seeded = await seedFreshSchoolWorkspace(user);
        schoolId = seeded.schoolId;
        member = seeded.member;
      }
    }
    const [homeroomRows, assignmentRows, coachedRows, coachedKokuRows] = await Promise.all([
      db.select({ id: classes.id }).from(classes).where(and(eq(classes.schoolId, schoolId), eq(classes.homeroomMemberId, member.id))),
      db.select({
        subjectId: teachingAssignments.subjectId,
        classId: teachingAssignments.classId
      }).from(teachingAssignments).where(
        and(
          eq(teachingAssignments.schoolId, schoolId),
          eq(teachingAssignments.memberId, member.id)
        )
      ),
      db.select({ id: extracurricularActivities.id }).from(extracurricularActivities).where(
        and(
          eq(extracurricularActivities.schoolId, schoolId),
          eq(extracurricularActivities.coachMemberId, member.id)
        )
      ),
      db.select({ id: kokurikulerActivities.id }).from(kokurikulerActivities).where(
        and(
          eq(kokurikulerActivities.schoolId, schoolId),
          eq(kokurikulerActivities.coachMemberId, member.id)
        )
      )
    ]);
    return {
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        name: user.name
      },
      schoolId,
      member: {
        id: member.id,
        email: member.email,
        name: member.name,
        nip: member.nip,
        signatureUrl: member.signatureUrl,
        avatarUrl: member.avatarUrl || "",
        isAdmin: member.isAdmin
      },
      homeroomClassIds: homeroomRows.map((c) => c.id),
      assignments: assignmentRows,
      coachedActivityIds: coachedRows.map((a) => a.id),
      coachedKokurikulerIds: coachedKokuRows.map((k) => k.id)
    };
  } catch (error) {
    console.error("Failed to getOrCreateUserContext:", error);
    throw new Error("Gagal menyiapkan akses pengguna di database.", { cause: error });
  }
}
async function getWorkspaceData(ctx) {
  try {
    const [
      settingsRows,
      rawMajorRows,
      classRows,
      memberRows,
      assignmentRows,
      studentRows,
      subjectRows,
      cpRows,
      tpRows,
      gradeRows,
      rawActivityRows,
      extraRows,
      rawKokurikulerActivityRows,
      kokurikulerEntryRows,
      semesterBackupRows,
      alumniRows
    ] = await Promise.all([
      db.select().from(schoolSettings).where(eq(schoolSettings.schoolId, ctx.schoolId)).limit(1),
      db.select().from(schoolMajors).where(eq(schoolMajors.schoolId, ctx.schoolId)).orderBy(asc(schoolMajors.sortOrder), asc(schoolMajors.id)),
      db.select().from(classes).where(eq(classes.schoolId, ctx.schoolId)).orderBy(asc(classes.sortOrder), asc(classes.id)),
      db.select().from(schoolMembers).where(eq(schoolMembers.schoolId, ctx.schoolId)).orderBy(asc(schoolMembers.name)),
      db.select().from(teachingAssignments).where(eq(teachingAssignments.schoolId, ctx.schoolId)),
      db.select().from(students).where(eq(students.schoolId, ctx.schoolId)).orderBy(asc(students.className), asc(students.fullName)),
      db.select().from(subjects).where(eq(subjects.schoolId, ctx.schoolId)).orderBy(asc(subjects.sortOrder), asc(subjects.id)),
      db.select().from(learningCompetencies).where(eq(learningCompetencies.schoolId, ctx.schoolId)).orderBy(asc(learningCompetencies.sortOrder), asc(learningCompetencies.id)),
      db.select().from(learningObjectives).where(eq(learningObjectives.schoolId, ctx.schoolId)).orderBy(asc(learningObjectives.sortOrder), asc(learningObjectives.id)),
      db.select().from(grades).where(eq(grades.schoolId, ctx.schoolId)),
      db.select().from(extracurricularActivities).where(eq(extracurricularActivities.schoolId, ctx.schoolId)).orderBy(asc(extracurricularActivities.sortOrder), asc(extracurricularActivities.id)),
      db.select().from(extracurriculars).where(eq(extracurriculars.schoolId, ctx.schoolId)).orderBy(asc(extracurriculars.id)),
      db.select().from(kokurikulerActivities).where(eq(kokurikulerActivities.schoolId, ctx.schoolId)).orderBy(asc(kokurikulerActivities.sortOrder), asc(kokurikulerActivities.id)),
      db.select().from(kokurikulerEntries).where(eq(kokurikulerEntries.schoolId, ctx.schoolId)).orderBy(asc(kokurikulerEntries.id)),
      ctx.member.isAdmin || ctx.homeroomClassIds.length > 0 ? db.select({
        id: semesterBackups.id,
        schoolId: semesterBackups.schoolId,
        academicYear: semesterBackups.academicYear,
        semester: semesterBackups.semester,
        label: semesterBackups.label,
        studentsCount: semesterBackups.studentsCount,
        subjectsCount: semesterBackups.subjectsCount,
        gradesCount: semesterBackups.gradesCount,
        extracurricularsCount: semesterBackups.extracurricularsCount,
        payloadJson: semesterBackups.payloadJson,
        createdByEmail: semesterBackups.createdByEmail,
        createdAt: semesterBackups.createdAt
      }).from(semesterBackups).where(eq(semesterBackups.schoolId, ctx.schoolId)).orderBy(desc(semesterBackups.createdAt), desc(semesterBackups.id)) : Promise.resolve([]),
      ctx.member.isAdmin ? db.select().from(alumni).where(eq(alumni.schoolId, ctx.schoolId)).orderBy(desc(alumni.graduationYear), asc(alumni.lastClassName), asc(alumni.fullName)) : Promise.resolve([])
    ]);
    let majorRows = rawMajorRows;
    if (majorRows.length === 0) {
      const existingClassMajors = [
        ...new Set(classRows.map((c) => c.major.trim()).filter(Boolean))
      ];
      if (existingClassMajors.length > 0) {
        majorRows = await db.insert(schoolMajors).values(
          existingClassMajors.map((mName, idx) => ({
            schoolId: ctx.schoolId,
            code: "",
            name: mName,
            sortOrder: idx + 1
          }))
        ).onConflictDoNothing().returning();
      }
    }
    let activityRows = rawActivityRows;
    if (activityRows.length === 0 && (extraRows.length > 0 || studentRows.length > 0)) {
      const adminMember = memberRows.find((m) => m.isAdmin) ?? memberRows[0];
      const existingNames = [
        ...new Set(extraRows.map((e) => e.activityName.trim()).filter(Boolean))
      ];
      const seedDefs = existingNames.map((n) => ({
        name: n,
        description: `Pembinaan kegiatan ${n} sekolah.`
      }));
      for (const def of [
        {
          name: "Pendidikan Kepramukaan",
          description: "Pembentukan karakter, kedisiplinan, dan kepemimpinan siswa."
        },
        {
          name: "Paskibra",
          description: "Latihan baris-berbaris, kedisiplinan, dan tata upacara bendera."
        },
        {
          name: "Palang Merah Remaja (PMR)",
          description: "Pelatihan pertolongan pertama, kepedulian sosial, dan UKS."
        }
      ]) {
        if (!seedDefs.some((d) => d.name.toLowerCase() === def.name.toLowerCase())) {
          seedDefs.push(def);
        }
      }
      activityRows = await db.insert(extracurricularActivities).values(
        seedDefs.map((d, idx) => ({
          schoolId: ctx.schoolId,
          name: d.name,
          coachMemberId: idx === 0 && adminMember ? adminMember.id : null,
          description: d.description,
          sortOrder: idx + 1
        }))
      ).onConflictDoNothing().returning();
      if (activityRows.length === 0) {
        activityRows = await db.select().from(extracurricularActivities).where(eq(extracurricularActivities.schoolId, ctx.schoolId)).orderBy(asc(extracurricularActivities.sortOrder), asc(extracurricularActivities.id));
      }
    }
    let kokurikulerActivityRows = rawKokurikulerActivityRows;
    if (kokurikulerActivityRows.length === 0) {
      await db.insert(kokurikulerActivities).values(
        DEFAULT_KOKURIKULER_ACTIVITIES.map((k) => ({
          schoolId: ctx.schoolId,
          activityForm: k.activityForm,
          name: k.name,
          coachMemberId: null,
          description: k.description,
          sortOrder: k.sortOrder
        }))
      ).onConflictDoNothing();
      kokurikulerActivityRows = await db.select().from(kokurikulerActivities).where(eq(kokurikulerActivities.schoolId, ctx.schoolId)).orderBy(asc(kokurikulerActivities.sortOrder), asc(kokurikulerActivities.id));
    }
    const isAdmin = ctx.member.isAdmin;
    const homeroomSet = new Set(ctx.homeroomClassIds);
    const assignedClassSet = new Set(ctx.assignments.map((a) => a.classId));
    const coachedSet = new Set(
      activityRows.filter((a) => a.coachMemberId === ctx.member.id).map((a) => a.id)
    );
    const coachedKokurikulerSet = new Set(
      kokurikulerActivityRows.filter((a) => a.coachMemberId === ctx.member.id).map((a) => a.id)
    );
    const isCoach = coachedSet.size > 0 || coachedKokurikulerSet.size > 0;
    const visibleClassSet = /* @__PURE__ */ new Set([...ctx.homeroomClassIds, ...assignedClassSet]);
    const assignedSubjectSet = new Set(ctx.assignments.map((a) => a.subjectId));
    const visibleClasses = isAdmin || isCoach ? classRows : classRows.filter((c) => visibleClassSet.has(c.id));
    const visibleStudents = isAdmin || isCoach ? studentRows : studentRows.filter((st) => st.classId !== null && visibleClassSet.has(st.classId));
    const visibleStudentIds = new Set(visibleStudents.map((s) => s.id));
    const visibleSubjects = isAdmin ? subjectRows : homeroomSet.size > 0 ? subjectRows : subjectRows.filter((sub) => assignedSubjectSet.has(sub.id));
    const syncedSubjects = visibleSubjects.map((sub) => {
      const subCps = cpRows.filter((cp) => cp.subjectId === sub.id);
      const subTps = tpRows.filter((tp) => tp.subjectId === sub.id);
      if (subCps.length === 0 && subTps.length === 0) return sub;
      const derivedText = subTps.length > 0 ? subTps.map((tp) => tp.description.trim().replace(/\.$/, "")).filter(Boolean).join("; ") : subCps.map((cp) => cp.description.trim().replace(/\.$/, "")).filter(Boolean).join("; ");
      return {
        ...sub,
        tpHighTemplate: derivedText,
        tpLowTemplate: derivedText
      };
    });
    const visibleSubjectIds = new Set(syncedSubjects.map((s) => s.id));
    const visibleCps = cpRows.filter((cp) => visibleSubjectIds.has(cp.subjectId));
    const visibleTps = tpRows.filter((tp) => visibleSubjectIds.has(tp.subjectId));
    const visibleGrades = isAdmin ? gradeRows : gradeRows.filter((g) => {
      if (!visibleStudentIds.has(g.studentId)) return false;
      const st = visibleStudents.find((s) => s.id === g.studentId);
      if (!st || st.classId === null) return false;
      if (homeroomSet.has(st.classId)) return true;
      return ctx.assignments.some(
        (a) => a.subjectId === g.subjectId && a.classId === st.classId
      );
    });
    const coachedNameSet = new Set(
      activityRows.filter((a) => coachedSet.has(a.id)).map((a) => a.name.toLowerCase())
    );
    const visibleActivities = isAdmin || homeroomSet.size > 0 ? activityRows : activityRows.filter((a) => coachedSet.has(a.id));
    const visibleExtras = isAdmin ? extraRows : extraRows.filter((e) => {
      if (e.activityId && coachedSet.has(e.activityId)) return true;
      if (coachedNameSet.has(e.activityName.trim().toLowerCase())) return true;
      const st = visibleStudents.find((s) => s.id === e.studentId);
      return Boolean(st && st.classId !== null && homeroomSet.has(st.classId));
    });
    const visibleKokurikulerActivities = isAdmin || homeroomSet.size > 0 ? kokurikulerActivityRows : kokurikulerActivityRows.filter((a) => coachedKokurikulerSet.has(a.id));
    const visibleKokurikulerEntries = isAdmin ? kokurikulerEntryRows : kokurikulerEntryRows.filter((e) => {
      if (e.activityId && coachedKokurikulerSet.has(e.activityId)) return true;
      const st = visibleStudents.find((s) => s.id === e.studentId);
      return Boolean(st && st.classId !== null && homeroomSet.has(st.classId));
    });
    return {
      currentMember: {
        ...ctx.member,
        homeroomClassIds: ctx.homeroomClassIds,
        assignments: ctx.assignments,
        coachedActivityIds: [...coachedSet],
        coachedKokurikulerIds: [...coachedKokurikulerSet]
      },
      schoolSettings: settingsRows[0] ?? null,
      majors: majorRows,
      classes: visibleClasses,
      members: isAdmin ? memberRows : memberRows.map((m) => ({
        id: m.id,
        schoolId: m.schoolId,
        userId: m.userId,
        email: "",
        name: m.name,
        nip: m.nip,
        signatureUrl: m.signatureUrl,
        avatarUrl: m.avatarUrl,
        isAdmin: m.isAdmin
      })),
      teachingAssignments: isAdmin ? assignmentRows : ctx.assignments,
      students: visibleStudents,
      alumni: alumniRows,
      subjects: syncedSubjects,
      learningCompetencies: visibleCps,
      learningObjectives: visibleTps,
      grades: visibleGrades,
      extracurricularActivities: visibleActivities,
      extracurriculars: visibleExtras,
      kokurikulerActivities: visibleKokurikulerActivities,
      kokurikulerEntries: visibleKokurikulerEntries,
      semesterBackups: (() => {
        const currentUserEmail = (ctx.user.email || ctx.member.email || "").trim().toLowerCase();
        return semesterBackupRows.map((b) => {
          let scope = "school";
          try {
            const parsed = JSON.parse(b.payloadJson);
            if (parsed?.scope === "homeroom") scope = "homeroom";
          } catch {
            scope = "school";
          }
          return {
            id: b.id,
            schoolId: b.schoolId,
            academicYear: b.academicYear,
            semester: b.semester,
            label: b.label,
            scope,
            studentsCount: b.studentsCount,
            subjectsCount: b.subjectsCount,
            gradesCount: b.gradesCount,
            extracurricularsCount: b.extracurricularsCount,
            createdByEmail: b.createdByEmail,
            createdAt: b.createdAt ? b.createdAt.toISOString() : (/* @__PURE__ */ new Date()).toISOString()
          };
        }).filter((b) => {
          if (isAdmin) {
            return b.scope !== "homeroom";
          }
          return b.scope === "homeroom" && b.createdByEmail.trim().toLowerCase() === currentUserEmail;
        });
      })()
    };
  } catch (error) {
    console.error("Failed to getWorkspaceData:", error);
    throw new Error("Gagal memuat data rapor dari database.", { cause: error });
  }
}
async function updateSchoolSettings(ctx, payload) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin / Operator Sekolah yang dapat mengubah profil sekolah.");
  }
  const cleanSchoolLogoUrl = payload.schoolLogoUrl !== void 0 ? sanitizeImageUrl(payload.schoolLogoUrl) : void 0;
  const cleanPrincipalSigUrl = payload.principalSignatureUrl !== void 0 ? sanitizeImageUrl(payload.principalSignatureUrl) : void 0;
  const cleanHomeroomSigUrl = payload.homeroomSignatureUrl !== void 0 ? sanitizeImageUrl(payload.homeroomSignatureUrl) : void 0;
  const cleanCoverPrincipalSigUrl = payload.coverPrincipalSignatureUrl !== void 0 ? sanitizeImageUrl(payload.coverPrincipalSignatureUrl) : void 0;
  const cleanLoginSlidesJson = payload.loginSlidesJson !== void 0 ? sanitizeLoginSlidesJson(payload.loginSlidesJson) : void 0;
  try {
    const updated = await db.update(schoolSettings).set({
      schoolName: payload.schoolName,
      npsn: payload.npsn,
      address: payload.address,
      academicYear: payload.academicYear,
      semester: payload.semester,
      className: payload.className,
      phase: payload.phase,
      principalName: payload.principalName,
      principalNip: payload.principalNip,
      homeroomTeacherName: payload.homeroomTeacherName,
      homeroomTeacherNip: payload.homeroomTeacherNip,
      reportCity: payload.reportCity,
      reportDate: payload.reportDate,
      schoolLogoUrl: cleanSchoolLogoUrl,
      principalSignatureUrl: cleanPrincipalSigUrl,
      homeroomSignatureUrl: cleanHomeroomSigUrl,
      coverSignCity: payload.coverSignCity,
      coverSignDate: payload.coverSignDate,
      coverSignerTitle: payload.coverSignerTitle,
      coverPrincipalName: payload.coverPrincipalName,
      coverPrincipalNip: payload.coverPrincipalNip,
      coverPrincipalSignatureUrl: cleanCoverPrincipalSigUrl,
      coverShowSignatureImage: payload.coverShowSignatureImage,
      portalEnabled: payload.portalEnabled,
      loginSlidesJson: cleanLoginSlidesJson,
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq(schoolSettings.schoolId, ctx.schoolId)).returning();
    if (payload.schoolName) {
      await db.update(schools).set({ name: payload.schoolName }).where(eq(schools.id, ctx.schoolId));
    }
    return updated[0] ?? null;
  } catch (error) {
    console.error("Failed to updateSchoolSettings:", error);
    throw new Error("Gagal menyimpan pengaturan sekolah.", { cause: error });
  }
}
async function upsertSchoolMember(ctx, data) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin / Operator Sekolah yang dapat mengatur akun guru.");
  }
  const cleanEmail = data.email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    throw new Error("Alamat email Google guru tidak valid.");
  }
  const cleanSignatureUrl = data.signatureUrl !== void 0 ? sanitizeImageUrl(data.signatureUrl) : void 0;
  if (data.id && data.id === ctx.member.id && !data.isAdmin) {
    throw new Error("Anda tidak dapat mencabut hak akses Admin dari akun Anda sendiri.");
  }
  try {
    return await db.transaction(async (tx) => {
      let memberId;
      const existingUsers = await tx.select({ id: users.id }).from(users).where(eq(users.email, cleanEmail)).limit(1);
      const matchedUserId = existingUsers[0]?.id ?? null;
      if (data.id) {
        const [updated] = await tx.update(schoolMembers).set({
          email: cleanEmail,
          name: data.name.trim(),
          nip: data.nip.trim(),
          ...cleanSignatureUrl !== void 0 ? { signatureUrl: cleanSignatureUrl } : {},
          isAdmin: Boolean(data.isAdmin),
          userId: matchedUserId
        }).where(and(eq(schoolMembers.id, data.id), eq(schoolMembers.schoolId, ctx.schoolId))).returning();
        if (!updated) throw new Error("Data guru tidak ditemukan.");
        memberId = updated.id;
      } else {
        const [inserted] = await tx.insert(schoolMembers).values({
          schoolId: ctx.schoolId,
          userId: matchedUserId,
          email: cleanEmail,
          name: data.name.trim(),
          nip: data.nip.trim(),
          signatureUrl: cleanSignatureUrl ?? "",
          isAdmin: Boolean(data.isAdmin)
        }).onConflictDoUpdate({
          target: [schoolMembers.schoolId, schoolMembers.email],
          set: {
            userId: matchedUserId,
            name: data.name.trim(),
            nip: data.nip.trim(),
            ...cleanSignatureUrl !== void 0 ? { signatureUrl: cleanSignatureUrl } : {},
            isAdmin: Boolean(data.isAdmin)
          }
        }).returning();
        memberId = inserted.id;
      }
      await tx.update(classes).set({ homeroomMemberId: null }).where(and(eq(classes.schoolId, ctx.schoolId), eq(classes.homeroomMemberId, memberId)));
      if (data.homeroomClassIds.length > 0) {
        await tx.update(classes).set({ homeroomMemberId: memberId }).where(
          and(
            eq(classes.schoolId, ctx.schoolId),
            inArray(classes.id, data.homeroomClassIds)
          )
        );
      }
      if (data.coachedActivityIds !== void 0) {
        await tx.update(extracurricularActivities).set({ coachMemberId: null }).where(
          and(
            eq(extracurricularActivities.schoolId, ctx.schoolId),
            eq(extracurricularActivities.coachMemberId, memberId)
          )
        );
        if (data.coachedActivityIds.length > 0) {
          await tx.update(extracurricularActivities).set({ coachMemberId: memberId }).where(
            and(
              eq(extracurricularActivities.schoolId, ctx.schoolId),
              inArray(extracurricularActivities.id, data.coachedActivityIds)
            )
          );
        }
      }
      await tx.delete(teachingAssignments).where(
        and(
          eq(teachingAssignments.schoolId, ctx.schoolId),
          eq(teachingAssignments.memberId, memberId)
        )
      );
      const schoolClasses = await tx.select({ id: classes.id }).from(classes).where(eq(classes.schoolId, ctx.schoolId));
      const schoolSubjects = await tx.select({ id: subjects.id }).from(subjects).where(eq(subjects.schoolId, ctx.schoolId));
      const validClassIds = new Set(schoolClasses.map((c) => c.id));
      const validSubjectIds = new Set(schoolSubjects.map((s) => s.id));
      const uniquePairs = /* @__PURE__ */ new Set();
      const toInsert = [];
      for (const item of data.assignments) {
        if (!validClassIds.has(item.classId) || !validSubjectIds.has(item.subjectId)) continue;
        const key = `${item.subjectId}-${item.classId}`;
        if (uniquePairs.has(key)) continue;
        uniquePairs.add(key);
        toInsert.push({
          schoolId: ctx.schoolId,
          memberId,
          subjectId: item.subjectId,
          classId: item.classId
        });
      }
      if (toInsert.length > 0) {
        await tx.insert(teachingAssignments).values(toInsert);
      }
      return { memberId };
    });
  } catch (error) {
    console.error("Failed to upsertSchoolMember:", error);
    if (error instanceof Error && error.message.includes("email")) throw error;
    throw new Error("Gagal menyimpan data guru dan penugasan.", { cause: error });
  }
}
async function deleteSchoolMember(ctx, memberId) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat menghapus akun guru.");
  }
  if (memberId === ctx.member.id) {
    throw new Error("Anda tidak dapat menghapus akun Anda sendiri.");
  }
  try {
    const deleted = await db.delete(schoolMembers).where(and(eq(schoolMembers.id, memberId), eq(schoolMembers.schoolId, ctx.schoolId))).returning({ id: schoolMembers.id });
    return deleted.length > 0;
  } catch (error) {
    console.error("Failed to deleteSchoolMember:", error);
    throw new Error("Gagal menghapus guru.", { cause: error });
  }
}
async function createSchoolMajor(ctx, data) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat menambah Konsentrasi Keahlian.");
  }
  const cleanName = data.name.trim();
  if (!cleanName) {
    throw new Error("Nama Konsentrasi Keahlian wajib diisi.");
  }
  try {
    const [created] = await db.insert(schoolMajors).values({
      schoolId: ctx.schoolId,
      code: String(data.code ?? "").trim().toUpperCase(),
      name: cleanName,
      sortOrder: Math.max(1, Math.round(data.sortOrder ?? 1))
    }).returning();
    return created;
  } catch (error) {
    console.error("Failed to createSchoolMajor:", error);
    throw new Error("Gagal menambah Konsentrasi Keahlian (pastikan nama belum ada).", {
      cause: error
    });
  }
}
async function updateSchoolMajor(ctx, majorId, data) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat mengubah Konsentrasi Keahlian.");
  }
  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx.select().from(schoolMajors).where(and(eq(schoolMajors.id, majorId), eq(schoolMajors.schoolId, ctx.schoolId))).limit(1);
      const existing = existingRows[0];
      if (!existing) return null;
      const nextName = data.name !== void 0 ? data.name.trim() : existing.name;
      if (!nextName) {
        throw new Error("Nama Konsentrasi Keahlian wajib diisi.");
      }
      const [updated] = await tx.update(schoolMajors).set({
        code: data.code !== void 0 ? data.code.trim().toUpperCase() : void 0,
        name: nextName,
        sortOrder: data.sortOrder !== void 0 ? Math.max(1, Math.round(data.sortOrder)) : void 0
      }).where(and(eq(schoolMajors.id, majorId), eq(schoolMajors.schoolId, ctx.schoolId))).returning();
      if (updated && nextName !== existing.name) {
        await tx.update(classes).set({ major: nextName, majorId: updated.id }).where(
          and(
            eq(classes.schoolId, ctx.schoolId),
            or(eq(classes.majorId, updated.id), eq(classes.major, existing.name))
          )
        );
      }
      return updated ?? null;
    });
  } catch (error) {
    console.error("Failed to updateSchoolMajor:", error);
    if (error instanceof Error && error.message.includes("wajib diisi")) throw error;
    throw new Error("Gagal memperbarui Konsentrasi Keahlian.", { cause: error });
  }
}
async function deleteSchoolMajor(ctx, majorId) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat menghapus Konsentrasi Keahlian.");
  }
  try {
    const existingRows = await db.select().from(schoolMajors).where(and(eq(schoolMajors.id, majorId), eq(schoolMajors.schoolId, ctx.schoolId))).limit(1);
    const existing = existingRows[0];
    if (!existing) return false;
    const linkedClasses = await db.select({ id: classes.id, name: classes.name }).from(classes).where(
      and(
        eq(classes.schoolId, ctx.schoolId),
        or(eq(classes.majorId, majorId), eq(classes.major, existing.name))
      )
    ).limit(1);
    if (linkedClasses.length > 0) {
      throw new Error(
        `Konsentrasi Keahlian masih digunakan oleh Kelas ${linkedClasses[0].name}. Ubah konsentrasi pada kelas tersebut terlebih dahulu.`
      );
    }
    const deleted = await db.delete(schoolMajors).where(and(eq(schoolMajors.id, majorId), eq(schoolMajors.schoolId, ctx.schoolId))).returning({ id: schoolMajors.id });
    return deleted.length > 0;
  } catch (error) {
    console.error("Failed to deleteSchoolMajor:", error);
    if (error instanceof Error && error.message.includes("masih digunakan")) throw error;
    throw new Error("Gagal menghapus Konsentrasi Keahlian.", { cause: error });
  }
}
async function createSchoolClass(ctx, data) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat menambah kelas.");
  }
  try {
    let resolvedMajorId = null;
    let resolvedMajorName = "";
    if (data.majorId) {
      const mRows = await db.select().from(schoolMajors).where(and(eq(schoolMajors.id, data.majorId), eq(schoolMajors.schoolId, ctx.schoolId))).limit(1);
      if (mRows[0]) {
        resolvedMajorId = mRows[0].id;
        resolvedMajorName = mRows[0].name;
      }
    } else if (data.major && data.major.trim()) {
      const cleanMajor = data.major.trim();
      const mRows = await db.select().from(schoolMajors).where(and(eq(schoolMajors.schoolId, ctx.schoolId), eq(schoolMajors.name, cleanMajor))).limit(1);
      if (mRows[0]) {
        resolvedMajorId = mRows[0].id;
        resolvedMajorName = mRows[0].name;
      } else {
        resolvedMajorName = cleanMajor;
      }
    }
    const [created] = await db.insert(classes).values({
      schoolId: ctx.schoolId,
      name: data.name.trim(),
      majorId: resolvedMajorId,
      major: resolvedMajorName,
      phase: data.phase.trim() || "Fase E",
      homeroomMemberId: data.homeroomMemberId ?? null,
      sortOrder: data.sortOrder ?? 10
    }).returning();
    return created;
  } catch (error) {
    console.error("Failed to createSchoolClass:", error);
    throw new Error("Gagal menambah kelas.", { cause: error });
  }
}
async function updateSchoolClass(ctx, classId, data) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat mengubah data kelas.");
  }
  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx.select().from(classes).where(and(eq(classes.id, classId), eq(classes.schoolId, ctx.schoolId))).limit(1);
      const existing = existingRows[0];
      if (!existing) return null;
      let validHomeroomId = void 0;
      if (data.homeroomMemberId !== void 0) {
        if (data.homeroomMemberId === null) {
          validHomeroomId = null;
        } else {
          const mRows = await tx.select({ id: schoolMembers.id }).from(schoolMembers).where(
            and(
              eq(schoolMembers.id, data.homeroomMemberId),
              eq(schoolMembers.schoolId, ctx.schoolId)
            )
          ).limit(1);
          validHomeroomId = mRows[0]?.id ?? null;
        }
      }
      let nextMajorId = void 0;
      let nextMajorName = void 0;
      if (data.majorId !== void 0) {
        if (data.majorId === null) {
          nextMajorId = null;
          nextMajorName = "";
        } else {
          const mjRows = await tx.select().from(schoolMajors).where(and(eq(schoolMajors.id, data.majorId), eq(schoolMajors.schoolId, ctx.schoolId))).limit(1);
          if (mjRows[0]) {
            nextMajorId = mjRows[0].id;
            nextMajorName = mjRows[0].name;
          } else {
            nextMajorId = null;
            nextMajorName = "";
          }
        }
      } else if (data.major !== void 0) {
        const cleanMajor = String(data.major).trim();
        if (!cleanMajor) {
          nextMajorId = null;
          nextMajorName = "";
        } else {
          const mjRows = await tx.select().from(schoolMajors).where(and(eq(schoolMajors.schoolId, ctx.schoolId), eq(schoolMajors.name, cleanMajor))).limit(1);
          nextMajorId = mjRows[0]?.id ?? null;
          nextMajorName = mjRows[0]?.name ?? cleanMajor;
        }
      }
      const nextName = data.name !== void 0 ? data.name.trim() : existing.name;
      const [updated] = await tx.update(classes).set({
        name: nextName,
        majorId: nextMajorId,
        major: nextMajorName,
        phase: data.phase !== void 0 ? data.phase.trim() : void 0,
        homeroomMemberId: validHomeroomId,
        sortOrder: data.sortOrder !== void 0 ? Math.max(1, Math.round(data.sortOrder)) : void 0
      }).where(and(eq(classes.id, classId), eq(classes.schoolId, ctx.schoolId))).returning();
      if (updated && nextName !== existing.name) {
        await tx.update(students).set({ className: nextName }).where(and(eq(students.schoolId, ctx.schoolId), eq(students.classId, classId)));
      }
      return updated ?? null;
    });
  } catch (error) {
    console.error("Failed to updateSchoolClass:", error);
    throw new Error("Gagal memperbarui data kelas.", { cause: error });
  }
}
async function deleteSchoolClass(ctx, classId) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat menghapus kelas.");
  }
  try {
    const classStudents = await db.select({ id: students.id }).from(students).where(and(eq(students.schoolId, ctx.schoolId), eq(students.classId, classId))).limit(1);
    if (classStudents.length > 0) {
      throw new Error(
        "Kelas masih memiliki data murid. Pindahkan atau hapus murid terlebih dahulu sebelum menghapus kelas."
      );
    }
    const deleted = await db.delete(classes).where(and(eq(classes.id, classId), eq(classes.schoolId, ctx.schoolId))).returning({ id: classes.id });
    return deleted.length > 0;
  } catch (error) {
    console.error("Failed to deleteSchoolClass:", error);
    if (error instanceof Error && error.message.includes("masih memiliki data murid")) {
      throw error;
    }
    throw new Error("Gagal menghapus kelas.", { cause: error });
  }
}
async function createStudent(ctx, data) {
  const schoolClasses = await db.select().from(classes).where(eq(classes.schoolId, ctx.schoolId));
  const resolvedClass = (data.classId ? schoolClasses.find((c) => c.id === data.classId) : void 0) ?? schoolClasses.find((c) => c.name.toLowerCase() === data.className.trim().toLowerCase()) ?? schoolClasses[0];
  if (!resolvedClass) {
    throw new Error("Kelas tujuan tidak ditemukan.");
  }
  if (!ctx.member.isAdmin && !ctx.homeroomClassIds.includes(resolvedClass.id)) {
    throw new Error("Anda hanya dapat menambah siswa pada kelas yang Anda ampu sebagai Wali Kelas.");
  }
  try {
    const inserted = await db.insert(students).values({
      userId: ctx.user.id,
      schoolId: ctx.schoolId,
      classId: resolvedClass.id,
      nis: data.nis.trim(),
      nisn: data.nisn.trim(),
      fullName: data.fullName.trim(),
      gender: data.gender === "P" ? "P" : "L",
      birthPlace: data.birthPlace.trim(),
      birthDate: data.birthDate.trim(),
      religion: data.religion.trim(),
      className: resolvedClass.name,
      parentName: data.parentName.trim(),
      address: data.address.trim(),
      accessCode: data.accessCode.trim().toUpperCase(),
      isPublished: Boolean(data.isPublished)
    }).returning();
    return inserted[0];
  } catch (error) {
    console.error("Failed to createStudent:", error);
    throw new Error("Gagal menambahkan data siswa.", { cause: error });
  }
}
async function updateStudent(ctx, studentId, data) {
  const existingRows = await db.select().from(students).where(and(eq(students.id, studentId), eq(students.schoolId, ctx.schoolId))).limit(1);
  const existing = existingRows[0];
  if (!existing) return null;
  if (!ctx.member.isAdmin && (existing.classId === null || !ctx.homeroomClassIds.includes(existing.classId))) {
    throw new Error("Hanya Wali Kelas atau Admin yang dapat mengubah data siswa ini.");
  }
  let nextClassId = existing.classId;
  let nextClassName = existing.className;
  if (data.classId !== void 0 || data.className !== void 0) {
    const schoolClasses = await db.select().from(classes).where(eq(classes.schoolId, ctx.schoolId));
    const matched = (data.classId ? schoolClasses.find((c) => c.id === data.classId) : void 0) ?? (data.className ? schoolClasses.find((c) => c.name.toLowerCase() === data.className.trim().toLowerCase()) : void 0);
    if (matched) {
      nextClassId = matched.id;
      nextClassName = matched.name;
    }
  }
  try {
    const updated = await db.update(students).set({
      nis: data.nis?.trim(),
      nisn: data.nisn?.trim(),
      fullName: data.fullName?.trim(),
      gender: data.gender,
      birthPlace: data.birthPlace?.trim(),
      birthDate: data.birthDate?.trim(),
      religion: data.religion?.trim(),
      classId: nextClassId,
      className: nextClassName,
      parentName: data.parentName?.trim(),
      address: data.address?.trim(),
      sickDays: data.sickDays,
      permitDays: data.permitDays,
      absentDays: data.absentDays,
      homeroomNote: data.homeroomNote,
      promotionStatus: data.promotionStatus,
      accessCode: data.accessCode?.trim().toUpperCase(),
      isPublished: data.isPublished
    }).where(and(eq(students.id, studentId), eq(students.schoolId, ctx.schoolId))).returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error("Failed to updateStudent:", error);
    throw new Error("Gagal memperbarui data siswa.", { cause: error });
  }
}
async function updateStudentsHomeroomMetaBatch(ctx, items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { updatedCount: 0 };
  }
  const studentIds = Array.from(
    new Set(items.map((i) => Number(i.studentId)).filter((id) => Number.isInteger(id) && id > 0))
  );
  if (studentIds.length === 0) {
    return { updatedCount: 0 };
  }
  const existingRows = await db.select({
    id: students.id,
    classId: students.classId
  }).from(students).where(and(eq(students.schoolId, ctx.schoolId), inArray(students.id, studentIds)));
  const existingMap = new Map(
    existingRows.map((row) => [row.id, row.classId])
  );
  for (const sid of studentIds) {
    if (!existingMap.has(sid)) {
      throw new Error("Sebagian data siswa tidak ditemukan di sekolah ini.");
    }
    const classId = existingMap.get(sid);
    if (!ctx.member.isAdmin && (classId === null || classId === void 0 || !ctx.homeroomClassIds.includes(classId))) {
      throw new Error("Hanya Wali Kelas atau Admin yang dapat mengubah data absensi & catatan siswa ini.");
    }
  }
  try {
    let updatedCount = 0;
    await db.transaction(async (tx) => {
      for (const item of items) {
        const sid = Number(item.studentId);
        if (!existingMap.has(sid)) continue;
        await tx.update(students).set({
          sickDays: Math.max(0, Math.round(Number(item.sickDays) || 0)),
          permitDays: Math.max(0, Math.round(Number(item.permitDays) || 0)),
          absentDays: Math.max(0, Math.round(Number(item.absentDays) || 0)),
          homeroomNote: String(item.homeroomNote ?? ""),
          promotionStatus: String(item.promotionStatus ?? "Naik ke Kelas Berikutnya"),
          isPublished: Boolean(item.isPublished)
        }).where(and(eq(students.id, sid), eq(students.schoolId, ctx.schoolId)));
        updatedCount += 1;
      }
    });
    return { updatedCount };
  } catch (error) {
    console.error("Failed to updateStudentsHomeroomMetaBatch:", error);
    throw new Error("Gagal menyimpan daftar absensi dan catatan wali kelas.", { cause: error });
  }
}
async function deleteStudent(ctx, studentId) {
  const existingRows = await db.select().from(students).where(and(eq(students.id, studentId), eq(students.schoolId, ctx.schoolId))).limit(1);
  const existing = existingRows[0];
  if (!existing) return false;
  if (!ctx.member.isAdmin && (existing.classId === null || !ctx.homeroomClassIds.includes(existing.classId))) {
    throw new Error("Hanya Wali Kelas atau Admin yang dapat menghapus siswa ini.");
  }
  try {
    const deleted = await db.delete(students).where(and(eq(students.id, studentId), eq(students.schoolId, ctx.schoolId))).returning({ id: students.id });
    return deleted.length > 0;
  } catch (error) {
    console.error("Failed to deleteStudent:", error);
    throw new Error("Gagal menghapus data siswa.", { cause: error });
  }
}
async function batchImportStudents(ctx, rows) {
  try {
    if (rows.length === 0) return [];
    const schoolClasses = await db.select().from(classes).where(eq(classes.schoolId, ctx.schoolId));
    const classByName = new Map(schoolClasses.map((c) => [c.name.toLowerCase(), c]));
    const fallbackClass = (ctx.homeroomClassIds[0] ? schoolClasses.find((c) => c.id === ctx.homeroomClassIds[0]) : void 0) ?? schoolClasses[0];
    const values = [];
    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx];
      const matchedClass = classByName.get(row.className.trim().toLowerCase()) ?? fallbackClass;
      if (!matchedClass) continue;
      if (!ctx.member.isAdmin && !ctx.homeroomClassIds.includes(matchedClass.id)) {
        continue;
      }
      values.push({
        userId: ctx.user.id,
        schoolId: ctx.schoolId,
        classId: matchedClass.id,
        nis: row.nis.trim(),
        nisn: row.nisn.trim(),
        fullName: row.fullName.trim(),
        gender: row.gender.trim().toUpperCase() === "P" ? "P" : "L",
        birthPlace: row.birthPlace.trim() || "Jakarta",
        birthDate: row.birthDate.trim() || "2010-01-01",
        religion: row.religion.trim() || "Islam",
        className: matchedClass.name,
        parentName: row.parentName.trim() || "-",
        address: row.address.trim() || "-",
        accessCode: `${row.nis.trim().slice(-4) || "1000"}${String(idx + 10).slice(0, 2)}`.toUpperCase(),
        isPublished: false
      });
    }
    if (values.length === 0) {
      throw new Error("Tidak ada baris siswa yang cocok dengan kelas yang Anda ampu.");
    }
    return await db.insert(students).values(values).returning();
  } catch (error) {
    console.error("Failed to batchImportStudents:", error);
    if (error instanceof Error && error.message.includes("Tidak ada baris")) throw error;
    throw new Error("Gagal mengimpor daftar siswa.", { cause: error });
  }
}
async function createSubject(ctx, data) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat menambah mata pelajaran.");
  }
  try {
    const inserted = await db.insert(subjects).values({
      userId: ctx.user.id,
      schoolId: ctx.schoolId,
      code: data.code.trim().toUpperCase(),
      name: data.name.trim(),
      category: normalizeSubjectCategoryValue(data.category),
      kktp: Math.max(0, Math.min(100, Math.round(data.kktp))),
      teacherName: data.teacherName.trim(),
      sortOrder: Math.max(1, Math.round(data.sortOrder)),
      tpHighTemplate: data.tpHighTemplate.trim(),
      tpLowTemplate: data.tpLowTemplate.trim()
    }).returning();
    return inserted[0];
  } catch (error) {
    console.error("Failed to createSubject:", error);
    throw new Error("Gagal menambahkan mata pelajaran.", { cause: error });
  }
}
async function updateSubject(ctx, subjectId, data) {
  const canEdit = ctx.member.isAdmin || ctx.assignments.some((a) => a.subjectId === subjectId);
  if (!canEdit) {
    throw new Error("Anda tidak memiliki hak akses untuk mengubah mata pelajaran ini.");
  }
  try {
    const updated = await db.update(subjects).set({
      code: ctx.member.isAdmin ? data.code?.trim().toUpperCase() : void 0,
      name: ctx.member.isAdmin ? data.name?.trim() : void 0,
      category: ctx.member.isAdmin && data.category !== void 0 ? normalizeSubjectCategoryValue(data.category) : void 0,
      kktp: data.kktp !== void 0 ? Math.max(0, Math.min(100, Math.round(data.kktp))) : void 0,
      teacherName: data.teacherName?.trim(),
      sortOrder: ctx.member.isAdmin ? data.sortOrder : void 0,
      tpHighTemplate: data.tpHighTemplate,
      tpLowTemplate: data.tpLowTemplate
    }).where(and(eq(subjects.id, subjectId), eq(subjects.schoolId, ctx.schoolId))).returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error("Failed to updateSubject:", error);
    throw new Error("Gagal memperbarui mata pelajaran.", { cause: error });
  }
}
async function deleteSubject(ctx, subjectId) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat menghapus mata pelajaran.");
  }
  try {
    const deleted = await db.delete(subjects).where(and(eq(subjects.id, subjectId), eq(subjects.schoolId, ctx.schoolId))).returning({ id: subjects.id });
    return deleted.length > 0;
  } catch (error) {
    console.error("Failed to deleteSubject:", error);
    throw new Error("Gagal menghapus mata pelajaran.", { cause: error });
  }
}
function canManageSubjectCpTp(ctx, subjectId) {
  return ctx.member.isAdmin || ctx.assignments.some((a) => a.subjectId === subjectId);
}
async function syncSubjectTemplatesFromCpTp(schoolId, subjectId) {
  const [cpRows, tpRows] = await Promise.all([
    db.select().from(learningCompetencies).where(
      and(
        eq(learningCompetencies.schoolId, schoolId),
        eq(learningCompetencies.subjectId, subjectId)
      )
    ).orderBy(asc(learningCompetencies.sortOrder), asc(learningCompetencies.id)),
    db.select().from(learningObjectives).where(
      and(
        eq(learningObjectives.schoolId, schoolId),
        eq(learningObjectives.subjectId, subjectId)
      )
    ).orderBy(asc(learningObjectives.sortOrder), asc(learningObjectives.id))
  ]);
  let derivedText = "";
  if (tpRows.length > 0) {
    derivedText = tpRows.map((tp) => tp.description.trim().replace(/\.$/, "")).filter(Boolean).join("; ");
  } else if (cpRows.length > 0) {
    derivedText = cpRows.map((cp) => cp.description.trim().replace(/\.$/, "")).filter(Boolean).join("; ");
  }
  await db.update(subjects).set({
    tpHighTemplate: derivedText,
    tpLowTemplate: derivedText
  }).where(and(eq(subjects.id, subjectId), eq(subjects.schoolId, schoolId)));
}
async function createLearningCompetency(ctx, data) {
  if (!canManageSubjectCpTp(ctx, data.subjectId)) {
    throw new Error("Anda tidak memiliki hak akses untuk menambah CP pada mata pelajaran ini.");
  }
  try {
    const subjRows = await db.select({ id: subjects.id }).from(subjects).where(and(eq(subjects.id, data.subjectId), eq(subjects.schoolId, ctx.schoolId))).limit(1);
    if (!subjRows[0]) throw new Error("Mata pelajaran tidak ditemukan.");
    const [created] = await db.insert(learningCompetencies).values({
      schoolId: ctx.schoolId,
      subjectId: data.subjectId,
      element: String(data.element ?? "").trim(),
      code: data.code.trim().toUpperCase() || "CP-1",
      phase: data.phase.trim() || "Semua",
      description: data.description.trim(),
      sortOrder: Math.max(1, Math.round(data.sortOrder ?? 1))
    }).returning();
    await syncSubjectTemplatesFromCpTp(ctx.schoolId, data.subjectId);
    return created;
  } catch (error) {
    console.error("Failed to createLearningCompetency:", error);
    throw new Error("Gagal menambah Capaian Pembelajaran (CP).", { cause: error });
  }
}
async function updateLearningCompetency(ctx, cpId, data) {
  const existingRows = await db.select().from(learningCompetencies).where(and(eq(learningCompetencies.id, cpId), eq(learningCompetencies.schoolId, ctx.schoolId))).limit(1);
  const existing = existingRows[0];
  if (!existing) return null;
  if (!canManageSubjectCpTp(ctx, existing.subjectId)) {
    throw new Error("Anda tidak memiliki hak akses untuk mengubah CP ini.");
  }
  try {
    const [updated] = await db.update(learningCompetencies).set({
      element: data.element !== void 0 ? String(data.element).trim() : void 0,
      code: data.code !== void 0 ? data.code.trim().toUpperCase() : void 0,
      phase: data.phase !== void 0 ? data.phase.trim() : void 0,
      description: data.description !== void 0 ? data.description.trim() : void 0,
      sortOrder: data.sortOrder !== void 0 ? Math.max(1, Math.round(data.sortOrder)) : void 0
    }).where(and(eq(learningCompetencies.id, cpId), eq(learningCompetencies.schoolId, ctx.schoolId))).returning();
    await syncSubjectTemplatesFromCpTp(ctx.schoolId, existing.subjectId);
    return updated ?? null;
  } catch (error) {
    console.error("Failed to updateLearningCompetency:", error);
    throw new Error("Gagal memperbarui CP.", { cause: error });
  }
}
async function deleteLearningCompetency(ctx, cpId) {
  const existingRows = await db.select().from(learningCompetencies).where(and(eq(learningCompetencies.id, cpId), eq(learningCompetencies.schoolId, ctx.schoolId))).limit(1);
  const existing = existingRows[0];
  if (!existing) return false;
  if (!canManageSubjectCpTp(ctx, existing.subjectId)) {
    throw new Error("Anda tidak memiliki hak akses untuk menghapus CP ini.");
  }
  try {
    const deleted = await db.delete(learningCompetencies).where(and(eq(learningCompetencies.id, cpId), eq(learningCompetencies.schoolId, ctx.schoolId))).returning({ id: learningCompetencies.id });
    if (deleted.length > 0) {
      await syncSubjectTemplatesFromCpTp(ctx.schoolId, existing.subjectId);
    }
    return deleted.length > 0;
  } catch (error) {
    console.error("Failed to deleteLearningCompetency:", error);
    throw new Error("Gagal menghapus CP.", { cause: error });
  }
}
async function createLearningObjective(ctx, data) {
  if (!canManageSubjectCpTp(ctx, data.subjectId)) {
    throw new Error("Anda tidak memiliki hak akses untuk menambah TP pada mata pelajaran ini.");
  }
  try {
    const cpRows = await db.select().from(learningCompetencies).where(
      and(
        eq(learningCompetencies.id, data.competencyId),
        eq(learningCompetencies.schoolId, ctx.schoolId),
        eq(learningCompetencies.subjectId, data.subjectId)
      )
    ).limit(1);
    if (!cpRows[0]) throw new Error("Capaian Pembelajaran (CP) induk tidak ditemukan.");
    const [created] = await db.insert(learningObjectives).values({
      schoolId: ctx.schoolId,
      subjectId: data.subjectId,
      competencyId: data.competencyId,
      code: data.code.trim().toUpperCase() || "TP-1",
      description: data.description.trim(),
      sortOrder: Math.max(1, Math.round(data.sortOrder ?? 1))
    }).returning();
    await syncSubjectTemplatesFromCpTp(ctx.schoolId, data.subjectId);
    return created;
  } catch (error) {
    console.error("Failed to createLearningObjective:", error);
    throw new Error("Gagal menambah Tujuan Pembelajaran (TP).", { cause: error });
  }
}
async function updateLearningObjective(ctx, tpId, data) {
  const existingRows = await db.select().from(learningObjectives).where(and(eq(learningObjectives.id, tpId), eq(learningObjectives.schoolId, ctx.schoolId))).limit(1);
  const existing = existingRows[0];
  if (!existing) return null;
  if (!canManageSubjectCpTp(ctx, existing.subjectId)) {
    throw new Error("Anda tidak memiliki hak akses untuk mengubah TP ini.");
  }
  try {
    const [updated] = await db.update(learningObjectives).set({
      code: data.code !== void 0 ? data.code.trim().toUpperCase() : void 0,
      description: data.description !== void 0 ? data.description.trim() : void 0,
      sortOrder: data.sortOrder !== void 0 ? Math.max(1, Math.round(data.sortOrder)) : void 0,
      competencyId: data.competencyId !== void 0 ? data.competencyId : void 0
    }).where(and(eq(learningObjectives.id, tpId), eq(learningObjectives.schoolId, ctx.schoolId))).returning();
    await syncSubjectTemplatesFromCpTp(ctx.schoolId, existing.subjectId);
    return updated ?? null;
  } catch (error) {
    console.error("Failed to updateLearningObjective:", error);
    throw new Error("Gagal memperbarui TP.", { cause: error });
  }
}
async function deleteLearningObjective(ctx, tpId) {
  const existingRows = await db.select().from(learningObjectives).where(and(eq(learningObjectives.id, tpId), eq(learningObjectives.schoolId, ctx.schoolId))).limit(1);
  const existing = existingRows[0];
  if (!existing) return false;
  if (!canManageSubjectCpTp(ctx, existing.subjectId)) {
    throw new Error("Anda tidak memiliki hak akses untuk menghapus TP ini.");
  }
  try {
    const deleted = await db.delete(learningObjectives).where(and(eq(learningObjectives.id, tpId), eq(learningObjectives.schoolId, ctx.schoolId))).returning({ id: learningObjectives.id });
    if (deleted.length > 0) {
      await syncSubjectTemplatesFromCpTp(ctx.schoolId, existing.subjectId);
    }
    return deleted.length > 0;
  } catch (error) {
    console.error("Failed to deleteLearningObjective:", error);
    throw new Error("Gagal menghapus TP.", { cause: error });
  }
}
async function clearSubjectCpTp(ctx, subjectId) {
  if (!canManageSubjectCpTp(ctx, subjectId)) {
    throw new Error("Anda tidak memiliki hak akses untuk mengosongkan Elemen, CP & TP mata pelajaran ini.");
  }
  try {
    await db.transaction(async (tx) => {
      await tx.delete(learningObjectives).where(
        and(
          eq(learningObjectives.schoolId, ctx.schoolId),
          eq(learningObjectives.subjectId, subjectId)
        )
      );
      await tx.delete(learningCompetencies).where(
        and(
          eq(learningCompetencies.schoolId, ctx.schoolId),
          eq(learningCompetencies.subjectId, subjectId)
        )
      );
      await tx.update(subjects).set({ tpHighTemplate: "", tpLowTemplate: "" }).where(and(eq(subjects.id, subjectId), eq(subjects.schoolId, ctx.schoolId)));
    });
    return true;
  } catch (error) {
    console.error("Failed to clearSubjectCpTp:", error);
    throw new Error("Gagal mengosongkan Elemen, CP & TP mata pelajaran.", { cause: error });
  }
}
async function seedSubjectCpTpFromTemplate(ctx, subjectId) {
  if (!canManageSubjectCpTp(ctx, subjectId)) {
    throw new Error("Anda tidak memiliki hak akses untuk mengelola CP & TP mata pelajaran ini.");
  }
  const subjRows = await db.select().from(subjects).where(and(eq(subjects.id, subjectId), eq(subjects.schoolId, ctx.schoolId))).limit(1);
  const sub = subjRows[0];
  if (!sub) throw new Error("Mata pelajaran tidak ditemukan.");
  await db.transaction(async (tx) => {
    const [cp1, cp2] = await tx.insert(learningCompetencies).values([
      {
        schoolId: ctx.schoolId,
        subjectId: sub.id,
        element: "Pemahaman Konsep & Dasar Keahlian",
        code: "CP-1",
        phase: "Fase E",
        description: `Peserta didik mampu memahami konsep inti dan ${sub.tpHighTemplate || `menguasai dasar-dasar ${sub.name}`}.`,
        sortOrder: 1
      },
      {
        schoolId: ctx.schoolId,
        subjectId: sub.id,
        element: "Analisis & Penerapan Praktik",
        code: "CP-2",
        phase: "Fase F",
        description: `Peserta didik mampu menganalisis dan ${sub.tpLowTemplate || `memecahkan persoalan lanjutan ${sub.name}`}.`,
        sortOrder: 2
      }
    ]).returning();
    await tx.insert(learningObjectives).values([
      {
        schoolId: ctx.schoolId,
        subjectId: sub.id,
        competencyId: cp1.id,
        code: "TP-1.1",
        description: sub.tpHighTemplate || `memahami konsep utama pada mata pelajaran ${sub.name}`,
        sortOrder: 1
      },
      {
        schoolId: ctx.schoolId,
        subjectId: sub.id,
        competencyId: cp1.id,
        code: "TP-1.2",
        description: `menerapkan pemahaman konsep ${sub.name} dalam latihan terstruktur`,
        sortOrder: 2
      },
      {
        schoolId: ctx.schoolId,
        subjectId: sub.id,
        competencyId: cp2.id,
        code: "TP-2.1",
        description: sub.tpLowTemplate || `menganalisis studi kasus kompleks pada ${sub.name}`,
        sortOrder: 1
      }
    ]);
  });
  await syncSubjectTemplatesFromCpTp(ctx.schoolId, subjectId);
  return { ok: true };
}
async function upsertGradesBatch(ctx, items) {
  try {
    if (items.length === 0) return [];
    const studentIds = [...new Set(items.map((i) => i.studentId))];
    const subjectIds = [...new Set(items.map((i) => i.subjectId))];
    const [schoolStudents, schoolSubjects] = await Promise.all([
      db.select({ id: students.id, classId: students.classId }).from(students).where(and(eq(students.schoolId, ctx.schoolId), inArray(students.id, studentIds))),
      db.select({ id: subjects.id }).from(subjects).where(and(eq(subjects.schoolId, ctx.schoolId), inArray(subjects.id, subjectIds)))
    ]);
    const studentClassMap = new Map(schoolStudents.map((s) => [s.id, s.classId]));
    const validSubjectSet = new Set(schoolSubjects.map((s) => s.id));
    const homeroomClassSet = new Set(ctx.homeroomClassIds);
    const allowedPairSet = new Set(
      ctx.assignments.map((a) => `${a.subjectId}-${a.classId}`)
    );
    const normalizeTpJson = (raw) => {
      if (!raw) return "[]";
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return "[]";
        return JSON.stringify(parsed.map(Number).filter(Number.isInteger));
      } catch {
        return "[]";
      }
    };
    const normalizeTpScoresJson = (raw) => {
      if (!raw) return "{}";
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return "{}";
        const clean = {};
        for (const [k, v] of Object.entries(parsed)) {
          const id = Number(k);
          if (!Number.isInteger(id) || id <= 0) continue;
          if (v === null || v === void 0 || v === "") continue;
          const score = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
          clean[String(id)] = score;
        }
        return JSON.stringify(clean);
      } catch {
        return "{}";
      }
    };
    const results = [];
    for (const item of items) {
      const stClassId = studentClassMap.get(item.studentId);
      if (stClassId === void 0 || !validSubjectSet.has(item.subjectId)) {
        continue;
      }
      if (!ctx.member.isAdmin && (stClassId === null || !allowedPairSet.has(`${item.subjectId}-${stClassId}`) && !homeroomClassSet.has(stClassId))) {
        continue;
      }
      const clamp = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
      const formative = clamp(item.formativeScore);
      const midterm = clamp(item.midtermScore);
      const finalExam = clamp(item.finalExamScore);
      const finalScore = clamp(item.finalScore);
      const predicate = ["A", "B", "C", "D"].includes(item.predicate) ? item.predicate : "B";
      const tpScores = normalizeTpScoresJson(item.tpScores);
      const achievedTpIds = normalizeTpJson(item.achievedTpIds);
      const needsHelpTpIds = normalizeTpJson(item.needsHelpTpIds);
      const upserted = await db.insert(grades).values({
        userId: ctx.user.id,
        schoolId: ctx.schoolId,
        studentId: item.studentId,
        subjectId: item.subjectId,
        formativeScore: formative,
        midtermScore: midterm,
        finalExamScore: finalExam,
        finalScore,
        predicate,
        competencyAchieved: item.competencyAchieved ?? "",
        competencyNeedsHelp: item.competencyNeedsHelp ?? "",
        tpScores,
        achievedTpIds,
        needsHelpTpIds,
        updatedAt: /* @__PURE__ */ new Date()
      }).onConflictDoUpdate({
        target: [grades.studentId, grades.subjectId],
        set: {
          formativeScore: formative,
          midtermScore: midterm,
          finalExamScore: finalExam,
          finalScore,
          predicate,
          competencyAchieved: item.competencyAchieved ?? "",
          competencyNeedsHelp: item.competencyNeedsHelp ?? "",
          tpScores,
          achievedTpIds,
          needsHelpTpIds,
          updatedAt: /* @__PURE__ */ new Date()
        }
      }).returning();
      if (upserted[0]) results.push(upserted[0]);
    }
    if (results.length === 0 && items.length > 0 && !ctx.member.isAdmin) {
      throw new Error(
        "Anda tidak memiliki penugasan mengajar atau akses wali kelas untuk mata pelajaran dan kelas ini."
      );
    }
    return results;
  } catch (error) {
    console.error("Failed to upsertGradesBatch:", error);
    if (error instanceof Error && (error.message.includes("penugasan") || error.message.includes("wali kelas"))) {
      throw error;
    }
    throw new Error("Gagal menyimpan nilai rapor.", { cause: error });
  }
}
async function replaceStudentExtracurriculars(ctx, studentId, items) {
  try {
    const owned = await db.select({ id: students.id, classId: students.classId }).from(students).where(and(eq(students.id, studentId), eq(students.schoolId, ctx.schoolId))).limit(1);
    const st = owned[0];
    if (!st) {
      throw new Error("Siswa tidak ditemukan.");
    }
    if (!ctx.member.isAdmin && (st.classId === null || !ctx.homeroomClassIds.includes(st.classId))) {
      throw new Error("Hanya Wali Kelas atau Admin yang dapat mengubah ekstrakurikuler siswa ini.");
    }
    await db.delete(extracurriculars).where(
      and(eq(extracurriculars.studentId, studentId), eq(extracurriculars.schoolId, ctx.schoolId))
    );
    const cleanItems = items.filter((i) => i.activityName.trim().length > 0).map((i) => ({
      userId: ctx.user.id,
      schoolId: ctx.schoolId,
      studentId,
      activityName: i.activityName.trim(),
      predicate: i.predicate.trim() || "Baik",
      description: i.description.trim() || "-"
    }));
    if (cleanItems.length === 0) return [];
    return await db.insert(extracurriculars).values(cleanItems).returning();
  } catch (error) {
    console.error("Failed to replaceStudentExtracurriculars:", error);
    if (error instanceof Error && error.message.includes("Wali Kelas")) throw error;
    throw new Error("Gagal menyimpan data ekstrakurikuler.", { cause: error });
  }
}
async function createExtracurricularActivity(ctx, data) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat menambah jenis ekstrakurikuler.");
  }
  try {
    let validCoachId = null;
    if (data.coachMemberId) {
      const mRows = await db.select({ id: schoolMembers.id }).from(schoolMembers).where(
        and(
          eq(schoolMembers.id, data.coachMemberId),
          eq(schoolMembers.schoolId, ctx.schoolId)
        )
      ).limit(1);
      validCoachId = mRows[0]?.id ?? null;
    }
    const [created] = await db.insert(extracurricularActivities).values({
      schoolId: ctx.schoolId,
      name: data.name.trim(),
      coachMemberId: validCoachId,
      description: String(data.description ?? "").trim(),
      sortOrder: Math.max(1, Math.round(data.sortOrder ?? 1))
    }).returning();
    return created;
  } catch (error) {
    console.error("Failed to createExtracurricularActivity:", error);
    throw new Error("Gagal menambah ekstrakurikuler (pastikan nama belum dipakai).", {
      cause: error
    });
  }
}
async function updateExtracurricularActivity(ctx, activityId, data) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat mengubah data ekstrakurikuler.");
  }
  try {
    let coachValue = void 0;
    if (data.coachMemberId !== void 0) {
      if (data.coachMemberId === null) {
        coachValue = null;
      } else {
        const mRows = await db.select({ id: schoolMembers.id }).from(schoolMembers).where(
          and(
            eq(schoolMembers.id, data.coachMemberId),
            eq(schoolMembers.schoolId, ctx.schoolId)
          )
        ).limit(1);
        coachValue = mRows[0]?.id ?? null;
      }
    }
    const existingRows = await db.select().from(extracurricularActivities).where(
      and(
        eq(extracurricularActivities.id, activityId),
        eq(extracurricularActivities.schoolId, ctx.schoolId)
      )
    ).limit(1);
    const existing = existingRows[0];
    if (!existing) return null;
    const nextName = data.name !== void 0 ? data.name.trim() : existing.name;
    const [updated] = await db.update(extracurricularActivities).set({
      name: nextName,
      coachMemberId: coachValue,
      description: data.description !== void 0 ? data.description.trim() : void 0,
      sortOrder: data.sortOrder !== void 0 ? Math.max(1, Math.round(data.sortOrder)) : void 0
    }).where(
      and(
        eq(extracurricularActivities.id, activityId),
        eq(extracurricularActivities.schoolId, ctx.schoolId)
      )
    ).returning();
    if (updated && nextName !== existing.name) {
      await db.update(extracurriculars).set({ activityName: nextName, activityId: updated.id }).where(
        and(
          eq(extracurriculars.schoolId, ctx.schoolId),
          or(
            eq(extracurriculars.activityId, activityId),
            eq(extracurriculars.activityName, existing.name)
          )
        )
      );
    }
    return updated ?? null;
  } catch (error) {
    console.error("Failed to updateExtracurricularActivity:", error);
    throw new Error("Gagal memperbarui ekstrakurikuler.", { cause: error });
  }
}
async function deleteExtracurricularActivity(ctx, activityId) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat menghapus jenis ekstrakurikuler.");
  }
  try {
    const deleted = await db.delete(extracurricularActivities).where(
      and(
        eq(extracurricularActivities.id, activityId),
        eq(extracurricularActivities.schoolId, ctx.schoolId)
      )
    ).returning({ id: extracurricularActivities.id });
    return deleted.length > 0;
  } catch (error) {
    console.error("Failed to deleteExtracurricularActivity:", error);
    throw new Error("Gagal menghapus ekstrakurikuler.", { cause: error });
  }
}
async function saveExtracurricularActivityEntries(ctx, activityId, participants) {
  try {
    const actRows = await db.select().from(extracurricularActivities).where(
      and(
        eq(extracurricularActivities.id, activityId),
        eq(extracurricularActivities.schoolId, ctx.schoolId)
      )
    ).limit(1);
    const activity = actRows[0];
    if (!activity) {
      throw new Error("Ekstrakurikuler tidak ditemukan.");
    }
    if (!ctx.member.isAdmin && activity.coachMemberId !== ctx.member.id) {
      throw new Error(
        "Hanya Pembina Ekstrakurikuler yang ditugaskan atau Admin yang dapat menilai kegiatan ini."
      );
    }
    const schoolStudents = await db.select({ id: students.id }).from(students).where(eq(students.schoolId, ctx.schoolId));
    const validStudentIds = new Set(schoolStudents.map((s) => s.id));
    return await db.transaction(async (tx) => {
      await tx.delete(extracurriculars).where(
        and(
          eq(extracurriculars.schoolId, ctx.schoolId),
          or(
            eq(extracurriculars.activityId, activity.id),
            eq(extracurriculars.activityName, activity.name)
          )
        )
      );
      const seenStudentIds = /* @__PURE__ */ new Set();
      const cleanRows = [];
      for (const item of participants) {
        const sid = Number(item.studentId);
        if (!validStudentIds.has(sid) || seenStudentIds.has(sid)) continue;
        seenStudentIds.add(sid);
        cleanRows.push({
          userId: ctx.user.id,
          schoolId: ctx.schoolId,
          studentId: sid,
          activityId: activity.id,
          activityName: activity.name,
          predicate: String(item.predicate ?? "Baik").trim() || "Baik",
          description: String(item.description ?? "").trim() || `Aktif mengikuti kegiatan ${activity.name}.`
        });
      }
      if (cleanRows.length === 0) return [];
      return await tx.insert(extracurriculars).values(cleanRows).returning();
    });
  } catch (error) {
    console.error("Failed to saveExtracurricularActivityEntries:", error);
    if (error instanceof Error && (error.message.includes("Pembina") || error.message.includes("tidak ditemukan"))) {
      throw error;
    }
    throw new Error("Gagal menyimpan penilaian ekstrakurikuler.", { cause: error });
  }
}
async function seedDefaultKokurikulerActivities(ctx) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat membuat 3 bentuk kegiatan kokurikuler awal.");
  }
  try {
    await db.insert(kokurikulerActivities).values(
      DEFAULT_KOKURIKULER_ACTIVITIES.map((k) => ({
        schoolId: ctx.schoolId,
        activityForm: k.activityForm,
        name: k.name,
        coachMemberId: null,
        description: k.description,
        sortOrder: k.sortOrder
      }))
    ).onConflictDoNothing();
    return await db.select().from(kokurikulerActivities).where(eq(kokurikulerActivities.schoolId, ctx.schoolId)).orderBy(asc(kokurikulerActivities.sortOrder), asc(kokurikulerActivities.id));
  } catch (error) {
    console.error("Failed to seedDefaultKokurikulerActivities:", error);
    throw new Error("Gagal membuat 3 bentuk kegiatan kokurikuler default.", { cause: error });
  }
}
async function createKokurikulerActivity(ctx, data) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat menambah kegiatan kokurikuler.");
  }
  const cleanName = String(data.name ?? "").trim();
  const cleanForm = String(data.activityForm ?? "").trim() || DEFAULT_KOKURIKULER_ACTIVITIES[0].activityForm;
  if (!cleanName) {
    throw new Error("Nama kegiatan kokurikuler wajib diisi.");
  }
  try {
    let validCoachId = null;
    if (data.coachMemberId) {
      const mRows = await db.select({ id: schoolMembers.id }).from(schoolMembers).where(
        and(
          eq(schoolMembers.id, data.coachMemberId),
          eq(schoolMembers.schoolId, ctx.schoolId)
        )
      ).limit(1);
      validCoachId = mRows[0]?.id ?? null;
    }
    const [created] = await db.insert(kokurikulerActivities).values({
      schoolId: ctx.schoolId,
      activityForm: cleanForm,
      name: cleanName,
      coachMemberId: validCoachId,
      description: String(data.description ?? "").trim(),
      sortOrder: Math.max(1, Math.round(data.sortOrder ?? 1))
    }).returning();
    return created;
  } catch (error) {
    console.error("Failed to createKokurikulerActivity:", error);
    throw new Error("Gagal menambah kegiatan kokurikuler (pastikan nama kegiatan belum dipakai).", {
      cause: error
    });
  }
}
async function updateKokurikulerActivity(ctx, activityId, data) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat mengubah data kegiatan kokurikuler.");
  }
  try {
    let coachValue = void 0;
    if (data.coachMemberId !== void 0) {
      if (data.coachMemberId === null) {
        coachValue = null;
      } else {
        const mRows = await db.select({ id: schoolMembers.id }).from(schoolMembers).where(
          and(
            eq(schoolMembers.id, data.coachMemberId),
            eq(schoolMembers.schoolId, ctx.schoolId)
          )
        ).limit(1);
        coachValue = mRows[0]?.id ?? null;
      }
    }
    const existingRows = await db.select().from(kokurikulerActivities).where(
      and(
        eq(kokurikulerActivities.id, activityId),
        eq(kokurikulerActivities.schoolId, ctx.schoolId)
      )
    ).limit(1);
    const existing = existingRows[0];
    if (!existing) return null;
    const nextForm = data.activityForm !== void 0 && data.activityForm.trim() ? data.activityForm.trim() : existing.activityForm;
    const nextName = data.name !== void 0 && data.name.trim() ? data.name.trim() : existing.name;
    const [updated] = await db.update(kokurikulerActivities).set({
      activityForm: nextForm,
      name: nextName,
      coachMemberId: coachValue,
      description: data.description !== void 0 ? data.description.trim() : void 0,
      sortOrder: data.sortOrder !== void 0 ? Math.max(1, Math.round(data.sortOrder)) : void 0
    }).where(
      and(
        eq(kokurikulerActivities.id, activityId),
        eq(kokurikulerActivities.schoolId, ctx.schoolId)
      )
    ).returning();
    if (updated && (nextName !== existing.name || nextForm !== existing.activityForm)) {
      await db.update(kokurikulerEntries).set({
        activityForm: nextForm,
        activityName: nextName,
        activityId: updated.id,
        updatedAt: /* @__PURE__ */ new Date()
      }).where(
        and(
          eq(kokurikulerEntries.schoolId, ctx.schoolId),
          or(
            eq(kokurikulerEntries.activityId, activityId),
            eq(kokurikulerEntries.activityName, existing.name)
          )
        )
      );
    }
    return updated ?? null;
  } catch (error) {
    console.error("Failed to updateKokurikulerActivity:", error);
    throw new Error("Gagal memperbarui kegiatan kokurikuler.", { cause: error });
  }
}
async function deleteKokurikulerActivity(ctx, activityId) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat menghapus kegiatan kokurikuler.");
  }
  try {
    const deleted = await db.delete(kokurikulerActivities).where(
      and(
        eq(kokurikulerActivities.id, activityId),
        eq(kokurikulerActivities.schoolId, ctx.schoolId)
      )
    ).returning({ id: kokurikulerActivities.id });
    return deleted.length > 0;
  } catch (error) {
    console.error("Failed to deleteKokurikulerActivity:", error);
    throw new Error("Gagal menghapus kegiatan kokurikuler.", { cause: error });
  }
}
async function saveKokurikulerActivityEntries(ctx, activityId, participants, scopedClassId, options) {
  try {
    const actRows = await db.select().from(kokurikulerActivities).where(
      and(
        eq(kokurikulerActivities.id, activityId),
        eq(kokurikulerActivities.schoolId, ctx.schoolId)
      )
    ).limit(1);
    const activity = actRows[0];
    if (!activity) {
      throw new Error("Kegiatan kokurikuler tidak ditemukan.");
    }
    const isAdminOrCoach = ctx.member.isAdmin || activity.coachMemberId === ctx.member.id;
    const isHomeroom = ctx.homeroomClassIds.length > 0;
    if (!isAdminOrCoach && !isHomeroom) {
      throw new Error(
        "Hanya Admin, Koordinator Kokurikuler, atau Wali Kelas yang dapat menilai kegiatan ini."
      );
    }
    if (!isAdminOrCoach && scopedClassId && !ctx.homeroomClassIds.includes(scopedClassId)) {
      throw new Error("Wali Kelas hanya dapat menilai kokurikuler untuk kelas perwaliannya.");
    }
    const schoolStudents = await db.select({ id: students.id, classId: students.classId }).from(students).where(eq(students.schoolId, ctx.schoolId));
    const allowedStudentIds = /* @__PURE__ */ new Set();
    for (const st of schoolStudents) {
      if (scopedClassId) {
        if (st.classId === scopedClassId) allowedStudentIds.add(st.id);
      } else if (!isAdminOrCoach) {
        if (st.classId !== null && ctx.homeroomClassIds.includes(st.classId)) {
          allowedStudentIds.add(st.id);
        }
      } else {
        allowedStudentIds.add(st.id);
      }
    }
    const defaultScopedActivityName = String(options?.activityName ?? "").trim() || activity.name;
    const replaceOtherForms = Boolean(options?.replaceOtherForms);
    return await db.transaction(async (tx) => {
      const targetIds = [...allowedStudentIds];
      if (replaceOtherForms) {
        const checkedIds = participants.map((p) => Number(p.studentId)).filter((sid) => allowedStudentIds.has(sid));
        if (checkedIds.length > 0) {
          await tx.delete(kokurikulerEntries).where(
            and(
              eq(kokurikulerEntries.schoolId, ctx.schoolId),
              inArray(kokurikulerEntries.studentId, checkedIds)
            )
          );
        }
      }
      if (scopedClassId || !isAdminOrCoach) {
        if (targetIds.length > 0) {
          await tx.delete(kokurikulerEntries).where(
            and(
              eq(kokurikulerEntries.schoolId, ctx.schoolId),
              inArray(kokurikulerEntries.studentId, targetIds),
              or(
                eq(kokurikulerEntries.activityId, activity.id),
                eq(kokurikulerEntries.activityName, activity.name)
              )
            )
          );
        }
      } else {
        await tx.delete(kokurikulerEntries).where(
          and(
            eq(kokurikulerEntries.schoolId, ctx.schoolId),
            or(
              eq(kokurikulerEntries.activityId, activity.id),
              eq(kokurikulerEntries.activityName, activity.name)
            )
          )
        );
      }
      const seenStudentIds = /* @__PURE__ */ new Set();
      const cleanRows = [];
      for (const item of participants) {
        const sid = Number(item.studentId);
        if (!allowedStudentIds.has(sid) || seenStudentIds.has(sid)) continue;
        seenStudentIds.add(sid);
        const resolvedName = String(item.activityName ?? "").trim() || defaultScopedActivityName;
        cleanRows.push({
          schoolId: ctx.schoolId,
          studentId: sid,
          activityId: activity.id,
          activityForm: activity.activityForm,
          activityName: resolvedName,
          predicate: String(item.predicate ?? "Baik").trim() || "Baik",
          description: String(item.description ?? "").trim() || `Menunjukkan capaian baik dalam kegiatan ${resolvedName} (${activity.activityForm}).`,
          updatedAt: /* @__PURE__ */ new Date()
        });
      }
      if (cleanRows.length > 0) {
        await tx.insert(kokurikulerEntries).values(cleanRows);
      }
      return await tx.select().from(kokurikulerEntries).where(
        and(
          eq(kokurikulerEntries.schoolId, ctx.schoolId),
          eq(kokurikulerEntries.activityId, activity.id)
        )
      ).orderBy(asc(kokurikulerEntries.id));
    });
  } catch (error) {
    console.error("Failed to saveKokurikulerActivityEntries:", error);
    if (error instanceof Error && (error.message.includes("Koordinator") || error.message.includes("Wali Kelas") || error.message.includes("tidak ditemukan"))) {
      throw error;
    }
    throw new Error("Gagal menyimpan penilaian kokurikuler.", { cause: error });
  }
}
async function replaceStudentKokurikulerEntries(ctx, studentId, items) {
  try {
    const owned = await db.select({ id: students.id, classId: students.classId }).from(students).where(and(eq(students.id, studentId), eq(students.schoolId, ctx.schoolId))).limit(1);
    const st = owned[0];
    if (!st) {
      throw new Error("Siswa tidak ditemukan.");
    }
    if (!ctx.member.isAdmin && (st.classId === null || !ctx.homeroomClassIds.includes(st.classId))) {
      throw new Error("Hanya Wali Kelas atau Admin yang dapat mengubah nilai kokurikuler siswa ini.");
    }
    const masterActivities = await db.select().from(kokurikulerActivities).where(eq(kokurikulerActivities.schoolId, ctx.schoolId));
    const activityById = new Map(masterActivities.map((a) => [a.id, a]));
    const activityByName = new Map(
      masterActivities.map((a) => [a.name.trim().toLowerCase(), a])
    );
    return await db.transaction(async (tx) => {
      await tx.delete(kokurikulerEntries).where(
        and(
          eq(kokurikulerEntries.studentId, studentId),
          eq(kokurikulerEntries.schoolId, ctx.schoolId)
        )
      );
      const cleanItems = [];
      for (const item of items) {
        const rawName = String(item.activityName ?? "").trim();
        const rawForm = String(item.activityForm ?? "").trim();
        if (!rawName && !rawForm) continue;
        const matchedById = item.activityId ? activityById.get(Number(item.activityId)) : void 0;
        const matchedByName = rawName ? activityByName.get(rawName.toLowerCase()) : void 0;
        const matched = matchedById ?? matchedByName;
        const finalForm = rawForm || matched?.activityForm || DEFAULT_KOKURIKULER_ACTIVITIES[0].activityForm;
        const finalName = rawName || matched?.name || finalForm;
        cleanItems.push({
          schoolId: ctx.schoolId,
          studentId,
          activityId: matched?.id ?? null,
          activityForm: finalForm,
          activityName: finalName,
          predicate: String(item.predicate ?? "Baik").trim() || "Baik",
          description: String(item.description ?? "").trim() || `Menunjukkan capaian baik dalam kegiatan ${finalName} (${finalForm}).`,
          updatedAt: /* @__PURE__ */ new Date()
        });
      }
      if (cleanItems.length === 0) return [];
      return await tx.insert(kokurikulerEntries).values(cleanItems).returning();
    });
  } catch (error) {
    console.error("Failed to replaceStudentKokurikulerEntries:", error);
    if (error instanceof Error && (error.message.includes("Wali Kelas") || error.message.includes("tidak ditemukan"))) {
      throw error;
    }
    throw new Error("Gagal menyimpan data kokurikuler siswa.", { cause: error });
  }
}
async function lookupPublicReport(nisn) {
  try {
    const cleanNisn = nisn.trim();
    if (!cleanNisn) return null;
    const studentRows = await db.select().from(students).where(
      and(
        eq(students.nisn, cleanNisn),
        eq(students.isPublished, true)
      )
    ).limit(1);
    const student = studentRows[0];
    if (!student || !student.schoolId) return null;
    const [
      settingsRows,
      subjectRows,
      gradeRows,
      extraRows,
      kokuActivityRows,
      kokuEntryRows,
      classRows
    ] = await Promise.all([
      db.select().from(schoolSettings).where(eq(schoolSettings.schoolId, student.schoolId)).limit(1),
      db.select().from(subjects).where(eq(subjects.schoolId, student.schoolId)).orderBy(asc(subjects.sortOrder)),
      db.select().from(grades).where(eq(grades.studentId, student.id)),
      db.select().from(extracurriculars).where(eq(extracurriculars.studentId, student.id)),
      db.select().from(kokurikulerActivities).where(eq(kokurikulerActivities.schoolId, student.schoolId)).orderBy(asc(kokurikulerActivities.sortOrder), asc(kokurikulerActivities.id)),
      db.select().from(kokurikulerEntries).where(eq(kokurikulerEntries.studentId, student.id)).orderBy(asc(kokurikulerEntries.id)),
      student.classId ? db.select().from(classes).where(eq(classes.id, student.classId)).limit(1) : Promise.resolve([])
    ]);
    const settings = settingsRows[0];
    if (!settings || !settings.portalEnabled) return null;
    let homeroomName = settings.homeroomTeacherName;
    let homeroomNip = settings.homeroomTeacherNip;
    let homeroomSignatureUrl = settings.homeroomSignatureUrl;
    const cls = classRows[0];
    if (cls?.homeroomMemberId) {
      const mRows = await db.select().from(schoolMembers).where(eq(schoolMembers.id, cls.homeroomMemberId)).limit(1);
      if (mRows[0]) {
        homeroomName = mRows[0].name;
        homeroomNip = mRows[0].nip || settings.homeroomTeacherNip;
        homeroomSignatureUrl = mRows[0].signatureUrl || settings.homeroomSignatureUrl;
      }
    }
    const { accessCode: _omit, ...safeStudent } = student;
    return {
      schoolSettings: {
        ...settings,
        phase: cls?.phase || "",
        majorName: cls?.major || "",
        homeroomTeacherName: homeroomName,
        homeroomTeacherNip: homeroomNip,
        homeroomSignatureUrl
      },
      student: safeStudent,
      subjects: subjectRows,
      grades: gradeRows,
      extracurriculars: extraRows,
      kokurikulerActivities: kokuActivityRows,
      kokurikulerEntries: kokuEntryRows
    };
  } catch (error) {
    console.error("Failed to lookupPublicReport:", error);
    throw new Error("Gagal mencari data rapor online.", { cause: error });
  }
}
async function getPublicLoginConfig() {
  try {
    const rows = await db.select({
      schoolName: schoolSettings.schoolName,
      schoolLogoUrl: schoolSettings.schoolLogoUrl,
      loginSlidesJson: schoolSettings.loginSlidesJson,
      portalEnabled: schoolSettings.portalEnabled
    }).from(schoolSettings).orderBy(desc(schoolSettings.updatedAt), asc(schoolSettings.id)).limit(1);
    const row = rows[0];
    if (!row) {
      return {
        schoolName: "E-Rapor Digital",
        schoolLogoUrl: "",
        loginSlidesJson: "[]",
        portalEnabled: true
      };
    }
    return {
      schoolName: row.schoolName || "E-Rapor Digital",
      schoolLogoUrl: row.schoolLogoUrl || "",
      loginSlidesJson: row.loginSlidesJson || "[]",
      portalEnabled: Boolean(row.portalEnabled)
    };
  } catch (error) {
    console.error("Failed to getPublicLoginConfig:", error);
    return {
      schoolName: "E-Rapor Digital",
      schoolLogoUrl: "",
      loginSlidesJson: "[]",
      portalEnabled: true
    };
  }
}
async function exportBackupSnapshot(ctx) {
  if (!ctx.member.isAdmin && ctx.homeroomClassIds.length === 0) {
    throw new Error("Akses ditolak. Hanya Admin atau Wali Kelas yang dapat mengekspor cadangan data.");
  }
  try {
    const workspace = await getWorkspaceData(ctx);
    const s = workspace.schoolSettings;
    const currentEmail = (ctx.user.email || ctx.member.email || "").trim().toLowerCase();
    const settingsSnapshot = s ? {
      schoolName: s.schoolName,
      npsn: s.npsn,
      address: s.address,
      academicYear: s.academicYear,
      semester: s.semester,
      className: s.className,
      phase: s.phase,
      principalName: s.principalName,
      principalNip: s.principalNip,
      homeroomTeacherName: s.homeroomTeacherName,
      homeroomTeacherNip: s.homeroomTeacherNip,
      reportCity: s.reportCity,
      reportDate: s.reportDate,
      schoolLogoUrl: s.schoolLogoUrl,
      principalSignatureUrl: s.principalSignatureUrl,
      homeroomSignatureUrl: s.homeroomSignatureUrl,
      coverSignCity: s.coverSignCity,
      coverSignDate: s.coverSignDate,
      coverSignerTitle: s.coverSignerTitle,
      coverPrincipalName: s.coverPrincipalName,
      coverPrincipalNip: s.coverPrincipalNip,
      coverPrincipalSignatureUrl: s.coverPrincipalSignatureUrl,
      coverShowSignatureImage: s.coverShowSignatureImage,
      portalEnabled: s.portalEnabled,
      loginSlidesJson: s.loginSlidesJson
    } : null;
    if (!ctx.member.isAdmin) {
      const homeroomSet = new Set(ctx.homeroomClassIds);
      const homeroomClasses = workspace.classes.filter((c) => homeroomSet.has(c.id));
      const homeroomStudents = workspace.students.filter(
        (st) => st.classId !== null && st.classId !== void 0 && homeroomSet.has(st.classId)
      );
      const homeroomStudentIds = new Set(homeroomStudents.map((st) => st.id));
      const homeroomGrades = workspace.grades.filter((g) => homeroomStudentIds.has(g.studentId));
      const homeroomExtras = workspace.extracurriculars.filter(
        (ext) => homeroomStudentIds.has(ext.studentId)
      );
      const homeroomKokurikuler = (workspace.kokurikulerEntries ?? []).filter(
        (entry) => homeroomStudentIds.has(entry.studentId)
      );
      return {
        version: 1,
        exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
        scope: "homeroom",
        ownerEmail: currentEmail,
        homeroomClassNames: homeroomClasses.map((c) => c.name),
        data: {
          schoolSettings: settingsSnapshot,
          classes: homeroomClasses.map((c) => ({
            id: c.id,
            name: c.name,
            major: c.major ?? "",
            phase: c.phase,
            sortOrder: c.sortOrder,
            homeroomMemberId: null,
            homeroomMemberEmail: null
          })),
          students: homeroomStudents.map((st) => ({
            id: st.id,
            classId: st.classId ?? null,
            nis: st.nis,
            nisn: st.nisn,
            fullName: st.fullName,
            gender: st.gender,
            birthPlace: st.birthPlace,
            birthDate: st.birthDate,
            religion: st.religion,
            className: st.className,
            parentName: st.parentName,
            address: st.address,
            sickDays: st.sickDays,
            permitDays: st.permitDays,
            absentDays: st.absentDays,
            homeroomNote: st.homeroomNote,
            promotionStatus: st.promotionStatus,
            accessCode: st.accessCode,
            isPublished: st.isPublished
          })),
          subjects: workspace.subjects.map((sub) => ({
            id: sub.id,
            code: sub.code,
            name: sub.name,
            category: sub.category,
            kktp: sub.kktp,
            teacherName: sub.teacherName,
            sortOrder: sub.sortOrder,
            tpHighTemplate: sub.tpHighTemplate,
            tpLowTemplate: sub.tpLowTemplate
          })),
          learningCompetencies: workspace.learningCompetencies.map((cp) => ({
            id: cp.id,
            subjectId: cp.subjectId,
            element: cp.element ?? "",
            code: cp.code,
            phase: cp.phase,
            description: cp.description,
            sortOrder: cp.sortOrder
          })),
          learningObjectives: workspace.learningObjectives.map((tp) => ({
            id: tp.id,
            subjectId: tp.subjectId,
            competencyId: tp.competencyId,
            code: tp.code,
            description: tp.description,
            sortOrder: tp.sortOrder
          })),
          grades: homeroomGrades.map((g) => ({
            studentId: g.studentId,
            subjectId: g.subjectId,
            formativeScore: g.formativeScore,
            midtermScore: g.midtermScore,
            finalExamScore: g.finalExamScore,
            finalScore: g.finalScore,
            predicate: g.predicate,
            competencyAchieved: g.competencyAchieved,
            competencyNeedsHelp: g.competencyNeedsHelp,
            tpScores: g.tpScores,
            achievedTpIds: g.achievedTpIds,
            needsHelpTpIds: g.needsHelpTpIds
          })),
          extracurriculars: homeroomExtras.map((ext) => ({
            studentId: ext.studentId,
            activityId: ext.activityId ?? null,
            activityName: ext.activityName,
            predicate: ext.predicate,
            description: ext.description
          })),
          kokurikulerEntries: homeroomKokurikuler.map((entry) => ({
            studentId: entry.studentId,
            activityId: entry.activityId ?? null,
            activityForm: entry.activityForm,
            activityName: entry.activityName,
            predicate: entry.predicate,
            description: entry.description
          }))
        }
      };
    }
    const memberEmailById = new Map(
      workspace.members.map((m) => [m.id, m.email.trim().toLowerCase()])
    );
    const subjectCodeById = new Map(
      workspace.subjects.map((sub) => [sub.id, sub.code.trim().toUpperCase()])
    );
    const classNameById = new Map(workspace.classes.map((cls) => [cls.id, cls.name.trim()]));
    return {
      version: 1,
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      scope: "school",
      data: {
        schoolSettings: settingsSnapshot,
        members: workspace.members.map((m) => ({
          id: m.id,
          email: m.email.trim().toLowerCase(),
          name: m.name,
          nip: m.nip ?? "",
          signatureUrl: m.signatureUrl ?? "",
          avatarUrl: m.avatarUrl ?? "",
          isAdmin: Boolean(m.isAdmin)
        })),
        majors: workspace.majors.map((m) => ({
          id: m.id,
          code: m.code,
          name: m.name,
          sortOrder: m.sortOrder
        })),
        classes: workspace.classes.map((c) => ({
          id: c.id,
          name: c.name,
          major: c.major ?? "",
          phase: c.phase,
          sortOrder: c.sortOrder,
          homeroomMemberId: c.homeroomMemberId ?? null,
          homeroomMemberEmail: c.homeroomMemberId ? memberEmailById.get(c.homeroomMemberId) ?? null : null
        })),
        teachingAssignments: workspace.teachingAssignments.map((a) => {
          const memberId = "memberId" in a && typeof a.memberId === "number" ? a.memberId : ctx.member.id;
          return {
            memberId,
            memberEmail: memberEmailById.get(memberId) ?? "",
            subjectId: a.subjectId,
            subjectCode: subjectCodeById.get(a.subjectId) ?? "",
            classId: a.classId,
            className: classNameById.get(a.classId) ?? ""
          };
        }),
        students: workspace.students.map((st) => ({
          id: st.id,
          classId: st.classId ?? null,
          nis: st.nis,
          nisn: st.nisn,
          fullName: st.fullName,
          gender: st.gender,
          birthPlace: st.birthPlace,
          birthDate: st.birthDate,
          religion: st.religion,
          className: st.className,
          parentName: st.parentName,
          address: st.address,
          sickDays: st.sickDays,
          permitDays: st.permitDays,
          absentDays: st.absentDays,
          homeroomNote: st.homeroomNote,
          promotionStatus: st.promotionStatus,
          accessCode: st.accessCode,
          isPublished: st.isPublished
        })),
        subjects: workspace.subjects.map((sub) => ({
          id: sub.id,
          code: sub.code,
          name: sub.name,
          category: sub.category,
          kktp: sub.kktp,
          teacherName: sub.teacherName,
          sortOrder: sub.sortOrder,
          tpHighTemplate: sub.tpHighTemplate,
          tpLowTemplate: sub.tpLowTemplate
        })),
        learningCompetencies: workspace.learningCompetencies.map((cp) => ({
          id: cp.id,
          subjectId: cp.subjectId,
          element: cp.element ?? "",
          code: cp.code,
          phase: cp.phase,
          description: cp.description,
          sortOrder: cp.sortOrder
        })),
        learningObjectives: workspace.learningObjectives.map((tp) => ({
          id: tp.id,
          subjectId: tp.subjectId,
          competencyId: tp.competencyId,
          code: tp.code,
          description: tp.description,
          sortOrder: tp.sortOrder
        })),
        grades: workspace.grades.map((g) => ({
          studentId: g.studentId,
          subjectId: g.subjectId,
          formativeScore: g.formativeScore,
          midtermScore: g.midtermScore,
          finalExamScore: g.finalExamScore,
          finalScore: g.finalScore,
          predicate: g.predicate,
          competencyAchieved: g.competencyAchieved,
          competencyNeedsHelp: g.competencyNeedsHelp,
          tpScores: g.tpScores,
          achievedTpIds: g.achievedTpIds,
          needsHelpTpIds: g.needsHelpTpIds
        })),
        extracurricularActivities: workspace.extracurricularActivities.map((act) => ({
          id: act.id,
          name: act.name,
          coachMemberId: act.coachMemberId,
          coachMemberEmail: act.coachMemberId ? memberEmailById.get(act.coachMemberId) ?? null : null,
          description: act.description,
          sortOrder: act.sortOrder
        })),
        extracurriculars: workspace.extracurriculars.map((ext) => ({
          studentId: ext.studentId,
          activityId: ext.activityId ?? null,
          activityName: ext.activityName,
          predicate: ext.predicate,
          description: ext.description
        })),
        kokurikulerActivities: (workspace.kokurikulerActivities ?? []).map((act) => ({
          id: act.id,
          activityForm: act.activityForm,
          name: act.name,
          coachMemberId: act.coachMemberId,
          coachMemberEmail: act.coachMemberId ? memberEmailById.get(act.coachMemberId) ?? null : null,
          description: act.description,
          sortOrder: act.sortOrder
        })),
        kokurikulerEntries: (workspace.kokurikulerEntries ?? []).map((entry) => ({
          studentId: entry.studentId,
          activityId: entry.activityId ?? null,
          activityForm: entry.activityForm,
          activityName: entry.activityName,
          predicate: entry.predicate,
          description: entry.description
        })),
        alumni: (workspace.alumni ?? []).map((a) => ({
          nis: a.nis,
          nisn: a.nisn,
          fullName: a.fullName,
          gender: a.gender,
          birthPlace: a.birthPlace,
          birthDate: a.birthDate,
          religion: a.religion,
          lastClassName: a.lastClassName,
          majorName: a.majorName,
          graduationYear: a.graduationYear,
          graduationStatus: a.graduationStatus,
          parentName: a.parentName,
          address: a.address,
          phone: a.phone,
          notes: a.notes
        }))
      }
    };
  } catch (error) {
    console.error("Failed to exportBackupSnapshot:", error);
    throw new Error("Gagal membuat file cadangan data.", { cause: error });
  }
}
async function restoreHomeroomBackupSnapshot(ctx, payload) {
  if (ctx.homeroomClassIds.length === 0) {
    throw new Error("Akses ditolak. Akun Anda tidak memiliki kelas perwalian aktif.");
  }
  const hasSchoolMembers = Array.isArray(payload.data.members) && payload.data.members.length > 0;
  const hasSchoolMajors = Array.isArray(payload.data.majors) && payload.data.majors.length > 0;
  const hasSchoolAssignments = Array.isArray(payload.data.teachingAssignments) && payload.data.teachingAssignments.length > 0;
  if (payload.scope === "school" || hasSchoolMembers || hasSchoolMajors || hasSchoolAssignments) {
    throw new Error(
      "Akses ditolak. File ini adalah cadangan penuh sekolah. Wali Kelas hanya dapat memulihkan file backup kelas perwaliannya sendiri."
    );
  }
  const rawStudents = Array.isArray(payload.data.students) ? payload.data.students : [];
  const rawSubjects = Array.isArray(payload.data.subjects) ? payload.data.subjects : [];
  const rawTps = Array.isArray(payload.data.learningObjectives) ? payload.data.learningObjectives : [];
  const rawGrades = Array.isArray(payload.data.grades) ? payload.data.grades : [];
  const rawExtras = Array.isArray(payload.data.extracurriculars) ? payload.data.extracurriculars : [];
  const rawKokurikulerEntries = Array.isArray(payload.data.kokurikulerEntries) ? payload.data.kokurikulerEntries : [];
  const rawBackedClasses = Array.isArray(payload.data.classes) ? payload.data.classes : [];
  if (rawStudents.length > 1e3 || rawSubjects.length > 100 || rawGrades.length > 2e4 || rawExtras.length > 5e3) {
    throw new Error("Ukuran data di dalam file backup melebihi batas yang diizinkan.");
  }
  const clampScore = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
  const clampInt = (n) => Math.max(0, Math.round(Number(n) || 0));
  return await db.transaction(async (tx) => {
    const homeroomClasses = await tx.select().from(classes).where(
      and(eq(classes.schoolId, ctx.schoolId), inArray(classes.id, ctx.homeroomClassIds))
    );
    if (homeroomClasses.length === 0) {
      throw new Error("Kelas perwalian Anda tidak ditemukan di sekolah ini.");
    }
    const homeroomClassIds = homeroomClasses.map((c) => c.id);
    const homeroomClassById = new Map(homeroomClasses.map((c) => [c.id, c]));
    const homeroomClassByName = new Map(
      homeroomClasses.map((c) => [c.name.trim().toLowerCase(), c])
    );
    const backedClassNameById = /* @__PURE__ */ new Map();
    for (const bc of rawBackedClasses) {
      if (bc && bc.id && bc.name) {
        backedClassNameById.set(Number(bc.id), String(bc.name).trim());
      }
    }
    const resolveTargetHomeroomClass = (st) => {
      const cname = String(st.className ?? "").trim();
      if (cname && homeroomClassByName.has(cname.toLowerCase())) {
        return homeroomClassByName.get(cname.toLowerCase());
      }
      if (st.classId) {
        const mappedName = backedClassNameById.get(Number(st.classId));
        if (mappedName && homeroomClassByName.has(mappedName.toLowerCase())) {
          return homeroomClassByName.get(mappedName.toLowerCase());
        }
        if (homeroomClassById.has(Number(st.classId))) {
          return homeroomClassById.get(Number(st.classId));
        }
      }
      return null;
    };
    const matchedStudentEntries = rawStudents.filter((st) => st && st.fullName && st.nisn).map((st) => ({ st, targetClass: resolveTargetHomeroomClass(st) })).filter(
      (entry) => entry.targetClass !== null
    );
    if (rawStudents.length > 0 && matchedStudentEntries.length === 0) {
      throw new Error(
        "Data murid pada file backup tidak cocok dengan kelas perwalian Anda. Pemulihan dibatalkan agar data kelas aktif tidak terhapus."
      );
    }
    if (rawStudents.length === 0 && Array.isArray(payload.homeroomClassNames) && payload.homeroomClassNames.length > 0 && !payload.homeroomClassNames.some(
      (n) => homeroomClassByName.has(String(n || "").trim().toLowerCase())
    )) {
      throw new Error(
        "File backup ini milik kelas lain dan bukan kelas perwalian Anda. Pemulihan dibatalkan."
      );
    }
    const [liveSubjects, liveTps, liveActivities, liveKokuActivities, existingHomeroomStudents] = await Promise.all([
      tx.select().from(subjects).where(eq(subjects.schoolId, ctx.schoolId)),
      tx.select().from(learningObjectives).where(eq(learningObjectives.schoolId, ctx.schoolId)),
      tx.select().from(extracurricularActivities).where(eq(extracurricularActivities.schoolId, ctx.schoolId)),
      tx.select().from(kokurikulerActivities).where(eq(kokurikulerActivities.schoolId, ctx.schoolId)),
      tx.select({ id: students.id }).from(students).where(
        and(eq(students.schoolId, ctx.schoolId), inArray(students.classId, homeroomClassIds))
      )
    ]);
    const existingStudentIds = existingHomeroomStudents.map((s) => s.id);
    if (existingStudentIds.length > 0) {
      await tx.delete(kokurikulerEntries).where(
        and(
          eq(kokurikulerEntries.schoolId, ctx.schoolId),
          inArray(kokurikulerEntries.studentId, existingStudentIds)
        )
      );
      await tx.delete(extracurriculars).where(
        and(
          eq(extracurriculars.schoolId, ctx.schoolId),
          inArray(extracurriculars.studentId, existingStudentIds)
        )
      );
      await tx.delete(grades).where(
        and(eq(grades.schoolId, ctx.schoolId), inArray(grades.studentId, existingStudentIds))
      );
      await tx.delete(students).where(
        and(eq(students.schoolId, ctx.schoolId), inArray(students.id, existingStudentIds))
      );
    }
    const studentIdMap = /* @__PURE__ */ new Map();
    let insertedStudentsCount = 0;
    for (const { st, targetClass } of matchedStudentEntries) {
      const nis = String(st.nis ?? "").trim();
      const inserted = await tx.insert(students).values({
        userId: ctx.user.id,
        schoolId: ctx.schoolId,
        classId: targetClass.id,
        nis: nis || String(st.nisn).slice(-6),
        nisn: String(st.nisn).trim(),
        fullName: String(st.fullName).trim(),
        gender: st.gender === "P" ? "P" : "L",
        birthPlace: String(st.birthPlace ?? "Jakarta").trim(),
        birthDate: String(st.birthDate ?? "2010-01-01").trim(),
        religion: String(st.religion ?? "Islam").trim(),
        className: targetClass.name,
        parentName: String(st.parentName ?? "-").trim(),
        address: String(st.address ?? "-").trim(),
        sickDays: clampInt(st.sickDays),
        permitDays: clampInt(st.permitDays),
        absentDays: clampInt(st.absentDays),
        homeroomNote: String(st.homeroomNote ?? ""),
        promotionStatus: String(st.promotionStatus ?? "Naik ke Kelas Berikutnya"),
        accessCode: String(st.accessCode ?? "").trim().toUpperCase() || `${nis.slice(-4) || "1000"}26`,
        isPublished: Boolean(st.isPublished)
      }).returning({ id: students.id });
      if (inserted[0]) {
        studentIdMap.set(Number(st.id), inserted[0].id);
        insertedStudentsCount += 1;
      }
    }
    const liveSubjectById = new Map(liveSubjects.map((s) => [s.id, s]));
    const liveSubjectIdByCode = new Map(
      liveSubjects.map((s) => [s.code.trim().toUpperCase(), s.id])
    );
    const backupSubjectCodeById = new Map(
      rawSubjects.map((s) => [Number(s.id), String(s.code ?? "").trim().toUpperCase()])
    );
    const resolveLiveSubjectId = (oldSubId) => {
      const numId = Number(oldSubId);
      const code = backupSubjectCodeById.get(numId);
      if (code && liveSubjectIdByCode.has(code)) {
        return liveSubjectIdByCode.get(code);
      }
      if (liveSubjectById.has(numId)) {
        return numId;
      }
      return null;
    };
    const liveTpById = new Map(liveTps.map((tp) => [tp.id, tp]));
    const liveTpIdBySubjectAndCode = new Map(
      liveTps.map((tp) => [`${tp.subjectId}:${tp.code.trim().toUpperCase()}`, tp.id])
    );
    const backupTpInfoById = new Map(
      rawTps.map((tp) => [
        Number(tp.id),
        {
          code: String(tp.code ?? "").trim().toUpperCase()
        }
      ])
    );
    const resolveLiveTpId = (oldTpId, targetLiveSubjectId) => {
      const numId = Number(oldTpId);
      const info = backupTpInfoById.get(numId);
      if (info?.code) {
        const matched = liveTpIdBySubjectAndCode.get(`${targetLiveSubjectId}:${info.code}`);
        if (matched) return matched;
      }
      const direct = liveTpById.get(numId);
      if (direct && direct.subjectId === targetLiveSubjectId) {
        return direct.id;
      }
      return null;
    };
    const remapTpList = (raw, targetLiveSubjectId) => {
      if (!raw) return "[]";
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return "[]";
        const remapped = parsed.map((oldId) => resolveLiveTpId(oldId, targetLiveSubjectId)).filter((n) => Number.isInteger(n));
        return JSON.stringify(remapped);
      } catch {
        return "[]";
      }
    };
    const remapTpScores = (raw, targetLiveSubjectId) => {
      if (!raw) return "{}";
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return "{}";
        const out = {};
        for (const [oldIdStr, val] of Object.entries(parsed)) {
          const newId = resolveLiveTpId(oldIdStr, targetLiveSubjectId);
          if (newId) {
            out[String(newId)] = clampScore(val);
          }
        }
        return JSON.stringify(out);
      } catch {
        return "{}";
      }
    };
    const gradeDedupe = /* @__PURE__ */ new Set();
    const gradeInserts = [];
    for (const g of rawGrades) {
      const newStudentId = studentIdMap.get(Number(g.studentId));
      const newSubjectId = resolveLiveSubjectId(g.subjectId);
      if (!newStudentId || !newSubjectId) continue;
      const pairKey = `${newStudentId}-${newSubjectId}`;
      if (gradeDedupe.has(pairKey)) continue;
      gradeDedupe.add(pairKey);
      gradeInserts.push({
        userId: ctx.user.id,
        schoolId: ctx.schoolId,
        studentId: newStudentId,
        subjectId: newSubjectId,
        formativeScore: clampScore(g.formativeScore),
        midtermScore: clampScore(g.midtermScore),
        finalExamScore: clampScore(g.finalExamScore),
        finalScore: clampScore(g.finalScore),
        predicate: ["A", "B", "C", "D"].includes(String(g.predicate)) ? String(g.predicate) : "B",
        competencyAchieved: String(g.competencyAchieved ?? ""),
        competencyNeedsHelp: String(g.competencyNeedsHelp ?? ""),
        tpScores: remapTpScores(g.tpScores, newSubjectId),
        achievedTpIds: remapTpList(g.achievedTpIds, newSubjectId),
        needsHelpTpIds: remapTpList(g.needsHelpTpIds, newSubjectId),
        updatedAt: /* @__PURE__ */ new Date()
      });
    }
    if (gradeInserts.length > 0) {
      await tx.insert(grades).values(gradeInserts);
    }
    const liveActivityByName = new Map(
      liveActivities.map((a) => [a.name.trim().toLowerCase(), a.id])
    );
    const extraInserts = [];
    for (const ext of rawExtras) {
      const newStudentId = studentIdMap.get(Number(ext.studentId));
      if (!newStudentId || !ext.activityName || !String(ext.activityName).trim()) continue;
      const cleanActivityName = String(ext.activityName).trim();
      const resolvedActivityId = liveActivityByName.get(cleanActivityName.toLowerCase()) ?? null;
      extraInserts.push({
        userId: ctx.user.id,
        schoolId: ctx.schoolId,
        studentId: newStudentId,
        activityId: resolvedActivityId,
        activityName: cleanActivityName,
        predicate: String(ext.predicate ?? "Baik").trim(),
        description: String(ext.description ?? "-").trim()
      });
    }
    if (extraInserts.length > 0) {
      await tx.insert(extracurriculars).values(extraInserts);
    }
    const liveKokuByName = new Map(
      liveKokuActivities.map((a) => [a.name.trim().toLowerCase(), a])
    );
    const kokuInserts = [];
    for (const entry of rawKokurikulerEntries) {
      const newStudentId = studentIdMap.get(Number(entry.studentId));
      if (!newStudentId || !entry.activityName || !String(entry.activityName).trim()) continue;
      const cleanName = String(entry.activityName).trim();
      const matched = liveKokuByName.get(cleanName.toLowerCase());
      kokuInserts.push({
        schoolId: ctx.schoolId,
        studentId: newStudentId,
        activityId: matched?.id ?? null,
        activityForm: String(entry.activityForm ?? matched?.activityForm ?? "").trim(),
        activityName: cleanName,
        predicate: String(entry.predicate ?? "Baik").trim(),
        description: String(entry.description ?? "-").trim(),
        updatedAt: /* @__PURE__ */ new Date()
      });
    }
    if (kokuInserts.length > 0) {
      await tx.insert(kokurikulerEntries).values(kokuInserts);
    }
    return {
      studentsCount: insertedStudentsCount,
      subjectsCount: liveSubjects.length,
      gradesCount: gradeInserts.length,
      extracurricularsCount: extraInserts.length,
      classesCount: homeroomClasses.length
    };
  });
}
async function restoreBackupSnapshot(ctx, payload) {
  if (!ctx.member.isAdmin && ctx.homeroomClassIds.length === 0) {
    throw new Error(
      "Akses ditolak. Hanya Admin Sekolah atau Wali Kelas yang dapat memulihkan cadangan data."
    );
  }
  try {
    if (!payload || payload.version !== 1 || !payload.data) {
      throw new Error("Format file backup tidak valid atau tidak didukung.");
    }
    if (!ctx.member.isAdmin) {
      return await restoreHomeroomBackupSnapshot(ctx, payload);
    }
    if (payload.scope === "homeroom") {
      throw new Error(
        "File ini adalah arsip khusus Wali Kelas (per kelas), bukan cadangan penuh sekolah. Buka lewat akun Wali Kelas bersangkutan atau pilih file cadangan penuh sekolah."
      );
    }
    const hasMembers = Array.isArray(payload.data.members);
    const hasMajors = Array.isArray(payload.data.majors);
    const hasClasses = Array.isArray(payload.data.classes);
    const hasAssignments = Array.isArray(payload.data.teachingAssignments);
    const hasActivities = Array.isArray(payload.data.extracurricularActivities);
    const hasKokurikulerActivities = Array.isArray(payload.data.kokurikulerActivities);
    const hasAlumni = Array.isArray(payload.data.alumni);
    const rawMembers = hasMembers ? payload.data.members : [];
    const rawMajors = hasMajors ? payload.data.majors : [];
    const rawBackedClasses = hasClasses ? payload.data.classes : [];
    const rawAssignments = hasAssignments ? payload.data.teachingAssignments : [];
    const rawStudents = Array.isArray(payload.data.students) ? payload.data.students : [];
    const rawSubjects = Array.isArray(payload.data.subjects) ? payload.data.subjects : [];
    const rawGrades = Array.isArray(payload.data.grades) ? payload.data.grades : [];
    const rawActivities = hasActivities ? payload.data.extracurricularActivities : [];
    const rawExtras = Array.isArray(payload.data.extracurriculars) ? payload.data.extracurriculars : [];
    const rawKokurikulerActivities = hasKokurikulerActivities ? payload.data.kokurikulerActivities : [];
    const rawKokurikulerEntries = Array.isArray(payload.data.kokurikulerEntries) ? payload.data.kokurikulerEntries : [];
    const rawAlumni = hasAlumni ? payload.data.alumni : [];
    if (rawMembers.length > 500 || rawStudents.length > 1e3 || rawSubjects.length > 100 || rawGrades.length > 2e4 || rawExtras.length > 5e3 || rawKokurikulerEntries.length > 5e3 || rawAlumni.length > 5e3) {
      throw new Error("Ukuran data di dalam file backup melebihi batas yang diizinkan.");
    }
    const clampScore = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
    const clampInt = (n) => Math.max(0, Math.round(Number(n) || 0));
    return await db.transaction(async (tx) => {
      const [
        prevSubjects,
        prevAssignments,
        existingMemberRows,
        existingActivityRows,
        existingKokuActivityRows
      ] = await Promise.all([
        tx.select({ id: subjects.id, code: subjects.code }).from(subjects).where(eq(subjects.schoolId, ctx.schoolId)),
        tx.select({
          memberId: teachingAssignments.memberId,
          subjectId: teachingAssignments.subjectId,
          classId: teachingAssignments.classId
        }).from(teachingAssignments).where(eq(teachingAssignments.schoolId, ctx.schoolId)),
        tx.select().from(schoolMembers).where(eq(schoolMembers.schoolId, ctx.schoolId)),
        tx.select().from(extracurricularActivities).where(eq(extracurricularActivities.schoolId, ctx.schoolId)),
        tx.select().from(kokurikulerActivities).where(eq(kokurikulerActivities.schoolId, ctx.schoolId))
      ]);
      const prevSubjectCodeById = new Map(prevSubjects.map((s) => [s.id, s.code.toUpperCase()]));
      const preservedAssignments = prevAssignments.map((a) => ({
        memberId: a.memberId,
        classId: a.classId,
        subjectCode: prevSubjectCodeById.get(a.subjectId) ?? ""
      })).filter((a) => a.subjectCode);
      const userIdByEmail = /* @__PURE__ */ new Map();
      existingMemberRows.forEach((m) => {
        if (m.userId && m.email) {
          userIdByEmail.set(m.email.trim().toLowerCase(), m.userId);
        }
      });
      const currentAdminEmail = (ctx.user.email || ctx.member.email || "").trim().toLowerCase();
      if (currentAdminEmail) {
        userIdByEmail.set(currentAdminEmail, ctx.user.id);
      }
      if (hasMembers && rawMembers.length > 0) {
        const backedEmails = [
          ...new Set(
            rawMembers.map((m) => String(m?.email ?? "").trim().toLowerCase()).filter(Boolean)
          )
        ];
        if (backedEmails.length > 0) {
          const matchingUsers = await tx.select({ id: users.id, email: users.email }).from(users).where(inArray(users.email, backedEmails));
          matchingUsers.forEach((u) => {
            if (u.email) {
              userIdByEmail.set(u.email.trim().toLowerCase(), u.id);
            }
          });
        }
      }
      await tx.delete(kokurikulerEntries).where(eq(kokurikulerEntries.schoolId, ctx.schoolId));
      await tx.delete(extracurriculars).where(eq(extracurriculars.schoolId, ctx.schoolId));
      await tx.delete(grades).where(eq(grades.schoolId, ctx.schoolId));
      await tx.delete(teachingAssignments).where(eq(teachingAssignments.schoolId, ctx.schoolId));
      await tx.delete(learningObjectives).where(eq(learningObjectives.schoolId, ctx.schoolId));
      await tx.delete(learningCompetencies).where(eq(learningCompetencies.schoolId, ctx.schoolId));
      await tx.delete(students).where(eq(students.schoolId, ctx.schoolId));
      await tx.delete(subjects).where(eq(subjects.schoolId, ctx.schoolId));
      if (hasKokurikulerActivities) {
        await tx.delete(kokurikulerActivities).where(eq(kokurikulerActivities.schoolId, ctx.schoolId));
      }
      if (hasActivities) {
        await tx.delete(extracurricularActivities).where(eq(extracurricularActivities.schoolId, ctx.schoolId));
      }
      if (hasClasses) {
        await tx.delete(classes).where(eq(classes.schoolId, ctx.schoolId));
      }
      if (hasMajors) {
        await tx.delete(schoolMajors).where(eq(schoolMajors.schoolId, ctx.schoolId));
      }
      if (hasMembers) {
        await tx.delete(schoolMembers).where(eq(schoolMembers.schoolId, ctx.schoolId));
      }
      if (hasAlumni) {
        await tx.delete(alumni).where(eq(alumni.schoolId, ctx.schoolId));
      }
      const cfg = payload.data.schoolSettings;
      if (cfg && typeof cfg.schoolName === "string" && cfg.schoolName.trim()) {
        await tx.update(schoolSettings).set({
          schoolName: String(cfg.schoolName).trim(),
          npsn: String(cfg.npsn ?? "").trim(),
          address: String(cfg.address ?? "").trim(),
          academicYear: String(cfg.academicYear ?? "2026/2027").trim(),
          semester: cfg.semester === "Genap" ? "Genap" : "Ganjil",
          className: String(cfg.className ?? "X").trim(),
          phase: String(cfg.phase ?? "Fase E").trim(),
          principalName: String(cfg.principalName ?? "").trim(),
          principalNip: String(cfg.principalNip ?? "").trim(),
          homeroomTeacherName: String(cfg.homeroomTeacherName ?? "").trim(),
          homeroomTeacherNip: String(cfg.homeroomTeacherNip ?? "").trim(),
          reportCity: String(cfg.reportCity ?? "").trim(),
          reportDate: String(cfg.reportDate ?? "").trim(),
          schoolLogoUrl: sanitizeImageUrl(cfg.schoolLogoUrl),
          principalSignatureUrl: sanitizeImageUrl(cfg.principalSignatureUrl),
          homeroomSignatureUrl: sanitizeImageUrl(cfg.homeroomSignatureUrl),
          coverSignCity: String(cfg.coverSignCity ?? "").trim(),
          coverSignDate: String(cfg.coverSignDate ?? "").trim(),
          coverSignerTitle: String(cfg.coverSignerTitle ?? "Kepala Sekolah,").trim() || "Kepala Sekolah,",
          coverPrincipalName: String(cfg.coverPrincipalName ?? "").trim(),
          coverPrincipalNip: String(cfg.coverPrincipalNip ?? "").trim(),
          coverPrincipalSignatureUrl: sanitizeImageUrl(cfg.coverPrincipalSignatureUrl),
          coverShowSignatureImage: cfg.coverShowSignatureImage !== false,
          portalEnabled: Boolean(cfg.portalEnabled),
          loginSlidesJson: cfg.loginSlidesJson !== void 0 ? sanitizeLoginSlidesJson(cfg.loginSlidesJson) : "[]",
          updatedAt: /* @__PURE__ */ new Date()
        }).where(eq(schoolSettings.schoolId, ctx.schoolId));
      }
      const memberIdMap = /* @__PURE__ */ new Map();
      const memberByEmail = /* @__PURE__ */ new Map();
      let restoredMembersCount = 0;
      if (hasMembers) {
        for (const mem of rawMembers) {
          const cleanEmail = String(mem?.email ?? "").trim().toLowerCase();
          if (!cleanEmail) continue;
          if (memberByEmail.has(cleanEmail)) {
            if (mem.id) {
              memberIdMap.set(Number(mem.id), memberByEmail.get(cleanEmail));
            }
            continue;
          }
          const isCurrentAdmin = Boolean(currentAdminEmail && cleanEmail === currentAdminEmail);
          const [insertedMem] = await tx.insert(schoolMembers).values({
            schoolId: ctx.schoolId,
            userId: isCurrentAdmin ? ctx.user.id : userIdByEmail.get(cleanEmail) ?? null,
            email: cleanEmail,
            name: String(mem.name ?? "").trim() || cleanEmail.split("@")[0],
            nip: String(mem.nip ?? "").trim(),
            signatureUrl: sanitizeImageUrl(mem.signatureUrl),
            avatarUrl: sanitizeAvatarUrl(mem.avatarUrl),
            isAdmin: isCurrentAdmin ? true : Boolean(mem.isAdmin)
          }).returning({ id: schoolMembers.id });
          if (insertedMem) {
            if (mem.id) memberIdMap.set(Number(mem.id), insertedMem.id);
            memberByEmail.set(cleanEmail, insertedMem.id);
            restoredMembersCount += 1;
          }
        }
        if (currentAdminEmail && !memberByEmail.has(currentAdminEmail)) {
          const [selfMem] = await tx.insert(schoolMembers).values({
            schoolId: ctx.schoolId,
            userId: ctx.user.id,
            email: currentAdminEmail,
            name: ctx.member.name || ctx.user.name || currentAdminEmail.split("@")[0],
            nip: ctx.member.nip || "",
            signatureUrl: ctx.member.signatureUrl || "",
            avatarUrl: ctx.member.avatarUrl || "",
            isAdmin: true
          }).returning({ id: schoolMembers.id });
          if (selfMem) {
            memberIdMap.set(ctx.member.id, selfMem.id);
            memberByEmail.set(currentAdminEmail, selfMem.id);
            restoredMembersCount += 1;
          }
        }
      } else {
        existingMemberRows.forEach((m) => {
          memberIdMap.set(m.id, m.id);
          if (m.email) memberByEmail.set(m.email.trim().toLowerCase(), m.id);
        });
        restoredMembersCount = existingMemberRows.length;
      }
      const resolveMemberId = (oldId, email) => {
        if (oldId && memberIdMap.has(Number(oldId))) {
          return memberIdMap.get(Number(oldId));
        }
        const cleanEmail = String(email ?? "").trim().toLowerCase();
        if (cleanEmail && memberByEmail.has(cleanEmail)) {
          return memberByEmail.get(cleanEmail);
        }
        return null;
      };
      const majorByName = /* @__PURE__ */ new Map();
      if (!hasMajors) {
        const existingMajors = await tx.select().from(schoolMajors).where(eq(schoolMajors.schoolId, ctx.schoolId));
        existingMajors.forEach((m) => majorByName.set(m.name.trim().toLowerCase(), m.id));
      }
      for (const maj of rawMajors) {
        if (!maj || !maj.name || !String(maj.name).trim()) continue;
        const cleanName = String(maj.name).trim();
        if (!majorByName.has(cleanName.toLowerCase())) {
          const [insertedMaj] = await tx.insert(schoolMajors).values({
            schoolId: ctx.schoolId,
            code: String(maj.code ?? "").trim().toUpperCase(),
            name: cleanName,
            sortOrder: Math.max(1, clampInt(maj.sortOrder ?? 1))
          }).onConflictDoNothing().returning({ id: schoolMajors.id });
          if (insertedMaj) {
            majorByName.set(cleanName.toLowerCase(), insertedMaj.id);
          }
        }
      }
      const classIdMap = /* @__PURE__ */ new Map();
      const existingClasses = hasClasses ? [] : await tx.select().from(classes).where(eq(classes.schoolId, ctx.schoolId));
      const classByName = new Map(existingClasses.map((c) => [c.name.toLowerCase(), c]));
      let restoredClassesCount = existingClasses.length;
      for (const clsItem of rawBackedClasses) {
        if (!clsItem || !clsItem.name || !String(clsItem.name).trim()) continue;
        const cname = String(clsItem.name).trim();
        const majorName = String(clsItem.major ?? "").trim();
        let resolvedMajorId = majorName ? majorByName.get(majorName.toLowerCase()) ?? null : null;
        if (majorName && !resolvedMajorId) {
          const [insertedMaj] = await tx.insert(schoolMajors).values({
            schoolId: ctx.schoolId,
            code: "",
            name: majorName,
            sortOrder: majorByName.size + 1
          }).onConflictDoNothing().returning({ id: schoolMajors.id });
          if (insertedMaj) {
            resolvedMajorId = insertedMaj.id;
            majorByName.set(majorName.toLowerCase(), insertedMaj.id);
          }
        }
        const resolvedHomeroomId = resolveMemberId(
          clsItem.homeroomMemberId,
          clsItem.homeroomMemberEmail
        );
        const existingCls = classByName.get(cname.toLowerCase());
        if (!existingCls) {
          const [createdCls] = await tx.insert(classes).values({
            schoolId: ctx.schoolId,
            name: cname,
            majorId: resolvedMajorId,
            major: majorName,
            phase: String(clsItem.phase ?? "Fase E").trim() || "Fase E",
            homeroomMemberId: resolvedHomeroomId,
            sortOrder: Math.max(1, clampInt(clsItem.sortOrder ?? classByName.size + 1))
          }).returning();
          classByName.set(cname.toLowerCase(), createdCls);
          if (clsItem.id) classIdMap.set(Number(clsItem.id), createdCls.id);
          restoredClassesCount += 1;
        } else if (clsItem.id) {
          classIdMap.set(Number(clsItem.id), existingCls.id);
        }
      }
      const subjectIdMap = /* @__PURE__ */ new Map();
      const newSubjectIdByCode = /* @__PURE__ */ new Map();
      let insertedSubjectsCount = 0;
      for (const sub of rawSubjects) {
        if (!sub || !sub.name || !sub.code) continue;
        const cleanCode = String(sub.code).trim().toUpperCase();
        const inserted = await tx.insert(subjects).values({
          userId: ctx.user.id,
          schoolId: ctx.schoolId,
          code: cleanCode,
          name: String(sub.name).trim(),
          category: normalizeSubjectCategoryValue(sub.category),
          kktp: clampScore(sub.kktp ?? 75),
          teacherName: String(sub.teacherName ?? "").trim(),
          sortOrder: Math.max(1, clampInt(sub.sortOrder ?? 1)),
          tpHighTemplate: String(sub.tpHighTemplate ?? "").trim(),
          tpLowTemplate: String(sub.tpLowTemplate ?? "").trim()
        }).returning({ id: subjects.id });
        if (inserted[0]) {
          subjectIdMap.set(Number(sub.id), inserted[0].id);
          newSubjectIdByCode.set(cleanCode, inserted[0].id);
          insertedSubjectsCount += 1;
        }
      }
      const restoredAssignments = [];
      const seenAssignKeys = /* @__PURE__ */ new Set();
      if (hasAssignments) {
        for (const assign of rawAssignments) {
          const newMemberId = resolveMemberId(assign.memberId, assign.memberEmail);
          const newSubId = subjectIdMap.get(Number(assign.subjectId)) ?? (assign.subjectCode ? newSubjectIdByCode.get(String(assign.subjectCode).trim().toUpperCase()) : void 0);
          const newClassId = classIdMap.get(Number(assign.classId)) ?? (assign.className ? classByName.get(String(assign.className).trim().toLowerCase())?.id : void 0);
          if (!newMemberId || !newSubId || !newClassId) continue;
          const key = `${newMemberId}-${newSubId}-${newClassId}`;
          if (seenAssignKeys.has(key)) continue;
          seenAssignKeys.add(key);
          restoredAssignments.push({
            schoolId: ctx.schoolId,
            memberId: newMemberId,
            subjectId: newSubId,
            classId: newClassId
          });
        }
      } else {
        for (const prev of preservedAssignments) {
          const newSubId = newSubjectIdByCode.get(prev.subjectCode);
          const newClassId = classIdMap.get(prev.classId) ?? prev.classId;
          const newMemberId = memberIdMap.get(prev.memberId) ?? prev.memberId;
          if (!newSubId || !newClassId || !newMemberId) continue;
          const key = `${newMemberId}-${newSubId}-${newClassId}`;
          if (seenAssignKeys.has(key)) continue;
          seenAssignKeys.add(key);
          restoredAssignments.push({
            schoolId: ctx.schoolId,
            memberId: newMemberId,
            subjectId: newSubId,
            classId: newClassId
          });
        }
      }
      if (restoredAssignments.length > 0) {
        await tx.insert(teachingAssignments).values(restoredAssignments);
      }
      const rawCps = Array.isArray(payload.data.learningCompetencies) ? payload.data.learningCompetencies : [];
      const rawTps = Array.isArray(payload.data.learningObjectives) ? payload.data.learningObjectives : [];
      const cpIdMap = /* @__PURE__ */ new Map();
      for (const cp of rawCps) {
        const newSubId = subjectIdMap.get(Number(cp.subjectId));
        if (!newSubId || !cp.description) continue;
        const [insertedCp] = await tx.insert(learningCompetencies).values({
          schoolId: ctx.schoolId,
          subjectId: newSubId,
          element: String(cp.element ?? "").trim(),
          code: String(cp.code ?? "CP-1").trim().toUpperCase(),
          phase: String(cp.phase ?? "Semua").trim(),
          description: String(cp.description).trim(),
          sortOrder: Math.max(1, clampInt(cp.sortOrder ?? 1))
        }).returning({ id: learningCompetencies.id });
        if (insertedCp) cpIdMap.set(Number(cp.id), insertedCp.id);
      }
      const tpIdMap = /* @__PURE__ */ new Map();
      for (const tp of rawTps) {
        const newSubId = subjectIdMap.get(Number(tp.subjectId));
        const newCpId = cpIdMap.get(Number(tp.competencyId));
        if (!newSubId || !newCpId || !tp.description) continue;
        const [insertedTp] = await tx.insert(learningObjectives).values({
          schoolId: ctx.schoolId,
          subjectId: newSubId,
          competencyId: newCpId,
          code: String(tp.code ?? "TP-1").trim().toUpperCase(),
          description: String(tp.description).trim(),
          sortOrder: Math.max(1, clampInt(tp.sortOrder ?? 1))
        }).returning({ id: learningObjectives.id });
        if (insertedTp) tpIdMap.set(Number(tp.id), insertedTp.id);
      }
      const studentIdMap = /* @__PURE__ */ new Map();
      let insertedStudentsCount = 0;
      const classById = /* @__PURE__ */ new Map();
      classByName.forEach((cls) => classById.set(cls.id, cls));
      for (const st of rawStudents) {
        if (!st || !st.fullName || !st.nisn) continue;
        const cname = String(st.className ?? "X").trim();
        const mappedClsId = st.classId ? classIdMap.get(Number(st.classId)) : void 0;
        let targetClass = (mappedClsId ? classById.get(mappedClsId) : void 0) ?? classByName.get(cname.toLowerCase());
        if (!targetClass) {
          const fallbackAdminId = currentAdminEmail ? memberByEmail.get(currentAdminEmail) ?? null : null;
          const [createdCls] = await tx.insert(classes).values({
            schoolId: ctx.schoolId,
            name: cname,
            phase: cname.startsWith("X") && !cname.startsWith("XI") ? "Fase E" : "Fase F",
            homeroomMemberId: fallbackAdminId,
            sortOrder: classByName.size + 1
          }).returning();
          targetClass = createdCls;
          classByName.set(cname.toLowerCase(), createdCls);
          classById.set(createdCls.id, createdCls);
          restoredClassesCount += 1;
        }
        const nis = String(st.nis ?? "").trim();
        const inserted = await tx.insert(students).values({
          userId: ctx.user.id,
          schoolId: ctx.schoolId,
          classId: targetClass.id,
          nis: nis || String(st.nisn).slice(-6),
          nisn: String(st.nisn).trim(),
          fullName: String(st.fullName).trim(),
          gender: st.gender === "P" ? "P" : "L",
          birthPlace: String(st.birthPlace ?? "Jakarta").trim(),
          birthDate: String(st.birthDate ?? "2010-01-01").trim(),
          religion: String(st.religion ?? "Islam").trim(),
          className: targetClass.name,
          parentName: String(st.parentName ?? "-").trim(),
          address: String(st.address ?? "-").trim(),
          sickDays: clampInt(st.sickDays),
          permitDays: clampInt(st.permitDays),
          absentDays: clampInt(st.absentDays),
          homeroomNote: String(st.homeroomNote ?? ""),
          promotionStatus: String(st.promotionStatus ?? "Naik ke Kelas Berikutnya"),
          accessCode: String(st.accessCode ?? "").trim().toUpperCase() || `${nis.slice(-4) || "1000"}26`,
          isPublished: Boolean(st.isPublished)
        }).returning({ id: students.id });
        if (inserted[0]) {
          studentIdMap.set(Number(st.id), inserted[0].id);
          insertedStudentsCount += 1;
        }
      }
      const remapTpList = (raw) => {
        if (!raw) return "[]";
        try {
          const parsed = JSON.parse(raw);
          if (!Array.isArray(parsed)) return "[]";
          const remapped = parsed.map((oldId) => tpIdMap.get(Number(oldId))).filter((n) => Number.isInteger(n));
          return JSON.stringify(remapped);
        } catch {
          return "[]";
        }
      };
      const remapTpScores = (raw) => {
        if (!raw) return "{}";
        try {
          const parsed = JSON.parse(raw);
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return "{}";
          const out = {};
          for (const [oldIdStr, val] of Object.entries(parsed)) {
            const newId = tpIdMap.get(Number(oldIdStr));
            if (newId) {
              out[String(newId)] = clampScore(val);
            }
          }
          return JSON.stringify(out);
        } catch {
          return "{}";
        }
      };
      const gradeDedupe = /* @__PURE__ */ new Set();
      const gradeInserts = [];
      for (const g of rawGrades) {
        const newStudentId = studentIdMap.get(Number(g.studentId));
        const newSubjectId = subjectIdMap.get(Number(g.subjectId));
        if (!newStudentId || !newSubjectId) continue;
        const pairKey = `${newStudentId}-${newSubjectId}`;
        if (gradeDedupe.has(pairKey)) continue;
        gradeDedupe.add(pairKey);
        gradeInserts.push({
          userId: ctx.user.id,
          schoolId: ctx.schoolId,
          studentId: newStudentId,
          subjectId: newSubjectId,
          formativeScore: clampScore(g.formativeScore),
          midtermScore: clampScore(g.midtermScore),
          finalExamScore: clampScore(g.finalExamScore),
          finalScore: clampScore(g.finalScore),
          predicate: ["A", "B", "C", "D"].includes(String(g.predicate)) ? String(g.predicate) : "B",
          competencyAchieved: String(g.competencyAchieved ?? ""),
          competencyNeedsHelp: String(g.competencyNeedsHelp ?? ""),
          tpScores: remapTpScores(g.tpScores),
          achievedTpIds: remapTpList(g.achievedTpIds),
          needsHelpTpIds: remapTpList(g.needsHelpTpIds),
          updatedAt: /* @__PURE__ */ new Date()
        });
      }
      if (gradeInserts.length > 0) {
        await tx.insert(grades).values(gradeInserts);
      }
      const activityIdMap = /* @__PURE__ */ new Map();
      const activityByName = new Map(
        hasActivities ? [] : existingActivityRows.map((a) => [a.name.trim().toLowerCase(), a.id])
      );
      for (const act of rawActivities) {
        if (!act || !act.name || !String(act.name).trim()) continue;
        const cleanName = String(act.name).trim();
        const key = cleanName.toLowerCase();
        const existingId = activityByName.get(key);
        if (existingId) {
          activityIdMap.set(Number(act.id), existingId);
        } else {
          const coachId = resolveMemberId(act.coachMemberId, act.coachMemberEmail);
          const [insertedAct] = await tx.insert(extracurricularActivities).values({
            schoolId: ctx.schoolId,
            name: cleanName,
            coachMemberId: coachId,
            description: String(act.description ?? "").trim(),
            sortOrder: Math.max(1, clampInt(act.sortOrder ?? 1))
          }).onConflictDoNothing().returning({ id: extracurricularActivities.id });
          if (insertedAct) {
            activityIdMap.set(Number(act.id), insertedAct.id);
            activityByName.set(key, insertedAct.id);
          }
        }
      }
      const extraInserts = [];
      for (const ext of rawExtras) {
        const newStudentId = studentIdMap.get(Number(ext.studentId));
        if (!newStudentId || !ext.activityName || !String(ext.activityName).trim()) continue;
        const cleanActivityName = String(ext.activityName).trim();
        const resolvedActivityId = (ext.activityId ? activityIdMap.get(Number(ext.activityId)) : void 0) ?? activityByName.get(cleanActivityName.toLowerCase()) ?? null;
        extraInserts.push({
          userId: ctx.user.id,
          schoolId: ctx.schoolId,
          studentId: newStudentId,
          activityId: resolvedActivityId,
          activityName: cleanActivityName,
          predicate: String(ext.predicate ?? "Baik").trim(),
          description: String(ext.description ?? "-").trim()
        });
      }
      if (extraInserts.length > 0) {
        await tx.insert(extracurriculars).values(extraInserts);
      }
      const kokuIdMap = /* @__PURE__ */ new Map();
      const kokuByName = /* @__PURE__ */ new Map();
      if (!hasKokurikulerActivities) {
        existingKokuActivityRows.forEach(
          (a) => kokuByName.set(a.name.trim().toLowerCase(), { id: a.id, activityForm: a.activityForm })
        );
      }
      for (const act of rawKokurikulerActivities) {
        if (!act || !act.name || !String(act.name).trim()) continue;
        const cleanName = String(act.name).trim();
        const key = cleanName.toLowerCase();
        const existing = kokuByName.get(key);
        if (existing) {
          kokuIdMap.set(Number(act.id), existing.id);
        } else {
          const coachId = resolveMemberId(act.coachMemberId, act.coachMemberEmail);
          const cleanForm = String(act.activityForm ?? "").trim() || DEFAULT_KOKURIKULER_ACTIVITIES[0].activityForm;
          const [insertedKoku] = await tx.insert(kokurikulerActivities).values({
            schoolId: ctx.schoolId,
            activityForm: cleanForm,
            name: cleanName,
            coachMemberId: coachId,
            description: String(act.description ?? "").trim(),
            sortOrder: Math.max(1, clampInt(act.sortOrder ?? 1))
          }).onConflictDoNothing().returning({
            id: kokurikulerActivities.id,
            activityForm: kokurikulerActivities.activityForm
          });
          if (insertedKoku) {
            kokuIdMap.set(Number(act.id), insertedKoku.id);
            kokuByName.set(key, insertedKoku);
          }
        }
      }
      const kokuInserts = [];
      for (const entry of rawKokurikulerEntries) {
        const newStudentId = studentIdMap.get(Number(entry.studentId));
        if (!newStudentId || !entry.activityName || !String(entry.activityName).trim()) continue;
        const cleanName = String(entry.activityName).trim();
        const byName = kokuByName.get(cleanName.toLowerCase());
        const resolvedId = (entry.activityId ? kokuIdMap.get(Number(entry.activityId)) : void 0) ?? byName?.id ?? null;
        kokuInserts.push({
          schoolId: ctx.schoolId,
          studentId: newStudentId,
          activityId: resolvedId,
          activityForm: String(entry.activityForm ?? "").trim() || byName?.activityForm || DEFAULT_KOKURIKULER_ACTIVITIES[0].activityForm,
          activityName: cleanName,
          predicate: String(entry.predicate ?? "Baik").trim(),
          description: String(entry.description ?? "-").trim(),
          updatedAt: /* @__PURE__ */ new Date()
        });
      }
      if (kokuInserts.length > 0) {
        await tx.insert(kokurikulerEntries).values(kokuInserts);
      }
      if (hasAlumni && rawAlumni.length > 0) {
        const alumniInserts = [];
        for (const a of rawAlumni) {
          if (!a || !a.fullName || !String(a.fullName).trim()) continue;
          alumniInserts.push({
            schoolId: ctx.schoolId,
            nis: String(a.nis ?? "").trim(),
            nisn: String(a.nisn ?? "").trim(),
            fullName: String(a.fullName).trim(),
            gender: a.gender === "P" ? "P" : "L",
            birthPlace: String(a.birthPlace ?? "").trim(),
            birthDate: String(a.birthDate ?? "").trim(),
            religion: String(a.religion ?? "Islam").trim(),
            lastClassName: String(a.lastClassName ?? "").trim(),
            majorName: String(a.majorName ?? "").trim(),
            graduationYear: String(a.graduationYear ?? "").trim(),
            graduationStatus: String(a.graduationStatus ?? "Lulus").trim() || "Lulus",
            parentName: String(a.parentName ?? "").trim(),
            address: String(a.address ?? "").trim(),
            phone: String(a.phone ?? "").trim(),
            notes: String(a.notes ?? "").trim()
          });
        }
        if (alumniInserts.length > 0) {
          await tx.insert(alumni).values(alumniInserts);
        }
      }
      return {
        studentsCount: insertedStudentsCount,
        subjectsCount: insertedSubjectsCount,
        gradesCount: gradeInserts.length,
        extracurricularsCount: extraInserts.length,
        membersCount: restoredMembersCount,
        classesCount: restoredClassesCount
      };
    });
  } catch (error) {
    console.error("Failed to restoreBackupSnapshot:", error);
    if (error instanceof Error && (error.message.includes("Format file backup") || error.message.includes("Akses ditolak") || error.message.includes("kelas perwalian") || error.message.includes("kelas lain") || error.message.includes("cadangan penuh sekolah") || error.message.includes("Ukuran data"))) {
      throw error;
    }
    throw new Error("Gagal memulihkan data dari file backup.", { cause: error });
  }
}
async function createSemesterBackupArchive(ctx, data) {
  if (!ctx.member.isAdmin && ctx.homeroomClassIds.length === 0) {
    throw new Error(
      "Akses ditolak. Hanya Admin Sekolah atau Wali Kelas yang dapat menyimpan arsip backup semester."
    );
  }
  try {
    const snapshot = await exportBackupSnapshot(ctx);
    const settings = snapshot.data.schoolSettings;
    const academicYear = settings?.academicYear?.trim() || "2026/2027";
    const semester = settings?.semester === "Genap" ? "Genap" : "Ganjil";
    const classTag = snapshot.scope === "homeroom" && Array.isArray(snapshot.homeroomClassNames) && snapshot.homeroomClassNames.length > 0 ? ` (${snapshot.homeroomClassNames.join(", ")})` : "";
    const cleanLabel = String(data?.label ?? "").trim() || `Arsip ${academicYear} \xB7 Semester ${semester}${classTag}`;
    const [created] = await db.insert(semesterBackups).values({
      schoolId: ctx.schoolId,
      academicYear,
      semester,
      label: cleanLabel,
      studentsCount: snapshot.data.students.length,
      subjectsCount: snapshot.data.subjects.length,
      gradesCount: snapshot.data.grades.length,
      extracurricularsCount: snapshot.data.extracurriculars.length,
      payloadJson: JSON.stringify(snapshot),
      createdByEmail: (ctx.user.email || ctx.member.email || "").trim().toLowerCase()
    }).returning({
      id: semesterBackups.id,
      schoolId: semesterBackups.schoolId,
      academicYear: semesterBackups.academicYear,
      semester: semesterBackups.semester,
      label: semesterBackups.label,
      studentsCount: semesterBackups.studentsCount,
      subjectsCount: semesterBackups.subjectsCount,
      gradesCount: semesterBackups.gradesCount,
      extracurricularsCount: semesterBackups.extracurricularsCount,
      createdByEmail: semesterBackups.createdByEmail,
      createdAt: semesterBackups.createdAt
    });
    return {
      ...created,
      scope: snapshot.scope ?? (ctx.member.isAdmin ? "school" : "homeroom"),
      createdAt: created.createdAt ? created.createdAt.toISOString() : (/* @__PURE__ */ new Date()).toISOString()
    };
  } catch (error) {
    console.error("Failed to createSemesterBackupArchive:", error);
    if (error instanceof Error && error.message.includes("Akses ditolak")) {
      throw error;
    }
    throw new Error("Gagal menyimpan arsip backup semester.", { cause: error });
  }
}
async function getSemesterBackupPayload(ctx, backupId) {
  if (!ctx.member.isAdmin && ctx.homeroomClassIds.length === 0) {
    throw new Error(
      "Akses ditolak. Hanya Admin Sekolah atau Wali Kelas yang dapat mengunduh arsip backup semester."
    );
  }
  try {
    const rows = await db.select().from(semesterBackups).where(and(eq(semesterBackups.id, backupId), eq(semesterBackups.schoolId, ctx.schoolId))).limit(1);
    const row = rows[0];
    if (!row) return null;
    const snapshot = JSON.parse(row.payloadJson);
    if (!ctx.member.isAdmin) {
      const currentEmail = (ctx.user.email || ctx.member.email || "").trim().toLowerCase();
      if (row.createdByEmail.trim().toLowerCase() !== currentEmail || snapshot.scope !== "homeroom") {
        throw new Error("Akses ditolak. Anda hanya dapat mengakses arsip backup milik Anda sendiri.");
      }
    }
    return {
      id: row.id,
      academicYear: row.academicYear,
      semester: row.semester,
      label: row.label,
      snapshot
    };
  } catch (error) {
    console.error("Failed to getSemesterBackupPayload:", error);
    if (error instanceof Error && error.message.includes("Akses ditolak")) {
      throw error;
    }
    throw new Error("Gagal membaca arsip backup semester.", { cause: error });
  }
}
async function restoreSemesterBackupById(ctx, backupId) {
  if (!ctx.member.isAdmin && ctx.homeroomClassIds.length === 0) {
    throw new Error(
      "Akses ditolak. Hanya Admin Sekolah atau Wali Kelas yang dapat memulihkan arsip backup semester."
    );
  }
  const found = await getSemesterBackupPayload(ctx, backupId);
  if (!found) return null;
  return await restoreBackupSnapshot(ctx, found.snapshot);
}
async function deleteSemesterBackup(ctx, backupId) {
  if (!ctx.member.isAdmin && ctx.homeroomClassIds.length === 0) {
    throw new Error(
      "Akses ditolak. Hanya Admin Sekolah atau Wali Kelas yang dapat menghapus arsip backup semester."
    );
  }
  try {
    if (!ctx.member.isAdmin) {
      const rows = await db.select().from(semesterBackups).where(and(eq(semesterBackups.id, backupId), eq(semesterBackups.schoolId, ctx.schoolId))).limit(1);
      const row = rows[0];
      if (!row) return false;
      const snapshot = JSON.parse(row.payloadJson);
      const currentEmail = (ctx.user.email || ctx.member.email || "").trim().toLowerCase();
      if (row.createdByEmail.trim().toLowerCase() !== currentEmail || snapshot.scope !== "homeroom") {
        throw new Error(
          "Akses ditolak. Anda hanya dapat menghapus arsip backup milik Anda sendiri."
        );
      }
    }
    const deleted = await db.delete(semesterBackups).where(and(eq(semesterBackups.id, backupId), eq(semesterBackups.schoolId, ctx.schoolId))).returning({ id: semesterBackups.id });
    return deleted.length > 0;
  } catch (error) {
    console.error("Failed to deleteSemesterBackup:", error);
    if (error instanceof Error && error.message.includes("Akses ditolak")) {
      throw error;
    }
    throw new Error("Gagal menghapus arsip backup semester.", { cause: error });
  }
}
async function startNewAcademicSemester(ctx, data) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat memulai semester baru.");
  }
  const cleanYear = String(data.nextAcademicYear ?? "").trim();
  if (!cleanYear) {
    throw new Error("Tahun pelajaran baru wajib diisi.");
  }
  const cleanSem = data.nextSemester === "Genap" ? "Genap" : "Ganjil";
  try {
    const archive = await createSemesterBackupArchive(ctx, {
      label: data.archiveLabel?.trim() || void 0
    });
    await db.transaction(async (tx) => {
      await tx.update(schoolSettings).set({
        academicYear: cleanYear,
        semester: cleanSem,
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq(schoolSettings.schoolId, ctx.schoolId));
      if (data.clearGradesAndAttendance) {
        await tx.delete(grades).where(eq(grades.schoolId, ctx.schoolId));
        await tx.delete(extracurriculars).where(eq(extracurriculars.schoolId, ctx.schoolId));
        await tx.delete(kokurikulerEntries).where(eq(kokurikulerEntries.schoolId, ctx.schoolId));
        await tx.update(students).set({
          sickDays: 0,
          permitDays: 0,
          absentDays: 0,
          homeroomNote: "",
          isPublished: false
        }).where(eq(students.schoolId, ctx.schoolId));
      }
      if (data.clearCpTp) {
        await tx.delete(learningObjectives).where(eq(learningObjectives.schoolId, ctx.schoolId));
        await tx.delete(learningCompetencies).where(eq(learningCompetencies.schoolId, ctx.schoolId));
        await tx.update(subjects).set({
          tpHighTemplate: "",
          tpLowTemplate: ""
        }).where(eq(subjects.schoolId, ctx.schoolId));
      }
    });
    return {
      archive,
      nextAcademicYear: cleanYear,
      nextSemester: cleanSem,
      clearedSemesterEntries: Boolean(data.clearGradesAndAttendance),
      clearedCpTp: Boolean(data.clearCpTp)
    };
  } catch (error) {
    console.error("Failed to startNewAcademicSemester:", error);
    throw new Error("Gagal memproses pergantian semester baru.", { cause: error });
  }
}
async function clearSchoolWorkspaceData(ctx, options) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat mengosongkan data aplikasi.");
  }
  const clearGradesAndAttendance = Boolean(options.clearGradesAndAttendance);
  const clearStudentExtracurriculars = Boolean(options.clearStudentExtracurriculars);
  const clearStudentKokurikuler = Boolean(
    options.clearStudentKokurikuler ?? options.clearStudentExtracurriculars
  );
  const clearCpTp = Boolean(options.clearCpTp);
  const clearStudents = Boolean(options.clearStudents ?? options.clearStudentsAndGrades);
  const clearClassesAndMajors = Boolean(
    options.clearClassesAndMajors ?? options.clearClassesAndStructure
  );
  const clearSubjects = Boolean(options.clearSubjects ?? options.clearSubjectsAndCpTp);
  const clearTeachingAssignments = Boolean(options.clearTeachingAssignments);
  const clearActivities = Boolean(
    options.clearActivities ?? options.clearClassesAndStructure
  );
  const clearNonAdminTeachers = Boolean(options.clearNonAdminTeachers);
  if (!clearGradesAndAttendance && !clearStudentExtracurriculars && !clearStudentKokurikuler && !clearCpTp && !clearStudents && !clearClassesAndMajors && !clearSubjects && !clearTeachingAssignments && !clearActivities && !clearNonAdminTeachers) {
    throw new Error("Pilih minimal satu kelompok data yang ingin dikosongkan.");
  }
  try {
    let archiveId = null;
    if (options.archiveBeforeClear) {
      const archive = await createSemesterBackupArchive(ctx, {
        label: options.archiveLabel?.trim() || `Arsip Sebelum Kosongkan Data (${(/* @__PURE__ */ new Date()).toLocaleDateString("id-ID")})`
      });
      archiveId = archive.id;
    }
    const summary = await db.transaction(async (tx) => {
      let deletedStudents = 0;
      let deletedGrades = 0;
      let deletedExtras = 0;
      let deletedCps = 0;
      let deletedTps = 0;
      let deletedSubjects = 0;
      let deletedClasses = 0;
      let deletedMajors = 0;
      let deletedAssignments = 0;
      let deletedActivities = 0;
      let deletedMembers = 0;
      if (clearGradesAndAttendance || clearStudents) {
        const gRows = await tx.delete(grades).where(eq(grades.schoolId, ctx.schoolId)).returning({ id: grades.id });
        deletedGrades += gRows.length;
        if (!clearStudents) {
          await tx.update(students).set({
            sickDays: 0,
            permitDays: 0,
            absentDays: 0,
            homeroomNote: "",
            isPublished: false
          }).where(eq(students.schoolId, ctx.schoolId));
        }
      }
      if (clearStudentExtracurriculars || clearStudents) {
        const exRows = await tx.delete(extracurriculars).where(eq(extracurriculars.schoolId, ctx.schoolId)).returning({ id: extracurriculars.id });
        deletedExtras += exRows.length;
      }
      if (clearStudentKokurikuler || clearStudents) {
        await tx.delete(kokurikulerEntries).where(eq(kokurikulerEntries.schoolId, ctx.schoolId));
      }
      if (clearStudents) {
        const stRows = await tx.delete(students).where(eq(students.schoolId, ctx.schoolId)).returning({ id: students.id });
        deletedStudents = stRows.length;
      }
      if (clearTeachingAssignments) {
        const aRows = await tx.delete(teachingAssignments).where(eq(teachingAssignments.schoolId, ctx.schoolId)).returning({ id: teachingAssignments.id });
        deletedAssignments += aRows.length;
        if (!clearClassesAndMajors) {
          await tx.update(classes).set({ homeroomMemberId: null }).where(eq(classes.schoolId, ctx.schoolId));
        }
        if (!clearActivities) {
          await tx.update(extracurricularActivities).set({ coachMemberId: null }).where(eq(extracurricularActivities.schoolId, ctx.schoolId));
          await tx.update(kokurikulerActivities).set({ coachMemberId: null }).where(eq(kokurikulerActivities.schoolId, ctx.schoolId));
        }
      }
      if (clearCpTp || clearSubjects) {
        const tpRows = await tx.delete(learningObjectives).where(eq(learningObjectives.schoolId, ctx.schoolId)).returning({ id: learningObjectives.id });
        deletedTps = tpRows.length;
        const cpRows = await tx.delete(learningCompetencies).where(eq(learningCompetencies.schoolId, ctx.schoolId)).returning({ id: learningCompetencies.id });
        deletedCps = cpRows.length;
        if (!clearSubjects) {
          await tx.update(subjects).set({
            tpHighTemplate: "",
            tpLowTemplate: ""
          }).where(eq(subjects.schoolId, ctx.schoolId));
        }
      }
      if (clearSubjects) {
        if (!clearGradesAndAttendance && !clearStudents) {
          const gRows = await tx.delete(grades).where(eq(grades.schoolId, ctx.schoolId)).returning({ id: grades.id });
          deletedGrades += gRows.length;
        }
        if (!clearTeachingAssignments) {
          const aRows = await tx.delete(teachingAssignments).where(eq(teachingAssignments.schoolId, ctx.schoolId)).returning({ id: teachingAssignments.id });
          deletedAssignments += aRows.length;
        }
        const subRows = await tx.delete(subjects).where(eq(subjects.schoolId, ctx.schoolId)).returning({ id: subjects.id });
        deletedSubjects = subRows.length;
      }
      if (clearClassesAndMajors) {
        if (!clearTeachingAssignments && !clearSubjects) {
          const aRows = await tx.delete(teachingAssignments).where(eq(teachingAssignments.schoolId, ctx.schoolId)).returning({ id: teachingAssignments.id });
          deletedAssignments += aRows.length;
        }
        const clsRows = await tx.delete(classes).where(eq(classes.schoolId, ctx.schoolId)).returning({ id: classes.id });
        deletedClasses = clsRows.length;
        const majRows = await tx.delete(schoolMajors).where(eq(schoolMajors.schoolId, ctx.schoolId)).returning({ id: schoolMajors.id });
        deletedMajors = majRows.length;
      }
      if (clearActivities) {
        const actRows = await tx.delete(extracurricularActivities).where(eq(extracurricularActivities.schoolId, ctx.schoolId)).returning({ id: extracurricularActivities.id });
        deletedActivities = actRows.length;
        await tx.delete(kokurikulerActivities).where(eq(kokurikulerActivities.schoolId, ctx.schoolId));
      }
      if (clearNonAdminTeachers) {
        if (!clearTeachingAssignments && !clearSubjects && !clearClassesAndMajors) {
          const aRows = await tx.delete(teachingAssignments).where(
            and(
              eq(teachingAssignments.schoolId, ctx.schoolId),
              ne(teachingAssignments.memberId, ctx.member.id)
            )
          ).returning({ id: teachingAssignments.id });
          deletedAssignments += aRows.length;
        }
        const mRows = await tx.delete(schoolMembers).where(
          and(
            eq(schoolMembers.schoolId, ctx.schoolId),
            eq(schoolMembers.isAdmin, false),
            ne(schoolMembers.id, ctx.member.id)
          )
        ).returning({ id: schoolMembers.id });
        deletedMembers = mRows.length;
      }
      return {
        archiveId,
        deletedStudents,
        deletedGrades,
        deletedExtras,
        deletedCps,
        deletedTps,
        deletedSubjects,
        deletedClasses,
        deletedMajors,
        deletedAssignments,
        deletedActivities,
        deletedMembers
      };
    });
    return summary;
  } catch (error) {
    console.error("Failed to clearSchoolWorkspaceData:", error);
    throw new Error("Gagal mengosongkan data aplikasi.", { cause: error });
  }
}
async function promoteSchoolStudents(ctx, payload) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat memproses kenaikan kelas otomatis.");
  }
  const rawRules = Array.isArray(payload.rules) ? payload.rules : [];
  if (rawRules.length === 0) {
    throw new Error("Pilih minimal satu pemetaan kelas untuk diproses.");
  }
  const excludedSet = new Set(
    (Array.isArray(payload.excludedStudentIds) ? payload.excludedStudentIds : []).map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)
  );
  try {
    let archiveId = null;
    if (payload.archiveBeforePromote) {
      const archive = await createSemesterBackupArchive(ctx, {
        label: payload.archiveLabel?.trim() || `Arsip Sebelum Kenaikan Kelas (${(/* @__PURE__ */ new Date()).toLocaleDateString("id-ID")})`
      });
      archiveId = archive.id;
    }
    return await db.transaction(async (tx) => {
      const [settingsRows, schoolClasses, snapshotStudents] = await Promise.all([
        tx.select({ academicYear: schoolSettings.academicYear }).from(schoolSettings).where(eq(schoolSettings.schoolId, ctx.schoolId)).limit(1),
        tx.select().from(classes).where(eq(classes.schoolId, ctx.schoolId)).orderBy(asc(classes.sortOrder), asc(classes.id)),
        tx.select().from(students).where(eq(students.schoolId, ctx.schoolId))
      ]);
      const activeAcademicYear = settingsRows[0]?.academicYear?.trim() || `${(/* @__PURE__ */ new Date()).getFullYear() - 1}/${(/* @__PURE__ */ new Date()).getFullYear()}`;
      const classById = /* @__PURE__ */ new Map();
      const classByLowerName = /* @__PURE__ */ new Map();
      for (const cls of schoolClasses) {
        classById.set(cls.id, cls);
        classByLowerName.set(cls.name.trim().replace(/\s+/g, " ").toLowerCase(), cls);
      }
      const ruleBySourceClassId = /* @__PURE__ */ new Map();
      const createdClassNames = [];
      for (const rule of rawRules) {
        const sourceId = Number(rule.sourceClassId);
        if (!Number.isInteger(sourceId) || !classById.has(sourceId)) continue;
        const sourceClass = classById.get(sourceId);
        if (rule.action === "keep") {
          ruleBySourceClassId.set(sourceId, { action: "keep", sourceClass, targetClass: null });
          continue;
        }
        if (rule.action === "graduate_alumni" || rule.action === "graduate_delete") {
          ruleBySourceClassId.set(sourceId, {
            action: "graduate_alumni",
            sourceClass,
            targetClass: null
          });
          continue;
        }
        if (rule.action === "existing") {
          const targetId = Number(rule.targetClassId);
          const targetClass = classById.get(targetId);
          if (!targetClass) {
            throw new Error(`Kelas tujuan untuk ${sourceClass.name} tidak ditemukan.`);
          }
          if (targetClass.id === sourceClass.id) {
            ruleBySourceClassId.set(sourceId, { action: "keep", sourceClass, targetClass: null });
          } else {
            ruleBySourceClassId.set(sourceId, {
              action: "existing",
              sourceClass,
              targetClass
            });
          }
          continue;
        }
        if (rule.action === "create") {
          const cleanName = String(rule.targetClassName ?? "").replace(/\s+/g, " ").trim();
          if (!cleanName) {
            throw new Error(`Nama kelas tujuan baru untuk ${sourceClass.name} wajib diisi.`);
          }
          const lowerKey = cleanName.toLowerCase();
          let targetClass = classByLowerName.get(lowerKey);
          if (!targetClass) {
            const [inserted] = await tx.insert(classes).values({
              schoolId: ctx.schoolId,
              name: cleanName,
              majorId: sourceClass.majorId ?? null,
              major: sourceClass.major ?? "",
              phase: String(rule.targetPhase ?? "").trim() || "Fase F",
              homeroomMemberId: null,
              sortOrder: sourceClass.sortOrder + 10
            }).returning();
            targetClass = inserted;
            classById.set(inserted.id, inserted);
            classByLowerName.set(lowerKey, inserted);
            createdClassNames.push(inserted.name);
          }
          if (targetClass.id === sourceClass.id) {
            ruleBySourceClassId.set(sourceId, { action: "keep", sourceClass, targetClass: null });
          } else {
            ruleBySourceClassId.set(sourceId, {
              action: "create",
              sourceClass,
              targetClass
            });
          }
        }
      }
      let promotedCount = 0;
      let stayedCount = 0;
      let graduatedCount = 0;
      let resetEntriesCount = 0;
      const promotedStudentIds = [];
      const alumniInserts = [];
      const graduatedStudentIds = [];
      for (const st of snapshotStudents) {
        if (!st.classId) continue;
        const resolved = ruleBySourceClassId.get(st.classId);
        if (!resolved || resolved.action === "keep") continue;
        if (excludedSet.has(st.id)) {
          stayedCount += 1;
          continue;
        }
        if (resolved.action === "graduate_alumni") {
          const promoText = String(st.promotionStatus ?? "").trim();
          const gradStatus = promoText.toLowerCase().includes("lulus") ? promoText : "Lulus";
          alumniInserts.push({
            schoolId: ctx.schoolId,
            nis: st.nis,
            nisn: st.nisn,
            fullName: st.fullName,
            gender: st.gender,
            birthPlace: st.birthPlace,
            birthDate: st.birthDate,
            religion: st.religion,
            lastClassName: resolved.sourceClass.name || st.className,
            majorName: resolved.sourceClass.major || "",
            graduationYear: activeAcademicYear,
            graduationStatus: gradStatus,
            parentName: st.parentName,
            address: st.address,
            phone: "",
            notes: ""
          });
          graduatedStudentIds.push(st.id);
          graduatedCount += 1;
          continue;
        }
        const targetClass = resolved.targetClass;
        if (!targetClass) continue;
        const targetIsFinal = /^(kelas\s+)?(XII|12|IX|9|VI|6)(\b|[\s\-_.])/i.test(
          targetClass.name.trim()
        );
        const updatePayload = {
          classId: targetClass.id,
          className: targetClass.name,
          promotionStatus: targetIsFinal ? "Lulus" : "Naik ke Kelas Berikutnya"
        };
        if (payload.resetGradesAndAttendance) {
          updatePayload.sickDays = 0;
          updatePayload.permitDays = 0;
          updatePayload.absentDays = 0;
          updatePayload.homeroomNote = "";
          updatePayload.isPublished = false;
        }
        await tx.update(students).set(updatePayload).where(and(eq(students.id, st.id), eq(students.schoolId, ctx.schoolId)));
        promotedStudentIds.push(st.id);
        promotedCount += 1;
      }
      if (alumniInserts.length > 0) {
        await tx.insert(alumni).values(alumniInserts);
      }
      if (graduatedStudentIds.length > 0) {
        await tx.delete(students).where(
          and(
            eq(students.schoolId, ctx.schoolId),
            inArray(students.id, graduatedStudentIds)
          )
        );
      }
      if (payload.resetGradesAndAttendance && promotedStudentIds.length > 0) {
        const deletedGrades = await tx.delete(grades).where(
          and(
            eq(grades.schoolId, ctx.schoolId),
            inArray(grades.studentId, promotedStudentIds)
          )
        ).returning({ id: grades.id });
        const deletedExtras = await tx.delete(extracurriculars).where(
          and(
            eq(extracurriculars.schoolId, ctx.schoolId),
            inArray(extracurriculars.studentId, promotedStudentIds)
          )
        ).returning({ id: extracurriculars.id });
        const deletedKoku = await tx.delete(kokurikulerEntries).where(
          and(
            eq(kokurikulerEntries.schoolId, ctx.schoolId),
            inArray(kokurikulerEntries.studentId, promotedStudentIds)
          )
        ).returning({ id: kokurikulerEntries.id });
        resetEntriesCount = deletedGrades.length + deletedExtras.length + deletedKoku.length;
      }
      return {
        archiveId,
        promotedCount,
        stayedCount,
        graduatedCount,
        createdClassesCount: createdClassNames.length,
        createdClassNames,
        resetEntriesCount
      };
    });
  } catch (error) {
    console.error("Failed to promoteSchoolStudents:", error);
    if (error instanceof Error && error.message.includes("Hanya Admin")) {
      throw error;
    }
    throw new Error(
      error instanceof Error ? error.message : "Gagal memproses kenaikan kelas otomatis.",
      { cause: error }
    );
  }
}
async function createAlumni(ctx, data) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat menambah data alumni.");
  }
  const cleanName = String(data.fullName ?? "").trim();
  if (!cleanName) {
    throw new Error("Nama lengkap alumni wajib diisi.");
  }
  try {
    const [created] = await db.insert(alumni).values({
      schoolId: ctx.schoolId,
      nis: String(data.nis ?? "").trim(),
      nisn: String(data.nisn ?? "").trim(),
      fullName: cleanName,
      gender: data.gender === "P" ? "P" : "L",
      birthPlace: String(data.birthPlace ?? "").trim(),
      birthDate: String(data.birthDate ?? "").trim(),
      religion: String(data.religion ?? "Islam").trim() || "Islam",
      lastClassName: String(data.lastClassName ?? "").trim(),
      majorName: String(data.majorName ?? "").trim(),
      graduationYear: String(data.graduationYear ?? "").trim(),
      graduationStatus: String(data.graduationStatus ?? "Lulus").trim() || "Lulus",
      parentName: String(data.parentName ?? "").trim(),
      address: String(data.address ?? "").trim(),
      phone: String(data.phone ?? "").trim(),
      notes: String(data.notes ?? "").trim()
    }).returning();
    return created;
  } catch (error) {
    console.error("Failed to createAlumni:", error);
    throw new Error("Gagal menambah data alumni.", { cause: error });
  }
}
async function updateAlumni(ctx, alumniId, data) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat mengubah data alumni.");
  }
  try {
    const existingRows = await db.select().from(alumni).where(and(eq(alumni.id, alumniId), eq(alumni.schoolId, ctx.schoolId))).limit(1);
    const existing = existingRows[0];
    if (!existing) return null;
    const [updated] = await db.update(alumni).set({
      nis: data.nis !== void 0 ? String(data.nis).trim() : existing.nis,
      nisn: data.nisn !== void 0 ? String(data.nisn).trim() : existing.nisn,
      fullName: data.fullName !== void 0 && String(data.fullName).trim() ? String(data.fullName).trim() : existing.fullName,
      gender: data.gender !== void 0 ? data.gender === "P" ? "P" : "L" : existing.gender,
      birthPlace: data.birthPlace !== void 0 ? String(data.birthPlace).trim() : existing.birthPlace,
      birthDate: data.birthDate !== void 0 ? String(data.birthDate).trim() : existing.birthDate,
      religion: data.religion !== void 0 ? String(data.religion).trim() : existing.religion,
      lastClassName: data.lastClassName !== void 0 ? String(data.lastClassName).trim() : existing.lastClassName,
      majorName: data.majorName !== void 0 ? String(data.majorName).trim() : existing.majorName,
      graduationYear: data.graduationYear !== void 0 ? String(data.graduationYear).trim() : existing.graduationYear,
      graduationStatus: data.graduationStatus !== void 0 ? String(data.graduationStatus).trim() || "Lulus" : existing.graduationStatus,
      parentName: data.parentName !== void 0 ? String(data.parentName).trim() : existing.parentName,
      address: data.address !== void 0 ? String(data.address).trim() : existing.address,
      phone: data.phone !== void 0 ? String(data.phone).trim() : existing.phone,
      notes: data.notes !== void 0 ? String(data.notes).trim() : existing.notes
    }).where(and(eq(alumni.id, alumniId), eq(alumni.schoolId, ctx.schoolId))).returning();
    return updated ?? null;
  } catch (error) {
    console.error("Failed to updateAlumni:", error);
    throw new Error("Gagal memperbarui data alumni.", { cause: error });
  }
}
async function deleteAlumni(ctx, alumniId) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat menghapus data alumni.");
  }
  try {
    const deleted = await db.delete(alumni).where(and(eq(alumni.id, alumniId), eq(alumni.schoolId, ctx.schoolId))).returning({ id: alumni.id });
    return deleted.length > 0;
  } catch (error) {
    console.error("Failed to deleteAlumni:", error);
    throw new Error("Gagal menghapus data alumni.", { cause: error });
  }
}
async function restoreAlumniToStudent(ctx, alumniId, targetClassId) {
  if (!ctx.member.isAdmin) {
    throw new Error("Hanya Admin Sekolah yang dapat mengembalikan alumni ke kelas aktif.");
  }
  try {
    return await db.transaction(async (tx) => {
      const [alumniRows, targetClassRows] = await Promise.all([
        tx.select().from(alumni).where(and(eq(alumni.id, alumniId), eq(alumni.schoolId, ctx.schoolId))).limit(1),
        tx.select().from(classes).where(and(eq(classes.id, targetClassId), eq(classes.schoolId, ctx.schoolId))).limit(1)
      ]);
      const alum = alumniRows[0];
      if (!alum) {
        throw new Error("Data alumni tidak ditemukan.");
      }
      const targetClass = targetClassRows[0];
      if (!targetClass) {
        throw new Error("Kelas tujuan tidak ditemukan.");
      }
      const [restoredStudent] = await tx.insert(students).values({
        userId: ctx.user.id,
        schoolId: ctx.schoolId,
        classId: targetClass.id,
        nis: alum.nis || String(alum.nisn || "").slice(-6) || "-",
        nisn: alum.nisn || alum.nis || "-",
        fullName: alum.fullName,
        gender: alum.gender === "P" ? "P" : "L",
        birthPlace: alum.birthPlace || "Jakarta",
        birthDate: alum.birthDate || "2010-01-01",
        religion: alum.religion || "Islam",
        className: targetClass.name,
        parentName: alum.parentName || "-",
        address: alum.address || "-",
        sickDays: 0,
        permitDays: 0,
        absentDays: 0,
        homeroomNote: "",
        promotionStatus: "Naik ke Kelas Berikutnya",
        accessCode: `${(alum.nis || alum.nisn || "1000").slice(-4)}26`.toUpperCase(),
        isPublished: false
      }).returning();
      await tx.delete(alumni).where(and(eq(alumni.id, alumniId), eq(alumni.schoolId, ctx.schoolId)));
      return restoredStudent;
    });
  } catch (error) {
    console.error("Failed to restoreAlumniToStudent:", error);
    if (error instanceof Error && (error.message.includes("Hanya Admin") || error.message.includes("tidak ditemukan"))) {
      throw error;
    }
    throw new Error("Gagal mengembalikan alumni ke daftar siswa aktif.", { cause: error });
  }
}
async function updateMyAvatar(ctx, data) {
  const cleanAvatarUrl = sanitizeAvatarUrl(data.avatarUrl);
  const cleanName = data.name !== void 0 ? data.name.trim() : void 0;
  try {
    const [updated] = await db.update(schoolMembers).set({
      avatarUrl: cleanAvatarUrl,
      ...cleanName ? { name: cleanName } : {}
    }).where(
      and(eq(schoolMembers.id, ctx.member.id), eq(schoolMembers.schoolId, ctx.schoolId))
    ).returning({
      id: schoolMembers.id,
      avatarUrl: schoolMembers.avatarUrl,
      name: schoolMembers.name
    });
    return updated ?? { id: ctx.member.id, avatarUrl: cleanAvatarUrl, name: ctx.member.name };
  } catch (error) {
    console.error("Failed to updateMyAvatar:", error);
    throw new Error("Gagal menyimpan foto profil akun.", { cause: error });
  }
}

// src/middleware/auth.ts
var requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Sesi tidak valid. Silakan masuk terlebih dahulu." });
  }
  const token = authHeader.split("Bearer ")[1];
  let decodedToken;
  try {
    decodedToken = await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error("Error verifying Firebase ID token:", error);
    return res.status(401).json({ error: "Autentikasi gagal atau sesi telah berakhir." });
  }
  req.user = decodedToken;
  try {
    const ctx = await getOrCreateUserContext(
      decodedToken.uid,
      decodedToken.email || "",
      decodedToken.name || decodedToken.email?.split("@")[0] || "Guru"
    );
    req.ctx = ctx;
    next();
  } catch (error) {
    console.error("Error loading member context from database:", error);
    return res.status(500).json({ error: "Gagal memuat data akun dari database." });
  }
};

// src/db/bootstrap.ts
var SCHEMA_BOOTSTRAP_VERSION = "2026-12-17-login-slides-v1";
var SCHEMA_BOOTSTRAP_SQL = `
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
async function ensureDatabaseSchema() {
  if (!process.env.DATABASE_URL) {
    return;
  }
  if (!global._schemaBootstrapPromise || global._schemaBootstrapVersion !== SCHEMA_BOOTSTRAP_VERSION) {
    global._schemaBootstrapVersion = SCHEMA_BOOTSTRAP_VERSION;
    global._schemaBootstrapPromise = (async () => {
      const pool2 = createPool();
      await pool2.query(SCHEMA_BOOTSTRAP_SQL);
    })().catch((err) => {
      global._schemaBootstrapPromise = void 0;
      global._schemaBootstrapVersion = void 0;
      throw err;
    });
  }
  return global._schemaBootstrapPromise;
}

// src/server-app.ts
var app = express();
app.use(express.json({ limit: "10mb" }));
app.use((req, _res, next) => {
  try {
    const parsed = new URL(req.url || "/", "http://localhost");
    const proxyPath = parsed.searchParams.get("__path");
    if (proxyPath !== null) {
      parsed.searchParams.delete("__path");
      const cleanSubPath = proxyPath.replace(/^\/+/, "");
      const qs = parsed.searchParams.toString();
      req.url = `/api/${cleanSubPath}${qs ? `?${qs}` : ""}`;
    }
  } catch {
  }
  next();
});
app.get("/api/health", async (_req, res) => {
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
  const hasSqlHost = Boolean(process.env.SQL_HOST);
  try {
    await ensureDatabaseSchema();
    const pool2 = createPool();
    await pool2.query("SELECT 1");
    res.json({
      ok: true,
      databaseConfigured: hasDatabaseUrl || hasSqlHost,
      dbConnected: true
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Database connection failed";
    console.error("Health check database error:", error);
    res.status(500).json({
      ok: false,
      databaseConfigured: hasDatabaseUrl || hasSqlHost,
      dbConnected: false,
      error: msg
    });
  }
});
app.use("/api", async (_req, res, next) => {
  try {
    await ensureDatabaseSchema();
    next();
  } catch (error) {
    console.error("Database schema initialization failed:", error);
    res.status(500).json({ error: "Koneksi atau inisialisasi database gagal." });
  }
});
app.get("/api/public/login-config", async (_req, res) => {
  try {
    const config = await getPublicLoginConfig();
    res.json(config);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal memuat konfigurasi login.";
    res.status(500).json({ error: msg });
  }
});
app.post("/api/public/rapor-lookup", async (req, res) => {
  try {
    const nisn = typeof req.body?.nisn === "string" ? req.body.nisn.trim() : "";
    if (!nisn || nisn.length < 4 || nisn.length > 30) {
      return res.status(400).json({ error: "Nomor NISN wajib diisi." });
    }
    const result = await lookupPublicReport(nisn);
    if (!result) {
      return res.status(404).json({
        error: "Rapor dengan NISN tersebut tidak ditemukan atau belum dipublikasikan oleh Wali Kelas."
      });
    }
    res.json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Terjadi kesalahan server.";
    res.status(500).json({ error: msg });
  }
});
app.get("/api/drive-image/:fileId", async (req, res) => {
  try {
    const fileId = typeof req.params.fileId === "string" ? req.params.fileId.trim() : "";
    if (!/^[a-zA-Z0-9_-]{10,80}$/.test(fileId)) {
      return res.status(400).send("Invalid Drive file ID");
    }
    const candidateUrls = [
      `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1000`,
      `https://drive.google.com/uc?export=view&id=${encodeURIComponent(fileId)}`
    ];
    for (const targetUrl of candidateUrls) {
      const upstream = await fetch(targetUrl, {
        signal: AbortSignal.timeout(8e3),
        headers: {
          "User-Agent": "Mozilla/5.0"
        }
      });
      if (!upstream.ok) continue;
      const contentType = upstream.headers.get("content-type") || "";
      if (!contentType.toLowerCase().startsWith("image/")) continue;
      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > 5 * 1024 * 1024) {
        return res.status(413).send("Image too large or empty");
      }
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=300");
      return res.send(Buffer.from(arrayBuf));
    }
    return res.status(404).send("Image not accessible");
  } catch {
    res.status(502).send("Failed to load Drive image");
  }
});
app.get("/api/workspace", requireAuth, async (req, res) => {
  try {
    const data = await getWorkspaceData(req.ctx);
    res.json({
      user: {
        email: req.ctx.user.email,
        name: req.ctx.user.name
      },
      ...data
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal memuat workspace.";
    res.status(500).json({ error: msg });
  }
});
app.put("/api/profile/avatar", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    const updated = await updateMyAvatar(req.ctx, {
      avatarUrl: typeof body.avatarUrl === "string" ? body.avatarUrl : "",
      name: typeof body.name === "string" ? body.name : void 0
    });
    res.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menyimpan foto profil.";
    res.status(400).json({ error: msg });
  }
});
app.put("/api/settings", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    if (!body.schoolName || typeof body.schoolName !== "string") {
      return res.status(400).json({ error: "Nama sekolah wajib diisi." });
    }
    const updated = await updateSchoolSettings(req.ctx, {
      schoolName: String(body.schoolName).trim(),
      npsn: String(body.npsn ?? "").trim(),
      address: String(body.address ?? "").trim(),
      academicYear: String(body.academicYear ?? "2026/2027").trim(),
      semester: body.semester === "Genap" ? "Genap" : "Ganjil",
      className: body.className !== void 0 ? String(body.className).trim() : void 0,
      phase: body.phase !== void 0 ? String(body.phase).trim() : void 0,
      principalName: String(body.principalName ?? "").trim(),
      principalNip: String(body.principalNip ?? "").trim(),
      homeroomTeacherName: String(body.homeroomTeacherName ?? "").trim(),
      homeroomTeacherNip: String(body.homeroomTeacherNip ?? "").trim(),
      reportCity: String(body.reportCity ?? "").trim(),
      reportDate: String(body.reportDate ?? "").trim(),
      schoolLogoUrl: body.schoolLogoUrl !== void 0 ? String(body.schoolLogoUrl).trim() : void 0,
      principalSignatureUrl: body.principalSignatureUrl !== void 0 ? String(body.principalSignatureUrl).trim() : void 0,
      homeroomSignatureUrl: body.homeroomSignatureUrl !== void 0 ? String(body.homeroomSignatureUrl).trim() : void 0,
      coverSignCity: body.coverSignCity !== void 0 ? String(body.coverSignCity).trim() : void 0,
      coverSignDate: body.coverSignDate !== void 0 ? String(body.coverSignDate).trim() : void 0,
      coverSignerTitle: body.coverSignerTitle !== void 0 ? String(body.coverSignerTitle).trim() : void 0,
      coverPrincipalName: body.coverPrincipalName !== void 0 ? String(body.coverPrincipalName).trim() : void 0,
      coverPrincipalNip: body.coverPrincipalNip !== void 0 ? String(body.coverPrincipalNip).trim() : void 0,
      coverPrincipalSignatureUrl: body.coverPrincipalSignatureUrl !== void 0 ? String(body.coverPrincipalSignatureUrl).trim() : void 0,
      coverShowSignatureImage: body.coverShowSignatureImage !== void 0 ? Boolean(body.coverShowSignatureImage) : void 0,
      portalEnabled: Boolean(body.portalEnabled),
      loginSlidesJson: body.loginSlidesJson !== void 0 ? String(body.loginSlidesJson) : void 0
    });
    res.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menyimpan pengaturan.";
    const status = msg.includes("Hanya Admin") ? 403 : msg.includes("link gambar") ? 400 : 500;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/majors", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    if (!body.name || typeof body.name !== "string" || !body.name.trim()) {
      return res.status(400).json({ error: "Nama Konsentrasi Keahlian wajib diisi." });
    }
    const created = await createSchoolMajor(req.ctx, {
      code: body.code !== void 0 ? String(body.code) : "",
      name: String(body.name),
      sortOrder: Number(body.sortOrder ?? 1)
    });
    res.status(201).json(created);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menambah Konsentrasi Keahlian.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.put("/api/majors/:id", requireAuth, async (req, res) => {
  try {
    const majorId = Number(req.params.id);
    if (!Number.isInteger(majorId) || majorId <= 0) {
      return res.status(400).json({ error: "ID Konsentrasi Keahlian tidak valid." });
    }
    const body = req.body ?? {};
    const updated = await updateSchoolMajor(req.ctx, majorId, {
      code: body.code !== void 0 ? String(body.code) : void 0,
      name: body.name !== void 0 ? String(body.name) : void 0,
      sortOrder: body.sortOrder !== void 0 ? Number(body.sortOrder) : void 0
    });
    if (!updated) {
      return res.status(404).json({ error: "Konsentrasi Keahlian tidak ditemukan." });
    }
    res.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui Konsentrasi Keahlian.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.delete("/api/majors/:id", requireAuth, async (req, res) => {
  try {
    const majorId = Number(req.params.id);
    if (!Number.isInteger(majorId) || majorId <= 0) {
      return res.status(400).json({ error: "ID Konsentrasi Keahlian tidak valid." });
    }
    const ok = await deleteSchoolMajor(req.ctx, majorId);
    if (!ok) {
      return res.status(404).json({ error: "Konsentrasi Keahlian tidak ditemukan." });
    }
    res.json({ deleted: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus Konsentrasi Keahlian.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/classes", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    if (!body.name || typeof body.name !== "string") {
      return res.status(400).json({ error: "Nama kelas wajib diisi." });
    }
    const created = await createSchoolClass(req.ctx, {
      name: String(body.name),
      majorId: body.majorId ? Number(body.majorId) : null,
      major: body.major !== void 0 ? String(body.major) : "",
      phase: String(body.phase ?? "Fase E"),
      homeroomMemberId: body.homeroomMemberId ? Number(body.homeroomMemberId) : null,
      sortOrder: Number(body.sortOrder ?? 10)
    });
    res.status(201).json(created);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menambah kelas.";
    const status = msg.includes("Hanya Admin") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.put("/api/classes/:id", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.id);
    if (!Number.isInteger(classId) || classId <= 0) {
      return res.status(400).json({ error: "ID kelas tidak valid." });
    }
    const body = req.body ?? {};
    const updated = await updateSchoolClass(req.ctx, classId, {
      name: body.name !== void 0 ? String(body.name) : void 0,
      majorId: body.majorId !== void 0 ? body.majorId === null || body.majorId === "" ? null : Number(body.majorId) : void 0,
      major: body.major !== void 0 ? String(body.major) : void 0,
      phase: body.phase !== void 0 ? String(body.phase) : void 0,
      homeroomMemberId: body.homeroomMemberId !== void 0 ? body.homeroomMemberId === null ? null : Number(body.homeroomMemberId) : void 0,
      sortOrder: body.sortOrder !== void 0 ? Number(body.sortOrder) : void 0
    });
    if (!updated) {
      return res.status(404).json({ error: "Kelas tidak ditemukan." });
    }
    res.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui kelas.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.delete("/api/classes/:id", requireAuth, async (req, res) => {
  try {
    const classId = Number(req.params.id);
    if (!Number.isInteger(classId) || classId <= 0) {
      return res.status(400).json({ error: "ID kelas tidak valid." });
    }
    const ok = await deleteSchoolClass(req.ctx, classId);
    if (!ok) {
      return res.status(404).json({ error: "Kelas tidak ditemukan." });
    }
    res.json({ deleted: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus kelas.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/members", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    if (!body.email || !body.name) {
      return res.status(400).json({ error: "Email Google dan nama guru wajib diisi." });
    }
    const result = await upsertSchoolMember(req.ctx, {
      id: body.id ? Number(body.id) : void 0,
      email: String(body.email),
      name: String(body.name),
      nip: String(body.nip ?? ""),
      signatureUrl: body.signatureUrl !== void 0 ? String(body.signatureUrl).trim() : void 0,
      isAdmin: Boolean(body.isAdmin),
      homeroomClassIds: Array.isArray(body.homeroomClassIds) ? body.homeroomClassIds.map(Number).filter(Number.isInteger) : [],
      coachedActivityIds: Array.isArray(body.coachedActivityIds) ? body.coachedActivityIds.map(Number).filter(Number.isInteger) : void 0,
      assignments: Array.isArray(body.assignments) ? body.assignments.map((a) => ({
        subjectId: Number(a.subjectId),
        classId: Number(a.classId)
      })) : []
    });
    res.json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menyimpan data guru.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.delete("/api/members/:id", requireAuth, async (req, res) => {
  try {
    const memberId = Number(req.params.id);
    if (!Number.isInteger(memberId) || memberId <= 0) {
      return res.status(400).json({ error: "ID guru tidak valid." });
    }
    const ok = await deleteSchoolMember(req.ctx, memberId);
    if (!ok) return res.status(404).json({ error: "Data guru tidak ditemukan." });
    res.json({ deleted: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus guru.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/students", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    if (!body.fullName || !body.nis || !body.nisn) {
      return res.status(400).json({ error: "Nama lengkap, NIS, dan NISN wajib diisi." });
    }
    const created = await createStudent(req.ctx, {
      nis: String(body.nis),
      nisn: String(body.nisn),
      fullName: String(body.fullName),
      gender: body.gender === "P" ? "P" : "L",
      birthPlace: String(body.birthPlace ?? "Jakarta"),
      birthDate: String(body.birthDate ?? "2010-01-01"),
      religion: String(body.religion ?? "Islam"),
      classId: body.classId ? Number(body.classId) : void 0,
      className: String(body.className ?? "X"),
      parentName: String(body.parentName ?? "-"),
      address: String(body.address ?? "-"),
      accessCode: String(body.accessCode || String(body.nis).slice(-4) + "26"),
      isPublished: Boolean(body.isPublished)
    });
    res.status(201).json(created);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menambah siswa.";
    const status = msg.includes("Wali Kelas") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/students/import", requireAuth, async (req, res) => {
  try {
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (rows.length === 0 || rows.length > 200) {
      return res.status(400).json({ error: "Jumlah baris impor harus antara 1 hingga 200 siswa." });
    }
    const validRows = rows.filter(
      (r) => typeof r.fullName === "string" && r.fullName.trim() && typeof r.nisn === "string" && r.nisn.trim()
    );
    if (validRows.length === 0) {
      return res.status(400).json({ error: "Format data siswa tidak valid." });
    }
    const inserted = await batchImportStudents(req.ctx, validRows);
    res.status(201).json(inserted);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal mengimpor siswa.";
    const status = msg.includes("Tidak ada baris") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.put("/api/students/homeroom-meta-batch", requireAuth, async (req, res) => {
  try {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const items = rawItems.map((row) => ({
      studentId: Number(row?.studentId),
      sickDays: Math.max(0, Number(row?.sickDays) || 0),
      permitDays: Math.max(0, Number(row?.permitDays) || 0),
      absentDays: Math.max(0, Number(row?.absentDays) || 0),
      homeroomNote: String(row?.homeroomNote ?? ""),
      promotionStatus: String(row?.promotionStatus ?? "Naik ke Kelas Berikutnya"),
      isPublished: Boolean(row?.isPublished)
    }));
    const result = await updateStudentsHomeroomMetaBatch(req.ctx, items);
    res.json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menyimpan data wali kelas secara massal.";
    const status = msg.includes("Wali Kelas") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.put("/api/students/:id", requireAuth, async (req, res) => {
  try {
    const studentId = Number(req.params.id);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: "ID siswa tidak valid." });
    }
    const body = req.body ?? {};
    const updated = await updateStudent(req.ctx, studentId, {
      nis: body.nis !== void 0 ? String(body.nis) : void 0,
      nisn: body.nisn !== void 0 ? String(body.nisn) : void 0,
      fullName: body.fullName !== void 0 ? String(body.fullName) : void 0,
      gender: body.gender !== void 0 ? body.gender === "P" ? "P" : "L" : void 0,
      birthPlace: body.birthPlace !== void 0 ? String(body.birthPlace) : void 0,
      birthDate: body.birthDate !== void 0 ? String(body.birthDate) : void 0,
      religion: body.religion !== void 0 ? String(body.religion) : void 0,
      classId: body.classId !== void 0 ? Number(body.classId) : void 0,
      className: body.className !== void 0 ? String(body.className) : void 0,
      parentName: body.parentName !== void 0 ? String(body.parentName) : void 0,
      address: body.address !== void 0 ? String(body.address) : void 0,
      sickDays: body.sickDays !== void 0 ? Math.max(0, Number(body.sickDays) || 0) : void 0,
      permitDays: body.permitDays !== void 0 ? Math.max(0, Number(body.permitDays) || 0) : void 0,
      absentDays: body.absentDays !== void 0 ? Math.max(0, Number(body.absentDays) || 0) : void 0,
      homeroomNote: body.homeroomNote !== void 0 ? String(body.homeroomNote) : void 0,
      promotionStatus: body.promotionStatus !== void 0 ? String(body.promotionStatus) : void 0,
      accessCode: body.accessCode !== void 0 ? String(body.accessCode) : void 0,
      isPublished: body.isPublished !== void 0 ? Boolean(body.isPublished) : void 0
    });
    if (!updated) {
      return res.status(404).json({ error: "Siswa tidak ditemukan." });
    }
    res.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui siswa.";
    const status = msg.includes("Wali Kelas") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.delete("/api/students/:id", requireAuth, async (req, res) => {
  try {
    const studentId = Number(req.params.id);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: "ID siswa tidak valid." });
    }
    const ok = await deleteStudent(req.ctx, studentId);
    if (!ok) {
      return res.status(404).json({ error: "Siswa tidak ditemukan." });
    }
    res.json({ deleted: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus siswa.";
    const status = msg.includes("Wali Kelas") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/students/promote", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    const rawRules = Array.isArray(body.rules) ? body.rules : [];
    const allowedActions = /* @__PURE__ */ new Set([
      "existing",
      "create",
      "keep",
      "graduate_alumni",
      "graduate_delete"
    ]);
    const rules = rawRules.map((r) => ({
      sourceClassId: Number(r?.sourceClassId),
      action: allowedActions.has(String(r?.action)) ? String(r.action) : "keep",
      targetClassId: r?.targetClassId !== void 0 ? Number(r.targetClassId) : void 0,
      targetClassName: typeof r?.targetClassName === "string" ? r.targetClassName : void 0,
      targetPhase: typeof r?.targetPhase === "string" ? r.targetPhase : void 0
    })).filter((r) => Number.isInteger(r.sourceClassId) && r.sourceClassId > 0);
    const excludedStudentIds = Array.isArray(body.excludedStudentIds) ? body.excludedStudentIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0) : [];
    const result = await promoteSchoolStudents(req.ctx, {
      rules,
      excludedStudentIds,
      archiveBeforePromote: Boolean(body.archiveBeforePromote),
      archiveLabel: typeof body.archiveLabel === "string" ? body.archiveLabel : void 0,
      resetGradesAndAttendance: Boolean(body.resetGradesAndAttendance)
    });
    res.json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal memproses kenaikan kelas otomatis.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/alumni", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    if (!body.fullName || typeof body.fullName !== "string" || !body.fullName.trim()) {
      return res.status(400).json({ error: "Nama lengkap alumni wajib diisi." });
    }
    const created = await createAlumni(req.ctx, {
      nis: typeof body.nis === "string" ? body.nis : "",
      nisn: typeof body.nisn === "string" ? body.nisn : "",
      fullName: String(body.fullName),
      gender: body.gender === "P" ? "P" : "L",
      birthPlace: typeof body.birthPlace === "string" ? body.birthPlace : "",
      birthDate: typeof body.birthDate === "string" ? body.birthDate : "",
      religion: typeof body.religion === "string" ? body.religion : "Islam",
      lastClassName: typeof body.lastClassName === "string" ? body.lastClassName : "",
      majorName: typeof body.majorName === "string" ? body.majorName : "",
      graduationYear: typeof body.graduationYear === "string" ? body.graduationYear : "",
      graduationStatus: typeof body.graduationStatus === "string" ? body.graduationStatus : "Lulus",
      parentName: typeof body.parentName === "string" ? body.parentName : "",
      address: typeof body.address === "string" ? body.address : "",
      phone: typeof body.phone === "string" ? body.phone : "",
      notes: typeof body.notes === "string" ? body.notes : ""
    });
    res.status(201).json(created);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menambah data alumni.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.put("/api/alumni/:id", requireAuth, async (req, res) => {
  try {
    const alumniId = Number(req.params.id);
    if (!Number.isInteger(alumniId) || alumniId <= 0) {
      return res.status(400).json({ error: "ID alumni tidak valid." });
    }
    const body = req.body ?? {};
    const updated = await updateAlumni(req.ctx, alumniId, {
      nis: body.nis !== void 0 ? String(body.nis) : void 0,
      nisn: body.nisn !== void 0 ? String(body.nisn) : void 0,
      fullName: body.fullName !== void 0 ? String(body.fullName) : void 0,
      gender: body.gender !== void 0 ? body.gender === "P" ? "P" : "L" : void 0,
      birthPlace: body.birthPlace !== void 0 ? String(body.birthPlace) : void 0,
      birthDate: body.birthDate !== void 0 ? String(body.birthDate) : void 0,
      religion: body.religion !== void 0 ? String(body.religion) : void 0,
      lastClassName: body.lastClassName !== void 0 ? String(body.lastClassName) : void 0,
      majorName: body.majorName !== void 0 ? String(body.majorName) : void 0,
      graduationYear: body.graduationYear !== void 0 ? String(body.graduationYear) : void 0,
      graduationStatus: body.graduationStatus !== void 0 ? String(body.graduationStatus) : void 0,
      parentName: body.parentName !== void 0 ? String(body.parentName) : void 0,
      address: body.address !== void 0 ? String(body.address) : void 0,
      phone: body.phone !== void 0 ? String(body.phone) : void 0,
      notes: body.notes !== void 0 ? String(body.notes) : void 0
    });
    if (!updated) {
      return res.status(404).json({ error: "Data alumni tidak ditemukan." });
    }
    res.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui data alumni.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.delete("/api/alumni/:id", requireAuth, async (req, res) => {
  try {
    const alumniId = Number(req.params.id);
    if (!Number.isInteger(alumniId) || alumniId <= 0) {
      return res.status(400).json({ error: "ID alumni tidak valid." });
    }
    const ok = await deleteAlumni(req.ctx, alumniId);
    if (!ok) {
      return res.status(404).json({ error: "Data alumni tidak ditemukan." });
    }
    res.json({ deleted: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus data alumni.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/alumni/:id/restore-student", requireAuth, async (req, res) => {
  try {
    const alumniId = Number(req.params.id);
    const targetClassId = Number(req.body?.targetClassId);
    if (!Number.isInteger(alumniId) || alumniId <= 0) {
      return res.status(400).json({ error: "ID alumni tidak valid." });
    }
    if (!Number.isInteger(targetClassId) || targetClassId <= 0) {
      return res.status(400).json({ error: "Kelas tujuan wajib dipilih." });
    }
    const restored = await restoreAlumniToStudent(req.ctx, alumniId, targetClassId);
    res.json(restored);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal mengembalikan alumni ke daftar siswa aktif.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.put("/api/students/:id/extracurriculars", requireAuth, async (req, res) => {
  try {
    const studentId = Number(req.params.id);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: "ID siswa tidak valid." });
    }
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const saved = await replaceStudentExtracurriculars(req.ctx, studentId, items);
    res.json(saved);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menyimpan ekstrakurikuler.";
    const status = msg.includes("Wali Kelas") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/eskul-activities", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    if (!body.name || typeof body.name !== "string" || !body.name.trim()) {
      return res.status(400).json({ error: "Nama ekstrakurikuler wajib diisi." });
    }
    const created = await createExtracurricularActivity(req.ctx, {
      name: String(body.name),
      coachMemberId: body.coachMemberId ? Number(body.coachMemberId) : null,
      description: String(body.description ?? ""),
      sortOrder: Number(body.sortOrder ?? 10)
    });
    res.status(201).json(created);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menambah ekstrakurikuler.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.put("/api/eskul-activities/:id", requireAuth, async (req, res) => {
  try {
    const activityId = Number(req.params.id);
    if (!Number.isInteger(activityId) || activityId <= 0) {
      return res.status(400).json({ error: "ID ekstrakurikuler tidak valid." });
    }
    const body = req.body ?? {};
    const updated = await updateExtracurricularActivity(req.ctx, activityId, {
      name: body.name !== void 0 ? String(body.name) : void 0,
      coachMemberId: body.coachMemberId !== void 0 ? body.coachMemberId === null ? null : Number(body.coachMemberId) : void 0,
      description: body.description !== void 0 ? String(body.description) : void 0,
      sortOrder: body.sortOrder !== void 0 ? Number(body.sortOrder) : void 0
    });
    if (!updated) {
      return res.status(404).json({ error: "Ekstrakurikuler tidak ditemukan." });
    }
    res.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui ekstrakurikuler.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.delete("/api/eskul-activities/:id", requireAuth, async (req, res) => {
  try {
    const activityId = Number(req.params.id);
    if (!Number.isInteger(activityId) || activityId <= 0) {
      return res.status(400).json({ error: "ID ekstrakurikuler tidak valid." });
    }
    const ok = await deleteExtracurricularActivity(req.ctx, activityId);
    if (!ok) {
      return res.status(404).json({ error: "Ekstrakurikuler tidak ditemukan." });
    }
    res.json({ deleted: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus ekstrakurikuler.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.put("/api/eskul-activities/:id/entries", requireAuth, async (req, res) => {
  try {
    const activityId = Number(req.params.id);
    if (!Number.isInteger(activityId) || activityId <= 0) {
      return res.status(400).json({ error: "ID ekstrakurikuler tidak valid." });
    }
    const participants = Array.isArray(req.body?.participants) ? req.body.participants : [];
    if (participants.length > 500) {
      return res.status(400).json({ error: "Jumlah peserta terlalu banyak dalam satu kali simpan." });
    }
    const saved = await saveExtracurricularActivityEntries(req.ctx, activityId, participants);
    res.json(saved);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menyimpan penilaian ekstrakurikuler.";
    const status = msg.includes("Pembina") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.put("/api/students/:id/kokurikuler", requireAuth, async (req, res) => {
  try {
    const studentId = Number(req.params.id);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: "ID siswa tidak valid." });
    }
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const saved = await replaceStudentKokurikulerEntries(req.ctx, studentId, items);
    res.json(saved);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menyimpan data kokurikuler.";
    const status = msg.includes("Wali Kelas") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/kokurikuler-activities/seed-defaults", requireAuth, async (req, res) => {
  try {
    const seeded = await seedDefaultKokurikulerActivities(req.ctx);
    res.status(201).json(seeded);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal membuat 3 bentuk kegiatan kokurikuler awal.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/kokurikuler-activities", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    if (!body.name || typeof body.name !== "string" || !body.name.trim()) {
      return res.status(400).json({ error: "Nama kegiatan kokurikuler wajib diisi." });
    }
    const created = await createKokurikulerActivity(req.ctx, {
      activityForm: String(body.activityForm ?? ""),
      name: String(body.name),
      coachMemberId: body.coachMemberId ? Number(body.coachMemberId) : null,
      description: String(body.description ?? ""),
      sortOrder: Number(body.sortOrder ?? 10)
    });
    res.status(201).json(created);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menambah kegiatan kokurikuler.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.put("/api/kokurikuler-activities/:id", requireAuth, async (req, res) => {
  try {
    const activityId = Number(req.params.id);
    if (!Number.isInteger(activityId) || activityId <= 0) {
      return res.status(400).json({ error: "ID kegiatan kokurikuler tidak valid." });
    }
    const body = req.body ?? {};
    const updated = await updateKokurikulerActivity(req.ctx, activityId, {
      activityForm: body.activityForm !== void 0 ? String(body.activityForm) : void 0,
      name: body.name !== void 0 ? String(body.name) : void 0,
      coachMemberId: body.coachMemberId !== void 0 ? body.coachMemberId === null ? null : Number(body.coachMemberId) : void 0,
      description: body.description !== void 0 ? String(body.description) : void 0,
      sortOrder: body.sortOrder !== void 0 ? Number(body.sortOrder) : void 0
    });
    if (!updated) {
      return res.status(404).json({ error: "Kegiatan kokurikuler tidak ditemukan." });
    }
    res.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui kegiatan kokurikuler.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.delete("/api/kokurikuler-activities/:id", requireAuth, async (req, res) => {
  try {
    const activityId = Number(req.params.id);
    if (!Number.isInteger(activityId) || activityId <= 0) {
      return res.status(400).json({ error: "ID kegiatan kokurikuler tidak valid." });
    }
    const ok = await deleteKokurikulerActivity(req.ctx, activityId);
    if (!ok) {
      return res.status(404).json({ error: "Kegiatan kokurikuler tidak ditemukan." });
    }
    res.json({ deleted: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus kegiatan kokurikuler.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.put("/api/kokurikuler-activities/:id/entries", requireAuth, async (req, res) => {
  try {
    const activityId = Number(req.params.id);
    if (!Number.isInteger(activityId) || activityId <= 0) {
      return res.status(400).json({ error: "ID kegiatan kokurikuler tidak valid." });
    }
    const participants = Array.isArray(req.body?.participants) ? req.body.participants : [];
    if (participants.length > 500) {
      return res.status(400).json({ error: "Jumlah peserta terlalu banyak dalam satu kali simpan." });
    }
    const rawClassId = req.body?.scopedClassId;
    const scopedClassId = rawClassId !== void 0 && rawClassId !== null && Number(rawClassId) > 0 ? Number(rawClassId) : null;
    const activityName = typeof req.body?.activityName === "string" ? req.body.activityName.trim() : void 0;
    const replaceOtherForms = Boolean(req.body?.replaceOtherForms);
    const saved = await saveKokurikulerActivityEntries(
      req.ctx,
      activityId,
      participants,
      scopedClassId,
      { activityName, replaceOtherForms }
    );
    res.json(saved);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menyimpan penilaian kokurikuler.";
    const status = msg.includes("Koordinator") || msg.includes("Wali Kelas") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/subjects", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    if (!body.name || !body.code) {
      return res.status(400).json({ error: "Kode dan nama mata pelajaran wajib diisi." });
    }
    const created = await createSubject(req.ctx, {
      code: String(body.code),
      name: String(body.name),
      category: String(body.category ?? "Kelompok A (Umum)"),
      kktp: Number(body.kktp ?? 75),
      teacherName: String(body.teacherName ?? ""),
      sortOrder: Number(body.sortOrder ?? 10),
      tpHighTemplate: String(body.tpHighTemplate ?? ""),
      tpLowTemplate: String(body.tpLowTemplate ?? "")
    });
    res.status(201).json(created);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menambah mata pelajaran.";
    const status = msg.includes("Hanya Admin") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.put("/api/subjects/:id", requireAuth, async (req, res) => {
  try {
    const subjectId = Number(req.params.id);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ error: "ID mata pelajaran tidak valid." });
    }
    const body = req.body ?? {};
    const updated = await updateSubject(req.ctx, subjectId, {
      code: body.code !== void 0 ? String(body.code) : void 0,
      name: body.name !== void 0 ? String(body.name) : void 0,
      category: body.category !== void 0 ? String(body.category) : void 0,
      kktp: body.kktp !== void 0 ? Number(body.kktp) : void 0,
      teacherName: body.teacherName !== void 0 ? String(body.teacherName) : void 0,
      sortOrder: body.sortOrder !== void 0 ? Number(body.sortOrder) : void 0,
      tpHighTemplate: body.tpHighTemplate !== void 0 ? String(body.tpHighTemplate) : void 0,
      tpLowTemplate: body.tpLowTemplate !== void 0 ? String(body.tpLowTemplate) : void 0
    });
    if (!updated) {
      return res.status(404).json({ error: "Mata pelajaran tidak ditemukan." });
    }
    res.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui mata pelajaran.";
    const status = msg.includes("hak akses") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.delete("/api/subjects/:id", requireAuth, async (req, res) => {
  try {
    const subjectId = Number(req.params.id);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ error: "ID mata pelajaran tidak valid." });
    }
    const ok = await deleteSubject(req.ctx, subjectId);
    if (!ok) {
      return res.status(404).json({ error: "Mata pelajaran tidak ditemukan." });
    }
    res.json({ deleted: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus mata pelajaran.";
    const status = msg.includes("Hanya Admin") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/subjects/:id/seed-cptp", requireAuth, async (req, res) => {
  try {
    const subjectId = Number(req.params.id);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ error: "ID mata pelajaran tidak valid." });
    }
    const result = await seedSubjectCpTpFromTemplate(req.ctx, subjectId);
    res.status(201).json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal membuat CP & TP awal.";
    const status = msg.includes("hak akses") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.delete("/api/subjects/:id/cptp", requireAuth, async (req, res) => {
  try {
    const subjectId = Number(req.params.id);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ error: "ID mata pelajaran tidak valid." });
    }
    await clearSubjectCpTp(req.ctx, subjectId);
    res.json({ cleared: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal mengosongkan Elemen, CP & TP.";
    const status = msg.includes("hak akses") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/cps", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    const subjectId = Number(body.subjectId);
    if (!Number.isInteger(subjectId) || subjectId <= 0 || !body.description) {
      return res.status(400).json({ error: "Mata pelajaran dan deskripsi CP wajib diisi." });
    }
    const created = await createLearningCompetency(req.ctx, {
      subjectId,
      element: String(body.element ?? ""),
      code: String(body.code ?? "CP-1"),
      phase: String(body.phase ?? "Semua"),
      description: String(body.description),
      sortOrder: Number(body.sortOrder ?? 1)
    });
    res.status(201).json(created);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menambah CP.";
    const status = msg.includes("hak akses") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.put("/api/cps/:id", requireAuth, async (req, res) => {
  try {
    const cpId = Number(req.params.id);
    if (!Number.isInteger(cpId) || cpId <= 0) {
      return res.status(400).json({ error: "ID CP tidak valid." });
    }
    const body = req.body ?? {};
    const updated = await updateLearningCompetency(req.ctx, cpId, {
      element: body.element !== void 0 ? String(body.element) : void 0,
      code: body.code !== void 0 ? String(body.code) : void 0,
      phase: body.phase !== void 0 ? String(body.phase) : void 0,
      description: body.description !== void 0 ? String(body.description) : void 0,
      sortOrder: body.sortOrder !== void 0 ? Number(body.sortOrder) : void 0
    });
    if (!updated) return res.status(404).json({ error: "Data CP tidak ditemukan." });
    res.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui CP.";
    const status = msg.includes("hak akses") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.delete("/api/cps/:id", requireAuth, async (req, res) => {
  try {
    const cpId = Number(req.params.id);
    if (!Number.isInteger(cpId) || cpId <= 0) {
      return res.status(400).json({ error: "ID CP tidak valid." });
    }
    const ok = await deleteLearningCompetency(req.ctx, cpId);
    if (!ok) return res.status(404).json({ error: "Data CP tidak ditemukan." });
    res.json({ deleted: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus CP.";
    const status = msg.includes("hak akses") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/tps", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    const subjectId = Number(body.subjectId);
    const competencyId = Number(body.competencyId);
    if (!Number.isInteger(subjectId) || !Number.isInteger(competencyId) || !body.description) {
      return res.status(400).json({ error: "CP induk dan deskripsi TP wajib diisi." });
    }
    const created = await createLearningObjective(req.ctx, {
      subjectId,
      competencyId,
      code: String(body.code ?? "TP-1"),
      description: String(body.description),
      sortOrder: Number(body.sortOrder ?? 1)
    });
    res.status(201).json(created);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menambah TP.";
    const status = msg.includes("hak akses") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.put("/api/tps/:id", requireAuth, async (req, res) => {
  try {
    const tpId = Number(req.params.id);
    if (!Number.isInteger(tpId) || tpId <= 0) {
      return res.status(400).json({ error: "ID TP tidak valid." });
    }
    const body = req.body ?? {};
    const updated = await updateLearningObjective(req.ctx, tpId, {
      code: body.code !== void 0 ? String(body.code) : void 0,
      description: body.description !== void 0 ? String(body.description) : void 0,
      sortOrder: body.sortOrder !== void 0 ? Number(body.sortOrder) : void 0,
      competencyId: body.competencyId !== void 0 ? Number(body.competencyId) : void 0
    });
    if (!updated) return res.status(404).json({ error: "Data TP tidak ditemukan." });
    res.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal memperbarui TP.";
    const status = msg.includes("hak akses") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.delete("/api/tps/:id", requireAuth, async (req, res) => {
  try {
    const tpId = Number(req.params.id);
    if (!Number.isInteger(tpId) || tpId <= 0) {
      return res.status(400).json({ error: "ID TP tidak valid." });
    }
    const ok = await deleteLearningObjective(req.ctx, tpId);
    if (!ok) return res.status(404).json({ error: "Data TP tidak ditemukan." });
    res.json({ deleted: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus TP.";
    const status = msg.includes("hak akses") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
app.put("/api/grades/batch", requireAuth, async (req, res) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (items.length === 0 || items.length > 500) {
      return res.status(400).json({ error: "Daftar nilai harus berisi 1 hingga 500 entri." });
    }
    const saved = await upsertGradesBatch(req.ctx, items);
    res.json(saved);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menyimpan nilai.";
    const status = msg.includes("penugasan") || msg.includes("wali kelas") || msg.includes("akses") ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});
function getBackupErrorStatus(msg) {
  if (msg.includes("Hanya Admin") || msg.includes("Akses ditolak")) {
    return 403;
  }
  if (msg.includes("Format file backup") || msg.includes("kelas perwalian") || msg.includes("kelas lain") || msg.includes("cadangan penuh sekolah") || msg.includes("Ukuran data")) {
    return 400;
  }
  return 500;
}
app.get("/api/backup", requireAuth, async (req, res) => {
  try {
    const snapshot = await exportBackupSnapshot(req.ctx);
    res.json(snapshot);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal mengekspor cadangan data.";
    res.status(getBackupErrorStatus(msg)).json({ error: msg });
  }
});
app.post("/api/restore", requireAuth, async (req, res) => {
  try {
    const payload = req.body;
    if (!payload || payload.version !== 1 || !payload.data) {
      return res.status(400).json({ error: "Format file backup JSON tidak valid." });
    }
    const summary = await restoreBackupSnapshot(req.ctx, payload);
    res.json(summary);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal memulihkan data backup.";
    res.status(getBackupErrorStatus(msg)).json({ error: msg });
  }
});
app.post("/api/semester-backups", requireAuth, async (req, res) => {
  try {
    const label = typeof req.body?.label === "string" ? req.body.label : void 0;
    const created = await createSemesterBackupArchive(req.ctx, { label });
    res.status(201).json(created);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menyimpan arsip semester.";
    res.status(getBackupErrorStatus(msg)).json({ error: msg });
  }
});
app.get("/api/semester-backups/:id/download", requireAuth, async (req, res) => {
  try {
    const backupId = Number(req.params.id);
    if (!Number.isInteger(backupId) || backupId <= 0) {
      return res.status(400).json({ error: "ID arsip backup tidak valid." });
    }
    const found = await getSemesterBackupPayload(req.ctx, backupId);
    if (!found) {
      return res.status(404).json({ error: "Arsip backup semester tidak ditemukan." });
    }
    res.json(found);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal mengunduh arsip semester.";
    res.status(getBackupErrorStatus(msg)).json({ error: msg });
  }
});
app.post("/api/semester-backups/:id/restore", requireAuth, async (req, res) => {
  try {
    const backupId = Number(req.params.id);
    if (!Number.isInteger(backupId) || backupId <= 0) {
      return res.status(400).json({ error: "ID arsip backup tidak valid." });
    }
    const summary = await restoreSemesterBackupById(req.ctx, backupId);
    if (!summary) {
      return res.status(404).json({ error: "Arsip backup semester tidak ditemukan." });
    }
    res.json(summary);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal memulihkan arsip semester.";
    res.status(getBackupErrorStatus(msg)).json({ error: msg });
  }
});
app.delete("/api/semester-backups/:id", requireAuth, async (req, res) => {
  try {
    const backupId = Number(req.params.id);
    if (!Number.isInteger(backupId) || backupId <= 0) {
      return res.status(400).json({ error: "ID arsip backup tidak valid." });
    }
    const ok = await deleteSemesterBackup(req.ctx, backupId);
    if (!ok) {
      return res.status(404).json({ error: "Arsip backup semester tidak ditemukan." });
    }
    res.json({ deleted: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal menghapus arsip semester.";
    res.status(getBackupErrorStatus(msg)).json({ error: msg });
  }
});
app.post("/api/semester-transition", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    if (!body.nextAcademicYear || typeof body.nextAcademicYear !== "string") {
      return res.status(400).json({ error: "Tahun pelajaran baru wajib diisi." });
    }
    const result = await startNewAcademicSemester(req.ctx, {
      nextAcademicYear: body.nextAcademicYear,
      nextSemester: body.nextSemester === "Genap" ? "Genap" : "Ganjil",
      archiveLabel: typeof body.archiveLabel === "string" ? body.archiveLabel : void 0,
      clearGradesAndAttendance: Boolean(body.clearGradesAndAttendance),
      clearCpTp: Boolean(body.clearCpTp)
    });
    res.json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal beralih ke semester baru.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.post("/api/workspace/clear", requireAuth, async (req, res) => {
  try {
    const body = req.body ?? {};
    const result = await clearSchoolWorkspaceData(req.ctx, {
      archiveBeforeClear: Boolean(body.archiveBeforeClear),
      archiveLabel: typeof body.archiveLabel === "string" ? body.archiveLabel : void 0,
      clearGradesAndAttendance: Boolean(body.clearGradesAndAttendance),
      clearStudentExtracurriculars: Boolean(body.clearStudentExtracurriculars),
      clearStudentKokurikuler: body.clearStudentKokurikuler !== void 0 ? Boolean(body.clearStudentKokurikuler) : Boolean(body.clearStudentExtracurriculars),
      clearCpTp: Boolean(body.clearCpTp),
      clearStudents: body.clearStudents !== void 0 ? Boolean(body.clearStudents) : Boolean(body.clearStudentsAndGrades),
      clearClassesAndMajors: body.clearClassesAndMajors !== void 0 ? Boolean(body.clearClassesAndMajors) : Boolean(body.clearClassesAndStructure),
      clearSubjects: body.clearSubjects !== void 0 ? Boolean(body.clearSubjects) : Boolean(body.clearSubjectsAndCpTp),
      clearTeachingAssignments: Boolean(body.clearTeachingAssignments),
      clearActivities: body.clearActivities !== void 0 ? Boolean(body.clearActivities) : Boolean(body.clearClassesAndStructure),
      clearNonAdminTeachers: Boolean(body.clearNonAdminTeachers)
    });
    res.json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Gagal mengosongkan data aplikasi.";
    const status = msg.includes("Hanya Admin") ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Endpoint API tidak ditemukan." });
});
app.use((err, _req, res, _next) => {
  console.error("Unhandled API error:", err);
  const message = err instanceof Error ? err.message : "Terjadi kesalahan internal server.";
  res.status(500).json({ error: message });
});
var server_app_default = app;
export {
  app,
  server_app_default as default
};
