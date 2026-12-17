import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Compass,
  FileSpreadsheet,
  GraduationCap,
  ListChecks,
  Printer,
  TableProperties,
  Users,
} from 'lucide-react';
import {
  CurrentMember,
  Grade,
  SchoolClass,
  SchoolSettings,
  Student,
  Subject,
  formatIndonesianScore,
} from '../types/rapor';

import { PortalRoleMode } from './AuthPortal';

interface OverviewTabProps {
  activeRoleView: PortalRoleMode;
  currentMember: CurrentMember;
  schoolSettings: SchoolSettings;
  classes: SchoolClass[];
  students: Student[];
  subjects: Subject[];
  grades: Grade[];
  onNavigateTab: (tab: string) => void;
  onOpenStudentReport: (studentId: number) => void;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return 'Selamat Pagi,';
  if (hour < 15) return 'Selamat Siang,';
  if (hour < 18) return 'Selamat Sore,';
  return 'Selamat Malam,';
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Augustus'.replace('Augustus', 'Agustus'),
  'September',
  'Oktober',
  'November',
  'Desember',
];

const WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const HeroBooksIllustration: React.FC = () => (
  <svg
    viewBox="0 0 260 120"
    className="w-48 sm:w-60 h-auto shrink-0 select-none"
    aria-hidden="true"
  >
    {/* Subtle clouds */}
    <path
      d="M20 96 C20 84, 34 78, 46 84 C52 72, 72 72, 78 85 C88 83, 98 90, 96 98 Z"
      fill="#d7e6fa"
      opacity="0.7"
    />
    <path
      d="M170 94 C170 83, 182 78, 192 83 C199 72, 218 74, 222 86 C232 84, 242 91, 240 98 Z"
      fill="#d7e6fa"
      opacity="0.7"
    />

    {/* Potted plant on left */}
    <path d="M58 88 H82 L78 110 H62 Z" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.2" />
    <path d="M70 88 C68 70, 62 56, 54 44 C64 52, 69 68, 70 88 Z" fill="#22c55e" />
    <path d="M70 88 C72 68, 76 52, 82 40 C77 54, 73 70, 70 88 Z" fill="#16a34a" />
    <path d="M70 88 C62 76, 54 70, 44 65 C55 68, 63 76, 70 88 Z" fill="#4ade80" />

    {/* Bottom Book (Blue) */}
    <g transform="translate(106 82)">
      <rect x="0" y="0" width="112" height="24" rx="5" fill="#1967e7" />
      <rect x="6" y="4" width="102" height="16" rx="3" fill="#ffffff" />
      <rect x="0" y="0" width="14" height="24" rx="4" fill="#1452ba" />
      <line x1="22" y1="9" x2="96" y2="9" stroke="#cbd5e1" strokeWidth="1.5" />
      <line x1="22" y1="14" x2="88" y2="14" stroke="#e2e8f0" strokeWidth="1.5" />
    </g>

    {/* Middle Book (Amber/Gold) */}
    <g transform="translate(96 58)">
      <rect x="0" y="0" width="108" height="24" rx="5" fill="#f59e0b" />
      <rect x="10" y="4" width="92" height="16" rx="3" fill="#ffffff" />
      <rect x="94" y="0" width="14" height="24" rx="4" fill="#d97706" />
      <line x1="18" y1="9" x2="82" y2="9" stroke="#cbd5e1" strokeWidth="1.5" />
      <line x1="18" y1="14" x2="76" y2="14" stroke="#e2e8f0" strokeWidth="1.5" />
    </g>

    {/* Top Book (Royal Blue) */}
    <g transform="translate(114 34)">
      <rect x="0" y="0" width="98" height="24" rx="5" fill="#2563eb" />
      <rect x="6" y="4" width="88" height="16" rx="3" fill="#ffffff" />
      <rect x="0" y="0" width="13" height="24" rx="4" fill="#1d4ed8" />
      <line x1="20" y1="9" x2="84" y2="9" stroke="#cbd5e1" strokeWidth="1.5" />
      <line x1="20" y1="14" x2="74" y2="14" stroke="#e2e8f0" strokeWidth="1.5" />
    </g>

    {/* Subtle flying birds */}
    <path d="M226 42 Q230 38 234 42 Q238 38 242 42" fill="none" stroke="#64748b" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M235 53 Q238 50 241 53 Q244 50 247 53" fill="none" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

export const OverviewTab: React.FC<OverviewTabProps> = ({
  activeRoleView,
  currentMember,
  schoolSettings,
  classes,
  students,
  subjects,
  grades,
  onNavigateTab,
  onOpenStudentReport,
}) => {
  const [selectedClassId, setSelectedClassId] = useState<number | 'all'>('all');
  const today = useMemo(() => new Date(), []);
  const [calendarMonth, setCalendarMonth] = useState<number>(today.getMonth());
  const [calendarYear, setCalendarYear] = useState<number>(today.getFullYear());

  const scopedStudents = useMemo(() => {
    if (selectedClassId === 'all') return students;
    return students.filter((s) => s.classId === selectedClassId);
  }, [students, selectedClassId]);

  const scopedStudentIds = useMemo(
    () => new Set(scopedStudents.map((s) => s.id)),
    [scopedStudents]
  );

  const scopedGrades = useMemo(
    () => grades.filter((g) => scopedStudentIds.has(g.studentId)),
    [grades, scopedStudentIds]
  );

  const totalSlots = scopedStudents.length * subjects.length;
  const filledGrades = scopedGrades.filter((g) => g.finalScore > 0);
  const completionPct =
    totalSlots > 0 ? Math.round((filledGrades.length / totalSlots) * 100) : 0;

  const classAverage =
    filledGrades.length > 0
      ? formatIndonesianScore(
          filledGrades.reduce((sum, g) => sum + g.finalScore, 0) / filledGrades.length
        )
      : '0,00';

  const publishedCount = scopedStudents.filter((s) => s.isPublished).length;

  const subjectStats = useMemo(
    () =>
      subjects.map((subj) => {
        const rows = scopedGrades.filter((g) => g.subjectId === subj.id && g.finalScore > 0);
        const rawAvg =
          rows.length > 0
            ? rows.reduce((sum, g) => sum + g.finalScore, 0) / rows.length
            : null;
        const avg = rawAvg !== null ? formatIndonesianScore(rawAvg) : '-';
        const gradeLetter =
          rawAvg === null
            ? '-'
            : rawAvg >= 90
            ? 'A'
            : rawAvg >= 80
            ? 'B'
            : rawAvg >= 75
            ? 'C'
            : 'D';
        const max =
          rows.length > 0 ? formatIndonesianScore(Math.max(...rows.map((r) => r.finalScore))) : '0,00';
        const min =
          rows.length > 0 ? formatIndonesianScore(Math.min(...rows.map((r) => r.finalScore))) : '0,00';
        const passed = rows.filter((r) => r.finalScore >= subj.kktp).length;
        const passRate = rows.length > 0 ? Math.round((passed / rows.length) * 100) : 0;
        return { subj, count: rows.length, avg, gradeLetter, max, min, passed, passRate };
      }),
    [subjects, scopedGrades]
  );

  const canPrintReport =
    currentMember.isAdmin || currentMember.homeroomClassIds.length > 0;

  const studentSummaries = useMemo(
    () =>
      scopedStudents.map((student) => {
        const sGrades = scopedGrades.filter((g) => g.studentId === student.id && g.finalScore > 0);
        const avg =
          sGrades.length > 0
            ? formatIndonesianScore(sGrades.reduce((sum, g) => sum + g.finalScore, 0) / sGrades.length)
            : '-';
        return {
          student,
          filledCount: sGrades.length,
          avg,
        };
      }),
    [scopedStudents, scopedGrades]
  );

  const homeroomNames = classes
    .filter((c) => currentMember.homeroomClassIds.includes(c.id))
    .map((c) => c.name);

  // Predicate distribution for Donut Chart (real data from filledGrades)
  const predicateBreakdown = useMemo(() => {
    const total = filledGrades.length;
    const countA = filledGrades.filter((g) => g.finalScore >= 90).length;
    const countB = filledGrades.filter((g) => g.finalScore >= 80 && g.finalScore < 90).length;
    const countC = filledGrades.filter((g) => g.finalScore >= 75 && g.finalScore < 80).length;
    const countD = filledGrades.filter((g) => g.finalScore < 75).length;

    const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
    const tuntasPct = total > 0 ? Math.round(((countA + countB + countC) / total) * 100) : 0;

    return {
      total,
      tuntasPct,
      segments: [
        { label: 'Sangat Baik (A)', count: countA, pct: pct(countA), color: '#22c55e' },
        { label: 'Baik (B)', count: countB, pct: pct(countB), color: '#1967e7' },
        { label: 'Cukup (C)', count: countC, pct: pct(countC), color: '#f59e0b' },
        { label: 'Perlu Bimbingan (D)', count: countD, pct: pct(countD), color: '#ef4444' },
      ],
    };
  }, [filledGrades]);

  // Calendar days calculation (Monday-first grid)
  const calendarDays = useMemo(() => {
    const firstDay = new Date(calendarYear, calendarMonth, 1);
    const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    const prevMonthDays = new Date(calendarYear, calendarMonth, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7; // Mon=0 .. Sun=6

    const cells: Array<{
      day: number;
      inMonth: boolean;
      isToday: boolean;
      isSunday: boolean;
    }> = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      cells.push({
        day: prevMonthDays - i,
        inMonth: false,
        isToday: false,
        isSunday: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const col = cells.length % 7;
      cells.push({
        day: d,
        inMonth: true,
        isToday:
          d === today.getDate() &&
          calendarMonth === today.getMonth() &&
          calendarYear === today.getFullYear(),
        isSunday: col === 6,
      });
    }

    while (cells.length % 7 !== 0) {
      cells.push({
        day: cells.length - startOffset - daysInMonth + 1,
        inMonth: false,
        isToday: false,
        isSunday: false,
      });
    }

    return cells;
  }, [calendarMonth, calendarYear, today]);

  const shiftMonth = (delta: number) => {
    const next = new Date(calendarYear, calendarMonth + delta, 1);
    setCalendarMonth(next.getMonth());
    setCalendarYear(next.getFullYear());
  };

  // Role-aware Quick Access tiles (zero dead links!)
  const quickAccessItems = useMemo(() => {
    const tiles: Array<{
      tab: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      tileClass: string;
    }> = [];

    if (
      currentMember.isAdmin ||
      currentMember.assignments.length > 0 ||
      currentMember.homeroomClassIds.length > 0
    ) {
      tiles.push({
        tab: 'grades',
        label: 'Input Nilai',
        icon: FileSpreadsheet,
        tileClass: 'bg-blue-50 text-[#1967e7]',
      });
    }

    if (currentMember.isAdmin || currentMember.assignments.length > 0) {
      tiles.push({
        tab: 'cptp',
        label: 'CP & TP',
        icon: ListChecks,
        tileClass: 'bg-emerald-50 text-emerald-600',
      });
    }

    if (
      currentMember.isAdmin ||
      currentMember.homeroomClassIds.length > 0 ||
      (currentMember.coachedKokurikulerIds?.length ?? 0) > 0
    ) {
      tiles.push({
        tab: 'kokurikuler',
        label: 'Kokurikuler',
        icon: Compass,
        tileClass: 'bg-purple-50 text-purple-600',
      });
    }

    if (currentMember.isAdmin || currentMember.coachedActivityIds.length > 0) {
      tiles.push({
        tab: 'extracurriculars',
        label: 'Ekstrakurikuler',
        icon: Award,
        tileClass: 'bg-amber-50 text-amber-600',
      });
    }

    if (currentMember.isAdmin || currentMember.homeroomClassIds.length > 0) {
      tiles.push(
        {
          tab: 'ledger',
          label: 'Leger Nilai',
          icon: TableProperties,
          tileClass: 'bg-sky-50 text-sky-600',
        },
        {
          tab: 'print',
          label: 'Cetak Rapor',
          icon: Printer,
          tileClass: 'bg-rose-50 text-rose-600',
        },
        {
          tab: 'students',
          label: 'Data Murid',
          icon: Users,
          tileClass: 'bg-indigo-50 text-indigo-600',
        },
        {
          tab: 'attendance',
          label: 'Absensi Wali',
          icon: ClipboardList,
          tileClass: 'bg-teal-50 text-teal-600',
        }
      );
    }

    return tiles.slice(0, 6);
  }, [currentMember]);

  // SVG Donut stroke segments calculation
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  return (
    <div className="space-y-5">
      {/* Greeting Banner Card (Hero) */}
      <div className="rounded-2xl border border-blue-100/90 bg-gradient-to-r from-[#eef4fd] via-[#e7f0fc] to-[#d9e9fc] px-6 py-5 sm:px-8 sm:py-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-xl">
          <p className="font-display text-lg sm:text-xl font-bold text-slate-900">
            {getTimeGreeting()}
          </p>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#1967e7] leading-tight">
            {currentMember.name}!
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pt-0.5">
            {schoolSettings.schoolName} · Semester {schoolSettings.semester} Tahun Pelajaran{' '}
            {schoolSettings.academicYear}
            {homeroomNames.length > 0 ? ` · Wali Kelas ${homeroomNames.join(', ')}` : ''}
          </p>

          {/* Compact Primary Action Links */}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            {(activeRoleView === 'admin' || activeRoleView === 'mapel') &&
              (currentMember.isAdmin || currentMember.assignments.length > 0) && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('grades')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1967e7] hover:bg-[#1455c4] rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Input Nilai Rapor
                </button>
              )}
            {activeRoleView === 'wali' &&
              (currentMember.isAdmin || currentMember.homeroomClassIds.length > 0) && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('print')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1967e7] hover:bg-[#1455c4] rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak Rapor A4
                </button>
              )}
            {(activeRoleView === 'admin' || activeRoleView === 'eskul') &&
              (currentMember.isAdmin || currentMember.coachedActivityIds.length > 0) && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('extracurriculars')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white/90 hover:bg-white border border-blue-200/80 rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  <Award className="w-3.5 h-3.5 text-[#1967e7]" />
                  Nilai Ekstrakurikuler
                </button>
              )}
          </div>
        </div>

        <HeroBooksIllustration />
      </div>

      {/* Filter Kelas */}
      {classes.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white border border-slate-200/80 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setSelectedClassId('all')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              selectedClassId === 'all'
                ? 'bg-[#1967e7] text-white'
                : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
            }`}
          >
            Semua Kelas ({students.length})
          </button>
          {classes.map((cls) => {
            const count = students.filter((s) => s.classId === cls.id).length;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => setSelectedClassId(cls.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  selectedClassId === cls.id
                    ? 'bg-[#1967e7] text-white'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                }`}
              >
                Kelas {cls.name} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* 5-Column Metric Strip matching reference UI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center gap-3.5">
          <span className="w-11 h-11 rounded-xl bg-blue-50 text-[#1967e7] inline-flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-500 truncate">Rata-Rata Nilai</p>
            <p className="text-xl font-bold font-mono tabular-nums text-slate-950 leading-tight mt-0.5">
              {classAverage}
            </p>
            <p className="text-[11px] font-medium text-[#1967e7] mt-0.5 truncate">
              Semester {schoolSettings.semester}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center gap-3.5">
          <span className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 inline-flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-500 truncate">Mata Pelajaran</p>
            <p className="text-xl font-bold font-mono tabular-nums text-slate-950 leading-tight mt-0.5">
              {subjects.length}
            </p>
            <p className="text-[11px] font-medium text-emerald-600 mt-0.5 truncate">
              Kurikulum Merdeka
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center gap-3.5">
          <span className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 inline-flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-500 truncate">Kelengkapan Nilai</p>
            <p className="text-xl font-bold font-mono tabular-nums text-slate-950 leading-tight mt-0.5">
              {completionPct}%
            </p>
            <p className="text-[11px] font-medium text-purple-600 mt-0.5 tabular-nums truncate">
              {filledGrades.length}/{totalSlots} entri
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center gap-3.5">
          <span className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 inline-flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-500 truncate">Peserta Didik</p>
            <p className="text-xl font-bold font-mono tabular-nums text-slate-950 leading-tight mt-0.5">
              {scopedStudents.length}
            </p>
            <p className="text-[11px] font-medium text-amber-600 mt-0.5 truncate">
              {classes.length} rombel aktif
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex items-center gap-3.5 sm:col-span-2 lg:col-span-1">
          <span className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 inline-flex items-center justify-center shrink-0">
            <CalendarDays className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-500 truncate">Rapor Terpublikasi</p>
            <p className="text-xl font-bold font-mono tabular-nums text-slate-950 leading-tight mt-0.5">
              {publishedCount}
            </p>
            <p className="text-[11px] font-medium text-rose-600 mt-0.5 tabular-nums truncate">
              dari {scopedStudents.length} murid
            </p>
          </div>
        </div>
      </div>

      {/* Middle 2-Column Row: Rekap Nilai Mapel + Daftar Murid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left Card: Rekap Ketuntasan per Mata Pelajaran */}
        <div className="xl:col-span-7 bg-white border border-slate-200/80 rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-bold text-slate-950">
              Rekap Nilai Mata Pelajaran
            </h2>
            {activeRoleView === 'admin' ? (
              <button
                type="button"
                onClick={() => onNavigateTab('subjects')}
                className="text-xs font-semibold text-[#1967e7] hover:underline whitespace-nowrap shrink-0"
              >
                Lihat Semua Mapel
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigateTab('grades')}
                className="text-xs font-semibold text-[#1967e7] hover:underline whitespace-nowrap shrink-0"
              >
                Buka Input Nilai
              </button>
            )}
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-400">
                  <th className="px-5 py-3">Mata Pelajaran</th>
                  <th className="px-3 py-3 text-right">KKTP</th>
                  <th className="px-3 py-3 text-center">Predikat</th>
                  <th className="px-3 py-3 text-right">Rata-Rata</th>
                  <th className="px-5 py-3 text-right">Ketuntasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjectStats.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                      Belum ada mata pelajaran pada akses Anda.
                    </td>
                  </tr>
                ) : (
                  subjectStats.slice(0, 8).map(({ subj, count, avg, gradeLetter, passRate }) => (
                    <tr key={subj.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3">
                        <div className="font-semibold text-slate-900 text-[13px]">{subj.name}</div>
                        <div className="text-[11px] text-slate-400">{subj.code}</div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-xs text-slate-600">
                        {subj.kktp}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-6 rounded-md text-xs font-bold ${
                            gradeLetter === 'A'
                              ? 'bg-emerald-50 text-emerald-700'
                              : gradeLetter === 'B'
                              ? 'bg-blue-50 text-[#1967e7]'
                              : gradeLetter === 'C'
                              ? 'bg-amber-50 text-amber-700'
                              : gradeLetter === 'D'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          {gradeLetter}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-[13px] text-slate-950">
                        {avg}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-xs">
                        {count > 0 ? (
                          <span
                            className={
                              passRate === 100
                                ? 'text-emerald-600 font-semibold'
                                : passRate >= 75
                                ? 'text-slate-600 font-medium'
                                : 'text-amber-600 font-semibold'
                            }
                          >
                            {passRate}% Tuntas
                          </span>
                        ) : (
                          <span className="text-slate-400">Belum diisi</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Card: Daftar Murid & Status Rapor (Notice-Board Clean List) */}
        <div className="xl:col-span-5 bg-white border border-slate-200/80 rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-bold text-slate-950">
              Daftar Murid &amp; Rapor
            </h2>
            {(activeRoleView === 'admin' || activeRoleView === 'wali') && (
              <button
                type="button"
                onClick={() => onNavigateTab('students')}
                className="text-xs font-semibold text-[#1967e7] hover:underline whitespace-nowrap shrink-0"
              >
                Lihat Semua Murid
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto flex-1">
            {studentSummaries.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                Belum ada peserta didik pada filter kelas ini.
              </div>
            ) : (
              studentSummaries.map(({ student, filledCount, avg }) => {
                const isHomeroomForStudent =
                  currentMember.isAdmin ||
                  (student.classId !== null &&
                    student.classId !== undefined &&
                    currentMember.homeroomClassIds.includes(student.classId));
                return (
                  <div
                    key={student.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-blue-50 text-[#1967e7] inline-flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-slate-900 truncate">
                          {student.fullName}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums mt-0.5 truncate">
                          Kelas {student.className} · {filledCount}/{subjects.length} mapel ·{' '}
                          <span className="font-mono font-semibold text-[#1967e7]">{avg}</span>
                        </p>
                      </div>
                    </div>
                    {canPrintReport && isHomeroomForStudent && (
                      <button
                        type="button"
                        onClick={() => onOpenStudentReport(student.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#1967e7] bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Rapor
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Bottom 3-Column Bento Row: Kalender Akademik, Akses Cepat, Distribusi Predikat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Card 1: Kalender Akademik */}
        <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <h2 className="font-display text-base font-bold text-slate-950">
                Kalender Akademik
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Bulan sebelumnya"
                  className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-semibold text-slate-700 min-w-[96px] text-center">
                  {MONTH_NAMES_ID[calendarMonth]} {calendarYear}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Bulan berikutnya"
                  className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 pt-3 text-center">
              {WEEKDAYS_ID.map((day) => (
                <div key={day} className="text-[11px] font-semibold text-slate-400 py-1">
                  {day}
                </div>
              ))}
              {calendarDays.map((cell, idx) => (
                <div
                  key={idx}
                  className={`h-8 flex items-center justify-center text-xs tabular-nums rounded-lg ${
                    cell.isToday
                      ? 'bg-[#1967e7] text-white font-bold'
                      : !cell.inMonth
                      ? 'text-slate-300'
                      : cell.isSunday
                      ? 'text-rose-500 font-medium'
                      : 'text-slate-700 font-medium'
                  }`}
                >
                  {cell.day}
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>Semester {schoolSettings.semester}</span>
            <span className="font-mono font-semibold text-slate-700">
              {schoolSettings.academicYear}
            </span>
          </div>
        </div>

        {/* Card 2: Akses Cepat (3x2 Pastel Tiles) */}
        <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="font-display text-base font-bold text-slate-950">Akses Cepat</h2>
            <span className="text-[11px] font-medium text-slate-400">Menu Utama</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-4 flex-1 content-start">
            {quickAccessItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => onNavigateTab(item.tab)}
                  className="group p-3 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-slate-50/70 transition-colors flex flex-col items-center justify-center text-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1967e7]"
                >
                  <span
                    className={`w-10 h-10 rounded-xl inline-flex items-center justify-center transition-transform group-hover:scale-105 ${item.tileClass}`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="text-[11.5px] font-semibold text-slate-700 leading-tight">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Card 3: Distribusi Predikat Nilai (Donut Chart) */}
        <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="font-display text-base font-bold text-slate-950">
              Capaian Predikat Nilai
            </h2>
            <button
              type="button"
              onClick={() =>
                onNavigateTab(
                  currentMember.isAdmin || currentMember.homeroomClassIds.length > 0
                    ? 'ledger'
                    : 'grades'
                )
              }
              className="text-xs font-semibold text-[#1967e7] hover:underline whitespace-nowrap shrink-0"
            >
              Lihat Detail
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 py-4 my-auto">
            {/* SVG Donut Ring */}
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 130 130" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle
                  cx="65"
                  cy="65"
                  r={radius}
                  fill="none"
                  stroke="#eef2f7"
                  strokeWidth="15"
                />
                {predicateBreakdown.total > 0 &&
                  predicateBreakdown.segments.map((seg) => {
                    if (seg.count === 0) return null;
                    const segLength = (seg.count / predicateBreakdown.total) * circumference;
                    const dashOffset = -runningOffset;
                    runningOffset += segLength;
                    return (
                      <circle
                        key={seg.label}
                        cx="65"
                        cy="65"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="15"
                        strokeDasharray={`${segLength} ${circumference}`}
                        strokeDashoffset={dashOffset}
                      />
                    );
                  })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-xl font-bold font-mono tabular-nums text-slate-950 leading-none">
                  {predicateBreakdown.tuntasPct}%
                </span>
                <span className="text-[10px] text-slate-500 mt-1">Tuntas ≥ 75</span>
              </div>
            </div>

            {/* Legend Breakdown */}
            <div className="flex-1 min-w-0 space-y-2.5">
              {predicateBreakdown.segments.map((seg) => (
                <div key={seg.label} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="text-slate-600 truncate">{seg.label}</span>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-slate-900 shrink-0">
                    {seg.pct}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100 tabular-nums">
            Dihitung dari {predicateBreakdown.total} nilai rapor yang sudah terisi.
          </p>
        </div>
      </div>
    </div>
  );
};
