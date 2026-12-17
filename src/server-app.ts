import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import { requireAuth, AuthRequest } from './middleware/auth.ts';
import { ensureDatabaseSchema } from './db/bootstrap.ts';
import { createPool } from './db/index.ts';
import {
  batchImportStudents,
  clearSchoolWorkspaceData,
  clearSubjectCpTp,
  createAlumni,
  createExtracurricularActivity,
  createKokurikulerActivity,
  createLearningCompetency,
  createLearningObjective,
  createSchoolClass,
  createSchoolMajor,
  createSemesterBackupArchive,
  createStudent,
  createSubject,
  deleteAlumni,
  deleteExtracurricularActivity,
  deleteKokurikulerActivity,
  deleteLearningCompetency,
  deleteLearningObjective,
  deleteSchoolClass,
  deleteSchoolMajor,
  deleteSchoolMember,
  deleteSemesterBackup,
  deleteStudent,
  deleteSubject,
  exportBackupSnapshot,
  getPublicLoginConfig,
  getSemesterBackupPayload,
  getWorkspaceData,
  lookupPublicReport,
  promoteSchoolStudents,
  replaceStudentExtracurriculars,
  replaceStudentKokurikulerEntries,
  restoreAlumniToStudent,
  restoreBackupSnapshot,
  restoreSemesterBackupById,
  saveExtracurricularActivityEntries,
  saveKokurikulerActivityEntries,
  seedDefaultKokurikulerActivities,
  seedSubjectCpTpFromTemplate,
  startNewAcademicSemester,
  updateAlumni,
  updateExtracurricularActivity,
  updateKokurikulerActivity,
  updateLearningCompetency,
  updateLearningObjective,
  updateMyAvatar,
  updateSchoolClass,
  updateSchoolMajor,
  updateSchoolSettings,
  updateStudent,
  updateStudentsHomeroomMetaBatch,
  updateSubject,
  upsertGradesBatch,
  upsertSchoolMember,
} from './db/repository.ts';

export const app = express();
app.use(express.json({ limit: '10mb' }));

// Restore original /api/... path when Vercel rewrites /api/(.*) -> /api/index.mjs?__path=$1
app.use((req, _res, next) => {
  try {
    const parsed = new URL(req.url || '/', 'http://localhost');
    const proxyPath = parsed.searchParams.get('__path');
    if (proxyPath !== null) {
      parsed.searchParams.delete('__path');
      const cleanSubPath = proxyPath.replace(/^\/+/, '');
      const qs = parsed.searchParams.toString();
      req.url = `/api/${cleanSubPath}${qs ? `?${qs}` : ''}`;
    }
  } catch {
    // Ignore malformed URLs and pass through
  }
  next();
});

// Lightweight health check (also verifies PostgreSQL connectivity)
app.get('/api/health', async (_req, res) => {
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
  const hasSqlHost = Boolean(process.env.SQL_HOST);
  try {
    await ensureDatabaseSchema();
    const pool = createPool();
    await pool.query('SELECT 1');
    res.json({
      ok: true,
      databaseConfigured: hasDatabaseUrl || hasSqlHost,
      dbConnected: true,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Database connection failed';
    console.error('Health check database error:', error);
    res.status(500).json({
      ok: false,
      databaseConfigured: hasDatabaseUrl || hasSqlHost,
      dbConnected: false,
      error: msg,
    });
  }
});

app.use('/api', async (_req, res, next) => {
  try {
    await ensureDatabaseSchema();
    next();
  } catch (error) {
    console.error('Database schema initialization failed:', error);
    res.status(500).json({ error: 'Koneksi atau inisialisasi database gagal.' });
  }
});

// Public login slideshow & school branding config (non-sensitive)
app.get('/api/public/login-config', async (_req, res) => {
  try {
    const config = await getPublicLoginConfig();
    res.json(config);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memuat konfigurasi login.';
    res.status(500).json({ error: msg });
  }
});

// Public read-only student/parent report lookup (NISN only)
app.post('/api/public/rapor-lookup', async (req, res) => {
  try {
    const nisn = typeof req.body?.nisn === 'string' ? req.body.nisn.trim() : '';
    if (!nisn || nisn.length < 4 || nisn.length > 30) {
      return res.status(400).json({ error: 'Nomor NISN wajib diisi.' });
    }
    const result = await lookupPublicReport(nisn);
    if (!result) {
      return res.status(404).json({
        error: 'Rapor dengan NISN tersebut tidak ditemukan atau belum dipublikasikan oleh Wali Kelas.',
      });
    }
    res.json(result);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Terjadi kesalahan server.';
    res.status(500).json({ error: msg });
  }
});

// Safe Google Drive image proxy (strict fileId allowlist -> avoids CORS taint in PDF export)
app.get('/api/drive-image/:fileId', async (req, res) => {
  try {
    const fileId = typeof req.params.fileId === 'string' ? req.params.fileId.trim() : '';
    if (!/^[a-zA-Z0-9_-]{10,80}$/.test(fileId)) {
      return res.status(400).send('Invalid Drive file ID');
    }
    const candidateUrls = [
      `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1000`,
      `https://drive.google.com/uc?export=view&id=${encodeURIComponent(fileId)}`,
    ];

    for (const targetUrl of candidateUrls) {
      const upstream = await fetch(targetUrl, {
        signal: AbortSignal.timeout(8000),
        headers: {
          'User-Agent': 'Mozilla/5.0',
        },
      });
      if (!upstream.ok) continue;
      const contentType = upstream.headers.get('content-type') || '';
      if (!contentType.toLowerCase().startsWith('image/')) continue;
      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > 5 * 1024 * 1024) {
        return res.status(413).send('Image too large or empty');
      }
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.send(Buffer.from(arrayBuf));
    }

    return res.status(404).send('Image not accessible');
  } catch {
    res.status(502).send('Failed to load Drive image');
  }
});

// Authenticated workspace data fetch
app.get('/api/workspace', requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await getWorkspaceData(req.ctx!);
    res.json({
      user: {
        email: req.ctx!.user.email,
        name: req.ctx!.user.name,
      },
      ...data,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memuat workspace.';
    res.status(500).json({ error: msg });
  }
});

// Self-service account avatar update (any signed-in member)
app.put('/api/profile/avatar', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    const updated = await updateMyAvatar(req.ctx!, {
      avatarUrl: typeof body.avatarUrl === 'string' ? body.avatarUrl : '',
      name: typeof body.name === 'string' ? body.name : undefined,
    });
    res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menyimpan foto profil.';
    res.status(400).json({ error: msg });
  }
});

// School settings update (Admin only)
app.put('/api/settings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    if (!body.schoolName || typeof body.schoolName !== 'string') {
      return res.status(400).json({ error: 'Nama sekolah wajib diisi.' });
    }
    const updated = await updateSchoolSettings(req.ctx!, {
      schoolName: String(body.schoolName).trim(),
      npsn: String(body.npsn ?? '').trim(),
      address: String(body.address ?? '').trim(),
      academicYear: String(body.academicYear ?? '2026/2027').trim(),
      semester: body.semester === 'Genap' ? 'Genap' : 'Ganjil',
      className:
        body.className !== undefined ? String(body.className).trim() : undefined,
      phase: body.phase !== undefined ? String(body.phase).trim() : undefined,
      principalName: String(body.principalName ?? '').trim(),
      principalNip: String(body.principalNip ?? '').trim(),
      homeroomTeacherName: String(body.homeroomTeacherName ?? '').trim(),
      homeroomTeacherNip: String(body.homeroomTeacherNip ?? '').trim(),
      reportCity: String(body.reportCity ?? '').trim(),
      reportDate: String(body.reportDate ?? '').trim(),
      schoolLogoUrl:
        body.schoolLogoUrl !== undefined ? String(body.schoolLogoUrl).trim() : undefined,
      principalSignatureUrl:
        body.principalSignatureUrl !== undefined
          ? String(body.principalSignatureUrl).trim()
          : undefined,
      homeroomSignatureUrl:
        body.homeroomSignatureUrl !== undefined
          ? String(body.homeroomSignatureUrl).trim()
          : undefined,
      coverSignCity:
        body.coverSignCity !== undefined ? String(body.coverSignCity).trim() : undefined,
      coverSignDate:
        body.coverSignDate !== undefined ? String(body.coverSignDate).trim() : undefined,
      coverSignerTitle:
        body.coverSignerTitle !== undefined ? String(body.coverSignerTitle).trim() : undefined,
      coverPrincipalName:
        body.coverPrincipalName !== undefined
          ? String(body.coverPrincipalName).trim()
          : undefined,
      coverPrincipalNip:
        body.coverPrincipalNip !== undefined ? String(body.coverPrincipalNip).trim() : undefined,
      coverPrincipalSignatureUrl:
        body.coverPrincipalSignatureUrl !== undefined
          ? String(body.coverPrincipalSignatureUrl).trim()
          : undefined,
      coverShowSignatureImage:
        body.coverShowSignatureImage !== undefined
          ? Boolean(body.coverShowSignatureImage)
          : undefined,
      portalEnabled: Boolean(body.portalEnabled),
      loginSlidesJson:
        body.loginSlidesJson !== undefined
          ? String(body.loginSlidesJson)
          : undefined,
    });
    res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menyimpan pengaturan.';
    const status = msg.includes('Hanya Admin') ? 403 : msg.includes('link gambar') ? 400 : 500;
    res.status(status).json({ error: msg });
  }
});

// Majors / Konsentrasi Keahlian CRUD (Admin only)
app.post('/api/majors', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
      return res.status(400).json({ error: 'Nama Konsentrasi Keahlian wajib diisi.' });
    }
    const created = await createSchoolMajor(req.ctx!, {
      code: body.code !== undefined ? String(body.code) : '',
      name: String(body.name),
      sortOrder: Number(body.sortOrder ?? 1),
    });
    res.status(201).json(created);
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : 'Gagal menambah Konsentrasi Keahlian.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.put('/api/majors/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const majorId = Number(req.params.id);
    if (!Number.isInteger(majorId) || majorId <= 0) {
      return res.status(400).json({ error: 'ID Konsentrasi Keahlian tidak valid.' });
    }
    const body = req.body ?? {};
    const updated = await updateSchoolMajor(req.ctx!, majorId, {
      code: body.code !== undefined ? String(body.code) : undefined,
      name: body.name !== undefined ? String(body.name) : undefined,
      sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : undefined,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Konsentrasi Keahlian tidak ditemukan.' });
    }
    res.json(updated);
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : 'Gagal memperbarui Konsentrasi Keahlian.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.delete('/api/majors/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const majorId = Number(req.params.id);
    if (!Number.isInteger(majorId) || majorId <= 0) {
      return res.status(400).json({ error: 'ID Konsentrasi Keahlian tidak valid.' });
    }
    const ok = await deleteSchoolMajor(req.ctx!, majorId);
    if (!ok) {
      return res.status(404).json({ error: 'Konsentrasi Keahlian tidak ditemukan.' });
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : 'Gagal menghapus Konsentrasi Keahlian.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

// Classes CRUD (Admin only)
app.post('/api/classes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    if (!body.name || typeof body.name !== 'string') {
      return res.status(400).json({ error: 'Nama kelas wajib diisi.' });
    }
    const created = await createSchoolClass(req.ctx!, {
      name: String(body.name),
      majorId: body.majorId ? Number(body.majorId) : null,
      major: body.major !== undefined ? String(body.major) : '',
      phase: String(body.phase ?? 'Fase E'),
      homeroomMemberId: body.homeroomMemberId ? Number(body.homeroomMemberId) : null,
      sortOrder: Number(body.sortOrder ?? 10),
    });
    res.status(201).json(created);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menambah kelas.';
    const status = msg.includes('Hanya Admin') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

app.put('/api/classes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const classId = Number(req.params.id);
    if (!Number.isInteger(classId) || classId <= 0) {
      return res.status(400).json({ error: 'ID kelas tidak valid.' });
    }
    const body = req.body ?? {};
    const updated = await updateSchoolClass(req.ctx!, classId, {
      name: body.name !== undefined ? String(body.name) : undefined,
      majorId:
        body.majorId !== undefined
          ? body.majorId === null || body.majorId === ''
            ? null
            : Number(body.majorId)
          : undefined,
      major: body.major !== undefined ? String(body.major) : undefined,
      phase: body.phase !== undefined ? String(body.phase) : undefined,
      homeroomMemberId:
        body.homeroomMemberId !== undefined
          ? body.homeroomMemberId === null
            ? null
            : Number(body.homeroomMemberId)
          : undefined,
      sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : undefined,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Kelas tidak ditemukan.' });
    }
    res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memperbarui kelas.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.delete('/api/classes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const classId = Number(req.params.id);
    if (!Number.isInteger(classId) || classId <= 0) {
      return res.status(400).json({ error: 'ID kelas tidak valid.' });
    }
    const ok = await deleteSchoolClass(req.ctx!, classId);
    if (!ok) {
      return res.status(404).json({ error: 'Kelas tidak ditemukan.' });
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menghapus kelas.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

// Teachers / Members & Teaching Assignments (Admin only)
app.post('/api/members', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    if (!body.email || !body.name) {
      return res.status(400).json({ error: 'Email Google dan nama guru wajib diisi.' });
    }
    const result = await upsertSchoolMember(req.ctx!, {
      id: body.id ? Number(body.id) : undefined,
      email: String(body.email),
      name: String(body.name),
      nip: String(body.nip ?? ''),
      signatureUrl:
        body.signatureUrl !== undefined ? String(body.signatureUrl).trim() : undefined,
      isAdmin: Boolean(body.isAdmin),
      homeroomClassIds: Array.isArray(body.homeroomClassIds)
        ? body.homeroomClassIds.map(Number).filter(Number.isInteger)
        : [],
      coachedActivityIds: Array.isArray(body.coachedActivityIds)
        ? body.coachedActivityIds.map(Number).filter(Number.isInteger)
        : undefined,
      assignments: Array.isArray(body.assignments)
        ? body.assignments.map((a: Record<string, unknown>) => ({
            subjectId: Number(a.subjectId),
            classId: Number(a.classId),
          }))
        : [],
    });
    res.json(result);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menyimpan data guru.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.delete('/api/members/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const memberId = Number(req.params.id);
    if (!Number.isInteger(memberId) || memberId <= 0) {
      return res.status(400).json({ error: 'ID guru tidak valid.' });
    }
    const ok = await deleteSchoolMember(req.ctx!, memberId);
    if (!ok) return res.status(404).json({ error: 'Data guru tidak ditemukan.' });
    res.json({ deleted: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menghapus guru.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

// Students CRUD
app.post('/api/students', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    if (!body.fullName || !body.nis || !body.nisn) {
      return res.status(400).json({ error: 'Nama lengkap, NIS, dan NISN wajib diisi.' });
    }
    const created = await createStudent(req.ctx!, {
      nis: String(body.nis),
      nisn: String(body.nisn),
      fullName: String(body.fullName),
      gender: body.gender === 'P' ? 'P' : 'L',
      birthPlace: String(body.birthPlace ?? 'Jakarta'),
      birthDate: String(body.birthDate ?? '2010-01-01'),
      religion: String(body.religion ?? 'Islam'),
      classId: body.classId ? Number(body.classId) : undefined,
      className: String(body.className ?? 'X'),
      parentName: String(body.parentName ?? '-'),
      address: String(body.address ?? '-'),
      accessCode: String(body.accessCode || String(body.nis).slice(-4) + '26'),
      isPublished: Boolean(body.isPublished),
    });
    res.status(201).json(created);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menambah siswa.';
    const status = msg.includes('Wali Kelas') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

app.post('/api/students/import', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (rows.length === 0 || rows.length > 200) {
      return res.status(400).json({ error: 'Jumlah baris impor harus antara 1 hingga 200 siswa.' });
    }
    const validRows = rows.filter(
      (r: Record<string, unknown>) =>
        typeof r.fullName === 'string' && r.fullName.trim() && typeof r.nisn === 'string' && r.nisn.trim()
    );
    if (validRows.length === 0) {
      return res.status(400).json({ error: 'Format data siswa tidak valid.' });
    }
    const inserted = await batchImportStudents(req.ctx!, validRows);
    res.status(201).json(inserted);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal mengimpor siswa.';
    const status = msg.includes('Tidak ada baris') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

app.put('/api/students/homeroom-meta-batch', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const items = rawItems.map((row: Record<string, unknown>) => ({
      studentId: Number(row?.studentId),
      sickDays: Math.max(0, Number(row?.sickDays) || 0),
      permitDays: Math.max(0, Number(row?.permitDays) || 0),
      absentDays: Math.max(0, Number(row?.absentDays) || 0),
      homeroomNote: String(row?.homeroomNote ?? ''),
      promotionStatus: String(row?.promotionStatus ?? 'Naik ke Kelas Berikutnya'),
      isPublished: Boolean(row?.isPublished),
    }));
    const result = await updateStudentsHomeroomMetaBatch(req.ctx!, items);
    res.json(result);
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : 'Gagal menyimpan data wali kelas secara massal.';
    const status = msg.includes('Wali Kelas') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.put('/api/students/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const studentId = Number(req.params.id);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: 'ID siswa tidak valid.' });
    }
    const body = req.body ?? {};
    const updated = await updateStudent(req.ctx!, studentId, {
      nis: body.nis !== undefined ? String(body.nis) : undefined,
      nisn: body.nisn !== undefined ? String(body.nisn) : undefined,
      fullName: body.fullName !== undefined ? String(body.fullName) : undefined,
      gender: body.gender !== undefined ? (body.gender === 'P' ? 'P' : 'L') : undefined,
      birthPlace: body.birthPlace !== undefined ? String(body.birthPlace) : undefined,
      birthDate: body.birthDate !== undefined ? String(body.birthDate) : undefined,
      religion: body.religion !== undefined ? String(body.religion) : undefined,
      classId: body.classId !== undefined ? Number(body.classId) : undefined,
      className: body.className !== undefined ? String(body.className) : undefined,
      parentName: body.parentName !== undefined ? String(body.parentName) : undefined,
      address: body.address !== undefined ? String(body.address) : undefined,
      sickDays: body.sickDays !== undefined ? Math.max(0, Number(body.sickDays) || 0) : undefined,
      permitDays: body.permitDays !== undefined ? Math.max(0, Number(body.permitDays) || 0) : undefined,
      absentDays: body.absentDays !== undefined ? Math.max(0, Number(body.absentDays) || 0) : undefined,
      homeroomNote: body.homeroomNote !== undefined ? String(body.homeroomNote) : undefined,
      promotionStatus: body.promotionStatus !== undefined ? String(body.promotionStatus) : undefined,
      accessCode: body.accessCode !== undefined ? String(body.accessCode) : undefined,
      isPublished: body.isPublished !== undefined ? Boolean(body.isPublished) : undefined,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
    }
    res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memperbarui siswa.';
    const status = msg.includes('Wali Kelas') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

app.delete('/api/students/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const studentId = Number(req.params.id);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: 'ID siswa tidak valid.' });
    }
    const ok = await deleteStudent(req.ctx!, studentId);
    if (!ok) {
      return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menghapus siswa.';
    const status = msg.includes('Wali Kelas') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

app.post('/api/students/promote', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    const rawRules = Array.isArray(body.rules) ? body.rules : [];
    const allowedActions = new Set([
      'existing',
      'create',
      'keep',
      'graduate_alumni',
      'graduate_delete',
    ]);
    const rules = rawRules
      .map((r: Record<string, unknown>) => ({
        sourceClassId: Number(r?.sourceClassId),
        action: allowedActions.has(String(r?.action))
          ? (String(r.action) as
              | 'existing'
              | 'create'
              | 'keep'
              | 'graduate_alumni'
              | 'graduate_delete')
          : 'keep',
        targetClassId: r?.targetClassId !== undefined ? Number(r.targetClassId) : undefined,
        targetClassName:
          typeof r?.targetClassName === 'string' ? r.targetClassName : undefined,
        targetPhase: typeof r?.targetPhase === 'string' ? r.targetPhase : undefined,
      }))
      .filter((r: { sourceClassId: number }) => Number.isInteger(r.sourceClassId) && r.sourceClassId > 0);

    const excludedStudentIds = Array.isArray(body.excludedStudentIds)
      ? body.excludedStudentIds
          .map((id: unknown) => Number(id))
          .filter((id: number) => Number.isInteger(id) && id > 0)
      : [];

    const result = await promoteSchoolStudents(req.ctx!, {
      rules,
      excludedStudentIds,
      archiveBeforePromote: Boolean(body.archiveBeforePromote),
      archiveLabel: typeof body.archiveLabel === 'string' ? body.archiveLabel : undefined,
      resetGradesAndAttendance: Boolean(body.resetGradesAndAttendance),
    });
    res.json(result);
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : 'Gagal memproses kenaikan kelas otomatis.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

// Alumni CRUD & Restore routes (Admin only)
app.post('/api/alumni', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    if (!body.fullName || typeof body.fullName !== 'string' || !body.fullName.trim()) {
      return res.status(400).json({ error: 'Nama lengkap alumni wajib diisi.' });
    }
    const created = await createAlumni(req.ctx!, {
      nis: typeof body.nis === 'string' ? body.nis : '',
      nisn: typeof body.nisn === 'string' ? body.nisn : '',
      fullName: String(body.fullName),
      gender: body.gender === 'P' ? 'P' : 'L',
      birthPlace: typeof body.birthPlace === 'string' ? body.birthPlace : '',
      birthDate: typeof body.birthDate === 'string' ? body.birthDate : '',
      religion: typeof body.religion === 'string' ? body.religion : 'Islam',
      lastClassName: typeof body.lastClassName === 'string' ? body.lastClassName : '',
      majorName: typeof body.majorName === 'string' ? body.majorName : '',
      graduationYear: typeof body.graduationYear === 'string' ? body.graduationYear : '',
      graduationStatus:
        typeof body.graduationStatus === 'string' ? body.graduationStatus : 'Lulus',
      parentName: typeof body.parentName === 'string' ? body.parentName : '',
      address: typeof body.address === 'string' ? body.address : '',
      phone: typeof body.phone === 'string' ? body.phone : '',
      notes: typeof body.notes === 'string' ? body.notes : '',
    });
    res.status(201).json(created);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menambah data alumni.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.put('/api/alumni/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const alumniId = Number(req.params.id);
    if (!Number.isInteger(alumniId) || alumniId <= 0) {
      return res.status(400).json({ error: 'ID alumni tidak valid.' });
    }
    const body = req.body ?? {};
    const updated = await updateAlumni(req.ctx!, alumniId, {
      nis: body.nis !== undefined ? String(body.nis) : undefined,
      nisn: body.nisn !== undefined ? String(body.nisn) : undefined,
      fullName: body.fullName !== undefined ? String(body.fullName) : undefined,
      gender: body.gender !== undefined ? (body.gender === 'P' ? 'P' : 'L') : undefined,
      birthPlace: body.birthPlace !== undefined ? String(body.birthPlace) : undefined,
      birthDate: body.birthDate !== undefined ? String(body.birthDate) : undefined,
      religion: body.religion !== undefined ? String(body.religion) : undefined,
      lastClassName: body.lastClassName !== undefined ? String(body.lastClassName) : undefined,
      majorName: body.majorName !== undefined ? String(body.majorName) : undefined,
      graduationYear:
        body.graduationYear !== undefined ? String(body.graduationYear) : undefined,
      graduationStatus:
        body.graduationStatus !== undefined ? String(body.graduationStatus) : undefined,
      parentName: body.parentName !== undefined ? String(body.parentName) : undefined,
      address: body.address !== undefined ? String(body.address) : undefined,
      phone: body.phone !== undefined ? String(body.phone) : undefined,
      notes: body.notes !== undefined ? String(body.notes) : undefined,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Data alumni tidak ditemukan.' });
    }
    res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memperbarui data alumni.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.delete('/api/alumni/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const alumniId = Number(req.params.id);
    if (!Number.isInteger(alumniId) || alumniId <= 0) {
      return res.status(400).json({ error: 'ID alumni tidak valid.' });
    }
    const ok = await deleteAlumni(req.ctx!, alumniId);
    if (!ok) {
      return res.status(404).json({ error: 'Data alumni tidak ditemukan.' });
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menghapus data alumni.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.post('/api/alumni/:id/restore-student', requireAuth, async (req: AuthRequest, res) => {
  try {
    const alumniId = Number(req.params.id);
    const targetClassId = Number(req.body?.targetClassId);
    if (!Number.isInteger(alumniId) || alumniId <= 0) {
      return res.status(400).json({ error: 'ID alumni tidak valid.' });
    }
    if (!Number.isInteger(targetClassId) || targetClassId <= 0) {
      return res.status(400).json({ error: 'Kelas tujuan wajib dipilih.' });
    }
    const restored = await restoreAlumniToStudent(req.ctx!, alumniId, targetClassId);
    res.json(restored);
  } catch (error: unknown) {
    const msg =
      error instanceof Error
        ? error.message
        : 'Gagal mengembalikan alumni ke daftar siswa aktif.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

// Extracurriculars per student (Wali Kelas / Admin)
app.put('/api/students/:id/extracurriculars', requireAuth, async (req: AuthRequest, res) => {
  try {
    const studentId = Number(req.params.id);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: 'ID siswa tidak valid.' });
    }
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const saved = await replaceStudentExtracurriculars(req.ctx!, studentId, items);
    res.json(saved);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menyimpan ekstrakurikuler.';
    const status = msg.includes('Wali Kelas') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

// Extracurricular Activities & Pembina Eskul routes
app.post('/api/eskul-activities', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
      return res.status(400).json({ error: 'Nama ekstrakurikuler wajib diisi.' });
    }
    const created = await createExtracurricularActivity(req.ctx!, {
      name: String(body.name),
      coachMemberId: body.coachMemberId ? Number(body.coachMemberId) : null,
      description: String(body.description ?? ''),
      sortOrder: Number(body.sortOrder ?? 10),
    });
    res.status(201).json(created);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menambah ekstrakurikuler.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.put('/api/eskul-activities/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const activityId = Number(req.params.id);
    if (!Number.isInteger(activityId) || activityId <= 0) {
      return res.status(400).json({ error: 'ID ekstrakurikuler tidak valid.' });
    }
    const body = req.body ?? {};
    const updated = await updateExtracurricularActivity(req.ctx!, activityId, {
      name: body.name !== undefined ? String(body.name) : undefined,
      coachMemberId:
        body.coachMemberId !== undefined
          ? body.coachMemberId === null
            ? null
            : Number(body.coachMemberId)
          : undefined,
      description: body.description !== undefined ? String(body.description) : undefined,
      sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : undefined,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Ekstrakurikuler tidak ditemukan.' });
    }
    res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memperbarui ekstrakurikuler.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.delete('/api/eskul-activities/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const activityId = Number(req.params.id);
    if (!Number.isInteger(activityId) || activityId <= 0) {
      return res.status(400).json({ error: 'ID ekstrakurikuler tidak valid.' });
    }
    const ok = await deleteExtracurricularActivity(req.ctx!, activityId);
    if (!ok) {
      return res.status(404).json({ error: 'Ekstrakurikuler tidak ditemukan.' });
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menghapus ekstrakurikuler.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.put('/api/eskul-activities/:id/entries', requireAuth, async (req: AuthRequest, res) => {
  try {
    const activityId = Number(req.params.id);
    if (!Number.isInteger(activityId) || activityId <= 0) {
      return res.status(400).json({ error: 'ID ekstrakurikuler tidak valid.' });
    }
    const participants = Array.isArray(req.body?.participants) ? req.body.participants : [];
    if (participants.length > 500) {
      return res.status(400).json({ error: 'Jumlah peserta terlalu banyak dalam satu kali simpan.' });
    }
    const saved = await saveExtracurricularActivityEntries(req.ctx!, activityId, participants);
    res.json(saved);
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : 'Gagal menyimpan penilaian ekstrakurikuler.';
    const status = msg.includes('Pembina') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

// Kokurikuler (3 Bentuk Kegiatan) routes
app.put('/api/students/:id/kokurikuler', requireAuth, async (req: AuthRequest, res) => {
  try {
    const studentId = Number(req.params.id);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: 'ID siswa tidak valid.' });
    }
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const saved = await replaceStudentKokurikulerEntries(req.ctx!, studentId, items);
    res.json(saved);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menyimpan data kokurikuler.';
    const status = msg.includes('Wali Kelas') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.post('/api/kokurikuler-activities/seed-defaults', requireAuth, async (req: AuthRequest, res) => {
  try {
    const seeded = await seedDefaultKokurikulerActivities(req.ctx!);
    res.status(201).json(seeded);
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : 'Gagal membuat 3 bentuk kegiatan kokurikuler awal.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.post('/api/kokurikuler-activities', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
      return res.status(400).json({ error: 'Nama kegiatan kokurikuler wajib diisi.' });
    }
    const created = await createKokurikulerActivity(req.ctx!, {
      activityForm: String(body.activityForm ?? ''),
      name: String(body.name),
      coachMemberId: body.coachMemberId ? Number(body.coachMemberId) : null,
      description: String(body.description ?? ''),
      sortOrder: Number(body.sortOrder ?? 10),
    });
    res.status(201).json(created);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menambah kegiatan kokurikuler.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.put('/api/kokurikuler-activities/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const activityId = Number(req.params.id);
    if (!Number.isInteger(activityId) || activityId <= 0) {
      return res.status(400).json({ error: 'ID kegiatan kokurikuler tidak valid.' });
    }
    const body = req.body ?? {};
    const updated = await updateKokurikulerActivity(req.ctx!, activityId, {
      activityForm: body.activityForm !== undefined ? String(body.activityForm) : undefined,
      name: body.name !== undefined ? String(body.name) : undefined,
      coachMemberId:
        body.coachMemberId !== undefined
          ? body.coachMemberId === null
            ? null
            : Number(body.coachMemberId)
          : undefined,
      description: body.description !== undefined ? String(body.description) : undefined,
      sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : undefined,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Kegiatan kokurikuler tidak ditemukan.' });
    }
    res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memperbarui kegiatan kokurikuler.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.delete('/api/kokurikuler-activities/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const activityId = Number(req.params.id);
    if (!Number.isInteger(activityId) || activityId <= 0) {
      return res.status(400).json({ error: 'ID kegiatan kokurikuler tidak valid.' });
    }
    const ok = await deleteKokurikulerActivity(req.ctx!, activityId);
    if (!ok) {
      return res.status(404).json({ error: 'Kegiatan kokurikuler tidak ditemukan.' });
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menghapus kegiatan kokurikuler.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.put('/api/kokurikuler-activities/:id/entries', requireAuth, async (req: AuthRequest, res) => {
  try {
    const activityId = Number(req.params.id);
    if (!Number.isInteger(activityId) || activityId <= 0) {
      return res.status(400).json({ error: 'ID kegiatan kokurikuler tidak valid.' });
    }
    const participants = Array.isArray(req.body?.participants) ? req.body.participants : [];
    if (participants.length > 500) {
      return res.status(400).json({ error: 'Jumlah peserta terlalu banyak dalam satu kali simpan.' });
    }
    const rawClassId = req.body?.scopedClassId;
    const scopedClassId =
      rawClassId !== undefined && rawClassId !== null && Number(rawClassId) > 0
        ? Number(rawClassId)
        : null;
    const activityName =
      typeof req.body?.activityName === 'string' ? req.body.activityName.trim() : undefined;
    const replaceOtherForms = Boolean(req.body?.replaceOtherForms);
    const saved = await saveKokurikulerActivityEntries(
      req.ctx!,
      activityId,
      participants,
      scopedClassId,
      { activityName, replaceOtherForms }
    );
    res.json(saved);
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : 'Gagal menyimpan penilaian kokurikuler.';
    const status = msg.includes('Koordinator') || msg.includes('Wali Kelas') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

// Subjects CRUD
app.post('/api/subjects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    if (!body.name || !body.code) {
      return res.status(400).json({ error: 'Kode dan nama mata pelajaran wajib diisi.' });
    }
    const created = await createSubject(req.ctx!, {
      code: String(body.code),
      name: String(body.name),
      category: String(body.category ?? 'Kelompok A (Umum)'),
      kktp: Number(body.kktp ?? 75),
      teacherName: String(body.teacherName ?? ''),
      sortOrder: Number(body.sortOrder ?? 10),
      tpHighTemplate: String(body.tpHighTemplate ?? ''),
      tpLowTemplate: String(body.tpLowTemplate ?? ''),
    });
    res.status(201).json(created);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menambah mata pelajaran.';
    const status = msg.includes('Hanya Admin') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

app.put('/api/subjects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const subjectId = Number(req.params.id);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ error: 'ID mata pelajaran tidak valid.' });
    }
    const body = req.body ?? {};
    const updated = await updateSubject(req.ctx!, subjectId, {
      code: body.code !== undefined ? String(body.code) : undefined,
      name: body.name !== undefined ? String(body.name) : undefined,
      category: body.category !== undefined ? String(body.category) : undefined,
      kktp: body.kktp !== undefined ? Number(body.kktp) : undefined,
      teacherName: body.teacherName !== undefined ? String(body.teacherName) : undefined,
      sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : undefined,
      tpHighTemplate: body.tpHighTemplate !== undefined ? String(body.tpHighTemplate) : undefined,
      tpLowTemplate: body.tpLowTemplate !== undefined ? String(body.tpLowTemplate) : undefined,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Mata pelajaran tidak ditemukan.' });
    }
    res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memperbarui mata pelajaran.';
    const status = msg.includes('hak akses') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

app.delete('/api/subjects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const subjectId = Number(req.params.id);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ error: 'ID mata pelajaran tidak valid.' });
    }
    const ok = await deleteSubject(req.ctx!, subjectId);
    if (!ok) {
      return res.status(404).json({ error: 'Mata pelajaran tidak ditemukan.' });
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menghapus mata pelajaran.';
    const status = msg.includes('Hanya Admin') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

// CP (Capaian Pembelajaran) & TP (Tujuan Pembelajaran) routes
app.post('/api/subjects/:id/seed-cptp', requireAuth, async (req: AuthRequest, res) => {
  try {
    const subjectId = Number(req.params.id);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ error: 'ID mata pelajaran tidak valid.' });
    }
    const result = await seedSubjectCpTpFromTemplate(req.ctx!, subjectId);
    res.status(201).json(result);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal membuat CP & TP awal.';
    const status = msg.includes('hak akses') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

app.delete('/api/subjects/:id/cptp', requireAuth, async (req: AuthRequest, res) => {
  try {
    const subjectId = Number(req.params.id);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ error: 'ID mata pelajaran tidak valid.' });
    }
    await clearSubjectCpTp(req.ctx!, subjectId);
    res.json({ cleared: true });
  } catch (error: unknown) {
    const msg =
      error instanceof Error ? error.message : 'Gagal mengosongkan Elemen, CP & TP.';
    const status = msg.includes('hak akses') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

app.post('/api/cps', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    const subjectId = Number(body.subjectId);
    if (!Number.isInteger(subjectId) || subjectId <= 0 || !body.description) {
      return res.status(400).json({ error: 'Mata pelajaran dan deskripsi CP wajib diisi.' });
    }
    const created = await createLearningCompetency(req.ctx!, {
      subjectId,
      element: String(body.element ?? ''),
      code: String(body.code ?? 'CP-1'),
      phase: String(body.phase ?? 'Semua'),
      description: String(body.description),
      sortOrder: Number(body.sortOrder ?? 1),
    });
    res.status(201).json(created);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menambah CP.';
    const status = msg.includes('hak akses') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

app.put('/api/cps/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const cpId = Number(req.params.id);
    if (!Number.isInteger(cpId) || cpId <= 0) {
      return res.status(400).json({ error: 'ID CP tidak valid.' });
    }
    const body = req.body ?? {};
    const updated = await updateLearningCompetency(req.ctx!, cpId, {
      element: body.element !== undefined ? String(body.element) : undefined,
      code: body.code !== undefined ? String(body.code) : undefined,
      phase: body.phase !== undefined ? String(body.phase) : undefined,
      description: body.description !== undefined ? String(body.description) : undefined,
      sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : undefined,
    });
    if (!updated) return res.status(404).json({ error: 'Data CP tidak ditemukan.' });
    res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memperbarui CP.';
    const status = msg.includes('hak akses') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

app.delete('/api/cps/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const cpId = Number(req.params.id);
    if (!Number.isInteger(cpId) || cpId <= 0) {
      return res.status(400).json({ error: 'ID CP tidak valid.' });
    }
    const ok = await deleteLearningCompetency(req.ctx!, cpId);
    if (!ok) return res.status(404).json({ error: 'Data CP tidak ditemukan.' });
    res.json({ deleted: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menghapus CP.';
    const status = msg.includes('hak akses') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

app.post('/api/tps', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    const subjectId = Number(body.subjectId);
    const competencyId = Number(body.competencyId);
    if (!Number.isInteger(subjectId) || !Number.isInteger(competencyId) || !body.description) {
      return res.status(400).json({ error: 'CP induk dan deskripsi TP wajib diisi.' });
    }
    const created = await createLearningObjective(req.ctx!, {
      subjectId,
      competencyId,
      code: String(body.code ?? 'TP-1'),
      description: String(body.description),
      sortOrder: Number(body.sortOrder ?? 1),
    });
    res.status(201).json(created);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menambah TP.';
    const status = msg.includes('hak akses') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

app.put('/api/tps/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tpId = Number(req.params.id);
    if (!Number.isInteger(tpId) || tpId <= 0) {
      return res.status(400).json({ error: 'ID TP tidak valid.' });
    }
    const body = req.body ?? {};
    const updated = await updateLearningObjective(req.ctx!, tpId, {
      code: body.code !== undefined ? String(body.code) : undefined,
      description: body.description !== undefined ? String(body.description) : undefined,
      sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : undefined,
      competencyId: body.competencyId !== undefined ? Number(body.competencyId) : undefined,
    });
    if (!updated) return res.status(404).json({ error: 'Data TP tidak ditemukan.' });
    res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memperbarui TP.';
    const status = msg.includes('hak akses') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

app.delete('/api/tps/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tpId = Number(req.params.id);
    if (!Number.isInteger(tpId) || tpId <= 0) {
      return res.status(400).json({ error: 'ID TP tidak valid.' });
    }
    const ok = await deleteLearningObjective(req.ctx!, tpId);
    if (!ok) return res.status(404).json({ error: 'Data TP tidak ditemukan.' });
    res.json({ deleted: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menghapus TP.';
    const status = msg.includes('hak akses') ? 403 : 500;
    res.status(status).json({ error: msg });
  }
});

// Batch grades upsert (RBAC enforced per (subjectId, classId))
app.put('/api/grades/batch', requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (items.length === 0 || items.length > 500) {
      return res.status(400).json({ error: 'Daftar nilai harus berisi 1 hingga 500 entri.' });
    }
    const saved = await upsertGradesBatch(req.ctx!, items);
    res.json(saved);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menyimpan nilai.';
    const status =
      msg.includes('penugasan') || msg.includes('wali kelas') || msg.includes('akses')
        ? 403
        : 500;
    res.status(status).json({ error: msg });
  }
});

// Backup & Restore routes (Admin full school, Wali Kelas scoped to homeroom class)
function getBackupErrorStatus(msg: string): number {
  if (msg.includes('Hanya Admin') || msg.includes('Akses ditolak')) {
    return 403;
  }
  if (
    msg.includes('Format file backup') ||
    msg.includes('kelas perwalian') ||
    msg.includes('kelas lain') ||
    msg.includes('cadangan penuh sekolah') ||
    msg.includes('Ukuran data')
  ) {
    return 400;
  }
  return 500;
}

app.get('/api/backup', requireAuth, async (req: AuthRequest, res) => {
  try {
    const snapshot = await exportBackupSnapshot(req.ctx!);
    res.json(snapshot);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal mengekspor cadangan data.';
    res.status(getBackupErrorStatus(msg)).json({ error: msg });
  }
});

app.post('/api/restore', requireAuth, async (req: AuthRequest, res) => {
  try {
    const payload = req.body;
    if (!payload || payload.version !== 1 || !payload.data) {
      return res.status(400).json({ error: 'Format file backup JSON tidak valid.' });
    }
    const summary = await restoreBackupSnapshot(req.ctx!, payload);
    res.json(summary);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memulihkan data backup.';
    res.status(getBackupErrorStatus(msg)).json({ error: msg });
  }
});

// Per-semester archive backups in PostgreSQL (Admin full school, Wali Kelas own homeroom class)
app.post('/api/semester-backups', requireAuth, async (req: AuthRequest, res) => {
  try {
    const label = typeof req.body?.label === 'string' ? req.body.label : undefined;
    const created = await createSemesterBackupArchive(req.ctx!, { label });
    res.status(201).json(created);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menyimpan arsip semester.';
    res.status(getBackupErrorStatus(msg)).json({ error: msg });
  }
});

app.get('/api/semester-backups/:id/download', requireAuth, async (req: AuthRequest, res) => {
  try {
    const backupId = Number(req.params.id);
    if (!Number.isInteger(backupId) || backupId <= 0) {
      return res.status(400).json({ error: 'ID arsip backup tidak valid.' });
    }
    const found = await getSemesterBackupPayload(req.ctx!, backupId);
    if (!found) {
      return res.status(404).json({ error: 'Arsip backup semester tidak ditemukan.' });
    }
    res.json(found);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal mengunduh arsip semester.';
    res.status(getBackupErrorStatus(msg)).json({ error: msg });
  }
});

app.post('/api/semester-backups/:id/restore', requireAuth, async (req: AuthRequest, res) => {
  try {
    const backupId = Number(req.params.id);
    if (!Number.isInteger(backupId) || backupId <= 0) {
      return res.status(400).json({ error: 'ID arsip backup tidak valid.' });
    }
    const summary = await restoreSemesterBackupById(req.ctx!, backupId);
    if (!summary) {
      return res.status(404).json({ error: 'Arsip backup semester tidak ditemukan.' });
    }
    res.json(summary);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal memulihkan arsip semester.';
    res.status(getBackupErrorStatus(msg)).json({ error: msg });
  }
});

app.delete('/api/semester-backups/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const backupId = Number(req.params.id);
    if (!Number.isInteger(backupId) || backupId <= 0) {
      return res.status(400).json({ error: 'ID arsip backup tidak valid.' });
    }
    const ok = await deleteSemesterBackup(req.ctx!, backupId);
    if (!ok) {
      return res.status(404).json({ error: 'Arsip backup semester tidak ditemukan.' });
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal menghapus arsip semester.';
    res.status(getBackupErrorStatus(msg)).json({ error: msg });
  }
});

app.post('/api/semester-transition', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    if (!body.nextAcademicYear || typeof body.nextAcademicYear !== 'string') {
      return res.status(400).json({ error: 'Tahun pelajaran baru wajib diisi.' });
    }
    const result = await startNewAcademicSemester(req.ctx!, {
      nextAcademicYear: body.nextAcademicYear,
      nextSemester: body.nextSemester === 'Genap' ? 'Genap' : 'Ganjil',
      archiveLabel: typeof body.archiveLabel === 'string' ? body.archiveLabel : undefined,
      clearGradesAndAttendance: Boolean(body.clearGradesAndAttendance),
      clearCpTp: Boolean(body.clearCpTp),
    });
    res.json(result);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal beralih ke semester baru.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.post('/api/workspace/clear', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    const result = await clearSchoolWorkspaceData(req.ctx!, {
      archiveBeforeClear: Boolean(body.archiveBeforeClear),
      archiveLabel: typeof body.archiveLabel === 'string' ? body.archiveLabel : undefined,
      clearGradesAndAttendance: Boolean(body.clearGradesAndAttendance),
      clearStudentExtracurriculars: Boolean(body.clearStudentExtracurriculars),
      clearStudentKokurikuler:
        body.clearStudentKokurikuler !== undefined
          ? Boolean(body.clearStudentKokurikuler)
          : Boolean(body.clearStudentExtracurriculars),
      clearCpTp: Boolean(body.clearCpTp),
      clearStudents:
        body.clearStudents !== undefined
          ? Boolean(body.clearStudents)
          : Boolean(body.clearStudentsAndGrades),
      clearClassesAndMajors:
        body.clearClassesAndMajors !== undefined
          ? Boolean(body.clearClassesAndMajors)
          : Boolean(body.clearClassesAndStructure),
      clearSubjects:
        body.clearSubjects !== undefined
          ? Boolean(body.clearSubjects)
          : Boolean(body.clearSubjectsAndCpTp),
      clearTeachingAssignments: Boolean(body.clearTeachingAssignments),
      clearActivities:
        body.clearActivities !== undefined
          ? Boolean(body.clearActivities)
          : Boolean(body.clearClassesAndStructure),
      clearNonAdminTeachers: Boolean(body.clearNonAdminTeachers),
    });
    res.json(result);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Gagal mengosongkan data aplikasi.';
    const status = msg.includes('Hanya Admin') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

// Ensure unknown /api routes and unhandled errors always return JSON
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled API error:', err);
  const message = err instanceof Error ? err.message : 'Terjadi kesalahan internal server.';
  res.status(500).json({ error: message });
});

export default app;
