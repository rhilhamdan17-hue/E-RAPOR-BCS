import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Download, Printer, Save } from 'lucide-react';
import {
  CurrentMember,
  SchoolClass,
  SchoolMember,
  SchoolSettings,
  Student,
} from '../types/rapor';
import { CoverRenderOptions, RaporCoverView } from './RaporCoverView';
import { exportCoverToPdf, printOrFallbackPdf } from '../utils/pdfExport';
import { useActionFeedback } from '../context/ActionFeedbackContext';

interface CoverPrintTabProps {
  currentMember: CurrentMember;
  schoolSettings: SchoolSettings;
  classes: SchoolClass[];
  members: SchoolMember[];
  students: Student[];
  selectedStudentId: number;
  onSelectStudentId: (id: number) => void;
  onSaveSettings?: (data: Partial<SchoolSettings>) => Promise<void>;
}

export const CoverPrintTab: React.FC<CoverPrintTabProps> = ({
  currentMember,
  schoolSettings,
  classes,
  members,
  students,
  selectedStudentId,
  onSelectStudentId,
  onSaveSettings,
}) => {
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [printMode, setPrintMode] = useState<'single' | 'batch'>('single');
  const [showCover, setShowCover] = useState(true);
  const [showSchoolIdentity, setShowSchoolIdentity] = useState(true);
  const [showStudentIdentity, setShowStudentIdentity] = useState(true);
  const [schoolLevelLabel, setSchoolLevelLabel] = useState('SEKOLAH MENENGAH KEJURUAN (SMK)');
  const [ministryLabel, setMinistryLabel] = useState(
    'KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH'
  );
  const { runWithFeedback } = useActionFeedback();
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [savingCoverDate, setSavingCoverDate] = useState(false);
  const [coverSignDate, setCoverSignDate] = useState(schoolSettings.coverSignDate ?? '');

  useEffect(() => {
    setCoverSignDate(schoolSettings.coverSignDate ?? '');
  }, [schoolSettings.coverSignDate]);

  const effectiveSettings: SchoolSettings = useMemo(
    () => ({
      ...schoolSettings,
      coverSignDate,
    }),
    [schoolSettings, coverSignDate]
  );

  const printableStudents = useMemo(() => {
    const base = currentMember.isAdmin
      ? students
      : students.filter(
          (s) =>
            s.classId !== null &&
            s.classId !== undefined &&
            currentMember.homeroomClassIds.includes(s.classId)
        );
    if (classFilter === 'ALL') return base;
    return base.filter((s) => String(s.classId) === classFilter);
  }, [students, currentMember, classFilter]);

  useEffect(() => {
    if (
      printableStudents.length > 0 &&
      !printableStudents.some((s) => s.id === selectedStudentId)
    ) {
      onSelectStudentId(printableStudents[0].id);
    }
  }, [printableStudents, selectedStudentId, onSelectStudentId]);

  const activeStudent =
    printableStudents.find((s) => s.id === selectedStudentId) ??
    printableStudents[0] ??
    null;

  const targetStudents = useMemo(() => {
    if (!activeStudent) return [];
    return printMode === 'batch' ? printableStudents : [activeStudent];
  }, [printMode, printableStudents, activeStudent]);

  const options: CoverRenderOptions = {
    showCover,
    showSchoolIdentity,
    showStudentIdentity,
    schoolLevelLabel,
    ministryLabel,
  };

  const handleSaveCoverDate = async () => {
    if (!onSaveSettings) return;
    setSavingCoverDate(true);
    setNotice(null);
    try {
      await onSaveSettings({
        ...schoolSettings,
        coverSignDate,
      });
      setNotice('Tanggal tanda tangan khusus Sampul Rapor berhasil disimpan.');
    } catch (err: unknown) {
      setNotice(
        err instanceof Error ? err.message : 'Gagal menyimpan tanggal tanda tangan sampul.'
      );
    } finally {
      setSavingCoverDate(false);
    }
  };

  const handleSaveCoverPdf = async () => {
    if (targetStudents.length === 0) return;
    setExporting(true);
    setNotice(null);
    try {
      const fileName = await runWithFeedback(
        'Membuat file PDF Sampul Rapor...',
        (fn) => `File PDF "${fn}" berhasil dibuat dan diunduh.`,
        () =>
          exportCoverToPdf({
            schoolSettings: effectiveSettings,
            students: targetStudents,
            classes,
            members,
            options,
          })
      );
      setNotice(`File PDF "${fileName}" berhasil dibuat dan diunduh.`);
    } catch {
      setNotice('Gagal membuat PDF sampul. Coba ulangi.');
    } finally {
      setExporting(false);
    }
  };

  const handlePrintCover = async () => {
    if (targetStudents.length === 0) return;
    setExporting(true);
    setNotice(null);
    try {
      const res = await runWithFeedback(
        'Menyiapkan cetakan Sampul Rapor...',
        (r) =>
          r.mode === 'pdf'
            ? `File PDF "${r.fileName}" otomatis diunduh untuk dicetak.`
            : 'Dialog cetak sampul rapor berhasil dibuka.',
        () =>
          printOrFallbackPdf(() =>
            exportCoverToPdf({
              schoolSettings: effectiveSettings,
              students: targetStudents,
              classes,
              members,
              options,
            })
          )
      );
      if (res.mode === 'pdf') {
        setNotice(
          `Dialog cetak browser dibatasi oleh jendela pratinjau — file PDF "${res.fileName}" otomatis diunduh untuk dicetak.`
        );
      }
    } catch {
      setNotice('Gagal mencetak atau mengunduh PDF sampul.');
    } finally {
      setExporting(false);
    }
  };

  if (printableStudents.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        Belum ada peserta didik pada kelas yang Anda ampu sebagai Wali Kelas.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Control Panel */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-950">
              Cetak Sampul &amp; Identitas Rapor (A4)
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Cetak halaman Sampul Depan, Identitas Satuan Pendidikan, dan Keterangan Peserta Didik untuk satu murid atau seluruh kelas sekaligus.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exporting || (!showCover && !showSchoolIdentity && !showStudentIdentity)}
              onClick={handleSaveCoverPdf}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              {exporting
                ? 'Memproses...'
                : printMode === 'batch'
                ? `Simpan PDF (${targetStudents.length} Murid)`
                : 'Simpan PDF Sampul'}
            </button>
            <button
              type="button"
              disabled={exporting || (!showCover && !showSchoolIdentity && !showStudentIdentity)}
              onClick={handlePrintCover}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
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

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label htmlFor="cover-class-filter" className="block text-xs font-semibold text-slate-600 mb-1">
              Filter Kelas
            </label>
            <select
              id="cover-class-filter"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
            >
              <option value="ALL">Semua Kelas ({students.length} murid)</option>
              {classes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  Kelas {c.name}
                  {c.major ? ` — ${c.major}` : ''} ({c.phase})
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-600 mb-1">
              Mode Cetak
            </span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setPrintMode('single')}
                className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  printMode === 'single'
                    ? 'bg-white text-slate-950 font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                1 Murid
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('batch')}
                className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  printMode === 'batch'
                    ? 'bg-white text-slate-950 font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua di Kelas ({printableStudents.length})
              </button>
            </div>
          </div>

          {printMode === 'single' && activeStudent && (
            <div className="lg:col-span-2">
              <label htmlFor="cover-student-select" className="block text-xs font-semibold text-slate-600 mb-1">
                Pilih Peserta Didik
              </label>
              <select
                id="cover-student-select"
                value={activeStudent.id}
                onChange={(e) => onSelectStudentId(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-800"
              >
                {printableStudents.map((st) => (
                  <option key={st.id} value={st.id}>
                    [{st.className}] {st.fullName} — NISN {st.nisn}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-xs font-semibold text-slate-700">Halaman dicetak:</span>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={showCover}
                onChange={(e) => setShowCover(e.target.checked)}
                className="rounded border-slate-300 text-blue-800"
              />
              Sampul Depan
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={showSchoolIdentity}
                onChange={(e) => setShowSchoolIdentity(e.target.checked)}
                className="rounded border-slate-300 text-blue-800"
              />
              Identitas Sekolah
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={showStudentIdentity}
                onChange={(e) => setShowStudentIdentity(e.target.checked)}
                className="rounded border-slate-300 text-blue-800"
              />
              Identitas Murid
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={schoolLevelLabel}
              onChange={(e) => setSchoolLevelLabel(e.target.value)}
              aria-label="Jenjang Sekolah di Sampul"
              placeholder="SEKOLAH MENENGAH KEJURUAN (SMK)"
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-blue-800"
            />
            <input
              type="text"
              value={ministryLabel}
              onChange={(e) => setMinistryLabel(e.target.value)}
              aria-label="Nama Kementerian di Sampul"
              placeholder="KEMENTERIAN PENDIDIKAN DASAR DAN MENENGAH"
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-blue-800"
            />
          </div>
        </div>

        {/* Pengaturan Tanggal Tanda Tangan Sampul */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="cover-sign-date-input"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700"
            >
              <Calendar className="w-3.5 h-3.5 text-blue-800" />
              Tanggal TTD Sampul:
            </label>
            <input
              id="cover-sign-date-input"
              type="text"
              value={coverSignDate}
              onChange={(e) => setCoverSignDate(e.target.value)}
              placeholder={`Default: ${schoolSettings.reportDate || '-'}`}
              className="w-56 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-800"
            />
            {currentMember.isAdmin && onSaveSettings && (
              <button
                type="button"
                disabled={savingCoverDate}
                onClick={handleSaveCoverDate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                {savingCoverDate ? 'Menyimpan...' : 'Simpan Tanggal'}
              </button>
            )}
          </div>

          <p className="text-xs text-slate-500">
            Kota &amp; Kepala Sekolah: {schoolSettings.reportCity || '-'} · {schoolSettings.principalName || '-'}
          </p>
        </div>
      </div>

      {!showCover && !showSchoolIdentity && !showStudentIdentity ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Centang minimal satu halaman sampul di atas untuk menampilkan pratinjau.
        </div>
      ) : (
        <div className="space-y-10 print:space-y-0">
          {targetStudents.map((st, idx) => {
            const cls = classes.find((c) => c.id === st.classId);
            const wali = cls?.homeroomMemberId
              ? members.find((m) => m.id === cls.homeroomMemberId)
              : undefined;
            return (
              <RaporCoverView
                key={st.id}
                schoolSettings={effectiveSettings}
                student={st}
                homeroomTeacherName={
                  wali?.name || schoolSettings.homeroomTeacherName
                }
                phase={cls?.phase || ''}
                major={cls?.major || ''}
                options={options}
                isLastStudent={idx === targetStudents.length - 1}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
