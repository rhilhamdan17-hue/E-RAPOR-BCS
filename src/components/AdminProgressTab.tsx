import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Search,
  UserCheck,
} from 'lucide-react';
import {
  Extracurricular,
  ExtracurricularActivity,
  Grade,
  LearningCompetency,
  LearningObjective,
  SchoolClass,
  SchoolMember,
  SchoolSettings,
  Student,
  Subject,
  TeachingAssignment,
} from '../types/rapor';

interface AdminProgressTabProps {
  schoolSettings: SchoolSettings;
  members: SchoolMember[];
  classes: SchoolClass[];
  subjects: Subject[];
  teachingAssignments: TeachingAssignment[];
  students: Student[];
  learningCompetencies: LearningCompetency[];
  learningObjectives: LearningObjective[];
  grades: Grade[];
  extracurricularActivities: ExtracurricularActivity[];
  extracurriculars: Extracurricular[];
  onNavigateTab: (tab: string) => void;
}

type RoleFilter = 'all' | 'mapel' | 'wali' | 'eskul';
type StatusFilter = 'all' | 'done' | 'in_progress' | 'not_started';

interface MapelProgressRow {
  key: string;
  teacher: SchoolMember | null;
  subject: Subject;
  schoolClass: SchoolClass;
  cpCount: number;
  tpCount: number;
  totalStudents: number;
  filledGradesCount: number;
  pct: number;
  status: 'done' | 'in_progress' | 'not_started';
}

interface WaliProgressRow {
  schoolClass: SchoolClass;
  homeroomMember: SchoolMember | null;
  totalStudents: number;
  notesFilledCount: number;
  attendanceTrackedCount: number;
  gradeSlotsTotal: number;
  gradeSlotsFilled: number;
  publishedCount: number;
  overallPct: number;
  status: 'done' | 'in_progress' | 'not_started';
}

interface EskulProgressRow {
  activity: ExtracurricularActivity;
  coach: SchoolMember | null;
  entriesCount: number;
  completeCount: number;
  status: 'done' | 'in_progress' | 'not_started';
}

export const AdminProgressTab: React.FC<AdminProgressTabProps> = ({
  schoolSettings,
  members,
  classes,
  subjects,
  teachingAssignments,
  students,
  learningCompetencies,
  learningObjectives,
  grades,
  extracurricularActivities,
  extracurriculars,
  onNavigateTab,
}) => {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

  const memberById = useMemo(() => {
    const map = new Map<number, SchoolMember>();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }, [members]);

  const classById = useMemo(() => {
    const map = new Map<number, SchoolClass>();
    classes.forEach((c) => map.set(c.id, c));
    return map;
  }, [classes]);

  const subjectById = useMemo(() => {
    const map = new Map<number, Subject>();
    subjects.forEach((s) => map.set(s.id, s));
    return map;
  }, [subjects]);

  const studentsByClassId = useMemo(() => {
    const map = new Map<number, Student[]>();
    students.forEach((st) => {
      if (!st.classId) return;
      const list = map.get(st.classId) ?? [];
      list.push(st);
      map.set(st.classId, list);
    });
    return map;
  }, [students]);

  const filledGradeSet = useMemo(() => {
    const set = new Set<string>();
    grades.forEach((g) => {
      if (g.finalScore > 0 || (g.competencyAchieved && g.competencyAchieved.trim() !== '')) {
        set.add(`${g.studentId}-${g.subjectId}`);
      }
    });
    return set;
  }, [grades]);

  // 1. Progres Guru Mapel per penugasan (plus mapel-kelas yang belum ada penugasan)
  const mapelRows = useMemo<MapelProgressRow[]>(() => {
    const rows: MapelProgressRow[] = [];
    const seenPairs = new Set<string>();

    const cpCountBySub = new Map<number, number>();
    learningCompetencies.forEach((cp) => {
      cpCountBySub.set(cp.subjectId, (cpCountBySub.get(cp.subjectId) ?? 0) + 1);
    });
    const tpCountBySub = new Map<number, number>();
    learningObjectives.forEach((tp) => {
      tpCountBySub.set(tp.subjectId, (tpCountBySub.get(tp.subjectId) ?? 0) + 1);
    });

    const buildRow = (
      key: string,
      teacher: SchoolMember | null,
      subject: Subject,
      schoolClass: SchoolClass
    ): MapelProgressRow => {
      const classStudents = studentsByClassId.get(schoolClass.id) ?? [];
      const totalStudents = classStudents.length;
      const filledGradesCount = classStudents.filter((st) =>
        filledGradeSet.has(`${st.id}-${subject.id}`)
      ).length;
      const pct = totalStudents > 0 ? Math.round((filledGradesCount / totalStudents) * 100) : 0;
      const cpCount = cpCountBySub.get(subject.id) ?? 0;
      const tpCount = tpCountBySub.get(subject.id) ?? 0;

      let status: 'done' | 'in_progress' | 'not_started' = 'not_started';
      if (totalStudents > 0 && filledGradesCount === totalStudents) {
        status = 'done';
      } else if (filledGradesCount > 0 || cpCount > 0) {
        status = 'in_progress';
      }

      return {
        key,
        teacher,
        subject,
        schoolClass,
        cpCount,
        tpCount,
        totalStudents,
        filledGradesCount,
        pct,
        status,
      };
    };

    teachingAssignments.forEach((a) => {
      const sub = subjectById.get(a.subjectId);
      const cls = classById.get(a.classId);
      const teacher = a.memberId ? memberById.get(a.memberId) ?? null : null;
      if (!sub || !cls) return;
      const pairKey = `${sub.id}-${cls.id}`;
      seenPairs.add(pairKey);
      rows.push(buildRow(`${a.memberId ?? 0}-${pairKey}`, teacher, sub, cls));
    });

    // Flag subject × class combinations without any assigned teacher
    subjects.forEach((sub) => {
      classes.forEach((cls) => {
        const pairKey = `${sub.id}-${cls.id}`;
        if (!seenPairs.has(pairKey)) {
          rows.push(buildRow(`unassigned-${pairKey}`, null, sub, cls));
        }
      });
    });

    return rows.sort((a, b) => {
      const rank = { not_started: 0, in_progress: 1, done: 2 };
      if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
      const nameA = a.teacher?.name || 'zzz';
      const nameB = b.teacher?.name || 'zzz';
      if (nameA !== nameB) return nameA.localeCompare(nameB, 'id');
      if (a.subject.sortOrder !== b.subject.sortOrder) {
        return a.subject.sortOrder - b.subject.sortOrder;
      }
      return a.schoolClass.sortOrder - b.schoolClass.sortOrder;
    });
  }, [
    teachingAssignments,
    subjects,
    classes,
    subjectById,
    classById,
    memberById,
    studentsByClassId,
    filledGradeSet,
    learningCompetencies,
    learningObjectives,
  ]);

  // 2. Progres Wali Kelas per Rombel
  const waliRows = useMemo<WaliProgressRow[]>(() => {
    return classes.map((cls) => {
      const homeroomMember = cls.homeroomMemberId
        ? memberById.get(cls.homeroomMemberId) ?? null
        : null;
      const classStudents = studentsByClassId.get(cls.id) ?? [];
      const totalStudents = classStudents.length;

      const notesFilledCount = classStudents.filter(
        (st) => st.homeroomNote && st.homeroomNote.trim() !== ''
      ).length;
      const attendanceTrackedCount = classStudents.filter(
        (st) =>
          (st.homeroomNote && st.homeroomNote.trim() !== '') ||
          st.sickDays > 0 ||
          st.permitDays > 0 ||
          st.absentDays > 0
      ).length;
      const publishedCount = classStudents.filter((st) => st.isPublished).length;

      const gradeSlotsTotal = totalStudents * subjects.length;
      let gradeSlotsFilled = 0;
      classStudents.forEach((st) => {
        subjects.forEach((sub) => {
          if (filledGradeSet.has(`${st.id}-${sub.id}`)) {
            gradeSlotsFilled += 1;
          }
        });
      });

      const noteRatio = totalStudents > 0 ? notesFilledCount / totalStudents : 0;
      const gradeRatio = gradeSlotsTotal > 0 ? gradeSlotsFilled / gradeSlotsTotal : 0;
      const overallPct =
        totalStudents > 0 ? Math.round(((noteRatio + gradeRatio) / 2) * 100) : 0;

      let status: 'done' | 'in_progress' | 'not_started' = 'not_started';
      if (
        totalStudents > 0 &&
        notesFilledCount === totalStudents &&
        (gradeSlotsTotal === 0 || gradeSlotsFilled === gradeSlotsTotal)
      ) {
        status = 'done';
      } else if (notesFilledCount > 0 || gradeSlotsFilled > 0 || publishedCount > 0) {
        status = 'in_progress';
      }

      return {
        schoolClass: cls,
        homeroomMember,
        totalStudents,
        notesFilledCount,
        attendanceTrackedCount,
        gradeSlotsTotal,
        gradeSlotsFilled,
        publishedCount,
        overallPct,
        status,
      };
    });
  }, [classes, memberById, studentsByClassId, subjects, filledGradeSet]);

  // 3. Progres Pembina Ekstrakurikuler per Kegiatan Eskul
  const eskulRows = useMemo<EskulProgressRow[]>(() => {
    return extracurricularActivities.map((act) => {
      const coach = act.coachMemberId ? memberById.get(act.coachMemberId) ?? null : null;
      const matchingEntries = extracurriculars.filter(
        (e) =>
          e.activityId === act.id ||
          e.activityName.trim().toLowerCase() === act.name.trim().toLowerCase()
      );
      const completeCount = matchingEntries.filter(
        (e) => e.predicate.trim() !== '' && e.description.trim() !== ''
      ).length;

      let status: 'done' | 'in_progress' | 'not_started' = 'not_started';
      if (matchingEntries.length > 0 && completeCount === matchingEntries.length) {
        status = 'done';
      } else if (matchingEntries.length > 0) {
        status = 'in_progress';
      }

      return {
        activity: act,
        coach,
        entriesCount: matchingEntries.length,
        completeCount,
        status,
      };
    });
  }, [extracurricularActivities, memberById, extracurriculars]);

  // Global KPI stats
  const summaryStats = useMemo(() => {
    const mapelDone = mapelRows.filter((r) => r.status === 'done').length;
    const totalExpectedGrades = mapelRows.reduce((sum, r) => sum + r.totalStudents, 0);
    const totalFilledGrades = mapelRows.reduce((sum, r) => sum + r.filledGradesCount, 0);
    const mapelPct =
      totalExpectedGrades > 0 ? Math.round((totalFilledGrades / totalExpectedGrades) * 100) : 0;

    const waliDone = waliRows.filter((r) => r.status === 'done').length;
    const publishedStudents = students.filter((s) => s.isPublished).length;

    const eskulDone = eskulRows.filter((r) => r.status === 'done').length;
    const totalEskulEntries = eskulRows.reduce((sum, r) => sum + r.entriesCount, 0);

    const subjectsWithCpTp = subjects.filter(
      (sub) =>
        learningCompetencies.some((cp) => cp.subjectId === sub.id) &&
        learningObjectives.some((tp) => tp.subjectId === sub.id)
    ).length;

    return {
      mapelDone,
      mapelTotal: mapelRows.length,
      mapelPct,
      totalFilledGrades,
      totalExpectedGrades,
      waliDone,
      waliTotal: waliRows.length,
      publishedStudents,
      totalStudents: students.length,
      eskulDone,
      eskulTotal: eskulRows.length,
      totalEskulEntries,
      subjectsWithCpTp,
      subjectsTotal: subjects.length,
    };
  }, [mapelRows, waliRows, eskulRows, students, subjects, learningCompetencies, learningObjectives]);

  const query = search.trim().toLowerCase();

  const filteredMapelRows = useMemo(() => {
    return mapelRows.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (!query) return true;
      return (
        (row.teacher?.name ?? 'belum ditugaskan').toLowerCase().includes(query) ||
        (row.teacher?.email ?? '').toLowerCase().includes(query) ||
        row.subject.name.toLowerCase().includes(query) ||
        row.subject.code.toLowerCase().includes(query) ||
        row.schoolClass.name.toLowerCase().includes(query)
      );
    });
  }, [mapelRows, statusFilter, query]);

  const filteredWaliRows = useMemo(() => {
    return waliRows.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (!query) return true;
      return (
        (row.homeroomMember?.name ?? 'belum ditugaskan').toLowerCase().includes(query) ||
        (row.homeroomMember?.email ?? '').toLowerCase().includes(query) ||
        row.schoolClass.name.toLowerCase().includes(query) ||
        (row.schoolClass.major ?? '').toLowerCase().includes(query)
      );
    });
  }, [waliRows, statusFilter, query]);

  const filteredEskulRows = useMemo(() => {
    return eskulRows.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (!query) return true;
      return (
        (row.coach?.name ?? 'belum ditugaskan').toLowerCase().includes(query) ||
        (row.coach?.email ?? '').toLowerCase().includes(query) ||
        row.activity.name.toLowerCase().includes(query)
      );
    });
  }, [eskulRows, statusFilter, query]);

  const renderStatusLabel = (status: 'done' | 'in_progress' | 'not_started', doneText = 'Selesai') => {
    if (status === 'done') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          {doneText}
        </span>
      );
    }
    if (status === 'in_progress') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          Dalam Proses
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        Belum Mulai
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Monitoring Progres Pengisian Rapor
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Pantau keterisian nilai Guru Mapel, kelengkapan catatan &amp; publikasi Wali Kelas, serta penilaian Pembina Ekstrakurikuler pada Semester {schoolSettings.semester} · {schoolSettings.academicYear}.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('teachers')}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          Kelola Guru &amp; Penugasan
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Progres Guru Mapel</span>
            <FileSpreadsheet className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-2">
            {summaryStats.mapelPct}%
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {summaryStats.mapelDone}/{summaryStats.mapelTotal} kelas-mapel tuntas ·{' '}
            {summaryStats.totalFilledGrades}/{summaryStats.totalExpectedGrades} nilai
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Progres Wali Kelas</span>
            <UserCheck className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-2">
            {summaryStats.waliDone}/{summaryStats.waliTotal} Kelas
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {summaryStats.publishedStudents}/{summaryStats.totalStudents} rapor dipublikasikan
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Progres Pembina Eskul</span>
            <Award className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-2">
            {summaryStats.eskulDone}/{summaryStats.eskulTotal} Eskul
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {summaryStats.totalEskulEntries} penilaian peserta tercatat
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Kesiapan Elemen, CP &amp; TP</span>
            <BookOpen className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-2">
            {summaryStats.subjectsWithCpTp}/{summaryStats.subjectsTotal} Mapel
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {learningCompetencies.length} CP · {learningObjectives.length} TP tersedia
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'Semua Peran' },
                { id: 'mapel', label: `Guru Mapel (${mapelRows.length})` },
                { id: 'wali', label: `Wali Kelas (${waliRows.length})` },
                { id: 'eskul', label: `Pembina Eskul (${eskulRows.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  roleFilter === tab.id
                    ? 'bg-white text-slate-950 font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            aria-label="Filter status progres"
            className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
          >
            <option value="all">Semua Status</option>
            <option value="not_started">Belum Mulai</option>
            <option value="in_progress">Dalam Proses</option>
            <option value="done">Selesai 100%</option>
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari guru, kelas, mapel, eskul..."
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
          />
        </div>
      </div>

      {/* 1. Progres Guru Mapel */}
      {(roleFilter === 'all' || roleFilter === 'mapel') && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
            <div>
              <h2 className="text-sm font-bold text-slate-950">
                1. Progres Guru Mata Pelajaran (CP/TP &amp; Nilai Rapor)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Menampilkan progres per penugasan guru pada setiap mata pelajaran dan kelas rombel.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('cptp')}
                className="text-xs font-semibold text-blue-800 hover:underline whitespace-nowrap"
              >
                Cek Elemen, CP &amp; TP
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('grades')}
                className="text-xs font-semibold text-blue-800 hover:underline whitespace-nowrap"
              >
                Buka Input Nilai
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Guru Mapel</th>
                  <th className="px-4 py-3">Mata Pelajaran</th>
                  <th className="px-3 py-3">Kelas</th>
                  <th className="px-3 py-3 text-right">Elemen / CP / TP</th>
                  <th className="px-4 py-3">Progres Nilai Murid</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMapelRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                      Tidak ada data penugasan Guru Mapel yang cocok dengan filter ini.
                    </td>
                  </tr>
                ) : (
                  filteredMapelRows.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        {row.teacher ? (
                          <div>
                            <div className="font-semibold text-slate-950 text-xs sm:text-sm">
                              {row.teacher.name}
                            </div>
                            <div className="text-[11px] text-slate-500">{row.teacher.email}</div>
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-amber-700">
                            Belum ada guru ditugaskan
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 text-xs sm:text-sm">
                          {row.subject.name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {row.subject.code} · {row.subject.category}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold text-slate-800 whitespace-nowrap">
                        Kelas {row.schoolClass.name}
                      </td>
                      <td className="px-3 py-3 text-right text-xs font-mono tabular-nums">
                        {row.cpCount > 0 ? (
                          <span className="text-slate-800">
                            {row.cpCount} CP · {row.tpCount} TP
                          </span>
                        ) : (
                          <span className="text-red-700 font-sans font-medium">Belum diisi</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden shrink-0">
                            <div
                              className={`h-full transition-all ${
                                row.pct === 100
                                  ? 'bg-emerald-600'
                                  : row.pct > 0
                                  ? 'bg-blue-700'
                                  : 'bg-slate-300'
                              }`}
                              style={{ width: `${row.pct}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {row.filledGradesCount}/{row.totalStudents} ({row.pct}%)
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">{renderStatusLabel(row.status)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 2. Progres Wali Kelas */}
      {(roleFilter === 'all' || roleFilter === 'wali') && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
            <div>
              <h2 className="text-sm font-bold text-slate-950">
                2. Progres Wali Kelas (Catatan Wali, Nilai Kelas &amp; Publikasi)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Memantau kesiapan tiap rombel untuk pencetakan dan publikasi rapor.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('attendance')}
                className="text-xs font-semibold text-blue-800 hover:underline whitespace-nowrap"
              >
                Buka Absensi &amp; Catatan Wali
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('print')}
                className="text-xs font-semibold text-blue-800 hover:underline whitespace-nowrap"
              >
                Buka Cetak Rapor
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Kelas / Rombel</th>
                  <th className="px-4 py-3">Wali Kelas</th>
                  <th className="px-3 py-3 text-right">Murid</th>
                  <th className="px-3 py-3 text-right">Catatan Wali</th>
                  <th className="px-3 py-3 text-right">Nilai Terisi</th>
                  <th className="px-3 py-3 text-right">Publikasi Portal</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredWaliRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">
                      Tidak ada data Wali Kelas yang cocok dengan filter ini.
                    </td>
                  </tr>
                ) : (
                  filteredWaliRows.map((row) => (
                    <tr key={row.schoolClass.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-950 text-xs sm:text-sm">
                          Kelas {row.schoolClass.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {row.schoolClass.phase}
                          {row.schoolClass.major ? ` · ${row.schoolClass.major}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {row.homeroomMember ? (
                          <div>
                            <div className="font-medium text-slate-900 text-xs sm:text-sm">
                              {row.homeroomMember.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {row.homeroomMember.email}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-amber-700">
                            Belum ditugaskan
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-xs text-slate-800">
                        {row.totalStudents}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-xs text-slate-800">
                        {row.notesFilledCount}/{row.totalStudents}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-xs text-slate-800">
                        {row.gradeSlotsFilled}/{row.gradeSlotsTotal}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-xs text-slate-800">
                        {row.publishedCount}/{row.totalStudents}
                      </td>
                      <td className="px-4 py-3">
                        {renderStatusLabel(row.status, 'Siap Cetak')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 3. Progres Pembina Ekstrakurikuler */}
      {(roleFilter === 'all' || roleFilter === 'eskul') && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
            <div>
              <h2 className="text-sm font-bold text-slate-950">
                3. Progres Pembina Ekstrakurikuler
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Memantau jumlah peserta dan kelengkapan predikat serta deskripsi per kegiatan ekstrakurikuler.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('extracurriculars')}
              className="text-xs font-semibold text-blue-800 hover:underline whitespace-nowrap"
            >
              Buka Penilaian Ekstrakurikuler
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Nama Ekstrakurikuler</th>
                  <th className="px-4 py-3">Pembina Eskul</th>
                  <th className="px-3 py-3 text-right">Peserta Tercatat</th>
                  <th className="px-3 py-3 text-right">Nilai &amp; Deskripsi Lengkap</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEskulRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                      Tidak ada data kegiatan Ekstrakurikuler yang cocok dengan filter ini.
                    </td>
                  </tr>
                ) : (
                  filteredEskulRows.map((row) => (
                    <tr key={row.activity.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-950 text-xs sm:text-sm">
                          {row.activity.name}
                        </div>
                        {row.activity.description && (
                          <div className="text-[11px] text-slate-500 line-clamp-1">
                            {row.activity.description}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {row.coach ? (
                          <div>
                            <div className="font-medium text-slate-900 text-xs sm:text-sm">
                              {row.coach.name}
                            </div>
                            <div className="text-[11px] text-slate-500">{row.coach.email}</div>
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-amber-700">
                            Belum ada pembina
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-xs text-slate-800">
                        {row.entriesCount} murid
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-xs text-slate-800">
                        {row.completeCount}/{row.entriesCount}
                      </td>
                      <td className="px-4 py-3">
                        {renderStatusLabel(row.status, 'Sudah Diisi')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
