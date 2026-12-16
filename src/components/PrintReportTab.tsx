import React, { useEffect, useMemo, useState } from 'react';
import { Download, Eye, EyeOff, Printer } from 'lucide-react';
import {
  CurrentMember,
  Extracurricular,
  Grade,
  KokurikulerActivity,
  KokurikulerEntry,
  SchoolClass,
  SchoolMember,
  SchoolSettings,
  Student,
  Subject,
} from '../types/rapor';
import { RaporDocumentView } from './RaporDocumentView';
import { exportRaporToPdf, printOrFallbackPdf } from '../utils/pdfExport';
import { useActionFeedback } from '../context/ActionFeedbackContext';

interface PrintReportTabProps {
  currentMember: CurrentMember;
  schoolSettings: SchoolSettings;
  classes: SchoolClass[];
  members: SchoolMember[];
  students: Student[];
  subjects: Subject[];
  grades: Grade[];
  extracurriculars: Extracurricular[];
  kokurikulerActivities?: KokurikulerActivity[];
  kokurikulerEntries?: KokurikulerEntry[];
  selectedStudentId: number;
  onSelectStudentId: (id: number) => void;
  onTogglePublish: (student: Student) => Promise<void>;
}

function getKokurikulerEntryKey(entry: KokurikulerEntry, index: number): string {
  if (entry.id) return `id-${entry.id}`;
  return `form-${entry.activityForm}-${entry.activityName}-${index}`;
}

export const PrintReportTab: React.FC<PrintReportTabProps> = ({
  currentMember,
  schoolSettings,
  classes,
  members,
  students,
  subjects,
  grades,
  extracurriculars,
  kokurikulerActivities = [],
  kokurikulerEntries = [],
  selectedStudentId,
  onSelectStudentId,
  onTogglePublish,
}) => {
  const { runWithFeedback } = useActionFeedback();
  const [exporting, setExporting] = useState(false);
  const [togglingPublish, setTogglingPublish] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedKokurikulerKey, setSelectedKokurikulerKey] = useState<string>('');

  const printableStudents = useMemo(() => {
    if (currentMember.isAdmin) return students;
    return students.filter(
      (s) =>
        s.classId !== null &&
        s.classId !== undefined &&
        currentMember.homeroomClassIds.includes(s.classId)
    );
  }, [students, currentMember]);

  const activeStudent =
    printableStudents.find((s) => s.id === selectedStudentId) ??
    printableStudents[0] ??
    null;

  const studentKokurikulerEntries = useMemo(() => {
    if (!activeStudent) return [];
    return kokurikulerEntries.filter((e) => e.studentId === activeStudent.id);
  }, [kokurikulerEntries, activeStudent?.id]);

  useEffect(() => {
    if (studentKokurikulerEntries.length === 0) {
      setSelectedKokurikulerKey('');
      return;
    }
    const stillExists = studentKokurikulerEntries.some(
      (e, idx) => getKokurikulerEntryKey(e, idx) === selectedKokurikulerKey
    );
    if (!stillExists) {
      setSelectedKokurikulerKey(getKokurikulerEntryKey(studentKokurikulerEntries[0], 0));
    }
  }, [activeStudent?.id, studentKokurikulerEntries, selectedKokurikulerKey]);

  const selectedKokurikulerEntries = useMemo(() => {
    if (studentKokurikulerEntries.length === 0) return [];
    const matched = studentKokurikulerEntries.find(
      (e, idx) => getKokurikulerEntryKey(e, idx) === selectedKokurikulerKey
    );
    return [matched ?? studentKokurikulerEntries[0]];
  }, [studentKokurikulerEntries, selectedKokurikulerKey]);

  if (!activeStudent) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        Belum ada rapor peserta didik pada kelas yang Anda ampu sebagai Wali Kelas.
      </div>
    );
  }

  const studentClass = classes.find((c) => c.id === activeStudent.classId);
  const homeroomMember = studentClass?.homeroomMemberId
    ? members.find((m) => m.id === studentClass.homeroomMemberId)
    : undefined;

  const effectiveSettings: SchoolSettings = {
    ...schoolSettings,
    phase: studentClass?.phase || '',
    majorName: studentClass?.major || '',
    homeroomTeacherName:
      homeroomMember?.name || schoolSettings.homeroomTeacherName,
    homeroomTeacherNip:
      homeroomMember?.nip || schoolSettings.homeroomTeacherNip,
    homeroomSignatureUrl:
      homeroomMember?.signatureUrl || schoolSettings.homeroomSignatureUrl,
  };

  const handleSavePdf = async () => {
    setExporting(true);
    setNotice(null);
    try {
      const fileName = await runWithFeedback(
        'Membuat file PDF Rapor A4...',
        (fn) => `File PDF "${fn}" berhasil dibuat dan diunduh.`,
        () =>
          exportRaporToPdf({
            schoolSettings: effectiveSettings,
            student: activeStudent,
            subjects,
            grades,
            extracurriculars,
            kokurikulerActivities,
            kokurikulerEntries: selectedKokurikulerEntries,
          })
      );
      setNotice(`File PDF "${fileName}" berhasil dibuat dan diunduh.`);
    } catch {
      setNotice('Gagal membuat file PDF. Coba ulangi beberapa saat lagi.');
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = async () => {
    setExporting(true);
    setNotice(null);
    try {
      const res = await runWithFeedback(
        'Menyiapkan cetakan Rapor A4...',
        (r) =>
          r.mode === 'pdf'
            ? `File PDF "${r.fileName}" otomatis diunduh untuk dicetak.`
            : 'Dialog cetak rapor berhasil dibuka.',
        () =>
          printOrFallbackPdf(() =>
            exportRaporToPdf({
              schoolSettings: effectiveSettings,
              student: activeStudent,
              subjects,
              grades,
              extracurriculars,
              kokurikulerActivities,
              kokurikulerEntries: selectedKokurikulerEntries,
            })
          )
      );
      if (res.mode === 'pdf') {
        setNotice(
          `Dialog cetak browser dibatasi oleh jendela pratinjau — file PDF "${res.fileName}" otomatis diunduh untuk dicetak.`
        );
      }
    } catch {
      setNotice('Gagal mencetak atau mengunduh PDF.');
    } finally {
      setExporting(false);
    }
  };

  const handleTogglePublishClick = async () => {
    setTogglingPublish(true);
    try {
      await onTogglePublish(activeStudent);
    } finally {
      setTogglingPublish(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <label htmlFor="print-student-select" className="block text-xs font-semibold text-slate-600 mb-1">
                Pilih Rapor Peserta Didik
              </label>
              <select
                id="print-student-select"
                value={activeStudent.id}
                onChange={(e) => onSelectStudentId(Number(e.target.value))}
                className="px-3.5 py-2 text-sm font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800 min-w-[280px]"
              >
                {printableStudents.map((st) => (
                  <option key={st.id} value={st.id}>
                    [{st.className}] {st.fullName} — NISN {st.nisn}
                  </option>
                ))}
              </select>
            </div>
            {studentKokurikulerEntries.length > 0 && (
              <div>
                <label
                  htmlFor="print-kokurikuler-select"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Kokurikuler Dicetak (1 Dipilih)
                </label>
                <select
                  id="print-kokurikuler-select"
                  value={selectedKokurikulerKey}
                  onChange={(e) => setSelectedKokurikulerKey(e.target.value)}
                  className="px-3.5 py-2 text-sm font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800 max-w-[300px]"
                >
                  {studentKokurikulerEntries.map((entry, idx) => {
                    const key = getKokurikulerEntryKey(entry, idx);
                    return (
                      <option key={key} value={key}>
                        {entry.activityForm} — {entry.activityName} ({entry.predicate})
                      </option>
                    );
                  })}
                </select>
              </div>
            )}
            <div className="pt-4 text-xs text-slate-600">
              {effectiveSettings.majorName && (
                <>
                  Jurusan:{' '}
                  <span className="font-semibold text-slate-900">
                    {effectiveSettings.majorName}
                  </span>{' '}
                  ·{' '}
                </>
              )}
              Wali Kelas:{' '}
              <span className="font-medium text-slate-900">
                {effectiveSettings.homeroomTeacherName}
              </span>{' '}
              · NISN:{' '}
              <span className="font-mono font-semibold text-slate-900">
                {activeStudent.nisn}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={togglingPublish}
              onClick={handleTogglePublishClick}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold border rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
                activeStudent.isPublished
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {activeStudent.isPublished ? (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  {togglingPublish ? 'Memproses...' : 'Terpublikasi di Portal'}
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  {togglingPublish ? 'Memproses...' : 'Publikasikan ke Portal'}
                </>
              )}
            </button>

            <button
              type="button"
              disabled={exporting}
              onClick={handleSavePdf}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              {exporting ? 'Memproses...' : 'Simpan PDF (A4)'}
            </button>

            <button
              type="button"
              disabled={exporting}
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak
            </button>
          </div>
        </div>

        {notice && (
          <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900">
            {notice}
          </div>
        )}
      </div>

      <RaporDocumentView
        schoolSettings={effectiveSettings}
        student={activeStudent}
        subjects={subjects}
        grades={grades}
        extracurriculars={extracurriculars}
        kokurikulerActivities={kokurikulerActivities}
        kokurikulerEntries={selectedKokurikulerEntries}
      />
    </div>
  );
};
