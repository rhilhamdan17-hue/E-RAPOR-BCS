import React, { useEffect, useMemo, useState } from 'react';
import { Download, Edit3, Search } from 'lucide-react';
import {
  CurrentMember,
  Grade,
  SchoolClass,
  SchoolSettings,
  Student,
  Subject,
  formatIndonesianScore,
} from '../types/rapor';
import { useActionFeedback } from '../context/ActionFeedbackContext';

interface LedgerTabProps {
  currentMember: CurrentMember;
  schoolSettings: SchoolSettings;
  classes: SchoolClass[];
  students: Student[];
  subjects: Subject[];
  grades: Grade[];
  onOpenStudentReport: (studentId: number) => void;
  onOpenGradeEditor?: (classId: number, subjectId?: number) => void;
}

export const LedgerTab: React.FC<LedgerTabProps> = ({
  currentMember,
  schoolSettings,
  classes,
  students,
  subjects,
  grades,
  onOpenStudentReport,
  onOpenGradeEditor,
}) => {
  const { notifySuccess } = useActionFeedback();
  const homeroomClasses = useMemo(() => {
    if (currentMember.isAdmin) return classes;
    return classes.filter((c) => currentMember.homeroomClassIds.includes(c.id));
  }, [classes, currentMember]);

  const [selectedClassId, setSelectedClassId] = useState<number>(homeroomClasses[0]?.id ?? 0);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'rank' | 'name'>('rank');

  useEffect(() => {
    if (homeroomClasses.length > 0 && !homeroomClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(homeroomClasses[0].id);
    }
  }, [homeroomClasses, selectedClassId]);

  const activeClass = homeroomClasses.find((c) => c.id === selectedClassId);

  const ledgerRows = useMemo(() => {
    const classStudents = students.filter((s) => s.classId === selectedClassId);
    const gradeLookup = new Map<string, Grade>();
    grades.forEach((g) => gradeLookup.set(`${g.studentId}-${g.subjectId}`, g));

    const computed = classStudents.map((student) => {
      const scoresBySubj: Record<number, number | null> = {};
      let sum = 0;
      let count = 0;
      subjects.forEach((subj) => {
        const g = gradeLookup.get(`${student.id}-${subj.id}`);
        if (g && g.finalScore > 0) {
          scoresBySubj[subj.id] = g.finalScore;
          sum += g.finalScore;
          count += 1;
        } else {
          scoresBySubj[subj.id] = null;
        }
      });
      const avg = count > 0 ? sum / count : 0;
      return { student, scoresBySubj, sum, count, avg };
    });

    const sortedBySum = [...computed].sort((a, b) => b.sum - a.sum || b.avg - a.avg);
    const rankMap = new Map<number, number>();
    sortedBySum.forEach((row, idx) => {
      rankMap.set(row.student.id, idx + 1);
    });

    const withRank = computed.map((row) => ({
      ...row,
      rank: rankMap.get(row.student.id) ?? 1,
    }));

    const q = search.trim().toLowerCase();
    const filtered = q
      ? withRank.filter(
          (r) =>
            r.student.fullName.toLowerCase().includes(q) ||
            r.student.nisn.toLowerCase().includes(q)
        )
      : withRank;

    return filtered.sort((a, b) =>
      sortBy === 'rank'
        ? a.rank - b.rank
        : a.student.fullName.localeCompare(b.student.fullName, 'id')
    );
  }, [students, subjects, grades, search, sortBy, selectedClassId]);

  const handleExportCsv = () => {
    const headers = [
      'Peringkat',
      'Kelas',
      'NIS',
      'NISN',
      'Nama Peserta Didik',
      ...subjects.map((s) => `${s.code} (${s.name})`),
      'Jumlah',
      'Rata-Rata',
      'Sakit',
      'Izin',
      'Alpha',
    ];

    const escapeCsv = (val: string | number) => {
      const str = String(val);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const csvLines = [
      headers.map(escapeCsv).join(','),
      ...ledgerRows.map((row) =>
        [
          row.rank,
          row.student.className,
          row.student.nis,
          row.student.nisn,
          row.student.fullName,
          ...subjects.map((s) => {
            const val = row.scoresBySubj[s.id];
            return val !== null && val !== undefined ? formatIndonesianScore(val) : '';
          }),
          formatIndonesianScore(row.sum),
          formatIndonesianScore(row.avg),
          row.student.sickDays,
          row.student.permitDays,
          row.student.absentDays,
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];

    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const fileName = `Leger_Kelas_${activeClass?.name || 'Rapor'}_${schoolSettings.semester}.csv`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    notifySuccess(`File Leger "${fileName}" berhasil diunduh.`);
  };

  if (homeroomClasses.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        Leger kelas hanya tersedia bagi Wali Kelas atau Admin Sekolah.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Leger Nilai Kelas {activeClass?.name}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Rekapitulasi nilai seluruh mata pelajaran, peringkat per kelas, dan absensi siap ekspor ke Excel.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenGradeEditor && activeClass && (
            <button
              type="button"
              onClick={() => onOpenGradeEditor(activeClass.id, subjects[0]?.id)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Perbaiki Nilai Kelas
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={ledgerRows.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor CSV (Excel)
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {homeroomClasses.map((cls) => (
              <button
                key={cls.id}
                type="button"
                onClick={() => setSelectedClassId(cls.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  selectedClassId === cls.id
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kelas {cls.name}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter nama atau NISN..."
              className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            />
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setSortBy('rank')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              sortBy === 'rank' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
            }`}
          >
            Urut Peringkat
          </button>
          <button
            type="button"
            onClick={() => setSortBy('name')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              sortBy === 'name' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
            }`}
          >
            Urut Nama A–Z
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                <th className="px-3 py-3 text-center w-12">Rank</th>
                <th className="px-4 py-3 min-w-[190px] sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                  Nama Peserta Didik
                </th>
                {subjects.map((subj) => (
                  <th
                    key={subj.id}
                    title={
                      onOpenGradeEditor
                        ? `${subj.name} — Klik untuk perbaiki nilai`
                        : subj.name
                    }
                    className="px-2.5 py-3 text-center font-mono whitespace-nowrap"
                  >
                    {onOpenGradeEditor && activeClass ? (
                      <button
                        type="button"
                        onClick={() => onOpenGradeEditor(activeClass.id, subj.id)}
                        className="hover:text-blue-800 hover:underline font-mono"
                      >
                        {subj.code}
                      </button>
                    ) : (
                      subj.code
                    )}
                  </th>
                ))}
                <th className="px-3 py-3 text-right bg-slate-100/70 font-semibold">Jumlah</th>
                <th className="px-3 py-3 text-right bg-slate-100/70 font-semibold">Rata²</th>
                <th className="px-3 py-3 text-center">S/I/A</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ledgerRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={subjects.length + 5}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    Tidak ada data leger di Kelas {activeClass?.name}.
                  </td>
                </tr>
              ) : (
                ledgerRows.map((row) => (
                  <tr key={row.student.id} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2.5 text-center font-mono font-bold tabular-nums text-slate-900">
                      #{row.rank}
                    </td>
                    <td className="px-4 py-2.5 sticky left-0 bg-white z-10 border-r border-slate-200">
                      <button
                        type="button"
                        onClick={() => onOpenStudentReport(row.student.id)}
                        className="font-semibold text-slate-900 hover:text-blue-800 hover:underline text-left"
                      >
                        {row.student.fullName}
                      </button>
                      <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {row.student.nisn}
                      </div>
                    </td>
                    {subjects.map((subj) => {
                      const val = row.scoresBySubj[subj.id];
                      const belowKktp = val !== null && val < subj.kktp;
                      return (
                        <td
                          key={subj.id}
                          className={`px-2.5 py-2.5 text-center font-mono tabular-nums ${
                            val === null
                              ? 'text-slate-300'
                              : belowKktp
                              ? 'text-red-700 font-semibold bg-red-50/40'
                              : 'text-slate-800'
                          }`}
                        >
                          {onOpenGradeEditor && activeClass ? (
                            <button
                              type="button"
                              onClick={() => onOpenGradeEditor(activeClass.id, subj.id)}
                              title={`Perbaiki nilai ${subj.name} — ${row.student.fullName}`}
                              className="w-full hover:text-blue-800 hover:underline font-mono"
                            >
                              {val !== null ? formatIndonesianScore(val) : '-'}
                            </button>
                          ) : val !== null ? (
                            formatIndonesianScore(val)
                          ) : (
                            '-'
                          )}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums bg-slate-50/70 text-slate-900">
                      {formatIndonesianScore(row.sum)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums bg-slate-50/70 text-blue-900">
                      {formatIndonesianScore(row.avg)}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono tabular-nums text-slate-600">
                      {row.student.sickDays}/{row.student.permitDays}/{row.student.absentDays}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
