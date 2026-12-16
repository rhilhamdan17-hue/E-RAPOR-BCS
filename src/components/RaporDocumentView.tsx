import React, { useEffect, useState } from 'react';
import {
  Extracurricular,
  Grade,
  KokurikulerActivity,
  KokurikulerEntry,
  SchoolSettings,
  Student,
  Subject,
  buildPrintedKokurikulerRows,
  formatIndonesianBirthDate,
  formatIndonesianScore,
  normalizeSafeImageUrl,
  normalizeSubjectCategory,
  sortSubjectCategories,
} from '../types/rapor';
import { TransparentSignatureImg } from './TransparentSignatureImg';

interface RaporDocumentViewProps {
  schoolSettings: SchoolSettings;
  student: Omit<Student, 'accessCode'> & { accessCode?: string };
  subjects: Subject[];
  grades: Grade[];
  extracurriculars: Extracurricular[];
  kokurikulerActivities?: KokurikulerActivity[];
  kokurikulerEntries?: KokurikulerEntry[];
}

export const RaporDocumentView: React.FC<RaporDocumentViewProps> = ({
  schoolSettings,
  student,
  subjects,
  grades,
  extracurriculars,
  kokurikulerActivities = [],
  kokurikulerEntries = [],
}) => {
  const logoUrl = normalizeSafeImageUrl(schoolSettings.schoolLogoUrl);
  const homeroomSigUrl = normalizeSafeImageUrl(schoolSettings.homeroomSignatureUrl);
  const principalSigUrl = normalizeSafeImageUrl(schoolSettings.principalSignatureUrl);

  const [logoError, setLogoError] = useState(false);
  const [homeroomSigError, setHomeroomSigError] = useState(false);
  const [principalSigError, setPrincipalSigError] = useState(false);

  useEffect(() => setLogoError(false), [logoUrl]);
  useEffect(() => setHomeroomSigError(false), [homeroomSigUrl]);
  useEffect(() => setPrincipalSigError(false), [principalSigUrl]);

  const gradeMap = new Map<number, Grade>();
  grades
    .filter((g) => g.studentId === student.id)
    .forEach((g) => gradeMap.set(g.subjectId, g));

  const studentExtras = extracurriculars.filter((e) => e.studentId === student.id);
  const printedKokurikulerRows = buildPrintedKokurikulerRows(
    kokurikulerEntries.filter((k) => k.studentId === student.id),
    kokurikulerActivities
  );

  const subjectsByCategory = new Map<string, Subject[]>();
  for (const subj of subjects) {
    const cat = normalizeSubjectCategory(subj.category);
    if (!subjectsByCategory.has(cat)) {
      subjectsByCategory.set(cat, []);
    }
    subjectsByCategory.get(cat)!.push(subj);
  }
  const categories = sortSubjectCategories(Array.from(subjectsByCategory.keys()));
  categories.forEach((cat) => {
    subjectsByCategory.get(cat)?.sort((a, b) => a.sortOrder - b.sortOrder);
  });

  let runningIndex = 0;

  const filledGrades = subjects
    .map((s) => gradeMap.get(s.id))
    .filter((g): g is Grade => Boolean(g));
  const totalScore = filledGrades.reduce((acc, g) => acc + g.finalScore, 0);
  const averageScore =
    filledGrades.length > 0
      ? formatIndonesianScore(totalScore / filledGrades.length)
      : '0,00';

  return (
    <div className="print-only-container mx-auto max-w-[840px] bg-white text-slate-950 border border-slate-300 p-8 sm:p-10 text-[13px] leading-relaxed">
      {/* Kop / Header Resmi */}
      <div className="border-b-2 border-slate-900 pb-4 mb-6 flex items-center justify-center gap-4">
        {logoUrl && !logoError && (
          <img
            src={logoUrl}
            alt={`Logo ${schoolSettings.schoolName}`}
            onError={() => setLogoError(true)}
            referrerPolicy="no-referrer"
            className="w-16 h-16 object-contain shrink-0"
          />
        )}
        <div className="text-center">
          <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-slate-600">
            Laporan Hasil Belajar Peserta Didik
          </p>
          <h2 className="text-xl font-bold tracking-tight text-slate-950 mt-0.5">
            {schoolSettings.schoolName}
          </h2>
          <p className="text-xs text-slate-700 mt-0.5">
            NPSN: <span className="font-mono">{schoolSettings.npsn}</span> · {schoolSettings.address}
          </p>
        </div>
      </div>

      {/* Identitas Peserta Didik */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 mb-6 text-[12.5px]">
        <div className="space-y-1">
          <div className="grid grid-cols-[130px_10px_1fr]">
            <span className="text-slate-600">Nama Peserta Didik</span>
            <span>:</span>
            <span className="font-semibold text-slate-950">{student.fullName}</span>
          </div>
          <div className="grid grid-cols-[130px_10px_1fr]">
            <span className="text-slate-600">NIS / NISN</span>
            <span>:</span>
            <span className="font-mono tabular-nums">
              {student.nis} / {student.nisn}
            </span>
          </div>
          <div className="grid grid-cols-[130px_10px_1fr]">
            <span className="text-slate-600">Tempat, Tgl Lahir</span>
            <span>:</span>
            <span>
              {student.birthPlace}, {formatIndonesianBirthDate(student.birthDate)}
            </span>
          </div>
          <div className="grid grid-cols-[130px_10px_1fr]">
            <span className="text-slate-600">Sekolah</span>
            <span>:</span>
            <span>{schoolSettings.schoolName}</span>
          </div>
        </div>

        <div className="space-y-1">
          <div className="grid grid-cols-[130px_10px_1fr]">
            <span className="text-slate-600">Kelas / Fase</span>
            <span>:</span>
            <span className="font-semibold">
              {student.className || '-'}
              {schoolSettings.phase ? ` / ${schoolSettings.phase}` : ''}
            </span>
          </div>
          {schoolSettings.majorName && (
            <div className="grid grid-cols-[130px_10px_1fr]">
              <span className="text-slate-600">Konsentrasi Keahlian</span>
              <span>:</span>
              <span className="font-semibold text-slate-950">{schoolSettings.majorName}</span>
            </div>
          )}
          <div className="grid grid-cols-[130px_10px_1fr]">
            <span className="text-slate-600">Semester</span>
            <span>:</span>
            <span>{schoolSettings.semester}</span>
          </div>
          <div className="grid grid-cols-[130px_10px_1fr]">
            <span className="text-slate-600">Tahun Pelajaran</span>
            <span>:</span>
            <span className="font-mono tabular-nums">{schoolSettings.academicYear}</span>
          </div>
          <div className="grid grid-cols-[130px_10px_1fr]">
            <span className="text-slate-600">Orang Tua / Wali</span>
            <span>:</span>
            <span>{student.parentName}</span>
          </div>
        </div>
      </div>

      {/* A. Nilai Akademik & Capaian Kompetensi */}
      <div className="mb-6">
        <h3 className="text-sm font-bold text-slate-950 mb-2.5">
          A. Nilai Akademik dan Capaian Kompetensi
        </h3>
        <table className="w-full border-collapse border border-slate-800 text-[12px]">
          <thead>
            <tr className="bg-slate-100 text-slate-900">
              <th className="border border-slate-800 px-2.5 py-2 text-center w-10">No</th>
              <th className="border border-slate-800 px-3 py-2 text-left w-[220px]">
                Mata Pelajaran
              </th>
              <th className="border border-slate-800 px-2.5 py-2 text-center w-20">
                Nilai Akhir
              </th>
              <th className="border border-slate-800 px-2 py-2 text-center w-16">
                Predikat
              </th>
              <th className="border border-slate-800 px-3 py-2 text-left">
                Capaian Kompetensi
              </th>
            </tr>
          </thead>
          <tbody>
            {categories.map((cat) => (
              <React.Fragment key={cat}>
                <tr className="bg-slate-50">
                  <td
                    colSpan={5}
                    className="border border-slate-800 px-3 py-1.5 font-semibold text-slate-800"
                  >
                    {cat}
                  </td>
                </tr>
                {(subjectsByCategory.get(cat) ?? []).map((subj) => {
                  runningIndex += 1;
                  const g = gradeMap.get(subj.id);
                  return (
                    <tr key={subj.id} className="avoid-break align-top">
                      <td className="border border-slate-800 px-2.5 py-2 text-center tabular-nums">
                        {runningIndex}
                      </td>
                      <td className="border border-slate-800 px-3 py-2 font-medium text-slate-900">
                        {subj.name}
                        <div className="text-[11px] text-slate-500 font-normal mt-0.5">
                          KKTP: <span className="tabular-nums">{subj.kktp}</span>
                        </div>
                      </td>
                      <td className="border border-slate-800 px-2.5 py-2 text-center font-mono font-semibold tabular-nums text-sm">
                        {g ? formatIndonesianScore(g.finalScore) : '-'}
                      </td>
                      <td className="border border-slate-800 px-2 py-2 text-center font-semibold">
                        {g ? g.predicate : '-'}
                      </td>
                      <td className="border border-slate-800 px-3 py-2 text-[11.5px] leading-snug text-slate-800">
                        {g ? (
                          <div className="space-y-1.5">
                            {g.competencyAchieved && <p>{g.competencyAchieved}</p>}
                            {g.competencyNeedsHelp && (
                              <p className="text-slate-600">{g.competencyNeedsHelp}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Nilai belum diinput.</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </React.Fragment>
            ))}
            <tr className="bg-slate-50 font-semibold">
              <td colSpan={2} className="border border-slate-800 px-3 py-2 text-right">
                Jumlah / Rata-Rata Nilai
              </td>
              <td className="border border-slate-800 px-2.5 py-2 text-center font-mono tabular-nums">
                {formatIndonesianScore(totalScore)}
              </td>
              <td colSpan={2} className="border border-slate-800 px-3 py-2 font-mono tabular-nums">
                Rata-rata: {averageScore}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* B. Kokurikuler */}
      <div className="mb-6 avoid-break">
        <h3 className="text-sm font-bold text-slate-950 mb-2">B. Kokurikuler</h3>
        <table className="w-full border-collapse border border-slate-800 text-[12px]">
          <thead>
            <tr className="bg-slate-100 text-slate-900">
              <th className="border border-slate-800 px-2.5 py-1.5 text-center w-10">No</th>
              <th className="border border-slate-800 px-3 py-1.5 text-left w-[200px]">
                Bentuk Kegiatan
              </th>
              <th className="border border-slate-800 px-3 py-1.5 text-left w-[170px]">
                Kegiatan / Tema
              </th>
              <th className="border border-slate-800 px-3 py-1.5 text-center w-24">Predikat</th>
              <th className="border border-slate-800 px-3 py-1.5 text-left">Keterangan</th>
            </tr>
          </thead>
          <tbody>
            {printedKokurikulerRows.length > 0 ? (
              printedKokurikulerRows.map((row, idx) => (
                <tr key={`${row.activityForm}-${idx}`} className="align-top">
                  <td className="border border-slate-800 px-2.5 py-1.5 text-center tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-800 px-3 py-1.5 font-medium text-slate-900">
                    {row.activityForm}
                  </td>
                  <td className="border border-slate-800 px-3 py-1.5 text-slate-800">
                    {row.activityName}
                  </td>
                  <td className="border border-slate-800 px-3 py-1.5 text-center font-semibold">
                    {row.predicate}
                  </td>
                  <td className="border border-slate-800 px-3 py-1.5 text-[11.5px] leading-snug text-slate-800">
                    {row.description}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="border border-slate-800 px-3 py-2 text-slate-500 text-center">
                  Belum ada kegiatan kokurikuler yang dipilih pada semester ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* C. Ekstrakurikuler */}
      <div className="mb-6 avoid-break">
        <h3 className="text-sm font-bold text-slate-950 mb-2">C. Kegiatan Ekstrakurikuler</h3>
        <table className="w-full border-collapse border border-slate-800 text-[12px]">
          <thead>
            <tr className="bg-slate-100 text-slate-900">
              <th className="border border-slate-800 px-2.5 py-1.5 text-center w-10">No</th>
              <th className="border border-slate-800 px-3 py-1.5 text-left w-[220px]">
                Kegiatan Ekstrakurikuler
              </th>
              <th className="border border-slate-800 px-3 py-1.5 text-center w-28">Predikat</th>
              <th className="border border-slate-800 px-3 py-1.5 text-left">Keterangan</th>
            </tr>
          </thead>
          <tbody>
            {studentExtras.length > 0 ? (
              studentExtras.map((ext, idx) => (
                <tr key={idx}>
                  <td className="border border-slate-800 px-2.5 py-1.5 text-center tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-800 px-3 py-1.5 font-medium">
                    {ext.activityName}
                  </td>
                  <td className="border border-slate-800 px-3 py-1.5 text-center">
                    {ext.predicate}
                  </td>
                  <td className="border border-slate-800 px-3 py-1.5">{ext.description}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="border border-slate-800 px-3 py-2 text-slate-500 text-center">
                  Tidak ada catatan kegiatan ekstrakurikuler pada semester ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* D. Ketidakhadiran & E. Catatan Wali Kelas */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 mb-6 avoid-break">
        <div className="sm:col-span-5">
          <h3 className="text-sm font-bold text-slate-950 mb-2">D. Ketidakhadiran</h3>
          <table className="w-full border-collapse border border-slate-800 text-[12px]">
            <tbody>
              <tr>
                <td className="border border-slate-800 px-3 py-1.5 w-3/5">Sakit</td>
                <td className="border border-slate-800 px-3 py-1.5 text-right font-mono tabular-nums">
                  {student.sickDays} hari
                </td>
              </tr>
              <tr>
                <td className="border border-slate-800 px-3 py-1.5">Izin</td>
                <td className="border border-slate-800 px-3 py-1.5 text-right font-mono tabular-nums">
                  {student.permitDays} hari
                </td>
              </tr>
              <tr>
                <td className="border border-slate-800 px-3 py-1.5">Tanpa Keterangan</td>
                <td className="border border-slate-800 px-3 py-1.5 text-right font-mono tabular-nums">
                  {student.absentDays} hari
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="sm:col-span-7">
          <h3 className="text-sm font-bold text-slate-950 mb-2">E. Catatan Wali Kelas</h3>
          <div className="border border-slate-800 p-3 min-h-[84px] text-[12px] flex flex-col justify-between">
            <p className="text-slate-800">
              {student.homeroomNote ||
                'Peserta didik mengikuti kegiatan pembelajaran dengan baik.'}
            </p>
            {schoolSettings.semester === 'Genap' && student.promotionStatus && (
              <p className="mt-2 pt-2 border-t border-slate-300 font-semibold text-slate-950">
                Keputusan: {student.promotionStatus}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Tanggapan Orang Tua */}
      <div className="mb-8 avoid-break">
        <h3 className="text-sm font-bold text-slate-950 mb-2">F. Tanggapan Orang Tua / Wali</h3>
        <div className="border border-slate-800 h-14 p-2.5 text-[11px] text-slate-400">
          (Diisi oleh orang tua / wali peserta didik)
        </div>
      </div>

      {/* Blok Tanda Tangan: Orang Tua/Wali di margin kiri tabel, Wali Kelas di margin kanan tabel (teks align left), Mengetahui Kepala Sekolah di tengah bawah */}
      <div className="pt-2 text-[12px] avoid-break space-y-8">
        <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-8 text-left">
          <div className="w-56 flex flex-col justify-between min-h-[125px] text-left">
            <div>
              <p className="text-slate-600">&nbsp;</p>
              <p className="font-medium text-slate-900">Orang Tua / Wali,</p>
            </div>
            <div>
              <div className="h-14 my-1" />
              <p className="font-semibold text-slate-950 border-b border-slate-800 inline-block min-w-[180px] pb-0.5">
                {student.parentName || '\u00A0'}
              </p>
              <p className="text-[11px] text-transparent select-none mt-0.5" aria-hidden="true">
                &nbsp;
              </p>
            </div>
          </div>

          <div className="w-56 flex flex-col justify-between min-h-[125px] text-left">
            <div>
              <p className="text-slate-700">
                {schoolSettings.reportCity}, {schoolSettings.reportDate}
              </p>
              <p className="font-medium text-slate-900">Wali Kelas,</p>
            </div>
            <div>
              {homeroomSigUrl && !homeroomSigError ? (
                <div className="h-14 flex items-center justify-start my-1">
                  <img
                    src={homeroomSigUrl}
                    alt={`Tanda tangan ${schoolSettings.homeroomTeacherName}`}
                    onError={() => setHomeroomSigError(true)}
                    referrerPolicy="no-referrer"
                    className="max-h-14 max-w-[160px] object-contain"
                  />
                </div>
              ) : (
                <div className="h-14 my-1" />
              )}
              <p className="font-semibold text-slate-950 underline underline-offset-4">
                {schoolSettings.homeroomTeacherName}
              </p>
              <p className="text-[11px] font-mono text-slate-700 mt-0.5">
                NUPTK. {schoolSettings.homeroomTeacherNip}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center text-center">
          <p className="text-slate-700">Mengetahui,</p>
          <div className="relative flex flex-col items-center">
            <p className="relative z-0 font-medium text-slate-900">Kepala Sekolah,</p>
            <div className="h-14" />
            <p className="relative z-0 font-semibold text-slate-950 underline underline-offset-4">
              {schoolSettings.principalName}
            </p>
            <p className="relative z-0 text-[11px] font-mono text-slate-700 mt-0.5">
              NUPTK. {schoolSettings.principalNip}
            </p>
            {principalSigUrl && !principalSigError && (
              <TransparentSignatureImg
                src={principalSigUrl}
                alt={`Tanda tangan ${schoolSettings.principalName}`}
                onError={() => setPrincipalSigError(true)}
                className="pointer-events-none absolute top-1 left-1/2 -translate-x-[58%] h-24 w-auto max-w-[230px] object-contain z-20"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
