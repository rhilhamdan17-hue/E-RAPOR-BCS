import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Eye,
  FileJson,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CurrentMember,
  Grade,
  SchoolClass,
  SchoolSettings,
  SemesterBackupSummary,
  Student,
  Subject,
  normalizeSubjectCategory,
  sortSubjectCategories,
} from '../types/rapor';
import { BackupFileShape } from './BackupTab';
import { useActionFeedback } from '../context/ActionFeedbackContext';

interface IjazahTabProps {
  currentMember: CurrentMember;
  schoolSettings: SchoolSettings;
  classes: SchoolClass[];
  students: Student[];
  subjects: Subject[];
  grades: Grade[];
  semesterBackups: SemesterBackupSummary[];
  onLoadSemesterArchive: (backupId: number) => Promise<{
    academicYear: string;
    semester: string;
    label?: string;
    snapshot: BackupFileShape;
  }>;
}

interface LoadedSemesterSource {
  uid: string;
  sourceType: 'file' | 'archive' | 'current';
  archiveId?: number;
  fileName: string;
  label: string;
  academicYear: string;
  semester: string;
  scope: 'school' | 'homeroom';
  exportedAt: string;
  studentsCount: number;
  subjectsCount: number;
  validGradesCount: number;
  classLevelsHint: string;
  snapshot: BackupFileShape;
}

interface CanonicalSubject {
  key: string;
  code: string;
  name: string;
  category: string;
  sortOrder: number;
  kktp: number;
}

interface MergedStudentRow {
  key: string;
  nis: string;
  nisn: string;
  fullName: string;
  latestClassName: string;
  classHistory: string[];
  presentInLatestSemester: boolean;
  semestersPresentCount: number;
  scoresBySubject: Record<
    string,
    {
      avg: number | null;
      count: number;
      perSemester: Record<string, number | null>;
    }
  >;
  filledSubjectsCount: number;
  totalScore: number;
  ijazahAvg: number;
  rank: number;
}

type ScorePrecision = 'round' | '1' | '2';

const MAX_JSON_FILE_BYTES = 25 * 1024 * 1024;

function normalizeText(value?: string | null): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeCode(value?: string | null): string {
  return (value ?? '').trim().toUpperCase().replace(/\s+/g, '');
}

function normalizeIdNum(value?: string | null): string {
  return (value ?? '').trim().replace(/\s+/g, '').toLowerCase();
}

function extractAcademicYearStart(academicYear: string): number {
  const match = academicYear.match(/(\d{4})/);
  return match ? Number(match[1]) : 9999;
}

function getSemesterRank(semester: string): number {
  const s = semester.trim().toLowerCase();
  if (s.includes('ganjil') || s === '1' || s === '3' || s === '5') return 1;
  if (s.includes('genap') || s === '2' || s === '4' || s === '6') return 2;
  return 3;
}

function detectClassLevelsHint(students: Student[]): string {
  const levels = new Set<string>();
  students.forEach((st) => {
    const cls = (st.className ?? '').trim().toUpperCase();
    if (!cls) return;
    if (/^XII(\b|\s|-|_)/.test(cls) || /^12(\b|\s|-|_)/.test(cls)) levels.add('XII');
    else if (/^XI(\b|\s|-|_)/.test(cls) || /^11(\b|\s|-|_)/.test(cls)) levels.add('XI');
    else if (/^X(\b|\s|-|_)/.test(cls) || /^10(\b|\s|-|_)/.test(cls)) levels.add('X');
  });
  if (levels.size === 0) return '';
  const ordered = ['X', 'XI', 'XII'].filter((lvl) => levels.has(lvl));
  return ordered.length > 0 ? `Kelas ${ordered.join(', ')}` : '';
}

function validateBackupShape(raw: unknown): BackupFileShape {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Format file JSON tidak valid.');
  }
  const obj = raw as Partial<BackupFileShape>;
  if (!obj.data || typeof obj.data !== 'object') {
    throw new Error('File JSON bukan backup E-Rapor (objek data tidak ditemukan).');
  }
  const data = obj.data as BackupFileShape['data'];
  if (!Array.isArray(data.students) || !Array.isArray(data.subjects) || !Array.isArray(data.grades)) {
    throw new Error('File JSON tidak memiliki data murid, mata pelajaran, atau nilai.');
  }
  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    scope: obj.scope === 'homeroom' ? 'homeroom' : 'school',
    ownerEmail: typeof obj.ownerEmail === 'string' ? obj.ownerEmail : undefined,
    homeroomClassNames: Array.isArray(obj.homeroomClassNames) ? obj.homeroomClassNames : undefined,
    data,
  };
}

function formatScore(value: number | null, precision: ScorePrecision): string {
  if (value === null || Number.isNaN(value)) return '-';
  if (precision === 'round') return String(Math.round(value));
  if (precision === '1') return value.toFixed(1).replace('.', ',');
  return value.toFixed(2).replace('.', ',');
}

function roundForCalculation(value: number, precision: ScorePrecision): number {
  if (precision === 'round') return Math.round(value);
  if (precision === '1') return Math.round(value * 10) / 10;
  return Math.round(value * 100) / 100;
}

function escapeCsvCell(val: string | number): string {
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const IjazahTab: React.FC<IjazahTabProps> = ({
  currentMember,
  schoolSettings,
  classes,
  students,
  subjects,
  grades,
  semesterBackups,
  onLoadSemesterArchive,
}) => {
  const { notifyError, notifySuccess } = useActionFeedback();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [sources, setSources] = useState<LoadedSemesterSource[]>([]);
  const [loadingArchiveId, setLoadingArchiveId] = useState<number | null>(null);
  const [selectedArchiveId, setSelectedArchiveId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('ALL');
  const [onlyLatestStudents, setOnlyLatestStudents] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'rank' | 'name'>('rank');
  const [precision, setPrecision] = useState<ScorePrecision>('2');
  const [viewMode, setViewMode] = useState<'summary' | 'detail'>('summary');
  const [selectedDetailSubjectKey, setSelectedDetailSubjectKey] = useState<string>('');
  const [inspectedStudentKey, setInspectedStudentKey] = useState<string | null>(null);

  const hasCurrentSource = sources.some((s) => s.sourceType === 'current');

  const sortSourcesChronologically = (list: LoadedSemesterSource[]) =>
    [...list].sort((a, b) => {
      const ya = extractAcademicYearStart(a.academicYear);
      const yb = extractAcademicYearStart(b.academicYear);
      if (ya !== yb) return ya - yb;
      const sa = getSemesterRank(a.semester);
      const sb = getSemesterRank(b.semester);
      if (sa !== sb) return sa - sb;
      return a.exportedAt.localeCompare(b.exportedAt);
    });

  const buildSourceRecord = (params: {
    uid: string;
    sourceType: 'file' | 'archive' | 'current';
    archiveId?: number;
    fileName: string;
    label?: string;
    snapshot: BackupFileShape;
  }): LoadedSemesterSource => {
    const { snapshot } = params;
    const academicYear = snapshot.data.schoolSettings?.academicYear?.trim() || 'Tidak Diketahui';
    const semester = snapshot.data.schoolSettings?.semester?.trim() || '-';
    const validGradesCount = snapshot.data.grades.filter((g) => Number(g.finalScore) > 0).length;
    return {
      uid: params.uid,
      sourceType: params.sourceType,
      archiveId: params.archiveId,
      fileName: params.fileName,
      label: params.label?.trim() || `${academicYear} (${semester})`,
      academicYear,
      semester,
      scope: snapshot.scope === 'homeroom' ? 'homeroom' : 'school',
      exportedAt: snapshot.exportedAt,
      studentsCount: snapshot.data.students.length,
      subjectsCount: snapshot.data.subjects.length,
      validGradesCount,
      classLevelsHint: detectClassLevelsHint(snapshot.data.students),
      snapshot,
    };
  };

  const handleUploadJsonFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (fileList.length === 0) return;

    const loaded: LoadedSemesterSource[] = [];
    const errors: string[] = [];

    for (const file of fileList) {
      if (file.size > MAX_JSON_FILE_BYTES) {
        errors.push(`${file.name}: ukuran file melebihi 25 MB.`);
        continue;
      }
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as unknown;
        const snapshot = validateBackupShape(parsed);
        const uid = `file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        loaded.push(
          buildSourceRecord({
            uid,
            sourceType: 'file',
            fileName: file.name,
            label: `${snapshot.data.schoolSettings?.academicYear || 'Semester'} · ${
              snapshot.data.schoolSettings?.semester || '-'
            }`,
            snapshot,
          })
        );
      } catch (err) {
        errors.push(
          `${file.name}: ${err instanceof Error ? err.message : 'gagal membaca file JSON'}`
        );
      }
    }

    if (loaded.length > 0) {
      setSources((prev) => sortSourcesChronologically([...prev, ...loaded]));
      notifySuccess(`${loaded.length} file backup semester berhasil dimuat ke Leger Ijazah.`);
    }
    if (errors.length > 0) {
      notifyError(errors.join(' | '));
    }
  };

  const handleAddServerArchive = async (archiveIdNum?: number) => {
    const targetId = archiveIdNum ?? Number(selectedArchiveId);
    if (!targetId) return;
    if (sources.some((s) => s.sourceType === 'archive' && s.archiveId === targetId)) {
      notifyError('Arsip semester ini sudah dimuat.');
      return;
    }

    setLoadingArchiveId(targetId);
    try {
      const res = await onLoadSemesterArchive(targetId);
      const snapshot = validateBackupShape(res.snapshot);
      const record = buildSourceRecord({
        uid: `archive-${targetId}`,
        sourceType: 'archive',
        archiveId: targetId,
        fileName: `Arsip Server #${targetId}`,
        label: res.label || `${res.academicYear} · ${res.semester}`,
        snapshot,
      });
      setSources((prev) => sortSourcesChronologically([...prev, record]));
      setSelectedArchiveId('');
      notifySuccess(`Arsip "${record.label}" berhasil ditambahkan.`);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Gagal memuat arsip semester.');
    } finally {
      setLoadingArchiveId(null);
    }
  };

  const handleAddCurrentWorkspace = () => {
    if (hasCurrentSource) return;
    const filteredStudents = currentMember.isAdmin
      ? students
      : students.filter((s) => s.classId && currentMember.homeroomClassIds.includes(s.classId));
    const allowedIds = new Set(filteredStudents.map((s) => s.id));
    const filteredGrades = grades.filter((g) => allowedIds.has(g.studentId));
    const filteredClasses = currentMember.isAdmin
      ? classes
      : classes.filter((c) => currentMember.homeroomClassIds.includes(c.id));

    const snapshot: BackupFileShape = {
      version: 1,
      exportedAt: new Date().toISOString(),
      scope: currentMember.isAdmin ? 'school' : 'homeroom',
      data: {
        schoolSettings,
        classes: filteredClasses,
        students: filteredStudents,
        subjects,
        grades: filteredGrades,
        extracurriculars: [],
      },
    };

    const record = buildSourceRecord({
      uid: 'current-workspace',
      sourceType: 'current',
      fileName: 'Semester Aktif Saat Ini',
      label: `${schoolSettings.academicYear} · ${schoolSettings.semester} (Aktif)`,
      snapshot,
    });
    setSources((prev) => sortSourcesChronologically([...prev, record]));
    notifySuccess('Data semester aktif saat ini berhasil ditambahkan ke daftar gabungan.');
  };

  const handleMoveSource = (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= sources.length) return;
    setSources((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const handleRemoveSource = (uid: string) => {
    setSources((prev) => prev.filter((s) => s.uid !== uid));
  };

  const handleClearAllSources = () => {
    setSources([]);
    setSelectedClassFilter('ALL');
    setInspectedStudentKey(null);
  };

  const mergedData = useMemo(() => {
    if (sources.length === 0) {
      return {
        subjects: [] as CanonicalSubject[],
        rows: [] as MergedStudentRow[],
        availableClasses: [] as string[],
      };
    }

    const subjectBuckets = new Map<
      string,
      CanonicalSubject & { codes: Set<string>; names: Set<string> }
    >();
    const perSourceSubjectMap = new Map<string, Map<number, string>>();

    sources.forEach((src) => {
      const idToCanonical = new Map<number, string>();
      src.snapshot.data.subjects.forEach((subj) => {
        const normCode = normalizeCode(subj.code);
        const normName = normalizeText(subj.name);

        let matchedKey: string | null = null;
        for (const [key, bucket] of subjectBuckets.entries()) {
          if (normCode && bucket.codes.has(normCode)) {
            matchedKey = key;
            break;
          }
          if (normName && bucket.names.has(normName)) {
            matchedKey = key;
            break;
          }
        }

        if (!matchedKey) {
          matchedKey = normCode ? `code:${normCode}` : `name:${normName || subj.id}`;
          subjectBuckets.set(matchedKey, {
            key: matchedKey,
            code: subj.code?.trim() || '-',
            name: subj.name?.trim() || '-',
            category: normalizeSubjectCategory(subj.category),
            sortOrder: subj.sortOrder ?? 999,
            kktp: subj.kktp ?? 75,
            codes: new Set(normCode ? [normCode] : []),
            names: new Set(normName ? [normName] : []),
          });
        } else {
          const existing = subjectBuckets.get(matchedKey)!;
          if (normCode) existing.codes.add(normCode);
          if (normName) existing.names.add(normName);
          if (subj.name?.trim()) existing.name = subj.name.trim();
          if (subj.code?.trim()) existing.code = subj.code.trim();
          existing.category = normalizeSubjectCategory(subj.category || existing.category);
          existing.sortOrder = Math.min(existing.sortOrder, subj.sortOrder ?? 999);
        }

        idToCanonical.set(subj.id, matchedKey);
      });
      perSourceSubjectMap.set(src.uid, idToCanonical);
    });

    const orderedCategories = sortSubjectCategories(
      Array.from(new Set(Array.from(subjectBuckets.values()).map((s) => s.category)))
    );
    const categoryIndex = new Map<string, number>();
    orderedCategories.forEach((cat, idx) => categoryIndex.set(cat, idx));

    const canonicalSubjects: CanonicalSubject[] = Array.from(subjectBuckets.values())
      .map(({ codes: _c, names: _n, ...rest }) => rest)
      .sort((a, b) => {
        const ca = categoryIndex.get(a.category) ?? 99;
        const cb = categoryIndex.get(b.category) ?? 99;
        if (ca !== cb) return ca - cb;
        if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
        return a.name.localeCompare(b.name, 'id');
      });

    interface StudentBucket {
      key: string;
      nisnSet: Set<string>;
      nisSet: Set<string>;
      nameSet: Set<string>;
      nis: string;
      nisn: string;
      fullName: string;
      latestClassName: string;
      classHistory: string[];
      presentSourceUids: Set<string>;
      scoresBySubjectSource: Map<string, Map<string, number>>;
    }

    const studentBuckets: StudentBucket[] = [];
    const latestSourceUid = sources[sources.length - 1]?.uid;

    sources.forEach((src) => {
      const subjIdMap = perSourceSubjectMap.get(src.uid) ?? new Map<number, string>();
      const sourceStudentKeyById = new Map<number, StudentBucket>();

      src.snapshot.data.students.forEach((st) => {
        const normNisn = normalizeIdNum(st.nisn);
        const normNis = normalizeIdNum(st.nis);
        const normName = normalizeText(st.fullName);

        let matched: StudentBucket | undefined;

        if (normNisn) {
          matched = studentBuckets.find((b) => b.nisnSet.has(normNisn));
        }
        if (!matched && normNis) {
          matched = studentBuckets.find((b) => {
            if (!b.nisSet.has(normNis)) return false;
            if (normNisn && b.nisnSet.size > 0 && !b.nisnSet.has(normNisn)) return false;
            return true;
          });
        }
        if (!matched && normName) {
          matched = studentBuckets.find((b) => {
            if (!b.nameSet.has(normName)) return false;
            if (normNisn && b.nisnSet.size > 0 && !b.nisnSet.has(normNisn)) return false;
            if (normNis && b.nisSet.size > 0 && !b.nisSet.has(normNis)) return false;
            return true;
          });
        }

        if (!matched) {
          matched = {
            key: normNisn
              ? `nisn:${normNisn}`
              : normNis
              ? `nis:${normNis}`
              : `name:${normName || st.id}`,
            nisnSet: new Set(normNisn ? [normNisn] : []),
            nisSet: new Set(normNis ? [normNis] : []),
            nameSet: new Set(normName ? [normName] : []),
            nis: st.nis?.trim() || '-',
            nisn: st.nisn?.trim() || '-',
            fullName: st.fullName?.trim() || '-',
            latestClassName: st.className?.trim() || '-',
            classHistory: [],
            presentSourceUids: new Set(),
            scoresBySubjectSource: new Map(),
          };
          studentBuckets.push(matched);
        } else {
          if (normNisn) matched.nisnSet.add(normNisn);
          if (normNis) matched.nisSet.add(normNis);
          if (normName) matched.nameSet.add(normName);
          if (st.nis?.trim()) matched.nis = st.nis.trim();
          if (st.nisn?.trim()) matched.nisn = st.nisn.trim();
          if (st.fullName?.trim()) matched.fullName = st.fullName.trim();
          if (st.className?.trim()) matched.latestClassName = st.className.trim();
        }

        const clsTrim = st.className?.trim();
        if (clsTrim && !matched.classHistory.includes(clsTrim)) {
          matched.classHistory.push(clsTrim);
        }
        matched.presentSourceUids.add(src.uid);
        sourceStudentKeyById.set(st.id, matched);
      });

      src.snapshot.data.grades.forEach((g) => {
        const numericScore = Number(g.finalScore);
        if (!Number.isFinite(numericScore) || numericScore <= 0) return;
        const bucket = sourceStudentKeyById.get(g.studentId);
        const subjKey = subjIdMap.get(g.subjectId);
        if (!bucket || !subjKey) return;

        let perSource = bucket.scoresBySubjectSource.get(subjKey);
        if (!perSource) {
          perSource = new Map<string, number>();
          bucket.scoresBySubjectSource.set(subjKey, perSource);
        }
        perSource.set(src.uid, numericScore);
      });
    });

    const rawRows: Omit<MergedStudentRow, 'rank'>[] = studentBuckets.map((bucket) => {
      const scoresBySubject: MergedStudentRow['scoresBySubject'] = {};
      let sumSubjects = 0;
      let filledSubjectsCount = 0;

      canonicalSubjects.forEach((subj) => {
        const perSourceMap = bucket.scoresBySubjectSource.get(subj.key);
        const perSemester: Record<string, number | null> = {};
        let subjSum = 0;
        let subjCount = 0;

        sources.forEach((src) => {
          const val = perSourceMap?.get(src.uid) ?? null;
          perSemester[src.uid] = val;
          if (val !== null) {
            subjSum += val;
            subjCount += 1;
          }
        });

        const avg = subjCount > 0 ? roundForCalculation(subjSum / subjCount, precision) : null;
        if (avg !== null) {
          sumSubjects += avg;
          filledSubjectsCount += 1;
        }
        scoresBySubject[subj.key] = {
          avg,
          count: subjCount,
          perSemester,
        };
      });

      const ijazahAvg = filledSubjectsCount > 0 ? sumSubjects / filledSubjectsCount : 0;

      return {
        key: bucket.key,
        nis: bucket.nis,
        nisn: bucket.nisn,
        fullName: bucket.fullName,
        latestClassName: bucket.latestClassName,
        classHistory: bucket.classHistory,
        presentInLatestSemester: latestSourceUid
          ? bucket.presentSourceUids.has(latestSourceUid)
          : true,
        semestersPresentCount: bucket.presentSourceUids.size,
        scoresBySubject,
        filledSubjectsCount,
        totalScore: sumSubjects,
        ijazahAvg,
      };
    });

    const sortedByAvg = [...rawRows].sort(
      (a, b) => b.ijazahAvg - a.ijazahAvg || b.totalScore - a.totalScore
    );
    const rankMap = new Map<string, number>();
    sortedByAvg.forEach((r, idx) => rankMap.set(r.key, idx + 1));

    const rows: MergedStudentRow[] = rawRows.map((r) => ({
      ...r,
      rank: rankMap.get(r.key) ?? 1,
    }));

    const availableClasses = Array.from(
      new Set(rows.map((r) => r.latestClassName).filter((c) => c && c !== '-'))
    ).sort((a, b) => a.localeCompare(b, 'id'));

    return {
      subjects: canonicalSubjects,
      rows,
      availableClasses,
    };
  }, [sources, precision]);

  const activeDetailSubject = useMemo(() => {
    if (mergedData.subjects.length === 0) return null;
    return (
      mergedData.subjects.find((s) => s.key === selectedDetailSubjectKey) ?? mergedData.subjects[0]
    );
  }, [mergedData.subjects, selectedDetailSubjectKey]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = mergedData.rows.filter((row) => {
      if (onlyLatestStudents && !row.presentInLatestSemester) return false;
      if (selectedClassFilter !== 'ALL' && row.latestClassName !== selectedClassFilter) return false;
      if (!q) return true;
      return (
        row.fullName.toLowerCase().includes(q) ||
        row.nisn.toLowerCase().includes(q) ||
        row.nis.toLowerCase().includes(q) ||
        row.latestClassName.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) =>
      sortBy === 'rank'
        ? a.rank - b.rank
        : a.fullName.localeCompare(b.fullName, 'id')
    );
  }, [mergedData.rows, onlyLatestStudents, selectedClassFilter, search, sortBy]);

  const inspectedStudent = useMemo(
    () => mergedData.rows.find((r) => r.key === inspectedStudentKey) ?? null,
    [mergedData.rows, inspectedStudentKey]
  );

  const handleExportSummaryCsv = () => {
    if (filteredRows.length === 0 || mergedData.subjects.length === 0) return;
    const headers = [
      'Peringkat',
      'Kelas Terakhir',
      'Riwayat Kelas',
      'NIS',
      'NISN',
      'Nama Peserta Didik',
      'Jml Semester Terisi',
      ...mergedData.subjects.map((s) => `${s.code} (${s.name})`),
      'Jumlah Mapel',
      'Jumlah Nilai',
      'Nilai Ijazah (Rata-Rata)',
    ];

    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...filteredRows.map((row) =>
        [
          row.rank,
          row.latestClassName,
          row.classHistory.join(' -> '),
          row.nis,
          row.nisn,
          row.fullName,
          row.semestersPresentCount,
          ...mergedData.subjects.map((s) => {
            const val = row.scoresBySubject[s.key]?.avg ?? null;
            return val === null ? '' : formatScore(val, precision);
          }),
          row.filledSubjectsCount,
          formatScore(row.totalScore, precision),
          formatScore(row.ijazahAvg, precision),
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    const blob = new Blob(['\uFEFF' + lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const classSuffix =
      selectedClassFilter !== 'ALL' ? `_${selectedClassFilter.replace(/\s+/g, '_')}` : '';
    const fileName = `Leger_Nilai_Ijazah_Gabungan${classSuffix}.csv`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    notifySuccess(`File "${fileName}" berhasil diunduh.`);
  };

  const handleExportFullDetailCsv = () => {
    if (filteredRows.length === 0 || mergedData.subjects.length === 0 || sources.length === 0) return;

    const headers = [
      'NIS',
      'NISN',
      'Nama Peserta Didik',
      'Kelas Terakhir',
      'Kode Mapel',
      'Mata Pelajaran',
      'Kelompok',
      ...sources.map((src, idx) => `Smt ${idx + 1} (${src.academicYear} ${src.semester})`),
      'Jml Semester Terisi',
      'Rata-Rata Nilai Ijazah',
    ];

    const lines: string[] = [headers.map(escapeCsvCell).join(',')];
    filteredRows.forEach((row) => {
      mergedData.subjects.forEach((subj) => {
        const entry = row.scoresBySubject[subj.key];
        if (!entry || entry.count === 0) return;
        lines.push(
          [
            row.nis,
            row.nisn,
            row.fullName,
            row.latestClassName,
            subj.code,
            subj.name,
            subj.category,
            ...sources.map((src) => {
              const v = entry.perSemester[src.uid];
              return v === undefined || v === null ? '' : formatScore(v, precision);
            }),
            entry.count,
            formatScore(entry.avg, precision),
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      });
    });

    const blob = new Blob(['\uFEFF' + lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const fileName = `Rincian_Nilai_Ijazah_Per_Semester.csv`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    notifySuccess(`File "${fileName}" berhasil diunduh.`);
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Nilai Ijazah (Leger Gabungan Kelas X, XI & XII)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Gabungkan beberapa file backup semester (.json) untuk menghitung rata-rata nilai gabungan setiap mata pelajaran sebagai Leger Nilai Ijazah.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={filteredRows.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 disabled:opacity-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Tabel
          </button>
          <button
            type="button"
            onClick={handleExportFullDetailCsv}
            disabled={filteredRows.length === 0 || sources.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 disabled:opacity-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor Rincian Semester (.csv)
          </button>
          <button
            type="button"
            onClick={handleExportSummaryCsv}
            disabled={filteredRows.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh Leger Ijazah (.csv)
          </button>
        </div>
      </div>

      {/* Panduan & Input Sumber Backup Semester */}
      <section className="no-print bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-950">
              1. Masukkan Data Semester (Kelas X, XI, dan XII)
            </h2>
            <p className="text-xs text-slate-600 max-w-2xl">
              Upload file backup <span className="font-mono font-semibold">.json</span> dari setiap semester yang sudah diunduh (misal Semester 1–6). Pencocokan murid otomatis menggunakan <span className="font-semibold">NISN / NIS / Nama</span> dan mapel menggunakan <span className="font-semibold">Kode / Nama Mapel</span> sehingga murid yang naik kelas tetap tergabung rapi.
            </p>
          </div>
          {sources.length > 0 && (
            <button
              type="button"
              onClick={handleClearAllSources}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200 rounded-lg transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Kosongkan Semua
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {/* Upload multiple JSON files */}
          <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-blue-950">
                <Upload className="w-4 h-4 text-blue-800" />
                Upload File Backup (.json)
              </div>
              <p className="text-xs text-blue-900/80 mt-1">
                Bisa pilih beberapa file sekaligus (misal 6 file JSON dari Semester 1 sampai 6).
              </p>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".json,application/json"
                onChange={handleUploadJsonFiles}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors"
              >
                <FileJson className="w-4 h-4" />
                Pilih File JSON Semester
              </button>
            </div>
          </div>

          {/* Import from Server Semester Archives */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Archive className="w-4 h-4 text-slate-700" />
                Ambil dari Arsip Server
              </div>
              <p className="text-xs text-slate-600 mt-1">
                {semesterBackups.length > 0
                  ? `Tersedia ${semesterBackups.length} arsip semester tersimpan di server.`
                  : 'Belum ada arsip semester tersimpan di server.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={selectedArchiveId}
                onChange={(e) => setSelectedArchiveId(e.target.value)}
                disabled={semesterBackups.length === 0 || loadingArchiveId !== null}
                className="flex-1 min-w-0 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800 disabled:bg-slate-100"
              >
                <option value="">-- Pilih Arsip Semester --</option>
                {semesterBackups.map((b) => {
                  const alreadyLoaded = sources.some(
                    (s) => s.sourceType === 'archive' && s.archiveId === b.id
                  );
                  return (
                    <option key={b.id} value={b.id} disabled={alreadyLoaded}>
                      {b.academicYear} ({b.semester}){b.label ? ` — ${b.label}` : ''}
                      {alreadyLoaded ? ' [Sudah Dimuat]' : ''}
                    </option>
                  );
                })}
              </select>
              <button
                type="button"
                disabled={!selectedArchiveId || loadingArchiveId !== null}
                onClick={() => handleAddServerArchive()}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 disabled:opacity-50 rounded-lg shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                {loadingArchiveId ? 'Memuat...' : 'Muat'}
              </button>
            </div>
          </div>

          {/* Add Active Workspace Semester */}
          <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-xl flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                Semester Aktif Saat Ini
              </div>
              <p className="text-xs text-emerald-900/80 mt-1">
                {schoolSettings.academicYear} · Semester {schoolSettings.semester} ({students.length} murid)
              </p>
            </div>
            <button
              type="button"
              disabled={hasCurrentSource || students.length === 0}
              onClick={handleAddCurrentWorkspace}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-emerald-950 bg-white hover:bg-emerald-100 disabled:opacity-60 border border-emerald-300 rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              {hasCurrentSource ? 'Semester Aktif Sudah Dimuat' : 'Sertakan Semester Aktif'}
            </button>
          </div>
        </div>

        {/* Loaded Semesters List */}
        {sources.length > 0 && (
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Semester yang Digabungkan ({sources.length} Sumber Data)
              </h3>
              <span className="text-[11px] text-slate-500">
                Urutan paling kanan dianggap kelas/semester terbaru murid
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {sources.map((src, idx) => (
                <div
                  key={src.uid}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-start justify-between gap-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-100 text-blue-900 rounded">
                        Smt {idx + 1}
                      </span>
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {src.academicYear} · {src.semester}
                      </span>
                      {src.classLevelsHint && (
                        <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-slate-200 text-slate-700 rounded">
                          {src.classLevelsHint}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 truncate" title={src.fileName}>
                      {src.fileName}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {src.studentsCount} murid · {src.subjectsCount} mapel · {src.validGradesCount} nilai
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveSource(idx, -1)}
                      title="Geser lebih awal"
                      className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 rounded hover:bg-slate-200"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sources.length - 1}
                      onClick={() => handleMoveSource(idx, 1)}
                      title="Geser lebih baru"
                      className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 rounded hover:bg-slate-200"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveSource(src.uid)}
                      title="Hapus semester ini"
                      className="p-1 text-red-600 hover:bg-red-50 rounded"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Print Header */}
      {sources.length > 0 && (
        <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4">
          <h2 className="text-lg font-bold text-slate-950 uppercase">
            Leger Nilai Ijazah Gabungan — {schoolSettings.schoolName}
          </h2>
          <p className="text-xs text-slate-700 mt-1">
            Sumber Gabungan: {sources.map((s, i) => `Smt ${i + 1} (${s.academicYear} ${s.semester})`).join(' · ')}
          </p>
        </div>
      )}

      {/* Results Controls & Table */}
      {sources.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center space-y-3">
          <FileJson className="w-10 h-10 text-slate-400 mx-auto" />
          <div className="max-w-lg mx-auto space-y-1">
            <h3 className="text-base font-bold text-slate-900">
              Belum Ada File Backup Semester yang Dimuat
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Silakan klik <strong>Pilih File JSON Semester</strong> di atas untuk memasukkan file backup dari Kelas X, XI, dan XII (atau sertakan Semester Aktif / Arsip Server). Setelah dimuat, tabel Leger Nilai Gabungan akan langsung terbentuk otomatis.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama, NIS, atau NISN..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                />
              </div>

              <select
                value={selectedClassFilter}
                onChange={(e) => setSelectedClassFilter(e.target.value)}
                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
              >
                <option value="ALL">Semua Kelas ({mergedData.rows.length} murid)</option>
                {mergedData.availableClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    Kelas {cls}
                  </option>
                ))}
              </select>

              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyLatestStudents}
                  onChange={(e) => setOnlyLatestStudents(e.target.checked)}
                  className="rounded border-slate-300 text-blue-800 focus:ring-blue-800"
                />
                Hanya murid di semester terbaru
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Precision Selector */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-[11px]">
                <span className="px-2 font-semibold text-slate-500">Format:</span>
                {(
                  [
                    { id: '2', label: '2 Desimal' },
                    { id: '1', label: '1 Desimal' },
                    { id: 'round', label: 'Bulat' },
                  ] as Array<{ id: ScorePrecision; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPrecision(opt.id)}
                    className={`px-2.5 py-1 font-semibold rounded-md transition-colors ${
                      precision === opt.id
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Sort Selector */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-[11px]">
                <button
                  type="button"
                  onClick={() => setSortBy('rank')}
                  className={`px-2.5 py-1 font-semibold rounded-md transition-colors ${
                    sortBy === 'rank' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Peringkat
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy('name')}
                  className={`px-2.5 py-1 font-semibold rounded-md transition-colors ${
                    sortBy === 'name' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Nama A–Z
                </button>
              </div>

              {/* View Mode */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-[11px]">
                <button
                  type="button"
                  onClick={() => setViewMode('summary')}
                  className={`px-2.5 py-1 font-semibold rounded-md transition-colors ${
                    viewMode === 'summary' ? 'bg-white text-blue-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Leger Gabungan
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('detail')}
                  className={`px-2.5 py-1 font-semibold rounded-md transition-colors ${
                    viewMode === 'detail' ? 'bg-white text-blue-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Rincian Per Semester
                </button>
              </div>
            </div>
          </div>

          {viewMode === 'summary' ? (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  Menampilkan <strong>{filteredRows.length}</strong> murid ·{' '}
                  <strong>{mergedData.subjects.length}</strong> mata pelajaran gabungan
                </span>
                <span className="text-[11px] text-slate-500">
                  Klik nama murid untuk melihat rincian nilai per semester (Smt 1–{sources.length})
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                      <th className="px-3 py-3 text-center w-12">Rank</th>
                      <th className="px-4 py-3 min-w-[200px] sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                        Nama Peserta Didik
                      </th>
                      <th className="px-3 py-3 whitespace-nowrap">Kelas Terakhir</th>
                      <th className="px-2.5 py-3 text-center whitespace-nowrap" title="Jumlah semester ditemukan untuk murid ini">
                        Smt
                      </th>
                      {mergedData.subjects.map((subj) => (
                        <th
                          key={subj.key}
                          title={`${subj.name} (${subj.category})`}
                          className="px-2.5 py-3 text-center font-mono whitespace-nowrap"
                        >
                          {subj.code}
                        </th>
                      ))}
                      <th className="px-3 py-3 text-right bg-slate-100/70 font-semibold whitespace-nowrap">
                        Jumlah
                      </th>
                      <th className="px-3 py-3 text-right bg-blue-50 text-blue-950 font-bold whitespace-nowrap">
                        Nilai Ijazah
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={mergedData.subjects.length + 6}
                          className="px-4 py-10 text-center text-sm text-slate-500"
                        >
                          Tidak ada data murid yang sesuai filter.
                        </td>
                      </tr>
                    ) : (
                      filteredRows.map((row) => (
                        <tr key={row.key} className="hover:bg-slate-50/80">
                          <td className="px-3 py-2.5 text-center font-mono font-bold tabular-nums text-slate-900">
                            #{row.rank}
                          </td>
                          <td className="px-4 py-2.5 sticky left-0 bg-white z-10 border-r border-slate-200">
                            <button
                              type="button"
                              onClick={() => setInspectedStudentKey(row.key)}
                              className="font-semibold text-slate-900 hover:text-blue-800 hover:underline text-left inline-flex items-center gap-1.5"
                            >
                              <span>{row.fullName}</span>
                              <Eye className="w-3 h-3 text-slate-400 no-print shrink-0" />
                            </button>
                            <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                              NISN: {row.nisn} · NIS: {row.nis}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span className="font-semibold text-slate-800">{row.latestClassName}</span>
                            {row.classHistory.length > 1 && (
                              <div className="text-[10px] text-slate-500">
                                {row.classHistory.join(' → ')}
                              </div>
                            )}
                          </td>
                          <td className="px-2.5 py-2.5 text-center font-mono tabular-nums text-slate-600">
                            {row.semestersPresentCount}/{sources.length}
                          </td>
                          {mergedData.subjects.map((subj) => {
                            const cell = row.scoresBySubject[subj.key];
                            const val = cell?.avg ?? null;
                            const belowKktp = val !== null && val < subj.kktp;
                            return (
                              <td
                                key={subj.key}
                                title={
                                  val !== null
                                    ? `${subj.name}: rata-rata dari ${cell.count} semester`
                                    : `${subj.name}: belum ada nilai`
                                }
                                className={`px-2.5 py-2.5 text-center font-mono tabular-nums ${
                                  val === null
                                    ? 'text-slate-300'
                                    : belowKktp
                                    ? 'text-red-700 font-semibold bg-red-50/40'
                                    : 'text-slate-800'
                                }`}
                              >
                                {formatScore(val, precision)}
                              </td>
                            );
                          })}
                          <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums bg-slate-50/70 text-slate-900">
                            {formatScore(row.totalScore, precision)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums bg-blue-50/60 text-blue-900">
                            {formatScore(row.ijazahAvg, precision)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden space-y-0">
              <div className="no-print px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700">Pilih Mata Pelajaran:</span>
                  <select
                    value={activeDetailSubject?.key ?? ''}
                    onChange={(e) => setSelectedDetailSubjectKey(e.target.value)}
                    className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
                  >
                    {mergedData.subjects.map((subj) => (
                      <option key={subj.key} value={subj.key}>
                        {subj.code} — {subj.name}
                      </option>
                    ))}
                  </select>
                </div>
                <span className="text-xs text-slate-500">
                  Menampilkan nilai tiap semester untuk mapel{' '}
                  <strong>{activeDetailSubject?.name}</strong>
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                      <th className="px-4 py-3 min-w-[200px] sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                        Nama Peserta Didik
                      </th>
                      <th className="px-3 py-3 whitespace-nowrap">Kelas Terakhir</th>
                      {sources.map((src, idx) => (
                        <th key={src.uid} className="px-3 py-3 text-center whitespace-nowrap">
                          <div>Smt {idx + 1}</div>
                          <div className="text-[10px] font-normal text-slate-500">
                            {src.academicYear} ({src.semester})
                          </div>
                        </th>
                      ))}
                      <th className="px-3 py-3 text-right bg-blue-50 text-blue-950 font-bold whitespace-nowrap">
                        Rata² Gabungan
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRows.length === 0 || !activeDetailSubject ? (
                      <tr>
                        <td
                          colSpan={sources.length + 3}
                          className="px-4 py-10 text-center text-sm text-slate-500"
                        >
                          Tidak ada data untuk ditampilkan.
                        </td>
                      </tr>
                    ) : (
                      filteredRows.map((row) => {
                        const cell = row.scoresBySubject[activeDetailSubject.key];
                        return (
                          <tr key={row.key} className="hover:bg-slate-50/80">
                            <td className="px-4 py-2.5 sticky left-0 bg-white z-10 border-r border-slate-200">
                              <div className="font-semibold text-slate-900">{row.fullName}</div>
                              <div className="text-[11px] font-mono text-slate-500">
                                {row.nisn}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap text-slate-700">
                              {row.latestClassName}
                            </td>
                            {sources.map((src) => {
                              const val = cell?.perSemester[src.uid] ?? null;
                              return (
                                <td
                                  key={src.uid}
                                  className={`px-3 py-2.5 text-center font-mono tabular-nums ${
                                    val === null ? 'text-slate-300' : 'text-slate-800'
                                  }`}
                                >
                                  {val === null ? '-' : formatScore(val, precision)}
                                </td>
                              );
                            })}
                            <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums bg-blue-50/60 text-blue-900">
                              {formatScore(cell?.avg ?? null, precision)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal Rincian Nilai Ijazah Per Murid */}
      {inspectedStudent && (
        <div className="no-print fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-950">{inspectedStudent.fullName}</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  NISN: <span className="font-mono">{inspectedStudent.nisn}</span> · NIS:{' '}
                  <span className="font-mono">{inspectedStudent.nis}</span> · Riwayat Kelas:{' '}
                  <strong>{inspectedStudent.classHistory.join(' → ') || inspectedStudent.latestClassName}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedStudentKey(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-5">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                    <th className="px-3 py-2.5">Mapel</th>
                    {sources.map((src, idx) => (
                      <th key={src.uid} className="px-2.5 py-2.5 text-center whitespace-nowrap">
                        <div>Smt {idx + 1}</div>
                        <div className="text-[10px] font-normal text-slate-500">
                          {src.academicYear}
                        </div>
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-right bg-blue-50 text-blue-950 font-bold">
                      Nilai Ijazah
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mergedData.subjects.map((subj) => {
                    const entry = inspectedStudent.scoresBySubject[subj.key];
                    return (
                      <tr key={subj.key} className="hover:bg-slate-50">
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900">{subj.name}</div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {subj.code} · {subj.category}
                          </div>
                        </td>
                        {sources.map((src) => {
                          const val = entry?.perSemester[src.uid] ?? null;
                          return (
                            <td
                              key={src.uid}
                              className={`px-2.5 py-2 text-center font-mono tabular-nums ${
                                val === null ? 'text-slate-300' : 'text-slate-800'
                              }`}
                            >
                              {val === null ? '-' : formatScore(val, precision)}
                            </td>
                          );
                        })}
                        <td className="px-3 py-2 text-right font-mono font-bold tabular-nums bg-blue-50/50 text-blue-900">
                          {formatScore(entry?.avg ?? null, precision)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 font-bold text-slate-950 border-t border-slate-300">
                    <td colSpan={sources.length + 1} className="px-3 py-2.5 text-right">
                      Rata-Rata Nilai Ijazah Keseluruhan ({inspectedStudent.filledSubjectsCount} Mapel):
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-blue-950 bg-blue-100/70">
                      {formatScore(inspectedStudent.ijazahAvg, precision)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
