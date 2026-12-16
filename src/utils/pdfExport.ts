import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Extracurricular,
  Grade,
  KokurikulerActivity,
  KokurikulerEntry,
  SchoolClass,
  SchoolMember,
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
import type { CoverRenderOptions } from '../components/RaporCoverView';

interface LoadedImage {
  dataUrl: string;
  width: number;
  height: number;
}

async function fetchImageAsPngDataUrl(
  rawUrl?: string | null,
  removeWhiteBg = false
): Promise<LoadedImage | null> {
  const safeUrl = normalizeSafeImageUrl(rawUrl);
  if (!safeUrl) return null;

  try {
    const res = await fetch(safeUrl);
    if (!res.ok) return null;
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Image load failed'));
        image.src = objUrl;
      });
      const canvas = document.createElement('canvas');
      const maxDim = 600;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      canvas.width = Math.max(1, Math.round((img.naturalWidth || 100) * scale));
      canvas.height = Math.max(1, Math.round((img.naturalHeight || 100) * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      if (removeWhiteBg) {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imageData.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          if (r > 235 && g > 235 && b > 235) {
            d[i + 3] = 0;
          } else if (r > 210 && g > 210 && b > 210) {
            const avg = (r + g + b) / 3;
            const factor = Math.max(0, Math.min(1, (245 - avg) / 35));
            d[i + 3] = Math.round(d[i + 3] * factor);
          }
        }
        ctx.putImageData(imageData, 0, 0);
      }

      return {
        dataUrl: canvas.toDataURL('image/png'),
        width: canvas.width,
        height: canvas.height,
      };
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  } catch {
    return null;
  }
}

function fitDimensions(
  img: LoadedImage,
  maxW: number,
  maxH: number
): { w: number; h: number } {
  const ratio = Math.min(maxW / img.width, maxH / img.height);
  return {
    w: img.width * ratio,
    h: img.height * ratio,
  };
}

function sanitizeFileNamePart(str: string): string {
  return (str || 'Rapor').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Rapor';
}

function drawUnderlinedText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  options?: { align?: 'left' | 'center' | 'right'; minWidth?: number }
) {
  const align = options?.align ?? 'left';
  doc.text(text, x, y, { align });
  const textWidth = Math.max(doc.getTextWidth(text), options?.minWidth ?? 0);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.3);
  if (align === 'center') {
    doc.line(x - textWidth / 2, y + 1.2, x + textWidth / 2, y + 1.2);
  } else if (align === 'right') {
    doc.line(x - textWidth, y + 1.2, x, y + 1.2);
  } else {
    doc.line(x, y + 1.2, x + textWidth, y + 1.2);
  }
}

export async function exportRaporToPdf(params: {
  schoolSettings: SchoolSettings;
  student: Omit<Student, 'accessCode'> & { accessCode?: string };
  subjects: Subject[];
  grades: Grade[];
  extracurriculars: Extracurricular[];
  kokurikulerActivities?: KokurikulerActivity[];
  kokurikulerEntries?: KokurikulerEntry[];
}): Promise<string> {
  const {
    schoolSettings,
    student,
    subjects,
    grades,
    extracurriculars,
    kokurikulerActivities = [],
    kokurikulerEntries = [],
  } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const [logoImg, homeroomSigImg, principalSigImg] = await Promise.all([
    fetchImageAsPngDataUrl(schoolSettings.schoolLogoUrl),
    fetchImageAsPngDataUrl(schoolSettings.homeroomSignatureUrl, true),
    fetchImageAsPngDataUrl(schoolSettings.principalSignatureUrl, true),
  ]);

  const marginX = 14;
  const pageWidth = 210;
  const contentWidth = pageWidth - marginX * 2;
  let y = 14;

  // Kop Surat
  if (logoImg) {
    const dim = fitDimensions(logoImg, 18, 18);
    doc.addImage(logoImg.dataUrl, 'PNG', marginX + 2, y, dim.w, dim.h);
  }

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('LAPORAN HASIL BELAJAR PESERTA DIDIK', pageWidth / 2, y + 4, { align: 'center' });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13.5);
  doc.text(schoolSettings.schoolName || 'Sekolah', pageWidth / 2, y + 10, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `NPSN: ${schoolSettings.npsn || '-'} · ${schoolSettings.address || '-'}`,
    pageWidth / 2,
    y + 15,
    { align: 'center', maxWidth: contentWidth - (logoImg ? 40 : 0) }
  );

  y += 20;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 6;

  // Identitas Murid (2 Kolom)
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);

  const leftRows: Array<[string, string]> = [
    ['Nama Peserta Didik', student.fullName],
    ['NIS / NISN', `${student.nis} / ${student.nisn}`],
    ['Tempat, Tgl Lahir', `${student.birthPlace}, ${formatIndonesianBirthDate(student.birthDate)}`],
    ['Sekolah', schoolSettings.schoolName],
  ];

  const rightRows: Array<[string, string]> = [
    [
      'Kelas / Fase',
      schoolSettings.phase
        ? `${student.className || '-'} / ${schoolSettings.phase}`
        : student.className || '-',
    ],
    ...(schoolSettings.majorName
      ? ([['Konsentrasi Keahlian', schoolSettings.majorName]] as Array<[string, string]>)
      : []),
    ['Semester', schoolSettings.semester],
    ['Tahun Pelajaran', schoolSettings.academicYear],
    ['Orang Tua / Wali', student.parentName || '-'],
  ];

  const colLeftX = marginX;
  const colRightX = 112;
  const totalIdentityRows = Math.max(leftRows.length, rightRows.length);

  for (let i = 0; i < totalIdentityRows; i++) {
    const rowY = y + i * 5.2;
    if (leftRows[i]) {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(leftRows[i][0], colLeftX, rowY);
      doc.text(':', colLeftX + 33, rowY);
      doc.setFont('helvetica', i === 0 ? 'bold' : 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(leftRows[i][1] || '-', colLeftX + 36, rowY, { maxWidth: 58 });
    }

    if (rightRows[i]) {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(rightRows[i][0], colRightX, rowY);
      doc.text(':', colRightX + 33, rowY);
      doc.setFont('helvetica', i === 0 ? 'bold' : 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(rightRows[i][1] || '-', colRightX + 36, rowY, { maxWidth: 49 });
    }
  }

  y += totalIdentityRows * 5.2 + 4.2;

  // A. Nilai Akademik
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('A. Nilai Akademik dan Capaian Kompetensi', marginX, y);
  y += 2.5;

  const gradeMap = new Map<number, Grade>();
  grades.filter((g) => g.studentId === student.id).forEach((g) => gradeMap.set(g.subjectId, g));

  const subjectsByCat = new Map<string, Subject[]>();
  for (const subj of subjects) {
    const cat = normalizeSubjectCategory(subj.category);
    if (!subjectsByCat.has(cat)) {
      subjectsByCat.set(cat, []);
    }
    subjectsByCat.get(cat)!.push(subj);
  }
  const categories = sortSubjectCategories(Array.from(subjectsByCat.keys()));
  categories.forEach((cat) => {
    subjectsByCat.get(cat)?.sort((a, b) => a.sortOrder - b.sortOrder);
  });

  const academicBody: Array<Array<string | { content: string; colSpan?: number; styles?: Record<string, unknown> }>> = [];
  let idx = 0;

  for (const cat of categories) {
    academicBody.push([
      {
        content: cat,
        colSpan: 5,
        styles: { fillColor: [248, 250, 252], fontStyle: 'bold', textColor: [30, 41, 59] },
      },
    ]);
    for (const subj of subjectsByCat.get(cat) ?? []) {
      idx += 1;
      const g = gradeMap.get(subj.id);
      const descParts: string[] = [];
      if (g?.competencyAchieved) descParts.push(g.competencyAchieved);
      if (g?.competencyNeedsHelp) descParts.push(g.competencyNeedsHelp);
      const descText = g ? descParts.join('\n\n') : 'Nilai belum diinput.';

      academicBody.push([
        String(idx),
        `${subj.name}\nKKTP: ${subj.kktp}`,
        g ? formatIndonesianScore(g.finalScore) : '-',
        g ? g.predicate : '-',
        descText,
      ]);
    }
  }

  const filledGrades = subjects.map((s) => gradeMap.get(s.id)).filter((g): g is Grade => Boolean(g));
  const totalScore = filledGrades.reduce((sum, g) => sum + g.finalScore, 0);
  const avgScore =
    filledGrades.length > 0 ? formatIndonesianScore(totalScore / filledGrades.length) : '0,00';

  academicBody.push([
    {
      content: 'Jumlah / Rata-Rata Nilai',
      colSpan: 2,
      styles: { halign: 'right', fontStyle: 'bold', fillColor: [248, 250, 252] },
    },
    {
      content: formatIndonesianScore(totalScore),
      styles: { halign: 'center', fontStyle: 'bold', fillColor: [248, 250, 252] },
    },
    {
      content: `Rata-rata: ${avgScore}`,
      colSpan: 2,
      styles: { halign: 'left', fontStyle: 'bold', fillColor: [248, 250, 252] },
    },
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['No', 'Mata Pelajaran', 'Nilai Akhir', 'Predikat', 'Capaian Kompetensi']],
    body: academicBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 2.2,
      lineColor: [30, 41, 59],
      lineWidth: 0.25,
      textColor: [15, 23, 42],
      valign: 'top',
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 44, halign: 'left' },
      2: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 'auto', halign: 'left' },
    },
  });

  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 6;

  // B. Kokurikuler (3 Bentuk Kegiatan)
  if (y > 240) {
    doc.addPage();
    y = 15;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('B. Kokurikuler', marginX, y);
  y += 2.5;

  const printedKokurikulerRows = buildPrintedKokurikulerRows(
    kokurikulerEntries.filter((k) => k.studentId === student.id),
    kokurikulerActivities
  );
  const kokurikulerBody =
    printedKokurikulerRows.length > 0
      ? printedKokurikulerRows.map((row, i) => [
          String(i + 1),
          row.activityForm,
          row.activityName,
          row.predicate,
          row.description,
        ])
      : [
          [
            {
              content: 'Belum ada kegiatan kokurikuler yang dipilih pada semester ini.',
              colSpan: 5,
              styles: { halign: 'center', textColor: [100, 116, 139] },
            },
          ],
        ];

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['No', 'Bentuk Kegiatan', 'Kegiatan / Tema', 'Predikat', 'Keterangan']],
    body: kokurikulerBody as never,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.1,
      cellPadding: 2,
      lineColor: [30, 41, 59],
      lineWidth: 0.25,
      textColor: [15, 23, 42],
      valign: 'top',
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 46 },
      2: { cellWidth: 36 },
      3: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 'auto' },
    },
  });

  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 6;

  // C. Ekstrakurikuler
  if (y > 245) {
    doc.addPage();
    y = 15;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('C. Kegiatan Ekstrakurikuler', marginX, y);
  y += 2.5;

  const studentExtras = extracurriculars.filter((e) => e.studentId === student.id);
  const extraBody =
    studentExtras.length > 0
      ? studentExtras.map((ext, i) => [String(i + 1), ext.activityName, ext.predicate, ext.description])
      : [
          [
            {
              content: 'Tidak ada catatan kegiatan ekstrakurikuler pada semester ini.',
              colSpan: 4,
              styles: { halign: 'center', textColor: [100, 116, 139] },
            },
          ],
        ];

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['No', 'Kegiatan Ekstrakurikuler', 'Predikat', 'Keterangan']],
    body: extraBody as never,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 2,
      lineColor: [30, 41, 59],
      lineWidth: 0.25,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 46 },
      2: { cellWidth: 26, halign: 'center' },
      3: { cellWidth: 'auto' },
    },
  });

  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 6;

  // D. Ketidakhadiran & E. Catatan Wali Kelas
  if (y > 220) {
    doc.addPage();
    y = 15;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('D. Ketidakhadiran', marginX, y);
  doc.text('E. Catatan Wali Kelas', marginX + 76, y);
  y += 2.5;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: pageWidth - marginX - 70 },
    body: [
      ['Sakit', `${student.sickDays} hari`],
      ['Izin', `${student.permitDays} hari`],
      ['Tanpa Keterangan', `${student.absentDays} hari`],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2,
      lineColor: [30, 41, 59],
      lineWidth: 0.25,
      textColor: [15, 23, 42],
    },
    columnStyles: {
      0: { cellWidth: 42 },
      1: { cellWidth: 28, halign: 'right' },
    },
  });

  const attFinalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20;

  const noteBoxX = marginX + 76;
  const noteBoxW = pageWidth - marginX - noteBoxX;
  const noteBoxH = Math.max(22, attFinalY - y);
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.25);
  doc.rect(noteBoxX, y, noteBoxW, noteBoxH);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const noteText =
    student.homeroomNote || 'Peserta didik mengikuti kegiatan pembelajaran dengan baik.';
  doc.text(noteText, noteBoxX + 3, y + 5, { maxWidth: noteBoxW - 6 });
  if (schoolSettings.semester === 'Genap' && student.promotionStatus) {
    doc.setFont('helvetica', 'bold');
    doc.text(`Keputusan: ${student.promotionStatus}`, noteBoxX + 3, y + noteBoxH - 3, {
      maxWidth: noteBoxW - 6,
    });
  }

  y = Math.max(attFinalY, y + noteBoxH) + 6;

  // F. Tanggapan Orang Tua / Wali
  if (y > 220) {
    doc.addPage();
    y = 15;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('F. Tanggapan Orang Tua / Wali', marginX, y);
  y += 2.5;
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.25);
  doc.rect(marginX, y, contentWidth, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('(Diisi oleh orang tua / wali peserta didik)', marginX + 3, y + 5);
  y += 22;

  // Blok Tanda Tangan
  if (y > 220) {
    doc.addPage();
    y = 20;
  }

  const leftSigX = marginX; // flush left edge of table (14mm)
  const rightSigW = 58; // right edge = 196mm = flush right edge of table
  const rightSigX = pageWidth - marginX - rightSigW;

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  // Baris 1: Orang Tua/Wali (kiri) & Wali Kelas (kanan, teks align left)
  doc.text(`${schoolSettings.reportCity}, ${schoolSettings.reportDate}`, rightSigX, y);
  doc.setFont('helvetica', 'bold');
  doc.text('Orang Tua / Wali,', leftSigX, y + 4.8);
  doc.text('Wali Kelas,', rightSigX, y + 4.8);

  const sigSlotY = y + 7;
  if (homeroomSigImg) {
    const dim = fitDimensions(homeroomSigImg, 42, 14);
    doc.addImage(homeroomSigImg.dataUrl, 'PNG', rightSigX, sigSlotY, dim.w, dim.h);
  }

  const sigNameY = sigSlotY + 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  // Nama Orang Tua/Wali di atas garis
  drawUnderlinedText(doc, student.parentName || ' ', leftSigX, sigNameY, {
    align: 'left',
    minWidth: 48,
  });
  // Nama Wali Kelas di atas garis + NUPTK
  drawUnderlinedText(doc, schoolSettings.homeroomTeacherName || '-', rightSigX, sigNameY, {
    align: 'left',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.text(`NUPTK. ${schoolSettings.homeroomTeacherNip || '-'}`, rightSigX, sigNameY + 4.5);

  // Baris 2: Mengetahui Kepala Sekolah di tengah bawah
  const principalY = sigNameY + 13;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Mengetahui,', pageWidth / 2, principalY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text('Kepala Sekolah,', pageWidth / 2, principalY + 4.8, { align: 'center' });

  const pSigSlotY = principalY + 6;
  const pNameY = pSigSlotY + 17;
  drawUnderlinedText(doc, schoolSettings.principalName || '-', pageWidth / 2, pNameY, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.text(`NUPTK. ${schoolSettings.principalNip || '-'}`, pageWidth / 2, pNameY + 4.5, {
    align: 'center',
  });

  if (principalSigImg) {
    const dim = fitDimensions(principalSigImg, 68, 28);
    doc.addImage(
      principalSigImg.dataUrl,
      'PNG',
      pageWidth / 2 - dim.w / 2 - 6,
      pSigSlotY - 5,
      dim.w,
      dim.h
    );
  }

  const fileName = `Rapor_${sanitizeFileNamePart(student.fullName)}_${sanitizeFileNamePart(
    student.className
  )}.pdf`;
  doc.save(fileName);
  return fileName;
}

export async function exportCoverToPdf(params: {
  schoolSettings: SchoolSettings;
  students: Student[];
  classes: SchoolClass[];
  members: SchoolMember[];
  options: CoverRenderOptions;
}): Promise<string> {
  const { schoolSettings, students, classes, members, options } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const coverCity = schoolSettings.reportCity;
  const coverDate = schoolSettings.coverSignDate?.trim() || schoolSettings.reportDate;
  const coverSignerTitle = 'Kepala Sekolah,';
  const coverPrincipalName = schoolSettings.principalName;
  const coverPrincipalNip = schoolSettings.principalNip;

  const [logoImg, principalSigImg] = await Promise.all([
    fetchImageAsPngDataUrl(schoolSettings.schoolLogoUrl),
    fetchImageAsPngDataUrl(schoolSettings.principalSignatureUrl, true),
  ]);

  let isFirstPage = true;
  const ensurePage = () => {
    if (isFirstPage) {
      isFirstPage = false;
    } else {
      doc.addPage();
    }
  };

  for (const st of students) {
    const cls = classes.find((c) => c.id === st.classId);
    const wali = cls?.homeroomMemberId
      ? members.find((m) => m.id === cls.homeroomMemberId)
      : undefined;
    const waliName = wali?.name || schoolSettings.homeroomTeacherName;
    const phase = cls?.phase || '-';

    if (options.showCover) {
      ensurePage();
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.9);
      doc.rect(14, 14, 182, 269);
      doc.setLineWidth(0.3);
      doc.rect(16, 16, 178, 265);

      if (logoImg) {
        const dim = fitDimensions(logoImg, 30, 30);
        doc.addImage(logoImg.dataUrl, 'PNG', 105 - dim.w / 2, 30, dim.w, dim.h);
      }

      const titleStartY = logoImg ? 70 : 48;
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      doc.text('RAPOR', 105, titleStartY, { align: 'center' });
      doc.setFontSize(14);
      doc.text('PESERTA DIDIK', 105, titleStartY + 9, { align: 'center' });
      doc.setFontSize(12);
      doc.text(options.schoolLevelLabel, 105, titleStartY + 17, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105);
      doc.text('KURIKULUM MERDEKA', 105, titleStartY + 24, { align: 'center' });

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text(schoolSettings.schoolName.toUpperCase(), 105, 128, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text(`NPSN: ${schoolSettings.npsn || '-'}`, 105, 134, { align: 'center' });

      // Box Nama
      doc.setFontSize(10);
      doc.text('NAMA PESERTA DIDIK :', 105, 162, { align: 'center' });
      doc.setLineWidth(0.6);
      doc.rect(40, 166, 130, 14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(st.fullName.toUpperCase(), 105, 175, { align: 'center', maxWidth: 122 });

      // Box NISN
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text('NIS / NISN :', 105, 194, { align: 'center' });
      doc.rect(40, 198, 130, 12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(`${st.nis} / ${st.nisn}`, 105, 206, { align: 'center' });

      doc.setFontSize(11);
      doc.text(options.ministryLabel.toUpperCase(), 105, 255, { align: 'center', maxWidth: 165 });
      doc.text('REPUBLIK INDONESIA', 105, 263, { align: 'center' });
    }

    if (options.showSchoolIdentity) {
      ensurePage();
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('RAPOR PESERTA DIDIK', 105, 26, { align: 'center' });
      doc.setFontSize(11);
      doc.text(options.schoolLevelLabel, 105, 33, { align: 'center' });
      doc.setLineWidth(0.6);
      doc.line(20, 38, 190, 38);

      doc.setFontSize(11);
      doc.text('IDENTITAS SATUAN PENDIDIKAN', 20, 50);

      const schoolRows: Array<[string, string, string]> = [
        ['1.', 'Nama Sekolah', schoolSettings.schoolName],
        ['2.', 'NPSN', schoolSettings.npsn || '-'],
        ['3.', 'Alamat Sekolah', schoolSettings.address || '-'],
        ['4.', 'Kabupaten / Kota', schoolSettings.reportCity || '-'],
        ['5.', 'Tahun Pelajaran', schoolSettings.academicYear],
        ['6.', 'Semester / Kurikulum', `Semester ${schoolSettings.semester} / Kurikulum Merdeka`],
        ['7.', 'Kepala Sekolah', schoolSettings.principalName],
        ['8.', 'NUPTK Kepala Sekolah', schoolSettings.principalNip || '-'],
      ];

      autoTable(doc, {
        startY: 56,
        margin: { left: 20, right: 20 },
        body: schoolRows.map((r) => [r[0], r[1], ':', r[2]]),
        theme: 'plain',
        styles: { font: 'helvetica', fontSize: 10.5, cellPadding: 3, textColor: [15, 23, 42] },
        columnStyles: {
          0: { cellWidth: 10 },
          1: { cellWidth: 55 },
          2: { cellWidth: 6 },
          3: { cellWidth: 'auto', fontStyle: 'bold' },
        },
      });

      const sigX = 122;
      const sigY = 195;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(`${coverCity}, ${coverDate}`, sigX, sigY);
      doc.setFont('helvetica', 'bold');
      doc.text(coverSignerTitle, sigX, sigY + 6);
      drawUnderlinedText(doc, coverPrincipalName || '-', sigX, sigY + 30);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(`NUPTK. ${coverPrincipalNip || '-'}`, sigX, sigY + 36);
      if (principalSigImg) {
        const dim = fitDimensions(principalSigImg, 72, 32);
        doc.addImage(principalSigImg.dataUrl, 'PNG', sigX - 12, sigY + 3, dim.w, dim.h);
      }
    }

    if (options.showStudentIdentity) {
      ensurePage();
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text('KETERANGAN TENTANG DIRI PESERTA DIDIK', 105, 28, { align: 'center' });
      doc.setLineWidth(0.6);
      doc.line(20, 34, 190, 34);

      const genderLabel = st.gender === 'P' ? 'Perempuan' : 'Laki-laki';
      const rawStudentItems: Array<[string, string]> = [
        ['Nama Peserta Didik (Lengkap)', st.fullName],
        ['Nomor Induk / NISN', `${st.nis} / ${st.nisn}`],
        ['Tempat, Tanggal Lahir', `${st.birthPlace}, ${formatIndonesianBirthDate(st.birthDate)}`],
        ['Jenis Kelamin', genderLabel],
        ['Agama', st.religion],
        ['Kelas / Fase Saat Ini', `Kelas ${st.className} (${phase})`],
        ...(cls?.major ? ([['Konsentrasi Keahlian', cls.major]] as Array<[string, string]>) : []),
        ['Alamat Peserta Didik', st.address || '-'],
        ['Nama Orang Tua / Wali', st.parentName || '-'],
        ['Alamat Orang Tua / Wali', st.address || '-'],
        ['Wali Kelas', waliName],
      ];
      const studentRows: Array<[string, string, string]> = rawStudentItems.map(([label, val], idx) => [
        `${idx + 1}.`,
        label,
        val,
      ]);

      autoTable(doc, {
        startY: 44,
        margin: { left: 20, right: 20 },
        body: studentRows.map((r) => [r[0], r[1], ':', r[2]]),
        theme: 'plain',
        styles: { font: 'helvetica', fontSize: 10, cellPadding: 2.8, textColor: [15, 23, 42] },
        columnStyles: {
          0: { cellWidth: 10 },
          1: { cellWidth: 62 },
          2: { cellWidth: 6 },
          3: { cellWidth: 'auto' },
        },
      });

      // Pas Foto 3x4 + Kepala Sekolah
      doc.setDrawColor(30, 41, 59);
      doc.setLineWidth(0.35);
      doc.rect(34, 196, 30, 40);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text('Pas Foto', 49, 214, { align: 'center' });
      doc.text('3 × 4 cm', 49, 220, { align: 'center' });

      const sigX = 122;
      const sigY = 196;
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(10);
      doc.text(`${coverCity}, ${coverDate}`, sigX, sigY);
      doc.setFont('helvetica', 'bold');
      doc.text(coverSignerTitle, sigX, sigY + 6);
      drawUnderlinedText(doc, coverPrincipalName || '-', sigX, sigY + 30);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(`NUPTK. ${coverPrincipalNip || '-'}`, sigX, sigY + 36);
      if (principalSigImg) {
        const dim = fitDimensions(principalSigImg, 72, 32);
        doc.addImage(principalSigImg.dataUrl, 'PNG', sigX - 12, sigY + 3, dim.w, dim.h);
      }
    }
  }

  const label =
    students.length === 1
      ? sanitizeFileNamePart(students[0].fullName)
      : `${students.length}_Murid`;
  const fileName = `Sampul_Rapor_${label}.pdf`;
  doc.save(fileName);
  return fileName;
}

export async function printOrFallbackPdf(
  fallbackPdfFn: () => Promise<string>
): Promise<{ mode: 'printed' | 'pdf'; fileName?: string }> {
  let beforePrintTriggered = false;
  const onBeforePrint = () => {
    beforePrintTriggered = true;
  };
  window.addEventListener('beforeprint', onBeforePrint, { once: true });

  try {
    window.print();
  } catch {
    // Blocked by browser/sandbox
  }

  await new Promise((resolve) => setTimeout(resolve, 150));
  window.removeEventListener('beforeprint', onBeforePrint);

  if (beforePrintTriggered) {
    return { mode: 'printed' };
  }

  const fileName = await fallbackPdfFn();
  return { mode: 'pdf', fileName };
}
