import React, { useEffect, useState } from 'react';
import {
  SchoolSettings,
  Student,
  formatIndonesianBirthDate,
  normalizeSafeImageUrl,
} from '../types/rapor';
import { TransparentSignatureImg } from './TransparentSignatureImg';

export interface CoverRenderOptions {
  showCover: boolean;
  showSchoolIdentity: boolean;
  showStudentIdentity: boolean;
  schoolLevelLabel: string;
  ministryLabel: string;
}

interface RaporCoverViewProps {
  schoolSettings: SchoolSettings;
  student: Student;
  homeroomTeacherName: string;
  phase: string;
  major?: string;
  options: CoverRenderOptions;
  isLastStudent?: boolean;
}

const TutWuriEmblem: React.FC = () => (
  <svg
    viewBox="0 0 120 120"
    className="w-24 h-24 mx-auto text-slate-900"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="Lambang Pendidikan Indonesia"
  >
    <path
      d="M60 10L103 34V66C103 88.5 84.5 104.5 60 112C35.5 104.5 17 88.5 17 66V34L60 10Z"
      stroke="currentColor"
      strokeWidth="3"
      fill="none"
    />
    <path
      d="M60 18L95 37.5V65C95 83.5 79.5 96.8 60 103.5C40.5 96.8 25 83.5 25 65V37.5L60 18Z"
      stroke="currentColor"
      strokeWidth="1.5"
      fill="none"
    />
    <circle cx="60" cy="48" r="10" stroke="currentColor" strokeWidth="2.5" />
    <path
      d="M36 74C42 63 52 59 60 66C68 59 78 63 84 74"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <path
      d="M44 84C49 78 55 76 60 80C65 76 71 78 76 84"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path
      d="M60 28V35M42 35L46 40M78 35L74 40"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

export const RaporCoverView: React.FC<RaporCoverViewProps> = ({
  schoolSettings,
  student,
  homeroomTeacherName,
  phase,
  major,
  options,
  isLastStudent = true,
}) => {
  const logoUrl = normalizeSafeImageUrl(schoolSettings.schoolLogoUrl);
  const coverCity = schoolSettings.reportCity;
  const coverDate = schoolSettings.coverSignDate?.trim() || schoolSettings.reportDate;
  const coverSignerTitle = 'Kepala Sekolah,';
  const coverPrincipalName = schoolSettings.principalName;
  const coverPrincipalNip = schoolSettings.principalNip;
  const principalSigUrl = normalizeSafeImageUrl(schoolSettings.principalSignatureUrl);

  const [logoError, setLogoError] = useState(false);
  const [principalSigError, setPrincipalSigError] = useState(false);

  useEffect(() => setLogoError(false), [logoUrl]);
  useEffect(() => setPrincipalSigError(false), [principalSigUrl]);

  const genderLabel = student.gender === 'P' ? 'Perempuan' : 'Laki-laki';

  const pages: Array<'cover' | 'school' | 'student'> = [];
  if (options.showCover) pages.push('cover');
  if (options.showSchoolIdentity) pages.push('school');
  if (options.showStudentIdentity) pages.push('student');

  return (
    <div className="space-y-8 print:space-y-0">
      {pages.map((pageKey, pageIdx) => {
        const shouldBreak = !(isLastStudent && pageIdx === pages.length - 1);
        const breakClass = shouldBreak ? 'page-break' : '';

        if (pageKey === 'cover') {
          return (
            <div
              key={`${student.id}-cover`}
              className={`print-only-container cover-a4-page mx-auto max-w-[840px] bg-white text-slate-950 border border-slate-300 p-6 sm:p-8 ${breakClass}`}
            >
              <div className="border-[3px] border-slate-900 p-1.5 min-h-[1000px] flex flex-col">
                <div className="border border-slate-900 px-8 py-12 flex-1 flex flex-col justify-between text-center">
                  {/* Top Emblem / Logo Sekolah & Judul */}
                  <div className="space-y-6 pt-4">
                    {logoUrl && !logoError ? (
                      <img
                        src={logoUrl}
                        alt={`Logo ${schoolSettings.schoolName}`}
                        onError={() => setLogoError(true)}
                        referrerPolicy="no-referrer"
                        className="w-24 h-24 mx-auto object-contain"
                      />
                    ) : (
                      <TutWuriEmblem />
                    )}
                    <div className="space-y-2 pt-2">
                      <h2 className="text-2xl font-bold tracking-wider uppercase text-slate-950">
                        RAPOR
                      </h2>
                      <p className="text-lg font-bold tracking-wide uppercase text-slate-900">
                        PESERTA DIDIK
                      </p>
                      <p className="text-base font-bold tracking-wide uppercase text-slate-900">
                        {options.schoolLevelLabel}
                      </p>
                      <p className="text-xs font-semibold tracking-[0.18em] uppercase text-slate-600 pt-1">
                        Kurikulum Merdeka
                      </p>
                    </div>
                  </div>

                  {/* Nama Sekolah Singkat */}
                  <div className="py-4">
                    <p className="text-base font-bold uppercase text-slate-950">
                      {schoolSettings.schoolName}
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      NPSN: <span className="font-mono">{schoolSettings.npsn}</span>
                    </p>
                  </div>

                  {/* Kotak Nama Murid & NISN */}
                  <div className="max-w-md w-full mx-auto space-y-5 my-4">
                    <div>
                      <p className="text-xs font-semibold tracking-wider uppercase text-slate-700 mb-2">
                        Nama Peserta Didik :
                      </p>
                      <div className="border-2 border-slate-900 px-5 py-3.5 text-base font-bold uppercase tracking-wide text-slate-950">
                        {student.fullName}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold tracking-wider uppercase text-slate-700 mb-2">
                        NIS / NISN :
                      </p>
                      <div className="border-2 border-slate-900 px-5 py-3 text-sm font-mono font-bold tracking-wider tabular-nums text-slate-950">
                        {student.nis} / {student.nisn}
                      </div>
                    </div>
                  </div>

                  {/* Bawah Kementerian */}
                  <div className="pt-8 pb-2 space-y-1">
                    <p className="text-sm font-bold uppercase tracking-wide text-slate-950">
                      {options.ministryLabel}
                    </p>
                    <p className="text-sm font-bold uppercase tracking-wider text-slate-950">
                      REPUBLIK INDONESIA
                    </p>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        if (pageKey === 'school') {
          return (
            <div
              key={`${student.id}-school`}
              className={`print-only-container cover-a4-page mx-auto max-w-[840px] bg-white text-slate-950 border border-slate-300 p-8 sm:p-12 ${breakClass}`}
            >
              <div className="min-h-[960px] flex flex-col justify-between">
                <div>
                  <div className="text-center border-b-2 border-slate-900 pb-4 mb-8">
                    <h2 className="text-lg font-bold tracking-wide uppercase text-slate-950">
                      RAPOR PESERTA DIDIK
                    </h2>
                    <p className="text-sm font-bold uppercase text-slate-800 mt-1">
                      {options.schoolLevelLabel}
                    </p>
                  </div>

                  <h3 className="text-sm font-bold uppercase tracking-wide text-slate-950 mb-5">
                    Identitas Satuan Pendidikan
                  </h3>

                  <table className="w-full text-[13.5px] leading-relaxed border-collapse">
                    <tbody className="divide-y divide-slate-200">
                      <tr>
                        <td className="py-3 w-8 text-slate-600 tabular-nums">1.</td>
                        <td className="py-3 w-56 text-slate-700">Nama Sekolah</td>
                        <td className="py-3 w-5">:</td>
                        <td className="py-3 font-semibold text-slate-950">
                          {schoolSettings.schoolName}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 text-slate-600 tabular-nums">2.</td>
                        <td className="py-3 text-slate-700">NPSN</td>
                        <td className="py-3">:</td>
                        <td className="py-3 font-mono tabular-nums text-slate-950">
                          {schoolSettings.npsn || '-'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 text-slate-600 tabular-nums">3.</td>
                        <td className="py-3 text-slate-700">Alamat Sekolah</td>
                        <td className="py-3">:</td>
                        <td className="py-3 text-slate-950">
                          {schoolSettings.address || '-'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 text-slate-600 tabular-nums">4.</td>
                        <td className="py-3 text-slate-700">Kabupaten / Kota</td>
                        <td className="py-3">:</td>
                        <td className="py-3 text-slate-950">
                          {schoolSettings.reportCity || '-'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 text-slate-600 tabular-nums">5.</td>
                        <td className="py-3 text-slate-700">Tahun Pelajaran</td>
                        <td className="py-3">:</td>
                        <td className="py-3 font-mono tabular-nums text-slate-950">
                          {schoolSettings.academicYear}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 text-slate-600 tabular-nums">6.</td>
                        <td className="py-3 text-slate-700">Semester / Kurikulum</td>
                        <td className="py-3">:</td>
                        <td className="py-3 text-slate-950">
                          Semester {schoolSettings.semester} / Kurikulum Merdeka
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 text-slate-600 tabular-nums">7.</td>
                        <td className="py-3 text-slate-700">Kepala Sekolah</td>
                        <td className="py-3">:</td>
                        <td className="py-3 font-semibold text-slate-950">
                          {schoolSettings.principalName}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 text-slate-600 tabular-nums">8.</td>
                        <td className="py-3 text-slate-700">NUPTK Kepala Sekolah</td>
                        <td className="py-3">:</td>
                        <td className="py-3 font-mono tabular-nums text-slate-950">
                          {schoolSettings.principalNip || '-'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="pt-10 flex justify-end text-[13px]">
                  <div className="w-72">
                    <p className="text-slate-700">
                      {coverCity}, {coverDate}
                    </p>
                    <div className="relative">
                      <p className="relative z-0 font-medium text-slate-950">{coverSignerTitle}</p>
                      <div className="h-16" />
                      <p className="relative z-0 font-semibold text-slate-950 underline underline-offset-4">
                        {coverPrincipalName}
                      </p>
                      <p className="relative z-0 text-xs font-mono text-slate-700 mt-0.5">
                        NUPTK. {coverPrincipalNip}
                      </p>
                      {principalSigUrl && !principalSigError && (
                        <TransparentSignatureImg
                          src={principalSigUrl}
                          alt={`Tanda tangan ${coverPrincipalName}`}
                          onError={() => setPrincipalSigError(true)}
                          className="pointer-events-none absolute top-0 -left-10 h-28 w-auto max-w-[250px] object-contain z-20"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // Page 3: Keterangan Tentang Diri Peserta Didik
        return (
          <div
            key={`${student.id}-student`}
            className={`print-only-container cover-a4-page mx-auto max-w-[840px] bg-white text-slate-950 border border-slate-300 p-8 sm:p-12 ${breakClass}`}
          >
            <div className="min-h-[960px] flex flex-col justify-between">
              <div>
                <div className="text-center border-b-2 border-slate-900 pb-4 mb-8">
                  <h2 className="text-lg font-bold tracking-wide uppercase text-slate-950">
                    Keterangan Tentang Diri Peserta Didik
                  </h2>
                </div>

                <table className="w-full text-[13px] leading-relaxed border-collapse">
                  <tbody className="divide-y divide-slate-200">
                    {(
                      [
                        {
                          label: 'Nama Peserta Didik (Lengkap)',
                          value: student.fullName,
                          cls: 'font-semibold text-slate-950',
                        },
                        {
                          label: 'Nomor Induk / NISN',
                          value: `${student.nis} / ${student.nisn}`,
                          cls: 'font-mono tabular-nums text-slate-950',
                        },
                        {
                          label: 'Tempat, Tanggal Lahir',
                          value: `${student.birthPlace}, ${formatIndonesianBirthDate(student.birthDate)}`,
                          cls: 'text-slate-950',
                        },
                        { label: 'Jenis Kelamin', value: genderLabel, cls: 'text-slate-950' },
                        { label: 'Agama', value: student.religion, cls: 'text-slate-950' },
                        {
                          label: 'Kelas / Fase Saat Ini',
                          value: `Kelas ${student.className} (${phase})`,
                          cls: 'font-medium text-slate-950',
                        },
                        ...(major
                          ? [
                              {
                                label: 'Konsentrasi Keahlian',
                                value: major,
                                cls: 'font-medium text-slate-950',
                              },
                            ]
                          : []),
                        {
                          label: 'Alamat Peserta Didik',
                          value: student.address || '-',
                          cls: 'text-slate-950',
                        },
                        {
                          label: 'Nama Orang Tua / Wali',
                          value: student.parentName || '-',
                          cls: 'font-medium text-slate-950',
                        },
                        {
                          label: 'Alamat Orang Tua / Wali',
                          value: student.address || '-',
                          cls: 'text-slate-950',
                        },
                        { label: 'Wali Kelas', value: homeroomTeacherName, cls: 'text-slate-950' },
                      ] as const
                    ).map((row, idx) => (
                      <tr key={row.label}>
                        <td className="py-2.5 w-8 text-slate-600 tabular-nums">{idx + 1}.</td>
                        <td className="py-2.5 w-60 text-slate-700">{row.label}</td>
                        <td className="py-2.5 w-5">:</td>
                        <td className={`py-2.5 ${row.cls}`}>{row.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pas Foto 3x4 + Tanda Tangan Kepala Sekolah */}
              <div className="pt-10 flex items-end justify-between gap-8 text-[13px] avoid-break">
                <div className="pl-12">
                  <div className="w-[110px] h-[145px] border border-slate-800 flex flex-col items-center justify-center text-center text-[11px] text-slate-500">
                    <span>Pas Foto</span>
                    <span>3 × 4 cm</span>
                  </div>
                </div>

                <div className="w-72">
                  <p className="text-slate-700">
                    {coverCity}, {coverDate}
                  </p>
                  <div className="relative">
                    <p className="relative z-0 font-medium text-slate-950">{coverSignerTitle}</p>
                    <div className="h-16" />
                    <p className="relative z-0 font-semibold text-slate-950 underline underline-offset-4">
                      {coverPrincipalName}
                    </p>
                    <p className="relative z-0 text-xs font-mono text-slate-700 mt-0.5">
                      NUPTK. {coverPrincipalNip}
                    </p>
                    {principalSigUrl && !principalSigError && (
                      <TransparentSignatureImg
                        src={principalSigUrl}
                        alt={`Tanda tangan ${coverPrincipalName}`}
                        onError={() => setPrincipalSigError(true)}
                        className="pointer-events-none absolute top-0 -left-10 h-28 w-auto max-w-[250px] object-contain z-20"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
