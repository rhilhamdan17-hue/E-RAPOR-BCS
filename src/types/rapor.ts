export interface SchoolSettings {
  id: number;
  userId: number;
  schoolId?: number | null;
  schoolName: string;
  npsn: string;
  address: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap' | string;
  className: string;
  phase: string;
  principalName: string;
  principalNip: string;
  homeroomTeacherName: string;
  homeroomTeacherNip: string;
  reportCity: string;
  reportDate: string;
  schoolLogoUrl?: string;
  principalSignatureUrl?: string;
  homeroomSignatureUrl?: string;
  coverSignCity?: string;
  coverSignDate?: string;
  coverSignerTitle?: string;
  coverPrincipalName?: string;
  coverPrincipalNip?: string;
  coverPrincipalSignatureUrl?: string;
  coverShowSignatureImage?: boolean;
  majorName?: string;
  portalEnabled: boolean;
  loginSlidesJson?: string;
}

export interface LoginSlideItem {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
}

export const DEFAULT_LOGIN_SLIDES: LoginSlideItem[] = [
  {
    id: 'slide-1',
    title: 'Cepat, Mudah, dan Terintegrasi',
    description:
      'Kelola nilai akhir, deskripsi CP/TP, leger kelas, hingga nilai ijazah lintas tahun pelajaran dalam satu sistem.',
    imageUrl: '',
  },
  {
    id: 'slide-2',
    title: 'Kokurikuler & Ekstrakurikuler',
    description:
      'Pilih kegiatan kokurikuler per kelas dan pantau keaktifan ekstrakurikuler murid dengan format cetak resmi.',
    imageUrl: '',
  },
  {
    id: 'slide-3',
    title: 'Cetak Rapor A4 & Portal NISN',
    description:
      'Unduh PDF sampul dan rapor A4 ber-TTD digital, serta bagikan akses cek rapor mandiri menggunakan NISN.',
    imageUrl: '',
  },
];

export function parseLoginSlidesJson(raw?: string | null): LoginSlideItem[] {
  if (!raw || typeof raw !== 'string' || !raw.trim()) {
    return DEFAULT_LOGIN_SLIDES;
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_LOGIN_SLIDES;
    }
    const cleaned: LoginSlideItem[] = [];
    for (let i = 0; i < parsed.length && cleaned.length < 8; i++) {
      const row = parsed[i];
      if (!row || typeof row !== 'object') continue;
      const item = row as Record<string, unknown>;
      const title = typeof item.title === 'string' ? item.title.trim().slice(0, 120) : '';
      const description =
        typeof item.description === 'string' ? item.description.trim().slice(0, 300) : '';
      const imageUrl = typeof item.imageUrl === 'string' ? item.imageUrl.trim() : '';
      if (!title && !description && !imageUrl) continue;
      cleaned.push({
        id:
          typeof item.id === 'string' && item.id.trim()
            ? item.id.trim().slice(0, 40)
            : `slide-${i + 1}`,
        title: title || `Slide ${cleaned.length + 1}`,
        description,
        imageUrl,
      });
    }
    return cleaned.length > 0 ? cleaned : DEFAULT_LOGIN_SLIDES;
  } catch {
    return DEFAULT_LOGIN_SLIDES;
  }
}

export interface SchoolMajor {
  id: number;
  schoolId: number;
  code: string;
  name: string;
  sortOrder: number;
}

export interface SchoolClass {
  id: number;
  schoolId: number;
  name: string;
  majorId?: number | null;
  major?: string;
  phase: string;
  homeroomMemberId: number | null;
  sortOrder: number;
}

export interface SchoolMember {
  id: number;
  schoolId: number;
  userId: number | null;
  email: string;
  name: string;
  nip: string;
  signatureUrl?: string;
  avatarUrl?: string;
  isAdmin: boolean;
}

export interface TeachingAssignment {
  id?: number;
  schoolId?: number;
  memberId?: number;
  subjectId: number;
  classId: number;
}

export interface CurrentMember {
  id: number;
  email: string;
  name: string;
  nip: string;
  signatureUrl?: string;
  avatarUrl?: string;
  isAdmin: boolean;
  homeroomClassIds: number[];
  assignments: Array<{ subjectId: number; classId: number }>;
  coachedActivityIds: number[];
  coachedKokurikulerIds?: number[];
}

export interface Student {
  id: number;
  userId: number;
  schoolId?: number | null;
  classId?: number | null;
  nis: string;
  nisn: string;
  fullName: string;
  gender: 'L' | 'P' | string;
  birthPlace: string;
  birthDate: string;
  religion: string;
  className: string;
  parentName: string;
  address: string;
  sickDays: number;
  permitDays: number;
  absentDays: number;
  homeroomNote: string;
  promotionStatus: string;
  accessCode: string;
  isPublished: boolean;
}

export interface Subject {
  id: number;
  userId: number;
  schoolId?: number | null;
  code: string;
  name: string;
  category: string;
  kktp: number;
  teacherName: string;
  sortOrder: number;
  tpHighTemplate: string;
  tpLowTemplate: string;
}

export interface LearningCompetency {
  id: number;
  schoolId: number;
  subjectId: number;
  element: string;
  code: string;
  phase: string;
  description: string;
  sortOrder: number;
}

export interface LearningObjective {
  id: number;
  schoolId: number;
  subjectId: number;
  competencyId: number;
  code: string;
  description: string;
  sortOrder: number;
}

export interface Grade {
  id?: number;
  userId?: number;
  schoolId?: number | null;
  studentId: number;
  subjectId: number;
  formativeScore: number;
  midtermScore: number;
  finalExamScore: number;
  finalScore: number;
  predicate: 'A' | 'B' | 'C' | 'D' | string;
  competencyAchieved: string;
  competencyNeedsHelp: string;
  tpScores?: string;
  achievedTpIds?: string;
  needsHelpTpIds?: string;
}

export interface ExtracurricularActivity {
  id: number;
  schoolId: number;
  name: string;
  coachMemberId: number | null;
  description: string;
  sortOrder: number;
}

export interface Extracurricular {
  id?: number;
  userId?: number;
  schoolId?: number | null;
  studentId: number;
  activityId?: number | null;
  activityName: string;
  predicate: string;
  description: string;
}

export const KOKURIKULER_FORMS = [
  'Pembelajaran Kolaboratif Lintas Disiplin Ilmu',
  'Gerakan 7 Kebiasaan Anak Indonesia Hebat (7KAIH)',
  'Cara Lainnya (Proyek / Budaya Sekolah)',
] as const;

export type KokurikulerFormType = (typeof KOKURIKULER_FORMS)[number] | string;

export interface KokurikulerActivity {
  id: number;
  schoolId: number;
  activityForm: string;
  name: string;
  coachMemberId: number | null;
  description: string;
  sortOrder: number;
}

export interface KokurikulerEntry {
  id?: number;
  schoolId?: number | null;
  studentId: number;
  activityId?: number | null;
  activityForm: string;
  activityName: string;
  predicate: string;
  description: string;
}

export interface SemesterBackupSummary {
  id: number;
  schoolId: number;
  academicYear: string;
  semester: string;
  label: string;
  scope?: 'school' | 'homeroom';
  studentsCount: number;
  subjectsCount: number;
  gradesCount: number;
  extracurricularsCount: number;
  createdByEmail: string;
  createdAt: string;
}

export interface Alumni {
  id: number;
  schoolId: number;
  nis: string;
  nisn: string;
  fullName: string;
  gender: 'L' | 'P' | string;
  birthPlace: string;
  birthDate: string;
  religion: string;
  lastClassName: string;
  majorName: string;
  graduationYear: string;
  graduationStatus: string;
  parentName: string;
  address: string;
  phone: string;
  notes: string;
  graduatedAt: string;
}

export interface WorkspaceData {
  user: {
    email: string;
    name: string;
  };
  currentMember: CurrentMember;
  schoolSettings: SchoolSettings;
  majors: SchoolMajor[];
  classes: SchoolClass[];
  members: SchoolMember[];
  teachingAssignments: TeachingAssignment[];
  students: Student[];
  alumni?: Alumni[];
  subjects: Subject[];
  learningCompetencies: LearningCompetency[];
  learningObjectives: LearningObjective[];
  grades: Grade[];
  extracurricularActivities: ExtracurricularActivity[];
  extracurriculars: Extracurricular[];
  kokurikulerActivities?: KokurikulerActivity[];
  kokurikulerEntries?: KokurikulerEntry[];
  semesterBackups?: SemesterBackupSummary[];
}

export interface ClassPromotionRuleInput {
  sourceClassId: number;
  action: 'existing' | 'create' | 'keep' | 'graduate_alumni' | 'graduate_delete';
  targetClassId?: number;
  targetClassName?: string;
  targetPhase?: string;
}

export interface PromoteStudentsRequest {
  rules: ClassPromotionRuleInput[];
  excludedStudentIds: number[];
  archiveBeforePromote: boolean;
  archiveLabel?: string;
  resetGradesAndAttendance: boolean;
}

export interface PromoteStudentsResponse {
  archiveId: number | null;
  promotedCount: number;
  stayedCount: number;
  graduatedCount: number;
  createdClassesCount: number;
  createdClassNames: string[];
  resetEntriesCount: number;
}

export interface PublicReportData {
  schoolSettings: SchoolSettings;
  student: Omit<Student, 'accessCode'>;
  subjects: Subject[];
  grades: Grade[];
  extracurriculars: Extracurricular[];
  kokurikulerActivities?: KokurikulerActivity[];
  kokurikulerEntries?: KokurikulerEntry[];
}

export interface PrintedKokurikulerRow {
  activityForm: string;
  activityName: string;
  predicate: string;
  description: string;
  isFilled: boolean;
}

export function normalizeKokurikulerForm(raw?: string | null): string {
  const val = (raw ?? '').trim();
  if (!val) return KOKURIKULER_FORMS[0];
  const lower = val.toLowerCase();
  if (lower.includes('lintas') || lower.includes('kolaboratif') || lower.includes('disiplin')) {
    return KOKURIKULER_FORMS[0];
  }
  if (lower.includes('7') || lower.includes('kebiasaan') || lower.includes('7kaih') || lower.includes('hebat')) {
    return KOKURIKULER_FORMS[1];
  }
  if (lower.includes('cara lain') || lower.includes('budaya') || lower.includes('proyek') || lower.includes('projek')) {
    return KOKURIKULER_FORMS[2];
  }
  return val;
}

export function buildPrintedKokurikulerRows(
  studentEntries: KokurikulerEntry[],
  _allActivities: KokurikulerActivity[] = []
): PrintedKokurikulerRow[] {
  if (!studentEntries || studentEntries.length === 0) {
    return [];
  }

  const ordered = [...studentEntries].sort((a, b) => {
    const idxA = KOKURIKULER_FORMS.indexOf(
      normalizeKokurikulerForm(a.activityForm) as (typeof KOKURIKULER_FORMS)[number]
    );
    const idxB = KOKURIKULER_FORMS.indexOf(
      normalizeKokurikulerForm(b.activityForm) as (typeof KOKURIKULER_FORMS)[number]
    );
    const rankA = idxA === -1 ? 99 : idxA;
    const rankB = idxB === -1 ? 99 : idxB;
    return rankA - rankB;
  });

  const primary = ordered[0];
  return [
    {
      activityForm: primary.activityForm || normalizeKokurikulerForm(primary.activityForm),
      activityName: primary.activityName || '-',
      predicate: primary.predicate || '-',
      description: primary.description || '-',
      isFilled: true,
    },
  ];
}

export function computePredicate(score: number, _kktp = 75): 'A' | 'B' | 'C' | 'D' {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 75) return 'C';
  return 'D';
}

export function getScoreBandInfo(score: number): {
  predicate: 'A' | 'B' | 'C' | 'D';
  label: 'Sangat Baik' | 'Baik' | 'Cukup' | 'Perlu Bimbingan';
} {
  if (score >= 90) return { predicate: 'A', label: 'Sangat Baik' };
  if (score >= 80) return { predicate: 'B', label: 'Baik' };
  if (score >= 75) return { predicate: 'C', label: 'Cukup' };
  return { predicate: 'D', label: 'Perlu Bimbingan' };
}

export function computeWeightedScore(formative: number, midterm: number, finalExam: number): number {
  return Math.round(formative * 0.4 + midterm * 0.25 + finalExam * 0.35);
}

export function deriveTemplatesFromCpTp(
  competencies: LearningCompetency[],
  objectives: LearningObjective[],
  fallbackHigh = '',
  fallbackLow = ''
): { tpHighTemplate: string; tpLowTemplate: string } {
  if (objectives.length > 0) {
    const joined = objectives
      .map((tp) => tp.description.trim().replace(/\.$/, ''))
      .filter(Boolean)
      .join('; ');
    return { tpHighTemplate: joined, tpLowTemplate: joined };
  }

  if (competencies.length > 0) {
    const joined = competencies
      .map((cp) => cp.description.trim().replace(/\.$/, ''))
      .filter(Boolean)
      .join('; ');
    return { tpHighTemplate: joined, tpLowTemplate: joined };
  }

  return {
    tpHighTemplate: fallbackHigh.trim(),
    tpLowTemplate: fallbackLow.trim(),
  };
}

export function generateCompetencyDescription(
  studentName: string,
  score: number,
  subject: Subject
): { achieved: string; needsHelp: string } {
  const firstName = studentName.trim().split(' ')[0] || studentName;
  const high =
    subject.tpHighTemplate.trim() ||
    `memahami konsep inti dan menerapkan materi ${subject.name} dengan baik`;
  const low =
    subject.tpLowTemplate.trim() ||
    `menyelesaikan soal pemecahan masalah kompleks pada mata pelajaran ${subject.name}`;

  if (score < 75) {
    return {
      achieved: `Mulai menunjukkan pemahaman dasar pada ${subject.name}, namun capaian belum tuntas (< 75).`,
      needsHelp: `Perlu bimbingan dan pendampingan intensif dalam ${low}.`,
    };
  }
  if (score <= 79) {
    return {
      achieved: `Menunjukkan penguasaan yang cukup dalam ${high}.`,
      needsHelp: `Perlu penguatan dan latihan mandiri lebih lanjut dalam ${low}.`,
    };
  }
  if (score <= 89) {
    return {
      achieved: `Menunjukkan penguasaan yang baik dalam ${high}.`,
      needsHelp: `${firstName} perlu pengayaan pada materi lanjutan ${subject.name} untuk mencapai predikat sangat baik.`,
    };
  }
  return {
    achieved: `Menunjukkan penguasaan yang sangat baik dalam ${high}.`,
    needsHelp: `${firstName} perlu mempertahankan prestasi dan melanjutkan pengayaan pada ${subject.name}.`,
  };
}

export function composeTpCompetencyDescription(
  studentName: string,
  score: number,
  subject: Subject,
  achievedTpTexts: string[],
  needsHelpTpTexts: string[]
): { achieved: string; needsHelp: string } {
  const cleanAchieved = achievedTpTexts.map((t) => t.trim().replace(/\.$/, '')).filter(Boolean);
  const cleanNeeds = needsHelpTpTexts.map((t) => t.trim().replace(/\.$/, '')).filter(Boolean);
  const firstName = studentName.trim().split(' ')[0] || studentName;

  if (cleanAchieved.length === 0 && cleanNeeds.length === 0) {
    return generateCompetencyDescription(studentName, score, subject);
  }

  const achieved =
    cleanAchieved.length > 0
      ? `Menunjukkan penguasaan ${score >= 90 ? 'sangat baik' : 'yang baik'} dalam ${cleanAchieved.join('; ')}.`
      : `Mulai menunjukkan pemahaman dasar pada mata pelajaran ${subject.name}.`;

  const needsHelp =
    cleanNeeds.length > 0
      ? `Perlu peningkatan dan pendampingan lebih lanjut dalam ${cleanNeeds.join('; ')}.`
      : `${firstName} perlu mempertahankan konsistensi dan pengayaan pada materi lanjutan ${subject.name}.`;

  return { achieved, needsHelp };
}

export function evaluateCpTpScores(
  studentName: string,
  subject: Subject,
  competencies: LearningCompetency[],
  objectives: LearningObjective[],
  tpScores: Record<number, number | undefined>,
  fallbackFinalScore: number
): {
  achievedTpIds: number[];
  needsHelpTpIds: number[];
  averageTpScore: number | null;
  achieved: string;
  needsHelp: string;
} {
  const threshold = subject.kktp || 75;

  const scoredEntries = objectives
    .map((tp) => {
      const raw = tpScores[tp.id];
      if (raw === undefined || raw === null || Number.isNaN(Number(raw))) return null;
      return { tp, score: Math.max(0, Math.min(100, Number(raw))) };
    })
    .filter((x): x is { tp: LearningObjective; score: number } => x !== null);

  if (scoredEntries.length === 0) {
    const fallback = generateCompetencyDescription(studentName, fallbackFinalScore, subject);
    return {
      achievedTpIds: [],
      needsHelpTpIds: [],
      averageTpScore: null,
      achieved: fallback.achieved,
      needsHelp: fallback.needsHelp,
    };
  }

  const achievedEntries = scoredEntries.filter((e) => e.score >= threshold);
  const needsHelpEntries = scoredEntries.filter((e) => e.score < threshold);

  const avg = Math.round(
    scoredEntries.reduce((sum, e) => sum + e.score, 0) / scoredEntries.length
  );

  const formatTpWithCp = (tp: LearningObjective) =>
    tp.description.trim().replace(/\.$/, '');

  const achievedTexts = achievedEntries.map((e) => formatTpWithCp(e.tp));
  const needsHelpTexts = needsHelpEntries.map((e) => formatTpWithCp(e.tp));
  const firstName = studentName.trim().split(' ')[0] || studentName;

  const achieved =
    achievedTexts.length > 0
      ? `Menunjukkan penguasaan ${avg >= 90 ? 'sangat baik' : 'yang baik'} dalam ${achievedTexts.join('; ')}.`
      : `Seluruh tujuan pembelajaran pada mata pelajaran ${subject.name} masih di bawah KKTP (${threshold}) sehingga memerlukan penguatan dasar.`;

  const needsHelp =
    needsHelpTexts.length > 0
      ? `Perlu bimbingan dan pendampingan lebih lanjut dalam ${needsHelpTexts.join('; ')}.`
      : `${firstName} telah menuntaskan seluruh tujuan pembelajaran (≥ ${threshold}) dan perlu pengayaan pada materi lanjutan ${subject.name}.`;

  return {
    achievedTpIds: achievedEntries.map((e) => e.tp.id),
    needsHelpTpIds: needsHelpEntries.map((e) => e.tp.id),
    averageTpScore: avg,
    achieved,
    needsHelp,
  };
}

export function buildDescriptionFromSingleScoreAndCpTp(
  studentName: string,
  score: number,
  subject: Subject,
  competencies: LearningCompetency[],
  objectives: LearningObjective[],
  selectedTpIds: number[] = [],
  treatEmptySelectionAsNone = false
): { achieved: string; needsHelp: string } {
  const firstName = studentName.trim().split(' ')[0] || studentName;

  if (objectives.length > 0) {
    const cleanText = (tp: LearningObjective) => tp.description.trim().replace(/\.$/, '');
    const allTpTexts = objectives.map(cleanText).filter(Boolean);

    if (treatEmptySelectionAsNone) {
      const checkedObjectives = objectives.filter((tp) => selectedTpIds.includes(tp.id));
      const uncheckedObjectives = objectives.filter((tp) => !selectedTpIds.includes(tp.id));
      const checkedTexts = checkedObjectives.map(cleanText).filter(Boolean);
      const uncheckedTexts = uncheckedObjectives.map(cleanText).filter(Boolean);

      if (checkedTexts.length === 0) {
        return {
          achieved: `Mulai menunjukkan pemahaman dasar pada ${subject.name}, namun capaian tujuan pembelajaran belum tuntas sehingga perlu bimbingan.`,
          needsHelp: `Perlu bimbingan dan pendampingan intensif dalam ${allTpTexts.join('; ')}.`,
        };
      }

      if (score < 75) {
        return {
          achieved: `Mulai menunjukkan pemahaman dasar pada ${subject.name}, namun capaian belum tuntas (< 75).`,
          needsHelp: `Perlu bimbingan dan pendampingan intensif dalam ${allTpTexts.join('; ')}.`,
        };
      }

      const achievedJoined = checkedTexts.join('; ');
      const partialNeedsHelp =
        uncheckedTexts.length > 0
          ? `Perlu bimbingan dan pendampingan lebih lanjut dalam ${uncheckedTexts.join('; ')}.`
          : null;

      if (score <= 79) {
        return {
          achieved: `Menunjukkan penguasaan yang cukup dalam ${achievedJoined}.`,
          needsHelp:
            partialNeedsHelp ??
            `Perlu penguatan dan latihan mandiri lebih lanjut dalam ${achievedJoined}.`,
        };
      }

      if (score <= 89) {
        return {
          achieved: `Menunjukkan penguasaan yang baik dalam ${achievedJoined}.`,
          needsHelp:
            partialNeedsHelp ??
            `${firstName} perlu pengayaan pada materi lanjutan ${subject.name} untuk mencapai predikat sangat baik.`,
        };
      }

      return {
        achieved: `Menunjukkan penguasaan yang sangat baik dalam ${achievedJoined}.`,
        needsHelp:
          partialNeedsHelp ??
          `${firstName} perlu mempertahankan prestasi dan melanjutkan pengayaan pada ${subject.name}.`,
      };
    }

    const chosenObjectives =
      selectedTpIds.length > 0
        ? objectives.filter((tp) => selectedTpIds.includes(tp.id))
        : objectives;
    const targetObjectives = chosenObjectives.length > 0 ? chosenObjectives : objectives;
    const joinedMateri = targetObjectives.map(cleanText).filter(Boolean).join('; ');

    if (score < 75) {
      return {
        achieved: `Mulai menunjukkan pemahaman dasar pada ${subject.name}, namun capaian belum tuntas (< 75).`,
        needsHelp: `Perlu bimbingan dan pendampingan intensif dalam ${joinedMateri}.`,
      };
    }
    if (score <= 79) {
      return {
        achieved: `Menunjukkan penguasaan yang cukup dalam ${joinedMateri}.`,
        needsHelp: `Perlu penguatan dan latihan mandiri lebih lanjut dalam ${joinedMateri}.`,
      };
    }
    if (score <= 89) {
      return {
        achieved: `Menunjukkan penguasaan yang baik dalam ${joinedMateri}.`,
        needsHelp: `${firstName} perlu pengayaan pada materi lanjutan ${subject.name} untuk mencapai predikat sangat baik.`,
      };
    }
    return {
      achieved: `Menunjukkan penguasaan yang sangat baik dalam ${joinedMateri}.`,
      needsHelp: `${firstName} perlu mempertahankan prestasi dan melanjutkan pengayaan pada ${subject.name}.`,
    };
  }

  if (competencies.length > 0) {
    const joinedMateri = competencies
      .map((cp) => cp.description.trim().replace(/\.$/, ''))
      .filter(Boolean)
      .join('; ');

    if (score < 75) {
      return {
        achieved: `Mulai menunjukkan pemahaman dasar pada ${subject.name}, namun capaian belum tuntas (< 75).`,
        needsHelp: `Perlu bimbingan dan pendampingan intensif dalam ${joinedMateri}.`,
      };
    }
    if (score <= 79) {
      return {
        achieved: `Menunjukkan penguasaan yang cukup dalam ${joinedMateri}.`,
        needsHelp: `Perlu penguatan dan latihan mandiri lebih lanjut dalam ${joinedMateri}.`,
      };
    }
    if (score <= 89) {
      return {
        achieved: `Menunjukkan penguasaan yang baik dalam ${joinedMateri}.`,
        needsHelp: `${firstName} perlu pengayaan pada materi lanjutan ${subject.name} untuk mencapai predikat sangat baik.`,
      };
    }
    return {
      achieved: `Menunjukkan penguasaan yang sangat baik dalam ${joinedMateri}.`,
      needsHelp: `${firstName} perlu mempertahankan prestasi dan melanjutkan pengayaan pada ${subject.name}.`,
    };
  }

  return generateCompetencyDescription(studentName, score, subject);
}

export function normalizeSafeImageUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }

    const host = parsed.hostname.toLowerCase();
    if (host.includes('drive.google.com') || host.includes('docs.google.com')) {
      const pathMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      const idParam = parsed.searchParams.get('id');
      const fileId = pathMatch?.[1] || (idParam && /^[a-zA-Z0-9_-]+$/.test(idParam) ? idParam : null);
      if (fileId && /^[a-zA-Z0-9_-]{10,80}$/.test(fileId)) {
        return `/api/drive-image/${fileId}`;
      }
    }

    if (host === 'lh3.googleusercontent.com') {
      const dMatch = parsed.pathname.match(/^\/d\/([a-zA-Z0-9_-]+)/);
      if (dMatch?.[1] && /^[a-zA-Z0-9_-]{10,80}$/.test(dMatch[1])) {
        return `/api/drive-image/${dMatch[1]}`;
      }
    }

    return parsed.toString();
  } catch {
    return null;
  }
}

export function formatIndonesianScore(
  value: number | null | undefined,
  decimals = 2
): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '-';
  return Number(value).toFixed(decimals).replace('.', ',');
}

export function formatIndonesianBirthDate(dateStr: string): string {
  if (!dateStr) return '-';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export const SUBJECT_CATEGORIES = [
  'Kelompok A (Umum)',
  'Kelompok B (Konsentrasi Keahlian)',
  'Muatan Lokal',
] as const;

export function normalizeSubjectCategory(category?: string | null): string {
  const trimmed = (category ?? '').trim();
  if (!trimmed) return 'Kelompok A (Umum)';
  const lower = trimmed.toLowerCase();
  if (
    lower === 'kelompok b (pilihan)' ||
    lower === 'kelompok b pilihan' ||
    lower === 'kelompok b (kejuruan)' ||
    lower === 'kelompok b (konsentrasi keahlian)' ||
    lower === 'kelompok b konsentrasi keahlian'
  ) {
    return 'Kelompok B (Konsentrasi Keahlian)';
  }
  return trimmed;
}

export function sortSubjectCategories(categories: string[]): string[] {
  const rank = (cat: string): number => {
    const lower = cat.toLowerCase();
    if (lower.includes('kelompok a') || lower.includes('umum')) return 1;
    if (lower.includes('konsentrasi keahlian') || lower.includes('kejuruan')) return 2;
    if (lower.includes('kelompok b')) return 3;
    if (lower.includes('muatan lokal') || lower.includes('mulok')) return 4;
    return 5;
  };
  return [...categories].sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    return a.localeCompare(b, 'id');
  });
}
