import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CalendarClock,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  GraduationCap,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CurrentMember,
  Extracurricular,
  Grade,
  KokurikulerActivity,
  KokurikulerEntry,
  LearningCompetency,
  LearningObjective,
  SchoolClass,
  SchoolSettings,
  SemesterBackupSummary,
  Student,
  Subject,
} from '../types/rapor';
import { useActionFeedback } from '../context/ActionFeedbackContext';

export interface BackupFileShape {
  version: number;
  exportedAt: string;
  scope?: 'school' | 'homeroom';
  ownerEmail?: string;
  homeroomClassNames?: string[];
  data: {
    schoolSettings: Partial<SchoolSettings> | null;
    members?: Array<{
      id: number;
      email: string;
      name: string;
      nip: string;
      signatureUrl?: string;
      isAdmin: boolean;
    }>;
    majors?: Array<{ id: number; code: string; name: string; sortOrder: number }>;
    classes?: Array<{
      id: number;
      name: string;
      major?: string;
      phase: string;
      sortOrder: number;
      homeroomMemberId?: number | null;
      homeroomMemberEmail?: string | null;
    }>;
    teachingAssignments?: Array<{
      memberId: number;
      memberEmail?: string;
      subjectId: number;
      subjectCode?: string;
      classId: number;
      className?: string;
    }>;
    students: Student[];
    subjects: Subject[];
    learningCompetencies?: LearningCompetency[];
    learningObjectives?: LearningObjective[];
    grades: Grade[];
    extracurricularActivities?: Array<{
      id: number;
      name: string;
      coachMemberId: number | null;
      coachMemberEmail?: string | null;
      description: string;
      sortOrder: number;
    }>;
    extracurriculars: Extracurricular[];
    kokurikulerActivities?: Array<
      Omit<KokurikulerActivity, 'schoolId'> & {
        schoolId?: number;
        coachMemberEmail?: string | null;
      }
    >;
    kokurikulerEntries?: KokurikulerEntry[];
  };
}

interface BackupTabProps {
  currentMember: CurrentMember;
  classes: SchoolClass[];
  schoolSettings: SchoolSettings;
  students: Student[];
  subjects: Subject[];
  learningCompetencies?: LearningCompetency[];
  learningObjectives?: LearningObjective[];
  grades: Grade[];
  extracurriculars: Extracurricular[];
  semesterBackups: SemesterBackupSummary[];
  onDownloadBackup: () => Promise<BackupFileShape>;
  onRestoreBackup: (payload: BackupFileShape) => Promise<{
    studentsCount: number;
    subjectsCount: number;
    gradesCount: number;
    extracurricularsCount: number;
    membersCount?: number;
    classesCount?: number;
  }>;
  onSaveSemesterArchive: (label?: string) => Promise<void>;
  onDownloadSemesterArchive: (backupId: number) => Promise<{
    academicYear: string;
    semester: string;
    label?: string;
    snapshot: BackupFileShape;
  }>;
  onRestoreSemesterArchive: (backupId: number) => Promise<{
    studentsCount: number;
    subjectsCount: number;
    gradesCount: number;
    extracurricularsCount: number;
    membersCount?: number;
    classesCount?: number;
  }>;
  onDeleteSemesterArchive: (backupId: number) => Promise<void>;
  onTransitionSemester: (payload: {
    nextAcademicYear: string;
    nextSemester: 'Ganjil' | 'Genap';
    archiveLabel?: string;
    clearGradesAndAttendance: boolean;
    clearCpTp: boolean;
  }) => Promise<{
    nextAcademicYear: string;
    nextSemester: string;
    clearedSemesterEntries: boolean;
    clearedCpTp: boolean;
  }>;
  onClearWorkspaceData: (payload: {
    archiveBeforeClear: boolean;
    clearGradesAndAttendance: boolean;
    clearStudentExtracurriculars: boolean;
    clearStudentKokurikuler?: boolean;
    clearCpTp: boolean;
    clearStudents: boolean;
    clearClassesAndMajors: boolean;
    clearSubjects: boolean;
    clearTeachingAssignments: boolean;
    clearActivities: boolean;
    clearNonAdminTeachers: boolean;
  }) => Promise<{
    archiveId: number | null;
    deletedStudents: number;
    deletedGrades: number;
    deletedExtras: number;
    deletedKokurikulerEntries?: number;
    deletedCps: number;
    deletedTps: number;
    deletedSubjects: number;
    deletedClasses: number;
    deletedMajors: number;
    deletedAssignments: number;
    deletedActivities: number;
    deletedKokurikulerActivities?: number;
    deletedMembers: number;
  }>;
  onOpenPromotionModal?: () => void;
  onOpenSettings?: () => void;
}

function slugPart(val: string): string {
  return String(val || '')
    .trim()
    .replace(/\//g, '-')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_');
}

function sanitizeBackupFilename(rawName: string, ext: 'json' | 'csv'): string {
  let cleaned = String(rawName || '').trim();
  if (!cleaned) return '';
  const extRegex = new RegExp(`\\.${ext}$`, 'i');
  cleaned = cleaned.replace(extRegex, '').trim();
  cleaned = cleaned
    .replace(/[/\\?%*:|"<>]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s-]+|[.\s-]+$/g, '');
  return cleaned ? `${cleaned}.${ext}` : '';
}

function buildBackupDownloadFilename(
  academicYear: string,
  semester: string,
  ext: 'json' | 'csv',
  customName?: string,
  homeroomTag?: string
): string {
  const custom = sanitizeBackupFilename(customName || '', ext);
  if (custom) return custom;
  const dateTag = new Date().toISOString().slice(0, 10);
  const yearSlug = slugPart(academicYear || 'TA');
  const semSlug = slugPart(semester || 'Ganjil');
  const classPrefix = homeroomTag ? `_${slugPart(homeroomTag)}` : '';
  return ext === 'json'
    ? `Backup_ERapor${classPrefix}_${yearSlug}_${semSlug}_${dateTag}.json`
    : `Arsip_Murid_Nilai${classPrefix}_${yearSlug}_${semSlug}_${dateTag}.csv`;
}

function suggestNextPeriod(currentYear: string, currentSemester: string): {
  nextYear: string;
  nextSemester: 'Ganjil' | 'Genap';
} {
  if (currentSemester === 'Ganjil') {
    return { nextYear: currentYear || '2026/2027', nextSemester: 'Genap' };
  }
  const match = (currentYear || '').match(/^(\d{4})\/(\d{4})$/);
  if (match) {
    const start = Number(match[1]) + 1;
    const end = Number(match[2]) + 1;
    return { nextYear: `${start}/${end}`, nextSemester: 'Ganjil' };
  }
  return { nextYear: currentYear || '2027/2028', nextSemester: 'Ganjil' };
}

export const BackupTab: React.FC<BackupTabProps> = ({
  currentMember,
  classes,
  schoolSettings,
  students,
  subjects,
  learningCompetencies = [],
  learningObjectives = [],
  grades,
  extracurriculars,
  semesterBackups,
  onDownloadBackup,
  onRestoreBackup,
  onSaveSemesterArchive,
  onDownloadSemesterArchive,
  onRestoreSemesterArchive,
  onDeleteSemesterArchive,
  onTransitionSemester,
  onClearWorkspaceData,
  onOpenPromotionModal,
  onOpenSettings,
}) => {
  const { notifySuccess, notifyError } = useActionFeedback();
  const isAdmin = currentMember.isAdmin;
  const homeroomClassSet = new Set(currentMember.homeroomClassIds);
  const homeroomClasses = classes.filter((c) => homeroomClassSet.has(c.id));
  const homeroomLabelText = homeroomClasses.map((c) => c.name).join(', ') || 'Kelas Perwalian';
  const defaultHomeroomSlug = !isAdmin ? homeroomClasses.map((c) => c.name).join('_') : '';

  const scopedStudents = isAdmin
    ? students
    : students.filter(
        (st) => st.classId !== null && st.classId !== undefined && homeroomClassSet.has(st.classId)
      );
  const scopedStudentIds = new Set(scopedStudents.map((st) => st.id));
  const scopedGrades = isAdmin ? grades : grades.filter((g) => scopedStudentIds.has(g.studentId));
  const scopedExtrasCount = isAdmin
    ? extracurriculars.length
    : extracurriculars.filter((e) => scopedStudentIds.has(e.studentId)).length;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [archiveLabel, setArchiveLabel] = useState('');
  const [archiving, setArchiving] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [parsedBackup, setParsedBackup] = useState<BackupFileShape | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [busyArchiveId, setBusyArchiveId] = useState<number | null>(null);
  const [confirmRestoreArchiveId, setConfirmRestoreArchiveId] = useState<number | null>(null);
  const [confirmDeleteArchiveId, setConfirmDeleteArchiveId] = useState<number | null>(null);

  const initialNext = suggestNextPeriod(
    schoolSettings.academicYear,
    schoolSettings.semester
  );
  const [nextAcademicYear, setNextAcademicYear] = useState(initialNext.nextYear);
  const [nextSemester, setNextSemester] = useState<'Ganjil' | 'Genap'>(
    initialNext.nextSemester
  );
  const [clearGradesOnTransition, setClearGradesOnTransition] = useState(false);
  const [clearCpTpOnTransition, setClearCpTpOnTransition] = useState(false);
  const [confirmTransition, setConfirmTransition] = useState(false);
  const [transitioning, setTransitioning] = useState(false);

  const [clearGradesAndAttendance, setClearGradesAndAttendance] = useState(true);
  const [clearStudentExtracurriculars, setClearStudentExtracurriculars] = useState(true);
  const [clearStudentKokurikuler, setClearStudentKokurikuler] = useState(true);
  const [clearCpTp, setClearCpTp] = useState(true);
  const [clearStudents, setClearStudents] = useState(false);
  const [clearClassesAndMajors, setClearClassesAndMajors] = useState(false);
  const [clearSubjects, setClearSubjects] = useState(false);
  const [clearTeachingAssignments, setClearTeachingAssignments] = useState(false);
  const [clearActivities, setClearActivities] = useState(false);
  const [clearNonAdminTeachers, setClearNonAdminTeachers] = useState(false);
  const [archiveBeforeClear, setArchiveBeforeClear] = useState(true);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingData, setClearingData] = useState(false);

  const previewJsonFilename = buildBackupDownloadFilename(
    schoolSettings.academicYear,
    schoolSettings.semester,
    'json',
    archiveLabel,
    defaultHomeroomSlug
  );

  const triggerJsonDownload = (
    snapshot: BackupFileShape,
    academicYear: string,
    semester: string,
    customName?: string
  ): string => {
    const fileName = buildBackupDownloadFilename(
      academicYear,
      semester,
      'json',
      customName,
      defaultHomeroomSlug
    );
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    return fileName;
  };

  const handleSaveArchiveToServer = async () => {
    setArchiving(true);
    setFeedback(null);
    try {
      await onSaveSemesterArchive(archiveLabel.trim() || undefined);
      setFeedback({
        type: 'ok',
        text: `Arsip backup "${archiveLabel.trim() || `${schoolSettings.academicYear} Semester ${schoolSettings.semester}`}" berhasil disimpan ke server.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan arsip semester.',
      });
    } finally {
      setArchiving(false);
    }
  };

  const handleExportJson = async () => {
    setDownloading(true);
    setFeedback(null);
    try {
      const snapshot = await onDownloadBackup();
      const fileName = triggerJsonDownload(
        snapshot,
        schoolSettings.academicYear,
        schoolSettings.semester,
        archiveLabel
      );
      setFeedback({
        type: 'ok',
        text: `File cadangan "${fileName}" berhasil diunduh (${snapshot.data.students.length} murid, ${snapshot.data.grades.length} entri nilai).`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membuat file backup.',
      });
    } finally {
      setDownloading(false);
    }
  };

  const handleExportFullCsv = () => {
    const gradeLookup = new Map<string, Grade>();
    scopedGrades.forEach((g) => gradeLookup.set(`${g.studentId}-${g.subjectId}`, g));

    const headers = [
      'Tahun Pelajaran',
      'Semester',
      'NIS',
      'NISN',
      'Nama Lengkap',
      'L/P',
      'Kelas',
      'Tempat Lahir',
      'Tanggal Lahir',
      'Agama',
      'Orang Tua',
      'Sakit',
      'Izin',
      'Alpha',
      'Catatan Wali Kelas',
      ...subjects.map((s) => `${s.code} - ${s.name}`),
    ];

    const escapeCsv = (val: string | number) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const lines = [
      headers.map(escapeCsv).join(','),
      ...scopedStudents.map((st) =>
        [
          schoolSettings.academicYear,
          schoolSettings.semester,
          st.nis,
          st.nisn,
          st.fullName,
          st.gender,
          st.className,
          st.birthPlace,
          st.birthDate,
          st.religion,
          st.parentName,
          st.sickDays,
          st.permitDays,
          st.absentDays,
          st.homeroomNote,
          ...subjects.map((sub) => gradeLookup.get(`${st.id}-${sub.id}`)?.finalScore ?? ''),
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];

    const fileName = buildBackupDownloadFilename(
      schoolSettings.academicYear,
      schoolSettings.semester,
      'csv',
      archiveLabel,
      defaultHomeroomSlug
    );
    const blob = new Blob(['\uFEFF' + lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    notifySuccess(`File Rekap Excel "${fileName}" berhasil diunduh.`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFeedback(null);
    setConfirmReplace(false);
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFileName('');
      setParsedBackup(null);
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupFileShape;
      if (
        !parsed ||
        parsed.version !== 1 ||
        !parsed.data ||
        !Array.isArray(parsed.data.students) ||
        !Array.isArray(parsed.data.subjects)
      ) {
        setParsedBackup(null);
        setSelectedFileName('');
        const msg = 'File JSON bukan format cadangan E-Rapor Digital yang valid.';
        setFeedback({ type: 'err', text: msg });
        notifyError(msg);
        return;
      }
      if (
        !isAdmin &&
        (parsed.scope === 'school' ||
          (Array.isArray(parsed.data.members) && parsed.data.members.length > 0))
      ) {
        setParsedBackup(null);
        setSelectedFileName('');
        if (fileInputRef.current) fileInputRef.current.value = '';
        const msg =
          'File ini adalah cadangan penuh sekolah. Wali Kelas hanya dapat memulihkan file backup kelas perwaliannya sendiri.';
        setFeedback({ type: 'err', text: msg });
        notifyError(msg);
        return;
      }
      if (isAdmin && parsed.scope === 'homeroom') {
        setParsedBackup(null);
        setSelectedFileName('');
        if (fileInputRef.current) fileInputRef.current.value = '';
        const msg =
          'File ini adalah backup khusus per kelas (Wali Kelas). Gunakan akun Wali Kelas bersangkutan atau pilih file backup penuh sekolah.';
        setFeedback({ type: 'err', text: msg });
        notifyError(msg);
        return;
      }
      setSelectedFileName(file.name);
      setParsedBackup(parsed);
      notifySuccess(`File backup "${file.name}" siap dipulihkan.`);
    } catch {
      setParsedBackup(null);
      setSelectedFileName('');
      const msg =
        'File gagal dibaca. Pastikan Anda memilih file .json hasil unduhan Backup E-Rapor.';
      setFeedback({ type: 'err', text: msg });
      notifyError(msg);
    }
  };

  const handleRestore = async () => {
    if (!parsedBackup || !confirmReplace) return;
    setRestoring(true);
    setFeedback(null);
    try {
      const summary = await onRestoreBackup(parsedBackup);
      setParsedBackup(null);
      setSelectedFileName('');
      setConfirmReplace(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFeedback({
        type: 'ok',
        text: isAdmin
          ? `Pemulihan lengkap berhasil: ${summary.membersCount ?? 0} akun guru/admin, ${summary.classesCount ?? 0} kelas, ${summary.studentsCount} murid, ${summary.subjectsCount} mata pelajaran, ${summary.gradesCount} nilai, dan ${summary.extracurricularsCount} ekstrakurikuler dipulihkan sama persis seperti cadangan.`
          : `Pemulihan kelas ${homeroomLabelText} berhasil: ${summary.studentsCount} murid, ${summary.gradesCount} nilai, dan ${summary.extracurricularsCount} ekstrakurikuler dipulihkan tanpa memengaruhi akun atau kelas lain.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memulihkan data backup.',
      });
    } finally {
      setRestoring(false);
    }
  };

  const handleDownloadArchivedItem = async (item: SemesterBackupSummary) => {
    setBusyArchiveId(item.id);
    setFeedback(null);
    try {
      const res = await onDownloadSemesterArchive(item.id);
      const fileName = triggerJsonDownload(
        res.snapshot,
        res.academicYear,
        res.semester,
        res.label || item.label
      );
      setFeedback({
        type: 'ok',
        text: `File arsip "${fileName}" berhasil diunduh.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengunduh arsip backup.',
      });
    } finally {
      setBusyArchiveId(null);
    }
  };

  const handleRestoreArchivedItem = async (item: SemesterBackupSummary) => {
    setBusyArchiveId(item.id);
    setFeedback(null);
    try {
      const summary = await onRestoreSemesterArchive(item.id);
      setConfirmRestoreArchiveId(null);
      setFeedback({
        type: 'ok',
        text: isAdmin
          ? `Arsip ${item.academicYear} Semester ${item.semester} berhasil dipulihkan (${summary.membersCount ?? 0} akun guru/admin, ${summary.studentsCount} murid, ${summary.gradesCount} entri nilai).`
          : `Arsip ${item.academicYear} Semester ${item.semester} untuk kelas ${homeroomLabelText} berhasil dipulihkan (${summary.studentsCount} murid, ${summary.gradesCount} entri nilai) tanpa memengaruhi akun atau kelas lain.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memulihkan arsip backup.',
      });
    } finally {
      setBusyArchiveId(null);
    }
  };

  const handleDeleteArchivedItem = async (item: SemesterBackupSummary) => {
    setBusyArchiveId(item.id);
    setFeedback(null);
    try {
      await onDeleteSemesterArchive(item.id);
      setConfirmDeleteArchiveId(null);
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus arsip backup.',
      });
    } finally {
      setBusyArchiveId(null);
    }
  };

  const handleStartNewSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nextAcademicYear.trim() || !confirmTransition) return;
    setTransitioning(true);
    setFeedback(null);
    try {
      const res = await onTransitionSemester({
        nextAcademicYear: nextAcademicYear.trim(),
        nextSemester,
        clearGradesAndAttendance: clearGradesOnTransition,
        clearCpTp: clearCpTpOnTransition,
      });
      setConfirmTransition(false);
      const upcoming = suggestNextPeriod(res.nextAcademicYear, res.nextSemester);
      setNextAcademicYear(upcoming.nextYear);
      setNextSemester(upcoming.nextSemester);
      const clearedParts: string[] = [];
      if (res.clearedSemesterEntries) clearedParts.push('nilai, eskul, absensi & catatan');
      if (res.clearedCpTp) clearedParts.push('Elemen, CP & TP');
      const clearedInfo =
        clearedParts.length > 0 ? ` (${clearedParts.join(' serta ')} semester baru dikosongkan)` : '';
      setFeedback({
        type: 'ok',
        text: `Arsip semester sebelumnya tersimpan. Aplikasi kini aktif pada Tahun Pelajaran ${res.nextAcademicYear} Semester ${res.nextSemester}${clearedInfo}.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal beralih ke semester baru.',
      });
    } finally {
      setTransitioning(false);
    }
  };

  const hasClearScopeSelected =
    clearGradesAndAttendance ||
    clearStudentExtracurriculars ||
    clearStudentKokurikuler ||
    clearCpTp ||
    clearStudents ||
    clearClassesAndMajors ||
    clearSubjects ||
    clearTeachingAssignments ||
    clearActivities ||
    clearNonAdminTeachers;

  const allClearSelected =
    clearGradesAndAttendance &&
    clearStudentExtracurriculars &&
    clearStudentKokurikuler &&
    clearCpTp &&
    clearStudents &&
    clearClassesAndMajors &&
    clearSubjects &&
    clearTeachingAssignments &&
    clearActivities &&
    clearNonAdminTeachers;

  const handleClearWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasClearScopeSelected || !confirmClearAll) return;
    setClearingData(true);
    setFeedback(null);
    try {
      const res = await onClearWorkspaceData({
        archiveBeforeClear,
        clearGradesAndAttendance,
        clearStudentExtracurriculars,
        clearStudentKokurikuler,
        clearCpTp,
        clearStudents,
        clearClassesAndMajors,
        clearSubjects,
        clearTeachingAssignments,
        clearActivities,
        clearNonAdminTeachers,
      });
      setConfirmClearAll(false);
      const summaryParts: string[] = [];
      if (clearGradesAndAttendance && !clearStudents) {
        summaryParts.push(`${res.deletedGrades} nilai rapor & absensi/catatan direset`);
      }
      if (clearStudentExtracurriculars && !clearStudents) {
        summaryParts.push(`${res.deletedExtras} nilai eskul murid`);
      }
      if (clearStudentKokurikuler && !clearStudents && (res.deletedKokurikulerEntries ?? 0) > 0) {
        summaryParts.push(`${res.deletedKokurikulerEntries} nilai kokurikuler murid`);
      }
      if (clearCpTp && !clearSubjects) {
        summaryParts.push(`${res.deletedCps} CP & ${res.deletedTps} TP`);
      }
      if (clearStudents) {
        summaryParts.push(
          `${res.deletedStudents} murid, ${res.deletedGrades} nilai & ${res.deletedExtras} eskul murid`
        );
      }
      if (clearClassesAndMajors) {
        summaryParts.push(
          `${res.deletedClasses} kelas & ${res.deletedMajors} jurusan`
        );
      }
      if (clearSubjects) {
        summaryParts.push(`${res.deletedSubjects} mapel beserta CP/TP`);
      }
      if (clearTeachingAssignments) {
        summaryParts.push(`${res.deletedAssignments} penugasan mengajar/wali/pembina`);
      }
      if (clearActivities) {
        summaryParts.push(`${res.deletedActivities} master eskul`);
      }
      if (clearNonAdminTeachers) {
        summaryParts.push(`${res.deletedMembers} akun guru non-admin`);
      }
      const archiveNote = res.archiveId
        ? ' Arsip cadangan otomatis telah disimpan di daftar Section 3.'
        : '';
      setFeedback({
        type: 'ok',
        text: `Data berhasil dikosongkan (${summaryParts.join('; ')}).${archiveNote}`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengosongkan data.',
      });
    } finally {
      setClearingData(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            {isAdmin
              ? 'Backup & Restore Data Per Semester'
              : `Backup & Restore Kelas (${homeroomLabelText})`}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isAdmin
              ? 'Simpan arsip cadangan terpisah setiap selesai mengisi semester agar data tiap Tahun Pelajaran tetap tersimpan aman dan rapi.'
              : `Simpan dan buka kembali arsip semester khusus kelas perwalian Anda (${homeroomLabelText}). Akun Admin, wali kelas lain, guru mapel, serta data kelas lain tetap aman dan tidak berubah.`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 flex items-center gap-3 text-xs">
          <div>
            <span className="text-slate-500">Periode Aktif:</span>{' '}
            <span className="font-mono font-bold text-slate-950">
              {schoolSettings.academicYear}
            </span>{' '}
            ·{' '}
            <span className="font-semibold text-blue-800">
              Semester {schoolSettings.semester}
            </span>
          </div>
          {isAdmin && onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="font-semibold text-blue-800 hover:underline pl-2 border-l border-slate-200"
            >
              Ubah Tahun/Semester
            </button>
          )}
        </div>
      </div>

      {/* Ringkasan Isi Database Saat Ini */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            {isAdmin ? 'Murid' : 'Murid Perwalian'}
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-950 mt-1">
            {scopedStudents.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Mata Pelajaran</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-950 mt-1">
            {subjects.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            {isAdmin ? 'Elemen/CP · TP' : 'Ekstrakurikuler Kelas'}
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-950 mt-1">
            {isAdmin
              ? `${learningCompetencies.length} · ${learningObjectives.length}`
              : scopedExtrasCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Entri Nilai</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-950 mt-1">
            {scopedGrades.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            {isAdmin ? 'Arsip Semester Tersimpan' : 'Arsip Kelas Saya'}
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-950 mt-1">
            {semesterBackups.length}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-start gap-2.5 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Card 1: Simpan Arsip Semester Ini & Unduh */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-950">
              1. Backup Semester Aktif ({schoolSettings.academicYear} · {schoolSettings.semester})
            </h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {isAdmin
                ? 'Simpan arsip lengkap (identitas sekolah, akun guru/wali/pembina/admin, penugasan mengajar, kelas, jurusan, mapel, CP/TP, murid, nilai, & eskul) langsung ke server atau unduh file JSON.'
                : `Simpan arsip khusus kelas perwalian Anda (${homeroomLabelText}: biodata murid, absensi, catatan wali, nilai, & ekstrakurikuler) ke server pribadi Anda atau unduh sebagai file JSON.`}
            </p>
          </div>

          <div>
            <label htmlFor="backup-name-input" className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Backup / Label Arsip (Opsional)
            </label>
            <input
              id="backup-name-input"
              type="text"
              value={archiveLabel}
              onChange={(e) => setArchiveLabel(e.target.value)}
              placeholder={
                isAdmin
                  ? `Contoh: Rapor Akhir ${schoolSettings.academicYear} ${schoolSettings.semester}`
                  : `Contoh: Rapor ${homeroomLabelText} ${schoolSettings.academicYear} ${schoolSettings.semester}`
              }
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
            <p className="text-[11px] text-slate-500 mt-1.5">
              Nama file unduhan:{' '}
              <span className="font-mono font-semibold text-slate-700 break-all">
                {previewJsonFilename}
              </span>
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={handleSaveArchiveToServer}
              disabled={archiving}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg transition-colors"
            >
              <Archive className="w-4 h-4" />
              {archiving
                ? 'Menyimpan Arsip...'
                : `Simpan Arsip ${schoolSettings.academicYear} (${schoolSettings.semester})`}
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportJson}
                disabled={downloading}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 disabled:opacity-60 rounded-lg transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                {downloading ? 'Menyiapkan...' : 'Unduh Backup (.json)'}
              </button>

              <button
                type="button"
                onClick={handleExportFullCsv}
                disabled={scopedStudents.length === 0}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 disabled:opacity-60 rounded-lg transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Unduh Rekap Excel (.csv)
              </button>
            </div>
          </div>
        </div>

        {/* Card 2: Pulihkan dari File JSON */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-950">2. Pulihkan dari File (.json)</h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {isAdmin ? (
                <>
                  Pilih file cadangan{' '}
                  <span className="font-mono font-semibold text-slate-800">.json</span> dari semester mana pun untuk mengembalikan data tersebut ke ruang kerja aktif.
                </>
              ) : (
                <>
                  Pilih file cadangan{' '}
                  <span className="font-mono font-semibold text-slate-800">.json</span> milik kelas{' '}
                  <span className="font-semibold text-slate-800">{homeroomLabelText}</span> untuk membuka kembali data semester tersebut tanpa mengubah akun atau kelas lain.
                </>
              )}
            </p>
          </div>

          <div>
            <label
              htmlFor="restore-file-input"
              className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded-lg p-5 cursor-pointer hover:bg-slate-50 transition-colors text-center"
            >
              <Upload className="w-5 h-5 text-slate-500 mb-2" />
              <span className="text-xs font-semibold text-slate-800">
                {selectedFileName || 'Klik untuk memilih file Backup (.json)'}
              </span>
              <span className="text-[11px] text-slate-500 mt-1">
                Format yang didukung: Backup_ERapor_*.json
              </span>
              <input
                ref={fileInputRef}
                id="restore-file-input"
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {parsedBackup && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-900">
                Pratinjau Isi File Backup
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                <div>
                  Sekolah:{' '}
                  <span className="font-medium text-slate-900">
                    {parsedBackup.data.schoolSettings?.schoolName || '-'}
                  </span>
                </div>
                <div>
                  Periode:{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {parsedBackup.data.schoolSettings?.academicYear || '-'} ·{' '}
                    {parsedBackup.data.schoolSettings?.semester || '-'}
                  </span>
                </div>
                {isAdmin ? (
                  <>
                    <div>
                      Akun Guru &amp; Admin:{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {parsedBackup.data.members?.length ?? 0} akun
                      </span>
                    </div>
                    <div>
                      Kelas / Jurusan:{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {parsedBackup.data.classes?.length ?? 0} /{' '}
                        {parsedBackup.data.majors?.length ?? 0}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="col-span-2">
                    Kelas dalam File:{' '}
                    <span className="font-semibold text-slate-900">
                      {parsedBackup.homeroomClassNames?.join(', ') ||
                        parsedBackup.data.classes?.map((c) => c.name).join(', ') ||
                        homeroomLabelText}
                    </span>
                  </div>
                )}
                <div>
                  Murid:{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {parsedBackup.data.students.length}
                  </span>
                </div>
                <div>
                  Mapel / Nilai:{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {parsedBackup.data.subjects.length} / {parsedBackup.data.grades?.length ?? 0}
                  </span>
                </div>
                {isAdmin && (
                  <>
                    <div>
                      Elemen/CP &amp; TP:{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {parsedBackup.data.learningCompetencies?.length ?? 0} CP ·{' '}
                        {parsedBackup.data.learningObjectives?.length ?? 0} TP
                      </span>
                    </div>
                    <div>
                      Penugasan &amp; Eskul:{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {parsedBackup.data.teachingAssignments?.length ?? 0} tugas ·{' '}
                        {parsedBackup.data.extracurricularActivities?.length ?? 0} eskul
                      </span>
                    </div>
                  </>
                )}
              </div>

              <label className="flex items-start gap-2 pt-2 border-t border-slate-200 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmReplace}
                  onChange={(e) => setConfirmReplace(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-blue-800"
                />
                <span>
                  {isAdmin
                    ? 'Saya mengerti seluruh data aktif saat ini akan diganti dengan data dari file backup di atas.'
                    : `Saya mengerti data murid, nilai, absensi, catatan, dan eskul pada kelas ${homeroomLabelText} akan diganti dengan isi file backup ini (akun dan kelas lain tetap aman).`}
                </span>
              </label>

              <button
                type="button"
                onClick={handleRestore}
                disabled={!confirmReplace || restoring}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-amber-700 hover:bg-amber-800 disabled:opacity-50 rounded-lg transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                {restoring ? 'Memulihkan Database...' : 'Pulihkan Data Sekarang'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Daftar Arsip Tersimpan Per Semester */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70">
          <h2 className="text-sm font-bold text-slate-950">
            3. Daftar Arsip Backup Per Semester (Tersimpan di Database)
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {isAdmin
              ? 'Setiap arsip semester dapat diunduh ulang sebagai file .json atau dipulihkan kapan saja.'
              : `Menampilkan arsip semester pribadi milik Anda untuk kelas ${homeroomLabelText}.`}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Tahun Pelajaran</th>
                <th className="px-3 py-3">Semester</th>
                <th className="px-4 py-3">Label Arsip</th>
                <th className="px-4 py-3">Ringkasan Data</th>
                <th className="px-3 py-3">Tanggal Simpan</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {semesterBackups.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                    Belum ada arsip semester yang disimpan di database. Klik tombol &ldquo;Simpan Arsip&rdquo; di atas pada akhir semester.
                  </td>
                </tr>
              ) : (
                semesterBackups.map((item) => {
                  const isBusy = busyArchiveId === item.id;
                  const savedDate = new Date(item.createdAt).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  });
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-950">
                        {item.academicYear}
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold text-blue-800">
                        {item.semester}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-800">
                        {item.label || `Arsip ${item.academicYear} ${item.semester}`}
                      </td>
                      <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-600">
                        {item.studentsCount} murid · {item.gradesCount} nilai ·{' '}
                        {item.extracurricularsCount} eskul
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {savedDate}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDownloadArchivedItem(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md disabled:opacity-50"
                          >
                            <Download className="w-3 h-3" />
                            .json
                          </button>

                          {confirmRestoreArchiveId === item.id ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRestoreArchivedItem(item)}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-md disabled:opacity-50"
                            >
                              {isBusy ? '...' : 'Konfirmasi Pulihkan'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setConfirmRestoreArchiveId(item.id);
                                setConfirmDeleteArchiveId(null);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md disabled:opacity-50"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Pulihkan
                            </button>
                          )}

                          {confirmDeleteArchiveId === item.id ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteArchivedItem(item)}
                              className="px-2 py-1 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md disabled:opacity-50"
                            >
                              {isBusy ? '...' : 'Hapus?'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setConfirmDeleteArchiveId(item.id);
                                setConfirmRestoreArchiveId(null);
                              }}
                              aria-label={`Hapus arsip ${item.academicYear} ${item.semester}`}
                              className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isAdmin && (
        <>
          {/* Bagian 4: Transisi Semester / Tahun Pelajaran Baru */}
          <form
            onSubmit={handleStartNewSemester}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
        <div className="flex items-start gap-3">
          <CalendarClock className="w-5 h-5 text-blue-800 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-slate-950">
              4. Tutup Semester Berjalan &amp; Aktifkan Semester Baru
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Otomatis menyimpan arsip lengkap periode sekarang (
              <span className="font-semibold">
                {schoolSettings.academicYear} · Semester {schoolSettings.semester}
              </span>
              ) ke daftar arsip di atas, lalu memindahkan aplikasi ke Tahun Pelajaran / Semester berikutnya.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tahun Pelajaran Baru
            </label>
            <input
              type="text"
              required
              list="transition-year-suggestions"
              value={nextAcademicYear}
              onChange={(e) => setNextAcademicYear(e.target.value)}
              placeholder="Contoh: 2026/2027"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
            <datalist id="transition-year-suggestions">
              <option value="2026/2027" />
              <option value="2027/2028" />
              <option value="2028/2029" />
              <option value="2029/2030" />
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Semester Baru
            </label>
            <select
              value={nextSemester}
              onChange={(e) =>
                setNextSemester(e.target.value === 'Genap' ? 'Genap' : 'Ganjil')
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-800"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={clearGradesOnTransition}
              onChange={(e) => {
                const checked = e.target.checked;
                setClearGradesOnTransition(checked);
                if (checked) {
                  setClearCpTpOnTransition(true);
                }
              }}
              className="mt-0.5 rounded border-slate-300 text-blue-800"
            />
            <span>
              Kosongkan entri nilai rapor, ekstrakurikuler, absensi, catatan wali, &amp; status publikasi portal untuk memulai pengisian semester baru (biodata murid, kelas, konsentrasi keahlian, dan mapel tetap dipertahankan).
            </span>
          </label>

          <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={clearCpTpOnTransition}
              onChange={(e) => setClearCpTpOnTransition(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-blue-800"
            />
            <span>
              Kosongkan juga daftar Elemen, CP &amp; TP aktif untuk semester baru (data Elemen, CP &amp; TP semester ini tetap tersimpan aman di arsip semester sebelumnya).
            </span>
          </label>

          <label className="flex items-start gap-2 text-xs font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmTransition}
              onChange={(e) => setConfirmTransition(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-blue-800"
            />
            <span>
              Saya sudah memeriksa data semester {schoolSettings.academicYear} ({schoolSettings.semester}) dan siap mengarsipkan lalu beralih ke periode baru di atas.
            </span>
          </label>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          {onOpenPromotionModal ? (
            <button
              type="button"
              onClick={onOpenPromotionModal}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
            >
              <GraduationCap className="w-4 h-4" />
              Proses Kenaikan Kelas Otomatis (X → XI → XII)
            </button>
          ) : (
            <div />
          )}

          <button
            type="submit"
            disabled={!confirmTransition || transitioning}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors"
          >
            <Archive className="w-3.5 h-3.5" />
            {transitioning
              ? 'Memproses Pergantian Semester...'
              : 'Arsipkan Semester Ini & Aktifkan Semester Baru'}
          </button>
        </div>
      </form>

      {/* Bagian 5: Kosongkan Data Aplikasi */}
      <form
        onSubmit={handleClearWorkspace}
        className="bg-white border border-red-200 rounded-xl p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Trash2 className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-slate-950">
                5. Kosongkan Data Aplikasi (Reset ke Kondisi Kosong)
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Gunakan fitur ini jika ingin membersihkan data bawaan/contoh atau memulai pengisian dari nol. Akun Admin aktif &amp; pengaturan identitas sekolah tetap dipertahankan agar Anda tetap bisa masuk.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const nextVal = !allClearSelected;
              setClearGradesAndAttendance(nextVal);
              setClearStudentExtracurriculars(nextVal);
              setClearStudentKokurikuler(nextVal);
              setClearCpTp(nextVal);
              setClearStudents(nextVal);
              setClearClassesAndMajors(nextVal);
              setClearSubjects(nextVal);
              setClearTeachingAssignments(nextVal);
              setClearActivities(nextVal);
              setClearNonAdminTeachers(nextVal);
            }}
            className="text-xs font-semibold text-red-700 hover:underline shrink-0"
          >
            {allClearSelected ? 'Batal Pilih Semua' : 'Pilih Semua Data'}
          </button>
        </div>

        <div className="space-y-3 pt-1">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Data Isian Semester (Data Murid &amp; Mapel Tetap Dipertahankan)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-blue-200 bg-blue-50/40 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={clearGradesAndAttendance}
                onChange={(e) => setClearGradesAndAttendance(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-red-700"
              />
              <span>
                <strong className="block text-slate-950">Nilai Rapor, Absensi &amp; Catatan</strong>
                Mengosongkan seluruh nilai rapor, sakit/izin/alpha, catatan wali &amp; status publikasi (data murid tetap ada).
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-blue-200 bg-blue-50/40 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={clearCpTp}
                onChange={(e) => setClearCpTp(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-red-700"
              />
              <span>
                <strong className="block text-slate-950">Elemen, CP &amp; TP</strong>
                Mengosongkan daftar Elemen, Capaian Pembelajaran, dan Tujuan Pembelajaran (daftar mapel tetap ada).
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-blue-200 bg-blue-50/40 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={clearStudentExtracurriculars}
                onChange={(e) => setClearStudentExtracurriculars(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-red-700"
              />
              <span>
                <strong className="block text-slate-950">Nilai Ekstrakurikuler Murid</strong>
                Mengosongkan nilai &amp; predikat eskul tiap murid (data murid &amp; master eskul tetap ada).
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-blue-200 bg-blue-50/40 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={clearStudentKokurikuler}
                onChange={(e) => setClearStudentKokurikuler(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-red-700"
              />
              <span>
                <strong className="block text-slate-950">Nilai Kokurikuler Murid</strong>
                Mengosongkan capaian 3 bentuk kegiatan kokurikuler murid (data murid &amp; 3 bentuk default tetap ada).
              </span>
            </label>
          </div>

          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 pt-2">
            Data Master &amp; Struktur (Opsional — Centang Jika Ingin Menghapus)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50/70 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={clearStudents}
                onChange={(e) => setClearStudents(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-red-700"
              />
              <span>
                <strong className="block text-slate-950">Data Murid (Biodata Siswa)</strong>
                Menghapus seluruh daftar biodata murid beserta nilai, absensi, dan nilai eskulnya.
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50/70 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={clearClassesAndMajors}
                onChange={(e) => setClearClassesAndMajors(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-red-700"
              />
              <span>
                <strong className="block text-slate-950">Kelas beserta Jurusan (Konsentrasi Keahlian)</strong>
                Menghapus seluruh daftar rombel kelas dan konsentrasi keahlian/jurusan.
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50/70 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={clearSubjects}
                onChange={(e) => setClearSubjects(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-red-700"
              />
              <span>
                <strong className="block text-slate-950">Data Mata Pelajaran</strong>
                Menghapus seluruh daftar mata pelajaran beserta CP/TP dan nilai mapel terkait.
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50/70 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={clearTeachingAssignments}
                onChange={(e) => setClearTeachingAssignments(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-red-700"
              />
              <span>
                <strong className="block text-slate-950">Penugasan (Guru Mapel, Wali Kelas &amp; Pembina)</strong>
                Mengosongkan penugasan mengajar guru mapel, wali kelas pada rombel, serta pembina eskul tanpa menghapus akun guru.
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50/70 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={clearActivities}
                onChange={(e) => setClearActivities(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-red-700"
              />
              <span>
                <strong className="block text-slate-950">Master Kegiatan Ekstrakurikuler</strong>
                Menghapus daftar master kegiatan ekstrakurikuler sekolah.
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50/70 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={clearNonAdminTeachers}
                onChange={(e) => setClearNonAdminTeachers(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-red-700"
              />
              <span>
                <strong className="block text-slate-950">Daftar Akun Guru Non-Admin</strong>
                Menghapus daftar akun guru/wali/pembina non-admin (akun Admin aktif tetap aman).
              </span>
            </label>
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-red-100">
          <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={archiveBeforeClear}
              onChange={(e) => setArchiveBeforeClear(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-blue-800"
            />
            <span>
              Simpan arsip cadangan otomatis ke daftar Backup Server (Bagian 3) sebelum mengosongkan data agar tetap bisa dipulihkan kapan saja.
            </span>
          </label>

          <label className="flex items-start gap-2 text-xs font-semibold text-red-900 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmClearAll}
              onChange={(e) => setConfirmClearAll(e.target.checked)}
              className="mt-0.5 rounded border-red-300 text-red-700"
            />
            <span>
              Saya mengerti seluruh kelompok data yang dicentang di atas akan dihapus hingga kosong.
            </span>
          </label>
        </div>

        <div className="pt-1 flex justify-end">
          <button
            type="submit"
            disabled={!hasClearScopeSelected || !confirmClearAll || clearingData}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded-lg transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {clearingData ? 'Mengosongkan Data...' : 'Kosongkan Data Sekarang'}
          </button>
        </div>
      </form>
        </>
      )}
    </div>
  );
};
