import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, FileSpreadsheet, Users } from 'lucide-react';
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

  const subjectStats = subjects.map((subj) => {
    const rows = scopedGrades.filter((g) => g.subjectId === subj.id && g.finalScore > 0);
    const avg =
      rows.length > 0
        ? formatIndonesianScore(rows.reduce((sum, g) => sum + g.finalScore, 0) / rows.length)
        : '-';
    const max = rows.length > 0 ? formatIndonesianScore(Math.max(...rows.map((r) => r.finalScore))) : '0,00';
    const min = rows.length > 0 ? formatIndonesianScore(Math.min(...rows.map((r) => r.finalScore))) : '0,00';
    const passed = rows.filter((r) => r.finalScore >= subj.kktp).length;
    const passRate = rows.length > 0 ? Math.round((passed / rows.length) * 100) : 0;
    return { subj, count: rows.length, avg, max, min, passed, passRate };
  });

  const canPrintReport =
    currentMember.isAdmin || currentMember.homeroomClassIds.length > 0;

  const studentSummaries = scopedStudents.map((student) => {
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
  });

  const homeroomNames = classes
    .filter((c) => currentMember.homeroomClassIds.includes(c.id))
    .map((c) => c.name);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Ringkasan Akademik · {schoolSettings.schoolName}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Semester {schoolSettings.semester} · Tahun Ajaran {schoolSettings.academicYear}
            {currentMember.isAdmin ? ' · Admin Sekolah' : ''}
            {homeroomNames.length > 0 ? ` · Wali Kelas ${homeroomNames.join(', ')}` : ''}
            {currentMember.assignments.length > 0
              ? ` · Mengampu ${new Set(currentMember.assignments.map((a) => a.subjectId)).size} Mapel`
              : ''}
            {currentMember.coachedActivityIds.length > 0
              ? ` · Pembina ${currentMember.coachedActivityIds.length} Eskul`
              : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {(activeRoleView === 'admin' || activeRoleView === 'mapel') &&
            (currentMember.isAdmin || currentMember.assignments.length > 0) && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateTab('cptp')}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  1. Input CP &amp; TP
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('grades')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  2. Input Nilai Rapor
                </button>
              </>
            )}
          {activeRoleView === 'wali' &&
            (currentMember.isAdmin || currentMember.homeroomClassIds.length > 0) && (
              <button
                type="button"
                onClick={() => onNavigateTab('grades')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Perbaikan &amp; Input Nilai
              </button>
            )}
          {(activeRoleView === 'admin' || activeRoleView === 'eskul') &&
            (currentMember.isAdmin || currentMember.coachedActivityIds.length > 0) && (
              <button
                type="button"
                onClick={() => onNavigateTab('extracurriculars')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  activeRoleView === 'eskul'
                    ? 'text-white bg-blue-800 hover:bg-blue-900'
                    : 'text-slate-800 bg-white hover:bg-slate-100 border border-slate-300'
                }`}
              >
                Penilaian Ekstrakurikuler
              </button>
            )}
        </div>
      </div>

      {/* Filter Kelas (X, XI, XII) */}
      {classes.length > 1 && (
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setSelectedClassId('all')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              selectedClassId === 'all'
                ? 'bg-white text-slate-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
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
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  selectedClassId === cls.id
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kelas {cls.name} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* 4-Column Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Peserta Didik</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-2">
            {scopedStudents.length}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {publishedCount} rapor dipublikasikan ke portal
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Mata Pelajaran</span>
            <BookOpen className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-2">
            {subjects.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Kurikulum Merdeka · {classes.length} Tingkatan
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Kelengkapan Nilai</span>
            <CheckCircle2 className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-2">
            {completionPct}%
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {filledGrades.length} dari {totalSlots} entri nilai terisi
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Rata-Rata Nilai</span>
            <FileSpreadsheet className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-2">
            {classAverage}
          </p>
          <p className="text-xs text-slate-500 mt-1 truncate">
            Akun: {currentMember.name}
          </p>
        </div>
      </div>

      {/* Two-Column Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-950">Rekap Ketuntasan per Mata Pelajaran</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbandingan rata-rata terhadap KKTP masing-masing mata pelajaran
              </p>
            </div>
            {activeRoleView === 'admin' && (
              <button
                type="button"
                onClick={() => onNavigateTab('subjects')}
                className="text-xs font-semibold text-blue-800 hover:underline whitespace-nowrap shrink-0"
              >
                Lihat Mapel
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-2.5">Mata Pelajaran</th>
                  <th className="px-3 py-2.5 text-right">KKTP</th>
                  <th className="px-3 py-2.5 text-right">Rata-Rata</th>
                  <th className="px-3 py-2.5 text-right">Min / Max</th>
                  <th className="px-4 py-2.5 text-right">Ketuntasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjectStats.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                      Belum ada mata pelajaran pada akses Anda.
                    </td>
                  </tr>
                ) : (
                  subjectStats.map(({ subj, count, avg, min, max, passRate }) => (
                    <tr key={subj.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">{subj.name}</div>
                        <div className="text-xs text-slate-500">{subj.code}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {subj.kktp}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-950">
                        {avg}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-xs text-slate-600">
                        {count > 0 ? `${min} / ${max}` : '-'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-xs">
                        {count > 0 ? (
                          <span
                            className={
                              passRate === 100
                                ? 'text-emerald-700 font-semibold'
                                : passRate >= 75
                                ? 'text-slate-700 font-medium'
                                : 'text-amber-700 font-semibold'
                            }
                          >
                            {passRate}% Tuntas
                          </span>
                        ) : (
                          <span className="text-slate-400">Belum ada nilai</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-950">Daftar Murid</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ringkasan nilai murid pada kelas yang Anda ampu
              </p>
            </div>
            {(activeRoleView === 'admin' || activeRoleView === 'wali') && (
              <button
                type="button"
                onClick={() => onNavigateTab('students')}
                className="text-xs font-semibold text-blue-800 hover:underline whitespace-nowrap shrink-0"
              >
                Semua Murid
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
            {studentSummaries.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-500">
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
                    className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {student.fullName}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                        Kelas {student.className} · {filledCount}/{subjects.length} mapel · Rata²{' '}
                        <span className="font-mono font-medium text-slate-800">{avg}</span>
                      </p>
                    </div>
                    {canPrintReport && isHomeroomForStudent && (
                      <button
                        type="button"
                        onClick={() => onOpenStudentReport(student.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-blue-800 bg-slate-100 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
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
    </div>
  );
};
